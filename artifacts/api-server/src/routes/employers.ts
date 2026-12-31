import { Router, type IRouter } from "express";
import { db, applicationsTable, employersTable, jobsTable, matchesTable, type EmployerRow } from "@workspace/db";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import {
  AddEmployerBody,
  CheckEmployerLinkBody,
  CheckEmployerLinkResponse,
  DeleteEmployerParams,
  ListEmployersResponse,
  ListEmployersResponseItem,
} from "@workspace/api-zod";
import { logActivity } from "../lib/activity";
import type { Board } from "../lib/careerLinks";
import { LookupError, lookupEmployer, openBoard } from "../lib/employerLookup";
import { careersUrl, scanEmployer } from "../lib/employers";
import { employerLimiter } from "../middlewares/rateLimits";

const router: IRouter = Router();

/** Every scan reads every employer, so one account cannot grow the list without end. */
const MAX_ADDED_PER_USER = 50;

const openings = sql<number>`count(${jobsTable.id}) filter (where ${jobsTable.active})::int`;

const serialize = (e: EmployerRow, uaeOpenings: number, userId: number) => ({
  id: e.id,
  name: e.name,
  source: e.source,
  careersUrl: e.careersUrl,
  uaeOpenings,
  lastScannedAt: e.lastScannedAt?.toISOString() ?? null,
  addedByMe: e.addedByUserId === userId,
});

/** Board names ignore case, so "Ziina" and "ziina" are one employer. */
async function tracked({ source, slug }: Board): Promise<EmployerRow | undefined> {
  const [row] = await db
    .select()
    .from(employersTable)
    .where(and(eq(employersTable.source, source), eq(sql`lower(${employersTable.slug})`, slug.toLowerCase())))
    .limit(1);
  return row;
}

router.get("/employers", async (req, res) => {
  const rows = await db
    .select({ e: employersTable, uaeOpenings: openings })
    .from(employersTable)
    .leftJoin(jobsTable, eq(jobsTable.employerId, employersTable.id))
    .groupBy(employersTable.id)
    .orderBy(desc(openings), employersTable.name);
  res.json(ListEmployersResponse.parse(rows.map((r) => serialize(r.e, r.uaeOpenings, req.user!.id))));
});

router.post("/employers/check", employerLimiter, async (req, res) => {
  const parsed = CheckEmployerLinkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Paste the link to the company's careers page." });
    return;
  }
  try {
    const found = await lookupEmployer(parsed.data.url);
    const existing = await tracked(found);
    res.json(
      CheckEmployerLinkResponse.parse({
        source: found.source,
        slug: found.slug,
        name: existing?.name ?? found.name,
        careersUrl: careersUrl(found.source, found.slug),
        uaeOpenings: found.jobs.length,
        sampleTitles: found.jobs.slice(0, 4).map((j) => j.title),
        guessed: found.guessed,
        alreadyTracked: !!existing,
      }),
    );
  } catch (err) {
    if (!(err instanceof LookupError)) throw err;
    res.status(422).json({ error: err.message });
  }
});

router.post("/employers", employerLimiter, async (req, res) => {
  const parsed = AddEmployerBody.safeParse(req.body);
  const name = parsed.success ? parsed.data.name.replace(/\s+/g, " ").trim() : "";
  if (!parsed.success || !name) {
    res.status(400).json({ error: "Check the careers link first, and give the company a name." });
    return;
  }
  const user = req.user!;
  const board: Board = { source: parsed.data.source, slug: parsed.data.slug };
  if (await tracked(board)) {
    res.status(409).json({ error: "Hirely already scans this company." });
    return;
  }
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(employersTable)
    .where(eq(employersTable.addedByUserId, user.id));
  if (n >= MAX_ADDED_PER_USER) {
    res.status(409).json({ error: `You have added ${MAX_ADDED_PER_USER} companies, which is the limit. Remove one to add another.` });
    return;
  }
  try {
    // Read again rather than trust the browser: only a real board may enter the shared list.
    const jobs = await openBoard(board);
    if (!jobs) throw new LookupError("That job board no longer exists.");
    const [employer] = await db
      .insert(employersTable)
      .values({ ...board, name, careersUrl: careersUrl(board.source, board.slug), addedByUserId: user.id })
      .onConflictDoNothing()
      .returning();
    if (!employer) {
      res.status(409).json({ error: "Hirely already scans this company." });
      return;
    }
    await scanEmployer(employer, jobs);
    await logActivity(user.id, "run", `Added ${name} to the scan, with ${jobs.length} UAE opening${jobs.length === 1 ? "" : "s"}`);
    const [row] = await db
      .select({ e: employersTable, uaeOpenings: openings })
      .from(employersTable)
      .leftJoin(jobsTable, eq(jobsTable.employerId, employersTable.id))
      .where(eq(employersTable.id, employer.id))
      .groupBy(employersTable.id);
    res.status(201).json(ListEmployersResponseItem.parse(serialize(row.e, row.uaeOpenings, user.id)));
  } catch (err) {
    if (!(err instanceof LookupError)) throw err;
    res.status(422).json({ error: err.message });
  }
});

router.delete("/employers/:id", async (req, res) => {
  const { id } = DeleteEmployerParams.parse(req.params);
  const userId = req.user!.id;
  const [employer] = await db
    .select()
    .from(employersTable)
    .where(and(eq(employersTable.id, id), eq(employersTable.addedByUserId, userId)));
  if (!employer) {
    res.status(404).json({ error: "You can only remove companies you added." });
    return;
  }
  // Removing an employer removes its jobs and everything attached to them.
  const [application] = await db
    .select({ id: applicationsTable.id })
    .from(applicationsTable)
    .innerJoin(matchesTable, eq(matchesTable.id, applicationsTable.matchId))
    .innerJoin(jobsTable, eq(jobsTable.id, matchesTable.jobId))
    .where(eq(jobsTable.employerId, id))
    .limit(1);
  const [othersMatch] = await db
    .select({ id: matchesTable.id })
    .from(matchesTable)
    .innerJoin(jobsTable, eq(jobsTable.id, matchesTable.jobId))
    .where(and(eq(jobsTable.employerId, id), ne(matchesTable.userId, userId)))
    .limit(1);
  if (application || othersMatch) {
    res.status(409).json({
      error: application
        ? `There are applications to ${employer.name}, so it stays in the list to keep them.`
        : `Other people have matches at ${employer.name}, so it stays in the list.`,
    });
    return;
  }
  await db.delete(employersTable).where(eq(employersTable.id, id));
  await logActivity(userId, "run", `Removed ${employer.name} from the scan`);
  res.status(204).end();
});

export default router;
