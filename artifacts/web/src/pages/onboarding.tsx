import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useClerk } from "@clerk/react";
import {
  useCreateAnswer,
  useGetProfile,
  useListAnswers,
  useListCvs,
  useStartRun,
  useUpdateProfile,
  type AnswerCategory,
} from "@workspace/api-client-react";
import { CvManager } from "@/components/cv-manager";
import { ProfileFields, fromDraft, toDraft, type ProfileDraft } from "@/components/profile-fields";
import { Skel, Wordmark } from "@/components/hr";
import { cn } from "@/lib/utils";
import { useRefresh, errMsg, errStatus } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const STARTERS: { q: string; c: AnswerCategory; ph: string }[] = [
  { q: "What is your current UAE visa status?", c: "work_authorization", ph: "e.g. UAE residence visa via current employer, valid to 2027" },
  { q: "What is your notice period?", c: "availability", ph: "e.g. 30 days, negotiable to 2 weeks" },
  { q: "What is your expected monthly salary in AED?", c: "compensation", ph: "e.g. AED 28,000 per month, all-inclusive" },
  { q: "Do you hold a valid UAE driving licence?", c: "personal", ph: "e.g. Yes, UAE light vehicle licence" },
  { q: "Are you willing to relocate within the UAE?", c: "availability", ph: "e.g. Yes to Abu Dhabi, not to the Northern Emirates" },
  { q: "What is your Arabic proficiency?", c: "personal", ph: "e.g. Basic conversational" },
];

