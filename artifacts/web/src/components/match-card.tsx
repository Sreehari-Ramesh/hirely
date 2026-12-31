import { useState } from "react";
import { Link } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, CircleHelp, ExternalLink, FileCheck2, MapPin, MessageSquareText, Sparkles, WandSparkles, X } from "lucide-react";
import { useApproveMatch, useSkipMatch, useTailorMatch, type Match } from "@workspace/api-client-react";
import { BucketBadge, CheckBurst, Chip, CompanyBadge, ScoreRing } from "@/components/hr";
import { LowFitNote } from "@/components/low-fit-note";
import { ago, workModeLabel } from "@/lib/format";
import { useRefresh, errMsg } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function MustHaves({ met, total }: { met: number; total: number }) {
  if (!total) return null;
  return (
    <span className="flex items-center gap-1.5" title={`${met} of ${total} must-haves met`} data-testid="text-must-haves">
      <span className="flex gap-[3px]">
        {Array.from({ length: Math.min(total, 10) }).map((_, i) => (
          <span key={i} className={cn("h-2.5 w-1 rounded-[1px]", i < met ? "bg-ok" : "bg-track")} />
        ))}
      </span>
      <span className="mono text-[12px] text-dim">{met}/{total} must</span>
    </span>
  );
}

export function PrepFlags({ m }: { m: Match }) {
  const flags = [
    { on: m.hasTailoring, label: "CV tailored", icon: Sparkles },
    { on: m.hasKit, label: "Kit ready", icon: FileCheck2 },
    { on: m.hasInterviewPrep, label: "Interview prep", icon: MessageSquareText },
  ].filter((f) => f.on);
  if (!flags.length && !m.autoPrepared) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {m.autoPrepared && <Chip bg="var(--brand-soft)" tone="var(--brand-ink)" testId={`chip-autoprepared-${m.id}`}><WandSparkles size={10} /> Auto-prepared</Chip>}
      {flags.map(({ label, icon: Icon }) => <Chip key={label} bg="var(--ok-soft)" tone="var(--ok)"><Icon size={10} /> {label}</Chip>)}
    </div>
  );
}

