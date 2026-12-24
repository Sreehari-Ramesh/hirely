import { useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkFailed, ClerkLoaded, ClerkLoading, ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
import { configuredPublishableKey } from "@workspace/clerk-publishable-key";
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from "wouter";
import { useGetProfile } from "@workspace/api-client-react";
import { ErrorBoundary } from "@/components/error-boundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppShell } from "@/components/app-shell";
import { LogoMark, Skel, Wordmark } from "@/components/hr";
import Landing from "@/pages/landing";
import Onboarding from "@/pages/onboarding";
import Today from "@/pages/today";
import Approvals from "@/pages/approvals";
import MatchDetailPage from "@/pages/match-detail";
import Pending from "@/pages/pending";
import Applications from "@/pages/applications";
import JobsPage from "@/pages/jobs";
import Connections from "@/pages/connections";
import ProfilePage from "@/pages/profile";
import Outreach from "@/pages/outreach";
import Insights from "@/pages/insights";
import DraftsPage from "@/pages/drafts";
import FixturesPage from "@/pages/fixtures";
import InterviewCoach from "@/pages/interview-coach";
import PortfolioVitae from "@/pages/portfolio-vitae";
import PublicPortfolio from "@/pages/public-portfolio";
import { PrivacyPage, TermsPage } from "@/pages/legal";
import { Button } from "@/components/ui/button";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: true } } });

