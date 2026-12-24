import { CommandMenu } from "@/components/command-menu";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Kbd } from "@/components/ui/kbd";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { useClerk, useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, GraduationCap, IdCard, BriefcaseBusiness, CheckCheck, ChevronLeft, ChevronRight, CircleHelp, LayoutDashboard, Link2, LoaderCircle, LogOut, Mail, Megaphone, MoreHorizontal, Pause, Play, Search, ShieldCheck, UserRound } from "lucide-react";
import { useGetDashboardSummary, useGetProfile, useUpdateProfile, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { LogoMark, Wordmark } from "@/components/hr";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { useRefresh, errMsg } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";

const isMac = /mac|iphone|ipad/i.test(navigator.userAgent);
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

type NavItem = { href: string; label: string; short?: string; icon: typeof LayoutDashboard; exact?: boolean; count?: "new" | "q" };

const primary: NavItem[] = [
  { href: "/app", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/app/approvals", label: "Matches", icon: CheckCheck, count: "new" },
  { href: "/app/pending", label: "Questions", icon: CircleHelp, count: "q" },
  { href: "/app/applications", label: "Applications", icon: BriefcaseBusiness },
  { href: "/app/outreach", label: "Outreach", icon: Megaphone },
  { href: "/interview-coach", label: "Interview coach", short: "Coach", icon: GraduationCap },
  { href: "/portfolio-vitae", label: "Portfolio", short: "Portfolio", icon: IdCard },
  { href: "/app/jobs", label: "Browse jobs", short: "Jobs", icon: Search },
];
const secondary: NavItem[] = [
  { href: "/app/insights", label: "Insights", icon: BarChart3 },
  { href: "/app/drafts", label: "Email drafts", short: "Drafts", icon: Mail },
  { href: "/app/connections", label: "Connections", icon: Link2 },
  { href: "/app/profile", label: "Profile & CV", short: "Profile", icon: UserRound },
];
/** Desktop sidebar groups. */
const groups: { title: string; items: NavItem[] }[] = [
  { title: "Overview", items: [primary[0], primary[7], primary[1], primary[2], secondary[0]] },
  { title: "Pipeline", items: [primary[3], secondary[1], primary[4]] },
  { title: "Prepare", items: [primary[5], primary[6]] },
  { title: "Settings", items: [secondary[3], secondary[2]] },
];
// Phone tab bar follows the daily path: find, review, track.
const mobileMain: NavItem[] = [primary[0], primary[7], primary[1], primary[3]];
const mobileMore: NavItem[] = [primary[2], primary[4], primary[5], primary[6], ...secondary];
/** Everything the command menu can open. */
export const navItems: NavItem[] = groups.flatMap((g) => g.items);
const tid = (label: string) => label.toLowerCase().replace(/\s+/g, "-");

/** Screen title + optional back target for the mobile app bar (stack-style navigation). */
function screenFor(loc: string): { title: string; back?: { href: string; label: string } } {
  if (loc.startsWith("/app/matches/")) return { title: "Match", back: { href: "/app/approvals", label: "Matches" } };
  const all = [...primary, ...secondary];
  const hit = all.find((n) => (n.exact ? loc === n.href : loc === n.href || loc.startsWith(n.href + "/")));
  return { title: hit?.label ?? "Hirely" };
}

/** Pull-to-refresh for touch screens below the desktop breakpoint. */
function usePullToRefresh(onRefresh: () => Promise<unknown>) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const start = useRef<number | null>(null);
  const pullRef = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const onStart = (e: TouchEvent) => {
      if (!mq.matches || busy.current || window.scrollY > 0) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("[data-no-ptr], input, textarea, select, [role=dialog]")) return;
      start.current = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (start.current === null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) { pullRef.current = 0; setPull(0); return; }
      const eased = Math.min(110, dy * 0.45);
      pullRef.current = eased;
      setPull(eased);
    };
    const onEnd = async () => {
      if (start.current === null) return;
      start.current = null;
      const reached = pullRef.current >= 64;
      pullRef.current = 0;
      setPull(0);
      if (!reached) return;
      busy.current = true;
      setRefreshing(true);
      try { navigator.vibrate?.(8); } catch { /* not supported */ }
      try { await onRefresh(); } finally { busy.current = false; setRefreshing(false); }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [onRefresh]);

  return { pull, refreshing };
}

