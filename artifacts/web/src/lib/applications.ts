import type { Application } from "@workspace/api-client-react";
import { gulfDay, statusMeta } from "@/lib/format";

export function isFollowUpDue(a: Application, now = Date.now()): boolean {
  return a.status === "submitted" && !!a.followUpAt && new Date(a.followUpAt).getTime() <= now;
}

/** A short, polite nudge built only from what is on the card. No AI, so it is instant and free. */
export function followUpMessage(a: Application, name?: string | null): { subject: string; body: string } {
  const when = a.submittedAt ? ` on ${gulfDay(a.submittedAt).replace(/^\w+,? /, "")}` : "";
  return {
    subject: `Following up: ${a.job.title}`,
    body: `Dear ${a.job.company} hiring team,\n\nI applied for the ${a.job.title} role${when} and wanted to check whether there is any update on the next steps. I am still very interested in the position.\n\nI am happy to share anything else that would help.\n\nKind regards${name ? `,\n${name}` : ""}`,
  };
}

/** Quotes a CSV cell, and disarms text a spreadsheet would run as a formula. */
function cell(v: string | number | null | undefined): string {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
}

export function applicationsCsv(apps: Application[]): string {
  const head = ["Job title", "Company", "Location", "Status", "Score", "Submitted", "Follow up", "Notes", "Link"];
  const rows = apps.map((a) => [a.job.title, a.job.company, a.job.location, statusMeta[a.status].label, a.score || "", a.submittedAt?.slice(0, 10), a.followUpAt?.slice(0, 10), a.notes, a.job.url]);
  // The byte order mark makes Excel read accents and Arabic correctly.
  return "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function downloadCsv(name: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
