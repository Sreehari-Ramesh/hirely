import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { ArrowRight, Check, CircleHelp, Code2, FileCheck2, GraduationCap, HardDrive, IdCard, KeyRound, Megaphone, Scale, ScanSearch, ShieldCheck, Sparkles, X } from "lucide-react";
import { GithubIcon, LogoMark, ScoreRing, Wordmark } from "@/components/hr";
import { REPO_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";

const rise = { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { type: "spring" as const, stiffness: 260, damping: 30 } };

function Nav() {
  return (
    <header className="hr-glass hr-safe-top fixed inset-x-0 top-0 z-40 border-b border-[#E2E8F0]/80">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-5 md:h-16 md:px-8">
        <Link href="/" aria-label="Hirely home"><Wordmark size={19} /></Link>
        <nav className="hidden items-center gap-7 whitespace-nowrap text-[13.5px] text-[#475569] lg:flex">
          <a href="#how" className="transition-colors hover:text-text">How it works</a>
          <a href="#evidence" className="transition-colors hover:text-text">Why it's different</a>
          <a href="#features" className="transition-colors hover:text-text">Features</a>
          <a href="#open-source" className="transition-colors hover:text-text">Open source</a>
          <a href="#faq" className="transition-colors hover:text-text">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="max-sm:!px-2"><a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="Hirely on GitHub" data-testid="link-github"><GithubIcon size={16} /><span className="max-sm:hidden">GitHub</span></a></Button>
          <Button asChild variant="ghost" size="sm"><Link href="/sign-in" data-testid="link-sign-in">Sign in</Link></Button>
          <Button asChild size="sm" className="max-md:!hidden"><Link href="/sign-up" data-testid="link-sign-up">Get started</Link></Button>
        </div>
      </div>
    </header>
  );
}

function MobileCta() {
  return (
    <div className="hr-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] md:hidden" data-testid="mobile-cta-bar">
      <div className="flex items-center gap-2 px-4 py-3">
        <Button asChild variant="outline" className="hr-tap shrink-0"><Link href="/sign-in" data-testid="link-mobile-sign-in">Sign in</Link></Button>
        <Button asChild className="hr-tap flex-1"><Link href="/sign-up" data-testid="link-mobile-sign-up">Get started <ArrowRight size={15} /></Link></Button>
      </div>
    </div>
  );
}

/** Illustrative product window. Clearly labelled as not live data. */
function HeroPreview() {
  const rows = [
    { c: "Tamara", t: "Senior Product Analyst", l: "Dubai · Hybrid", s: 86, b: "Apply now", bg: "#E3F7EE", fg: "#047857" },
    { c: "Careem", t: "Growth Marketing Lead", l: "Dubai · On-site", s: 78, b: "Tailor first", bg: "#EAF0FF", fg: "#1E2F7A" },
    { c: "Aldar", t: "Finance Business Partner", l: "Abu Dhabi · On-site", s: 71, b: "Tailor first", bg: "#EAF0FF", fg: "#1E2F7A" },
  ];
  return (
    <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 150, damping: 24, delay: 0.15 }} className="relative">
      <div className="absolute -inset-x-10 -inset-y-8 -z-10 rounded-[48px] bg-[radial-gradient(60%_60%_at_50%_40%,rgba(43,80,232,.16),transparent)]" />
      <div className="overflow-hidden rounded-[18px] border border-[#E2E8F0] bg-white shadow-[0_30px_80px_-30px_rgba(15,23,42,.35),0_1px_2px_rgba(15,23,42,.06)]">
        <div className="flex items-center gap-1.5 border-b border-[#EEF2F6] bg-[#F8FAFC] px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#E2E8F0]" /><span className="h-2.5 w-2.5 rounded-full bg-[#E2E8F0]" /><span className="h-2.5 w-2.5 rounded-full bg-[#E2E8F0]" />
          <span className="ml-3 text-[11px] text-[#64748B]">Illustrative preview · not live data</span>
        </div>
        <div className="p-5 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[15px] font-semibold tracking-[-0.01em]">This morning's shortlist</div>
              <div className="mt-0.5 text-[12px] text-dim">Scored against your CV · 09:00 GST</div>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-[#E3F7EE] px-2.5 py-1 text-[11px] font-medium text-[#047857]"><Check size={12} /> Run complete</span>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {[["221", "roles scanned"], ["7", "worth your time"], ["2", "questions"]].map(([n, l]) => (
              <div key={l} className="rounded-[10px] border border-[#EEF2F6] bg-[#F8FAFC] px-3 py-2.5">
                <div className="text-[20px] font-semibold tracking-[-0.02em]">{n}</div>
                <div className="text-[11px] text-dim">{l}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 divide-y divide-[#EEF2F6] rounded-[12px] border border-[#EEF2F6]">
            {rows.map((r, i) => (
              <motion.div key={r.c} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.08, type: "spring", stiffness: 300, damping: 30 }} className="flex items-center gap-3 px-3 py-3">
                <ScoreRing score={r.s} size={38} stroke={3} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{r.t}</div>
                  <div className="truncate text-[11.5px] text-dim">{r.c} · {r.l}</div>
                </div>
                <span className="hidden rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline" style={{ background: r.bg, color: r.fg }}>{r.b}</span>
                <span className="rounded-[8px] bg-[#2B50E8] px-2.5 py-1 text-[11px] font-medium text-white">Review</span>
              </motion.div>
            ))}
          </div>
          <div className="mt-3 flex items-start gap-2.5 rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[12px]">
            <CircleHelp size={15} className="mt-0.5 shrink-0 text-[#B45309]" />
            <span className="text-[#78350F]">Aldar asks for Arabic proficiency. Your CV does not say. <span className="font-medium">What should I tell them?</span></span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const steps = [
  { h: "Discover", b: "Reads UAE employers' own career sites twice a day, at 09:00 and 18:00 Gulf time, for roles in your cities.", icon: ScanSearch },
  { h: "Score", b: "Checks every requirement against your CV. Must-haves weigh 70%, nice-to-haves 30%, and each match gets a clear bucket.", icon: FileCheck2 },
  { h: "Prepare", b: "Strong matches get a tailored CV, cover letter and form answers built only from what you have done.", icon: Sparkles },
  { h: "Decide", b: "You approve or skip. Approved roles go to your tracker. Auto-send stays off until you switch it on.", icon: Check },
];

const features = [
  { icon: FileCheck2, h: "Tailored CV, ready as PDF", b: "Reordered and reworded for each role, with a cover letter, ATS keyword check and form answers labelled by source." },
  { icon: GraduationCap, h: "Interview coach", b: "A 30-second intro, talking points from your real work, likely questions and what to ask them." },
  { icon: Megaphone, h: "Outreach", b: "Paste a \"we're hiring\" post or a freelance brief and get a fit score with a short email, DM or proposal." },
  { icon: IdCard, h: "Portfolio page", b: "A clean public profile built from your CV, shareable with one link." },
];

const faqs = [
  ["Will it ever make things up?", "No. Every line in a tailored CV, cover letter or form answer traces back to your CV, your profile or an answer you gave. When it does not know, the answer is marked No info and you fill it in."],
  ["Does it apply for me?", "It prepares everything and keeps a tracker, and you press send. Unattended email is available, but it is off by default and only runs if you switch it on."],
  ["Which cities and portals?", "Dubai, Abu Dhabi, Sharjah and the other emirates you choose. Company career sites are live today. LinkedIn, Indeed, Bayt and Naukrigulf show their real status in Connections as each one opens."],
  ["Is it really free?", "Yes. Hirely is open source under the MIT license, with no plans, trials or paywalls. If you run it yourself, the only cost is your own AI provider usage, usually a few cents per scan."],
  ["Where does my data live?", "On whichever server runs Hirely. Self-host it and your CV, answers and applications never leave your own database."],
  ["Can I use more than one CV?", "Yes. Upload a CV per direction, say finance and operations, and Hirely picks the best one for each role."],
];

export default function Landing() {
  return (
    <div className="relative overflow-x-hidden bg-white max-md:pb-[calc(env(safe-area-inset-bottom)+88px)]">
      <Nav />
      <MobileCta />

      {/* HERO */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[linear-gradient(180deg,#F3F6FF_0%,#FFFFFF_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[linear-gradient(to_right,rgba(15,23,42,.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,.04)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(70%_60%_at_50%_20%,#000,transparent)]" />
        <div className="relative mx-auto grid max-w-[1200px] items-center gap-12 px-5 pb-16 pt-28 md:px-8 md:pb-24 md:pt-40 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div>
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 text-[12.5px] text-[#475569] shadow-[0_1px_2px_rgba(15,23,42,.05)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" /> Free and open source · Built for the UAE
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05, type: "spring", stiffness: 220, damping: 28 }} className="text-[42px] leading-[1.05] tracking-[-0.035em] md:text-[58px] xl:text-[64px]">
              Your job search, <span className="bg-[linear-gradient(90deg,#2B50E8,#5B7BFF)] bg-clip-text text-transparent">on autopilot.</span>
            </motion.h1>
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-4 inline-flex items-center gap-2 text-[17px] font-medium text-[#047857]">
              <ShieldCheck size={18} /> Your CV, never padded.
            </motion.div>
            <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="mt-6 max-w-[520px] text-[16.5px] leading-[1.6] text-[#475569]">
              Hirely finds openings on employers' career sites, scores each one against your real CV, and prepares a tailored application you can send in one click. It never invents experience.
            </motion.p>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="max-sm:w-full"><Link href="/sign-up" data-testid="link-hero-sign-up">Get started <ArrowRight size={16} /></Link></Button>
              <Button asChild variant="outline" size="lg" className="max-sm:w-full"><a href={REPO_URL} target="_blank" rel="noreferrer" data-testid="link-hero-github"><GithubIcon size={17} /> View on GitHub</a></Button>
            </motion.div>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-[#64748B]">
              <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-[#059669]" /> No invented experience</span>
              <span className="flex items-center gap-1.5"><Check size={14} className="text-[#2B50E8]" /> MIT licensed, no fees</span>
              <span className="flex items-center gap-1.5"><Check size={14} className="text-[#2B50E8]" /> Auto-send off by default</span>
            </div>
          </div>
          <HeroPreview />
        </div>
      </section>

      {/* HOW */}
      <section id="how" className="border-y border-[#EEF2F6] bg-[#F8FAFC]">
        <div className="mx-auto max-w-[1200px] px-5 py-20 md:px-8 md:py-24">
          <motion.div {...rise} className="max-w-2xl">
            <div className="eyebrow !text-[#2B50E8]">How it works</div>
            <h2 className="mt-3 text-[32px] leading-[1.15] md:text-[42px]">Four steps. You stay in control of the last one.</h2>
          </motion.div>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <motion.div key={s.h} {...rise} transition={{ ...rise.transition, delay: i * 0.06 }} className="hr-card relative p-6">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-[10px] bg-[#EAF0FF] text-[#2B50E8]"><s.icon size={18} /></span>
                  <span className="mono text-[12px] text-[#64748B]">0{i + 1}</span>
                </div>
                <h3 className="mt-6 text-[17px] font-semibold tracking-[-0.01em]">{s.h}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#475569]">{s.b}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* EVIDENCE */}
      <section id="evidence" className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-20 md:px-8 md:py-28 lg:grid-cols-2 lg:gap-20">
        <motion.div {...rise}>
          <div className="eyebrow !text-[#2B50E8]">Why it's different</div>
          <h2 className="mt-3 text-[32px] leading-[1.15] md:text-[42px]">Every score shows its working.</h2>
          <p className="mt-5 max-w-md text-[15.5px] leading-relaxed text-[#475569]">Open any match and see each requirement marked met, partial or gap, with the exact line from your CV that proves it. No keyword stuffing, no stretched experience.</p>
          <div className="mt-8 grid max-w-md gap-3">
            {[[false, "The same CV sprayed at every listing"], [false, "Experience stretched to match keywords"], [true, "Each claim backed by a line in your CV"], [true, "Gaps stated plainly, never hidden"]].map(([ok, t]) => (
              <div key={t as string} className="flex items-center gap-3 text-[14px]">
                <span className={ok ? "grid h-6 w-6 place-items-center rounded-full bg-[#E3F7EE] text-[#047857]" : "grid h-6 w-6 place-items-center rounded-full bg-[#FFF1F2] text-[#E11D48]"}>{ok ? <Check size={13} /> : <X size={13} />}</span>
                <span className={ok ? "text-text" : "text-[#64748B] line-through decoration-[#CBD5E1]"}>{t}</span>
              </div>
            ))}
          </div>
        </motion.div>
        <motion.div {...rise} className="hr-card p-6 shadow-[0_24px_60px_-30px_rgba(15,23,42,.3)]">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <div className="text-[15px] font-semibold">FP&A Manager · Score breakdown</div>
              <div className="text-[12px] text-dim">Example</div>
            </div>
            <ScoreRing score={81} size={48} />
          </div>
          {[
            ["met", "Must", "3+ years in FP&A", "Led monthly forecasting for a 40M AED P&L, 2021 to now."],
            ["met", "Must", "Advanced Excel", "Built the group's driver-based budget model."],
            ["partial", "Nice", "Power BI", "Used Power BI dashboards; did not build them."],
            ["gap", "Nice", "IFRS 17", null],
          ].map(([st, ty, sk, ev]) => (
            <div key={sk} className="flex gap-3 border-t border-[#EEF2F6] py-3.5">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold" style={{ background: st === "met" ? "#E3F7EE" : st === "partial" ? "#FEF3C7" : "#F1F5F9", color: st === "met" ? "#047857" : st === "partial" ? "#B45309" : "#64748B" }}>{st === "met" ? "✓" : st === "partial" ? "~" : "–"}</span>
              <div className="min-w-0 text-[13px]">
                <div><span className="font-medium">{sk}</span> <span className="ml-1 rounded bg-[#F1F5F9] px-1.5 py-px text-[10px] text-dim">{ty}</span></div>
                <div className="mt-0.5 text-[12.5px] text-dim">{ev ? `"${ev}"` : "No line in your CV shows this. Hirely will not claim it."}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* FEATURES */}
      <section id="features" className="mx-auto max-w-[1200px] px-5 pb-20 md:px-8 md:pb-28">
        <motion.div {...rise} className="max-w-2xl">
          <div className="eyebrow !text-[#2B50E8]">Everything in one place</div>
          <h2 className="mt-3 text-[32px] leading-[1.15] md:text-[42px]">From match to interview, prepared.</h2>
        </motion.div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {features.map((f, i) => (
            <motion.div key={f.h} {...rise} transition={{ ...rise.transition, delay: i * 0.05 }} className="hr-card hr-hover flex gap-4 p-6">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-[#F1F5F9] text-[#0F172A]"><f.icon size={18} /></span>
              <div>
                <h3 className="text-[16px] font-semibold tracking-[-0.01em]">{f.h}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#475569]">{f.b}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* OPEN SOURCE */}
      <section id="open-source" className="border-y border-[#EEF2F6] bg-[#F8FAFC]">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-5 py-20 md:px-8 md:py-24 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <motion.div {...rise}>
            <div className="eyebrow !text-[#2B50E8]">Open source</div>
            <h2 className="mt-3 text-[32px] leading-[1.15] md:text-[42px]">Free to use. Yours to run.</h2>
            <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-[#475569]">No plans, no paywall, no lock-in. Read every line of the code, run it on your own machine, and change anything you like.</p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { icon: Scale, h: "MIT licensed", b: "Use it, fork it, ship it." },
                { icon: HardDrive, h: "Your data stays put", b: "Self-hosted on your own Postgres." },
                { icon: KeyRound, h: "Bring your own AI key", b: "Pay your provider directly, at cost." },
                { icon: Code2, h: "Built in the open", b: "Issues and pull requests welcome." },
              ].map((x) => (
                <li key={x.h} className="flex gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-white text-[#2B50E8] shadow-[0_1px_2px_rgba(15,23,42,.06)] ring-1 ring-[#E2E8F0]"><x.icon size={17} aria-hidden="true" /></span>
                  <div><div className="text-[14px] font-semibold">{x.h}</div><div className="mt-0.5 text-[13px] text-[#64748B]">{x.b}</div></div>
                </li>
              ))}
            </ul>
            <Button asChild size="lg" className="mt-9 max-sm:w-full"><a href={REPO_URL} target="_blank" rel="noreferrer" data-testid="link-oss-github"><GithubIcon size={17} /> Get the code</a></Button>
          </motion.div>
          <motion.div {...rise} className="overflow-hidden rounded-[16px] bg-[#0F172A] text-[13px] shadow-[0_30px_80px_-30px_rgba(15,23,42,.5)]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="text-[12px] text-[#94A3B8]">Run it locally in a few minutes</span>
              <span className="mono text-[11px] text-[#64748B]">bash</span>
            </div>
            <pre className="mono overflow-x-auto p-5 leading-[1.9] text-[#E2E8F0]"><code>{[
              ["# 1. Get the code", true],
              ["git clone " + REPO_URL + ".git", false],
              ["cd hirely && pnpm install", false],
              ["", true],
              ["# 2. Add your keys (Clerk, OpenAI, Postgres)", true],
              ["cp .env.example .env", false],
              ["", true],
              ["# 3. Start it", true],
              ["pnpm --filter @workspace/api-server run dev", false],
              ["pnpm --filter @workspace/web run dev", false],
            ].map(([l, c], i) => <span key={i} className={c ? "block text-[#64748B]" : "block"}>{c || !l ? l : <><span className="select-none text-[#5B7BFF]">$ </span>{l}</>}{"\n"}</span>)}</code></pre>
          </motion.div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-[760px] px-5 py-20 md:px-8 md:py-24">
        <motion.h2 {...rise} className="text-center text-[32px] leading-[1.15] md:text-[42px]">Questions, answered</motion.h2>
        <Accordion type="single" collapsible className="mt-10 rounded-[14px] border border-[#E2E8F0] bg-white px-5">
          {faqs.map(([q, a]) => (
            <AccordionItem key={q} value={q} className="border-[#EEF2F6] last:border-b-0">
              <AccordionTrigger className="cursor-pointer text-left text-[15px] font-medium hover:no-underline">{q}</AccordionTrigger>
              <AccordionContent className="pr-8 text-[14px] leading-relaxed text-[#475569]">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1200px] px-5 pb-12 md:px-8">
        <motion.div {...rise} className="relative overflow-hidden rounded-[24px] bg-[#0F172A] px-6 py-16 text-center text-white md:py-20">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,rgba(91,123,255,.45),transparent_70%)]" />
          <div className="relative flex flex-col items-center">
            <LogoMark size={48} />
            <h2 className="mt-7 max-w-xl text-[32px] leading-[1.15] md:text-[44px]">Find your next role, honestly.</h2>
            <p className="mt-4 max-w-md text-[14.5px] text-[#CBD5E1]">Upload your CV, choose your cities, and your first shortlist arrives at the next scan.</p>
            <Button asChild variant="outline" size="lg" className="mt-8 !border-white !bg-white !text-[#0F172A] hover:!bg-[#F1F5F9]"><Link href="/sign-up" data-testid="link-footer-sign-up">Get started <ArrowRight size={15} /></Link></Button>
          </div>
        </motion.div>
        <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 text-[12px] text-dim">
          <Wordmark size={16} />
          <span className="flex items-center gap-1.5"><ShieldCheck size={13} className="text-[#059669]" /> Never invents experience</span>
          <span className="flex items-center gap-5"><Link href="/privacy" className="hover:text-text" data-testid="link-landing-privacy">Privacy</Link><Link href="/terms" className="hover:text-text" data-testid="link-landing-terms">Terms</Link><a href={REPO_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-text" data-testid="link-footer-github"><GithubIcon size={13} /> Source on GitHub</a><span>MIT license</span></span>
        </footer>
      </section>
    </div>
  );
}
