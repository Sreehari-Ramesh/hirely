import { db, jobsTable, type User } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";
import { getJson } from "./sources";
import { parseWorkableJob, searchTitles, str, workableSearchEnabled, type WorkableJob } from "./workableParse";

/**
 * Workable's public job board, searched with each user's own target titles.
 * Only the title and the country are sent: never a name, email or CV.
 */
const SEARCH_URL = "https://jobs.workable.com/api/v1/jobs";
const COUNTRY = "United Arab Emirates";
/** 20 jobs a page. */
const MAX_PAGES = 3;
/** The same title is not searched again within this time, whoever asks. */
const FRESH_MS = 2 * 60 * 60 * 1000;
/** No new request starts after this, so a slow board cannot hold up a scan. */
const BUDGET_MS = 45_000;

const searchedAt = new Map<string, number>();

async function searchTitle(title: string, deadline: number): Promise<WorkableJob[]> {
  const found: WorkableJob[] = [];
  let pageToken = "";
  for (let page = 0; page < MAX_PAGES && Date.now() < deadline; page++) {
    const params = new URLSearchParams({ query: title, location: COUNTRY });
    if (pageToken) params.set("pageToken", pageToken);
    const data = (await getJson(`${SEARCH_URL}?${params}`)) as { jobs?: unknown; nextPageToken?: unknown } | null;
    if (!Array.isArray(data?.jobs)) throw new Error("Workable returned an unexpected response");
    for (const raw of data.jobs) {
      const job = parseWorkableJob(raw);
      if (job) found.push(job);
    }
    pageToken = str(data.nextPageToken);
    if (!pageToken) break;
  }
  return found;
}

async function save(jobs: WorkableJob[]): Promise<void> {
  const unique = [...new Map(jobs.map((j) => [j.externalId, j])).values()];
  if (!unique.length) return;
  await db
    .insert(jobsTable)
    .values(unique.map((j) => ({ ...j, source: "workable", description: j.description.slice(0, 20000), active: true })))
    .onConflictDoUpdate({
      target: [jobsTable.source, jobsTable.externalId],
      set: {
        company: sql`excluded.company`,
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

/**
 * Adds UAE openings for the user's titles to the shared job list. Titles are
 * searched one at a time to stay light on the board. A failure is logged and
 * never stops the scan. A job missing from a search is not closed, because a
 * search only shows the first pages; the 7-day rule in employers.ts closes it.
 */
export async function searchWorkableFor(user: Pick<User, "targetTitles">, cvTitles: string[]): Promise<void> {
  if (!workableSearchEnabled()) return;
  const deadline = Date.now() + BUDGET_MS;
  for (const title of searchTitles(user.targetTitles, cvTitles)) {
    if (Date.now() >= deadline) return;
    if (Date.now() - (searchedAt.get(title) ?? 0) < FRESH_MS) continue;
    try {
      const jobs = await searchTitle(title, deadline);
      await save(jobs);
      searchedAt.set(title, Date.now());
      logger.info({ uaeJobs: jobs.length }, "Searched Workable for a target title");
    } catch (err) {
      logger.warn({ err }, "Workable search failed");
      return;
    }
  }
}
