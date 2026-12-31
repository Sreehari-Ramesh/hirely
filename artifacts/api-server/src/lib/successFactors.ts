import { robotsAllow } from "./robots";
import { fetchPublicPage } from "./safeFetch";
import { HttpStatusError, ReadingRefusedError, isUaeLocation, readJobOnce, type FetchedJob } from "./sourceKit";
import { SF_HOST, hasSuccessFactorsRobots, isSuccessFactorsPage, jobId, jobsInSearchPage, jobsInSitemap, parseJobPage, slugText } from "./successFactorsParse";

/** Up to this many jobs, every page is read, because some addresses leave the city out. */
const SMALL_SITE = 80;
const MAX_PAGES = 120;
const AT_ONCE = 3;

const isGone = (err: unknown) => err instanceof HttpStatusError && (err.status === 404 || err.status === 410);

/**
 * Reads a SuccessFactors career site through the pages it publishes for search
 * engines: its sitemap and its job pages. The host may have been typed by a
 * user, so every request goes through fetchPublicPage.
 */
export async function fetchSuccessFactors(host: string): Promise<FetchedJob[]> {
  if (!SF_HOST.test(host)) throw new HttpStatusError(404, "that address");
  const read = async (path: string, { maxBytes, timeoutMs = 25_000 }: { maxBytes?: number; timeoutMs?: number } = {}) => {
    const load = () => fetchPublicPage(new URL(path, `https://${host}/`), { maxBytes, timeoutMs });
    // One stalled page must not cost the whole company its scan.
    const page = await load().catch((err) => {
      if (err instanceof HttpStatusError && err.status < 500) throw err;
      return load();
    });
    if (page.url.hostname !== host) throw new HttpStatusError(404, host);
    return page.body;
  };
  const orEmpty = (err: unknown) => {
    if (isGone(err)) return "";
    throw err;
  };

  const robots = await read("/robots.txt").catch(orEmpty);
  if (!["/search/", "/job/", "/sitemap.xml"].every((path) => robotsAllow(robots, path)))
    throw new ReadingRefusedError(host);

  const listed = jobsInSitemap(await read("/sitemap.xml", { maxBytes: 8_000_000, timeoutMs: 60_000 }).catch(orEmpty), host);
  const small = listed.length <= SMALL_SITE;
  // The search page is large and slow. A small site is read in full, so it is only needed to recognise an unusual one.
  // Its job list ends well before 400 KB; newer sites send a megabyte with no jobs in it.
  const search = small && hasSuccessFactorsRobots(robots) ? "" : await read("/search/?q=&locationsearch=AE", { maxBytes: 400_000, timeoutMs: 45_000 });
  if (search && !isSuccessFactorsPage(search)) throw new HttpStatusError(404, host);

  const wanted = new Map<string, URL>();
  // The site's own country search misses jobs, so it only adds to the sitemap.
  for (const url of [...listed.filter((u) => small || isUaeLocation(slugText(u))), ...jobsInSearchPage(search, host)]) wanted.set(jobId(url), url);

  const queue = [...wanted.values()].slice(0, MAX_PAGES);
  const jobs: FetchedJob[] = [];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        const target = url;
        const job = await readJobOnce(target.href, async () =>
          parseJobPage(await read(target.pathname).catch(orEmpty), target, host),
        );
        if (job) jobs.push(job);
      }
    }),
  );
  return jobs;
}
