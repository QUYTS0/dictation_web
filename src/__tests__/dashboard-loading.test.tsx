/**
 * The Dashboard while it loads (.claude/dashboard-polish-plan.md, phase A):
 * placeholders in the shape of the cards instead of "Loading…" text, the
 * header's and the recap's place kept, and nothing unknown shown as a value.
 * (That the sizes match is measured in a browser; jsdom has no layout.)
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";

let auth: { user: User | null; loading: boolean };
jest.mock("@/context/auth", () => ({ useAuth: () => ({ ...auth, openAuthModal: jest.fn(), signOut: jest.fn() }) }));
jest.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});
jest.mock("@/components/AppFooter", () => ({ __esModule: true, default: () => null }));

import AppHeader from "@/components/AppHeader";
import { NeedsAttentionCard } from "@/app/dashboard/components/NeedsAttentionCard";
import { TodayPlan } from "@/app/dashboard/components/TodayPlan";
import { WeeklyRecapPending } from "@/app/dashboard/components/WeeklyRecapBanner";
import DashboardPage from "@/app/dashboard/page";
import { claimWeeklyRecap, recapExpected } from "@/lib/dashboard/celebrations";
import type { TodayRow } from "@/lib/dashboard/today";

const USER = { id: "user-1", email: "learner@example.test" } as User;
const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;
let calls: string[];
/** url prefix → answer (or 404); anything else never answers (still loading). */
let answers: Record<string, unknown>;

beforeEach(() => {
  auth = { user: USER, loading: false };
  calls = [];
  answers = {};
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.matchMedia = jest.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
  global.fetch = jest.fn((input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const key = Object.keys(answers).find((k) => url.startsWith(k));
    if (!key) return new Promise<Response>(() => {});
    return Promise.resolve(answers[key] === 404 ? json({}, 404) : json(answers[key]));
  }) as typeof fetch;
});

const withClient = (ui: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
);

