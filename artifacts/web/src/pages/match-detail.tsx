import { EmailDraftButton } from "@/components/email-draft-button";
import { useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, ExternalLink, FileCheck2, LoaderCircle, MapPin, MessageSquareText, Sparkles, X } from "lucide-react";
import {
  useApproveMatch,
  useBuildApplicationKit,
  useGetMatch,
  usePrepareInterview,
  useScoreJob,
  useSkipMatch,
  useTailorMatch,
  getGetMatchQueryKey,
  type MatchDetail,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AiProgress, BucketBadge, Card, CheckBurst, Chip, CompanyBadge, CopyButton, Empty, ErrorState, ScoreRing, Segmented, Skel, useElapsed } from "@/components/hr";
import { QuestionCard } from "@/components/question-card";
import { MustHaves, PrepFlags } from "@/components/match-card";
import { LowFitNote } from "@/components/low-fit-note";
import { ScoreBreakdown } from "@/components/match/score-breakdown";
import { TailoredCvView } from "@/components/match/tailored-cv";
import { CoverLetter, FormAnswers, InterviewPrepView, KeywordCheckList } from "@/components/match/kit";
import { ago, gulfDateTime, sourceLabel, workModeLabel } from "@/lib/format";
import { useRefresh, errMsg, errStatus } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { HistoryNote } from "@/components/history-board";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TAILOR_STEPS = ["Re-reading your CV", "Ordering experience for this role", "Rewriting bullets you can back up", "Writing the cover letter", "Truth-checking every line"];
const KIT_STEPS = ["Reading the posting's form questions", "Looking up your answers bank", "Pulling facts from your CV and profile", "Marking anything it cannot know", "Checking ATS keywords"];
const PREP_STEPS = ["Studying the role and company", "Picking your strongest proof points", "Drafting a 30-second intro", "Predicting likely questions", "Writing questions for you to ask"];

type Tab = "evidence" | "cv" | "kit" | "interview" | "posting";