const clerkPubKey = configuredPublishableKey(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/hirely-emblem.png`,
    socialButtonsVariant: "blockButton" as const,
  },
  variables: {
    colorPrimary: "#2B50E8",
    colorPrimaryForeground: "#FFFFFF",
    colorForeground: "#0F172A",
    colorMutedForeground: "#5B6577",
    colorDanger: "#E11D48",
    colorSuccess: "#059669",
    colorBackground: "#FFFFFF",
    colorInput: "#FFFFFF",
    colorInputForeground: "#0F172A",
    colorNeutral: "#0F172A",
    fontFamily: "'Geist', 'Inter', ui-sans-serif, system-ui, sans-serif",
    borderRadius: "10px",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-[16px] w-[440px] max-w-full max-md:w-full overflow-hidden border border-[#E2E8F0] shadow-[0_24px_60px_-30px_rgba(15,23,42,0.28)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none px-6 pt-7 md:px-8 md:pt-8",
    footer: "!shadow-none !border-0 !bg-[#F8FAFC] !bg-none !rounded-none",
    headerTitle: "!text-[#0F172A] !text-[22px] !font-semibold !tracking-[-0.02em]",
    headerSubtitle: "!text-[#5B6577] !text-[13px]",
    socialButtonsBlockButtonText: "!text-[#0F172A] !font-medium",
    formFieldLabel: "!text-[#334155] !text-[13px] !font-medium",
    footerActionLink: "!text-[#2B50E8] !font-medium",
    footerActionText: "!text-[#5B6577]",
    dividerText: "!text-[#8A94A6]",
    identityPreviewEditButton: "!text-[#2B50E8]",
    formFieldSuccessText: "!text-[#059669]",
    alertText: "!text-[#0F172A]",
    logoBox: "!h-11 flex justify-center",
    logoImage: "!h-11 !w-11",
    socialButtonsBlockButton: "!bg-white !border !border-[#CBD5E1] !rounded-[10px] !h-11",
    formButtonPrimary: "!bg-[#2B50E8] !text-white !rounded-[10px] !h-11 !text-[14px] !font-semibold !normal-case !shadow-none !border-0",
    formFieldInput: "!bg-white !border !border-[#CBD5E1] !text-[#0F172A] !rounded-[10px] !h-11",
    footerAction: "!bg-transparent !py-4 justify-center",
    dividerLine: "!bg-[#EEF2F6]",
    alert: "!bg-[#FFF4F3] !border !border-[#FFD5D3] !rounded-[12px]",
    otpCodeFieldInput: "!bg-white !border !border-[#CBD5E1] !text-[#0F172A]",
    formFieldRow: "!mb-1",
    main: "!gap-5",
  },
};

function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="hr-safe-top relative flex min-h-[100dvh] flex-col items-center px-4 pb-[calc(env(safe-area-inset-bottom)+32px)] pt-4 md:pb-12 md:pt-6">
      <a href={basePath || "/"} className="mb-6 mt-2 self-center md:mb-14 md:mt-0" data-testid="link-auth-home"><Wordmark /></a>
      <div className="relative w-full max-w-[440px]">{children}</div>
      <div className="mt-6 flex max-w-md flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center text-[12.5px] text-dim md:mt-8">
        {["Never invents experience", "Auto-send off by default", "Scans 09:00 & 18:00 GST"].map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />{t}</span>
        ))}
      </div>
      <p className="mt-4 max-w-sm text-center text-[12.5px] text-dim">Hirely only writes what your CV or you can back up.</p>
      <p className="mt-2 text-center text-[12px] text-dim">By continuing you agree to the <a href={`${basePath}/terms`} className="underline hover:text-text" data-testid="link-auth-terms">Terms</a> and <a href={`${basePath}/privacy`} className="underline hover:text-text" data-testid="link-auth-privacy">Privacy notice</a>.</p>
    </div>
  );
}

function SignInPage() {
  return (
    <AuthFrame>
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </AuthFrame>
  );
}

function SignUpPage() {
  return (
    <AuthFrame>
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </AuthFrame>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);

  return null;
}

function BootScreen() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-5" data-testid="boot-screen">
      <LogoMark size={40} className="hr-pulse" />
      <Skel className="h-1.5 w-40" />
    </div>
  );
}

function ClerkStatusScreen({
  title,
  detail,
  reload = false,
  testId,
  children,
}: {
  title: string;
  detail: string;
  reload?: boolean;
  testId: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-6 text-center" data-testid={testId}>
      <LogoMark size={40} />
      <h1 className="text-[22px] text-text">{title}</h1>
      <p className="max-w-sm text-[14px] leading-6 text-dim">{detail}</p>
      {reload ? (
        <Button variant="dark" onClick={() => window.location.reload()}>
          Reload
        </Button>
      ) : null}
      {children}
    </div>
  );
}

function PublicRoutes() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Switch>
          <Route path="/" component={Landing} />
          <Route path="/fixtures" component={FixturesPage} />
          <Route path="/p/:slug" component={PublicPortfolio} />
          <Route path="/privacy" component={PrivacyPage} />
          <Route path="/terms" component={TermsPage} />
          <Route path="/sign-in/*?" component={SignInUnavailable} />
          <Route path="/sign-up/*?" component={SignInUnavailable} />
          <Route component={SignInUnavailable} />
        </Switch>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function SignInUnavailable() {
  return (
    <ClerkStatusScreen
      title="Sign-in is not configured"
      detail="This build has no Clerk publishable key, so sign-in cannot start. The labeled fixture is separate and is not a customer session."
      testId="clerk-missing-key"
    >
      <Button asChild><a href="/fixtures">Open the labeled test fixture</a></Button>
    </ClerkStatusScreen>
  );
}

/** Signed-in: route to /onboarding or /app based on profile. */
function SignedInHome() {
  const { data, isLoading, isError } = useGetProfile();
  if (isLoading) return <BootScreen />;
  if (isError || !data) return <Redirect to="/app" />;
  return <Redirect to={data.onboardingComplete ? "/app" : "/onboarding"} />;
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <SignedInHome />
      </Show>
      <Show when="signed-out">
        <Landing />
      </Show>
    </>
  );
}

function OnboardingGate() {
  return (
    <>
      <Show when="signed-in">
        <Onboarding />
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function AppGateInner({ page: Page }: { page: ComponentType }) {
  const { data, isLoading } = useGetProfile();
  if (isLoading) return <BootScreen />;
  if (data && !data.onboardingComplete) return <Redirect to="/onboarding" />;
  return (
    <AppShell>
      <Page />
    </AppShell>
  );
}

function protect(Page: ComponentType) {
  return function Protected() {
    return (
      <>
        <Show when="signed-in">
          <AppGateInner page={Page} />
        </Show>
        <Show when="signed-out">
          <Redirect to="/" />
        </Show>
      </>
    );
  };
}

const TodayRoute = protect(Today);
const ApprovalsRoute = protect(Approvals);
const MatchRoute = protect(MatchDetailPage);
const PendingRoute = protect(Pending);
const JobsRoute = protect(JobsPage);
const ApplicationsRoute = protect(Applications);
const ConnectionsRoute = protect(Connections);
const ProfileRoute = protect(ProfilePage);
const OutreachRoute = protect(Outreach);
const InsightsRoute = protect(Insights);
const DraftsRoute = protect(DraftsPage);
const InterviewCoachRoute = protect(InterviewCoach);
const PortfolioVitaeRoute = protect(PortfolioVitae);

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ClerkProviderWithRoutes({ publishableKey }: { publishableKey: string }) {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome back",
            subtitle: "Hirely kept working while you were away",
          },
        },
        signUp: {
          start: {
            title: "Start your hunt",
            subtitle: "Set up Hirely, your truthful UAE career companion, in five minutes",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <ClerkLoading>
        <BootScreen />
      </ClerkLoading>
      <ClerkFailed>
        <ClerkStatusScreen
          title="Sign-in could not load"
          detail="Clerk did not finish loading. Reload the page. If this keeps happening, the publishable key or this host is not accepted by the Clerk instance."
          reload
          testId="clerk-load-error"
        />
      </ClerkFailed>
      <ClerkLoaded>
        <QueryClientProvider client={queryClient}>
          <ClerkQueryClientCacheInvalidator />
          <TooltipProvider>
            <RoutedErrorBoundary>
              <Switch>
                <Route path="/" component={HomeRedirect} />
                <Route path="/fixtures" component={FixturesPage} />
                <Route path="/p/:slug" component={PublicPortfolio} />
                <Route path="/privacy" component={PrivacyPage} />
                <Route path="/terms" component={TermsPage} />
                <Route path="/sign-in/*?" component={SignInPage} />
                <Route path="/sign-up/*?" component={SignUpPage} />
                <Route path="/onboarding" component={OnboardingGate} />
                <Route path="/app" component={TodayRoute} />
                <Route path="/app/jobs" component={JobsRoute} />
                <Route path="/app/approvals" component={ApprovalsRoute} />
                <Route path="/app/matches/:id" component={MatchRoute} />
                <Route path="/app/pending" component={PendingRoute} />
                <Route path="/app/applications" component={ApplicationsRoute} />
                <Route path="/app/outreach" component={OutreachRoute} />
                <Route path="/app/insights" component={InsightsRoute} />
                <Route path="/app/drafts" component={DraftsRoute} />
                <Route path="/app/connections" component={ConnectionsRoute} />
                <Route path="/app/profile" component={ProfileRoute} />
                <Route path="/interview-coach" component={InterviewCoachRoute} />
                <Route path="/portfolio-vitae" component={PortfolioVitaeRoute} />
                <Route component={NotFound} />
              </Switch>
            </RoutedErrorBoundary>
            <Toaster />
          </TooltipProvider>
        </QueryClientProvider>
      </ClerkLoaded>
    </ClerkProvider>
  );
}

function LocalPage({ page: Page }: { page: ComponentType }) {
  return <AppGateInner page={Page} />;
}

/** Owner preview on this machine only. It is off unless the web build sets VITE_LOCAL_PREVIEW=1. */
function LocalPreviewRoutes() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RoutedErrorBoundary>
          <Switch>
            <Route path="/" component={SignedInHome} />
            <Route path="/app" component={() => <LocalPage page={Today} />} />
            <Route path="/app/jobs" component={() => <LocalPage page={JobsPage} />} />
            <Route path="/app/approvals" component={() => <LocalPage page={Approvals} />} />
            <Route path="/app/matches/:id" component={() => <LocalPage page={MatchDetailPage} />} />
            <Route path="/app/pending" component={() => <LocalPage page={Pending} />} />
            <Route path="/app/applications" component={() => <LocalPage page={Applications} />} />
            <Route path="/app/outreach" component={() => <LocalPage page={Outreach} />} />
            <Route path="/app/insights" component={() => <LocalPage page={Insights} />} />
            <Route path="/app/drafts" component={() => <LocalPage page={DraftsPage} />} />
            <Route path="/app/connections" component={() => <LocalPage page={Connections} />} />
            <Route path="/app/profile" component={() => <LocalPage page={ProfilePage} />} />
            <Route path="/interview-coach" component={() => <LocalPage page={InterviewCoach} />} />
            <Route path="/portfolio-vitae" component={() => <LocalPage page={PortfolioVitae} />} />
            <Route path="/p/:slug" component={PublicPortfolio} />
            <Route path="/privacy" component={PrivacyPage} />
            <Route path="/terms" component={TermsPage} />

            <Route component={NotFound} />
          </Switch>
        </RoutedErrorBoundary>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function App() {
  const localPreview = import.meta.env.VITE_LOCAL_PREVIEW === "1";
  return (
    <WouterRouter base={basePath}>
      {localPreview ? (
        <LocalPreviewRoutes />
      ) : clerkPubKey ? (
        <ErrorBoundary
          FallbackComponent={() => (
            <ClerkStatusScreen
              title="Sign-in could not load"
              detail="Clerk rejected the publishable key in this build. Use the key from the Clerk dashboard, unchanged, and allow this host there."
              reload
              testId="clerk-load-error"
            />
          )}
        >
          <ClerkProviderWithRoutes publishableKey={clerkPubKey} />
        </ErrorBoundary>
      ) : (
        <PublicRoutes />
      )}
    </WouterRouter>
  );
}

export default App;