describe("the page", () => {
  it.each([
    ["the session is loading", { user: null, loading: true }],
    ["every request is pending", { user: USER, loading: false }],
  ])("%s → placeholders for every card, no 'Loading…' text, no numbers", (_name, state) => {
    auth = state;
    render(withClient(<DashboardPage />));
    const labels = ["your dashboard", "continue learning", "your league", "review cards", "your progress", "your mistakes", "achievements"];
    for (const label of labels) expect(screen.getByLabelText(`Loading ${label}`)).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Loading…")).toBeNull();
    for (const label of labels) expect(screen.getByLabelText(`Loading ${label}`).textContent).toBe("");
  });

  it("a guest gets the sign-in card, with no placeholder left", () => {
    auth = { user: null, loading: false };
    render(withClient(<DashboardPage />));
    expect(within(screen.getByRole("main")).getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(document.querySelector("[aria-busy]")).toBeNull();
  });
});

describe("the header keeps its actions' place", () => {
  const pulses = (container: HTMLElement) => container.querySelectorAll('header [class*="animate-pulse"]').length;

  it("session loading: streak, XP and account placeholders; New video is in its place but can't be reached", () => {
    auth = { user: null, loading: true };
    const { container } = render(withClient(<AppHeader active="dashboard" />));
    expect(pulses(container)).toBe(3);
    expect(container.querySelector('[aria-label="New video"]')).toHaveClass("invisible");
    expect(screen.queryByTestId("header-streak")).toBeNull();
  });

  it("signed in: the pills replace their placeholders; an unavailable XP leaves none behind", async () => {
    answers = { "/api/streak": { streakDays: 4 }, "/api/xp": 404 };
    const { container } = render(withClient(<AppHeader active="dashboard" />));
    expect(await screen.findByTestId("header-streak")).toBeInTheDocument();
    await waitFor(() => expect(pulses(container)).toBe(0));
    expect(screen.queryByTestId("header-xp")).toBeNull();
    expect(screen.getByRole("button", { name: "New video" })).not.toHaveClass("invisible");
  });

  it("a guest: no placeholders, no New video", () => {
    auth = { user: null, loading: false };
    const { container } = render(withClient(<AppHeader active="dashboard" />));
    expect(pulses(container)).toBe(0);
    expect(container.querySelector('[aria-label="New video"]')).toBeNull();
  });
});

describe("the Today list keeps the place of rows still unknown", () => {
  const plan = (rows: TodayRow[], pending: boolean) => (
    <TodayPlan
      week={undefined}
      weekPending={pending}
      rows={rows}
      pending={pending}
      allDone={false}
      highlightFirst={false}
      onChangeGoal={jest.fn()}
      changeGoalRef={null}
      onJump={jest.fn()}
      onStartNewVideo={jest.fn()}
    />
  );
  const known: TodayRow[] = [{ kind: "words", done: false, headline: "2 words are due" }];

  it("three lines while pending, the known rows first; none kept once everything answered", () => {
    const { rerender } = render(plan([], true));
    expect(screen.getAllByTestId("today-row-pending")).toHaveLength(3);
    rerender(plan(known, true));
    expect(screen.getAllByTestId("today-row-pending")).toHaveLength(2);
    expect(screen.getAllByRole("listitem")).toHaveLength(1); // blank lines aren't announced
    rerender(plan(known, false));
    expect(screen.queryByTestId("today-row-pending")).toBeNull();
  });
});

describe("the weekly recap's place", () => {
  const NOW = new Date("2026-12-02T05:00:00Z"); // Wed; the league week began Mon 30 Nov UTC

  it("recapExpected only reads: expected until this week is claimed, and again next week", () => {
    expect(recapExpected("user-1", NOW)).toBe(true);
    expect(window.localStorage.length).toBe(0);
    claimWeeklyRecap("user-1", "2026-11-30");
    expect(recapExpected("user-1", NOW)).toBe(false);
    expect(recapExpected("user-2", NOW)).toBe(true);
    expect(recapExpected("user-1", new Date("2026-12-06T23:59:59Z"))).toBe(false); // Sunday, same week
    expect(recapExpected("user-1", new Date("2026-12-07T00:00:00Z"))).toBe(true);
  });

  it("kept only while this week's recap may still show", () => {
    const first = render(<WeeklyRecapPending userId="user-1" />);
    expect(screen.getByTestId("weekly-recap-pending")).toHaveAttribute("aria-hidden", "true");
    first.unmount();
    const midnight = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
    const monday = new Date(midnight - ((new Date(midnight).getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
    claimWeeklyRecap("user-1", monday);
    render(<WeeklyRecapPending userId="user-1" />);
    expect(screen.queryByTestId("weekly-recap-pending")).toBeNull();
  });
});

describe("Needs attention", () => {
  const PATTERNS = [
    { errorType: "wrong_form" as const, count: 5, percentage: 62 },
    { errorType: "missing_word" as const, count: 3, percentage: 38 },
  ];
  const EXAMPLE = { attemptId: "a", expectedText: "right", userText: "wrong", createdAt: "2026-11-30T00:00:00Z", videoId: null, videoTitle: null, explanation: null };
  const requested = () => calls.filter((c) => c.startsWith("/api/dashboard/mistake-example")).map((c) => c.split("=")[1]);

  it("pointing at a type reads its example ahead; choosing it then shows it at once, with no second request", async () => {
    answers = { "/api/dashboard/mistake-example": { example: null } };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } }); // the app's staleTime
    render(
      <QueryClientProvider client={client}>
        <NeedsAttentionCard userId="user-1" patterns={PATTERNS} loading={false} />
      </QueryClientProvider>
    );
    await screen.findByText("No example to show for this type yet.");
    expect(requested()).toEqual(["wrong_form"]);
    const missing = screen.getByRole("button", { name: /^Missing word/ });
    await act(async () => void fireEvent.pointerEnter(missing));
    expect(requested()).toEqual(["wrong_form", "missing_word"]);
    await act(async () => void fireEvent.click(missing));
    expect(requested()).toHaveLength(2);
    expect(screen.queryByLabelText("Loading an example")).toBeNull();
  });

  it("while a new example loads the panel keeps its height, and the old example is gone", async () => {
    answers = { "/api/dashboard/mistake-example?errorType=wrong_form": { example: EXAMPLE } };
    render(withClient(<NeedsAttentionCard userId="user-1" patterns={PATTERNS} loading={false} />));
    await screen.findByTestId("mistake-example");
    const panel = screen.getByTestId("mistake-example-panel");
    Object.defineProperty(panel, "offsetHeight", { value: 277 });
    expect(panel.style.minHeight).toBe("");
    fireEvent.click(screen.getByRole("button", { name: /^Missing word/ }));
    expect(screen.getByLabelText("Loading an example")).toBeInTheDocument();
    expect(panel.style.minHeight).toBe("277px");
    expect(screen.queryByTestId("mistake-example")).toBeNull();
  });
});
