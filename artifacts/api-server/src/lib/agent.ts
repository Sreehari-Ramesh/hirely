import {
  db,
  usersTable,
  cvsTable,
  answersTable,
  jobsTable,
  matchesTable,
  questionsTable,
  runsTable,
  type AnswerRow,
  type JobRow,
  type RunRow,
  type User,
  type CvRow,
} from "@workspace/db";
import { and, desc, eq, gte, lt, notInArray } from "drizzle-orm";
import { visibleJobs } from "./jobVisibility";
import { describeAiError } from "@workspace/integrations-openai-ai-server";
import { batchProcess, isTransientError } from "@workspace/integrations-openai-ai-server/batch";
import { scoreJob } from "./ai";
import { reviewDecision } from "./fitGate";
import { releaseAutoSkipped } from "./releaseAutoSkipped";
import { countOpenJobs, refreshEmployers } from "./employers";
import { searchWorkableFor } from "./workable";
import { logActivity } from "./activity";
import { logger } from "./logger";
import { autoPrepare } from "./prepare";
import { runScheduledLinkedIn } from "./linkedinApply";
import { runScheduledUnattendedSends } from "./unattendedApply";

/** Max jobs the AI scores per run, per user. Keeps cost and time bounded. */
const MAX_SCORED_PER_RUN = 25;

/** A "running" row older than this is treated as abandoned (crash or restart). */
export const STALE_RUN_MS = 15 * 60 * 1000;

const STALE_RUN_MESSAGE =
  "Run was interrupted before it finished (the server restarted or the run stalled). It will run again at the next slot, or start it manually.";

/** Runs owned by this process. The DB row is the cross-restart source of truth. */
const running = new Set<number>();

/** True if this process is running the user's agent, or a recent run row is still marked running. */
export async function isRunInProgress(userId: number, now = new Date()): Promise<boolean> {
  if (running.has(userId)) return true;
  const [row] = await db
    .select({ id: runsTable.id })
    .from(runsTable)
    .where(
      and(
        eq(runsTable.userId, userId),
        eq(runsTable.status, "running"),
        gte(runsTable.startedAt, new Date(now.getTime() - STALE_RUN_MS)),
      ),
    )
    .limit(1);
  return !!row;
}

/**
 * Marks runs stuck in "running" as failed. At boot nothing is running in this
 * process, so every running row is orphaned (`all`); later sweeps only touch
 * rows older than STALE_RUN_MS that this process is not running. The slot key
 * is cleared so a missed scheduled slot can be caught up.
 */
export async function failStaleRuns(opts: { all?: boolean } = {}, now = new Date()): Promise<number> {
  const conds = [eq(runsTable.status, "running")];
  if (!opts.all) conds.push(lt(runsTable.startedAt, new Date(now.getTime() - STALE_RUN_MS)));
  if (running.size) conds.push(notInArray(runsTable.userId, [...running]));
  const rows = await db
    .update(runsTable)
    .set({ status: "failed", error: STALE_RUN_MESSAGE, slotKey: null, finishedAt: now })
    .where(and(...conds))
    .returning({ id: runsTable.id, userId: runsTable.userId });
  if (rows.length) logger.warn({ runIds: rows.map((r) => r.id) }, "Marked interrupted runs as failed");
  return rows.length;
}

const STOP = new Set([
  "and", "or", "the", "of", "a", "an", "in", "for", "to", "with", "at", "on",
  "senior", "junior", "sr", "jr", "lead", "head", "ii", "iii", "i", "-", "&",
]);

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/** Cheap keyword relevance used only to choose which jobs the AI should
 * score first; it never decides the match score itself. */
export function relevance(user: User, cvs: CvRow[], job: JobRow): number {
  const titleToks = new Set(tokens(`${job.title} ${job.department ?? ""}`));
  const desc = job.description.toLowerCase();
  let score = 0;
  const targets = [...user.targetTitles, ...cvs.flatMap((c) => c.titles)];
  for (const t of targets) {
    const tt = tokens(t);
    if (!tt.length) continue;
    const hits = tt.filter((x) => titleToks.has(x)).length;
    score += (hits / tt.length) * 10;
    if (job.title.toLowerCase().includes(t.toLowerCase())) score += 10;
  }
  const skills = new Set(cvs.flatMap((c) => c.skills.map((s) => s.toLowerCase())));
  for (const s of skills) if (s.length > 2 && desc.includes(s)) score += 1;
  if (user.excludedCompanies.some((c) => c && job.company.toLowerCase().includes(c.toLowerCase())))
    return -1;
  if (user.excludedTitles.some((t) => t && job.title.toLowerCase().includes(t.toLowerCase())))
    return -1;
  if (user.targetLocations.length) {
    const loc = job.location.toLowerCase();
    const wantsLoc = user.targetLocations.some((l) => loc.includes(l.toLowerCase()));
    if (wantsLoc) score += 2;
  }
  if (user.workModes.length && job.workMode && !user.workModes.includes(job.workMode))
    score -= 3;
  return score;
}

/**
 * Scores one job with the AI and stores the match with its open questions.
 * Returns null if a scored match already exists. A job the user tracked without
 * scoring keeps its status and gets the score filled in.
 */
