/** Local stand-in for the OpenAI API. Returns fixed, well-formed answers so the
 * app's AI flows can be tested end to end without a key, cost or network. */
import http from "node:http";

const CV = {
  headline: "Product Manager",
  summary: "Product manager with six years in fintech.",
  skills: ["Product strategy", "SQL", "Roadmapping"],
  experience: [{ title: "Product Manager", company: "Acme Pay", dates: "2019 - 2025", bullets: ["Launched card payments in three markets", "Cut onboarding time by 40%"] }],
  education: [{ degree: "BSc Computer Science", school: "University of Sharjah", dates: "2014 - 2018" }],
  certifications: [],
  languages: ["English"],
};
const PREP = {
  intro: "I am a product manager with six years in fintech.",
  talkingPoints: ["Launched card payments in three markets"],
  likelyQuestions: [{ question: "Tell me about a launch.", pointer: "Use the card payments launch." }],
  questionsToAsk: ["What does success look like in six months?"],
};
const SCORE = {
  requirements: [
    { skill: "Product management", requirement: "5+ years", type: "must", status: "met", evidence: "Product Manager, 2019 to 2025" },
    { skill: "SQL", requirement: "SQL", type: "must", status: "met", evidence: "SQL" },
    { skill: "Arabic", requirement: "Arabic", type: "nice", status: "gap", evidence: null },
  ],
  flags: { levelAbove: null, overqualified: null, matchesInterest: null, conflicts: [] },
  verdict: "Strong product background; Arabic is not shown.",
  strengths: ["Six years in product"],
  gaps: ["Arabic"],
};

function answer(system, user) {
  const all = `${system}\n${user}`;
  if (all.includes("Interview Coach")) {
    const shape = JSON.parse(user).output.questions[0];
    const [start, end] = shape.id.match(/\d+/g).map(Number);
    const categories = shape.category.split(" | ");
    return {
      summary: "Prepare two launch stories.",
      questions: Array.from({ length: end - start + 1 }, (_, i) => ({
        id: start + i, category: categories[i % categories.length], question: `Practice question number ${start + i}?`,
        whyAsked: "Judgement", answerGuide: "Situation, task, action, result.", followUp: "What would you change?", difficulty: "Intermediate",
      })),
    };
  }
  if (all.includes("portfolio introduction")) return { summary: "Product manager focused on fintech." };
  if (all.includes("Extract from this CV")) return { summary: "Product manager.", skills: CV.skills, titles: ["Product Manager"], yearsExperience: 6 };
  if (all.includes('"coverNote": "the cover letter')) return { keywords: ["SQL", "Arabic"], cv: CV, highlights: CV.experience[0].bullets, coverNote: "Dear hiring team,\n\nI have led product for six years. My CV does not state fluent Arabic.\n\nRegards" };
  if (all.includes("Edit this cover letter")) return { coverNote: "Dear hiring team,\n\nI have led product for six years.\n\nRegards" };
  if (all.includes("usedAnswerIds")) return { answers: [{ question: "Notice period?", answer: "30 days", source: "profile" }, { question: "Salary?", answer: "", source: "no_info" }], usedAnswerIds: [] };
  if (all.includes("Write interview prep")) return PREP;
  if (all.includes("proposal")) return { ...SCORE, role: "Freelance PM", company: "Client", score: 8, proposal: "I can help with this.", flags: ["No budget stated"], prep: PREP };
  if (all.includes("contactEmail")) return { ...SCORE, role: "Product Manager", company: "Hiring Co", contactEmail: "jobs@hiring.example", subject: "Product Manager role", message: "Hello, I saw your post." };
  if (all.includes("missingSkills")) return { score: 78, verdict: "Clear and readable.", strengths: ["Clear dates"], fixes: [{ issue: "No metrics", fix: "Add outcomes" }], missingSkills: ["Jira"] };
  return { ...SCORE, questions: user.includes("ASK_ME") ? [{ question: "Do you hold a UAE driving licence?", why: "The role needs one." }] : [] };
}

export function startMockOpenAI() {
  const calls = { chat: 0, responses: 0 };
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : {};
    res.setHeader("content-type", "application/json");
    if (req.headers.authorization !== "Bearer mock-key") {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: { message: "bad key" } }));
    } else if (req.url.endsWith("/chat/completions")) {
      calls.chat++;
      const text = (role) => body.messages.filter((m) => m.role === role).map((m) => m.content).join("\n");
      res.end(JSON.stringify({ id: "c", object: "chat.completion", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(answer(text("system"), text("user"))) } }] }));
    } else if (req.url.endsWith("/responses")) {
      calls.responses++;
      const annotations = ["https://a.example/guide", "https://b.example/guide"].map((url) => ({ type: "url_citation", url, title: "Guide", start_index: 0, end_index: 1 }));
      res.end(JSON.stringify({ id: "r", object: "response", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "Current guidance favours structured answers.", annotations }] }] }));
    } else {
      res.statusCode = 404;
      res.end("{}");
    }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}/v1`, calls, close: () => server.close() })));
}
