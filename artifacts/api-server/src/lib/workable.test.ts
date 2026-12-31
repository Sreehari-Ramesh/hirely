import assert from "node:assert/strict";
import { test } from "node:test";
import { parseWorkableJob, searchTitles, workableSearchEnabled } from "./workableParse";

const posting = {
  id: "8dd16ece",
  title: " Junior Accountant ",
  state: "published",
  description: "<p>Join our <strong>Finance</strong> team.</p>",
  requirementsSection: "<ul><li>Odoo</li></ul>",
  benefitsSection: "",
  url: "https://jobs.workable.com/view/x/junior-accountant",
  locations: ["Dubai, Dubai, United Arab Emirates"],
  created: "2026-12-11T12:02:33.598Z",
  company: { title: "Asico" },
  department: "Finance",
  workplace: "on_site",
};

test("a posting keeps its requirements, city and work mode", () => {
  const job = parseWorkableJob(posting)!;
  assert.equal(job.title, "Junior Accountant");
  assert.equal(job.company, "Asico");
  assert.equal(job.location, "Dubai, United Arab Emirates");
  assert.equal(job.workMode, "onsite");
  assert.match(job.description, /Finance team/);
  assert.match(job.description, /Requirements\n- Odoo/);
  assert.doesNotMatch(job.description, /Benefits|</);
  assert.equal(job.postedAt?.toISOString(), "2026-12-11T12:02:33.598Z");
});

test("only UAE locations are kept", () => {
  assert.equal(parseWorkableJob({ ...posting, locations: ["Riyadh, Saudi Arabia"] }), null);
  assert.equal(parseWorkableJob({ ...posting, locations: ["TELECOMMUTE", "United Arab Emirates", "Cairo, Egypt"] })?.location, "United Arab Emirates");
});

test("closed or malformed postings are dropped", () => {
  assert.equal(parseWorkableJob({ ...posting, state: "archived" }), null);
  assert.equal(parseWorkableJob({ ...posting, url: "javascript:alert(1)" }), null);
  assert.equal(parseWorkableJob({ ...posting, company: null }), null);
  assert.equal(parseWorkableJob(null), null);
  assert.equal(parseWorkableJob({ ...posting, created: "soon" })?.postedAt, null);
});

test("target titles win over CV titles, without repeats", () => {
  assert.deepEqual(searchTitles(["Nurse", " nurse ", "Staff  Nurse"], ["Chef"]), ["nurse", "staff nurse"]);
  assert.deepEqual(searchTitles([" "], ["Chef"]), ["chef"]);
  assert.equal(searchTitles(Array.from({ length: 20 }, (_, i) => `t${i}`), []).length, 6);
});

test("search is on unless switched off", () => {
  assert.equal(workableSearchEnabled({}), true);
  assert.equal(workableSearchEnabled({ HIRELY_WORKABLE_SEARCH: "false" }), false);
});
