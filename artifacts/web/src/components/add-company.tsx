import { useState, type FormEvent } from "react";
import { useCheckEmployerLink, useAddEmployer, type Employer, type EmployerPreview } from "@workspace/api-client-react";
import { ExternalLink, LoaderCircle } from "lucide-react";
import { Field } from "@/components/hr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errMsg, useRefresh } from "@/lib/api";
import { sourceLabel } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

const openings = (n: number) => `${n} UAE opening${n === 1 ? "" : "s"}`;

/** Paste a careers link, see which board it is, then add it to every scan. */
export function AddCompanyDialog({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (x: Employer) => void }) {
  const [url, setUrl] = useState("");
  const [found, setFound] = useState<EmployerPreview | null>(null);
  const [name, setName] = useState("");
  const check = useCheckEmployerLink();
  const add = useAddEmployer();
  const refresh = useRefresh();
  const { toast } = useToast();
  const busy = check.isPending || add.isPending;
  const problem = check.isError ? check.error : add.isError ? add.error : null;

  const startOver = () => { setFound(null); check.reset(); add.reset(); };
  const close = () => { if (add.isPending) return; setUrl(""); setName(""); startOver(); onClose(); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!found) {
      check.mutate({ data: { url: url.trim() } }, { onSuccess: (x) => { setFound(x); setName(x.name); } });
      return;
    }
    if (found.alreadyTracked) return;
    add.mutate({ data: { source: found.source, slug: found.slug, name: name.trim() } }, {
      onSuccess: (x) => {
        void refresh("employers", "jobs", "summary", "activity");
        toast({ title: `${x.name} added`, description: x.uaeOpenings ? `${openings(x.uaeOpenings)} are on the Jobs page now.` : "No UAE openings today. Hirely checks again on every scan." });
        setUrl(""); setName(""); startOver();
        onAdded(x);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-w-lg" data-testid="dialog-add-company">
        <DialogHeader>
          <DialogTitle>Add a company</DialogTitle>
          <DialogDescription>Hirely reads its UAE openings on every scan. Added companies are shared with everyone using this Hirely.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Careers page link" hint="Works with Greenhouse, Lever, Ashby and SuccessFactors. A link to one of the company's jobs works too.">
            <Input autoFocus required minLength={3} maxLength={2000} inputMode="url" autoComplete="off" spellCheck={false} value={url} disabled={busy} onChange={(e) => { setUrl(e.target.value); startOver(); }} placeholder="company.com/careers" aria-invalid={!!problem} aria-describedby={problem ? "add-company-error" : undefined} data-testid="input-company-url" />
          </Field>
          {problem && <p id="add-company-error" role="alert" className="text-[13px] leading-relaxed text-bad" data-testid="text-company-error">{errMsg(problem)}</p>}
          {found && (
            <div className="grid gap-4 rounded-lg border border-line bg-well p-4" role="status" data-testid="card-company-found">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-medium">{openings(found.uaeOpenings)}</span>
                <Badge>{sourceLabel[found.source]}</Badge>
                <a href={found.careersUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-[12px] text-brand hover:text-foreground">See its job board <ExternalLink size={11} /></a>
              </div>
              {found.sampleTitles.length > 0 && <ul className="grid gap-1 text-[13px] text-soft">{found.sampleTitles.map((t, i) => <li key={i} className="truncate">{t}</li>)}</ul>}
              {found.alreadyTracked ? (
                <p className="text-[13px] text-soft">Hirely already scans {found.name}. There is nothing to add.</p>
              ) : (
                <>
                  {found.guessed && <p className="text-[13px] text-warn">Matched by web address only. Open the job board and check it is the right company.</p>}
                  {!found.uaeOpenings && <p className="text-[13px] text-soft">Nothing in the UAE right now. You can still add it, and new openings will show up.</p>}
                  <Field label="Company name"><Input required maxLength={80} value={name} disabled={busy} onChange={(e) => setName(e.target.value)} data-testid="input-company-name" /></Field>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={close} disabled={add.isPending}>{found?.alreadyTracked ? "Close" : "Cancel"}</Button>
            {!found?.alreadyTracked && (
              <Button type="submit" disabled={busy} data-testid="button-company-submit">
                {busy && <LoaderCircle className="animate-spin" />}
                {check.isPending ? "Checking…" : add.isPending ? "Adding…" : found ? "Add company" : "Check link"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
