import { ago } from "@/lib/format";
import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import {
  useDisconnectMailbox,
  useListMailboxAudit,
  useListMailboxes,
  useStartMailboxConnect,
  type MailboxConnection,
} from "@workspace/api-client-react";
import { Chip } from "@/components/hr";
import { errMsg } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

function tone(row: MailboxConnection) {
  if (!row.configured) return "Not configured";
  if (row.status === "connected" && row.liveDraftVerified) return "Drafts saved";
  if (row.status === "connected") return "Authorized";
  if (row.status === "needs_reauth") return "Reconnect";
  if (row.status === "error") return "Error";
  return "Not connected";
}

export function MailboxPanel() {
  const q = useListMailboxes();
  const audit = useListMailboxAudit();
  const start = useStartMailboxConnect();
  const disconnect = useDisconnectMailbox();
  const { toast } = useToast();
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("result");
    const mailbox = params.get("mailbox");
    if (!result || !mailbox) return;
    if (result === "connected") setBanner(`${mailbox === "outlook" ? "Outlook" : "Gmail"} authorized. No draft has been saved until you approve one.`);
    else setBanner(`Could not connect ${mailbox}. ${params.get("reason") === "not_configured" ? "The server is missing OAuth credentials." : "Nothing was connected."}`);
  }, []);

  const connect = (provider: "gmail" | "outlook") => {
    start.mutate(
      { provider, data: { client: "web" } },
      {
        onSuccess: (row) => {
          window.location.assign(row.authorizeUrl);
        },
        onError: (e) => toast({ title: "Cannot connect yet", description: errMsg(e) }),
      },
    );
  };

  return (
    <section className="mb-8" data-testid="panel-mailboxes">
      <div className="mb-3">
        <h2 className="text-[15px] font-medium">Your mailbox drafts</h2>
        <p className="mt-1 max-w-2xl text-[13px] text-dim">
          After you approve an application, Hirely can place the cover letter and CV into Gmail or Outlook Drafts. Saving a draft does not send it, and the connection does not read your inbox. Unattended email is a separate opt-in on the scheduled scan and is off unless the server enables it. A connection is real only after this server has saved a draft.
        </p>
      </div>
      {banner && <div className="mb-3 rounded-[12px] border border-line bg-white px-4 py-3 text-[13px]" role="status">{banner}</div>}
      {q.isLoading ? <Card className="h-28 animate-pulse" /> : q.isError ? (
        <Card className="p-5 text-[13px] text-dim">Mailbox status could not be loaded.</Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {q.data?.map((row) => (
            <article key={row.provider} className="hr-card flex flex-col p-6" data-testid={`card-mailbox-${row.provider}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#F8FAFC] text-indigo"><Mail size={18} /></span>
                <Chip tone={row.status === "connected" ? "#059669" : row.status === "needs_reauth" ? "#B45309" : undefined}>{tone(row)}</Chip>
              </div>
              <h3 className="mt-4 text-[15px] font-medium">{row.provider === "gmail" ? "Gmail" : "Outlook"}</h3>
              <p className="mt-1 text-[12.5px] text-dim">{row.note}</p>
              {row.accountEmail && <p className="mono mt-2 text-[12px]">{row.accountEmail}</p>}
              {row.scopes.length > 0 && <p className="mt-2 text-[11.5px] text-dim">Scopes: {row.scopes.join(", ")}</p>}
              {!row.configured && row.missingConfig.length > 0 && (
                <p className="mt-2 text-[11.5px] text-dim">Missing server settings: {row.missingConfig.join(", ")}</p>
              )}
              <div className="mt-auto flex gap-2 pt-5">
                {row.status === "connected" || row.status === "needs_reauth" ? (
                  <Button variant="outline" size="sm" disabled={disconnect.isPending} onClick={() => disconnect.mutate({ provider: row.provider }, { onSuccess: () => { q.refetch(); audit.refetch(); }, onError: (e) => toast({ title: "Could not disconnect", description: errMsg(e) }) })} data-testid={`button-disconnect-${row.provider}`}>
                    Disconnect
                  </Button>
                ) : null}
                <Button size="sm" disabled={!row.configured || start.isPending} onClick={() => connect(row.provider)} data-testid={`button-connect-${row.provider}`}>
                  {row.status === "connected" ? "Reconnect" : "Connect"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      {!!audit.data?.length && (
        <Card className="mt-4 p-5" data-testid="card-mailbox-audit">
          <h3 className="text-[13.5px] font-medium">Recent mailbox activity</h3>
          <ul className="mt-2 divide-y divide-line">
            {audit.data.slice(0, 8).map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-4 py-2 text-[12.5px]">
                <span className="text-[#334155]">{a.detail}</span>
                <time className="shrink-0 text-dim" dateTime={a.createdAt}>{ago(a.createdAt)}</time>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
