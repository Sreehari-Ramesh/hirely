import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { motion } from "framer-motion";
import { BriefcaseBusiness, ExternalLink, Globe2, Link2, Mail, MessageCircle } from "lucide-react";
import { useListConnections, useListEmployers } from "@workspace/api-client-react";
import { MailboxPanel } from "@/components/mailbox-panel";
import { Card, Chip, ErrorState, PageHeader, Skel, SkelCards } from "@/components/hr";
import { ago, sourceLabel } from "@/lib/format";

const icons: Record<string, typeof Globe2> = { company_sites: Globe2, gmail: Mail, outlook: Mail, indeed: BriefcaseBusiness, naukrigulf: BriefcaseBusiness, bayt: BriefcaseBusiness, linkedin: Link2, whatsapp: MessageCircle };
const modeLabel: Record<string, string> = { discover: "Discover", auto: "Autopilot", approve: "You approve", assist: "Assist", alerts: "Alerts" };

export default function Connections() {
  const c = useListConnections();
  const e = useListEmployers();
  const employers = [...(e.data ?? [])].sort((a, b) => b.uaeOpenings - a.uaeOpenings);
  return (
    <div>
      <PageHeader eyebrow="Connections" title={<>Your channels, <span className="serif text-sand">in stages</span>.</>} sub="Company career sites are scanned today. Gmail and Outlook save drafts only after you connect them and approve an application. Job portals appear here as each one becomes available." />
      <MailboxPanel />
      {c.isLoading ? <SkelCards n={2} /> : c.isError ? <ErrorState onRetry={() => c.refetch()} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {c.data?.map((x, i) => {
            const Icon = icons[x.key] ?? Globe2;
            const active = x.state === "active" || x.state === "connected";
            const pct = x.dailyLimit ? Math.min(1, x.usedToday / x.dailyLimit) : 0;
            return (
              <motion.div key={x.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, type: "spring", stiffness: 320, damping: 30 }} className={`hr-card flex min-h-[210px] flex-col p-6 ${active ? "" : "opacity-[.82]"}`} data-testid={`card-connection-${x.key}`}>
                <div className="flex items-center justify-between">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${active ? "bg-mint/12 text-mint" : "bg-[#F8FAFC] text-dim"}`}><Icon size={18} /></span>
                  {active || x.state === "connected" ? <Chip tone="#059669"><span className="h-1.5 w-1.5 rounded-full bg-mint" /> {x.state === "connected" ? "Authorized" : "Active"}</Chip> : x.state === "needs_reauth" ? <Chip tone="#B45309">Reconnect</Chip> : x.state === "not_configured" ? <Chip>Not configured</Chip> : x.state === "disconnected" ? <Chip>Not connected</Chip> : x.state === "error" ? <Chip tone="#E11D48">Error</Chip> : x.state === "available_soon" ? <Chip tone="#B45309">Stage {x.stage} · soon</Chip> : null}
                </div>
                <h3 className="mt-5 text-[15px] font-medium">{x.name}</h3>
                <p className="mt-1 text-[12.5px] text-dim">{x.description}</p>
                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between text-[11.5px] text-dim">
                    <span>{modeLabel[x.mode] ?? x.mode}</span>
                    {x.dailyLimit != null ? <span className="mono"><span className="text-text">{x.usedToday}</span>/{x.dailyLimit} today</span> : <span className="mono">{x.usedToday} today</span>}
                  </div>
                  {x.dailyLimit != null && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F8FAFC]"><motion.div className="h-full rounded-full bg-indigo" style={{ transformOrigin: "left" }} initial={{ scaleX: 0 }} animate={{ scaleX: pct }} /></div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <Card className="mt-8 overflow-hidden" data-testid="card-employers">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line p-6">
          <div>
            <h2 className="text-[15px] font-medium">Tracked UAE employers</h2>
            <p className="mt-1 text-[12px] text-dim">Read straight from their own career sites, twice a day.</p>
          </div>
          {e.data && <span className="mono text-[12px] text-dim">{e.data.length} employers · {e.data.reduce((s, x) => s + x.uaeOpenings, 0)} UAE openings</span>}
        </div>
        {e.isLoading ? (
          <div className="grid gap-2 p-6">{[0, 1, 2, 3].map((i) => <Skel key={i} className="h-10" />)}</div>
        ) : e.isError ? (
          <div className="p-6"><ErrorState onRetry={() => e.refetch()} /></div>
        ) : !employers.length ? (
          <p className="serif p-10 text-center text-[24px] text-sand">The employer list is warming up.</p>
        ) : (
          <div className="max-h-[560px] overflow-y-auto">
            <Table className="text-[13px]">
              <TableHeader className="sticky top-0 bg-surface text-left text-[11px] uppercase tracking-wider text-dim">
                <TableRow><TableHead className="px-6 py-3 font-medium">Employer</TableHead><TableHead className="hidden px-3 py-3 font-medium sm:table-cell">Platform</TableHead><TableHead className="px-3 py-3 text-right font-medium">UAE openings</TableHead><TableHead className="hidden px-3 py-3 font-medium md:table-cell">Last scanned</TableHead><TableHead className="px-6 py-3" /></TableRow>
              </TableHeader>
              <TableBody>
                {employers.map((x) => (
                  <TableRow key={x.id} className="border-t border-line transition-colors hover:bg-[#F8FAFC]" data-testid={`row-employer-${x.id}`}>
                    <TableCell className="px-6 py-3 font-medium">{x.name}</TableCell>
                    <TableCell className="hidden px-3 py-3 text-dim sm:table-cell">{sourceLabel[x.source]}</TableCell>
                    <TableCell className="mono px-3 py-3 text-right">{x.uaeOpenings}</TableCell>
                    <TableCell className="hidden px-3 py-3 text-dim md:table-cell">{x.lastScannedAt ? ago(x.lastScannedAt) : "Not yet"}</TableCell>
                    <TableCell className="px-6 py-3 text-right"><a href={x.careersUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-indigo-soft hover:text-text" data-testid={`link-careers-${x.id}`}>Careers <ExternalLink size={11} /></a></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
