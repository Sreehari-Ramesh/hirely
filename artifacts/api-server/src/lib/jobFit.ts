/**
 * Buckets the free keyword relevance for the job browser. Relevance adds 10 for
 * a full title match and 10 more for the exact phrase, so 10 means one target
 * title is fully present. Below half a title match there is nothing to claim.
 */
export function fitFor(relevance: number): "strong" | "possible" | null {
  if (relevance >= 10) return "strong";
  if (relevance >= 5) return "possible";
  return null;
}

/** Keeps a user-supplied link only when it is a normal web address. */
export function safeJobUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return "";
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