export function MatchCard({ m, index = 0 }: { m: Match; index?: number }) {
  const approve = useApproveMatch();
  const skip = useSkipMatch();
  const tailor = useTailorMatch();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [done, setDone] = useState<null | "approved" | "skipped">(null);

  const after = (kind: "approved" | "skipped") => {
    setDone(kind);
    setTimeout(() => refresh("matches", "summary", "activity", "applications", "match", "insights"), kind === "approved" ? 750 : 280);
  };
  const busy = approve.isPending || skip.isPending || tailor.isPending || !!done;
  const onApprove = () => approve.mutate({ id: m.id }, { onSuccess: () => { after("approved"); toast({ title: "Approved", description: `${m.job.title} at ${m.job.company} is in your tracker.` }); }, onError: (e) => toast({ title: "Could not approve", description: errMsg(e) }) });
  const onTailorApply = () => tailor.mutate({ id: m.id }, {
    onSuccess: () => approve.mutate({ id: m.id }, {
      onSuccess: () => { after("approved"); toast({ title: "Tailored and ready to apply", description: `${m.job.title} at ${m.job.company} is in your tracker.` }); },
      onError: (e) => toast({ title: "Could not apply", description: errMsg(e) }),
    }),
    onError: (e) => toast({ title: "Could not tailor this one", description: errMsg(e) }),
  });
  const onSkip = () => skip.mutate({ id: m.id, data: {} }, { onSuccess: () => { after("skipped"); toast({ title: `${m.job.company} skipped`, description: "Nothing was sent." }); }, onError: (e) => toast({ title: "Could not skip", description: errMsg(e) }) });
  const actionable = m.status === "new" || m.status === "needs_answer";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 10) * 0.04, type: "spring", stiffness: 340, damping: 30 } }}
      exit={{ opacity: 0, x: done === "skipped" ? -60 : 60, transition: { duration: 0.24 } }}
      className="hr-card relative overflow-hidden p-4 md:p-5"
      data-testid={`card-match-${m.id}`}
    >
      <AnimatePresence>
        {done === "approved" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-10 flex items-center justify-center gap-3 bg-ok-soft/95 font-display text-[16px] text-ok">
            <CheckBurst /> Approved. In your tracker.
          </motion.div>
        )}
        {done === "skipped" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-10 grid place-items-center bg-well/95 text-[12px] text-dim">
            Skipped · nothing sent
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex items-start gap-4">
        <ScoreRing score={m.score} size={60} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {m.bucket !== "skip" && <BucketBadge bucket={m.bucket} />}
            <MustHaves met={m.mustHavesMet} total={m.mustHavesTotal} />
          </div>
          <Link href={`/app/matches/${m.id}`} className="mt-2 block font-display text-[18px] font-semibold leading-snug hover:text-brand" data-testid={`link-match-${m.id}`}>{m.job.title}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-dim">
            <span className="font-medium text-foreground">{m.job.company}</span>
            <span className="flex items-center gap-1"><MapPin size={11} /> {m.job.location}</span>
            {m.job.workMode && <span>{workModeLabel[m.job.workMode]}</span>}
            <span>found {ago(m.createdAt)}</span>
            {m.cvLabel && <span>CV · {m.cvLabel}</span>}
          </div>
        </div>
        <CompanyBadge name={m.job.company} size={36} />
      </div>
      <p className="mt-4 text-[13.5px] leading-relaxed text-soft">{m.verdict}</p>
      {m.scoredBy !== "none" && <LowFitNote score={m.score} pending={busy} onApply={onTailorApply} />}
      {(m.strengths.length > 0 || m.gaps.length > 0) && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {m.strengths.length > 0 && (
            <ul className="grid gap-1.5 text-[12.5px]">{m.strengths.slice(0, 3).map((s) => <li key={s} className="flex gap-2"><Check size={13} className="mt-0.5 shrink-0 text-ok" />{s}</li>)}</ul>
          )}
          {m.gaps.length > 0 && (
            <ul className="grid gap-1.5 text-[12.5px] text-dim">{m.gaps.slice(0, 3).map((s) => <li key={s} className="flex gap-2"><span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />{s}</li>)}</ul>
          )}
        </div>
      )}
      <div className="-mx-4 -mb-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-well/50 px-4 py-3 md:-mx-5 md:-mb-5 md:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost" size="sm"><Link href={`/app/matches/${m.id}`} data-testid={`link-details-${m.id}`}>Evidence <ArrowUpRight size={13} /></Link></Button>
          {m.job.url && <Button asChild variant="ghost" size="sm"><a href={m.job.url} target="_blank" rel="noreferrer" data-testid={`link-posting-${m.id}`}>Posting <ExternalLink /></a></Button>}
          <PrepFlags m={m} />
        </div>
        {actionable ? (
          <div className="flex gap-2">
            {m.status === "needs_answer" && (
              <Button asChild variant="success" size="sm"><Link href={`/app/matches/${m.id}`} data-testid={`link-answer-${m.id}`}><CircleHelp size={13} /> Answer</Link></Button>
            )}
            <Button variant="outline" size="sm" onClick={onSkip} disabled={busy} data-testid={`button-skip-${m.id}`}><X size={13} /> Skip</Button>
            <Button size="sm" onClick={onApprove} disabled={busy} data-testid={`button-approve-${m.id}`}><Check size={13} /> {approve.isPending ? "Approving" : "Approve"}</Button>
          </div>
        ) : m.status === "approved" ? (
          <Chip bg="var(--ok-soft)" tone="var(--ok)"><Check size={11} /> Approved</Chip>
        ) : (
          <Button variant="outline" size="sm" onClick={onApprove} disabled={busy} data-testid={`button-reconsider-${m.id}`}><Check size={13} /> Approve after all</Button>
        )}
      </div>
    </motion.article>
  );
}
