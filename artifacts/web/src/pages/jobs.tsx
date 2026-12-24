import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { keepPreviousData } from "@tanstack/react-query";
import { ArrowRight, BookmarkPlus, ChevronLeft, ChevronRight, ExternalLink, LoaderCircle, MapPin, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import {
  useCreateJob,
  useDeleteJob,
  useGetJob,
  useListJobs,
  useScoreJob,
  useTrackJob,
  getGetJobQueryKey,
  getListJobsQueryKey,
  type JobListing,
  type ListJobsSort,
  type ListJobsView,
  type WorkMode,
} from "@workspace/api-client-react";
import { AiProgress, Card, CompanyBadge, Empty, ErrorState, Field, OptionSelect, PageHeader, ScoreRing, Segmented, Skel, SkelCards, useElapsed } from "@/components/hr";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, useRefresh } from "@/lib/api";
import { ago, sourceLabel, statusMeta, workModeLabel } from "@/lib/format";
import { useDebounced } from "@/hooks/use-debounced";
import { useToast } from "@/hooks/use-toast";

const PAGE = 20;
const CITIES = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah"];
const MODES = Object.entries(workModeLabel).map(([k, v]) => ({ value: k as WorkMode, label: v }));

export default function JobsPage() {
  const search = useSearch();
  const [, go] = useLocation();
  const url = new URLSearchParams(search);
  const urlQ = url.get("q") ?? "";
  const [text, setText] = useState(urlQ);
  const [city, setCity] = useState("");
  const [workMode, setWorkMode] = useState<WorkMode | "">("");
  const [company, setCompany] = useState("");
  const [view, setView] = useState<ListJobsView>("all");
  const [sort, setSort] = useState<ListJobsSort>("fit");
  const [page, setPage] = useState(0);
  const q = useDebounced(text.trim());

  useEffect(() => { if (urlQ) setText(urlQ); }, [urlQ]);
  useEffect(() => setPage(0), [q, city, workMode, company, view, sort]);

  const params = { ...(q && { q }), ...(city && { city }), ...(workMode && { workMode }), ...(company && { company }), view, sort, limit: PAGE, offset: page * PAGE };
  const jobs = useListJobs(params, { query: { queryKey: getListJobsQueryKey(params), placeholderData: keepPreviousData } });
  const filtered = !!(text || city || workMode || company);
  const clear = () => { setText(""); setCity(""); setWorkMode(""); setCompany(""); if (urlQ) go("/app/jobs", { replace: true }); };
  const openId = Number(url.get("job")) || null;
  const open = (id: number | null) => go(id ? `/app/jobs?job=${id}` : "/app/jobs", { replace: id === null });
  const total = jobs.data?.total ?? 0;
  const pages = Math.ceil(total / PAGE);

  return (
    <div>
      <PageHeader
        eyebrow="Browse jobs"
        title={<>Every open UAE role, <span className="serif">in one place</span>.</>}
        sub="Live from company career sites, sorted by how well they fit your targets. Found one elsewhere? Add it."
        actions={<Button onClick={() => go("/app/jobs?add=1")} data-testid="button-add-job"><Plus /> Add a job</Button>}
      />
      <Card className="mb-4 grid gap-3 p-3 md:p-4">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dim" />
          <Input type="search" className="pl-10" value={text} onChange={(e) => setText(e.target.value)} placeholder="Job title, company or skill" aria-label="Search jobs" data-testid="input-job-search" />
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <OptionSelect label="City" testId="select-job-city" value={city} onChange={setCity} options={[{ value: "", label: "Any city" }, ...CITIES.map((c) => ({ value: c, label: c }))]} />
          <OptionSelect<WorkMode | ""> label="Work mode" testId="select-job-mode" value={workMode} onChange={setWorkMode} options={[{ value: "", label: "Any work mode" }, ...MODES]} />
          <OptionSelect label="Company" testId="select-job-company" value={company} onChange={setCompany} options={[{ value: "", label: "Any company" }, ...(jobs.data?.companies ?? []).map((c) => ({ value: c, label: c }))]} />
          <OptionSelect<ListJobsSort> label="Sort" testId="select-job-sort" value={sort} onChange={setSort} options={[{ value: "fit", label: "Best fit first" }, { value: "newest", label: "Newest first" }]} />
        </div>
      </Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented<ListJobsView> testId="tabs-jobs" value={view} onChange={setView} options={[{ value: "all", label: "All" }, { value: "untracked", label: "Not reviewed" }, { value: "mine", label: "Added by me" }]} />
        <div className="flex items-center gap-2 text-[12.5px] text-dim">
          <span role="status" data-testid="text-job-count">{jobs.data ? `${total.toLocaleString()} job${total === 1 ? "" : "s"}` : ""}</span>
          {filtered && <Button variant="ghost" size="sm" onClick={clear} data-testid="button-clear-filters"><X /> Clear filters</Button>}
        </div>
      </div>
      {jobs.isLoading ? <SkelCards n={5} h="h-28" /> : jobs.isError ? <ErrorState onRetry={() => jobs.refetch()} /> : !jobs.data?.items.length ? (
        view === "mine" && !filtered
          ? <Empty icon={<BookmarkPlus size={24} />} title="Nothing added yet" body="Saw a job on LinkedIn, Bayt or a friend's message? Paste it here and Hirely scores it against your CV like any other." action={<Button onClick={() => go("/app/jobs?add=1")}><Plus /> Add a job</Button>} />
          : <Empty icon={<Search size={24} />} title="No jobs match" body="Try fewer words or a wider filter." action={filtered ? <Button variant="outline" onClick={clear}>Clear filters</Button> : undefined} />
      ) : (
        <div className="grid gap-2.5" aria-busy={jobs.isFetching}>
          {jobs.data.items.map((x) => <JobRow key={x.job.id} x={x} onOpen={() => open(x.job.id)} />)}
        </div>
      )}
      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pages">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => { setPage(page - 1); window.scrollTo(0, 0); }} data-testid="button-prev-page"><ChevronLeft /> Previous</Button>
          <span className="text-[12.5px] text-dim">Page {page + 1} of {pages}</span>
          <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => { setPage(page + 1); window.scrollTo(0, 0); }} data-testid="button-next-page">Next <ChevronRight /></Button>
        </nav>
      )}
      <JobSheet id={openId} onClose={() => open(null)} />
      <AddJobDialog open={url.has("add")} onClose={() => go("/app/jobs", { replace: true })} onAdded={(id) => go(`/app/jobs?job=${id}`, { replace: true })} />
    </div>
  );
}

