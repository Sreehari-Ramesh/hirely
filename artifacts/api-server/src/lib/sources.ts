import type { EmployerRow } from "@workspace/db";
import { getJson, htmlToText, isUaeLocation, normaliseWorkMode, type FetchedJob } from "./sourceKit";
import { fetchSuccessFactors } from "./successFactors";

export * from "./sourceKit";

/** Job-board systems Hirely can read company by company. */
export const BOARD_SOURCES = ["greenhouse", "lever", "ashby", "successfactors"] as const;
export type BoardSource = (typeof BOARD_SOURCES)[number];

/* eslint-disable @typescript-eslint/no-explicit-any */
async function fetchGreenhouse(slug: string): Promise<FetchedJob[]> {
  const data = (await getJson(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`,
  )) as any;
  const jobs: any[] = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs
    .filter((j) => isUaeLocation(String(j?.location?.name ?? "")))
    .map((j) => ({
      externalId: String(j.id),
      title: String(j.title ?? "").trim(),
      location: String(j.location?.name ?? ""),
      department: j.departments?.[0]?.name ?? null,
      workMode: normaliseWorkMode(j.location?.name),
      url: String(j.absolute_url ?? ""),
      description: htmlToText(String(j.content ?? "")),
      postedAt: j.first_published
        ? new Date(j.first_published)
        : j.updated_at
          ? new Date(j.updated_at)
          : null,
    }));
}

async function fetchLever(slug: string): Promise<FetchedJob[]> {
  const data = (await getJson(
    `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`,
  )) as any;
  const jobs: any[] = Array.isArray(data) ? data : [];
  return jobs
    .filter((j) => {
      const locs = [
        j?.categories?.location,
        ...(Array.isArray(j?.categories?.allLocations)
          ? j.categories.allLocations
          : []),
        j?.country === "AE" ? "uae" : "",
      ].join(" ");
      return isUaeLocation(locs);
    })
    .map((j) => {
      const lists = Array.isArray(j.lists)
        ? j.lists
            .map(
              (l: any) =>
                `${l.text}\n${htmlToText(String(l.content ?? ""))}`,
            )
            .join("\n\n")
        : "";
      return {
        externalId: String(j.id),
        title: String(j.text ?? "").trim(),
        location: String(j.categories?.location ?? "UAE"),
        department: j.categories?.team ?? j.categories?.department ?? null,
        workMode: normaliseWorkMode(j.workplaceType),
        url: String(j.hostedUrl ?? ""),
        description: [j.descriptionPlain, lists, j.additionalPlain]
          .filter(Boolean)
          .join("\n\n")
          .trim(),
        postedAt: j.createdAt ? new Date(Number(j.createdAt)) : null,
      };
    });
}

async function fetchAshby(slug: string): Promise<FetchedJob[]> {
  const data = (await getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`,
  )) as any;
  const jobs: any[] = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs
    .filter((j) => j?.isListed !== false)
    .filter((j) => {
      const locs = JSON.stringify([
        j?.location,
        j?.secondaryLocations,
        j?.address,
      ]);
      return isUaeLocation(locs);
    })
    .map((j) => ({
      externalId: String(j.id),
      title: String(j.title ?? "").trim(),
      location: String(j.location ?? "UAE"),
      department: j.department ?? j.team ?? null,
      workMode: j.isRemote ? "remote" : normaliseWorkMode(j.workplaceType),
      url: String(j.jobUrl ?? j.applyUrl ?? ""),
      description: String(
        j.descriptionPlain ?? htmlToText(String(j.descriptionHtml ?? "")),
      ).trim(),
      postedAt: j.publishedAt ? new Date(j.publishedAt) : null,
    }));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function fetchEmployerJobs(
  employer: Pick<EmployerRow, "source" | "slug">,
): Promise<FetchedJob[]> {
  switch (employer.source as BoardSource) {
    case "greenhouse":
      return fetchGreenhouse(employer.slug);
    case "lever":
      return fetchLever(employer.slug);
    case "ashby":
      return fetchAshby(employer.slug);
    case "successfactors":
      return fetchSuccessFactors(employer.slug);
    default:
      throw new Error(`Unknown source ${employer.source}`);
  }
}
