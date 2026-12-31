import { htmlToText, isUaeLocation, type FetchedJob } from "./sourceKit";

/** A SuccessFactors career site lives on the company's own address, so the slug is that host name. */
export const SF_HOST = /^(?=.{4,80}$)[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

export const isSuccessFactorsPage = (html: string): boolean => /rmkcdn\.successfactors\.|jobs2web/i.test(html);

/** Every SuccessFactors career site serves the same robots.txt, with these two paths in it. */
export const hasSuccessFactorsRobots = (robots: string): boolean => robots.includes("/applybutton/") && robots.includes("/talentcommunity/");

const unescape = (s: string) => s.replace(/&amp;/g, "&");
/** "/job/Dubai-Chemist/123/", or "/Brand/job/Dubai-Chemist/123/" on sites shared by several brands. */
const JOB_PATH = /^(?:\/[^/]+)?\/job\/([^/]+)\/(\d+)\/?$/;

function jobUrl(raw: string, host: string): URL | null {
  try {
    const url = new URL(unescape(raw), `https://${host}/`);
    if (url.hostname !== host || !JOB_PATH.test(url.pathname)) return null;
    url.protocol = "https:";
    url.search = url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export const jobId = (url: URL): string => JOB_PATH.exec(url.pathname)![2];

/** Job pages named in a sitemap, or in the RSS feed some sites serve in its place. */
export function jobsInSitemap(xml: string, host: string): URL[] {
  return [...xml.matchAll(/<(loc|link)>\s*([^<\s]+)\s*<\/\1>/g)].map((m) => jobUrl(m[2], host)).filter((u) => u !== null);
}

export function jobsInSearchPage(html: string, host: string): URL[] {
  return [...html.matchAll(/href="((?:\/[^/"]+)?\/job\/[^"]+)"/g)].map((m) => jobUrl(m[1], host)).filter((u) => u !== null);
}

/** Job addresses start with the city: "/job/Ras-Al-khaima-Pharmacist/733723922/". */
export function slugText(url: URL): string {
  const raw = JOB_PATH.exec(url.pathname)?.[1] ?? "";
  try {
    return decodeURIComponent(raw).replace(/[-_]+/g, " ");
  } catch {
    return raw.replace(/[-_]+/g, " ");
  }
}

/** These sites often end a place with a country code: "Dubai, DU, AE", but also "Dubai, PM, SR" for Suriname. */
export function isUaePlace(place: string): boolean {
  const parts = place.split(",").map((p) => p.trim()).filter(Boolean);
  while (parts.length > 1 && /\d/.test(parts[parts.length - 1])) parts.pop();
  const last = parts[parts.length - 1] ?? "";
  return /^[A-Z]{2}$/.test(last) ? last === "AE" : isUaeLocation(place);
}

const CITIES = ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain", "Al Ain", "Jebel Ali", "Ruwais"];

/** The inside of each element whose opening tag matches, with nested tags of the same name balanced. */
function elements(html: string, opening: RegExp): string[] {
  const found: string[] = [];
  let end = 0;
  for (const m of html.matchAll(opening)) {
    if (m.index < end) continue;
    const start = m.index + m[0].length;
    const tags = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, "gi");
    tags.lastIndex = start;
    let depth = 1;
    end = html.length;
    for (let t = tags.exec(html); t; t = tags.exec(html)) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) {
        end = t.index;
        break;
      }
    }
    found.push(html.slice(start, end));
  }
  return found;
}

const oneLine = (html: string) => htmlToText(html).replace(/\s+/g, " ").trim();
const meta = (html: string, prop: string) => oneLine(new RegExp(`itemprop="${prop}"\\s+content="([^"]*)"`).exec(html)?.[1] ?? "");

/** Older pages mark the place up; newer ones only print it. The address is the last resort. */
function placeOf(html: string, url: URL): string {
  const marked = [meta(html, "streetAddress"), meta(html, "addressLocality"), meta(html, "addressRegion"), meta(html, "addressCountry")];
  const place = [...new Set(marked.filter(Boolean))].join(", ");
  if (place) return place;
  const printed = elements(html, /<(span)\b[^>]*class="[^"]*\b(?:jobGeoLocation|rtltextaligneligible)\b[^"]*"[^>]*>/gi)
    .map(oneLine)
    .find((t) => t.length <= 120 && isUaePlace(t) && (/,/.test(t) || CITIES.some((c) => c.toLowerCase() === t.toLowerCase())));
  if (printed) return printed;
  const slug = slugText(url).toLowerCase();
  // Only the start of the address is the place; a city later on belongs to the title.
  return CITIES.find((c) => slug.startsWith(c.toLowerCase().replace(/h$/, ""))) ?? "";
}

/** Reads one job page. Null when it is not a UAE opening, or not a job page at all. */
export function parseJobPage(html: string, url: URL, host: string): FetchedJob | null {
  const title = oneLine(elements(html, /<(\w+)\b[^>]*itemprop="title"[^>]*>/gi)[0] ?? "");
  const place = placeOf(html, url);
  if (!title || !isUaePlace(place)) return null;
  const description = elements(html, /<(\w+)\b[^>]*itemprop="description"[^>]*>/gi).map(htmlToText).filter(Boolean).join("\n\n");
  const posted = new Date(meta(html, "datePosted"));
  return {
    externalId: `${host}/${jobId(url)}`,
    title,
    location: place.replace(/(^|,\s*)AE$/, "$1United Arab Emirates"),
    department: null,
    workMode: null,
    url: url.href,
    description,
    postedAt: Number.isNaN(posted.getTime()) ? null : posted,
  };
}
