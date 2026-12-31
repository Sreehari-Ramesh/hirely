import { CommandMenu } from "@/components/command-menu";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Kbd } from "@/components/ui/kbd";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger } from "@/components/ui/sidebar";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, GraduationCap, IdCard, BriefcaseBusiness, CheckCheck, ChevronLeft, ChevronRight, ChevronsUpDown, CircleHelp, LayoutDashboard, Link2, LoaderCircle, LogOut, Mail, Megaphone, Moon, MoreHorizontal, Pause, Play, Search, ShieldCheck, Sun, UserRound } from "lucide-react";
import { useGetDashboardSummary, useGetProfile, useUpdateProfile, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { LogoMark, useNow } from "@/components/hr";
import { cn } from "@/lib/utils";
import { countdown, initials } from "@/lib/format";
import { useRefresh, errMsg } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/lib/theme";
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

const sidebarOpen = () => !document.cookie.includes("sidebar_state=false");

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
  const { theme, toggle: toggleTheme } = useTheme();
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
  const statusDot = paused ? "bg-warn" : running ? "bg-brand hr-pulse" : "bg-ok";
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

  const themeLabel = theme === "dark" ? "Use light theme" : "Use dark theme";

  return (
    <SidebarProvider defaultOpen={sidebarOpen()} style={{ "--sidebar-width": "14.5rem", "--sidebar-width-icon": "3.25rem" } as CSSProperties}>
      <a href="#main" className="hr-skip">Skip to content</a>
      <Sidebar collapsible="icon" aria-label="Main">
        <SidebarHeader className="h-14 justify-center border-b border-line px-3 group-data-[collapsible=icon]:px-2.5">
          <Link href="/app" data-testid="link-home" className="flex items-center gap-2.5" aria-label="Hirely home">
            <LogoMark size={27} />
            <span className="font-display text-[19px] font-semibold leading-none group-data-[collapsible=icon]:hidden">Hirely</span>
          </Link>
        </SidebarHeader>
        <SidebarContent className="gap-0 py-2">
          <nav aria-label="Pages">
            {groups.map((g) => (
              <SidebarGroup key={g.title} className="px-2.5 py-1.5">
                <SidebarGroupLabel className="h-7 text-[12px] text-dim">{g.title}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-px">
                    {g.items.map(({ href, label, exact, icon: Icon, count: c }) => {
                      const active = isActive(href, exact);
                      const n = count(c);
                      return (
                        <SidebarMenuItem key={href}>
                          <SidebarMenuButton asChild isActive={active} tooltip={label} className="h-[34px] text-[13.5px]">
                            <Link href={href} data-testid={`link-nav-${tid(label)}`} aria-current={active ? "page" : undefined}>
                              <Icon className={active ? "text-brand" : "text-dim"} />
                              <span>{label}</span>
                            </Link>
                          </SidebarMenuButton>
                          {n > 0 && <SidebarMenuBadge className={cn("top-[7px] text-[12px]", c === "q" ? "bg-warn-soft !text-warn" : "bg-brand-soft !text-brand-ink")}>{n > 99 ? "99+" : n}</SidebarMenuBadge>}
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </nav>
        </SidebarContent>
        <SidebarFooter className="border-t border-line p-2.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size="lg" className="cursor-pointer gap-2.5" data-testid="button-account">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-track text-[12px] font-semibold text-foreground" data-testid="text-user-name">{initials(name)}</span>
                <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                  <span className="block truncate text-[13px] font-medium text-foreground">{name}</span>
                  {subLine && <span className="block truncate text-[12px] text-dim">{subLine}</span>}
                </span>
                <ChevronsUpDown className="text-dim group-data-[collapsible=icon]:hidden" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-56">
              <DropdownMenuLabel className="truncate text-[12.5px] font-normal text-dim">{subLine || name}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link href="/app/profile"><UserRound /> Profile & CV</Link></DropdownMenuItem>
              <DropdownMenuItem onSelect={toggleTheme}>{theme === "dark" ? <Sun /> : <Moon />} {themeLabel}</DropdownMenuItem>
              {onSignOut && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={out} data-testid="button-sign-out"><LogOut /> Sign out</DropdownMenuItem></>}
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <div className="flex min-h-[100dvh] min-w-0 flex-1 flex-col">
      {/* Desktop command bar */}
      <header className="hr-glass sticky top-0 z-30 hidden h-14 items-center gap-3 border-b border-line px-4 lg:flex">
        <SidebarTrigger className="size-8 text-dim" />
        <Button variant="outline" className="h-9 w-full max-w-[380px] justify-start bg-well font-normal text-dim" onClick={() => setMenu(true)} aria-keyshortcuts="Meta+K Control+K" data-testid="button-open-command">
          <Search /> <span className="flex-1 text-left">Search or jump to</span> <Kbd>{isMac ? "⌘" : "Ctrl"} K</Kbd>
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex h-9 items-center gap-2.5 rounded-md border border-line bg-card pl-3 pr-1 text-[13px]" data-testid="status-agent">
            <span className={cn("size-2 rounded-full", statusDot)} />
            <span>{paused ? "Agent paused" : running ? "Scanning jobs" : "Agent on"}</span>
            {loc !== "/app" && !paused && !running && summary?.scheduleEnabled !== false && summary?.nextRunAt && <span className="hidden border-l border-line pl-2.5 text-dim xl:inline" data-testid="text-next-run">Next scan <NextScan at={summary.nextRunAt} /></span>}
            <Button variant="ghost" size="icon-sm" className="size-7" onClick={togglePause} disabled={update.isPending || !profile} data-testid="button-toggle-pause" aria-label={paused ? "Resume agent" : "Pause agent"} title={paused ? "Resume agent" : "Pause agent"}>
              {paused ? <Play /> : <Pause />}
            </Button>
          </div>
          <Button variant="ghost" size="icon-sm" className="size-9" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel} data-testid="button-theme">{theme === "dark" ? <Sun /> : <Moon />}</Button>
        </div>
      </header>

      {/* Mobile app bar */}
      <header className={cn("hr-glass hr-safe-top sticky top-0 z-30 transition-[border-color] lg:hidden", scrolled ? "border-b border-line" : "border-b border-transparent")} data-testid="mobile-app-bar">
        <div className="relative flex h-[52px] items-center px-2">
          <div className="flex min-w-0 flex-1 items-center">
            {screen.back ? (
              <Link href={screen.back.href} className="hr-tap flex items-center gap-0.5 rounded-full py-2 pl-1 pr-3 text-[15px] text-brand" data-testid="button-app-back">
                <ChevronLeft size={22} strokeWidth={2} /> {screen.back.label}
              </Link>
            ) : (
              <Link href="/app" className="hr-tap grid h-10 w-10 place-items-center rounded-full" aria-label="Home" data-testid="link-home-mobile"><LogoMark size={24} /></Link>
            )}
          </div>
          <div className="pointer-events-none absolute left-1/2 max-w-[45%] -translate-x-1/2 truncate text-[16px] font-semibold tracking-[-0.01em] text-foreground" data-testid="text-screen-title">{screen.title}</div>
          <div className="flex flex-1 items-center justify-end gap-1">
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setMenu(true)} aria-label="Search" data-testid="button-open-command-mobile"><Search /></Button>
            <button className="hr-tap hidden h-10 w-10 place-items-center rounded-full text-soft min-[400px]:grid" onClick={togglePause} disabled={update.isPending || !profile} aria-label={paused ? "Resume agent" : "Pause agent"} data-testid="button-toggle-pause-mobile">
              {paused ? <Play size={17} /> : <Pause size={17} />}
            </button>
            <button className="hr-tap relative grid h-10 w-10 place-items-center rounded-full" onClick={() => setSheet(true)} aria-label="Account" data-testid="button-account-mobile">
              <span className="mono grid h-8 w-8 place-items-center rounded-full bg-brand-soft text-[12px] font-semibold text-brand-ink">{initials(name)}</span>
              <span className={cn("absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full border-2 border-line", statusDot)} />
            </button>
          </div>
        </div>
      </header>

      {/* Pull-to-refresh indicator */}
      <div className="pointer-events-none fixed inset-x-0 z-20 flex justify-center lg:hidden" style={{ top: "calc(env(safe-area-inset-top) + 60px)" }} aria-hidden={!refreshing}>
        {(pull > 0 || refreshing) && (
          <span className="grid h-9 w-9 place-items-center rounded-full border border-line bg-card shadow-(--lift)" style={{ transform: `translateY(${refreshing ? 6 : pull * 0.5 - 20}px)`, opacity: refreshing ? 1 : Math.min(1, pull / 64) }} data-testid="ptr-indicator">
            <LoaderCircle size={18} className={cn("text-brand", refreshing && "animate-spin")} style={refreshing ? undefined : { transform: `rotate(${pull * 4}deg)` }} />
          </span>
        )}
      </div>

      <main id="main" tabIndex={-1} className="hr-main mx-auto w-full max-w-[1240px] flex-1 px-4 pt-4 md:px-8 lg:pt-8">
        <div style={pull > 0 ? { transform: `translateY(${pull * 0.35}px)` } : undefined}>{children}</div>
      </main>

      <footer className="mx-auto hidden w-full max-w-[1240px] items-center justify-between border-t border-line px-8 py-5 text-[12px] text-dim lg:flex">
        <span className="flex items-center gap-2"><ShieldCheck size={14} className="text-ok" /> Every line is grounded in your CV or confirmed by you.</span>
        <span className="flex items-center gap-4"><Link href="/privacy" className="hover:text-foreground" data-testid="link-footer-privacy">Privacy</Link><Link href="/terms" className="hover:text-foreground" data-testid="link-footer-terms">Terms</Link><span>Times in Gulf time (UTC+4)</span></span>
      </footer>
      </div>

      {/* Mobile tab bar */}
      <nav className="hr-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-line lg:hidden" aria-label="Mobile">
        <div className="flex h-[60px] items-stretch px-1">
          {mobileMain.map(({ href, label, short, icon: Icon, exact, count: c }) => {
            const active = isActive(href, exact);
            const n = count(c);
            return (
              <Link key={href} href={href} className={cn("hr-tap relative flex flex-1 flex-col items-center justify-center gap-1 text-[11.5px] font-medium", active ? "text-foreground" : "text-dim")} aria-current={active ? "page" : undefined} data-testid={`link-mnav-${tid(label)}`}>
                <span className={cn("relative grid h-7 w-12 place-items-center rounded-md transition-colors", active && "bg-brand-soft text-brand")}>
                  <Icon size={20} strokeWidth={active ? 2.1 : 1.7} />
                  {n > 0 && <span className="absolute -top-1 right-0.5 min-w-[17px] rounded-full bg-destructive px-1 text-center text-[11px] font-semibold leading-[17px] text-destructive-foreground">{n > 99 ? "99+" : n}</span>}
                </span>
                {short ?? label}
              </Link>
            );
          })}
          <button onClick={() => setSheet(true)} className={cn("hr-tap flex flex-1 flex-col items-center justify-center gap-1 text-[11.5px] font-medium", moreActive ? "text-foreground" : "text-dim")} data-testid="button-mnav-more">
            <span className={cn("relative grid h-7 w-12 place-items-center rounded-md", moreActive && "bg-brand-soft text-brand")}>
              <MoreHorizontal size={20} strokeWidth={moreActive ? 2.1 : 1.7} />
              {count("q") > 0 && <span className="absolute -top-0.5 right-3 h-2.5 w-2.5 rounded-full border-2 border-card bg-destructive" role="img" aria-label="Questions waiting" />}
            </span>
            More
          </button>
        </div>
      </nav>

      {/* Mobile account / more sheet: swipe down, tap outside or press Escape to close */}
      <Drawer open={sheet} onOpenChange={setSheet}>
        <DrawerContent className="max-h-[88dvh] bg-background lg:hidden" data-testid="sheet-more">
          <DrawerTitle className="sr-only">More</DrawerTitle>
          <DrawerDescription className="sr-only">Your account, agent status and other pages.</DrawerDescription>
          <div className="hr-safe-bottom overflow-y-auto px-4 pt-4">
              <div className="flex items-center gap-3 rounded-xl border border-line bg-card p-4">
                <span className="mono grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-soft text-[14px] font-semibold text-brand-ink">{initials(name)}</span>
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-medium">{name}</div>
                  <div className="truncate text-[12px] text-dim">{subLine}</div>
                </div>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-line bg-card">
                <button className="hr-tap flex w-full items-center gap-3 px-4 py-3.5 text-left" onClick={togglePause} disabled={update.isPending || !profile} data-testid="button-sheet-pause">
                  <span className={cn("grid h-8 w-8 place-items-center rounded-md text-card", paused ? "bg-warn" : "bg-ok")}>{paused ? <Pause size={15} /> : <Play size={15} />}</span>
                  <span className="flex-1">
                    <span className="block text-[15px]">Agent</span>
                    <span className="block text-[12px] text-dim">{statusText}</span>
                  </span>
                  <span className={cn("relative h-[30px] w-[50px] rounded-full transition-colors", paused ? "bg-input" : "bg-ok-fill")} aria-hidden>
                    <span className={cn("absolute top-[3px] h-6 w-6 rounded-full bg-white transition-[left]", paused ? "left-[3px]" : "left-[23px]")} />
                  </span>
                </button>
              </div>

              <button className="hr-tap mt-3 flex w-full items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 text-left text-[15px]" onClick={toggleTheme} data-testid="button-theme-mobile">
                <span className="grid h-8 w-8 place-items-center rounded-md bg-well text-soft">{theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}</span> {themeLabel}
              </button>

              <div className="mt-3 overflow-hidden rounded-xl border border-line bg-card">
                {mobileMore.map(({ href, label, icon: Icon, exact, count: c }, i) => {
                  const active = isActive(href, exact);
                  const n = count(c);
                  return (
                    <Link key={href} href={href} className={cn("hr-tap flex items-center gap-3 px-4 py-3", i > 0 && "border-t border-line")} data-testid={`link-mnav-${tid(label)}`}>
                      <span className={cn("grid h-8 w-8 place-items-center rounded-md", active ? "bg-primary text-primary-foreground" : "bg-brand-soft text-brand")}><Icon size={16} strokeWidth={1.8} /></span>
                      <span className={cn("flex-1 text-[15px]", active && "font-medium")}>{label}</span>
                      {n > 0 && <span className="mono rounded-full bg-ok-soft px-2 py-0.5 text-[12px] font-semibold text-ok">{n}</span>}
                      <ChevronRight size={17} className="text-dim" />
                    </Link>
                  );
                })}
              </div>

              {onSignOut && (
                <div className="mt-3 overflow-hidden rounded-xl border border-line bg-card">
                  <button className="hr-tap flex w-full items-center justify-center gap-2 px-4 py-3.5 text-[15px] font-medium text-bad" onClick={out} data-testid="button-sign-out-mobile"><LogOut size={16} /> Sign out</button>
                </div>
              )}
              <p className="mt-4 flex items-center justify-center gap-1.5 text-[12px] text-dim"><ShieldCheck size={13} className="text-ok" /> Never invents experience · GST UTC+4</p>
              <p className="mt-2 flex justify-center gap-4 pb-2 text-[12px] text-dim"><Link href="/privacy" data-testid="link-sheet-privacy">Privacy</Link><Link href="/terms" data-testid="link-sheet-terms">Terms</Link></p>
          </div>
        </DrawerContent>
      </Drawer>
      <CommandMenu open={menu} onOpenChange={setMenu} paused={paused} onTogglePause={togglePause} />
    </SidebarProvider>
  );
}

/** Ticks on its own, so the shell does not redraw every second. */
function NextScan({ at }: { at: string }) {
  return <span className="readout text-foreground">{countdown(at, useNow())}</span>;
}