function FitBadge({ x }: { x: JobListing }) {
  if (x.applicationStatus) { const s = statusMeta[x.applicationStatus]; return <Badge style={{ background: s.bg, color: s.fg }}>{s.label}</Badge>; }
  if (x.score !== null) return <Badge variant="info">Score {x.score}</Badge>;
  if (x.fit === "strong") return <Badge variant="success">Matches your title</Badge>;
  if (x.fit === "possible") return <Badge variant="warning">Partly matches</Badge>;
  return null;
}

function JobRow({ x, onOpen }: { x: JobListing; onOpen: () => void }) {
  const { job } = x;
  return (
    <button type="button" onClick={onOpen} className="hr-card hr-hover flex w-full cursor-pointer items-center gap-4 p-4 text-left" data-testid={`row-job-${job.id}`}>
      <CompanyBadge name={job.company} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{job.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-dim">
          <span className="font-medium text-[#334155]">{job.company}</span>
          <span className="inline-flex items-center gap-1"><MapPin size={11} /> {job.location}</span>
          {job.workMode && <span>{workModeLabel[job.workMode]}</span>}
          <span>{job.postedAt ? `posted ${ago(job.postedAt)}` : `seen ${ago(x.firstSeenAt)}`}</span>
        </span>
        <span className="mt-2 flex flex-wrap gap-1.5 empty:hidden sm:hidden"><FitBadge x={x} />{x.mine && <Badge variant="outline">Added by you</Badge>}</span>
      </span>
      <span className="hidden shrink-0 items-center gap-1.5 sm:flex">{x.mine && <Badge variant="outline">Added by you</Badge>}<FitBadge x={x} /></span>
      <ChevronRight size={16} className="shrink-0 text-[#94A3B8]" />
    </button>
  );
}

function JobSheet({ id, onClose }: { id: number | null; onClose: () => void }) {
  const q = useGetJob(id ?? 0, { query: { queryKey: getGetJobQueryKey(id ?? 0), enabled: id !== null } });
  const track = useTrackJob();
  const score = useScoreJob();
  const del = useDeleteJob();
  const elapsed = useElapsed(score.isPending);
  const refresh = useRefresh();
  const { toast } = useToast();
  const x = id === null ? undefined : q.data?.listing;
  const busy = track.isPending || score.isPending || del.isPending;
  const synced = () => refresh("jobs", "applications", "matches", "match", "questions", "summary", "activity", "insights");

  return (
    <Sheet open={id !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl" data-testid="sheet-job">
        {q.isError ? (
          <div className="p-6 pt-14"><SheetTitle className="sr-only">Job</SheetTitle><SheetDescription className="sr-only">Not available</SheetDescription><ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /></div>
        ) : !x ? (
          <div className="grid gap-3 p-6 pt-14"><SheetTitle className="sr-only">Job</SheetTitle><SheetDescription className="sr-only">Loading</SheetDescription><Skel className="h-7 w-2/3" /><Skel className="h-4 w-1/2" /><Skel className="mt-4 h-72" /></div>
        ) : (
          <>
            <div className="border-b p-6 pr-14">
              <div className="flex items-start gap-4">
                {x.score !== null ? <ScoreRing score={x.score} size={52} /> : <CompanyBadge name={x.job.company} size={48} />}
                <div className="min-w-0">
                  <SheetTitle className="text-[19px] leading-snug">{x.job.title}</SheetTitle>
                  <SheetDescription className="mt-1 text-[13px]">{x.job.company} · {x.job.location}{x.job.workMode ? ` · ${workModeLabel[x.job.workMode]}` : ""}</SheetDescription>
                  <div className="mt-3 flex flex-wrap gap-1.5"><FitBadge x={x} /><Badge>{sourceLabel[x.job.source]}</Badge>{x.job.department && <Badge>{x.job.department}</Badge>}</div>
                </div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {score.isPending ? <AiProgress steps={["Reading the posting", "Listing the real requirements", "Checking each one against your CV", "Working out the score"]} elapsed={elapsed} /> : (
                <div className="whitespace-pre-line text-[13.5px] leading-relaxed text-[#334155]" data-testid="text-job-description">{q.data?.description || "No description saved. Open the posting to read it."}</div>
              )}
            </div>
            <div className="hr-safe-bottom flex flex-wrap items-center gap-2 border-t bg-card p-4">
              {x.matchId && <Button asChild><Link href={`/app/matches/${x.matchId}`} data-testid="link-job-match">Open match <ArrowRight /></Link></Button>}
              {x.score === null && (
                <Button variant={x.matchId ? "outline" : "default"} disabled={busy} onClick={() => score.mutate({ id: x.job.id }, { onSuccess: (m) => { synced(); toast({ title: `Scored ${m.score}`, description: m.verdict }); }, onError: (e) => toast({ title: "Could not score this job", description: errMsg(e) }) })} data-testid="button-score-job">
                  {score.isPending ? <LoaderCircle className="animate-spin" /> : <Sparkles />} Score against my CV
                </Button>
              )}
              {!x.applicationStatus && (
                <Button variant="outline" disabled={busy} onClick={() => track.mutate({ id: x.job.id }, { onSuccess: () => { synced(); toast({ title: "On your board", description: `${x.job.title} is under Ready.` }); }, onError: (e) => toast({ title: "Could not track this job", description: errMsg(e) }) })} data-testid="button-track-job"><BookmarkPlus /> Track</Button>
              )}
              {x.job.url && <Button asChild variant="ghost"><a href={x.job.url} target="_blank" rel="noreferrer" data-testid="link-job-posting">Posting <ExternalLink /></a></Button>}
              {x.mine && (
                <AlertDialog>
                  <AlertDialogTrigger asChild><Button variant="ghost" size="icon" className="ml-auto hover:text-rose" aria-label="Delete job" disabled={busy} data-testid="button-delete-job"><Trash2 /></Button></AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete this job?</AlertDialogTitle><AlertDialogDescription>Its score, application and notes are deleted too. This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction className="border-destructive bg-destructive hover:bg-[#BE123C]" onClick={() => del.mutate({ id: x.job.id }, { onSuccess: () => { onClose(); synced(); toast({ title: "Job deleted" }); }, onError: (e) => toast({ title: "Could not delete", description: errMsg(e) }) })} data-testid="button-confirm-delete-job">Delete</AlertDialogAction></AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const BLANK = { title: "", company: "", url: "", location: "", workMode: "" as WorkMode | "", description: "" };

function AddJobDialog({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (id: number) => void }) {
  const create = useCreateJob();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [d, setD] = useState(BLANK);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({ data: { ...d, workMode: d.workMode || null } }, {
      onSuccess: (x) => { setD(BLANK); refresh("jobs", "activity"); onAdded(x.job.id); },
      onError: (err) => toast({ title: "Could not add this job", description: errMsg(err) }),
    });
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-xl" data-testid="dialog-add-job">
        <DialogHeader>
          <DialogTitle>Add a job</DialogTitle>
          <DialogDescription>From LinkedIn, Bayt, WhatsApp, anywhere. Only you can see it.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Job title"><Input required minLength={2} maxLength={160} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} data-testid="input-job-title" /></Field>
            <Field label="Company"><Input required maxLength={120} value={d.company} onChange={(e) => setD({ ...d, company: e.target.value })} data-testid="input-job-company" /></Field>
            <Field label="Location (optional)"><Input maxLength={120} value={d.location} onChange={(e) => setD({ ...d, location: e.target.value })} placeholder="Dubai" data-testid="input-job-location" /></Field>
            <Field label="Work mode (optional)"><OptionSelect<WorkMode | ""> value={d.workMode} onChange={(v) => setD({ ...d, workMode: v })} options={[{ value: "", label: "Not stated" }, ...MODES]} /></Field>
          </div>
          <Field label="Link (optional)"><Input type="url" maxLength={2000} value={d.url} onChange={(e) => setD({ ...d, url: e.target.value })} placeholder="https://" data-testid="input-job-url" /></Field>
          <Field label="Job description" hint="Paste the full text. Hirely needs it to score the job and tailor your CV."><Textarea rows={7} maxLength={20000} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} data-testid="input-job-description" /></Field>
          <DialogFooter><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" disabled={create.isPending} data-testid="button-save-job">{create.isPending ? "Adding…" : "Add job"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