export async function scoreAndSave(
  user: User,
  cvs: CvRow[],
  answers: AnswerRow[],
  job: JobRow,
): Promise<{ matchId: number; includeInAutoPrepare: boolean } | null> {
  const s = await scoreJob(user, cvs, answers, job);
  const decision = reviewDecision(s.score, user.minMatchScore, s.questions.length);
  const scored = {
    cvId: s.cvId,
    score: s.score,
    verdict: s.verdict,
    strengths: s.strengths,
    gaps: s.gaps,
    requirements: s.requirements,
    adjustments: s.adjustments,
    scoredBy: "ai",
  };
  const [m] = await db
    .insert(matchesTable)
    .values({ userId: user.id, jobId: job.id, ...scored, status: decision.status, skipReason: decision.skipReason })
    .onConflictDoUpdate({
      target: [matchesTable.userId, matchesTable.jobId],
      set: scored,
      setWhere: eq(matchesTable.scoredBy, "none"),
    })
    .returning();
  if (!m) return null;
  if (s.questions.length) {
    await db.insert(questionsTable).values(
      s.questions.map((q) => ({
        userId: user.id,
        matchId: m.id,
        question: q.question,
        why: q.why || "This application asks for it and it is not in your CV or answers.",
      })),
    );
  }
  // A job already on the board was approved by the user, so it is not queued again.
  return { matchId: m.id, includeInAutoPrepare: decision.includeInAutoPrepare && m.status === "new" };
}

export async function startRun(
  userId: number,
  trigger: "manual" | "scheduled",
  slotKey?: string,
): Promise<RunRow | null> {
  if (await isRunInProgress(userId)) return null;
  let run: RunRow;
  try {
    [run] = await db
      .insert(runsTable)
      .values({ userId, trigger, slotKey: slotKey ?? null, status: "running" })
      .returning();
  } catch (err) {
    // Unique (userId, slotKey) — this scheduled slot already ran.
    if (slotKey) return null;
    throw err;
  }
  running.add(userId);
  void executeRun(userId, run.id, trigger)
    .catch((err) => logger.error({ err, userId }, "Agent run crashed"))
    .finally(() => running.delete(userId));
  return run;
}

async function executeRun(userId: number, runId: number, trigger: "manual" | "scheduled"): Promise<void> {
  let jobsScanned = 0;
  let newMatches = 0;
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user) throw new Error("User not found");
    const cvs = await db
      .select()
      .from(cvsTable)
      .where(eq(cvsTable.userId, userId))
      .orderBy(desc(cvsTable.isDefault), cvsTable.id);
    if (!cvs.length) throw new Error("Upload at least one CV before the agent can score jobs.");
    const answers = await db.select().from(answersTable).where(eq(answersTable.userId, userId));
    await releaseAutoSkipped(userId);

    await Promise.all([refreshEmployers(), searchWorkableFor(user, cvs.flatMap((c) => c.titles))]);
    jobsScanned = await countOpenJobs();

    const activeJobs = await db.select().from(jobsTable).where(and(eq(jobsTable.active, true), visibleJobs(userId)));
    const existing = await db
      .select({ jobId: matchesTable.jobId })
      .from(matchesTable)
      .where(eq(matchesTable.userId, userId));
    const seen = new Set(existing.map((m) => m.jobId));

    const hasTargets = user.targetTitles.length > 0;
    const candidates = activeJobs
      .filter((j) => !seen.has(j.id))
      .map((j) => ({ job: j, rel: relevance(user, cvs, j) }))
      .filter((c) => c.rel >= 0 && (!hasTargets || c.rel > 0))
      .sort((a, b) => b.rel - a.rel)
      .slice(0, MAX_SCORED_PER_RUN)
      .map((c) => c.job);

    let failures = 0;
    let lastFailure: unknown = null;
    const passedIds: number[] = [];
    await batchProcess(
      candidates,
      async (job) => {
        const saved = await scoreAndSave(user, cvs, answers, job);
        if (!saved) return;
        newMatches++;
        if (saved.includeInAutoPrepare) passedIds.push(saved.matchId);
      },
      {
        concurrency: 6,
        retries: 2,
        // Transient errors (429, 5xx, timeouts) are retried by batchProcess; this runs once they are exhausted.
        onFailure: (err, job) => {
          failures++;
          lastFailure = err;
          logger.warn({ err, jobId: job.id, transient: isTransientError(err) }, "Scoring failed");
        },
      },
    );

    const prepared = await autoPrepare(user, passedIds);
    const unattended = trigger === "scheduled" ? await runScheduledUnattendedSends(user, passedIds) : null;
    const linkedin = trigger === "scheduled" ? await runScheduledLinkedIn(user) : null;

    const failNote =
      failures && failures === candidates.length
        ? `Scoring failed for all ${failures} jobs: ${describeAiError(lastFailure)}`
        : null;
    await db
      .update(runsTable)
      .set({
        status: failNote ? "failed" : "completed",
        jobsScanned,
        newMatches,
        error: failNote,
        finishedAt: new Date(),
      })
      .where(eq(runsTable.id, runId));
    await logActivity(
      userId,
      "run",
      candidates.length
        ? `Scanned ${jobsScanned} UAE openings, scored ${candidates.length - failures} new ones${prepared ? `, ${prepared} prepared automatically` : ""}${unattended?.sent ? `, ${unattended.sent} emailed to recruiters` : ""}${linkedin?.emailed ? `, ${linkedin.emailed} LinkedIn post${linkedin.emailed === 1 ? "" : "s"} emailed to you` : ""}`
        : `Scanned ${jobsScanned} UAE openings. Nothing new that fits your targets this time`,
    );
  } catch (err) {
    const message = describeAiError(err);
    await db
      .update(runsTable)
      .set({ status: "failed", jobsScanned, newMatches, error: message, finishedAt: new Date() })
      .where(and(eq(runsTable.id, runId)));
    await logActivity(userId, "run", `Run stopped: ${message}`);
  }
}
