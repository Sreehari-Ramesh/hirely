import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "wouter";
import { ArrowRight, FileCheck2, GraduationCap, IdCard, Megaphone, Moon, Sun } from "lucide-react";
import { EvidenceTrace } from "@/components/evidence-trace";
import { GithubIcon, useNow, Wordmark } from "@/components/hr";
import { ScanTrack } from "@/components/scan-track";
import { useTheme } from "@/lib/theme";
import { REPO_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";

const wrap = "mx-auto max-w-[1200px] px-5 md:px-8";
const h2 = "text-[28px] leading-[1.15] md:text-[38px]";

function Nav() {
  const { theme, toggle } = useTheme();
  const label = theme === "dark" ? "Use light theme" : "Use dark theme";
  return (
    <header className="hr-glass hr-safe-top fixed inset-x-0 top-0 z-40 border-b border-line">
      <div className={`${wrap} flex h-14 items-center justify-between md:h-16`}>
        <Link href="/" className="flex" aria-label="Hirely home"><Wordmark size={19} /></Link>
        <nav className="hidden items-center gap-7 whitespace-nowrap text-[14px] text-soft lg:flex" aria-label="Sections">
          {[["#how", "How it works"], ["#features", "Features"], ["#open-source", "Open source"], ["#faq", "FAQ"]].map(([href, l]) => <a key={href} href={href} className="transition-colors hover:text-foreground">{l}</a>)}
        </nav>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={label} title={label} data-testid="button-theme">{theme === "dark" ? <Sun /> : <Moon />}</Button>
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
    <div className="hr-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-line md:hidden" data-testid="mobile-cta-bar">
      <div className="flex items-center gap-2 px-4 py-3">
        <Button asChild variant="outline" className="hr-tap shrink-0"><Link href="/sign-in" data-testid="link-mobile-sign-in">Sign in</Link></Button>
        <Button asChild className="hr-tap flex-1"><Link href="/sign-up" data-testid="link-mobile-sign-up">Get started <ArrowRight /></Link></Button>
      </div>
    </div>
  );
}

const steps = [
  { h: "Discover", b: "Reads UAE employers' own career sites twice a day, at 09:00 and 18:00 Gulf time, for roles in your cities." },
  { h: "Score", b: "Checks every requirement against your CV. Must-haves weigh 70%, nice-to-haves 30%, and each match gets a clear bucket." },
  { h: "Prepare", b: "Strong matches get a tailored CV, cover letter and form answers built only from what you have done." },
  { h: "Decide", b: "You approve or skip. Approved roles go to your tracker. Auto-send stays off until you switch it on." },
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
  ["Where does my data live?", "On whichever server runs Hirely. Self-host it and your CV, answers and applications are stored in your own database. To score jobs and write drafts, your CV text is sent to the AI provider you connect. If you turn on email sending, your tailored CV goes out through your email provider."],
  ["Can I use more than one CV?", "Yes. Upload a CV per direction, say finance and operations, and Hirely picks the best one for each role."],
];

const commands: [string, boolean][] = [
  ["# 1. Get the code", true],
  [`git clone ${REPO_URL}.git`, false],
  ["cd hirely && pnpm install", false],
  ["", true],
  ["# 2. Add your keys (Clerk, OpenAI, Postgres)", true],
  ["cp .env.example .env", false],
  ["", true],
  ["# 3. Create the database: steps in the README", true],
  ["", true],
  ["# 4. Start the API and the web app", true],
  ["pnpm dev", false],
];

export default function Landing() {
  const now = useNow(30_000);
  return (
    <div className="relative overflow-x-hidden max-md:pb-[calc(env(safe-area-inset-bottom)+88px)]">
      <a href="#main" className="hr-skip">Skip to content</a>
      <Nav />
      <MobileCta />
      <main id="main" tabIndex={-1}>
        <section className={`${wrap} pb-16 pt-28 md:pb-24 md:pt-36`}>
          <div className="grid items-end gap-x-14 gap-y-6 lg:grid-cols-[1.25fr_1fr]">
            <h1 className="text-[42px] leading-[1.04] md:text-[62px] xl:text-[72px]">Your job search, on autopilot.</h1>
            <div>
              <p className="max-w-[54ch] text-[16.5px] leading-[1.6] text-soft">Hirely finds UAE openings on employers' career sites, scores each one against your real CV, and prepares a tailored application for you to approve. It never invents experience.</p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="max-sm:w-full"><Link href="/sign-up" data-testid="link-hero-sign-up">Get started <ArrowRight /></Link></Button>
                <Button asChild variant="outline" size="lg" className="max-sm:w-full"><a href={REPO_URL} target="_blank" rel="noreferrer" data-testid="link-hero-github"><GithubIcon size={17} /> View on GitHub</a></Button>
              </div>
              <p className="mt-4 text-[13.5px] text-dim">Free, open source and MIT licensed.</p>
            </div>
          </div>
          <div id="evidence" className="mt-12 scroll-mt-24 md:mt-16"><EvidenceTrace /></div>
        </section>

        <section id="how" className="scroll-mt-16 border-y border-line bg-card">
          <div className={`${wrap} py-16 md:py-24`}>
            <div className="grid items-end gap-x-14 gap-y-4 lg:grid-cols-[1.25fr_1fr]">
              <h2 className={h2}>Two scans a day. You make the final call.</h2>
              <p className="max-w-[54ch] text-[15.5px] text-soft">The line below is today in Gulf time. Hirely reads career sites at each mark, then waits for you.</p>
            </div>
            <ScanTrack now={now} className="mt-10 px-4" />
            <ol className="mt-12 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((x, i) => (
                <li key={x.h} className="border-t border-input pt-4">
                  <h3 className="font-display text-[18px] font-semibold"><span className="readout mr-2.5 text-dim">{i + 1}</span>{x.h}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-soft">{x.b}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="features" className={`${wrap} scroll-mt-16 py-16 md:py-24`}>
          <h2 className={`${h2} max-w-[20ch]`}>From match to interview, prepared.</h2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
            {features.map((f) => (
              <div key={f.h} className="flex gap-4 bg-background p-6 md:p-8">
                <f.icon size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                <div>
                  <h3 className="font-display text-[18px] font-semibold leading-snug">{f.h}</h3>
                  <p className="mt-2 max-w-[48ch] text-[14.5px] leading-relaxed text-soft">{f.b}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="open-source" className="scroll-mt-16 border-y border-line bg-card">
          <div className={`${wrap} grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1fr_1.05fr] lg:gap-16`}>
            <div>
              <h2 className={h2}>Free to use. Yours to run.</h2>
              <p className="mt-4 max-w-[54ch] text-[15.5px] leading-relaxed text-soft">No plans, no paywall, no lock-in. Read every line of the code, run it on your own machine, and change anything you like.</p>
              <dl className="mt-7 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {[["MIT licensed", "Use it, fork it, ship it."], ["Your own database", "Self-hosted on your own Postgres."], ["Bring your own AI key", "Pay your provider directly, at cost."], ["Built in the open", "Issues and pull requests welcome."]].map(([t, d]) => (
                  <div key={t}><dt className="text-[14.5px] font-semibold">{t}</dt><dd className="mt-0.5 text-[14px] text-dim">{d}</dd></div>
                ))}
              </dl>
              <Button asChild variant="outline" size="lg" className="mt-8 max-sm:w-full"><a href={REPO_URL} target="_blank" rel="noreferrer" data-testid="link-oss-github"><GithubIcon size={17} /> Get the code</a></Button>
            </div>
            <div className="min-w-0 overflow-hidden rounded-xl border border-line bg-background text-[13px]">
              <div className="border-b border-line px-5 py-3 text-dim">Run it locally</div>
              <pre className="mono overflow-x-auto p-5 leading-[1.9]" tabIndex={0} aria-label="Install commands"><code>{commands.map(([l, c], i) => <span key={i} className={c ? "block text-dim" : "block"}>{c ? l : <><span className="select-none text-brand">$ </span>{l}</>}{"\n"}</span>)}</code></pre>
            </div>
          </div>
        </section>

        <section id="faq" className={`${wrap} grid scroll-mt-16 gap-8 py-16 md:py-24 lg:grid-cols-[1fr_1.7fr]`}>
          <h2 className={h2}>Questions, answered</h2>
          <Accordion type="single" collapsible className="border-t border-line">
            {faqs.map(([q, a]) => (
              <AccordionItem key={q} value={q} className="border-line">
                <AccordionTrigger className="cursor-pointer text-left text-[15.5px] font-medium hover:no-underline">{q}</AccordionTrigger>
                <AccordionContent className="max-w-[64ch] text-[14.5px] leading-relaxed text-soft">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section className="border-t border-line bg-card">
          <div className={`${wrap} flex flex-col gap-6 py-14 md:flex-row md:items-center md:justify-between md:py-16`}>
            <div>
              <h2 className={h2}>Find your next role, honestly.</h2>
              <p className="mt-3 max-w-[54ch] text-[15px] text-soft">Upload your CV, choose your cities, and your first shortlist arrives at the next scan.</p>
            </div>
            <Button asChild size="lg" className="max-sm:w-full"><Link href="/sign-up" data-testid="link-footer-sign-up">Get started <ArrowRight /></Link></Button>
          </div>
        </section>
      </main>
      <footer className="border-t border-line">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-6 text-[13px] text-dim`}>
          <Wordmark size={16} />
          <span className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href="/privacy" className="hover:text-foreground" data-testid="link-landing-privacy">Privacy</Link><Link href="/terms" className="hover:text-foreground" data-testid="link-landing-terms">Terms</Link><a href={REPO_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-foreground" data-testid="link-footer-github"><GithubIcon size={13} /> Source on GitHub</a><span>MIT license</span></span>
        </div>
      </footer>
    </div>
  );
}