const STEPS = ["About you", "Your CV", "Quick answers"];

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { signOut } = useClerk();
  const { data: profile, isLoading } = useGetProfile();
  const { data: cvs } = useListCvs();
  const { data: bank } = useListAnswers();
  const update = useUpdateProfile();
  const createAnswer = useCreateAnswer();
  const startRun = useStartRun();
  const refresh = useRefresh();
  const { toast } = useToast();

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(toDraft(null));
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const inited = useRef(false);

  useEffect(() => {
    if (profile && !inited.current) {
      inited.current = true;
      setDraft(toDraft(profile));
      if (profile.onboardingComplete) setLocation("/app");
    }
  }, [profile, setLocation]);

  const existing = new Set((bank ?? []).map((a) => a.question.trim().toLowerCase()));

  const saveProfile = (then: () => void) =>
    update.mutate({ data: fromDraft(draft) }, { onSuccess: () => { refresh("profile"); then(); }, onError: (e) => toast({ title: "Could not save", description: errMsg(e) }) });

  /** Saves starter answers in parallel, completes onboarding, and kicks off the first run in the background. */
  const finish = async () => {
    const todo = STARTERS.filter((s) => answers[s.q]?.trim() && !existing.has(s.q.toLowerCase()));
    setBusy(true);
    try {
      const results = await Promise.allSettled(todo.map((s) => createAnswer.mutateAsync({ data: { question: s.q, answer: answers[s.q].trim(), category: s.c } })));
      const failed = results.filter((r) => r.status === "rejected").length;
      if (failed) toast({ title: `${failed} answer${failed > 1 ? "s" : ""} not saved`, description: "You can add them later in Profile & CV." });
      await update.mutateAsync({ data: { plan: profile?.plan ?? "single", selectedPortal: profile?.selectedPortal ?? "bayt", onboardingComplete: true } });
      // Don't make the user wait for the scan: start it and go straight to Home, which shows live progress.
      startRun.mutate(undefined, {
        onError: (e) => { if (errStatus(e) !== 409) toast({ title: "Your first scan will run at the next scheduled time", description: errMsg(e) }); },
        onSettled: () => refresh("summary", "runs", "activity"),
      });
      refresh("profile", "answers", "summary");
      setLocation("/app");
    } catch (e) {
      toast({ title: "Could not finish setup", description: errMsg(e) });
    } finally {
      setBusy(false);
    }
  };

  const canNext0 = draft.fullName.trim() && draft.targetTitles.length > 0;

  return (
    <div className="min-h-[100dvh]">
      <header className="hr-glass hr-safe-top sticky top-0 z-20 border-b border-[#E2E8F0]">
        <div className="mx-auto flex h-14 max-w-[760px] items-center justify-between px-5 md:h-16">
          <Wordmark size={18} />
          <button className="hr-btn hr-btn-ghost hr-btn-sm" onClick={() => signOut({ redirectUrl: basePath || "/" })} data-testid="button-sign-out">Sign out</button>
        </div>
      </header>
      <div className="mx-auto max-w-[760px] px-5 pb-32 pt-8 md:pt-12">
        <ol className="flex items-center gap-2 md:gap-3" data-testid="onboarding-steps">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2 md:gap-3">
              <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[12px] font-semibold transition-colors", i < step ? "border-[#2B50E8] bg-[#2B50E8] text-white" : i === step ? "border-[#2B50E8] bg-white text-[#2B50E8] shadow-[0_0_0_4px_rgba(43,80,232,.12)]" : "border-[#E2E8F0] bg-white text-[#64748B]")}>
                {i < step ? <Check size={13} strokeWidth={2.5} /> : i + 1}
              </span>
              <span className={cn("hidden whitespace-nowrap text-[13px] sm:inline", i <= step ? "font-medium text-text" : "text-dim")}>{s}</span>
              {i < STEPS.length - 1 && <span className={cn("h-px flex-1 transition-colors", i < step ? "bg-[#2B50E8]" : "bg-[#E2E8F0]")} />}
            </li>
          ))}
        </ol>

        {isLoading ? (
          <div className="mt-12 grid gap-4"><Skel className="h-8 w-1/2" /><Skel className="h-64" /></div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.2 }} className="mt-8 md:mt-12">
              {step === 0 && (
                <>
                  <Intro title="Tell us about you" sub="This takes about two minutes. Only write what is true: everything Hirely prepares is built from it." />
                  <div className="hr-card p-6 md:p-8"><ProfileFields value={draft} onChange={setDraft} /></div>
                  <Footer>
                    <span className="text-[12px] text-dim">{canNext0 ? "Looks good." : "Your name and at least one target title, please."}</span>
                    <button className="hr-btn hr-btn-primary" disabled={!canNext0 || update.isPending} onClick={() => saveProfile(() => setStep(1))} data-testid="button-next-step">
                      {update.isPending ? "Saving..." : "Continue"} <ArrowRight size={14} />
                    </button>
                  </Footer>
                </>
              )}
              {step === 1 && (
                <>
                  <Intro title="Upload your CV" sub="PDF or Word. You can add up to three versions (say, finance and strategy) and Hirely picks the best fit for each role. Your CV is only used to score and tailor your applications." />
                  <CvManager compact />
                  <Footer>
                    <button className="hr-btn hr-btn-ghost" onClick={() => setStep(0)}><ArrowLeft size={14} /> Back</button>
                    <button className="hr-btn hr-btn-primary" disabled={!cvs?.length} onClick={() => setStep(2)} data-testid="button-next-step">
                      {cvs?.length ? "Continue" : "Upload at least one CV"} <ArrowRight size={14} />
                    </button>
                  </Footer>
                </>
              )}
              {step === 2 && (
                <>
                  <Intro title="A few quick answers" sub="UAE application forms almost always ask these. All optional: skip any and Hirely will ask only when a role needs it." />
                  <div className="grid gap-3">
                    {STARTERS.map((s, i) => {
                      const saved = existing.has(s.q.toLowerCase());
                      return (
                        <div key={s.q} className="hr-card p-5">
                          <div className="flex items-center justify-between gap-3">
                            <label htmlFor={`starter-${i}`} className="text-[14px] font-medium">{s.q}</label>
                            {saved && <span className="flex items-center gap-1 text-[11.5px] text-mint"><Check size={12} /> Saved</span>}
                          </div>
                          {!saved && (
                            <input id={`starter-${i}`} className="hr-input mt-3" data-testid={`input-starter-${i}`} value={answers[s.q] ?? ""} onChange={(e) => setAnswers({ ...answers, [s.q]: e.target.value })} placeholder={s.ph} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <Footer>
                    <button className="hr-btn hr-btn-ghost" onClick={() => setStep(1)}><ArrowLeft size={14} /> Back</button>
                    <button className="hr-btn hr-btn-primary hr-btn-lg" disabled={busy} onClick={finish} data-testid="button-finish-onboarding">
                      {busy ? "Finishing…" : "Finish and find my matches"} <ArrowRight size={15} />
                    </button>
                  </Footer>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function Intro({ title, sub }: { title: ReactNode; sub: string }) {
  return (
    <div className="mb-7">
      <h1 className="text-[26px] leading-[1.15] md:text-[34px]">{title}</h1>
      <p className="mt-2.5 max-w-xl text-[14.5px] text-dim">{sub}</p>
    </div>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="mt-8 flex items-center justify-between gap-3 max-md:sticky max-md:bottom-0 max-md:z-20 max-md:-mx-5 max-md:border-t max-md:border-[#E2E8F0] max-md:bg-[#F6F8FB]/92 max-md:px-5 max-md:pt-3 max-md:pb-[calc(env(safe-area-inset-bottom)+12px)] max-md:backdrop-blur-xl">{children}</div>;
}
