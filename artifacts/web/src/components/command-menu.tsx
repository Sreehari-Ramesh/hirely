import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { BriefcaseBusiness, CheckCheck, Pause, Play, Plus, Radar, Search } from "lucide-react";
import { useListApplications, useListJobs, useListMatches, useStartRun, getListApplicationsQueryKey, getListJobsQueryKey, getListMatchesQueryKey } from "@workspace/api-client-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { navItems } from "@/components/app-shell";
import { errMsg, useRefresh } from "@/lib/api";
import { statusMeta } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { useDebounced } from "@/hooks/use-debounced";

/** Search and actions from anywhere: Cmd+K on Mac, Ctrl+K elsewhere. */
export function CommandMenu({ open, onOpenChange, paused, onTogglePause }: { open: boolean; onOpenChange: (open: boolean) => void; paused: boolean; onTogglePause: () => void }) {
  const [, go] = useLocation();
  const [text, setText] = useState("");
  const q = useDebounced(text.trim(), 200);
  const searching = open && q.length >= 2;
  const params = { q, limit: 6 };
  const jobs = useListJobs(params, { query: { queryKey: getListJobsQueryKey(params), enabled: searching } });
  const apps = useListApplications({ query: { queryKey: getListApplicationsQueryKey(), enabled: open } });
  const matches = useListMatches(undefined, { query: { queryKey: getListMatchesQueryKey(), enabled: open } });
  const run = useStartRun();
  const refresh = useRefresh();
  const { toast } = useToast();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);
  useEffect(() => { if (!open) setText(""); }, [open]);

  const pick = (fn: () => void) => () => { onOpenChange(false); fn(); };
  const scan = () => run.mutate(undefined, {
    onSuccess: () => { refresh("summary", "runs", "activity"); toast({ title: "Scan started", description: "New matches appear on Home when it finishes." }); },
    onError: (e) => toast({ title: "Scan not started", description: errMsg(e) }),
  });

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search jobs, pages and actions" value={text} onValueChange={setText} data-testid="input-command" />
      <CommandList>
        <CommandEmpty>{jobs.isFetching ? "Searching…" : "Nothing found. Try a job title or company."}</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem onSelect={pick(() => go("/app/jobs?add=1"))} value="Add a job you found paste link"><Plus /> Add a job you found</CommandItem>
          <CommandItem onSelect={pick(scan)} value="Run a scan now search career sites"><Radar /> Run a scan now</CommandItem>
          <CommandItem onSelect={pick(onTogglePause)} value="Pause resume agent">{paused ? <Play /> : <Pause />} {paused ? "Resume agent" : "Pause agent"}</CommandItem>
        </CommandGroup>
        <CommandGroup heading="Go to">
          {navItems.map(({ href, label, icon: Icon }) => (
            <CommandItem key={href} value={`Go to ${label}`} onSelect={pick(() => go(href))}><Icon /> {label}</CommandItem>
          ))}
        </CommandGroup>
        {q.length >= 2 && !!apps.data?.length && (
          <CommandGroup heading="Your applications">
            {apps.data.map((a) => (
              <CommandItem key={a.id} value={`application ${a.job.title} ${a.job.company} ${a.id}`} onSelect={pick(() => go(`/app/matches/${a.matchId}`))}>
                <BriefcaseBusiness /> <span className="flex-1 truncate">{a.job.title} · {a.job.company}</span> <span className="text-[12px] text-dim">{statusMeta[a.status].label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {q.length >= 2 && !!matches.data?.length && (
          <CommandGroup heading="Matches">
            {matches.data.filter((m) => m.status !== "approved").map((m) => (
              <CommandItem key={m.id} value={`match ${m.job.title} ${m.job.company} ${m.id}`} onSelect={pick(() => go(`/app/matches/${m.id}`))}>
                <CheckCheck /> <span className="flex-1 truncate">{m.job.title} · {m.job.company}</span> <span className="mono text-[12px] text-dim">{m.score}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {searching && !!jobs.data?.items.length && (
          <>
            <CommandSeparator />
            <CommandGroup heading={`Open jobs · ${jobs.data.total}`}>
              {/* The server already matched these, so the typed text is part of the value and none are filtered out. */}
              {jobs.data.items.map((x) => (
                <CommandItem key={x.job.id} value={`${text} job ${x.job.title} ${x.job.company} ${x.job.id}`} onSelect={pick(() => go(`/app/jobs?job=${x.job.id}`))}>
                  <Search /> <span className="flex-1 truncate">{x.job.title} · {x.job.company}</span>
                </CommandItem>
              ))}
              <CommandItem value={`${text} see all jobs`} onSelect={pick(() => go(`/app/jobs?q=${encodeURIComponent(q)}`))}><Search /> See all results for “{q}”</CommandItem>
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
