import { db, employersTable, jobsTable, type EmployerRow } from "@workspace/db";
import { and, eq, isNull, lt, notInArray, sql } from "drizzle-orm";
import { fetchEmployerJobs, type BoardSource, type FetchedJob } from "./sources";
import { dedupeDiscoveredJobs } from "./dedupeJobs";
import { logger } from "./logger";

interface SeedEmployer {
  name: string;
  source: BoardSource;
  slug: string;
}

// Every Greenhouse, Lever and Ashby slug was checked against the live board and
// had UAE openings at the time it was added.
const SEED_EMPLOYERS: SeedEmployer[] = [
  { name: "Careem", source: "greenhouse", slug: "careem" },
  { name: "Tamara", source: "greenhouse", slug: "tamara" },
  { name: "Binance", source: "greenhouse", slug: "binance" },
  { name: "Bybit", source: "greenhouse", slug: "bybit" },
  { name: "OKX", source: "greenhouse", slug: "okx" },
  { name: "MongoDB", source: "greenhouse", slug: "mongodb" },
  { name: "GitLab", source: "greenhouse", slug: "gitlab" },
  { name: "Scale AI", source: "greenhouse", slug: "scaleai" },
  { name: "Deliveroo", source: "greenhouse", slug: "deliveroo" },
  { name: "Thndr", source: "ashby", slug: "thndr" },
  { name: "Aldar", source: "lever", slug: "aldar" },
  { name: "Crypto.com", source: "lever", slug: "crypto" },
  { name: "Palantir", source: "lever", slug: "palantir" },
  { name: "Ziina", source: "ashby", slug: "ziina" },
  { name: "Lean Technologies", source: "ashby", slug: "leantech" },
  { name: "Airwallex", source: "ashby", slug: "airwallex" },
  { name: "Snowflake", source: "ashby", slug: "snowflake" },
  { name: "OpenAI", source: "ashby", slug: "openai" },
  { name: "Pure Storage", source: "greenhouse", slug: "purestorage" },
  { name: "Datadog", source: "greenhouse", slug: "datadog" },
  { name: "Point72", source: "greenhouse", slug: "point72" },
  { name: "Coinbase", source: "greenhouse", slug: "coinbase" },
  { name: "Thunes", source: "greenhouse", slug: "thunes" },
  { name: "Netskope", source: "greenhouse", slug: "netskope" },
  { name: "Databricks", source: "greenhouse", slug: "databricks" },
  { name: "Collibra", source: "greenhouse", slug: "collibra" },
  { name: "Celonis", source: "greenhouse", slug: "celonis" },
  { name: "Taptap Send", source: "ashby", slug: "taptapsend" },
  { name: "Cohere", source: "ashby", slug: "cohere" },
  { name: "ElevenLabs", source: "ashby", slug: "elevenlabs" },
  { name: "Redis", source: "ashby", slug: "redis" },
  { name: "UiPath", source: "ashby", slug: "uipath" },
  { name: "Keyrock", source: "ashby", slug: "keyrock" },
  { name: "Hopper", source: "ashby", slug: "hopper" },
  { name: "Cerebras", source: "ashby", slug: "cerebras" },
  // Chemistry, materials and laboratory employers. Each job site was checked by
  // hand and its robots.txt allows reading; some have no UAE openings at times.
  { name: "Borouge", source: "successfactors", slug: "careers.borouge.com" },
  { name: "Fertiglobe", source: "successfactors", slug: "careers.fertiglobe.com" },
  { name: "EMSTEEL", source: "successfactors", slug: "careers.emsteel.com" },
  { name: "Julphar", source: "successfactors", slug: "careers.julphar.net" },
  { name: "BASF", source: "successfactors", slug: "basf.jobs" },
  { name: "Clariant", source: "successfactors", slug: "careers.clariant.com" },
  { name: "Bureau Veritas", source: "successfactors", slug: "careers.bureauveritas.com" },
  { name: "Halliburton", source: "successfactors", slug: "jobs.halliburton.com" },
];

export function careersUrl(source: BoardSource, slug: string): string {
  switch (source) {
    case "greenhouse":
      return `https://job-boards.greenhouse.io/${encodeURIComponent(slug)}`;
    case "lever":
      return `https://jobs.lever.co/${encodeURIComponent(slug)}`;
    case "ashby":
      return `https://jobs.ashbyhq.com/${encodeURIComponent(slug)}`;
    case "successfactors":
      return `https://${slug}/`;
  }
}

