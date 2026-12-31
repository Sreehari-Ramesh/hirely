import { htmlToText, isUaeLocation, normaliseWorkMode, type FetchedJob } from "./sources";

const MAX_TITLES = 6;

export type WorkableJob = FetchedJob & { company: string };

export function workableSearchEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.HIRELY_WORKABLE_SEARCH?.trim().toLowerCase() !== "false";
}

/** The user's target titles, or the titles read from their CVs when none are set. */
export function searchTitles(targetTitles: string[], cvTitles: string[]): string[] {
  const clean = (list: string[]) => [
    ...new Set(list.map((t) => t.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 80)).filter(Boolean)),
  ];
  const targets = clean(targetTitles);
  return (targets.length ? targets : clean(cvTitles)).slice(0, MAX_TITLES);
}

export const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** "Dubai, Dubai, United Arab Emirates" -> "Dubai, United Arab Emirates". */
function tidyLocation(text: string): string {
  return [...new Set(text.split(",").map((p) => p.trim()).filter(Boolean))].join(", ");
}

/** Returns null for a posting that is closed, outside the UAE or missing something a job needs. */
export function parseWorkableJob(raw: unknown): WorkableJob | null {
  if (!raw || typeof raw !== "object") return null;
  const j = raw as Record<string, unknown>;
  const externalId = str(j.id);
  const title = str(j.title);
  const url = str(j.url);
  const company = str((j.company as Record<string, unknown> | undefined)?.title);
  if (!externalId || !title || !company || !url.startsWith("https://")) return null;
  if (j.state !== undefined && j.state !== "published") return null;

  const locations = Array.isArray(j.locations) ? j.locations.map(str) : [];
  const uae = locations.filter(isUaeLocation).map(tidyLocation);
  if (!uae.length) return null;

  const sections: [string, unknown][] = [["", j.description], ["Requirements", j.requirementsSection], ["Benefits", j.benefitsSection]];
  const description = sections
    .map(([heading, html]) => [heading, htmlToText(str(html))])
    .filter(([, text]) => text)
    .map(([heading, text]) => (heading ? `${heading}\n${text}` : text))
    .join("\n\n");
  const created = new Date(str(j.created));
  return {
    externalId,
    title,
    company,
    location: uae.join(" / "),
    department: str(j.department) || null,
    workMode: normaliseWorkMode(j.workplace),
    url,
    description,
    postedAt: Number.isNaN(created.getTime()) ? null : created,
  };
}
