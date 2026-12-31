import { Progress } from "@/components/ui/progress";
import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Activity, ArrowUpRight, BellRing, BriefcaseBusiness, Check, CheckCheck, ChevronRight, CircleHelp, FileText, LoaderCircle, Play, Radar, Send, Trophy, UserRound, X } from "lucide-react";
import {
  useGetDashboardSummary,
  useListActivity,
  useListRuns,
  useStartRun,
  getGetDashboardSummaryQueryKey,
  getListActivityQueryKey,
  getListRunsQueryKey,
  type ActivityItemKind,
} from "@workspace/api-client-react";
import { Card, ErrorState, RunRing, Skel, useNow } from "@/components/hr";
import { ago, countdown, gulfDateTime, gulfHour, gulfTime, gulfToday } from "@/lib/format";
import { useRefresh, errMsg, errStatus } from "@/lib/api";
import { ScanTrack } from "@/components/scan-track";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const kindIcon: Record<ActivityItemKind, typeof Activity> = {
  run: Radar, match: CheckCheck, approval: Check, skip: X, question: CircleHelp, application: Send, cv: FileText, profile: UserRound,
};
const kindTone: Record<ActivityItemKind, string> = {
  run: "var(--brand)", match: "var(--brand)", approval: "var(--ok)", skip: "var(--dim)", question: "var(--warn)", application: "var(--ok)", cv: "var(--brand)", profile: "var(--dim)",
};

