import type { BoardSource } from "./sources";

export interface Board {
  source: BoardSource;
  slug: string;
}

export type CareerLink =
  | ({ kind: "board" } & Board)
  | { kind: "unsupported"; site: string }
  | { kind: "page"; url: URL }
  | { kind: "invalid" };

const SLUG = /^[a-z0-9][a-z0-9._ -]{0,79}$/i;

/** Sites Hirely does not read, and what to call them. */
const UNSUPPORTED: [RegExp, string][] = [
  [/(^|\.)linkedin\.com$/, "LinkedIn"],
  [/(^|\.)bayt\.com$/, "Bayt"],
  [/(^|\.)naukrigulf\.com$/, "Naukrigulf"],
  [/(^|\.)indeed\.com$/, "Indeed"],
  [/(^|\.)glassdoor\.[a-z.]+$/, "Glassdoor"],
  [/(^|\.)gulftalent\.com$/, "GulfTalent"],
  [/(^|\.)smartrecruiters\.com$/, "SmartRecruiters"],
  [/(^|\.)(myworkdayjobs|myworkdaysite|workday)\.com$/, "Workday"],
  [/(^|\.)oraclecloud\.com$/, "Oracle Recruiting"],
  [/(^|\.)taleo\.net$/, "Taleo"],
  [/(^|\.)(successfactors|sapsf)\.(com|eu)$/, "SuccessFactors sign-in pages"],
  [/(^|\.)icims\.com$/, "iCIMS"],
  [/(^|\.)bamboohr\.com$/, "BambooHR"],
  [/(^|\.)teamtailor\.com$/, "Teamtailor"],
  [/(^|\.)zohorecruit\.[a-z.]+$/, "Zoho Recruit"],
  [/^jobs\.eu\.lever\.co$/, "Lever's EU site"],
  [/(^|\.)google\.[a-z.]+$/, "Google"],
];

function board(source: BoardSource, raw: string | null | undefined): Board | null {
  if (!raw) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(raw).trim();
  } catch {
    return null;
  }
  if (!SLUG.test(slug)) return null;
  return { source, slug: source === "greenhouse" ? slug.toLowerCase() : slug };
}

/** The board a job-board URL points at, or null when it is not a supported board. */
function boardFromUrl(url: URL): Board | null {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.split("/").filter(Boolean);
  if (/^(boards|job-boards)(\.eu)?\.greenhouse\.io$/.test(host))
    return board("greenhouse", path[0] === "embed" ? url.searchParams.get("for") : path[0]);
  if (/^boards-api(\.eu)?\.greenhouse\.io$/.test(host)) return board("greenhouse", path[1] === "boards" ? path[2] : null);
  if (host === "jobs.lever.co") return board("lever", path[0]);
  if (host === "api.lever.co") return board("lever", path[1] === "postings" ? path[2] : null);
  if (host === "jobs.ashbyhq.com") return board("ashby", path[0]);
  if (host === "api.ashbyhq.com") return board("ashby", path[1] === "job-board" ? path[2] : null);
  return null;
}

export function parseCareerLink(input: string): CareerLink {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[^/]+:\d/.test(text) ? text : `https://${text}`);
  } catch {
    return { kind: "invalid" };
  }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".") || url.username || url.password) return { kind: "invalid" };
  const found = boardFromUrl(url);
  if (found) return { kind: "board", ...found };
  const host = url.hostname.toLowerCase();
  if (/(^|\.)workable\.com$/.test(host)) return { kind: "unsupported", site: "Workable" };
  const site = UNSUPPORTED.find(([re]) => re.test(host));
  if (site) return { kind: "unsupported", site: site[1] };
  url.protocol = "https:";
  return { kind: "page", url };
}

const BOARD_URL = /https?:\\?\/\\?\/(?:[a-z0-9-]+\.)*(?:greenhouse\.io|lever\.co|ashbyhq\.com)[^\s"'<>`)]*/gi;

/** The first job board a company's own careers page links to or embeds. */
export function findBoardInHtml(html: string): Board | null {
  for (const [match] of html.matchAll(BOARD_URL)) {
    try {
      const found = boardFromUrl(new URL(match.replace(/\\\//g, "/").replace(/\\+$/, "").replace(/&amp;/g, "&")));
      if (found) return found;
    } catch {
      // Not a usable link; keep looking.
    }
  }
  return null;
}

/** Career sites a company's own page links to, such as "careers.example.com". */
export function careerSitesInHtml(html: string, page: URL): URL[] {
  const hosts = new Set<string>();
  for (const [, raw] of html.matchAll(/href="(https?:\/\/[^"\s]+)"/gi)) {
    try {
      const { hostname } = new URL(raw);
      if (hostname !== page.hostname && /^(careers?|jobs?)\.|\.jobs$/.test(hostname)) hosts.add(hostname);
    } catch {
      // Not a usable link; keep looking.
    }
  }
  return [...hosts].slice(0, 3).map((h) => new URL(`https://${h}/`));
}

/** "careers.example.co.ae" -> "example". Used only as a guess the user confirms. */
export function guessSlug(hostname: string): string | null {
  const parts = hostname.toLowerCase().split(".").filter(Boolean);
  if (parts.length < 2) return null;
  const secondLevel = parts.length > 2 && /^(com?|org|net|gov|ac)$/.test(parts[parts.length - 2]) && parts[parts.length - 1].length === 2;
  const label = parts[parts.length - (secondLevel ? 3 : 2)];
  return SLUG.test(label) && label.length > 2 ? label : null;
}

/** A starting point for the company name, which the user can correct. */
export function nameFromSlug(slug: string): string {
  return slug
    .split(/[-_ ]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}
