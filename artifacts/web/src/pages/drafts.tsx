import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ExternalLink, Mail, MoreHorizontal, Paperclip, Pencil, Send, Trash2 } from "lucide-react";
import {
  useDeleteEmail,
  useGetEmail,
  useGetEmailStats,
  useListEmails,
  useListMailboxes,
  useMarkEmailSent,
  useSaveEmailProviderDraft,
  useSendEmail,
  useUpdateEmail,
  getGetEmailQueryKey,
  type EmailSummary,
  type MailboxProvider,
} from "@workspace/api-client-react";
import { Card, Empty, ErrorState, Field, PageHeader, Skel, SkelCards } from "@/components/hr";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errMsg, useRefresh } from "@/lib/api";
import { ago } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

const providerName: Record<MailboxProvider, string> = { gmail: "Gmail", outlook: "Outlook" };
const pdfUrl = (id: number) => `/api/emails/${id}/cv.pdf`;

function stage(email: EmailSummary): { label: string; detail: string; variant: "secondary" | "info" | "success" | "destructive" } {
  if (email.stage === "provider_draft") {
    const box = email.mailboxProvider ? providerName[email.mailboxProvider] : "your mailbox";
    return { label: `In ${box} Drafts`, detail: "Not sent. Open your mailbox to review and send it.", variant: "info" };
  }
  if (email.stage === "submitted") return { label: "Sent by you", detail: "You confirmed this was sent. Hirely did not send it.", variant: "success" };
  if (email.stage === "sent_by_hirely") return { label: "Sent", detail: "Sent from the Hirely address. Replies go to you.", variant: "success" };
  if (email.stage === "failed") return { label: "Failed", detail: "The last attempt failed. Nothing was sent.", variant: "destructive" };
  return { label: "Draft", detail: "Only in Hirely for now. Nothing has been sent.", variant: "secondary" };
}

