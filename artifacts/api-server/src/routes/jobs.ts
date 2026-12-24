import { randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  db,
  answersTable,
  applicationsTable,
  cvsTable,
  jobsTable,
  matchesTable,
  type CvRow,
  type JobRow,
  type User,
} from "@workspace/db";
import { and, desc, eq, getTableColumns, ilike, isNull, or, type SQL } from "drizzle-orm";
import {
  CreateJobBody,
  DeleteJobParams,
  GetJobParams,
  GetJobResponse,
  ListJobsQueryParams,
  ListJobsResponse,
  ScoreJobParams,
  ScoreJobResponse,
  TrackJobParams,
  TrackJobResponse,
} from "@workspace/api-zod";
import { relevance, scoreAndSave } from "../lib/agent";
import { logActivity } from "../lib/activity";
import { fitFor, safeJobUrl } from "../lib/jobFit";
import { visibleJobs } from "../lib/jobVisibility";
import { approve, loadMatch } from "../lib/prepare";
import { serializeApplication, serializeJob, serializeMatch } from "../lib/serialize";

const router: IRouter = Router();

type ListingRow = { job: JobRow; match: { id: number; score: number; scoredBy: string } | null; appStatus: string | null };

function listing(user: User, cvs: CvRow[], r: ListingRow) {
  return {
    job: serializeJob(r.job),
    fit: fitFor(relevance(user, cvs, r.job)),
    mine: r.job.ownerUserId === user.id,
    matchId: r.match?.id ?? null,
    score: r.match && r.match.scoredBy !== "none" ? r.match.score : null,
    applicationStatus: r.appStatus,
    firstSeenAt: r.job.firstSeenAt.toISOString(),
  };
}

/** `description` can be 20 KB per job, so lists leave it out. */
const { description: _description, ...listColumns } = getTableColumns(jobsTable);

const matchCols = { id: matchesTable.id, score: matchesTable.score, scoredBy: matchesTable.scoredBy };

function userCvs(userId: number) {
  return db.select().from(cvsTable).where(eq(cvsTable.userId, userId)).orderBy(desc(cvsTable.isDefault), cvsTable.id);
}

/** A job this user may see, open or closed. */
async function visibleJob(userId: number, id: number): Promise<JobRow | null> {
  const [job] = await db.select().from(jobsTable).where(and(eq(jobsTable.id, id), visibleJobs(userId)));
  return job ?? null;
}

async function oneListing(user: User, job: JobRow) {
  const [cvs, [row]] = await Promise.all([
    userCvs(user.id),
    db
      .select({ match: matchCols, appStatus: applicationsTable.status })
      .from(matchesTable)
      .leftJoin(applicationsTable, eq(applicationsTable.matchId, matchesTable.id))
      .where(and(eq(matchesTable.jobId, job.id), eq(matchesTable.userId, user.id))),
  ]);
  return listing(user, cvs, { job, match: row?.match ?? null, appStatus: row?.appStatus ?? null });
}

const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;

router.get("/jobs", async (req, res) => {
  const parsed = ListJobsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Check the job filters and try again." });
    return;
  }
  const { q, company, city, workMode, view = "all", sort = "fit", limit = 30, offset = 0 } = parsed.data;
  const user = req.user!;
  const base = and(eq(jobsTable.active, true), visibleJobs(user.id));
  const conds: (SQL | undefined)[] = [base];
  // Every word must appear somewhere, so "senior product dubai" narrows instead of failing.
  for (const word of (q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 8)) {
    const w = like(word);
    conds.push(or(ilike(jobsTable.title, w), ilike(jobsTable.company, w), ilike(jobsTable.location, w), ilike(jobsTable.department, w), ilike(jobsTable.description, w)));
  }
  if (company) conds.push(eq(jobsTable.company, company));
  if (city) conds.push(ilike(jobsTable.location, like(city)));
  if (workMode) conds.push(eq(jobsTable.workMode, workMode));
  if (view === "mine") conds.push(eq(jobsTable.ownerUserId, user.id));
  if (view === "untracked") conds.push(isNull(matchesTable.id));

  const [rows, companies, cvs] = await Promise.all([
    db
      .select({ job: listColumns, match: matchCols, appStatus: applicationsTable.status })
      .from(jobsTable)
      .leftJoin(matchesTable, and(eq(matchesTable.jobId, jobsTable.id), eq(matchesTable.userId, user.id)))
      .leftJoin(applicationsTable, eq(applicationsTable.matchId, matchesTable.id))
      .where(and(...conds)),
    db.selectDistinct({ company: jobsTable.company }).from(jobsTable).where(base).orderBy(jobsTable.company),
    userCvs(user.id),
  ]);

  const posted = (j: { postedAt: Date | null; firstSeenAt: Date }) => (j.postedAt ?? j.firstSeenAt).getTime();
  const ranked = rows
    .map((r) => {
      const job: JobRow = { ...r.job, description: "" };
      return { row: { job, match: r.match, appStatus: r.appStatus }, rel: relevance(user, cvs, job) };
    })
    .sort((a, b) => (sort === "fit" ? b.rel - a.rel : 0) || posted(b.row.job) - posted(a.row.job) || b.row.job.id - a.row.job.id);

  res.json(
    ListJobsResponse.parse({
      items: ranked.slice(offset, offset + limit).map((r) => listing(user, cvs, r.row)),
      total: ranked.length,
      companies: companies.map((c) => c.company),
    }),
  );
});

