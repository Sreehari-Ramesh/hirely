import { EmailDraftButton } from "@/components/email-draft-button";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Check, ExternalLink, Mail, MessageCircle, Paperclip, Save, Send, Trash2, X } from "lucide-react";
import { useDeleteOutreach, useUpdateOutreach, getListOutreachQueryKey, type Outreach, type OutreachUpdateStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Chip, CopyButton, Field, ScoreRing } from "@/components/hr";
import { InterviewPrepView } from "@/components/match/kit";
import { useRefresh, errMsg } from "@/lib/api";
import { ago } from "@/lib/format";
import { isLowFitOutreach, LOW_FIT_NOTE } from "@/lib/fit";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function OutreachScore({ o, size = 64 }: { o: Outreach; size?: number }) {
  if (o.scoreScale === 100) return <ScoreRing score={o.score} size={size} stroke={5} />;
  const tone = o.score >= 7 ? "var(--ok)" : o.score >= 5 ? "var(--warn)" : "var(--dim)";
  return (
    <div className="grid shrink-0 place-items-center rounded-full border-[5px]" style={{ width: size, height: size, borderColor: `color-mix(in oklab, ${tone} 30%, transparent)`, color: tone }}>
      <span className="mono text-[18px] leading-none">{o.score}<span className="text-[12px] text-dim">/10</span></span>
    </div>
  );
}

const statusChip: Record<string, { bg: string; fg: string; label: string }> = {
  draft: { bg: "var(--brand-soft)", fg: "var(--brand-ink)", label: "Draft" },
  sent: { bg: "var(--ok-soft)", fg: "var(--ok)", label: "Sent" },
  skipped: { bg: "var(--track)", fg: "var(--dim)", label: "Skipped" },
};

export function OutreachStatusChip({ status }: { status: string }) {
  const s = statusChip[status] ?? statusChip.draft;
  return <Chip bg={s.bg} tone={s.fg}>{s.label}</Chip>;
}

