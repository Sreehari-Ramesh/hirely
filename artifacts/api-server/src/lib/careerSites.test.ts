import assert from "node:assert/strict";
import { test } from "node:test";
import { robotsAllow } from "./robots";
import { htmlToText, isUaeLocation } from "./sourceKit";
import { SF_HOST, isUaePlace, jobsInSearchPage, jobsInSitemap, parseJobPage, slugText } from "./successFactorsParse";

const HOST = "careers.acme.com";
const page = (path: string) => new URL(path, `https://${HOST}`);

test("robots.txt rules are followed", () => {
  const sf = "User-agent: *\r\nDisallow: /services/\r\nDisallow: /error\r\n";
  assert.equal(robotsAllow(sf, "/job/x/1/"), true);
  assert.equal(robotsAllow(sf, "/services/recruiting"), false);
  const wd = "User-agent: *\nAllow: /Careers/\nDisallow: /";
  assert.equal(robotsAllow(wd, "/Careers/"), true);
  assert.equal(robotsAllow(wd, "/wday/cxs/x"), false);
  assert.equal(robotsAllow("User-agent: LinkedInBot\nAllow: /\nUser-agent: *\nDisallow: /", "/x"), false);
  assert.equal(robotsAllow("User-agent: a\nUser-agent: Hirely\nDisallow: /\n\nUser-agent: *\nAllow: /", "/x"), false);
  assert.equal(robotsAllow("User-agent: *\nDisallow: */apply$", "/a/apply"), false);
  assert.equal(robotsAllow("User-agent: *\nDisallow:", "/x"), true);
  assert.equal(robotsAllow("", "/x"), true);
});

test("job addresses are read from sitemaps, feeds and search pages, on the same site only", () => {
  const xml = `<url><loc>https://${HOST}/job/Al-Ain-Lab-&amp;-Technician/12/</loc></url><url><loc>https://${HOST}/about</loc></url>
    <item><link>https://${HOST}/job/Dubai-Chemist/13/</link></item><loc>https://evil.com/job/Dubai-X/14/</loc>`;
  assert.deepEqual(jobsInSitemap(xml, HOST).map((u) => u.pathname), ["/job/Al-Ain-Lab-&-Technician/12/", "/job/Dubai-Chemist/13/"]);
  const [branded] = jobsInSitemap(`<loc>https://${HOST}/Coatings/job/Dubai-Chemist-201400/15/</loc>`, HOST);
  assert.equal(slugText(branded), "Dubai Chemist 201400");
  assert.equal(slugText(page("/job/Ras-Al-khaima-Specialist-QA-%28Sterile%29/1/")), "Ras Al khaima Specialist QA (Sterile)");
  assert.equal(jobsInSearchPage('<a href="/job/Chemist/9/" class="jobTitle-link">x</a><a href="/go/x/1/">', HOST).length, 1);
});

test("UAE places are told apart from look-alikes", () => {
  for (const p of ["Dubai, DU, AE", "Al Ain, AE", "AZ, AE, 12345", "Ras Al khaima, United Arab Emirates", "ABU DHABI, United Arab Emirates"]) assert.equal(isUaePlace(p), true, p);
  for (const p of ["Dubai, PM, SR", "APO, AE, US, 09012", "Saudi Arabia", "", "Victoria, TX, US, 77905-5555"]) assert.equal(isUaePlace(p), false, p);
  assert.equal(isUaeLocation("Royal Ainsley"), false);
});

test("an older job page is read from its markup", () => {
  const html = `<h1><span itemprop="title" class="rtltextaligneligible">Chemist &amp; Analyst</span></h1>
    <meta itemprop="streetAddress" content="Al Ain, AE"><meta itemprop="datePosted" content="Fri Dec 18 00:00:00 UTC 2026">
    <span itemprop="description"><span class="jobdescription"><p>Run <span>XRF</span> tests</p><ul><li>GC&#45;MS</li></ul></span></span><span>Footer</span>`;
  const job = parseJobPage(html, page("/job/Al-Ain-Chemist/7/"), HOST)!;
  assert.equal(job.title, "Chemist & Analyst");
  assert.equal(job.location, "Al Ain, United Arab Emirates");
  assert.equal(job.externalId, `${HOST}/7`);
  assert.equal(job.postedAt?.toISOString(), "2026-12-18T00:00:00.000Z");
  assert.match(job.description, /XRF tests[\s\S]*- GC-MS/);
  assert.doesNotMatch(job.description, /Footer/);
  assert.equal(parseJobPage(html.replace("Al Ain, AE", "Dubai, PM, SR"), page("/job/Dubai-Chemist/7/"), HOST), null);
});

test("a newer job page prints its place, and may repeat its description", () => {
  const css = '<style>span[itemprop="title"]{} span[itemprop="description"]{}</style>';
  const body = (place: string) => `${css}<span itemprop="title" class="rtltextaligneligible">Lab Lead</span><span class="rtltextaligneligible">${place}</span>
    <span itemprop="description" class="rtltextaligneligible">Part one</span><span itemprop="description" class="rtltextaligneligible">Part two</span>`;
  const job = parseJobPage(body("ABU DHABI, United Arab Emirates "), page("/job/ABU-DHABI-Lab-Lead/8/"), HOST)!;
  assert.equal(job.location, "ABU DHABI, United Arab Emirates");
  assert.equal(job.description, "Part one\n\nPart two");
  assert.equal(parseJobPage(body("Full time"), page("/job/Dubai-Lab-Lead/8/"), HOST)?.location, "Dubai");
  assert.equal(parseJobPage(body("Pune, India"), page("/job/Pune-Manager-Dubai-Desk/8/"), HOST), null);
  assert.equal(parseJobPage("<h1>Gone</h1>", page("/job/Dubai-Lab-Lead/8/"), HOST), null);
});

test("only a plain host name is accepted", () => {
  for (const ok of ["careers.acme.com", "basf.jobs"]) assert.equal(SF_HOST.test(ok), true, ok);
  for (const bad of ["acme", "a.com/x", "a.com:80", "a b.com", "a..com", "-a.com", "u@a.com"]) assert.equal(SF_HOST.test(bad), false, bad);
});

test("numeric characters in descriptions are decoded", () => {
  assert.equal(htmlToText("A &#8211; B &#x27;C&#39;&#160;D"), "A \u2013 B 'C' D");
});