router.post("/jobs", async (req, res) => {
  const parsed = CreateJobBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.company.trim() || !parsed.data.title.trim()) {
    res.status(400).json({ error: "Add at least the company and the job title." });
    return;
  }
  const url = safeJobUrl(parsed.data.url);
  if (url === null) {
    res.status(400).json({ error: "The job link must start with http:// or https://." });
    return;
  }
  const user = req.user!;
  if (url) {
    // The same posting may already be here from an employer board or an earlier save.
    const [existing] = await db.select().from(jobsTable).where(and(eq(jobsTable.url, url), visibleJobs(user.id))).limit(1);
    if (existing) {
      res.status(201).json(await oneListing(user, existing));
      return;
    }
  }
  const d = parsed.data;
  const [job] = await db
    .insert(jobsTable)
    .values({
      ownerUserId: user.id,
      source: "manual",
      externalId: randomUUID(),
      company: d.company.trim(),
      title: d.title.trim(),
      location: d.location?.trim() || "UAE",
      workMode: d.workMode ?? null,
      url,
      description: d.description?.trim() ?? "",
    })
    .returning();
  await logActivity(user.id, "match", `Added ${job.title} at ${job.company}`);
  res.status(201).json(await oneListing(user, job));
});

router.get("/jobs/:id", async (req, res) => {
  const { id } = GetJobParams.parse(req.params);
  const job = await visibleJob(req.user!.id, id);
  if (!job) {
    res.status(404).json({ error: "Job not found." });
    return;
  }
  res.json(GetJobResponse.parse({ listing: await oneListing(req.user!, job), description: job.description }));
});

router.delete("/jobs/:id", async (req, res) => {
  const { id } = DeleteJobParams.parse(req.params);
  const deleted = await db
    .delete(jobsTable)
    .where(and(eq(jobsTable.id, id), eq(jobsTable.ownerUserId, req.user!.id)))
    .returning({ id: jobsTable.id });
  if (!deleted.length) {
    res.status(404).json({ error: "You can only delete jobs you added." });
    return;
  }
  res.status(204).end();
});

router.post("/jobs/:id/track", async (req, res) => {
  const { id } = TrackJobParams.parse(req.params);
  const user = req.user!;
  const job = await visibleJob(user.id, id);
  if (!job) {
    res.status(404).json({ error: "Job not found." });
    return;
  }
  await db
    .insert(matchesTable)
    .values({ userId: user.id, jobId: job.id, score: 0, verdict: "Not scored yet.", status: "approved", scoredBy: "none" })
    .onConflictDoNothing();
  const [match] = await db
    .select({ id: matchesTable.id })
    .from(matchesTable)
    .where(and(eq(matchesTable.userId, user.id), eq(matchesTable.jobId, job.id)));
  const { updated, app } = await approve(user.id, match.id);
  await logActivity(user.id, "approval", `Tracking ${job.title} at ${job.company}`);
  res.json(TrackJobResponse.parse(serializeApplication(app, updated, job)));
});

router.post("/jobs/:id/score", async (req, res) => {
  const { id } = ScoreJobParams.parse(req.params);
  const user = req.user!;
  const job = await visibleJob(user.id, id);
  if (!job) {
    res.status(404).json({ error: "Job not found." });
    return;
  }
  const [existing] = await db
    .select({ id: matchesTable.id, scoredBy: matchesTable.scoredBy })
    .from(matchesTable)
    .where(and(eq(matchesTable.userId, user.id), eq(matchesTable.jobId, job.id)));
  // Already scored: return it instead of paying for the same answer twice.
  if (!existing || existing.scoredBy === "none") {
    if (job.description.trim().length < 80) {
      res.status(400).json({ error: "This job has no description to score. Add it again with the full posting text." });
      return;
    }
    const [cvs, answers] = await Promise.all([
      userCvs(user.id),
      db.select().from(answersTable).where(eq(answersTable.userId, user.id)),
    ]);
    if (!cvs.length) {
      res.status(400).json({ error: "Upload a CV first, so there is something to score against." });
      return;
    }
    await scoreAndSave(user, cvs, answers, job);
    await logActivity(user.id, "match", `Scored ${job.title} at ${job.company}`);
  }
  const [m] = await db
    .select({ id: matchesTable.id })
    .from(matchesTable)
    .where(and(eq(matchesTable.userId, user.id), eq(matchesTable.jobId, job.id)));
  const row = (await loadMatch(user.id, m.id))!;
  res.json(ScoreJobResponse.parse(serializeMatch(row.m, row.j, row.cvLabel ?? null)));
});

export default router;
