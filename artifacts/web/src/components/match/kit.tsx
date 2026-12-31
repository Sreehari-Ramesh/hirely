import { AlertTriangle, BookOpen, Check, FileText, UserRound, X } from "lucide-react";
import type { FormAnswer, InterviewPrep, KeywordCheck } from "@workspace/api-client-react";
import { CopyButton } from "@/components/hr";
import { cn } from "@/lib/utils";

export function CoverLetter({ text }: { text: string }) {
  return (
    <div data-testid="block-cover-letter">
      <div className="mb-2 flex items-center justify-between">
        <span className="eyebrow">Cover letter</span>
        <CopyButton text={text} testId="button-copy-cover" />
      </div>
      <p className="whitespace-pre-line rounded-xl bg-well p-5 text-[13.5px] leading-relaxed" data-testid="text-cover-letter">{text}</p>
    </div>
  );
}

export function KeywordCheckList({ keywords }: { keywords: KeywordCheck[] }) {
  if (!keywords.length) return null;
  const hit = keywords.filter((k) => k.inCv).length;
  const pct = Math.round((hit / keywords.length) * 100);
  return (
    <div data-testid="block-keywords">
      <div className="mb-2 flex items-center justify-between">
        <span className="eyebrow">ATS keyword check</span>
        <span className="mono text-[12px] text-dim">{hit}/{keywords.length} in tailored CV</span>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-track"><div className="h-full rounded-full bg-ok transition-transform duration-700" style={{ width: `${pct}%` }} /></div>
      <div className="flex flex-wrap gap-1.5">
        {keywords.map((k) => (
          <span key={k.keyword} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px]", k.inCv ? "bg-ok-soft text-ok" : "border border-dashed border-line text-dim")} data-testid={`chip-keyword-${k.keyword}`}>
            {k.inCv ? <Check size={11} /> : <X size={11} />} {k.keyword}
          </span>
        ))}
      </div>
      {hit < keywords.length && <p className="mt-2.5 text-[12px] text-dim">Missing keywords are left out on purpose: they are not backed by your CV. Add them to your CV only if true.</p>}
    </div>
  );
}

const sourceMeta = {
  answers_bank: { label: "Answers bank", icon: BookOpen, bg: "var(--ok-soft)", fg: "var(--ok)" },
  cv: { label: "Your CV", icon: FileText, bg: "var(--track)", fg: "var(--foreground)" },
  profile: { label: "Profile", icon: UserRound, bg: "var(--brand-soft)", fg: "var(--brand-ink)" },
  no_info: { label: "No info", icon: AlertTriangle, bg: "var(--brand-soft)", fg: "var(--brand-ink)" },
} as const;

export function FormAnswers({ answers }: { answers: FormAnswer[] }) {
  if (!answers.length) return null;
  const missing = answers.filter((a) => a.source === "no_info").length;
  const sorted = [...answers].sort((a, b) => Number(b.source === "no_info") - Number(a.source === "no_info"));
  return (
    <div data-testid="block-form-answers">
      <div className="mb-2 flex items-center justify-between">
        <span className="eyebrow">Application form answers</span>
        {missing > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[12px] text-primary-foreground" data-testid="text-no-info-count">{missing} for you to answer</span>}
      </div>
      <div className="grid gap-2">
        {sorted.map((a, i) => {
          const s = sourceMeta[a.source];
          const Icon = s.icon;
          const none = a.source === "no_info";
          return (
            <div key={i} className={cn("rounded-xl p-4", none ? "border border-dashed border-brand-line bg-brand-soft/50" : "bg-well")} data-testid={`row-form-answer-${i}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="text-[13px] font-medium">{a.question}</div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12px]" style={{ background: s.bg, color: s.fg }}><Icon size={10} /> {s.label}</span>
              </div>
              {none ? (
                <p className="mt-1.5 text-[12.5px] text-brand-ink">Hirely has no truthful answer for this. Answer it yourself on the form{a.answer ? `: ${a.answer}` : "."}</p>
              ) : (
                <div className="mt-1.5 flex items-end justify-between gap-2">
                  <p className="text-[13px] leading-relaxed text-soft">{a.answer}</p>
                  <CopyButton text={a.answer} label="" testId={`button-copy-answer-${i}`} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function InterviewPrepView({ prep, idPrefix = "prep" }: { prep: InterviewPrep; idPrefix?: string }) {
  return (
    <div className="grid gap-5" data-testid={`block-${idPrefix}`}>
      <div>
        <div className="mb-2 flex items-center justify-between"><span className="eyebrow">30-second intro</span><CopyButton text={prep.intro} testId={`button-copy-${idPrefix}-intro`} /></div>
        <p className="rounded-xl bg-brand-soft/60 p-5 font-display text-[15px] leading-relaxed">{prep.intro}</p>
      </div>
      {prep.talkingPoints.length > 0 && (
        <div>
          <div className="eyebrow mb-2">Talking points</div>
          <ol className="grid gap-2">
            {prep.talkingPoints.map((t, i) => (
              <li key={i} className="flex gap-3 text-[13.5px]"><span className="mono grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ok-soft text-[12px] text-ok">{i + 1}</span>{t}</li>
            ))}
          </ol>
        </div>
      )}
      {prep.likelyQuestions.length > 0 && (
        <div>
          <div className="eyebrow mb-2">Likely questions</div>
          <div className="grid gap-2">
            {prep.likelyQuestions.map((q, i) => (
              <details key={i} className="group rounded-xl bg-well p-4 open:bg-card open:ring-1 open:ring-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13.5px] font-medium">{q.question}<span className="mono text-dim transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-2 text-[13px] leading-relaxed text-soft">{q.pointer}</p>
              </details>
            ))}
          </div>
        </div>
      )}
      {prep.questionsToAsk.length > 0 && (
        <div>
          <div className="eyebrow mb-2">Questions to ask them</div>
          <ul className="grid gap-1.5">{prep.questionsToAsk.map((q, i) => <li key={i} className="flex gap-2 text-[13.5px]"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{q}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
