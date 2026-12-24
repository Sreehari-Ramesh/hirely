import { useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import { LoaderCircle, MailPlus } from "lucide-react";
import { useCreateEmail } from "@workspace/api-client-react";
import { AiProgress, Field, useElapsed } from "@/components/hr";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errMsg, useRefresh } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const STEPS = ["Reading the role", "Preparing your tailored CV", "Writing the cover note", "Saving the draft"];

/** Turns a match or hiring post into an email draft with the tailored CV attached. Sends nothing. */
export function EmailDraftButton({ matchId, outreachId, company, defaultTo = "" }: { matchId?: number; outreachId?: number; company: string; defaultTo?: string }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(defaultTo);
  const create = useCreateEmail();
  const elapsed = useElapsed(create.isPending);
  const refresh = useRefresh();
  const [, go] = useLocation();
  const { toast } = useToast();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({ data: { matchId, outreachId, toEmail: to.trim() } }, {
      onSuccess: (mail) => { refresh("emails", "match", "matches"); setOpen(false); go(`/app/drafts?edit=${mail.id}`); },
      onError: (err) => toast({ title: "Could not create the draft", description: errMsg(err) }),
    });
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (create.isPending) return; setOpen(o); if (o) setTo(defaultTo); }}>
      <DialogTrigger asChild><Button variant="outline" data-testid="button-email-draft"><MailPlus /> Draft email</Button></DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Email {company}</DialogTitle>
          <DialogDescription>Creates a draft with your cover letter and tailored CV attached. You review it before anything is sent.</DialogDescription>
        </DialogHeader>
        {create.isPending && elapsed >= 2 ? <AiProgress steps={STEPS} elapsed={elapsed} /> : (
          <form onSubmit={submit} className="grid gap-5">
            <Field label="Recruiter's email"><Input type="email" required autoFocus value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@company.com" data-testid="input-draft-to" /></Field>
            <DialogFooter><Button type="submit" disabled={create.isPending} data-testid="button-create-draft">{create.isPending && <LoaderCircle className="animate-spin" />} Create draft</Button></DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
