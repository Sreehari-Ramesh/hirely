import { useEffect, useId, useState, type CSSProperties, type ReactNode, type HTMLAttributes } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Check, Copy, RotateCw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { bucketMeta, scoreTone } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty as EmptyRoot, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export { Card };

/** Hirely mark: a lowercase "h" on a blue tile, with a green "match found" dot. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  // Unique per instance: a shared id resolves to the first copy, which may sit in a hidden subtree.
  const gid = `hirely-g-${useId().replace(/:/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={cn("shrink-0", className)} role="img" aria-label="Hirely">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4A6CFF" />
          <stop offset="1" stopColor="#1F3FC4" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${gid})`} />
      <path d="M22 15v34M22 34c0-6 4.2-10 10-10s10 4 10 10v15" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="46.5" cy="17.5" r="5" fill="#34D399" />
    </svg>
  );
}

/** GitHub mark (lucide no longer ships brand icons). Decorative: label the control instead. */
export function GithubIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

/** Mark + "Hirely" lettering. `size` is roughly the cap height in px. */
export function Wordmark({ className, size = 22 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex shrink-0 select-none items-center", className)} style={{ gap: Math.round(size * 0.4) }}>
      <LogoMark size={Math.round(size * 1.35)} />
      <span className="font-semibold tracking-[-0.035em] text-[#0F172A]" style={{ fontSize: Math.round(size * 1.05), lineHeight: 1 }}>
        Hirely
      </span>
    </span>
  );
}

/** Large soft-gray container that holds white cards. */
export function Shell({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("hr-shell", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionLabel({ children, right, className }: { children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-3 flex items-center justify-between gap-3 px-1", className)}>
      <span className="eyebrow">{children}</span>
      {right}
    </div>
  );
}

export function PageHeader({ eyebrow, title, sub, actions }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pb-6 pt-1 md:flex-row md:items-end md:justify-between md:gap-5 md:pb-8 md:pt-2 hr-rise">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-3 hidden lg:block">{eyebrow}</div>}
        <h1 className="text-[24px] leading-[1.2] text-text md:text-[30px] md:leading-[1.15]">{title}</h1>
        {sub && <p className="mt-2 max-w-xl text-[13.5px] text-dim md:mt-3 md:text-[14px]">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-md:[&>*]:flex-1">{actions}</div>}
    </div>
  );
}

export function ScoreRing({ score, size = 52, stroke = 4, color }: { score: number; size?: number; stroke?: number; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const tone = color ?? scoreTone(score);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} data-testid="score-ring">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#EEF2F6" strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.max(0, Math.min(100, score)) / 100) }}
          transition={{ type: "spring", stiffness: 140, damping: 22 }}
        />
      </svg>
      <span className="mono absolute inset-0 grid place-items-center font-medium" style={{ color: tone, fontSize: size * 0.3 }}>
        {score > 0 ? Math.round(score) : <span aria-label="Not scored yet">–</span>}
      </span>
    </div>
  );
}

export function RunRing({ size = 44, label }: { size?: number; label?: ReactNode }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 hr-spin">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#EEF2F6" strokeWidth={3} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#2B50E8" strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={`${c * 0.3} ${c}`} />
      </svg>
      {label}
    </div>
  );
}

export function CheckBurst({ size = 44 }: { size?: number }) {
  return (
    <motion.div
      initial={{ scale: 0.5, opacity: 0, rotate: -20 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 20 }}
      className="grid place-items-center rounded-full bg-mint-soft text-mint"
      style={{ width: size, height: size }}
    >
      <Check size={size * 0.48} strokeWidth={2.4} />
    </motion.div>
  );
}

export function Chip({ children, tone, bg, className, testId }: { children: ReactNode; tone?: string; bg?: string; className?: string; testId?: string }) {
  return (
    <Badge className={className} style={tone || bg ? { color: tone, background: bg ?? (tone ? tone + "18" : undefined) } : undefined} data-testid={testId}>
      {children}
    </Badge>
  );
}

