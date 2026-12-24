import { Progress } from "@/components/ui/progress";
import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Activity, ArrowUpRight, BellRing, BriefcaseBusiness, Check, CheckCheck, ChevronRight, CircleHelp, Clock3, FileText, LoaderCircle, Play, Radar, Send, Trophy, UserRound, X } from "lucide-react";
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
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const kindIcon: Record<ActivityItemKind, typeof Activity> = {
  run: Radar, match: CheckCheck, approval: Check, skip: X, question: CircleHelp, application: Send, cv: FileText, profile: UserRound,
};
const kindTone: Record<ActivityItemKind, string> = {
  run: "#2B50E8", match: "#2B50E8", approval: "#059669", skip: "#8A94A6", question: "#B45309", application: "#059669", cv: "#2B50E8", profile: "#8A94A6",
};

const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 320, damping: 30 } } };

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

  return (
    <div>
      <div className="flex flex-col gap-4 pb-7 md:flex-row md:items-end md:justify-between hr-rise">
        <div>
          <div className="text-[13px] text-dim">{gulfToday()}</div>
          <h1 className="mt-1 text-[26px] leading-[1.15] md:text-[30px]" data-testid="text-greeting">
            {greet}{s?.firstName ? `, ${s.firstName}` : ""}
          </h1>
          <p className="mt-1.5 text-[14px] text-dim">
            {!s ? "Checking what your agent did…" : running ? "Your agent is scanning career sites right now." : s.agentPaused ? "Your agent is paused. Nothing new will arrive until you resume." : s.lastRunAt ? `Last scan finished ${ago(s.lastRunAt)}.` : "Run your first scan to see matches."}
          </p>
        </div>
        {s && (
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-[7px] text-[12.5px] text-dim sm:flex" data-testid="text-next-run">
              <Clock3 size={14} />
              {running ? "Scanning now" : s.agentPaused ? "Paused" : s.scheduleEnabled === false ? "Schedule off" : <>Next scan in <span className="mono font-medium text-text">{countdown(s.nextRunAt, now)}</span></>}
            </div>
            <Button onClick={run} disabled={running || startRun.isPending || s.agentPaused} data-testid="button-run-now">
              {running ? <LoaderCircle size={14} className="animate-spin" /> : <Play size={13} />} {startRun.isPending ? "Starting…" : running ? "Scanning…" : "Run now"}
            </Button>
          </div>
        )}
      </div>

      {!s ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skel key={i} className="h-[132px] rounded-[14px]" />)}
          <Skel className="h-[220px] rounded-[14px] sm:col-span-2 lg:col-span-4" />
        </div>
      ) : (
        <>
          <motion.div variants={{ show: { transition: { staggerChildren: 0.04 } } }} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
            <Stat href="/app/approvals" label="Matches to review" value={s.newMatches} tone="#2B50E8" icon={CheckCheck} sub="Scored and prepared" testId="card-new-matches" />
            <Stat href="/app/pending" label="Questions for you" value={s.needsAnswer} tone="#B45309" icon={CircleHelp} sub="Facts only you know" testId="card-needs-answer" />
            <Stat href="/app/applications" label="Ready to submit" value={s.readyToSubmit} tone="#059669" icon={Send} sub="Approved, not yet sent" testId="card-ready" />
            <Stat href="/app/applications" label="Interviews" value={s.interviews} tone="#7C3AED" icon={Trophy} sub={`${s.totalApplications} tracked · ${s.submittedThisWeek} sent this week`} testId="card-interviews" />
          </motion.div>

          {running && (
            <Card className="hr-rise mt-4 flex items-center gap-4 border-[#D6E0FF] bg-[#F5F8FF] p-5" data-testid="card-run">
              <RunRing size={44} label={<Radar size={16} className="text-[#2B50E8]" />} />
              <div className="flex-1">
                <div className="text-[14.5px] font-medium">Scanning career sites</div>
                <div className="text-[12.5px] text-dim">Scoring each new role against your CV. New matches appear here as soon as the scan finishes.</div>
              </div>
            </Card>
          )}

          {s.followUpsDue > 0 && (
            <Link href="/app/applications" className="hr-card hr-hover hr-rise mt-4 flex items-center gap-4 !border-[#FDE68A] !bg-[#FFFBEB] p-4 md:p-5" data-testid="card-follow-ups">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FEF3C7] text-[#92400E]"><BellRing size={18} /></span>
              <span className="flex-1">
                <span className="block text-[14.5px] font-medium">{s.followUpsDue} follow-up{s.followUpsDue === 1 ? "" : "s"} due</span>
                <span className="block text-[12.5px] text-[#78350F]">No reply yet. A short, polite note is ready for each one.</span>
              </span>
              <ChevronRight size={17} className="text-[#92400E]" />
            </Link>
          )}

          {!checklistDone && (
            <Card className="hr-rise mt-4 p-6" data-testid="card-checklist">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold">Get set up</h2>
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
                      <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border", c.done ? "border-[#059669] bg-[#059669] text-white" : "border-[#CBD5E1] bg-white")}>{c.done && <Check size={11} strokeWidth={3} />}</span>
                      <span className={cn("flex-1", c.done && "text-dim line-through decoration-[#CBD5E1]")}>{c.label}</span>
                      {!c.done && <ChevronRight size={15} className="text-[#64748B]" />}
                    </>
                  );
                  const cls = cn("flex items-center gap-3 rounded-[10px] border px-3.5 py-3 text-left text-[13px] transition-colors", c.done ? "border-[#EEF2F6] bg-[#F8FAFC]" : "border-[#E2E8F0] bg-white hover:border-[#2B50E8] hover:bg-[#F5F8FF]");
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
            <Card className="p-6" data-testid="card-activity">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">Recent activity</h2>
                {running && <span className="flex items-center gap-1.5 text-[12px] text-[#2B50E8]"><span className="h-1.5 w-1.5 rounded-full bg-[#2B50E8] hr-pulse" /> Live</span>}
              </div>
              {activityQ.isLoading ? (
                <div className="grid gap-3">{[0, 1, 2, 3].map((i) => <Skel key={i} className="h-10" />)}</div>
              ) : activityQ.isError ? (
                <ErrorState onRetry={() => activityQ.refetch()} />
              ) : !activityQ.data?.length ? (
                <div className="flex flex-col items-center py-12 text-center">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-[#F1F5F9] text-[#64748B]"><Activity size={18} /></span>
                  <p className="mt-3 text-[14px] font-medium">Nothing here yet</p>
                  <p className="mt-1 text-[12.5px] text-dim">Your first scan will fill this in.</p>
                </div>
              ) : (
                <div>
                  {activityQ.data.map((a, i) => {
                    const Icon = kindIcon[a.kind] ?? Activity;
                    return (
                      <motion.div key={a.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }} className="flex items-start gap-3 border-t border-[#F1F5F9] py-3 first:border-t-0" data-testid={`row-activity-${a.id}`}>
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ background: kindTone[a.kind] + "14", color: kindTone[a.kind] }}><Icon size={14} /></span>
                        <p className="flex-1 pt-1.5 text-[13px] text-[#334155]">{a.message}</p>
                        <time className="whitespace-nowrap pt-1.5 text-[11.5px] text-[#64748B]" title={gulfDateTime(a.createdAt)}>{gulfTime(a.createdAt)}</time>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </Card>

            <div className="grid content-start gap-4">
              <Card className="p-6" data-testid="card-funnel">
                <h2 className="text-[15px] font-semibold">Pipeline</h2>
                <p className="mt-1 text-[12.5px] text-dim">
                  {s.uaeOpeningsTracked.toLocaleString()} UAE openings across {s.employersTracked} employers
                  {s.averageScore != null && <> · avg match {Math.round(s.averageScore)}</>}
                </p>
                <div className="mt-5 grid gap-3.5">
                  {s.funnel.map((f, i) => (
                    <div key={f.stage}>
                      <div className="mb-1.5 flex justify-between text-[12.5px]"><span className="text-[#475569]">{f.stage}</span><span className="font-medium">{f.count}</span></div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#F1F5F9]">
                        <motion.div className="h-full rounded-full" style={{ background: ["#2B50E8", "#4F6EF0", "#7C93F5", "#10B981", "#059669", "#047857"][i % 6], transformOrigin: "left" }} initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0.02, f.count / maxFunnel) }} transition={{ type: "spring", stiffness: 120, damping: 22, delay: i * 0.05 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6" data-testid="card-runs">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold">Recent scans</h2>
                  <span className="text-[11.5px] text-dim">09:00 · 18:00 GST</span>
                </div>
                {runsQ.isLoading ? (
                  <div className="mt-4 grid gap-2">{[0, 1, 2].map((i) => <Skel key={i} className="h-9" />)}</div>
                ) : !runsQ.data?.length ? (
                  <p className="mt-4 text-[12.5px] text-dim">No scans yet.</p>
                ) : (
                  <div className="mt-3">
                    {runsQ.data.slice(0, 5).map((r) => (
                      <div key={r.id} className="flex items-center gap-3 border-t border-[#F1F5F9] py-2.5 text-[12.5px] first:border-t-0" data-testid={`row-run-${r.id}`}>
                        {r.status === "running" ? <RunRing size={16} /> : <span className={cn("h-2 w-2 rounded-full", r.status === "completed" ? "bg-mint" : "bg-rose")} />}
                        <div className="min-w-0 flex-1">
                          <div className="text-[12.5px] font-medium">{gulfDateTime(r.startedAt)}</div>
                          <div className="truncate text-[11.5px] text-dim" title={r.status === "failed" ? r.error ?? "" : undefined}>{r.status === "failed" ? r.error ?? "Failed" : `${r.trigger === "manual" ? "Manual" : "Scheduled"} · ${r.jobsScanned} scanned`}</div>
                        </div>
                        <span className="rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[11px] font-medium text-[#1E2F7A]">+{r.newMatches}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Link href="/app/connections" className="hr-card hr-hover flex items-center gap-3 p-4" data-testid="link-connections-card">
                <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[#F1F5F9] text-[#475569]"><BriefcaseBusiness size={16} /></span>
                <div className="flex-1">
                  <div className="text-[13px] font-medium">{s.cvCount} CV{s.cvCount === 1 ? "" : "s"} · {s.employersTracked} employers</div>
                  <div className="text-[12px] text-dim">Channels and tracked employers</div>
                </div>
                <ChevronRight size={16} className="text-[#64748B]" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ href, label, value, tone, icon: Icon, sub, testId }: { href: string; label: string; value: number; tone: string; icon: typeof Activity; sub: string; testId: string }) {
  return (
    <motion.div variants={item}>
      <Link href={href} className="hr-card hr-hover group flex h-full flex-col p-4 md:p-5" data-testid={testId}>
        <div className="flex items-center justify-between">
          <span className="text-[12.5px] leading-tight text-[#475569] md:text-[13px]">{label}</span>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px]" style={{ background: tone + "14", color: tone }}><Icon size={15} /></span>
        </div>
        <div className="mt-3 text-[28px] font-semibold md:text-[32px] leading-none tracking-[-0.03em]">{value}</div>
        <div className="mt-2 flex items-center justify-between text-[12px] text-dim">
          <span className="truncate">{sub}</span>
          <ArrowUpRight size={14} className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
        </div>
      </Link>
    </motion.div>
  );
}
