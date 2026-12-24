import { formatDistanceToNowStrict } from "date-fns";

const tz = "Asia/Dubai";

export function gulfTime(iso?: string | null): string {
  if (!iso) return "--:--";
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export function gulfDay(iso?: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));
}

export function gulfDateTime(iso?: string | null): string {
  if (!iso) return "Never";
  return `${gulfDay(iso)} · ${gulfTime(iso)}`;
}

export function gulfToday(): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
}

export function gulfHour(): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(new Date()));
}

export function ago(iso?: string | null): string {
  if (!iso) return "";
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

export function countdown(iso: string, now: number): string {
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600).toString().padStart(2, "0");
  const m = Math.floor((s % 3600) / 60).toString().padStart(2, "0");
  const sec = (s % 60).toString().padStart(2, "0");
  return `${h}:${m}:${sec}`;
}

export function initials(name?: string | null): string {
  if (!name) return "·";
  const parts = name.replace(/[^\p{L}\p{N}& ]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return name.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 3);
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function scoreTone(score: number): string {
  if (score >= 80) return "#059669";
  if (score >= 65) return "#2B50E8";
  if (score >= 50) return "#B45309";
  return "#8A94A6";
}

export const workModeLabel: Record<string, string> = { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" };
export const seniorityLabel: Record<string, string> = { entry: "Entry", mid: "Mid-level", senior: "Senior", lead: "Lead", executive: "Executive" };
export const visaLabel: Record<string, string> = {
  uae_resident: "UAE resident visa",
  visit_visa: "On a visit visa",
  outside_uae: "Outside the UAE",
  needs_sponsorship: "Needs sponsorship",
};
export const portalLabel: Record<string, string> = { indeed: "Indeed", naukrigulf: "Naukrigulf", bayt: "Bayt", linkedin: "LinkedIn" };
export const sourceLabel: Record<string, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  linkedin: "LinkedIn",
  indeed: "Indeed",
  naukrigulf: "Naukrigulf",
  bayt: "Bayt",
  manual: "Added by you",
};
export const channelLabel: Record<string, string> = {
  company_site: "Company site", email: "Email", indeed: "Indeed", naukrigulf: "Naukrigulf", bayt: "Bayt", linkedin: "LinkedIn",
};
export const answerCategoryLabel: Record<string, string> = {
  personal: "Personal", work_authorization: "Work authorisation", experience: "Experience", compensation: "Compensation",
  availability: "Availability", motivation: "Motivation", other: "Other",
};
export const aed = (n?: number | null) => (n == null ? "—" : `AED ${n.toLocaleString("en-US")}`);

export const bucketMeta: Record<string, { label: string; short: string; range: string; bg: string; fg: string }> = {
  apply_now: { label: "Apply now", short: "Apply", range: "80+", bg: "#E3F7EE", fg: "#047857" },
  tailor: { label: "Tailor first", short: "Tailor", range: "65-79", bg: "#EAF0FF", fg: "#1E2F7A" },
  stretch: { label: "Stretch", short: "Stretch", range: "50-64", bg: "#FEF3C7", fg: "#92400E" },
  skip: { label: "Skip", short: "Skip", range: "<50", bg: "#EEF2F6", fg: "#5B6577" },
};

export const applicationStatuses = ["ready", "submitted", "interview", "offer", "rejected", "withdrawn"] as const;
export const statusMeta: Record<(typeof applicationStatuses)[number], { label: string; hint: string; bg: string; fg: string; dot: string }> = {
  ready: { label: "Ready", hint: "Approved, not sent yet", bg: "#EAF0FF", fg: "#1E2F7A", dot: "#2B50E8" },
  submitted: { label: "Submitted", hint: "Waiting for a reply", bg: "#E0F2FE", fg: "#075985", dot: "#0284C7" },
  interview: { label: "Interview", hint: "They want to talk", bg: "#F3E8FF", fg: "#6B21A8", dot: "#7C3AED" },
  offer: { label: "Offer", hint: "Well done", bg: "#E3F7EE", fg: "#047857", dot: "#059669" },
  rejected: { label: "Rejected", hint: "Not this time", bg: "#FFE4E9", fg: "#9F1239", dot: "#E11D48" },
  withdrawn: { label: "Withdrawn", hint: "You stepped back", bg: "#EEF2F6", fg: "#475569", dot: "#64748B" },
};