export default function DraftsPage() {
  const emails = useListEmails();
  const stats = useGetEmailStats();
  const mailboxes = useListMailboxes();
  const search = useSearch();
  const [, go] = useLocation();
  const editing = Number(new URLSearchParams(search).get("edit")) || null;
  const setEditing = (id: number | null) => go(id ? `/app/drafts?edit=${id}` : "/app/drafts", { replace: true });
  const connected = (mailboxes.data ?? []).filter((row) => row.canCreateDrafts).map((row) => row.provider);
  const s = stats.data;

  return (
    <div>
      <PageHeader eyebrow="Email drafts" title={<>Written for you, <span className="serif">sent by you</span>.</>} sub="Each draft carries your cover letter and tailored CV. Edit it, then send it from your own mailbox." />
      {s && !!emails.data?.length && (
        <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="email-stats">
          {([["Drafts", s.drafts], ["Sent", s.sent], ["Sent this week", s.sentThisWeek], ["Companies", s.companies]] as const).map(([label, n]) => (
            <Card key={label} className="px-4 py-3"><dt className="text-[12px] text-dim">{label}</dt><dd className="mt-0.5 text-[22px] font-semibold tracking-tight">{n}</dd></Card>
          ))}
        </dl>
      )}
      {emails.isLoading ? <SkelCards n={3} /> : emails.isError ? <ErrorState onRetry={() => emails.refetch()} /> : !emails.data?.length ? (
        <Empty icon={<Mail size={24} />} title="No email drafts yet" body="Open a match and choose Draft email. Hirely writes the message and attaches a CV tailored to that job." action={<Button asChild><Link href="/app/approvals">Open matches</Link></Button>} />
      ) : (
        <div className="grid gap-3">
          {emails.data.map((email) => <DraftRow key={email.id} email={email} connected={connected} autoAvailable={!!s?.autoAvailable} onEdit={() => setEditing(email.id)} />)}
        </div>
      )}
      {!!emails.data?.length && mailboxes.data && !connected.length && (
        <p className="mt-4 text-[12.5px] text-dim">Connect Gmail or Outlook on <Link href="/app/connections" className="font-medium text-primary underline-offset-4 hover:underline">Connections</Link> to save drafts there with the CV already attached.</p>
      )}
      <EditDialog id={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function DraftRow({ email, connected, autoAvailable, onEdit }: { email: EmailSummary; connected: MailboxProvider[]; autoAvailable: boolean; onEdit: () => void }) {
  const save = useSaveEmailProviderDraft();
  const mark = useMarkEmailSent();
  const send = useSendEmail();
  const del = useDeleteEmail();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState<"send" | "delete" | null>(null);
  const st = stage(email);
  const locked = email.stage === "submitted" || email.stage === "sent_by_hirely";
  const busy = save.isPending || mark.isPending || send.isPending || del.isPending;
  const done = (title: string, description?: string) => () => { setConfirm(null); refresh("emails", "applications", "summary", "activity"); toast({ title, description }); };
  const fail = (title: string) => (e: unknown) => { setConfirm(null); refresh("emails"); toast({ title, description: errMsg(e) }); };

  return (
    <Card className="p-5" data-testid={`card-email-${email.id}`}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={st.variant}>{st.label}</Badge>
            <span className="text-[12px] text-dim">{email.company ?? "Recruiter"} · {email.sentAt ? `sent ${ago(email.sentAt)}` : `created ${ago(email.createdAt)}`}</span>
          </div>
          <h2 className="mt-2.5 text-[15.5px] font-medium leading-snug">{email.subject}</h2>
          <p className="mt-1 line-clamp-2 text-[13px] text-dim">{email.preview}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-dim">
            <span>To {email.toEmail}</span>
            <a href={pdfUrl(email.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline" data-testid={`link-email-cv-${email.id}`}><Paperclip size={12} /> {email.attachmentName}</a>
          </p>
          <p className="mt-2 text-[12.5px] text-dim">{st.detail}</p>
        </div>
        {!locked && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="More actions" data-testid={`button-email-menu-${email.id}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => mark.mutate({ id: email.id }, { onSuccess: done("Marked as sent", "Hirely did not send this email."), onError: fail("Could not update") })} data-testid={`button-mark-sent-${email.id}`}><Send /> I sent this myself</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-[#BE123C] focus:text-[#BE123C]" onSelect={() => setConfirm("delete")} data-testid={`button-delete-email-${email.id}`}><Trash2 /> Delete draft</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {!locked && (
        <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
          <Button size="sm" variant="outline" onClick={onEdit} data-testid={`button-edit-email-${email.id}`}><Pencil /> Review and edit</Button>
          {connected.map((provider) => (
            <Button key={provider} size="sm" disabled={busy} data-testid={`button-save-${provider}-${email.id}`}
              onClick={() => save.mutate({ id: email.id, data: { provider } }, { onSuccess: done(`Saved in ${providerName[provider]} Drafts`, "It was not sent."), onError: fail(`${providerName[provider]} did not save it`) })}>
              Save to {providerName[provider]}
            </Button>
          ))}
          {email.providerDraftUrl && <Button asChild size="sm" variant="outline"><a href={email.providerDraftUrl} target="_blank" rel="noreferrer">Open in mailbox <ExternalLink /></a></Button>}
          {autoAvailable && email.stage !== "provider_draft" && <Button size="sm" variant="success" disabled={busy} onClick={() => setConfirm("send")} data-testid={`button-send-email-${email.id}`}><Send /> Send from Hirely</Button>}
        </div>
      )}
      <AlertDialog open={confirm !== null} onOpenChange={(o) => { if (!o && !busy) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "send" ? `Send to ${email.toEmail}?` : "Delete this draft?"}</AlertDialogTitle>
            <AlertDialogDescription>{confirm === "send" ? `This sends “${email.subject}” with ${email.attachmentName} right away. It cannot be unsent.` : "The message is removed from Hirely. A copy already saved in Gmail or Outlook stays there."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {confirm === "send"
              ? <Button variant="success" disabled={busy} onClick={() => send.mutate({ id: email.id }, { onSuccess: done("Sent", `To ${email.toEmail}. Replies go to you.`), onError: fail("It was not sent") })} data-testid="button-confirm-send">{send.isPending ? "Sending…" : "Send now"}</Button>
              : <Button variant="destructive" disabled={busy} onClick={() => del.mutate({ id: email.id }, { onSuccess: done("Draft deleted"), onError: fail("Could not delete") })} data-testid="button-confirm-delete-email">Delete draft</Button>}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function EditDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const q = useGetEmail(id ?? 0, { query: { queryKey: getGetEmailQueryKey(id ?? 0), enabled: id !== null } });
  const update = useUpdateEmail();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [form, setForm] = useState({ toEmail: "", subject: "", body: "" });
  const email = id === null ? undefined : q.data;
  useEffect(() => { if (email) setForm({ toEmail: email.toEmail, subject: email.subject, body: email.body }); }, [email]);
  const locked = email?.stage === "submitted" || email?.stage === "sent_by_hirely";
  const dirty = !!email && (form.toEmail !== email.toEmail || form.subject !== email.subject || form.body !== email.body);

  return (
    <Dialog open={id !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl" data-testid="dialog-edit-email">
        <DialogHeader>
          <DialogTitle>{locked ? "Sent email" : "Review and edit"}</DialogTitle>
          <DialogDescription>{email ? `${email.role}${email.company ? ` at ${email.company}` : ""}` : "Loading the draft"}</DialogDescription>
        </DialogHeader>
        {q.isError ? <ErrorState message={errMsg(q.error)} onRetry={() => q.refetch()} /> : !email ? <div className="grid gap-3"><Skel className="h-11" /><Skel className="h-11" /><Skel className="h-60" /></div> : (
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); update.mutate({ id: email.id, data: form }, { onSuccess: () => { refresh("emails"); toast({ title: "Draft saved" }); onClose(); }, onError: (err) => toast({ title: "Could not save", description: errMsg(err) }) }); }}>
            <Field label="To"><Input type="email" required readOnly={locked} value={form.toEmail} onChange={(e) => setForm({ ...form, toEmail: e.target.value })} data-testid="input-email-to" /></Field>
            <Field label="Subject"><Input required maxLength={160} readOnly={locked} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} data-testid="input-email-subject" /></Field>
            <Field label="Message"><Textarea required rows={12} maxLength={6000} readOnly={locked} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} data-testid="input-email-body" /></Field>
            <DialogFooter className="items-center sm:justify-between">
              <a href={pdfUrl(email.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12.5px] text-primary underline-offset-4 hover:underline"><Paperclip size={13} /> {email.attachmentName}</a>
              {!locked && <Button type="submit" disabled={!dirty || update.isPending} data-testid="button-save-email">{update.isPending ? "Saving…" : "Save changes"}</Button>}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