export function OutreachDetail({ o, onDeleted }: { o: Outreach; onDeleted?: () => void }) {
  const update = useUpdateOutreach();
  const del = useDeleteOutreach();
  const qc = useQueryClient();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [subject, setSubject] = useState(o.subject ?? "");
  const [message, setMessage] = useState(o.message ?? "");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setSubject(o.subject ?? ""); setMessage(o.message ?? ""); }, [o.id, o.subject, o.message]);
  const dirty = subject !== (o.subject ?? "") || message !== (o.message ?? "");
  const hasDraft = o.channel !== "none";
  const isFreelance = o.kind === "freelance";
  const lowFit = isLowFitOutreach(o.score, o.scoreScale);

  const patch = (data: { status?: OutreachUpdateStatus; subject?: string | null; message?: string | null }, msg: string) =>
    update.mutate({ id: o.id, data }, {
      onSuccess: (u) => {
        qc.setQueryData<Outreach[]>(getListOutreachQueryKey(), (old) => (old ? old.map((x) => (x.id === u.id ? u : x)) : old));
        toast({ title: msg });
      },
      onError: (e) => toast({ title: "Could not save", description: errMsg(e) }),
    });

  const mailto = o.contactEmail ? `mailto:${o.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}` : null;
  const ChannelIcon = o.channel === "email" ? Mail : o.channel === "dm" ? MessageCircle : Send;

  return (
    <motion.div key={o.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="grid gap-4" data-testid={`detail-outreach-${o.id}`}>
      <Card className="p-5 md:p-6">
        <div className="flex items-start gap-4">
          <OutreachScore o={o} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip>{isFreelance ? "Freelance job" : "Hiring post"}</Chip>
              <OutreachStatusChip status={o.status} />
              <span className="text-[12px] text-dim">{ago(o.createdAt)}</span>
            </div>
            <h2 className="mt-2 text-[19px] leading-snug" data-testid="text-outreach-role">{o.role}</h2>
            <div className="mt-1 flex flex-wrap gap-x-3 text-[12.5px] text-dim">
              {o.company && <span className="font-medium text-foreground">{o.company}</span>}
              {o.contactEmail && <span>{o.contactEmail}</span>}
              {o.url && <a href={o.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-brand" data-testid="link-outreach-source">Source <ExternalLink size={11} /></a>}
            </div>
          </div>
        </div>
        <p className="mt-4 text-[14px] leading-relaxed">{o.verdict}</p>
        {lowFit && <p className="mt-3 text-[12.5px] leading-relaxed text-dim" data-testid="note-low-fit">{LOW_FIT_NOTE}</p>}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {o.strengths.length > 0 && <ul className="grid gap-1.5 text-[12.5px]">{o.strengths.map((s) => <li key={s} className="flex gap-2"><Check size={13} className="mt-0.5 shrink-0 text-ok" />{s}</li>)}</ul>}
          {o.gaps.length > 0 && <ul className="grid gap-1.5 text-[12.5px] text-dim">{o.gaps.map((s) => <li key={s} className="flex gap-2"><span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />{s}</li>)}</ul>}
        </div>
        {o.flags.length > 0 && (
          <div className="mt-4 rounded-xl bg-warn-soft p-4" data-testid="list-outreach-flags">
            <div className="eyebrow mb-2 flex items-center gap-1.5 !text-warn"><AlertTriangle size={12} /> {isFreelance ? "Client red flags" : "Watch out for"}</div>
            <ul className="grid gap-1 text-[12.5px] text-warn">{o.flags.map((f) => <li key={f}>· {f}</li>)}</ul>
          </div>
        )}
      </Card>

      {hasDraft ? (
        <Card className="p-5 md:p-6" data-testid="card-outreach-draft">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-[15px]"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand-soft text-brand"><ChannelIcon size={14} /></span>{o.channel === "email" ? "Email draft" : o.channel === "dm" ? "Direct message draft" : "Proposal draft"}</div>
            <span className="text-[12px] text-dim">{message.trim().split(/\s+/).filter(Boolean).length} words</span>
          </div>
          <div className="grid gap-3">
            {(o.channel === "email" || subject) && (
              <Field label="Subject"><Input value={subject} onChange={(e) => setSubject(e.target.value)} data-testid="input-outreach-subject" /></Field>
            )}
            <Field label="Message"><Textarea rows={10} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="input-outreach-message" /></Field>
          </div>
          {o.channel === "email" && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-ok-soft/60 p-3 text-[12.5px] text-ok" data-testid="text-attach-reminder">
              <Paperclip size={14} className="mt-0.5 shrink-0" /> Remember to attach your CV before you send. Email apps cannot attach it from a link.
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {mailto && <Button asChild><a href={mailto} data-testid="link-outreach-mailto"><Mail size={13} /> Open in email app</a></Button>}
            {o.channel === "email" && <EmailDraftButton outreachId={o.id} defaultTo={o.contactEmail ?? ""} company={o.company ?? "this company"} />}
            <CopyButton text={o.channel === "email" && subject ? `Subject: ${subject}\n\n${message}` : message} label="Copy message" testId="button-copy-outreach" />
            <Button variant="outline" size="sm" disabled={!dirty || update.isPending} onClick={() => patch({ subject: subject || null, message: message || null }, "Draft saved")} data-testid="button-save-outreach"><Save size={12} /> Save edits</Button>
          </div>
        </Card>
      ) : (
        <p className="text-[12.5px] leading-relaxed text-dim" data-testid="text-outreach-no-draft">No message was written for this one.</p>
      )}

      {o.prep && (
        <Card className="p-5 md:p-6">
          <div className="mb-4 font-display text-[15px]">{isFreelance ? "Client call prep" : "Conversation prep"}</div>
          <InterviewPrepView prep={o.prep} idPrefix={`outreach-prep-${o.id}`} />
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap gap-2">
          {o.status !== "sent" && <Button variant="success" size="sm" disabled={update.isPending} onClick={() => patch({ status: "sent" }, "Marked as sent")} data-testid="button-outreach-sent"><Send size={12} /> Mark sent</Button>}
          {o.status !== "skipped" && <Button variant="outline" size="sm" disabled={update.isPending} onClick={() => patch({ status: "skipped" }, "Skipped")} data-testid="button-outreach-skip"><X size={12} /> Skip</Button>}
          {o.status !== "draft" && <Button variant="ghost" size="sm" disabled={update.isPending} onClick={() => patch({ status: "draft" }, "Back to draft")} data-testid="button-outreach-draft">Back to draft</Button>}
        </div>
        <Button variant="ghost" size="sm" className="hover:text-bad" onClick={() => setConfirm(true)} data-testid="button-outreach-delete"><Trash2 size={13} /> Delete</Button>
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent className="rounded-xl border-line bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this {isFreelance ? "proposal" : "outreach"}?</AlertDialogTitle>
            <AlertDialogDescription>The score and draft for "{o.role}" will be removed from your history.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/85"
              data-testid="button-confirm-delete-outreach"
              onClick={() => del.mutate({ id: o.id }, { onSuccess: () => { refresh("outreach"); onDeleted?.(); toast({ title: "Deleted" }); }, onError: (e) => toast({ title: "Could not delete", description: errMsg(e) }) })}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
