export type EmailStage = "local_draft" | "provider_draft" | "submitted" | "sent_by_hirely" | "failed";

/** Maps stored status onto the three things a customer must be able to tell apart,
 * plus the legacy Hirely-address send and a failed save. */
export function emailStage(status: string): EmailStage {
  if (status === "provider_draft") return "provider_draft";
  if (status === "submitted") return "submitted";
  if (status === "sent") return "sent_by_hirely";
  if (status === "failed") return "failed";
  return "local_draft";
}

export function emailIsEditable(status: string): boolean {
  const stage = emailStage(status);
  return stage === "local_draft" || stage === "failed" || stage === "provider_draft";
}

/** Stored statuses that mean the email already went out (by Hirely or the user). */
export const FINAL_EMAIL_STATUSES = ["sent", "submitted"] as const;

export function emailIsFinal(status: string): boolean {
  const stage = emailStage(status);
  return stage === "submitted" || stage === "sent_by_hirely";
}
