import { cn } from "@/lib/utils";

const DAY = 24;
/** Gulf time is UTC+4 all year, so no timezone lookup is needed. */
const gulfHours = (ms: number) => (ms / 3_600_000 + 4) % DAY;
const toHours = (slot: string) => { const [h, m] = slot.split(":").map(Number); return h + (m || 0) / 60; };
const at = (h: number) => `${(h / DAY) * 100}%`;

/** One Gulf-time day, with the scan times and the current moment on it. */
export function ScanTrack({ now, slots = ["09:00", "18:00"], dimmed = false, className }: { now: number; slots?: string[]; dimmed?: boolean; className?: string }) {
  const t = gulfHours(now);
  const marks = slots.map((s) => ({ s, h: toHours(s) }));
  const next = marks.find((m) => m.h > t) ?? marks[0];
  return (
    <div className={className} role="img" aria-label={`Scans run at ${slots.join(" and ")} Gulf time${dimmed ? ", currently off" : next ? `. Next: ${next.s}` : ""}`}>
      <div className="relative h-5">
        {marks.map((m) => (
          <span key={m.s} className={cn("readout absolute -translate-x-1/2 text-[13px]", !dimmed && m === next ? "text-brand" : "text-dim")} style={{ left: at(m.h) }}>{m.s}</span>
        ))}
      </div>
      <div className="relative h-9">
        {Array.from({ length: DAY * 4 + 1 }, (_, i) => {
          const h = i / 4;
          const hour = i % 4 === 0;
          return <span key={i} className={cn("absolute bottom-0 w-px", hour ? "h-4" : "h-2 max-sm:hidden", h <= t ? "bg-dim" : "bg-input")} style={{ left: at(h) }} />;
        })}
        {marks.map((m) => (
          <span key={m.s} className={cn("absolute bottom-0 h-9 w-[3px] -translate-x-1/2 rounded-full", dimmed ? "bg-input" : m === next ? "bg-primary" : "bg-dim")} style={{ left: at(m.h) }} />
        ))}
        <span className="absolute -bottom-1 h-10 w-px bg-ok" style={{ left: at(t) }}>
          <span className="absolute -left-[3px] -top-[3px] size-[7px] rounded-full bg-ok" />
        </span>
      </div>
      <div className="relative mt-2 h-4 text-[12px] leading-4 text-dim" aria-hidden>
        {[0, 6, 12, 24].map((h) => <span key={h} className="absolute -translate-x-1/2" style={{ left: at(h) }}>{String(h).padStart(2, "0")}:00</span>)}
      </div>
    </div>
  );
}
