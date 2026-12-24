import { test } from "node:test";
import assert from "node:assert/strict";
import { nextFollowUpAt, nextSubmittedAt } from "./followUp";
import { fitFor, safeJobUrl } from "./jobFit";

const now = new Date("2026-12-24T08:00:00Z");
const later = new Date("2027-01-10T08:00:00Z");

test("submitting sets a reminder a week out", () => {
  const d = nextFollowUpAt({ previousStatus: "ready", previousFollowUpAt: null, status: "submitted" }, now);
  assert.equal(d?.toISOString(), "2026-12-31T08:00:00.000Z");
});

test("an explicit date wins over the automatic one", () => {
  const d = nextFollowUpAt({ previousStatus: "ready", previousFollowUpAt: null, status: "submitted", followUpAt: later }, now);
  assert.equal(d, later);
  assert.equal(nextFollowUpAt({ previousStatus: "submitted", previousFollowUpAt: later, followUpAt: null }, now), null);
});

test("editing notes or repeating the status keeps the reminder", () => {
  assert.equal(nextFollowUpAt({ previousStatus: "submitted", previousFollowUpAt: later }, now), later);
  assert.equal(nextFollowUpAt({ previousStatus: "submitted", previousFollowUpAt: later, status: "submitted" }, now), later);
});

test("a reply or a closed application clears the reminder", () => {
  for (const status of ["interview", "offer", "rejected", "withdrawn", "ready"]) {
    assert.equal(nextFollowUpAt({ previousStatus: "submitted", previousFollowUpAt: later, status }, now), null);
  }
});

test("fit is only claimed on a real title match", () => {
  assert.equal(fitFor(22), "strong");
  assert.equal(fitFor(10), "strong");
  assert.equal(fitFor(7), "possible");
  assert.equal(fitFor(2), null);
  assert.equal(fitFor(-1), null);
});

test("job links must be web addresses", () => {
  assert.equal(safeJobUrl("https://example.com/job"), "https://example.com/job");
  assert.equal(safeJobUrl(""), "");
  assert.equal(safeJobUrl("javascript:alert(1)"), null);
  assert.equal(safeJobUrl("not a link"), null);
});

test("only a real submission gets a submitted date", () => {
  assert.equal(nextSubmittedAt(null, "withdrawn", now), null);
  assert.equal(nextSubmittedAt(null, "submitted", now), now);
  assert.equal(nextSubmittedAt(null, "interview", now), now);
  assert.equal(nextSubmittedAt(later, "withdrawn", now), later);
  assert.equal(nextSubmittedAt(later, undefined, now), later);
  assert.equal(nextSubmittedAt(later, "ready", now), null);
});