export function BucketBadge({ bucket, className }: { bucket: string; className?: string }) {
  const b = bucketMeta[bucket] ?? bucketMeta.skip;
  return (
    <Badge className={className} style={{ background: b.bg, color: b.fg }} data-testid={`badge-bucket-${bucket}`}>
      {b.label}
    </Badge>
  );
}

export function Empty({ title, body, action, icon }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <Card className="hr-rise" data-testid="empty-state">
      <EmptyRoot className="gap-5 py-14">
        <EmptyHeader className="max-w-md">
          {icon && <EmptyMedia className="grid size-14 place-items-center rounded-2xl bg-pink-soft text-pink-deep">{icon}</EmptyMedia>}
          <EmptyTitle className="text-[20px] font-semibold leading-tight md:text-[22px]">{title}</EmptyTitle>
          {body && <EmptyDescription className="text-[13.5px]">{body}</EmptyDescription>}
        </EmptyHeader>
        {action && <EmptyContent>{action}</EmptyContent>}
      </EmptyRoot>
    </Card>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center" role="alert" data-testid="error-state">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-[#FEF3C7] text-amber"><AlertTriangle size={20} /></span>
      <div className="text-[15px] font-medium">That did not load.</div>
      <p className="max-w-sm text-[13px] text-dim">{message ?? "Your agent is fine; this view could not reach it. Try again in a moment."}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onRetry} data-testid="button-retry">
          <RotateCw /> Retry
        </Button>
      )}
    </Card>
  );
}

export function Skel({ className }: { className?: string }) {
  return <Skeleton className={className} />;
}

export function SkelCards({ n = 3, h = "h-40" }: { n?: number; h?: string }) {
  return (
    <div className="grid gap-3">
      {Array.from({ length: n }).map((_, i) => (
        <Card key={i} className={cn("p-6", h)}>
          <Skel className="h-4 w-1/3" />
          <Skel className="mt-4 h-3 w-2/3" />
          <Skel className="mt-2 h-3 w-1/2" />
        </Card>
      ))}
    </div>
  );
}

/** Label, control and hint. Set `group` when the control holds several buttons or inputs:
 * a <label> would forward clicks on its text to the first button inside. */
export function Field({ label, hint, children, className, group }: { label: string; hint?: ReactNode; children: ReactNode; className?: string; group?: boolean }) {
  const Wrap = group ? "div" : Label;
  return (
    <Wrap className={cn("block font-normal", className)} {...(group && { role: "group", "aria-label": label })}>
      <span className="mb-2 block text-[13px] font-medium leading-none text-foreground">{label}</span>
      {children}
      {hint && <span className="mt-2 block text-[12px] leading-snug text-dim">{hint}</span>}
    </Wrap>
  );
}

/** Radix reserves the empty string, so "no choice" options travel under this value. */
const NONE = "__none__";

