import { useMemo, useState } from "react";
import { Link } from "wouter";
import { AnimatePresence } from "framer-motion";
import { Inbox } from "lucide-react";
import { useListMatches, getListMatchesQueryKey, type MatchBucket, type MatchStatus } from "@workspace/api-client-react";
import { Card, Empty, ErrorState, PageHeader, Segmented, SkelCards } from "@/components/hr";
import { MatchCard } from "@/components/match-card";
import { bucketMeta } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const empties: Record<MatchStatus, [string, string]> = {
  new: ["Inbox zero. Nicely done.", "Every new match has been reviewed. The next scan brings fresh ones at 09:00 or 18:00 Gulf time."],
  needs_answer: ["Nothing is blocked.", "When a role needs a fact Hirely cannot know, it waits here for you."],
  approved: ["Nothing approved yet.", "Approve a match and it lands in your application tracker with the link to apply."],
  skipped: ["Nothing skipped.", "Roles you pass on are kept here, in case you change your mind."],
};

const BUCKETS: MatchBucket[] = ["apply_now", "tailor", "stretch", "skip"];

export default function Approvals() {
  const [status, setStatus] = useState<MatchStatus>("new");
  const [bucket, setBucket] = useState<MatchBucket | "all">("all");
  const q = useListMatches({ status }, { query: { queryKey: getListMatchesQueryKey({ status }) } });
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    (q.data ?? []).forEach((m) => (c[m.bucket] = (c[m.bucket] ?? 0) + 1));
    return c;
  }, [q.data]);
  const list = useMemo(() => [...(q.data ?? [])].filter((m) => bucket === "all" || m.bucket === bucket).sort((a, b) => b.score - a.score), [q.data, bucket]);

  return (
    <div>
      <PageHeader title="Matches" sub="Every requirement checked against your CV. Nothing goes anywhere without your say." />
      <div className="mb-4 overflow-x-auto">
        <Segmented
          testId="tabs-status"
          value={status}
          onChange={(v) => { setStatus(v); setBucket("all"); }}
          options={[
            { value: "new", label: "New" },
            { value: "needs_answer", label: "Needs answer" },
            { value: "approved", label: "Approved" },
            { value: "skipped", label: "Skipped" },
          ]}
        />
      </div>
      {q.data && q.data.length > 0 && (
        <Card className="mb-4 grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-4" data-testid="filter-buckets">
          {BUCKETS.map((b) => {
            const meta = bucketMeta[b];
            const active = bucket === b;
            return (
              <button key={b} type="button" aria-pressed={active} onClick={() => setBucket(active ? "all" : b)} className={cn("hr-row relative flex cursor-pointer items-center justify-between gap-3 bg-card px-4 py-3 text-left -outline-offset-2", active && "bg-well")} data-testid={`button-bucket-${b}`}>
                {active && <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: meta.fg }} />}
                <span>
                  <span className="flex items-center gap-2 text-[13.5px] font-medium"><span className="size-2 rounded-full" style={{ background: meta.fg }} /> {meta.label}</span>
                  <span className="text-[12px] text-dim">Score {meta.range}</span>
                </span>
                <span className="readout text-[24px] leading-none">{counts[b] ?? 0}</span>
              </button>
            );
          })}
        </Card>
      )}
      {q.isLoading ? (
        <SkelCards n={3} h="h-52" />
      ) : q.isError ? (
        <ErrorState onRetry={() => q.refetch()} />
      ) : !q.data?.length ? (
        <Empty icon={<Inbox size={24} />} title={empties[status][0]} body={empties[status][1]} action={status !== "new" ? undefined : <Button asChild variant="outline"><Link href="/app">Back to Home</Link></Button>} />
      ) : !list.length ? (
        <Empty icon={<Inbox size={24} />} title="Nothing in this bucket." body="Clear the filter to see every match." action={<Button variant="outline" onClick={() => setBucket("all")} data-testid="button-clear-bucket">Show all</Button>} />
      ) : (
        <div className="grid gap-3">
          <AnimatePresence initial={false} mode="popLayout">
            {list.map((m, i) => <MatchCard key={m.id} m={m} index={i} />)}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