export default function MatchDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const valid = Number.isFinite(id) && id > 0;
  const q = useGetMatch(id, { query: { enabled: valid, queryKey: getGetMatchQueryKey(id) } });
  const qc = useQueryClient();
  const tailor = useTailorMatch();
  const kit = useBuildApplicationKit();
  const prep = usePrepareInterview();
  const approve = useApproveMatch();
  const skip = useSkipMatch();
  const score = useScoreJob();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("evidence");
  const [skipOpen, setSkipOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [approvedFlash, setApprovedFlash] = useState(false);
  const tailorS = useElapsed(tailor.isPending);
  const kitS = useElapsed(kit.isPending);
  const prepS = useElapsed(prep.isPending);

  if (!valid || (q.isError && errStatus(q.error) === 404)) {
    return <Empty title="That match has moved on." body="It may have been removed after a re-scan." action={<Button asChild variant="outline"><Link href="/app/approvals">Back to approvals</Link></Button>} />;
  }
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const m = q.data;
  if (!m) {
    return (
      <div className="grid gap-4">
        <Skel className="h-6 w-40" />
        <Skel className="h-48 rounded-xl" />
        <Skel className="h-10 w-96 rounded-full" />
        <Skel className="h-80 rounded-xl" />
      </div>
    );
  }

  const aiBusy = tailor.isPending || kit.isPending || prep.isPending;
  const onDetail = (title: string, desc: string) => (detail: MatchDetail) => {
    qc.setQueryData(getGetMatchQueryKey(id), detail);
    refresh("matches", "activity", "insights");
    toast({ title, description: desc });
  };
  const doTailor = () => tailor.mutate({ id }, { onSuccess: onDetail("Tailored CV ready", "Every line traces back to your CV or your answers."), onError: (e) => toast({ title: "Could not tailor this one", description: errMsg(e) }) });
  const doTailorApply = () => tailor.mutate({ id }, {
    onSuccess: () => approve.mutate({ id }, {
      onSuccess: () => { setApprovedFlash(true); setTimeout(() => setApprovedFlash(false), 1600); refresh("match", "matches", "summary", "activity", "applications", "insights"); toast({ title: "Tailored and ready to apply", description: "It is in your tracker, ready for you to submit." }); },
      onError: (e) => toast({ title: "Could not apply", description: errMsg(e) }),
    }),
    onError: (e) => toast({ title: "Could not tailor this one", description: errMsg(e) }),
  });
  const doScore = () => score.mutate({ id: m.job.id }, { onSuccess: () => { refresh("match", "matches", "jobs", "applications", "questions", "summary", "insights"); toast({ title: "Scored", description: "The evidence tab shows each requirement." }); }, onError: (e) => toast({ title: "Could not score this job", description: errMsg(e) }) });
  const doKit = () => kit.mutate({ id }, { onSuccess: onDetail("Application kit ready", "Check the answers marked No info before you apply."), onError: (e) => toast({ title: "Could not build the kit", description: errMsg(e) }) });
  const doPrep = () => prep.mutate({ id }, { onSuccess: onDetail("Interview prep ready", "Built from your real experience."), onError: (e) => toast({ title: "Could not prepare", description: errMsg(e) }) });
  const doApprove = () =>
    approve.mutate({ id }, {
      onSuccess: () => { setApprovedFlash(true); setTimeout(() => setApprovedFlash(false), 1600); refresh("match", "matches", "summary", "activity", "applications", "insights"); toast({ title: "Approved", description: "It is in your tracker, ready for you to submit." }); },
      onError: (e) => toast({ title: "Could not approve", description: errMsg(e) }),
    });
  const doSkip = () =>
    skip.mutate({ id, data: reason.trim() ? { reason: reason.trim() } : {} }, {
      onSuccess: () => { setSkipOpen(false); refresh("match", "matches", "summary", "activity", "insights"); toast({ title: `${m.job.company} skipped`, description: "Nothing was sent." }); },
      onError: (e) => toast({ title: "Could not skip", description: errMsg(e) }),
    });
  const openQs = m.openQuestions.filter((x) => x.status === "open");
  const noInfo = m.formAnswers.filter((a) => a.source === "no_info").length;

  return (
    <div>
      <Link href="/app/approvals" className="no-print mb-5 hidden items-center lg:inline-flex gap-1.5 text-[13px] text-dim hover:text-foreground" data-testid="link-back-approvals"><ArrowLeft size={13} /> Matches</Link>
      <HistoryNote matchId={id} />

      <div className="hr-shell no-print hr-rise">
        <Card className="relative overflow-hidden p-5 md:p-8">
          <div className="flex items-start gap-4 sm:gap-5">
            <div className="max-sm:[zoom:0.68]"><ScoreRing score={m.score} size={104} /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {m.bucket !== "skip" && <BucketBadge bucket={m.bucket} />}
                <MustHaves met={m.mustHavesMet} total={m.mustHavesTotal} />
              </div>
              <h1 className="mt-2 text-[22px] leading-tight md:text-[28px]" data-testid="text-job-title">{m.job.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-dim">
                <span className="font-medium text-foreground">{m.job.company}</span>
                <span className="flex items-center gap-1"><MapPin size={12} />{m.job.location}</span>
                {m.job.workMode && <span>{workModeLabel[m.job.workMode]}</span>}
                {m.job.department && <span>{m.job.department}</span>}
                {m.job.postedAt && <span>posted {ago(m.job.postedAt)}</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Chip>{sourceLabel[m.job.source]}</Chip>
                {m.cvLabel && <Chip>CV · {m.cvLabel}</Chip>}
                <Chip>{m.scoredBy === "ai" ? "AI scored" : m.scoredBy === "none" ? "Not scored" : "Keyword scored"}</Chip>
                <Chip testId="chip-match-status" bg={m.status === "approved" ? "var(--ok-soft)" : m.status === "needs_answer" ? "var(--brand-soft)" : undefined}>
                  {m.status === "needs_answer" ? "Needs your answer" : m.status[0].toUpperCase() + m.status.slice(1)}
                </Chip>
              </div>
            </div>
            <div className="hidden sm:block"><CompanyBadge name={m.job.company} size={44} /></div>
          </div>
          <p className="mt-6 max-w-3xl text-[15px] leading-relaxed">{m.verdict}</p>
          {m.scoredBy === "none" ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-line bg-brand-soft p-4" data-testid="card-unscored">
              <p className="text-[13.5px] text-soft">You tracked this job without scoring it. Score it to see how your CV lines up.</p>
              <Button size="sm" onClick={doScore} disabled={score.isPending} data-testid="button-score-match">{score.isPending ? <LoaderCircle className="animate-spin" /> : <Sparkles />} {score.isPending ? "Scoring…" : "Score against my CV"}</Button>
            </div>
          ) : <LowFitNote score={m.score} pending={tailor.isPending || approve.isPending} onApply={doTailorApply} />}
          <div className="mt-4"><PrepFlags m={m} /></div>
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
            {m.job.url && <Button asChild variant="outline"><a href={m.job.url} target="_blank" rel="noreferrer" data-testid="link-original-posting">Original posting <ExternalLink /></a></Button>}
            <EmailDraftButton matchId={m.id} company={m.job.company} />
            <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto max-sm:[&>a]:flex-1 max-sm:[&>button]:flex-1">
              <AnimatePresence>{approvedFlash && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><CheckBurst size={36} /></motion.span>}</AnimatePresence>
              {m.status !== "skipped" && m.status !== "approved" && (
                <Button variant="outline" onClick={() => setSkipOpen((o) => !o)} data-testid="button-skip"><X size={14} /> Skip</Button>
              )}
              {m.status !== "approved" ? (
                <Button onClick={doApprove} disabled={approve.isPending} data-testid="button-approve"><Check size={14} /> {approve.isPending ? "Approving" : "Approve"}</Button>
              ) : (
                <Button asChild variant="success"><Link href="/app/applications" data-testid="link-tracker"><Check size={14} /> In your tracker</Link></Button>
              )}
            </div>
          </div>
          <AnimatePresence>
            {skipOpen && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional: why skip? (e.g. too junior, wrong emirate)" data-testid="input-skip-reason" />
                  <Button variant="dark" onClick={doSkip} disabled={skip.isPending} data-testid="button-confirm-skip">{skip.isPending ? "Skipping" : "Skip role"}</Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </div>

      {openQs.length > 0 && (
        <div className="no-print mt-6">
          <div className="eyebrow mb-3 px-1">Hirely needs {openQs.length === 1 ? "one fact" : `${openQs.length} facts`} from you</div>
          <div className="grid gap-3 md:grid-cols-2">{openQs.map((x) => <QuestionCard key={x.id} q={x} showJob={false} />)}</div>
        </div>
      )}

      <div className="no-print hr-scroll-x sticky top-[calc(env(safe-area-inset-top)+60px)] z-20 -mx-4 mt-6 overflow-x-auto px-4 pb-1 lg:top-[68px] lg:mx-0 lg:px-0" data-no-ptr>
        <Segmented
          testId="tabs-match"
          value={tab}
          onChange={setTab}
          options={[
            { value: "evidence", label: "Evidence" },
            { value: "cv", label: <>Tailored CV{m.tailoredCv && <Dot />}</> },
            { value: "kit", label: <>Application kit{m.hasKit && <Dot />}</> },
            { value: "interview", label: <>Interview{m.interviewPrep && <Dot />}</> },
            { value: "posting", label: "Job description" },
          ]}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }} className="mt-4">
          {tab === "evidence" && (
            <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
              <ScoreBreakdown m={m} />
              <Card className="h-fit p-6">
                <div className="eyebrow mb-3 text-ok">Strengths</div>
                {m.strengths.length ? <ul className="grid gap-2 text-[13.5px]">{m.strengths.map((s) => <li key={s} className="flex gap-2.5"><Check size={14} className="mt-0.5 shrink-0 text-ok" />{s}</li>)}</ul> : <p className="text-[13px] text-dim">None noted.</p>}
                <div className="eyebrow mb-3 mt-6 text-warn">Gaps, stated plainly</div>
                {m.gaps.length ? <ul className="grid gap-2 text-[13.5px]">{m.gaps.map((s) => <li key={s} className="flex gap-2.5"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />{s}</li>)}</ul> : <p className="text-[13px] text-dim">No meaningful gaps found.</p>}
              </Card>
            </div>
          )}

          {tab === "cv" && (
            <Panel
              icon={<Sparkles size={16} />}
              title="Tailored CV and cover letter"
              sub="Reordered and reworded for this role. Built only from your CV and answers bank."
              action={<Button size="sm" onClick={doTailor} disabled={aiBusy} data-testid="button-tailor"><Sparkles size={13} /> {tailor.isPending ? "Writing..." : m.tailoredCv ? "Rewrite" : "Tailor CV"}</Button>}
            >
              {tailor.isPending ? <AiProgress steps={TAILOR_STEPS} elapsed={tailorS} /> : m.tailoredCv || m.coverNote ? (
                <div className="grid gap-6">
                  {m.tailoredCv && <TailoredCvView cv={m.tailoredCv} candidate={m.candidate} />}
                  {m.coverNote && <div className="no-print"><CoverLetter text={m.coverNote} /></div>}
                  {!m.tailoredCv && m.tailoredSummary && (
                    <div className="no-print"><div className="mb-2 flex justify-between"><span className="eyebrow">Summary</span><CopyButton text={m.tailoredSummary} /></div><p className="text-[14px] leading-relaxed">{m.tailoredSummary}</p></div>
                  )}
                </div>
              ) : <Nothing body="Ask for a tailored CV and Hirely writes a version of your CV aimed at this role, plus a short cover letter. Nothing it cannot back up." />}
            </Panel>
          )}

          {tab === "kit" && (
            <Panel
              icon={<FileCheck2 size={16} />}
              title="Application kit"
              sub={noInfo > 0 ? `${noInfo} question${noInfo === 1 ? "" : "s"} need your own answer. They are listed first, with a dashed border.` : "Form answers with their source, cover letter and keyword check."}
              action={<Button size="sm" onClick={doKit} disabled={aiBusy} data-testid="button-build-kit"><FileCheck2 size={13} /> {kit.isPending ? "Building..." : m.hasKit ? "Rebuild kit" : "Build application kit"}</Button>}
            >
              {kit.isPending ? <AiProgress steps={KIT_STEPS} elapsed={kitS} /> : m.hasKit || m.formAnswers.length || m.keywords.length ? (
                <div className="grid gap-7">
                  <FormAnswers answers={m.formAnswers} />
                  <KeywordCheckList keywords={m.keywords} />
                  {m.coverNote && <CoverLetter text={m.coverNote} />}
                </div>
              ) : <Nothing body="The kit prepares answers to the application form from your answers bank, CV and profile. Anything it cannot know is marked No info for you to answer." />}
            </Panel>
          )}

          {tab === "interview" && (
            <Panel
              icon={<MessageSquareText size={16} />}
              title="Interview prep"
              sub="A 30-second intro, talking points, likely questions and what to ask them."
              action={<Button size="sm" onClick={doPrep} disabled={aiBusy} data-testid="button-prepare-interview"><MessageSquareText size={13} /> {prep.isPending ? "Preparing..." : m.interviewPrep ? "Prepare again" : "Prepare for interview"}</Button>}
            >
              {prep.isPending ? <AiProgress steps={PREP_STEPS} elapsed={prepS} /> : m.interviewPrep ? <InterviewPrepView prep={m.interviewPrep} /> : <Nothing body="Got a call booked? Hirely prepares you from your real experience, not a script." />}
            </Panel>
          )}

          {tab === "posting" && (
            <Card className="p-6 md:p-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span className="eyebrow">Job description</span>
                <span className="text-[12px] text-dim">found {gulfDateTime(m.createdAt)}{m.job.url && <> · <a href={m.job.url} target="_blank" rel="noreferrer" className="underline decoration-brand underline-offset-4 hover:text-brand" data-testid="link-posting-inline">open original</a></>}</span>
              </div>
              <div className="max-w-3xl whitespace-pre-line text-[13.5px] leading-relaxed text-soft" data-testid="text-description">{m.description || "No description provided by the employer."}</div>
            </Card>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Dot() {
  return <span className="h-1.5 w-1.5 rounded-full bg-ok" />;
}

function Panel({ icon, title, sub, action, children }: { icon: ReactNode; title: string; sub: string; action: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-5 md:p-7">
      <div className="no-print mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-display text-[16px]"><span className="grid h-7 w-7 place-items-center rounded-md bg-well text-soft">{icon}</span>{title}</div>
          <p className="mt-1.5 text-[12.5px] text-dim">{sub}</p>
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

function Nothing({ body }: { body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-12 text-center">
      <div className="font-display text-[18px]">Nothing prepared yet.</div>
      <p className="mx-auto mt-2 max-w-sm text-[13px] text-dim">{body}</p>
    </div>
  );
}
