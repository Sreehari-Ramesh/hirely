import { useState } from "react";
import { cn } from "@/lib/utils";

type Row = { need: string; type: "Must have" | "Nice to have"; status: "met" | "partial" | "gap"; line: number | null };

const needs: Row[] = [
  { need: "3+ years in FP&A", type: "Must have", status: "met", line: 1 },
  { need: "Advanced Excel", type: "Must have", status: "met", line: 3 },
  { need: "Power BI", type: "Nice to have", status: "partial", line: 0 },
  { need: "IFRS 17", type: "Nice to have", status: "gap", line: null },
];
const cv = [
  "Used Power BI dashboards for weekly reporting.",
  "Led monthly forecasting for a 40M AED P&L, 2021 to now.",
  "Trained two junior analysts on month-end close.",
  "Built the group's driver-based budget model in Excel.",
];
const label = { met: "Met", partial: "Partial", gap: "Gap" } as const;
const stroke = { met: "var(--ok)", partial: "var(--warn)", gap: "var(--input)" } as const;
const text = { met: "text-ok", partial: "text-warn", gap: "text-dim" } as const;
const y = (i: number) => (i + 0.5) * (100 / needs.length);

/** Example match: each requirement is wired to the CV line that proves it. A gap has no wire. */
export function EvidenceTrace() {
  const [on, setOn] = useState(0);
  const active = needs[on];
  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-card">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line px-4 py-3 md:px-6">
        <span className="font-display text-[16px] font-semibold">FP&A Manager</span>
        <span className="text-[13px] text-dim">Example match, not live data. Select a requirement to trace it.</span>
      </figcaption>
      <div className="grid md:grid-cols-[1fr_clamp(80px,14vw,200px)_1.15fr]">
        <div>
          <div className="px-4 pt-3 text-[13px] text-dim md:px-6">What the job asks for</div>
          <ul className="py-1.5">
            {needs.map((n, i) => (
              <li key={n.need} className="md:h-[76px]">
                <button type="button" aria-pressed={on === i} onClick={() => setOn(i)} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)}
                  className={cn("flex h-full w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left transition-colors -outline-offset-2 md:px-6", on === i && "bg-well")}>
                  <span><span className="block text-[15px] font-medium">{n.need}</span><span className="text-[13px] text-dim">{n.type}</span></span>
                  <span className={cn("text-[13px] font-medium", text[n.status])}>{label[n.status]}</span>
                </button>
                {on === i && <p className="bg-well px-4 pb-3 text-[14px] text-soft md:hidden">{n.line === null ? "Nothing in this CV shows it, so Hirely will not claim it." : `CV: ${cv[n.line]}`}</p>}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative hidden pt-[31px] md:block" aria-hidden>
          <div className="h-full py-1.5">
            <svg className="h-[304px] w-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
              {needs.map((n, i) => n.line === null
                ? <path key={i} d={`M0 ${y(i)} H16`} stroke={stroke.gap} strokeWidth={on === i ? 2.5 : 1.5} strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
                : <path key={i} d={`M0 ${y(i)} C50 ${y(i)} 50 ${y(n.line)} 100 ${y(n.line)}`} stroke={stroke[n.status]} strokeWidth={on === i ? 2.5 : 1.5} opacity={on === i ? 1 : 0.3} vectorEffect="non-scaling-stroke" className="transition-opacity" />)}
            </svg>
          </div>
        </div>
        <div className="hidden border-l border-line md:block">
          <div className="px-6 pt-3 text-[13px] text-dim">What the CV says</div>
          <ul className="py-1.5">
            {cv.map((l, i) => <li key={l} className={cn("flex h-[76px] items-center px-6 text-[15px] leading-snug transition-colors", active.line === i ? "text-foreground" : "text-dim")}>{l}</li>)}
          </ul>
        </div>
      </div>
      <p className="hidden min-h-[45px] border-t border-line bg-well/50 px-6 py-3 text-[13.5px] text-soft md:block" aria-live="polite">
        {active.line === null ? `${active.need}: nothing in this CV shows it, so Hirely marks a gap and will not claim it.` : active.status === "partial" ? `${active.need}: used, not built. Counts as half.` : `${active.need}: backed by a line in the CV.`}
      </p>
    </figure>
  );
}
