/**
 * End-to-end check of every API route against a throwaway database and a mock
 * AI provider. Build the server and create the schema first:
 *
 *   DATABASE_URL=postgres://.../hirely_test pnpm --filter @workspace/db run push
 *   DATABASE_URL=postgres://.../hirely_test pnpm --filter @workspace/api-server run smoke
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { startMockOpenAI } from "./mock-openai.mjs";

const dbUrl = process.env.DATABASE_URL ?? "";
if (!/_test$/.test(new URL(dbUrl || "postgres://x/none").pathname)) {
  console.error("Refusing to run: DATABASE_URL must point at a database whose name ends in _test.");
  process.exit(1);
}

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const db = new pg.Client({ connectionString: dbUrl });
await db.connect();
const mk = async (name) =>
  (await db.query("insert into users (clerk_user_id, email, full_name, onboarding_complete, target_titles, target_locations) values ($1, $2, $3, true, '{Product Manager}', '{Dubai}') returning id", [`smoke-${name}-${Date.now()}`, `${name}@example.com`, name])).rows[0].id;
const alice = await mk("Alice");
const bob = await mk("Bob");

const ai = await startMockOpenAI();
const servers = [];
async function serve(userId, port, extra = {}) {
  const child = spawn(process.execPath, [here("../dist/index.mjs")], {
    env: {
      PATH: process.env.PATH, NODE_ENV: "development", PORT: String(port), DATABASE_URL: dbUrl, LOCAL_PREVIEW_USER_ID: String(userId),
      CLERK_PUBLISHABLE_KEY: "pk_test_Y2xlcmsuZXhhbXBsZS5jb20k", CLERK_SECRET_KEY: "sk_test_smoke",
      AI_INTEGRATIONS_OPENAI_API_KEY: "mock-key", AI_INTEGRATIONS_OPENAI_BASE_URL: ai.url, HIRELY_WORKABLE_SEARCH: "false", TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString("base64"),
      ...extra,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  servers.push({ child, log: () => log });
  const base = `http://127.0.0.1:${port}/api`;
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${base}/healthz`).then((r) => r.ok, () => false)) return base;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not start:\n${log}`);
}

let failed = 0;
let passed = 0;
const covered = new Set();
function check(name, ok, detail) {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : `  ${JSON.stringify(detail)?.slice(0, 400)}`}`);
}
/** Calls a route and checks its status. `route` is the contract path used for the coverage report. */
async function call(base, method, route, path, status, body) {
  covered.add(`${method} ${route}`);
  const res = await fetch(base + path, { method, headers: body === undefined ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const type = res.headers.get("content-type") ?? "";
  const data = type.includes("json") ? await res.json() : await res.arrayBuffer();
  check(`${method} ${path.split("?")[0]} -> ${status}`, res.status === status, { got: res.status, data: type.includes("json") ? data : type });
  return data;
}

try {
  let A = await serve(alice, 18098);
  const B = await serve(bob, 18099);
  const N = await serve(alice, 18097, { AI_INTEGRATIONS_OPENAI_API_KEY: "wrong" });

  await call(A, "GET", "/healthz", "/healthz", 200);
  await call(A, "GET", "/profile", "/profile", 200);
  await call(A, "PUT", "/profile", "/profile", 200, { city: "Dubai", noticePeriodDays: 30, minMatchScore: 60 });

  // CVs
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage();
  ["Alice Example", "Product Manager, Acme Pay, 2019 to 2025", "Launched card payments in three markets and cut onboarding time by 40 percent.", "Skills: SQL, roadmapping, product strategy, stakeholder management", "BSc Computer Science, University of Sharjah, 2014 to 2018"].forEach((t, i) => page.drawText(t, { x: 40, y: 760 - i * 22, size: 11, font }));
  const upload = { label: "Main CV", fileName: "cv.pdf", mimeType: "application/pdf", fileBase64: Buffer.from(await pdf.save()).toString("base64") };
  const cv = await call(A, "POST", "/cvs", "/cvs", 201, upload);
  check("CV skills were extracted", cv.skills?.includes("SQL"), cv);
  await call(A, "POST", "/cvs", "/cvs", 400, { ...upload, fileName: "x.exe", mimeType: "application/octet-stream", fileBase64: "AAAA" });
  await call(A, "GET", "/cvs", "/cvs", 200);
  await call(A, "PATCH", "/cvs/{id}", `/cvs/${cv.id}`, 200, { label: "Product CV", isDefault: true });
  await call(A, "POST", "/cvs/{id}/review", `/cvs/${cv.id}/review`, 200);

  // Answers
  const ans = await call(A, "POST", "/answers", "/answers", 201, { question: "Notice period?", answer: "30 days", category: "availability" });
  await call(A, "GET", "/answers", "/answers", 200);
  await call(A, "PUT", "/answers/{id}", `/answers/${ans.id}`, 200, { question: "Notice period?", answer: "60 days", category: "availability" });
  await call(B, "PUT", "/answers/{id}", `/answers/${ans.id}`, 404, { question: "x", answer: "y", category: "other" });
  await call(A, "DELETE", "/answers/{id}", `/answers/${ans.id}`, 204);

  // Jobs: add, browse, privacy, track, score
  const description = "We need a product manager with five years of experience, SQL and strong roadmapping skills to run payments. ASK_ME";
  const job = await call(A, "POST", "/jobs", "/jobs", 201, { company: "Desert 100% Labs", title: "Product Manager", location: "Dubai", workMode: "hybrid", url: "https://example.com/smoke", description });
  check("own job is marked and rated on title", job.mine === true && job.fit === "strong" && job.score === null, job);
  const again = await call(A, "POST", "/jobs", "/jobs", 201, { company: "Other", title: "Other", url: "https://example.com/smoke" });
  check("saving the same link twice reuses the job", again.job?.id === job.job?.id, again);
  await call(A, "POST", "/jobs", "/jobs", 400, { company: "X", title: "Bad link", url: "javascript:alert(1)" });
  await call(A, "POST", "/jobs", "/jobs", 400, { company: " ", title: "No company" });
  const mine = await call(A, "GET", "/jobs", "/jobs?view=mine&q=product%20desert&city=dubai&workMode=hybrid", 200);
  check("search narrows on every word and filter", mine.total === 1 && mine.items[0].job.id === job.job.id, mine);
  const wild = await call(A, "GET", "/jobs", "/jobs?view=mine&q=%25%25%25", 200);
  check("search treats % as text, not a wildcard", wild.total === 0, wild);
  const pageOne = await call(A, "GET", "/jobs", "/jobs?limit=2&sort=newest", 200);
  check("paging limits results", pageOne.items.length <= 2 && pageOne.total >= pageOne.items.length, pageOne.total);
  await call(A, "GET", "/jobs", "/jobs?limit=5000", 400);
  await call(A, "GET", "/jobs/{id}", `/jobs/${job.job.id}`, 200);
  const bobSees = await call(B, "GET", "/jobs", "/jobs?q=desert", 200);
  check("another user cannot see a private job", bobSees.total === 0 && !bobSees.companies.includes("Desert 100% Labs"), bobSees);
  await call(B, "GET", "/jobs/{id}", `/jobs/${job.job.id}`, 404);
  await call(B, "POST", "/jobs/{id}/track", `/jobs/${job.job.id}/track`, 404);
  await call(B, "POST", "/jobs/{id}/score", `/jobs/${job.job.id}/score`, 404);
  await call(B, "DELETE", "/jobs/{id}", `/jobs/${job.job.id}`, 404);
  const app = await call(A, "POST", "/jobs/{id}/track", `/jobs/${job.job.id}/track`, 200);
  check("tracked job is ready and unscored", app.status === "ready" && app.score === 0, app);
  await call(N, "POST", "/jobs/{id}/score", `/jobs/${job.job.id}/score`, 503);
  const match = await call(A, "POST", "/jobs/{id}/score", `/jobs/${job.job.id}/score`, 200);
  check("scoring keeps the job on the board", match.score === 70 && match.scoredBy === "ai" && match.status === "approved", match);
  const before = ai.calls.chat;
  await call(A, "POST", "/jobs/{id}/score", `/jobs/${job.job.id}/score`, 200);
  check("scoring twice does not call the AI again", ai.calls.chat === before, ai.calls);
  const bare = await call(A, "POST", "/jobs", "/jobs", 201, { company: "Bare", title: "No text" });
  await call(A, "POST", "/jobs/{id}/score", `/jobs/${bare.job.id}/score`, 400);

  // Applications and follow-ups
  const sent = await call(A, "PATCH", "/applications/{id}", `/applications/${app.id}`, 200, { status: "submitted" });
  const days = (new Date(sent.followUpAt) - Date.now()) / 86400000;
  check("submitting sets a reminder in 7 days", days > 6.9 && days < 7.1, sent.followUpAt);
  await call(A, "PATCH", "/applications/{id}", `/applications/${app.id}`, 200, { followUpAt: new Date(Date.now() - 1000).toISOString() });
  const due = await call(A, "GET", "/dashboard/summary", "/dashboard/summary", 200);
  check("home counts the due follow-up", due.followUpsDue === 1, due);
  const cleared = await call(A, "PATCH", "/applications/{id}", `/applications/${app.id}`, 200, { followUpAt: null, notes: "Called" });
  check("a reminder can be cleared", cleared.followUpAt === null && cleared.notes === "Called", cleared);
  await call(B, "PATCH", "/applications/{id}", `/applications/${app.id}`, 404, { status: "offer" });
  await call(A, "GET", "/applications", "/applications", 200);

  // Matches and questions
  const m = `/matches/${match.id}`;
  await call(A, "GET", "/matches", "/matches", 200);
  await call(A, "GET", "/matches/{id}", m, 200);
  await call(B, "GET", "/matches/{id}", m, 404);
  const tailored = await call(A, "POST", "/matches/{id}/tailor", `${m}/tailor`, 200);
  check("tailoring flags the missing keyword", tailored.keywords?.some((k) => k.keyword === "Arabic" && !k.inCv), tailored.keywords);
  check("the cover letter does not volunteer a gap", tailored.coverNote?.includes("six years") && !/does not state/.test(tailored.coverNote), tailored.coverNote);
  await call(A, "POST", "/matches/{id}/kit", `${m}/kit`, 200);
  await call(A, "POST", "/matches/{id}/interview-prep", `${m}/interview-prep`, 200);
  const qs = await call(A, "GET", "/questions", "/questions?status=open", 200);
  check("the job's question is waiting", qs.length === 1, qs);
  await call(A, "POST", "/questions/{id}/answer", `/questions/${qs[0]?.id}/answer`, 200, { answer: "Yes", saveToBank: true });
  await call(A, "POST", "/matches/{id}/approve", `${m}/approve`, 200);
  await call(A, "POST", "/matches/{id}/skip", `${m}/skip`, 200, { reason: "Too far" });

  // The AI limiter allows 12 calls a minute per process, so continue on a fresh one.
  A = await serve(alice, 18096);

  // Outreach
  const text = "We are hiring a product manager in Dubai. Send your CV to jobs@hiring.example. Five years of experience needed.";
  const post = await call(A, "POST", "/outreach", "/outreach", 201, { kind: "hiring_post", text });
  await call(A, "POST", "/outreach", "/outreach", 201, { kind: "freelance", text });
  await call(A, "GET", "/outreach", "/outreach", 200);
  await call(A, "PATCH", "/outreach/{id}", `/outreach/${post.id}`, 200, { status: "sent" });
  await call(A, "GET", "/insights", "/insights", 200);

  // Emails
  const mail = await call(A, "POST", "/emails", "/emails", 201, { matchId: match.id, toEmail: "hr@example.com" });
  await call(A, "GET", "/emails", "/emails", 200);
  await call(A, "GET", "/emails/stats", "/emails/stats", 200);
  await call(A, "GET", "/emails/{id}", `/emails/${mail.id}`, 200);
  await call(A, "PATCH", "/emails/{id}", `/emails/${mail.id}`, 200, { subject: "Edited subject", body: "Edited body" });
  const cvPdf = await call(A, "GET", "/emails/{id}/cv.pdf", `/emails/${mail.id}/cv.pdf`, 200);
  check("the attached CV is a PDF", Buffer.from(cvPdf).subarray(0, 4).toString() === "%PDF", null);
  await call(A, "POST", "/emails/{id}/send", `/emails/${mail.id}/send`, 503);
  await call(A, "POST", "/emails/{id}/provider-draft", `/emails/${mail.id}/provider-draft`, 503, { provider: "gmail" });
  await call(B, "GET", "/emails/{id}", `/emails/${mail.id}`, 404);
  await call(A, "POST", "/emails/{id}/mark-sent", `/emails/${mail.id}/mark-sent`, 200);
  await call(A, "DELETE", "/emails/{id}", `/emails/${mail.id}`, 409);
  const mail2 = await call(A, "POST", "/emails", "/emails", 201, { outreachId: post.id });
  await call(A, "DELETE", "/emails/{id}", `/emails/${mail2.id}`, 204);
  await call(A, "DELETE", "/outreach/{id}", `/outreach/${post.id}`, 204);

  // Mailboxes, connections, overview
  await call(A, "GET", "/mailboxes", "/mailboxes", 200);
  await call(A, "GET", "/mailboxes/audit", "/mailboxes/audit", 200);
  await call(A, "POST", "/mailboxes/{provider}/connect", "/mailboxes/gmail/connect", 503, { client: "web" });
  await call(A, "POST", "/mailboxes/{provider}/disconnect", "/mailboxes/gmail/disconnect", 200);
  const conns = await call(A, "GET", "/connections", "/connections", 200);
  check("no connection mentions a plan", !JSON.stringify(conns).includes("not_in_plan"), conns);
  const employers = await call(A, "GET", "/employers", "/employers", 200);
  check("own jobs do not create employers", !employers.some((e) => e.source === "manual"), employers.length);
  // Links Hirely can judge without going online, then removal rules on a planted employer.
  const linkedin = await call(A, "POST", "/employers/check", "/employers/check", 422, { url: "https://www.linkedin.com/company/x" });
  check("an unreadable site is named", /LinkedIn/.test(linkedin.error), linkedin);
  await call(A, "POST", "/employers/check", "/employers/check", 422, { url: "https://127.0.0.1/careers" });
  await call(A, "POST", "/employers", "/employers", 400, { source: "greenhouse", slug: "../x", name: "Bad" });
  await call(A, "POST", "/employers", "/employers", 422, { source: "successfactors", slug: "127.0.0.1", name: "Bad" });
  const plant = async (slug) => (await db.query("insert into employers (name, source, slug, careers_url, added_by_user_id) values ($1, 'greenhouse', $1, 'https://example.com', $2) returning id", [slug, alice])).rows[0].id;
  const free = await plant(`free-${Date.now()}`);
  const shared = await plant(`shared-${Date.now()}`);
  const { rows: [sharedJob] } = await db.query("insert into jobs (employer_id, source, external_id, company, title, location, url, description) values ($1, 'greenhouse', $2, 'Shared', 'Role', 'Dubai', 'https://example.com/r', 'x') returning id", [shared, `s-${shared}`]);
  await db.query("insert into matches (user_id, job_id, score, verdict, status) values ($1, $2, 50, 'x', 'new')", [bob, sharedJob.id]);
  await call(A, "POST", "/employers", "/employers", 409, { source: "greenhouse", slug: `SHARED-${(await db.query("select slug from employers where id = $1", [shared])).rows[0].slug.slice(7)}`, name: "Again" });
  const listed = await call(B, "GET", "/employers", "/employers", 200);
  check("only the person who added it can remove it", listed.find((e) => e.id === free)?.addedByMe === false, listed.length);
  await call(B, "DELETE", "/employers/{id}", `/employers/${free}`, 404);
  await call(A, "DELETE", "/employers/{id}", `/employers/${free}`, 204);
  await call(A, "DELETE", "/employers/{id}", `/employers/${shared}`, 409);
  await call(A, "GET", "/activity", "/activity?limit=5", 200);
  await call(A, "GET", "/runs", "/runs", 200);
  // Marked fresh so the run stays offline.
  await db.query("update employers set last_scanned_at = now()");
  await call(A, "POST", "/runs", "/runs", 202);
  await call(A, "GET", "/history", "/history", 200);

  A = await serve(alice, 18095);

  // Interview coach
  const pack = await call(A, "POST", "/interview-coach", "/interview-coach", 201, { role: "Product Manager", jobDescription: description, language: "English" });
  check("the practice pack has 50 questions", pack.questions?.length === 50, pack);
  await call(N, "POST", "/interview-coach", "/interview-coach", 503, { role: "Product Manager", jobDescription: description });
  await call(A, "GET", "/interview-coach", "/interview-coach", 200);
  await call(A, "GET", "/interview-coach/{id}", `/interview-coach/${pack.id}`, 200);
  await call(A, "PATCH", "/interview-coach/{id}", `/interview-coach/${pack.id}`, 200, { practicedQuestionIds: [1, 2] });
  await call(B, "GET", "/interview-coach/{id}", `/interview-coach/${pack.id}`, 404);
  await call(A, "DELETE", "/interview-coach/{id}", `/interview-coach/${pack.id}`, 204);

  // Portfolio
  const slug = `smoke-${Date.now()}`;
  const content = { fullName: "Alice Example", headline: "Product Manager", location: "Dubai", email: "", website: "", linkedin: "", github: "", avatarUrl: "", summary: "Hello", skills: ["SQL"], achievements: [], experience: [], projects: [], education: [], certifications: [] };
  await call(A, "GET", "/portfolio", "/portfolio", 200);
  await call(A, "PUT", "/portfolio", "/portfolio", 200, content);
  await call(A, "PUT", "/portfolio", "/portfolio", 400, { ...content, website: "javascript:alert(1)" });
  await call(A, "POST", "/portfolio/generate", "/portfolio/generate", 200, content);
  await call(A, "GET", "/public/portfolios/{slug}", `/public/portfolios/${slug}`, 404);
  await call(A, "POST", "/portfolio/publish", "/portfolio/publish", 200, { slug, consent: true });
  await call(B, "GET", "/public/portfolios/{slug}", `/public/portfolios/${slug}`, 200);
  await call(A, "DELETE", "/portfolio/publish", "/portfolio/publish", 200);
  await call(B, "GET", "/public/portfolios/{slug}", `/public/portfolios/${slug}`, 404);
  await call(A, "DELETE", "/portfolio", "/portfolio", 204);

  // Deleting
  await call(A, "DELETE", "/jobs/{id}", `/jobs/${job.job.id}`, 204);
  await call(A, "GET", "/matches/{id}", m, 404);
  await call(A, "DELETE", "/cvs/{id}", `/cvs/${cv.id}`, 204);
  await call(A, "DELETE", "/account", "/account", 204);
  const left = (await db.query("select (select count(*) from users where id = $1)::int + (select count(*) from jobs where owner_user_id = $1)::int as n", [alice])).rows[0].n;
  check("deleting the account removes its data", left === 0, left);
  await call(A, "GET", "/profile", "/profile", 401);

  // Every operation in the contract must have been called.
  const spec = readFileSync(here("../../../lib/api-spec/openapi.yaml"), "utf8").split("\ncomponents:")[0];
  let path = "";
  for (const line of spec.split("\n")) {
    const p = line.match(/^  (\/\S*):/);
    if (p) path = p[1];
    const v = line.match(/^    (get|post|put|patch|delete):/);
    if (v) check(`covered: ${v[1].toUpperCase()} ${path}`, covered.has(`${v[1].toUpperCase()} ${path}`));
  }
} catch (err) {
  failed++;
  console.error(err);
} finally {
  if (failed) for (const s of servers) console.log(s.log().split("\n").filter((l) => /"level":(50|60)|ERROR|Error:/.test(l)).slice(-8).join("\n").slice(0, 3000));
  for (const s of servers) s.child.kill();
  ai.close();
  await db.query("delete from users where id = any($1)", [[alice, bob]]);
  await db.end();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
