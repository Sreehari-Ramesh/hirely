import assert from "node:assert/strict";
import { test } from "node:test";
import { careerSitesInHtml, findBoardInHtml, guessSlug, nameFromSlug, parseCareerLink } from "./careerLinks";
import { fetchPublicPage, isPublicAddress } from "./safeFetch";

const board = (source: string, slug: string) => ({ kind: "board", source, slug });

test("job-board links of every shape are recognised", () => {
  for (const [link, source, slug] of [
    ["https://job-boards.greenhouse.io/Tamara", "greenhouse", "tamara"],
    ["https://job-boards.eu.greenhouse.io/bybit/jobs/5035675101", "greenhouse", "bybit"],
    ["https://boards.greenhouse.io/embed/job_board?for=careem", "greenhouse", "careem"],
    ["https://boards-api.greenhouse.io/v1/boards/careem/jobs", "greenhouse", "careem"],
    ["jobs.lever.co/aldar/123?x=1", "lever", "aldar"],
    ["  https://jobs.ashbyhq.com/Lean%20Tech/abc ", "ashby", "Lean Tech"],
  ]) assert.deepEqual(parseCareerLink(link), board(source, slug), link);
});

test("other links are sorted into pages, unreadable sites and mistakes", () => {
  assert.equal(parseCareerLink("company.com/careers").kind, "page");
  assert.equal(parseCareerLink("http://company.com/careers").kind, "page");
  assert.deepEqual(parseCareerLink("https://ae.linkedin.com/jobs"), { kind: "unsupported", site: "LinkedIn" });
  assert.equal(parseCareerLink("https://wd3.myworkdaysite.com/recruiting/acme/Jobs").kind, "unsupported");
  assert.deepEqual(parseCareerLink("https://acme.wd3.myworkdayjobs.com/en-US/x"), { kind: "unsupported", site: "Workday" });
  assert.deepEqual(parseCareerLink("https://apply.workable.com/x"), { kind: "unsupported", site: "Workable" });
  for (const bad of ["", "careers", "localhost:8090", "javascript:alert(1)", "file:///etc/passwd", "https://a:b@company.com"])
    assert.equal(parseCareerLink(bad).kind, "invalid", bad);
  assert.equal(parseCareerLink("https://notgreenhouse.io/x").kind, "page");
  assert.equal(parseCareerLink("https://jobs.lever.co.evil.com/x").kind, "page");
});

test("a board is found inside a company's own page", () => {
  assert.deepEqual(findBoardInHtml('<script src="https://boards.greenhouse.io/embed/job_board/js?for=acme&amp;b=1"></script>'), { source: "greenhouse", slug: "acme" });
  assert.deepEqual(findBoardInHtml('{"u":"https:\\/\\/jobs.lever.co\\/acme\\/1"}'), { source: "lever", slug: "acme" });
  assert.equal(findBoardInHtml("fetch(`https://boards-api.greenhouse.io/v1/boards/${token}`)"), null);
  assert.equal(findBoardInHtml("<a href='https://www.greenhouse.io/privacy'>x</a>"), null);
});

test("a careers site is found among a page's links", () => {
  const html = '<a href="https://www.acme.com/x"><a href="https://careers.acme.com/go"><a href="https://careers.acme.com/b"><a href="https://acme.jobs/">';
  assert.deepEqual(careerSitesInHtml(html, new URL("https://www.acme.com/")).map((u) => u.href), ["https://careers.acme.com/", "https://acme.jobs/"]);
});

test("names are guessed from the web address", () => {
  assert.equal(guessSlug("careers.example.com"), "example");
  assert.equal(guessSlug("www.example.co.ae"), "example");
  assert.equal(guessSlug("example.ae"), "example");
  assert.equal(nameFromSlug("taptap-send"), "Taptap Send");
});

test("private and special addresses are never contacted", async () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "2002:7f00:1::", "64:ff9b::7f00:1", "nope"])
    assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["1.1.1.1", "2606:4700:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
  for (const url of ["https://127.0.0.1/", "https://2130706433/", "https://[::1]/", "https://localhost/", "https://1.1.1.1:8443/", "http://1.1.1.1/"])
    await assert.rejects(fetchPublicPage(new URL(url)), url);
});
