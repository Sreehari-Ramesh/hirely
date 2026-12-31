import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useState } from "react";
import { motion } from "framer-motion";
import { BriefcaseBusiness, ExternalLink, Globe2, Link2, Mail, MessageCircle, Plus, Search, Trash2 } from "lucide-react";
import { useDeleteEmployer, useListConnections, useListEmployers, type Employer } from "@workspace/api-client-react";
import { MailboxPanel } from "@/components/mailbox-panel";
import { Card, Chip, ErrorState, PageHeader, Skel, SkelCards } from "@/components/hr";
import { AddCompanyDialog } from "@/components/add-company";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { errMsg, useRefresh } from "@/lib/api";
import { ago, sourceLabel } from "@/lib/format";

const icons: Record<string, typeof Globe2> = { company_sites: Globe2, workable: Search, gmail: Mail, outlook: Mail, indeed: BriefcaseBusiness, naukrigulf: BriefcaseBusiness, bayt: BriefcaseBusiness, linkedin: Link2, whatsapp: MessageCircle };
const modeLabel: Record<string, string> = { discover: "Discover", auto: "Autopilot", approve: "You approve", assist: "Assist", alerts: "Alerts" };

export default function Connections() {
  const c = useListConnections();
  const e = useListEmployers();
  const [adding, setAdding] = useState(false);
  const employers = [...(e.data ?? [])].sort((a, b) => b.uaeOpenings - a.uaeOpenings);
  return (
    <div>
      <PageHeader title="Connections" sub="Company career sites and Workable are searched today. Gmail and Outlook save drafts only after you connect them and approve an application. Job portals appear here as each one becomes available." />
      <MailboxPanel />
      {c.isLoading ? <SkelCards n={2} /> : c.isError ? <ErrorState onRetry={() => c.refetch()} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {c.data?.map((x, i) => {
            const Icon = icons[x.key] ?? Globe2;
            const active = x.state === "active" || x.state === "connected";
            const pct = x.dailyLimit ? Math.min(1, x.usedToday / x.dailyLimit) : 0;
            return (
              <motion.div key={x.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, type: "spring", stiffness: 320, damping: 30 }} className={`hr-card flex min-h-[190px] flex-col p-6`} data-testid={`card-connection-${x.key}`}>
                <div className="flex items-center justify-between">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${active ? "bg-ok/12 text-ok" : "bg-well text-dim"}`}><Icon size={18} /></span>
                  {active || x.state === "connected" ? <Chip tone="var(--ok)"><span className="h-1.5 w-1.5 rounded-full bg-ok" /> {x.state === "connected" ? "Authorized" : "Active"}</Chip> : x.state === "needs_reauth" ? <Chip tone="var(--warn)">Reconnect</Chip> : x.state === "not_configured" ? <Chip>Not configured</Chip> : x.state === "disconnected" ? <Chip>Not connected</Chip> : x.state === "error" ? <Chip tone="var(--bad)">Error</Chip> : x.state === "available_soon" ? <Chip tone="var(--warn)">Stage {x.stage} · soon</Chip> : null}
                </div>
                <h3 className="mt-5 text-[15px] font-medium">{x.name}</h3>
                <p className="mt-1 text-[12.5px] text-dim">{x.description}</p>
                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between text-[12px] text-dim">
                    <span>{modeLabel[x.mode] ?? x.mode}</span>
                    {x.dailyLimit != null ? <span className="mono"><span className="text-foreground">{x.usedToday}</span>/{x.dailyLimit} today</span> : <span className="mono">{x.usedToday} today</span>}
                  </div>
                  {x.dailyLimit != null && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-well"><motion.div className="h-full rounded-full bg-primary" style={{ transformOrigin: "left" }} initial={{ scaleX: 0 }} animate={{ scaleX: pct }} /></div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <Card className="mt-8 overflow-hidden" data-testid="card-employers">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line p-6">
          <div>
            <h2 className="text-[16px]">Tracked UAE employers</h2>
            <p className="mt-1 text-[12px] text-dim">Read straight from their own career sites, twice a day. Missing one? Add it.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {e.data && <span className="mono text-[12px] text-dim">{e.data.length} employers · {e.data.reduce((s, x) => s + x.uaeOpenings, 0)} UAE openings</span>}
            <Button size="sm" onClick={() => setAdding(true)} data-testid="button-add-company"><Plus /> Add company</Button>
          </div>
        </div>
        {e.isLoading ? (
          <div className="grid gap-2 p-6">{[0, 1, 2, 3].map((i) => <Skel key={i} className="h-10" />)}</div>
        ) : e.isError ? (
          <div className="p-6"><ErrorState onRetry={() => e.refetch()} /></div>
        ) : !employers.length ? (
          <p className="p-10 text-center text-[14px] text-dim">The employer list is warming up.</p>
        ) : (
          <div className="max-h-[560px] overflow-y-auto">
            <Table className="text-[13px]">
              <TableHeader className="sticky top-0 bg-card text-left text-[12px] text-dim">
                <TableRow><TableHead className="px-6 py-3 font-medium">Employer</TableHead><TableHead className="hidden px-3 py-3 font-medium sm:table-cell">Platform</TableHead><TableHead className="px-3 py-3 text-right font-medium">UAE openings</TableHead><TableHead className="hidden px-3 py-3 font-medium md:table-cell">Last scanned</TableHead><TableHead className="px-6 py-3" /></TableRow>
              </TableHeader>
              <TableBody>
                {employers.map((x) => (
                  <TableRow key={x.id} className="border-t border-line transition-colors hover:bg-well" data-testid={`row-employer-${x.id}`}>
                    <TableCell className="px-6 py-3 font-medium">{x.name}</TableCell>
                    <TableCell className="hidden px-3 py-3 text-dim sm:table-cell">{sourceLabel[x.source]}</TableCell>
                    <TableCell className="mono px-3 py-3 text-right">{x.uaeOpenings}</TableCell>
                    <TableCell className="hidden px-3 py-3 text-dim md:table-cell">{x.lastScannedAt ? ago(x.lastScannedAt) : "Not yet"}</TableCell>
                    <TableCell className="px-6 py-3 text-right"><div className="flex items-center justify-end gap-2">{x.addedByMe && <RemoveCompany x={x} />}<a href={x.careersUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-brand hover:text-foreground" data-testid={`link-careers-${x.id}`}>Careers <ExternalLink size={11} /></a></div></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
      <AddCompanyDialog open={adding} onClose={() => setAdding(false)} onAdded={() => setAdding(false)} />
    </div>
  );
}

function RemoveCompany({ x }: { x: Employer }) {
  const del = useDeleteEmployer();
  const refresh = useRefresh();
  const { toast } = useToast();
  const remove = () => del.mutate({ id: x.id }, {
    onSuccess: () => { void refresh("employers", "jobs", "matches", "questions", "summary", "activity"); toast({ title: `${x.name} removed` }); },
    onError: (err) => toast({ title: "Could not remove it", description: errMsg(err) }),
  });
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant="ghost" size="icon" className="hover:text-bad" aria-label={`Remove ${x.name}`} disabled={del.isPending} data-testid={`button-remove-employer-${x.id}`}><Trash2 /></Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Remove {x.name}?</AlertDialogTitle><AlertDialogDescription>Its jobs and your match scores for them are deleted too. You can add the company again later.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction className="border-destructive bg-destructive hover:bg-destructive" onClick={remove} data-testid="button-confirm-remove-employer">Remove</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
