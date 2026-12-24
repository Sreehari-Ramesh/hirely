import { useMemo, useState, type DragEvent } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { BellRing, BriefcaseBusiness, CalendarClock, Columns3, Download, ExternalLink, List, Mail, NotebookPen, Plus } from "lucide-react";
import { useGetProfile, useListApplications, useUpdateApplication, getListApplicationsQueryKey, type Application, type ApplicationStatus } from "@workspace/api-client-react";
import { Card, CompanyBadge, CopyButton, Empty, ErrorState, Field, OptionSelect, PageHeader, ScoreRing, Segmented, SkelCards } from "@/components/hr";
import { HistoryBoard } from "@/components/history-board";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { ago, applicationStatuses, gulfDay, statusMeta } from "@/lib/format";
import { applicationsCsv, downloadCsv, followUpMessage, isFollowUpDue } from "@/lib/applications";
import { errMsg, useRefresh } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Layout = "board" | "list";
type Change = { status?: ApplicationStatus; notes?: string | null; followUpAt?: string | null };
type Save = (a: Application, data: Change, msg?: string) => void;

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const statusOptions = applicationStatuses.map((s) => ({ value: s, label: statusMeta[s].label }));

export default function Applications() {
  const q = useListApplications();
  const profile = useGetProfile();
  const update = useUpdateApplication();
  const qc = useQueryClient();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [layout, setLayout] = useState<Layout>(() => (window.matchMedia("(min-width: 1024px)").matches ? "board" : "list"));
  const [notesFor, setNotesFor] = useState<Application | null>(null);
  const [followFor, setFollowFor] = useState<Application | null>(null);
  const apps = useMemo(() => q.data ?? [], [q.data]);
  const due = useMemo(() => apps.filter((a) => isFollowUpDue(a)), [apps]);

  // Cards move the moment you drop them, and go back if the server refuses.
  const save: Save = (a, data, msg) => {
    const key = getListApplicationsQueryKey();
    qc.setQueryData<Application[]>(key, (old) => old?.map((x) => (x.id === a.id ? { ...x, ...data } : x)));
    update.mutate({ id: a.id, data }, {
      onSuccess: (saved) => {
        qc.setQueryData<Application[]>(key, (old) => old?.map((x) => (x.id === a.id ? saved : x)));
        refresh("summary", "activity", "insights", "jobs");
        toast({ title: msg ?? "Saved", description: data.status === "submitted" && saved.followUpAt ? `We'll remind you to follow up on ${gulfDay(saved.followUpAt)}.` : undefined });
      },
      onError: (e) => { refresh("applications"); toast({ title: "Could not update", description: errMsg(e) }); },
    });
  };
  const item = { save, onNotes: setNotesFor, onFollowUp: setFollowFor };

  return (
    <div>
      <PageHeader
        eyebrow="Applications"
        title={<>From ready to <span className="serif">offer</span>.</>}
        sub="Apply on the company's site, then move the card along. Notes are private to you."
        actions={
          <>
            <Button variant="outline" disabled={!apps.length} onClick={() => downloadCsv(`hirely-applications-${new Date().toISOString().slice(0, 10)}.csv`, applicationsCsv(apps))} data-testid="button-export-csv"><Download /> Export</Button>
            <Button asChild><Link href="/app/jobs?add=1" data-testid="link-add-application"><Plus /> Add a job</Link></Button>
          </>
        }
      />
      {due.length > 0 && (
        <section className="mb-6 rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB] p-4 md:p-5" aria-labelledby="follow-ups" data-testid="section-follow-ups">
          <h2 id="follow-ups" className="flex items-center gap-2 text-[14.5px] font-semibold"><BellRing size={16} className="text-[#92400E]" /> Time to follow up</h2>
          <ul className="mt-3 grid gap-2">
            {due.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#FDE68A] bg-white px-3.5 py-2.5">
                <span className="min-w-0 flex-1 basis-52 truncate text-[13.5px]"><span className="font-medium">{a.job.title}</span> <span className="text-dim">· {a.job.company}{a.submittedAt ? ` · sent ${ago(a.submittedAt)}` : ""}</span></span>
                <Button size="sm" onClick={() => setFollowFor(a)} data-testid={`button-follow-up-${a.id}`}><Mail /> Write follow-up</Button>
                <Button size="sm" variant="ghost" onClick={() => save(a, { followUpAt: inDays(3) }, "Reminder moved 3 days")} data-testid={`button-snooze-${a.id}`}>Later</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mb-4 flex items-center justify-between gap-3">
        <Segmented<Layout> testId="tabs-applications" value={layout} onChange={setLayout} options={[{ value: "board", label: <><Columns3 size={14} /> Board</> }, { value: "list", label: <><List size={14} /> List</> }]} />
        {!!apps.length && <span className="text-[12.5px] text-dim">{apps.length} tracked</span>}
      </div>
      {q.isLoading ? <SkelCards n={3} h="h-32" /> : q.isError ? <ErrorState onRetry={() => q.refetch()} /> : !apps.length ? (
        <Empty icon={<BriefcaseBusiness size={24} />} title="Your board is empty" body="Approve a match, or track any job from Browse jobs, and it appears here." action={<Button asChild><Link href="/app/jobs">Browse jobs</Link></Button>} />
      ) : layout === "board" ? <Board apps={apps} {...item} /> : (
        <div className="grid gap-3">{apps.map((a) => <AppRow key={a.id} a={a} {...item} />)}</div>
      )}
      <div className="mt-10"><HistoryBoard /></div>
      <NotesDialog a={notesFor} onClose={() => setNotesFor(null)} save={save} />
      <FollowUpDialog a={followFor} name={profile.data?.fullName} onClose={() => setFollowFor(null)} save={save} />
    </div>
  );
}

type ItemProps = { save: Save; onNotes: (a: Application) => void; onFollowUp: (a: Application) => void };

const columns: { key: string; label: string; statuses: ApplicationStatus[] }[] = [
  ...(["ready", "submitted", "interview", "offer"] as const).map((s) => ({ key: s, label: statusMeta[s].label, statuses: [s] })),
  { key: "closed", label: "Closed", statuses: ["rejected", "withdrawn"] },
];

/** Drag to change status. Every card also has a status menu, so dragging is never required. */
function Board({ apps, ...item }: { apps: Application[] } & ItemProps) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<ApplicationStatus | null>(null);
  const zone = (status: ApplicationStatus) => ({
    onDragOver: (e: DragEvent) => { if (dragging === null) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; setOver(status); },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null); },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const a = apps.find((x) => x.id === dragging);
      setDragging(null);
      setOver(null);
      if (a && a.status !== status) item.save(a, { status }, `Moved to ${statusMeta[status].label}`);
    },
  });

  return (
    <div className="hr-scroll-x -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8 lg:mx-0 lg:px-0 xl:grid xl:grid-cols-5" data-testid="board" data-no-ptr>
      {columns.map((c) => {
        const cards = apps.filter((a) => c.statuses.includes(a.status));
        const single = c.statuses.length === 1 ? c.statuses[0] : null;
        return (
          <section key={c.key} aria-label={`${c.label}, ${cards.length}`} {...(single ? zone(single) : {})} data-testid={`column-${c.key}`}
            className={cn("flex min-h-64 min-w-0 w-[250px] shrink-0 snap-start flex-col rounded-[14px] border border-transparent bg-well/70 p-2 transition-colors xl:w-auto", single && over === single && "border-primary/40 bg-accent")}>
            <h2 className="flex items-center gap-2 px-1.5 pb-2 pt-1 text-[13px] font-semibold tracking-normal">
              <span className="size-2 rounded-full" style={{ background: statusMeta[c.statuses[0]].dot }} /> {c.label}
              <span className="ml-auto text-[12px] font-medium text-dim">{cards.length}</span>
            </h2>
            {!single && dragging !== null && (
              <div className="mb-2 grid gap-2">
                {c.statuses.map((s) => <div key={s} {...zone(s)} className={cn("rounded-xl border border-dashed border-input bg-card py-4 text-center text-[12.5px] text-dim", over === s && "border-primary bg-accent text-accent-foreground")} data-testid={`drop-${s}`}>{statusMeta[s].label}</div>)}
              </div>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-2">
              {cards.map((a) => (
                <BoardCard key={a.id} a={a} dim={dragging === a.id} {...item}
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(a.id)); setDragging(a.id); }}
                  onDragEnd={() => { setDragging(null); setOver(null); }} />
              ))}
              {!cards.length && <p className="px-2 py-6 text-center text-[12px] text-dim">{single ? statusMeta[single].hint : "Rejected or withdrawn"}</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function BoardCard({ a, dim, save, onNotes, onFollowUp, ...drag }: { a: Application; dim: boolean; onDragStart: (e: DragEvent) => void; onDragEnd: () => void } & ItemProps) {
  return (
    <Card draggable {...drag} className={cn("cursor-grab p-3 transition-[opacity,box-shadow] hover:shadow-md active:cursor-grabbing", dim && "opacity-40")} data-testid={`card-application-${a.id}`}>
      <Link href={`/app/matches/${a.matchId}`} draggable={false} className="line-clamp-2 text-[13.5px] font-medium leading-snug hover:text-primary">{a.job.title}</Link>
      <p className="mt-0.5 flex items-center gap-1 text-[12px] text-dim">
        <span className="truncate">{a.job.company}</span>
        {a.job.url && <a href={a.job.url} target="_blank" rel="noreferrer" draggable={false} className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-secondary hover:text-text" aria-label="Open the job posting" title="Open the job posting" data-testid={`link-apply-${a.id}`}><ExternalLink size={12} /></a>}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
        {a.score > 0 && <Badge>{a.score}</Badge>}
        {a.status === "rejected" || a.status === "withdrawn" ? <Badge style={{ background: statusMeta[a.status].bg, color: statusMeta[a.status].fg }}>{statusMeta[a.status].label}</Badge> : null}
        <FollowUpBadge a={a} />
      </div>
      {a.notes && <p className="mt-2 line-clamp-2 text-[12px] text-[#475569]">{a.notes}</p>}
      <div className="-mx-1 mt-3 flex items-center border-t pt-2 [&>button]:shrink-0">
        <StatusSelect a={a} save={save} className="mr-auto h-7 w-auto gap-0.5 rounded-md border-transparent bg-transparent px-1 text-[12px] shadow-none hover:bg-secondary" />
        <ItemActions a={a} compact save={save} onNotes={onNotes} onFollowUp={onFollowUp} />
      </div>
    </Card>
  );
}

function AppRow({ a, ...item }: { a: Application } & ItemProps) {
  return (
    <Card className="p-4 md:p-5" data-testid={`card-application-${a.id}`}>
      <div className="flex flex-wrap items-center gap-4">
        <CompanyBadge name={a.job.company} />
        <div className="min-w-0 flex-1 basis-52">
          <Link href={`/app/matches/${a.matchId}`} className="block truncate text-[15px] font-medium hover:text-primary">{a.job.title}</Link>
          <div className="mt-0.5 truncate text-[12.5px] text-dim">{a.job.company} · {a.job.location}{a.cvLabel ? ` · CV ${a.cvLabel}` : ""}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-dim">{a.submittedAt ? `Submitted ${gulfDay(a.submittedAt)}` : `Added ${ago(a.createdAt)}`} <FollowUpBadge a={a} /></div>
        </div>
        {a.score > 0 && <ScoreRing score={a.score} size={42} stroke={3} />}
        <div className="flex items-center gap-1.5 max-sm:w-full">
          <StatusSelect a={a} save={item.save} className="h-9 w-[132px] text-[13px] max-sm:flex-1" />
          <ItemActions a={a} {...item} />
        </div>
      </div>
      {a.notes && <p className="mt-3 border-t pt-3 text-[13px] text-[#334155]">{a.notes}</p>}
    </Card>
  );
}

function StatusSelect({ a, save, className }: { a: Application; save: Save; className?: string }) {
  return <OptionSelect<ApplicationStatus> label={`Status of ${a.job.title}`} testId={`select-status-${a.id}`} value={a.status} onChange={(status) => save(a, { status }, `Moved to ${statusMeta[status].label}`)} options={statusOptions} className={className} />;
}

function FollowUpBadge({ a }: { a: Application }) {
  if (!a.followUpAt) return null;
  return isFollowUpDue(a) ? <Badge variant="warning"><BellRing /> Follow up</Badge> : <Badge variant="outline"><CalendarClock /> {gulfDay(a.followUpAt)}</Badge>;
}

function ItemActions({ a, compact, save, onNotes, onFollowUp }: { a: Application; compact?: boolean } & ItemProps) {
  const [open, setOpen] = useState(false);
  const set = (iso: string | null) => { setOpen(false); save(a, { followUpAt: iso }, iso ? `Reminder set for ${gulfDay(iso)}` : "Reminder removed"); };
  return (
    <>
      <Button variant="ghost" size="icon-sm" className={cn(compact && "size-7", a.notes && "text-primary")} onClick={() => onNotes(a)} aria-label="Notes" title="Notes" data-testid={`button-notes-${a.id}`}><NotebookPen /></Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><Button variant="ghost" size="icon-sm" className={cn(compact && "size-7", a.followUpAt && "text-primary")} aria-label="Follow-up reminder" title="Follow-up reminder" data-testid={`button-reminder-${a.id}`}><CalendarClock /></Button></PopoverTrigger>
        <PopoverContent align="end" className="w-auto rounded-xl p-3">
          <p className="px-1 text-[13px] font-medium">Remind me to follow up</p>
          <div className="mt-2 flex gap-1.5">
            {([["3 days", 3], ["1 week", 7], ["2 weeks", 14]] as const).map(([label, n]) => <Button key={n} size="sm" variant="secondary" onClick={() => set(inDays(n))}>{label}</Button>)}
          </div>
          <Calendar mode="single" className="bg-transparent p-1 pt-3" selected={a.followUpAt ? new Date(a.followUpAt) : undefined} disabled={{ before: new Date() }} onSelect={(d) => { if (d) { d.setHours(9, 0, 0, 0); set(d.toISOString()); } }} />
          <div className="flex justify-between gap-2 border-t pt-2 empty:hidden">
            {a.status === "submitted" && <Button size="sm" variant="ghost" onClick={() => { setOpen(false); onFollowUp(a); }}><Mail /> Write message</Button>}
            {a.followUpAt && <Button size="sm" variant="ghost" onClick={() => set(null)} data-testid={`button-clear-reminder-${a.id}`}>Remove</Button>}
          </div>
        </PopoverContent>
      </Popover>
      {!compact && a.job.url && <Button asChild variant="ghost" size="icon-sm"><a href={a.job.url} target="_blank" rel="noreferrer" aria-label="Open the job posting" title="Open the job posting" data-testid={`link-apply-${a.id}`}><ExternalLink /></a></Button>}
    </>
  );
}

function NotesDialog({ a, onClose, save }: { a: Application | null; onClose: () => void; save: Save }) {
  return (
    <Dialog open={!!a} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Notes</DialogTitle><DialogDescription>{a ? `${a.job.title} at ${a.job.company}` : ""}</DialogDescription></DialogHeader>
        {a && (
          <form key={a.id} className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("notes") ?? "").trim(); save(a, { notes: v || null }, "Notes saved"); onClose(); }}>
            <Textarea name="notes" rows={6} defaultValue={a.notes ?? ""} aria-label="Notes" placeholder="Recruiter name, interview time, salary discussed" autoFocus data-testid={`input-notes-${a.id}`} />
            <DialogFooter><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" data-testid={`button-save-notes-${a.id}`}>Save notes</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function FollowUpDialog({ a, name, onClose, save }: { a: Application | null; name?: string | null; onClose: () => void; save: Save }) {
  return (
    <Dialog open={!!a} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent data-testid="dialog-follow-up">
        <DialogHeader><DialogTitle>Follow up</DialogTitle><DialogDescription>Edit it, then send it from your own email or paste it on LinkedIn.</DialogDescription></DialogHeader>
        {a && <FollowUpForm key={a.id} a={a} name={name} onClose={onClose} save={save} />}
      </DialogContent>
    </Dialog>
  );
}

function FollowUpForm({ a, name, onClose, save }: { a: Application; name?: string | null; onClose: () => void; save: Save }) {
  const [msg, setMsg] = useState(() => followUpMessage(a, name));
  return (
    <div className="grid gap-4">
      <Field label="Message"><Textarea rows={10} value={msg.body} onChange={(e) => setMsg({ ...msg, body: e.target.value })} data-testid="input-follow-up" /></Field>
      <DialogFooter className="flex-wrap items-center gap-2 sm:justify-between sm:space-x-0">
        <div className="flex gap-1.5">
          <Button asChild variant="outline" size="sm"><a href={`mailto:?subject=${encodeURIComponent(msg.subject)}&body=${encodeURIComponent(msg.body)}`}><Mail /> Open in email</a></Button>
          <CopyButton text={msg.body} />
        </div>
        <Button size="sm" onClick={() => { save(a, { followUpAt: inDays(7) }, "Followed up. Next reminder in a week"); onClose(); }} data-testid="button-followed-up">I sent it</Button>
      </DialogFooter>
    </div>
  );
}
