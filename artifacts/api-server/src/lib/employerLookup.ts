import { careerSitesInHtml, findBoardInHtml, guessSlug, nameFromSlug, parseCareerLink, type Board } from "./careerLinks";
import { logger } from "./logger";
import { fetchPublicPage } from "./safeFetch";
import { BOARD_SOURCES, HttpStatusError, ReadingRefusedError, fetchEmployerJobs, getJson, type FetchedJob } from "./sources";
import { isSuccessFactorsPage } from "./successFactorsParse";

export interface FoundBoard extends Board {
  name: string;
  jobs: FetchedJob[];
  /** True when the board was guessed from the web address and the user should check it. */
  guessed: boolean;
}

/** A problem the user can act on; the message is shown as is. */
export class LookupError extends Error {}

const BY_HAND = "You can still add single jobs by hand on the Jobs page.";

/** Reads the live board. Returns null when the board does not exist. */
export async function openBoard(board: Board): Promise<FetchedJob[] | null> {
  try {
    return await fetchEmployerJobs(board);
  } catch (err) {
    if (err instanceof ReadingRefusedError) throw new LookupError(`${err.host} asks not to be read automatically, so Hirely leaves it alone. ${BY_HAND}`);
    if (err instanceof HttpStatusError && err.status < 500 && err.status !== 429) return null;
    logger.warn({ err, ...board }, "Could not read a job board");
    throw new LookupError("That job board did not answer. Try again in a minute.");
  }
}

export async function boardName(board: Board): Promise<string> {
  if (board.source === "greenhouse") {
    try {
      const data = (await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.slug)}`)) as { name?: unknown };
      if (typeof data?.name === "string" && data.name.trim()) return data.name.trim().slice(0, 80);
    } catch {
      // The slug is a fine starting point.
    }
  }
  const slug = board.source === "successfactors" ? (guessSlug(board.slug) ?? board.slug) : board.slug;
  return nameFromSlug(slug).slice(0, 80);
}

async function found(board: Board, jobs: FetchedJob[], guessed: boolean): Promise<FoundBoard> {
  return { ...board, jobs, guessed, name: await boardName(board) };
}

/** SuccessFactors sites sit on the company's own address: this page, or a careers site it links to. */
async function successFactorsHost(page: { url: URL; body: string }): Promise<string | null> {
  if (isSuccessFactorsPage(page.body)) {
    // The company's main site can carry the same code, so prefer the careers site it links to.
    const [linked] = careerSitesInHtml(page.body, page.url);
    return /^(careers?|jobs?)\.|\.jobs$/.test(page.url.hostname) || !linked ? page.url.hostname : linked.hostname;
  }
  const sites = await Promise.all(careerSitesInHtml(page.body, page.url).map((url) => fetchPublicPage(url).catch(() => null)));
  return sites.find((s) => s && isSuccessFactorsPage(s.body))?.url.hostname ?? null;
}

/** Works out which job board a pasted careers link belongs to, and reads it. */
export async function lookupEmployer(input: string): Promise<FoundBoard> {
  const link = parseCareerLink(input);
  if (link.kind === "invalid") throw new LookupError("That does not look like a web address. Paste the link to the company's careers page.");
  if (link.kind === "unsupported") {
    throw new LookupError(
      link.site === "Workable"
        ? "Workable companies are already covered: each scan searches Workable for your target titles."
        : `Hirely cannot read ${link.site}. ${BY_HAND}`,
    );
  }
  if (link.kind === "board") {
    const jobs = await openBoard(link);
    if (!jobs) throw new LookupError("There is no public job board at that link. Check it opens in your browser.");
    return found({ source: link.source, slug: link.slug }, jobs, false);
  }

  const page = await fetchPublicPage(link.url).catch((err) => {
    logger.info({ message: String((err as Error).message) }, "Could not read a careers page");
    return null;
  });
  // A careers page may simply redirect to its board.
  const landed = page ? parseCareerLink(page.url.href) : null;
  let linked: Board | null = landed?.kind === "board" ? { source: landed.source, slug: landed.slug } : page && findBoardInHtml(page.body);
  if (!linked && page) {
    const host = await successFactorsHost(page);
    if (host) linked = { source: "successfactors", slug: host };
  }
  if (linked) {
    const jobs = await openBoard(linked);
    if (jobs) return found(linked, jobs, false);
  }

  const slug = guessSlug(link.url.hostname);
  if (slug) {
    const tries = await Promise.all(
      BOARD_SOURCES.map(async (source) => ({ source, jobs: await openBoard({ source, slug }).catch(() => null) })),
    );
    // Prefer a board with UAE jobs. An empty guess is too weak to offer.
    const best = tries.filter((t) => t.jobs?.length).sort((a, b) => b.jobs!.length - a.jobs!.length)[0];
    if (best) return found({ source: best.source, slug }, best.jobs!, true);
  }
  if (landed?.kind === "unsupported") throw new LookupError(`That company uses ${landed.site}, which Hirely cannot read. ${BY_HAND}`);
  throw new LookupError(
    `Hirely could not find a job board it can read there. It works with Greenhouse, Lever, Ashby and SuccessFactors. Try opening one of the company's jobs and pasting that link. ${BY_HAND}`,
  );
}
