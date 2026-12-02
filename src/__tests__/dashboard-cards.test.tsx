/**
 * The cards (.claude/dashboard-polish-plan.md, phase D): rings and a labelled
 * 7-day chart in Learning performance, the Continue card's sharper thumbnail
 * with its fallback, medals in the trophy case, the league's podium and
 * aligned rows, and the practice bar's color. Same numbers as before: only
 * how they are shown changes. (Sizes and fit are checked in a browser.)
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AchievementTrack } from "@/lib/types/achievements";
import type { DashboardSummary, DashboardWeek, LibraryItem } from "@/lib/types/learning";
import type { LeagueWeekRow } from "@/lib/types/leaderboard";

jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});

import { AchievementsCase } from "@/app/dashboard/components/AchievementsCase";
import { ContinueLearningCard } from "@/app/dashboard/components/ContinueLearningCard";
import { LearningPerformance } from "@/app/dashboard/components/LearningPerformance";
import { NeedsAttentionCard } from "@/app/dashboard/components/NeedsAttentionCard";
import { TodayTarget } from "@/app/dashboard/components/TodayTarget";
import { LeagueAllTimeRows, LeagueWeekRows } from "@/components/league/LeagueRows";

const withClient = (ui: React.ReactNode) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>;

beforeEach(() => {
  global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
});

// ---------------------------------------------------------------- Learning performance

const summaryOf = (over: Partial<DashboardSummary> = {}): DashboardSummary => ({
  completedVideos: 3,
  legacyCompletedVideos: 0,
  inProgressVideos: 2,
  listenedThroughVideos: 1,
  libraryVideos: 6,
  sentenceAccuracy: { correct: 182, practiced: 231, excludedUnverified: 0 },
  shadowing: {
    takes: 10,
    practicedSentences: 8,
    attemptedSentences: 8,
    azure: { evaluatedSentences: 40, pronunciation: 82.4, accuracy: null, completeness: null, fluency: null, prosody: null },
    wordMatch: { evaluatedSentences: 0, accuracy: null, completeness: null },
  },
  activeTime: { activeSec: 41230, trackedSince: "2026-09-30T00:00:00Z", sessionCount: 37 },
  vocabularyCount: 12,
  streakDays: 4,
  streakTimeZone: "UTC",
  streakToday: "2026-12-02",
  streakActiveToday: true,
  streakIncludesUtcFallback: false,
  recentVocabulary: [],
  ...over,
});
// Wed 2 Dec is today; the last 7 days are Thu 26 Nov … Wed 2 Dec.
const WEEK: DashboardWeek = {
  timeZone: "UTC",
  today: "2026-12-02",
  weekStart: "2026-11-30",
  goalMinutes: 20,
  goalIsDefault: false,
  days: [
    { date: "2026-11-26", practiced: true, activeSec: 1800 },
    { date: "2026-11-30", practiced: true, activeSec: 3900 },
    { date: "2026-12-02", practiced: true, activeSec: 720 },
  ],
};
const ring = (card: HTMLElement) => card.querySelector('[data-testid="metric-ring"] circle:nth-child(2)') as SVGCircleElement | null;

describe("Learning performance", () => {
  it("accuracy and pronunciation: the number beside a ring of the same value (decorative)", () => {
    render(<LearningPerformance summary={summaryOf()} week={WEEK} />);
    const accuracy = screen.getByTestId("progress-accuracy");
    expect(accuracy).toHaveTextContent("79%");
    expect(within(accuracy).getByTestId("metric-ring")).toHaveAttribute("aria-hidden", "true");
    expect(ring(accuracy)!.style.strokeDashoffset).toBe("21");
    expect(ring(accuracy)).toHaveAttribute("pathLength", "100");
    expect(parseFloat(ring(screen.getByTestId("progress-pronunciation"))!.style.strokeDashoffset)).toBeCloseTo(17.6, 5);
    expect(within(screen.getByTestId("progress-active")).queryByTestId("metric-ring")).toBeNull();
  });

  it("no value, no ring: never an empty ring that could read as 0", () => {
    render(
      <LearningPerformance
        summary={summaryOf({
          sentenceAccuracy: { correct: 0, practiced: 0, excludedUnverified: 0 },
          shadowing: { ...summaryOf().shadowing, azure: { ...summaryOf().shadowing.azure, evaluatedSentences: 0, pronunciation: null } },
        })}
      />
    );
    for (const key of ["accuracy", "pronunciation"]) {
      expect(screen.getByTestId(`progress-${key}`)).toHaveTextContent("—");
      expect(within(screen.getByTestId(`progress-${key}`)).queryByTestId("metric-ring")).toBeNull();
    }
  });

  it("the 7-day chart writes each day's minutes and weekday, today last; one image for screen readers", () => {
    render(<LearningPerformance summary={summaryOf()} week={WEEK} />);
    const chart = screen.getByTestId("progress-week-bars");
    const image = within(chart).getByRole("img");
    expect(image.textContent).toBe("30mT—F—S—S1h05M—T12mW"); // Thu … Wed: minutes, then the weekday
    expect(image.getAttribute("aria-label")).toMatch(/^Active practice, last 7 days: .*1 h 5 min.*12 min$/);
    expect(chart.querySelectorAll("button, a, [tabindex]")).toHaveLength(0); // no extra Tab stops
    expect(chart.querySelector("[title]")).toBeNull(); // labels, not hover tooltips
  });

  it("the video counts sit with the section heading, not inside a card", () => {
    render(<LearningPerformance summary={summaryOf()} week={WEEK} />);
    const videos = screen.getByTestId("progress-videos");
    expect(videos).toHaveTextContent("2 videos in progress · 1 listened through · 3 completed");
    expect(screen.getByTestId("progress-active")).not.toContainElement(videos);
  });
});

// ---------------------------------------------------------------- the practice bar

describe("Today's practice bar", () => {
  const week = (activeSec: number): DashboardWeek => ({ ...WEEK, days: [{ date: "2026-12-02", practiced: true, activeSec }] });
  const fill = () => screen.getByTestId("today-target").querySelector(".animate-progress-fill");

  it("amber like its minutes until the goal is met, then teal", () => {
    const { rerender } = render(<TodayTarget week={week(720)} />);
    expect(fill()).toHaveClass("bg-reward");
    rerender(<TodayTarget week={week(1200)} />);
    expect(fill()).toHaveClass("bg-success");
  });
});

// ---------------------------------------------------------------- Continue card

const ITEM: LibraryItem = {
  videoId: "vid1",
  title: "How a wound heals itself",
  addedAt: "2026-11-20T00:00:00Z",
  lastActivityAt: "2026-12-01T00:00:00Z",
  lastMode: "dictation",
  state: "in_progress",
  hasCompletedRound: false,
  hasLegacyCompletion: false,
  completedRoundCount: 0,
  round: {
    roundId: "r1",
    status: "active",
    provenance: "current",
    roundNumber: 2,
    transcriptId: "t",
    startedAt: "2026-11-20T00:00:00Z",
    completedAt: null,
    currentSegmentIndex: 12,
    progress: {
      requiredSentenceCount: 58,
      coveredSentences: { dictation: 24, shadowing: 9, overall: 26 },
      coverage: { dictation: 0.41, shadowing: 0.16, overall: 0.45 },
      attemptCount: 24,
      sentenceAccuracy: { correct: 24, practiced: 24, percent: null },
    },
  },
  listening: { transcriptId: "t", coverageRatio: 0.72, listenedThrough: false, lastPositionSec: null, hasHistory: true, historyOnOtherRevision: false },
} as LibraryItem;

describe("the Continue card's thumbnail", () => {
  const img = () => screen.getByTestId("continue-thumbnail") as HTMLImageElement;
  const load = (naturalWidth: number) => {
    Object.defineProperty(img(), "naturalWidth", { value: naturalWidth, configurable: true });
    fireEvent.load(img());
  };

  it("asks for the 1280px image; hidden until it has loaded, then shown", () => {
    render(<ContinueLearningCard item={ITEM} />);
    expect(img().src).toBe("https://img.youtube.com/vi/vid1/maxresdefault.jpg");
    expect(img()).toHaveClass("opacity-0");
    load(1280);
    expect(img()).toHaveClass("opacity-100");
    expect(img()).toHaveAttribute("data-loaded", "true");
  });

  it("YouTube's 120px placeholder (no large image for this video) → the 480px one", () => {
    render(<ContinueLearningCard item={ITEM} />);
    load(120);
    expect(img().src).toBe("https://img.youtube.com/vi/vid1/hqdefault.jpg");
    expect(img()).toHaveClass("opacity-0");
    load(480);
    expect(img()).toHaveClass("opacity-100");
  });

  it("an error → the 480px one; that failing too leaves the dark frame, never a broken image", () => {
    render(<ContinueLearningCard item={ITEM} />);
    fireEvent.error(img());
    expect(img().src).toBe("https://img.youtube.com/vi/vid1/hqdefault.jpg");
    fireEvent.error(img());
    expect(img().src).toBe("https://img.youtube.com/vi/vid1/hqdefault.jpg");
    expect(img()).toHaveClass("opacity-0");
  });

  it("the mode is the one badge on the picture; the round is named once, in the progress panel", () => {
    render(<ContinueLearningCard item={ITEM} />);
    const card = screen.getByTestId("continue-card-vid1");
    expect(card.textContent!.match(/Round 2/g)).toEqual(["Round 2"]);
    expect(card).toHaveTextContent("Round 2 progress");
  });
});

// ---------------------------------------------------------------- Needs attention

it("Needs attention: 'Review … mistakes' is a secondary button (Continue learning is the strong one)", () => {
  render(withClient(<NeedsAttentionCard userId="user-1" patterns={[{ errorType: "wrong_form", count: 3, percentage: 100 }]} loading={false} />));
  const link = screen.getByRole("link", { name: /Review wrong form mistakes/ });
  expect(link).toHaveClass("bg-primary-50", "text-primary-700");
  expect(link).not.toHaveClass("bg-primary-600");
});

// ---------------------------------------------------------------- trophy case

describe("the trophy case's medals", () => {
  const tiers = (unlocked: number) => [3, 7, 14, 30].map((threshold, i) => ({ tier: (i + 1) as 1 | 2 | 3 | 4, threshold, unlockedAt: i < unlocked ? "2026-11-20T00:00:00Z" : null }));
  const TRACKS: AchievementTrack[] = [
    { track: "flame_keeper", value: 9, tiers: tiers(2) },
    { track: "lexicon", value: 1, tiers: tiers(0) },
    { track: "immersion", value: 40, tiers: tiers(4) },
  ];
  const medal = (track: string) => screen.getByTestId(`achievement-${track}`).querySelector("[data-medal]")!;

  it("in the highest unlocked tier's color; locked: dashed, with a lock; no notification-like dot", () => {
    render(<AchievementsCase tracks={TRACKS} />);
    expect(medal("flame_keeper")).toHaveAttribute("data-medal", "2");
    expect(medal("flame_keeper")).toHaveClass("bg-silver");
    expect(medal("immersion")).toHaveClass("bg-diamond");
    expect(medal("lexicon")).toHaveAttribute("data-medal", "locked");
    expect(medal("lexicon")).toHaveClass("border-dashed");
    expect(medal("lexicon").querySelector("svg.lucide-lock")).not.toBeNull();
    expect(document.querySelector(".bg-success.rounded-full")).toBeNull();
  });

  it("names and progress are unchanged; the detail dialog shows the same medal", () => {
    render(<AchievementsCase tracks={TRACKS} />);
    const tile = screen.getByRole("button", { name: "Flame Keeper: Silver, 9 days of 14 days for Gold" });
    fireEvent.click(tile);
    expect(within(screen.getByRole("dialog", { name: "Flame Keeper" })).getByText("Flame Keeper").closest("div")!.parentElement!.querySelector("[data-medal]")).toHaveAttribute(
      "data-medal",
      "2"
    );
  });
});

// ---------------------------------------------------------------- league rows

describe("league rows", () => {
  const row = (rank: number, over: Partial<LeagueWeekRow> = {}): LeagueWeekRow => ({
    rank,
    memberKey: `m${rank}`,
    name: `Learner ${rank}`,
    initials: `L${rank}`,
    weekXp: 1000 - rank * 50,
    streakDays: 2,
    kudos: 7, // not a rank shown here
    youGaveKudos: false,
    isYou: false,
    zone: rank <= 3 ? "promotion" : rank >= 10 ? "demotion" : "safe",
    ...over,
  });
  const ROWS = [row(1), row(2), row(3), row(4, { isYou: true }), row(5), row(10)];

  it("every row has the same 4px left edge, colored only for a zone, so the ranks line up", () => {
    render(withClient(<LeagueWeekRows rows={ROWS} userId="user-1" showZones />));
    for (const r of [1, 2, 3, 4, 5, 10]) expect(screen.getByTestId(`league-row-${r}`)).toHaveClass("border-l-4");
    expect(screen.getByTestId("league-row-1")).toHaveClass("border-l-success");
    expect(screen.getByTestId("league-row-10")).toHaveClass("border-l-danger");
    expect(screen.getByTestId("league-row-5")).toHaveClass("border-transparent");
  });

  it("your own kudos count is padded like the others' buttons", () => {
    render(withClient(<LeagueWeekRows rows={ROWS} userId="user-1" />));
    expect(screen.getByLabelText("7 kudos")).toHaveClass("px-1.5", "py-1");
    expect(screen.getByTestId("kudos-1")).toHaveClass("px-1.5", "py-1");
  });

  it("a medal for the top three (the number stays as text), plain numbers after", () => {
    render(withClient(<LeagueWeekRows rows={ROWS} userId="user-1" />));
    const rank = (r: number) => within(screen.getByTestId(`league-row-${r}`)).getByText(String(r));
    expect([1, 2, 3].map((r) => rank(r).getAttribute("data-podium"))).toEqual(["1", "2", "3"]);
    expect(rank(1)).toHaveClass("bg-gold");
    expect(rank(4)).not.toHaveAttribute("data-podium");
  });

  it("initials are tinted from the name — the same name always the same tint; yours stays indigo", () => {
    const tint = (el: Element) => [...el.classList].find((c) => /^bg-/.test(c));
    const { unmount } = render(withClient(<LeagueWeekRows rows={ROWS} userId="user-1" />));
    const first = tint(within(screen.getByTestId("league-row-2")).getByText("L2"));
    expect(within(screen.getByTestId("league-row-4")).getByText("L4")).toHaveClass("bg-primary-600");
    unmount();
    render(<LeagueAllTimeRows rows={[{ rank: 7, name: "Learner 2", initials: "L2", totalXp: 10, isYou: false }]} you={null} />);
    expect(tint(screen.getByText("L2"))).toBe(first);
  });
});