/** One-line shadcn Select for a flat list of options. */
export function OptionSelect<T extends string>({ value, onChange, options, placeholder, label, disabled, className, style, testId }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: NoInfer<T>; label: string }[];
  placeholder?: string;
  /** Accessible name, for selects outside a Field. */
  label?: string;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  testId?: string;
}) {
  const known = options.some((o) => o.value === value);
  return (
    <Select value={value ? value : known ? NONE : ""} onValueChange={(v) => onChange((v === NONE ? "" : v) as T)} disabled={disabled}>
      <SelectTrigger className={className} style={style} aria-label={label} data-testid={testId}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value || NONE} value={o.value || NONE}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function TagInput({ value, onChange, placeholder, suggestions, testId }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[]; testId?: string }) {
  const [draft, setDraft] = useState("");
  const add = (t: string) => {
    const v = t.trim();
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase())) return;
    onChange([...value, v]);
  };
  const rest = (suggestions ?? []).filter((s) => !value.includes(s));
  return (
    <div>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 shadow-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-4 focus-within:ring-ring/12">
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-pink-soft py-0.5 pl-2.5 pr-1 text-[12.5px] text-[#1E2F7A]">
            {t}
            <button type="button" aria-label={`Remove ${t}`} className="grid size-5 place-items-center rounded-full hover:bg-[#D6E0FF]" onClick={() => onChange(value.filter((x) => x !== t))}>
              <X size={10} />
            </button>
          </span>
        ))}
        <input
          data-testid={testId}
          aria-label={placeholder ?? "Add an item"}
          className="min-w-[120px] flex-1 bg-transparent text-[14px] outline-none placeholder:text-[#94A3B8]"
          value={draft}
          placeholder={value.length ? "" : placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(draft);
              setDraft("");
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => {
            if (draft.trim()) {
              add(draft);
              setDraft("");
            }
          }}
        />
      </div>
      {rest.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {rest.map((s) => (
            <button type="button" key={s} onClick={() => add(s)} className="rounded-full border border-dashed border-[#CBD5E1] px-2.5 py-0.5 text-[12px] text-dim transition-colors hover:border-pink-deep hover:text-pink-deep">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, testId }: { options: { value: NoInfer<T>; label: ReactNode }[]; value: T; onChange: (v: NoInfer<T>) => void; testId?: string }) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as T)} className="inline-flex flex-wrap justify-start gap-1 rounded-lg bg-well p-1" data-testid={testId}>
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          data-testid={`${testId ?? "seg"}-${o.value}`}
          className={cn("relative h-8 min-w-0 rounded-md bg-transparent px-3 text-[12.5px] font-medium shadow-none transition-colors hover:bg-transparent data-[state=on]:bg-transparent max-lg:h-9", value === o.value ? "text-text" : "text-dim hover:text-text")}
        >
          {value === o.value && (
            <motion.span layoutId={`seg-${testId ?? "x"}`} className="absolute inset-0 rounded-md bg-white shadow-[0_1px_3px_rgba(15,23,42,.12)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
          )}
          <span className="relative flex items-center gap-1.5">{o.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Seconds elapsed while `active` is true. Resets when it turns false. */
export function useElapsed(active: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!active) { setS(0); return; }
    const t = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  return s;
}

/** Honest, step-by-step progress for slow AI actions. */
export function AiProgress({ steps, elapsed, typical = "10 to 40 seconds", testId }: { steps: string[]; elapsed: number; typical?: string; testId?: string }) {
  const idx = Math.min(steps.length - 1, Math.floor(elapsed / 4));
  return (
    <div className="rounded-[16px] bg-[#F8FAFC] p-5" data-testid={testId ?? "ai-progress"}>
      <div className="h-1 overflow-hidden rounded-full bg-[#EEF2F6]"><div className="hr-indet h-full w-full rounded-full bg-pink-deep" /></div>
      <div className="mt-5 grid gap-2.5">
        {steps.map((t, i) => (
          <div key={t} className={cn("flex items-center gap-2.5 text-[13px] transition-opacity duration-300", i <= idx ? "opacity-100" : "opacity-35")}>
            {i < idx ? <Check size={14} className="text-mint" /> : i === idx ? <span className="h-2 w-2 rounded-full bg-pink-deep hr-pulse" /> : <span className="h-2 w-2 rounded-full bg-[#E2E8F0]" />}
            {t}
          </div>
        ))}
      </div>
      <p className="mt-5 text-[11px] text-dim">{elapsed}s elapsed · usually {typical} · please keep this tab open</p>
    </div>
  );
}

export function CopyButton({ text, label = "Copy", testId, onCopied }: { text: string; label?: string; testId?: string; onCopied?: () => void }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      data-testid={testId}
      onClick={() =>
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          onCopied?.();
          setTimeout(() => setDone(false), 1400);
        })
      }
    >
      {done ? <Check size={12} className="text-mint" /> : <Copy size={12} />} {done ? "Copied" : label}
    </Button>
  );
}

export function CompanyBadge({ name, size = 40 }: { name: string; size?: number }) {
  const palette = [
    ["#EAF0FF", "#1E2F7A"],
    ["#E3F7EE", "#047857"],
    ["#EEF2F6", "#1E293B"],
    ["#FEF3C7", "#92400E"],
    ["#EAF0FF", "#1E2F7A"],
  ];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [bg, fg] = palette[h % palette.length];
  const ini = name.replace(/[^\p{L}\p{N}& ]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "·";
  return (
    <div className="mono grid shrink-0 place-items-center rounded-full font-semibold" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.3 }}>
      {ini}
    </div>
  );
}