export function AppShell({ children }: { children: ReactNode }) {
  if (import.meta.env.VITE_LOCAL_PREVIEW === "1") {
    return <AppShellFrame clerkName={null} onSignOut={null}>{children}</AppShellFrame>;
  }
  return <ClerkBoundShell>{children}</ClerkBoundShell>;
}

function ClerkBoundShell({ children }: { children: ReactNode }) {
  const { signOut } = useClerk();
  const { user } = useUser();
  return (
    <AppShellFrame
      clerkName={user?.fullName || user?.primaryEmailAddress?.emailAddress || null}
      onSignOut={() => signOut({ redirectUrl: basePath || "/" })}
    >
      {children}
    </AppShellFrame>
  );
}

function AppShellFrame({ children, clerkName, onSignOut }: { children: ReactNode; clerkName: string | null; onSignOut: (() => void) | null }) {
  const [loc] = useLocation();
  const qc = useQueryClient();
  const { data: profile } = useGetProfile();
  const { data: summary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey(), refetchInterval: (q) => (q.state.data?.runInProgress ? 5000 : 60000) },
  });
  const update = useUpdateProfile();
  const refresh = useRefresh();
  const { toast } = useToast();
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const refreshAll = useRef(() => qc.invalidateQueries());
  const { pull, refreshing } = usePullToRefresh(refreshAll.current);

  useEffect(() => { setSheet(false); window.scrollTo(0, 0); }, [loc]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const name = profile?.fullName || clerkName || "You";
  const paused = profile?.agentPaused ?? summary?.agentPaused ?? false;
  const running = summary?.runInProgress ?? false;
  const isActive = (href: string, exact?: boolean) => (exact ? loc === href : loc === href || loc.startsWith(href + "/") || (href === "/app/approvals" && loc.startsWith("/app/matches")));
  const count = (c?: "new" | "q") => (c === "new" ? summary?.newMatches ?? 0 : c === "q" ? summary?.needsAnswer ?? 0 : 0);
  const moreActive = mobileMore.some((s) => isActive(s.href, s.exact));
  const screen = screenFor(loc);
  const statusDot = paused ? "bg-amber" : running ? "bg-pink-deep hr-pulse" : "bg-mint";
  const statusText = paused ? "Paused" : running ? "Scanning now" : "On · 09:00 / 18:00";

  const togglePause = () =>
    update.mutate(
      { data: { agentPaused: !paused } },
      {
        onSuccess: (p) => {
          refresh("profile", "summary", "activity");
          toast({ title: p.agentPaused ? "Agent paused" : "Agent resumed", description: p.agentPaused ? "No scans until you resume. Nothing is lost." : "Next scan runs at 09:00 or 18:00 Gulf time." });
        },
        onError: (e) => toast({ title: "Could not change that", description: errMsg(e) }),
      },
    );
  const out = onSignOut ?? (() => undefined);
  const subLine = profile?.email ?? "";

  return (
    <div className="min-h-[100dvh]">
      <a href="#main" className="hr-skip">Skip to content</a>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-[#E2E8F0] bg-white lg:flex" aria-label="Main">
        <div className="flex h-16 items-center px-5">
          <Link href="/app" data-testid="link-home" className="shrink-0"><Wordmark size={19} /></Link>
        </div>
        <div className="px-3 pb-2">
          <Button variant="outline" className="w-full justify-start bg-[#F8FAFC] font-normal text-dim" onClick={() => setMenu(true)} aria-keyshortcuts="Meta+K Control+K" data-testid="button-open-command">
            <Search /> <span className="flex-1 text-left">Search or jump to</span> <Kbd>{isMac ? "⌘" : "Ctrl"} K</Kbd>
          </Button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((g) => (
            <div key={g.title} className="mt-4 first:mt-1">
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">{g.title}</div>
              {g.items.map(({ href, label, exact, icon: Icon, count: c }) => {
                const active = isActive(href, exact);
                const n = count(c);
                return (
                  <Link key={href} href={href} data-testid={`link-nav-${tid(label)}`} aria-current={active ? "page" : undefined} className={cn("group relative flex items-center gap-2.5 rounded-[9px] px-3 py-[7px] text-[13.5px] transition-colors", active ? "bg-[#EEF3FF] font-medium text-[#1E2F7A]" : "text-[#475569] hover:bg-[#F6F8FB] hover:text-text")}>
                    {active && <motion.span layoutId="nav-rail" className="absolute -left-3 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#2B50E8]" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                    <Icon size={16} strokeWidth={active ? 2 : 1.7} className={active ? "text-[#2B50E8]" : "text-[#64748B] group-hover:text-[#475569]"} />
                    <span className="flex-1 truncate">{label}</span>
                    {n > 0 && <span className={cn("mono rounded-full px-1.5 text-[10.5px] font-semibold leading-[18px]", c === "q" ? "bg-[#FEF3C7] text-[#92400E]" : "bg-[#2B50E8] text-white")}>{n > 99 ? "99+" : n}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="border-t border-[#EEF2F6] p-3">
          <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3" data-testid="status-agent">
            <div className="flex items-center gap-2">
              <span className={cn("h-2 w-2 rounded-full", statusDot)} />
              <span className="flex-1 text-[12.5px] font-medium">{paused ? "Agent paused" : running ? "Scanning jobs…" : "Agent active"}</span>
              <Button variant="outline" size="sm" className="!h-7 !px-2 !text-[12px]" onClick={togglePause} disabled={update.isPending || !profile} data-testid="button-toggle-pause" title={paused ? "Resume agent" : "Pause agent"}>
                {paused ? <Play size={12} /> : <Pause size={12} />} {paused ? "Resume" : "Pause"}
              </Button>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-snug text-dim">{paused ? "No scans until you resume." : "Scans at 09:00 and 18:00 Gulf time."}</p>
          </div>
          <div className="mt-2 flex items-center gap-2.5 rounded-[10px] px-2 py-2">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EAF0FF] text-[11.5px] font-semibold text-[#1E2F7A]" data-testid="text-user-name">{initials(name)}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium">{name}</div>
              {subLine && <div className="truncate text-[11.5px] text-dim">{subLine}</div>}
            </div>
            {onSignOut && (
              <Button variant="ghost" size="sm" className="!px-2" onClick={out} aria-label="Sign out" title="Sign out" data-testid="button-sign-out">
                <LogOut size={15} />
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile app bar */}
      <header className={cn("hr-glass hr-safe-top sticky top-0 z-30 transition-[border-color,box-shadow] lg:hidden", scrolled ? "border-b border-[#E2E8F0] shadow-[0_8px_20px_-18px_rgba(15,23,42,.5)]" : "border-b border-transparent")} data-testid="mobile-app-bar">
        <div className="relative flex h-[52px] items-center px-2">
          <div className="flex min-w-0 flex-1 items-center">
            {screen.back ? (
              <Link href={screen.back.href} className="hr-tap flex items-center gap-0.5 rounded-full py-2 pl-1 pr-3 text-[15px] text-pink-deep" data-testid="button-app-back">
                <ChevronLeft size={22} strokeWidth={2} /> {screen.back.label}
              </Link>
            ) : (
              <Link href="/app" className="hr-tap grid h-10 w-10 place-items-center rounded-full" aria-label="Home" data-testid="link-home-mobile"><LogoMark size={24} /></Link>
            )}
          </div>
          <div className="pointer-events-none absolute left-1/2 max-w-[45%] -translate-x-1/2 truncate text-[16px] font-semibold tracking-[-0.01em] text-text" data-testid="text-screen-title">{screen.title}</div>
          <div className="flex flex-1 items-center justify-end gap-1">
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setMenu(true)} aria-label="Search" data-testid="button-open-command-mobile"><Search /></Button>
            <button className="hr-tap hidden h-10 w-10 place-items-center rounded-full text-[#334155] min-[400px]:grid" onClick={togglePause} disabled={update.isPending || !profile} aria-label={paused ? "Resume agent" : "Pause agent"} data-testid="button-toggle-pause-mobile">
              {paused ? <Play size={17} /> : <Pause size={17} />}
            </button>
            <button className="hr-tap relative grid h-10 w-10 place-items-center rounded-full" onClick={() => setSheet(true)} aria-label="Account" data-testid="button-account-mobile">
              <span className="mono grid h-8 w-8 place-items-center rounded-full bg-pink-soft text-[11px] font-semibold text-[#1E2F7A]">{initials(name)}</span>
              <span className={cn("absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#F6F8FB]", statusDot)} />
            </button>
          </div>
        </div>
      </header>

      {/* Pull-to-refresh indicator */}
      <div className="pointer-events-none fixed inset-x-0 z-20 flex justify-center lg:hidden" style={{ top: "calc(env(safe-area-inset-top) + 60px)" }} aria-hidden={!refreshing}>
        {(pull > 0 || refreshing) && (
          <span className="grid h-9 w-9 place-items-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_8px_20px_-10px_rgba(15,23,42,.35)]" style={{ transform: `translateY(${refreshing ? 6 : pull * 0.5 - 20}px)`, opacity: refreshing ? 1 : Math.min(1, pull / 64) }} data-testid="ptr-indicator">
            <LoaderCircle size={18} className={cn("text-pink-deep", refreshing && "animate-spin")} style={refreshing ? undefined : { transform: `rotate(${pull * 4}deg)` }} />
          </span>
        )}
      </div>

      <motion.main
        id="main"
        tabIndex={-1}
        initial={{ opacity: 0, x: screen.back ? 28 : 0, y: screen.back ? 0 : 8 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        className="hr-main mx-auto max-w-[1180px] lg:mr-auto px-4 pt-4 md:px-8 lg:ml-[248px] lg:pb-20 lg:pt-10 xl:px-12"
      >
        <div style={pull > 0 ? { transform: `translateY(${pull * 0.35}px)` } : undefined}>{children}</div>
      </motion.main>

      <footer className="mx-auto hidden max-w-[1180px] items-center justify-between px-8 pb-10 text-[12px] text-dim lg:ml-[248px] lg:flex xl:px-12">
        <span className="flex items-center gap-2"><ShieldCheck size={14} className="text-mint" /> Never invented. Every line is grounded in your CV or confirmed by you.</span>
        <span className="flex items-center gap-4"><Link href="/privacy" className="hover:text-text" data-testid="link-footer-privacy">Privacy</Link><Link href="/terms" className="hover:text-text" data-testid="link-footer-terms">Terms</Link><span>Times in Gulf time (UTC+4)</span></span>
      </footer>

      {/* Mobile tab bar */}
      <nav className="hr-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] lg:hidden" aria-label="Mobile">
        <div className="flex h-[60px] items-stretch px-1">
          {mobileMain.map(({ href, label, short, icon: Icon, exact, count: c }) => {
            const active = isActive(href, exact);
            const n = count(c);
            return (
              <Link key={href} href={href} className={cn("hr-tap relative flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium", active ? "text-pink-deep" : "text-[#8A94A6]")} aria-current={active ? "page" : undefined} data-testid={`link-mnav-${tid(label)}`}>
                <span className={cn("relative grid h-7 w-14 place-items-center rounded-full transition-colors", active && "bg-pink-soft")}>
                  <Icon size={20} strokeWidth={active ? 2.1 : 1.7} />
                  {n > 0 && <span className="mono absolute -top-1 right-2 min-w-[17px] rounded-full border-2 border-white bg-[#E11D48] px-1 text-center text-[9.5px] font-semibold leading-[13px] text-white">{n > 99 ? "99+" : n}</span>}
                </span>
                {short ?? label}
              </Link>
            );
          })}
          <button onClick={() => setSheet(true)} className={cn("hr-tap flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium", moreActive ? "text-pink-deep" : "text-[#8A94A6]")} data-testid="button-mnav-more">
            <span className={cn("relative grid h-7 w-14 place-items-center rounded-full", moreActive && "bg-pink-soft")}>
              <MoreHorizontal size={20} strokeWidth={moreActive ? 2.1 : 1.7} />
              {count("q") > 0 && <span className="absolute -top-0.5 right-3 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#E11D48]" aria-label="Questions waiting" />}
            </span>
            More
          </button>
        </div>
      </nav>

      {/* Mobile account / more sheet: swipe down, tap outside or press Escape to close */}
      <Drawer open={sheet} onOpenChange={setSheet}>
        <DrawerContent className="max-h-[88dvh] bg-[#F8FAFC] lg:hidden" data-testid="sheet-more">
          <DrawerTitle className="sr-only">More</DrawerTitle>
          <DrawerDescription className="sr-only">Your account, agent status and other pages.</DrawerDescription>
          <div className="hr-safe-bottom overflow-y-auto px-4 pt-4">
              <div className="flex items-center gap-3 rounded-[16px] bg-white p-4">
                <span className="mono grid h-12 w-12 shrink-0 place-items-center rounded-full bg-pink-soft text-[14px] font-semibold text-[#1E2F7A]">{initials(name)}</span>
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-medium">{name}</div>
                  <div className="truncate text-[12px] text-dim">{subLine}</div>
                </div>
              </div>

              <div className="mt-3 overflow-hidden rounded-[16px] bg-white">
                <button className="hr-tap flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={togglePause} disabled={update.isPending || !profile} data-testid="button-sheet-pause">
                  <span className={cn("grid h-8 w-8 place-items-center rounded-[9px] text-white", paused ? "bg-amber" : "bg-mint")}>{paused ? <Pause size={15} /> : <Play size={15} />}</span>
                  <span className="flex-1">
                    <span className="block text-[15px]">Agent</span>
                    <span className="block text-[12px] text-dim">{statusText}</span>
                  </span>
                  <span className={cn("relative h-[30px] w-[50px] rounded-full transition-colors", paused ? "bg-[#E2E8F0]" : "bg-mint")} aria-hidden>
                    <span className={cn("absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-[left]", paused ? "left-[3px]" : "left-[23px]")} />
                  </span>
                </button>
              </div>

              <div className="mt-3 overflow-hidden rounded-[16px] bg-white">
                {mobileMore.map(({ href, label, icon: Icon, exact, count: c }, i) => {
                  const active = isActive(href, exact);
                  const n = count(c);
                  return (
                    <Link key={href} href={href} className={cn("hr-tap flex items-center gap-3 px-4 py-3", i > 0 && "border-t border-[#EEF2F6]")} data-testid={`link-mnav-${tid(label)}`}>
                      <span className={cn("grid h-8 w-8 place-items-center rounded-[9px]", active ? "bg-indigo text-white" : "bg-pink-soft text-pink-deep")}><Icon size={16} strokeWidth={1.8} /></span>
                      <span className={cn("flex-1 text-[15px]", active && "font-medium")}>{label}</span>
                      {n > 0 && <span className="mono rounded-full bg-mint-soft px-2 py-0.5 text-[10.5px] font-semibold text-[#047857]">{n}</span>}
                      <ChevronRight size={17} className="text-[#64748B]" />
                    </Link>
                  );
                })}
              </div>

              {onSignOut && (
                <div className="mt-3 overflow-hidden rounded-[16px] bg-white">
                  <button className="hr-tap flex w-full items-center justify-center gap-2 px-4 py-3.5 text-[15px] font-medium text-[#E11D48]" onClick={out} data-testid="button-sign-out-mobile"><LogOut size={16} /> Sign out</button>
                </div>
              )}
              <p className="mt-4 flex items-center justify-center gap-1.5 text-[11.5px] text-dim"><ShieldCheck size={13} className="text-mint" /> Never invents experience · GST UTC+4</p>
              <p className="mt-2 flex justify-center gap-4 pb-2 text-[11.5px] text-dim"><Link href="/privacy" data-testid="link-sheet-privacy">Privacy</Link><Link href="/terms" data-testid="link-sheet-terms">Terms</Link></p>
          </div>
        </DrawerContent>
      </Drawer>
      <CommandMenu open={menu} onOpenChange={setMenu} paused={paused} onTogglePause={togglePause} />
    </div>
  );
}