export default function Today() {
  const now = useNow();
  const summaryQ = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey(), refetchInterval: (q) => (q.state.data?.runInProgress ? 5000 : false) },
  });
  const s = summaryQ.data;
  const running = !!s?.runInProgress;
  const runsQ = useListRuns({ query: { queryKey: getListRunsQueryKey(), refetchInterval: running ? 5000 : false } });
  const activityQ = useListActivity({ limit: 12 }, { query: { queryKey: getListActivityQueryKey({ limit: 12 }), refetchInterval: running ? 5000 : false } });
  const startRun = useStartRun();
  const refresh = useRefresh();
  const { toast } = useToast();

  // When a run finishes, pull the final runs/activity/matches once more.
  const wasRunning = useRef(false);
  useEffect(() => {
    if (wasRunning.current && !running) refresh("summary", "runs", "activity", "matches", "questions", "insights");
    wasRunning.current = running;
  }, [running, refresh]);

  const run = () =>
    startRun.mutate(undefined, {
      onSuccess: () => { refresh("summary", "runs", "activity"); toast({ title: "Scan started", description: "Scanning UAE career sites now. This page updates as it goes." }); },
      onError: (e) => {
        if (errStatus(e) === 409) { const m = errMsg(e); const busy = /already in progress/i.test(m); toast({ title: busy ? "Already scanning" : "Scan not started", description: busy ? "A scan is in progress. Results appear here when it finishes." : m }); refresh("summary", "runs"); }
        else toast({ title: "Could not start a run", description: errMsg(e) });
      },
    });

  if (summaryQ.isError) return <ErrorState onRetry={() => summaryQ.refetch()} />;

  const h = gulfHour();
  const greet = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const maxFunnel = Math.max(1, ...(s?.funnel.map((f) => f.count) ?? [1]));
  const checklistDone = s ? s.setupChecklist.every((c) => c.done) : true;

  const checklistHref: Record<string, string> = { targets: "/app/profile", cv: "/app/profile", answers: "/app/profile", first_approval: "/app/approvals" };
  const doneCount = s ? s.setupChecklist.filter((c) => c.done).length : 0;

  const off = !!s && (s.agentPaused || s.scheduleEnabled === false);
  const state = !s ? "Checking what your agent did" : running ? "Scanning career sites now" : s.agentPaused ? "Paused. Nothing new arrives until you resume." : s.lastRunAt ? `Last scan finished ${ago(s.lastRunAt)}` : "Run your first scan to see matches";

  return (
    <div>
      {!s ? (
        <div className="grid gap-4">
          <Skel className="h-[196px] rounded-xl" />
          <Skel className="h-[112px] rounded-xl" />
          <Skel className="h-[320px] rounded-xl" />
        </div>
      ) : (
        <>
          <Card className="overflow-hidden" data-testid="card-schedule">
            <div className="flex flex-col gap-5 p-5 md:flex-row md:items-start md:justify-between md:p-6">
              <div className="min-w-0">
                <p className="text-[13px] text-dim">{gulfToday()}</p>
                <h1 className="mt-1 text-[24px] leading-[1.2] md:text-[28px]" data-testid="text-greeting">{greet}{s.firstName ? `, ${s.firstName}` : ""}</h1>
                <p className="mt-1 text-[14px] text-dim">{state}</p>
              </div>
              <div className="flex items-center justify-between gap-6 md:justify-end">
                <div className="md:text-right">
                  <div className="text-[13px] text-dim">{running || off ? "Schedule" : "Next scan in"}</div>
                  <div className="readout text-[28px] leading-[1.15] md:text-[32px]" data-testid="text-countdown">{running ? "Scanning" : s.agentPaused ? "Paused" : s.scheduleEnabled === false ? "Off" : countdown(s.nextRunAt, now)}</div>
                </div>
                <Button size="lg" onClick={run} disabled={running || startRun.isPending || s.agentPaused} data-testid="button-run-now">
                  {running ? <LoaderCircle className="animate-spin" /> : <Play />} {startRun.isPending ? "Starting…" : running ? "Scanning…" : "Run now"}
                </Button>
              </div>
            </div>
            <div className="border-t border-line bg-well/50 px-7 pb-4 pt-4 md:px-8">
              <ScanTrack now={now} slots={s.scheduleSlots} dimmed={off} />
            </div>
          </Card>

          <Card className="mt-4 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
            <Stat href="/app/approvals" label="Matches to review" value={s.newMatches} icon={CheckCheck} sub="Scored and prepared" testId="card-new-matches" />
            <Stat href="/app/pending" label="Questions for you" value={s.needsAnswer} icon={CircleHelp} sub="Facts only you know" testId="card-needs-answer" />
            <Stat href="/app/applications" label="Ready to submit" value={s.readyToSubmit} icon={Send} sub="Approved, not yet sent" testId="card-ready" />
            <Stat href="/app/applications" label="Interviews" value={s.interviews} icon={Trophy} sub={`${s.submittedThisWeek} sent this week`} testId="card-interviews" />
          </Card>

          {running && (
            <Card className="hr-rise mt-4 flex items-center gap-4 border-brand-line bg-brand-soft p-5" data-testid="card-run">
              <RunRing size={44} label={<Radar size={16} className="text-brand" />} />
              <div className="flex-1">
                <div className="text-[14.5px] font-medium">Scanning career sites</div>
                <div className="text-[12.5px] text-dim">Scoring each new role against your CV. New matches appear here as soon as the scan finishes.</div>
              </div>
            </Card>
          )}

          {s.followUpsDue > 0 && (
            <Link href="/app/applications" className="hr-card mt-4 flex items-center gap-4 !border-warn-line !bg-warn-soft p-4 md:p-5" data-testid="card-follow-ups">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warn-soft text-warn"><BellRing size={18} /></span>
              <span className="flex-1">
                <span className="block text-[14.5px] font-medium">{s.followUpsDue} follow-up{s.followUpsDue === 1 ? "" : "s"} due</span>
                <span className="block text-[12.5px] text-warn">No reply yet. A short, polite note is ready for each one.</span>
              </span>
              <ChevronRight size={17} className="text-warn" />
            </Link>
          )}

          {!checklistDone && (
            <Card className="hr-rise mt-4 p-6" data-testid="card-checklist">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px]">Get set up</h2>
                  <p className="mt-0.5 text-[12.5px] text-dim">{s.setupChecklist.length - doneCount} step{s.setupChecklist.length - doneCount === 1 ? "" : "s"} left to get the most out of Hirely</p>
                </div>
                <div className="flex items-center gap-3">
                  <Progress className="h-1.5 w-32" value={(doneCount / s.setupChecklist.length) * 100} aria-label="Setup progress" />
                  <span className="mono text-[12px] text-dim">{doneCount}/{s.setupChecklist.length}</span>
                </div>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {s.setupChecklist.map((c) => {
                  const inner = (
                    <>
                      <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border", c.done ? "border-ok bg-ok text-card" : "border-input bg-card")}>{c.done && <Check size={11} strokeWidth={3} />}</span>
                      <span className={cn("flex-1", c.done && "text-dim line-through decoration-input")}>{c.label}</span>
                      {!c.done && <ChevronRight size={15} className="text-dim" />}
                    </>
                  );
                  const cls = cn("flex items-center gap-3 rounded-md border px-3.5 py-3 text-left text-[13px] transition-colors", c.done ? "border-line bg-well" : "border-line bg-card hover:border-primary hover:bg-brand-soft");
                  return c.key === "first_run" && !c.done ? (
                    <button key={c.key} type="button" onClick={run} disabled={running || startRun.isPending} className={cls} data-testid={`link-checklist-${c.key}`}>{inner}</button>
                  ) : (
                    <Link key={c.key} href={checklistHref[c.key] ?? "/app/profile"} className={cls} data-testid={`link-checklist-${c.key}`}>{inner}</Link>
                  );
                })}
              </div>
            </Card>
          )}

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Card className="p-5 md:p-6" data-testid="card-activity">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[16px]">Recent activity</h2>
                {running && <span className="flex items-center gap-1.5 text-[12px] text-brand"><span className="h-1.5 w-1.5 rounded-full bg-primary hr-pulse" /> Live</span>}
              </div>
              {activityQ.isLoading ? (
                <div className="grid gap-3">{[0, 1, 2, 3].map((i) => <Skel key={i} className="h-10" />)}</div>
              ) : activityQ.isError ? (
                <ErrorState onRetry={() => activityQ.refetch()} />
              ) : !activityQ.data?.length ? (
                <div className="flex flex-col items-center py-12 text-center">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-well text-dim"><Activity size={18} /></span>
                  <p className="mt-3 text-[14px] font-medium">Nothing here yet</p>
                  <p className="mt-1 text-[12.5px] text-dim">Your first scan will fill this in.</p>
                </div>
              ) : (
                <div>
                  {activityQ.data.map((a, i) => {
                    const Icon = kindIcon[a.kind] ?? Activity;
                    return (
                      <motion.div key={a.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }} className="flex items-start gap-3 border-t border-line py-3 first:border-t-0" data-testid={`row-activity-${a.id}`}>
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-well" style={{ color: kindTone[a.kind] }}><Icon size={14} /></span>
                        <p className="flex-1 pt-1.5 text-[13px] text-soft">{a.message}</p>
                        <time className="whitespace-nowrap pt-1.5 text-[12px] text-dim" title={gulfDateTime(a.createdAt)}>{gulfTime(a.createdAt)}</time>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </Card>

            <div className="grid content-start gap-4">
              <Card className="p-6" data-testid="card-funnel">
                <h2 className="text-[16px]">Pipeline</h2>
                <p className="mt-1 text-[12.5px] text-dim">
                  {s.uaeOpeningsTracked.toLocaleString()} UAE openings across {s.employersTracked} employers
                  {s.averageScore != null && <> · avg match {Math.round(s.averageScore)}</>}
                </p>
                <div className="mt-5 grid gap-3.5">
                  {s.funnel.map((f, i) => (
                    <div key={f.stage}>
                      <div className="mb-1.5 flex justify-between text-[12.5px]"><span className="text-soft">{f.stage}</span><span className="font-medium">{f.count}</span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-well">
                        <motion.div className="h-full rounded-full bg-primary" style={{ transformOrigin: "left" }} initial={{ scaleX: 0 }} animate={{ scaleX: f.count / maxFunnel }} transition={{ type: "spring", stiffness: 120, damping: 22, delay: i * 0.05 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6" data-testid="card-runs">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px]">Recent scans</h2>
                  <span className="text-[12px] text-dim">09:00 · 18:00 GST</span>
                </div>
                {runsQ.isLoading ? (
                  <div className="mt-4 grid gap-2">{[0, 1, 2].map((i) => <Skel key={i} className="h-9" />)}</div>
                ) : !runsQ.data?.length ? (
                  <p className="mt-4 text-[12.5px] text-dim">No scans yet.</p>
                ) : (
                  <div className="mt-3">
                    {runsQ.data.slice(0, 5).map((r) => (
                      <div key={r.id} className="flex items-center gap-3 border-t border-line py-2.5 text-[12.5px] first:border-t-0" data-testid={`row-run-${r.id}`}>
                        {r.status === "running" ? <RunRing size={16} /> : <span className={cn("h-2 w-2 rounded-full", r.status === "completed" ? "bg-ok" : "bg-destructive")} />}
                        <div className="min-w-0 flex-1">
                          <div className="text-[12.5px] font-medium">{gulfDateTime(r.startedAt)}</div>
                          <div className="truncate text-[12px] text-dim" title={r.status === "failed" ? r.error ?? "" : undefined}>{r.status === "failed" ? r.error ?? "Failed" : `${r.trigger === "manual" ? "Manual" : "Scheduled"} · ${r.jobsScanned} scanned`}</div>
                        </div>
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[12px] font-medium text-brand-ink">+{r.newMatches}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Link href="/app/connections" className="hr-card hr-hover flex items-center gap-3 p-4" data-testid="link-connections-card">
                <span className="grid h-9 w-9 place-items-center rounded-md bg-well text-soft"><BriefcaseBusiness size={16} /></span>
                <div className="flex-1">
                  <div className="text-[13px] font-medium">{s.cvCount} CV{s.cvCount === 1 ? "" : "s"} · {s.employersTracked} employers</div>
                  <div className="text-[12px] text-dim">Channels and tracked employers</div>
                </div>
                <ChevronRight size={16} className="text-dim" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ href, label, value, icon: Icon, sub, testId }: { href: string; label: string; value: number; icon: typeof Activity; sub: string; testId: string }) {
  return (
    <Link href={href} className="hr-row group flex flex-col bg-card p-4 -outline-offset-2 md:p-5" data-testid={testId}>
      <span className="flex items-center gap-2 text-[13px] text-soft"><Icon size={15} className={value > 0 ? "text-brand" : "text-dim"} /> {label}</span>
      <span className={cn("readout mt-3 text-[34px] leading-none", value === 0 && "text-dim")}>{value}</span>
      <span className="mt-2 flex items-center justify-between text-[12.5px] text-dim">{sub} <ArrowUpRight size={14} className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100" /></span>
    </Link>
  );
}
