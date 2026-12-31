/** Phrases that read as filler in an application letter. */
export const FILLER = ["perfect fit", "hardworking", "hard-working", "dedicated", "passionate", "expertise", "leverage", "synergy", "go-getter", "results-driven", "dynamic"];

export function fillerFound(text: string): string[] {
  const t = text.toLowerCase();
  return FILLER.filter((w) => t.includes(w));
}

const GAP_PATTERNS = [
  /\b(?:cv|resume|résumé|profile|background|experience)\s+(?:does not|doesn['’]t|do not|don['’]t)\s+(?:currently\s+)?(?:state|list|mention|show|include|cover|specify|reflect|confirm)\b/i,
  /\bI\s+(?:do not|don['’]t|have not|haven['’]t|cannot|can['’]t)\s+(?:currently\s+|yet\s+)?(?:have|hold|speak|possess|meet|worked|work|used|confirm|claim)\b/i,
  /\bI\s+(?:lack|am not (?:fluent|certified|licensed|experienced|familiar))\b/i,
  /\b(?:is|are) not (?:stated|listed|mentioned|shown|included|confirmed) (?:in|on) my\b/i,
];

/** Sentences where a letter volunteers something the candidate lacks. Those
 * gaps are shown to the candidate in the app and do not belong in the letter. */
export function gapAdmissions(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => GAP_PATTERNS.some((p) => p.test(s)));
}
