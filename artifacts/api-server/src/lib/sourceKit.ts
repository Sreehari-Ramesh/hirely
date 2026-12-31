/** What every job source shares. Kept apart so each reader can be tested on its own. */
export interface FetchedJob {
  externalId: string;
  title: string;
  location: string;
  department: string | null;
  workMode: "onsite" | "hybrid" | "remote" | null;
  url: string;
  description: string;
  postedAt: Date | null;
}

const UAE_KEYWORDS = [
  "dubai",
  "abu dhabi",
  "abudhabi",
  "sharjah",
  "ajman",
  "ras al khaim",
  "al ain",
  "jebel ali",
  "ruwais",
  "fujairah",
  "umm al quwain",
  "united arab emirates",
  "uae",
];

export function isUaeLocation(text: string): boolean {
  const t = text.toLowerCase();
  return UAE_KEYWORDS.some((k) =>
    k === "uae" || k === "al ain" ? new RegExp(`\\b${k}\\b`).test(t) : t.includes(k),
  );
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
  "&rsquo;": "'",
  "&lsquo;": "'",
  "&ldquo;": '"',
  "&rdquo;": '"',
  "&ndash;": "-",
  "&mdash;": "-",
  "&bull;": "-",
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(?:x([0-9a-f]{1,6})|(\d{1,7}));/gi, (_m, hex, dec) => {
      const code = hex ? parseInt(hex, 16) : Number(dec);
      if (code === 160) return " ";
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/&[a-z0-9]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? " ");
}

export function htmlToText(html: string): string {
  // Greenhouse content is HTML-escaped once, so decode first, then strip tags.
  const decoded = decodeEntities(html);
  return decodeEntities(
    decoded
      .replace(/<(br|\/p|\/li|\/h[1-6]|\/div)[^>]*>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\n- ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

export function normaliseWorkMode(v: unknown): FetchedJob["workMode"] {
  const s = String(v ?? "").toLowerCase();
  if (s.includes("remote")) return "remote";
  if (s.includes("hybrid")) return "hybrid";
  if (s.includes("onsite") || s.includes("on-site") || s.includes("on_site") || s.includes("in office"))
    return "onsite";
  return null;
}

export class HttpStatusError extends Error {
  constructor(readonly status: number, host: string) {
    super(`${status} from ${host}`);
  }
}

/** The site's robots.txt rules out reading its jobs. */
export class ReadingRefusedError extends Error {
  constructor(readonly host: string) {
    super(`${host} asks not to be read automatically`);
  }
}

/** Fetches JSON, retrying once (after a short backoff) on 5xx or network errors. */
export async function getJson(url: string, attempts = 2): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Hirely/1.0 (+job discovery)" },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new HttpStatusError(res.status, new URL(url).host);
      return await res.json();
    } catch (err) {
      const retryable = !(err instanceof HttpStatusError) || err.status >= 500;
      if (!retryable || attempt >= attempts) throw err;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

const DETAIL_FRESH_MS = 24 * 60 * 60 * 1000;
const DETAIL_MAX = 5000;
const details = new Map<string, { at: number; job: FetchedJob | null }>();

/** Job pages rarely change, so each is read at most once a day. Null means "not a UAE job". */
export async function readJobOnce(key: string, load: () => Promise<FetchedJob | null>): Promise<FetchedJob | null> {
  const hit = details.get(key);
  if (hit && Date.now() - hit.at < DETAIL_FRESH_MS) return hit.job;
  const job = await load();
  details.delete(key);
  details.set(key, { at: Date.now(), job });
  if (details.size > DETAIL_MAX) details.delete(details.keys().next().value!);
  return job;
}