export async function seedEmployers(): Promise<void> {
  for (const e of SEED_EMPLOYERS) {
    await db
      .insert(employersTable)
      .values({ ...e, careersUrl: careersUrl(e.source, e.slug) })
      .onConflictDoUpdate({
        target: [employersTable.source, employersTable.slug],
        set: { name: e.name },
      });
  }
}

const STALE_MS = 2 * 60 * 60 * 1000;
/** Rows per bulk upsert; keeps each statement well under Postgres' parameter limit. */
const UPSERT_CHUNK = 200;
let scanPromise: Promise<number> | null = null;

/** Refresh every employer whose board was not scanned in the last 2 hours.
 * Returns the number of active UAE jobs after the scan. Concurrent callers
 * share the same in-flight scan. */
export function refreshEmployers(force = false): Promise<number> {
  if (!scanPromise) {
    scanPromise = doRefresh(force).finally(() => {
      scanPromise = null;
    });
  }
  return scanPromise;
}

/** Saves one employer's UAE openings and closes the ones that are gone. Never throws. */
export async function scanEmployer(employer: EmployerRow, fetched?: FetchedJob[]): Promise<void> {
  try {
    const jobs = dedupeDiscoveredJobs(
      (fetched ?? (await fetchEmployerJobs(employer))).map((job) => ({ ...job, source: employer.source })),
    ).kept;
    const valid = jobs.filter((j) => j.url && j.title);
    const seenIds = valid.map((j) => j.externalId);
    // One upsert per chunk instead of one round trip per job.
    for (let i = 0; i < valid.length; i += UPSERT_CHUNK) {
      await db
        .insert(jobsTable)
        .values(
          valid.slice(i, i + UPSERT_CHUNK).map((j) => ({
            employerId: employer.id,
            source: employer.source,
            externalId: j.externalId,
            company: employer.name,
            title: j.title,
            location: j.location,
            department: j.department,
            workMode: j.workMode,
            url: j.url,
            description: j.description.slice(0, 20000),
            postedAt: j.postedAt,
            active: true,
          })),
        )
        .onConflictDoUpdate({
          target: [jobsTable.source, jobsTable.externalId],
          set: {
            title: sql`excluded.title`,
            location: sql`excluded.location`,
            department: sql`excluded.department`,
            workMode: sql`excluded.work_mode`,
            url: sql`excluded.url`,
            description: sql`excluded.description`,
            active: true,
            lastSeenAt: new Date(),
          },
        });
    }
    // Postings that disappeared from the board are closed.
    const closeCond = seenIds.length
      ? and(
          eq(jobsTable.employerId, employer.id),
          notInArray(jobsTable.externalId, seenIds),
        )
      : eq(jobsTable.employerId, employer.id);
    await db
      .update(jobsTable)
      .set({ active: false })
      .where(closeCond);
    await db
      .update(employersTable)
      .set({ lastScannedAt: new Date(), lastError: null })
      .where(eq(employersTable.id, employer.id));
    logger.info(
      { employer: employer.name, uaeJobs: jobs.length },
      "Scanned employer board",
    );
  } catch (err) {
    logger.warn({ err, employer: employer.name }, "Employer scan failed");
    await db
      .update(employersTable)
      .set({ lastError: String((err as Error).message ?? err) })
      .where(eq(employersTable.id, employer.id));
  }
}

async function doRefresh(force: boolean): Promise<number> {
  const employers = await db.select().from(employersTable);
  const now = Date.now();
  const due = employers.filter(
    (e) =>
      force ||
      !e.lastScannedAt ||
      now - e.lastScannedAt.getTime() > STALE_MS,
  );

  await Promise.all(due.map((employer) => scanEmployer(employer)));

  // Safety: very old jobs that were never re-seen are treated as closed.
  await db
    .update(jobsTable)
    .set({ active: false })
    .where(and(isNull(jobsTable.ownerUserId), lt(jobsTable.lastSeenAt, new Date(now - 7 * 24 * 3600 * 1000))));

  return countOpenJobs();
}

/** Active openings every user can see. */
export async function countOpenJobs(): Promise<number> {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobsTable)
    .where(and(eq(jobsTable.active, true), isNull(jobsTable.ownerUserId)));
  return count;
}
