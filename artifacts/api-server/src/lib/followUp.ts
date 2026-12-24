/** Days to wait after submitting before suggesting a nudge. */
export const FOLLOW_UP_DAYS = 7;

const DAY_MS = 24 * 3600 * 1000;

export interface FollowUpChange {
  previousStatus: string;
  previousFollowUpAt: Date | null;
  status?: string;
  /** undefined = not part of this change; null = the user cleared it. */
  followUpAt?: Date | null;
}

/**
 * The reminder date after a change. An explicit date always wins. Submitting
 * sets one automatically, and leaving "submitted" clears it, because the
 * employer has replied or the application is over.
 */
export function nextFollowUpAt(c: FollowUpChange, now = new Date()): Date | null {
  if (c.followUpAt !== undefined) return c.followUpAt;
  if (!c.status || c.status === c.previousStatus) return c.previousFollowUpAt;
  if (c.status === "submitted") return new Date(now.getTime() + FOLLOW_UP_DAYS * DAY_MS);
  return null;
}

/**
 * The submitted date after a status change. Moving back to "ready" clears it.
 * Withdrawing a job that was never submitted must not invent one, because the
 * weekly "submitted" counts read this date.
 */
export function nextSubmittedAt(current: Date | null, status?: string, now = new Date()): Date | null {
  if (status === "ready") return null;
  if (!status || status === "withdrawn") return current;
  return current ?? now;
}
