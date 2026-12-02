/**
 * The phone (.claude/dashboard-polish-plan.md, phase F): the bottom tab bar
 * with More, the one-row header, a page that ends above the bar, the
 * performance swipe row, the example that opens on demand, and touch targets.
 * (What fits, the heights and the targets' sizes are measured in a browser
 * with touch emulated.)
 */
import { readFileSync } from "fs";
import { join } from "path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { DashboardSummary } from "@/lib/types/learning";

jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});

import { LearningPerformance } from "@/app/dashboard/components/LearningPerformance";
import { NeedsAttentionCard } from "@/app/dashboard/components/NeedsAttentionCard";
import { MobileTabBar } from "@/components/MobileTabBar";
import type { NavKey } from "@/components/AppHeader";

const src = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8");

beforeEach(() => {
  global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
});

// ---------------------------------------------------------------- the tab bar

describe("the bottom tab bar", () => {
  const bar = (active: NavKey) => render(<MobileTabBar active={active} />);
  const more = () => screen.getByRole("button", { name: /^More/ });

  it("Dashboard, My Learning, Vocabulary, History and More, only below md; the current tab marked", () => {
    bar("vocabulary");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(nav).toHaveClass("fixed", "bottom-0", "md:hidden");
    expect(nav).toHaveAttribute("data-tab-bar");
    expect(within(nav).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Dashboard", "/dashboard"],
      ["My Learning", "/library"],
      ["Vocabulary", "/vocabulary"],
      ["History", "/history"],
    ]);
    expect(screen.getByRole("link", { name: "Vocabulary" })).toHaveAttribute("aria-current", "page");
    expect(more()).toHaveAccessibleName("More");
    expect(more()).toHaveAttribute("aria-expanded", "false");
  });

  it("More opens Bookmarks and Leaderboard; Escape closes it and returns focus", () => {
    bar("dashboard");
    fireEvent.click(more());
    expect(more()).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("list", { name: "More pages" });
    expect(more()).toHaveAttribute("aria-controls", list.id);
    expect(within(list).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Bookmarks", "/bookmarks"],
      ["Leaderboard", "/leaderboard"],
    ]);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("list", { name: "More pages" })).toBeNull();
    expect(document.activeElement).toBe(more());
  });

  it("a tap elsewhere closes it; a page change closes it", () => {
    const { rerender } = bar("dashboard");
    fireEvent.click(more());
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("list", { name: "More pages" })).toBeNull();
    fireEvent.click(more());
    rerender(<MobileTabBar active="bookmarks" />);
    expect(screen.queryByRole("list", { name: "More pages" })).toBeNull();
  });

  it("on Bookmarks or Leaderboard, More is the current tab and says which page", () => {
    bar("leaderboard");
    expect(more()).toHaveAccessibleName("More: Leaderboard");
    fireEvent.click(more());
    expect(screen.getByRole("link", { name: "Leaderboard" })).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("link").filter((a) => a.getAttribute("aria-current"))).toHaveLength(1);
  });

  it("the header hides its tabs below md (the bar has them); the page and toasts end above the bar", () => {
    expect(src("components/AppHeader.tsx")).toMatch(/"group\/nav relative order-last -mx-4 flex max-md:hidden/);
    const css = src("app/globals.css");
    expect(css).toMatch(/@media \(width < 48rem\) \{\s*body:has\(> \[data-tab-bar\]\) \{\s*--tab-bar-h: calc\(3\.5rem \+ 1px \+ env\(safe-area-inset-bottom\)\);\s*padding-bottom: var\(--tab-bar-h\);/);
    expect(src("components/ToastProvider.tsx")).toMatch(/bottom-\[calc\(1\.5rem\+var\(--tab-bar-h,0px\)\)\]/);
  });
});

// ---------------------------------------------------------------- touch targets

describe("touch targets", () => {
  it("`tap`: at least 40×40 on a touch screen, drawn nowhere, capped by --tap-max; a positioning utility still wins", () => {
    const css = src("app/globals.css");
    expect(css).toMatch(/@layer components \{\s*@media \(pointer: coarse\) \{\s*\.tap \{\s*position: relative;/);
    expect(css).toMatch(/\.tap::after \{\s*content: "";\s*position: absolute;[^}]*width: max\(100%, min\(40px, var\(--tap-max, 40px\)\)\);\s*height: max\(100%, 40px\);/);
  });

  it("a word chip truncates inside, so it doesn't clip its own target", () => {
    const deck = src("app/dashboard/components/VocabularyDeck.tsx");
    expect(deck).toMatch(/"tap max-w-\[16rem\] rounded-lg border/);
    expect(deck).toMatch(/<span className="block truncate">\{item\.canonical_form \?\? item\.term\}<\/span>/);
  });

  it("a week day's target is at most its column", () => {
    expect(src("app/dashboard/components/WeeklyTrack.tsx")).toMatch(/className="@container relative grid grid-cols-7 \[--tap-max:calc\(100cqi\/7\)\]"/);
  });
});

// ---------------------------------------------------------------- shorter page

const SUMMARY = {
  completedVideos: 1,
  legacyCompletedVideos: 0,
  inProgressVideos: 1,
  listenedThroughVideos: 0,
  libraryVideos: 2,
  sentenceAccuracy: { correct: 3, practiced: 4, excludedUnverified: 0 },
  shadowing: { takes: 0, practicedSentences: 0, attemptedSentences: 0, azure: { evaluatedSentences: 0, pronunciation: null, accuracy: null, completeness: null, fluency: null, prosody: null }, wordMatch: { evaluatedSentences: 0, accuracy: null, completeness: null } },
  activeTime: { activeSec: 600, trackedSince: null, sessionCount: 1 },
  vocabularyCount: 0,
  streakDays: 0,
  streakTimeZone: "UTC",
  streakToday: "2026-12-02",
  streakActiveToday: false,
  streakIncludesUtcFallback: false,
  recentVocabulary: [],
} as DashboardSummary;

describe("Learning performance on a phone: a swipe row", () => {
  let observed: (() => void) | null = null;
  beforeEach(() => {
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
      constructor(cb: () => void) {
        observed = cb;
      }
      observe() {}
      disconnect() {}
    };
  });
  afterEach(() => {
    delete (globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver;
  });

  it("cards 85% wide with a snap, in a row that bleeds to the screen's edges; three columns from md", () => {
    render(<LearningPerformance summary={SUMMARY} />);
    const row = screen.getByTestId("progress-row");
    expect(row).toHaveClass("-mx-4", "snap-x", "snap-mandatory", "overflow-x-auto", "md:overflow-visible");
    expect(screen.getByTestId("progress-accuracy")).toHaveClass("w-[85%]", "shrink-0", "snap-start", "md:w-auto");
  });

  it("while it scrolls sideways it is a named region you can reach (and scroll) with the keyboard; otherwise not", () => {
    render(<LearningPerformance summary={SUMMARY} />);
    const row = screen.getByTestId("progress-row");
    expect(row).not.toHaveAttribute("tabindex");
    expect(screen.queryByRole("region", { name: /scroll sideways/ })).toBeNull();
    Object.defineProperty(row, "scrollWidth", { configurable: true, value: 1000 });
    Object.defineProperty(row, "clientWidth", { configurable: true, value: 390 });
    act(() => observed!());
    expect(screen.getByRole("region", { name: "Learning performance cards, scroll sideways for more" })).toBe(row);
    expect(row).toHaveAttribute("tabindex", "0");
  });
});

describe("Needs attention on a phone: the example opens on demand", () => {
  const PATTERNS = [
    { errorType: "wrong_form" as const, count: 5, percentage: 62 },
    { errorType: "missing_word" as const, count: 3, percentage: 38 },
  ];
  const renderCard = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NeedsAttentionCard userId="user-1" patterns={PATTERNS} loading={false} />
      </QueryClientProvider>
    );
  const toggle = () => screen.getByRole("button", { name: /^Example:/ });
  const panel = () => document.getElementById(toggle().getAttribute("aria-controls")!)!;

  it("closed at first on a phone (its button only); from md always shown", () => {
    renderCard();
    expect(toggle()).toHaveTextContent("Example: Wrong form");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveClass("md:hidden");
    expect(panel()).toHaveClass("max-md:hidden");
    expect(panel()).toContainElement(screen.getByTestId("mistake-example-panel"));
  });

  it("picking a type opens its example; the button closes it again", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: /^Missing word/ }));
    expect(toggle()).toHaveTextContent("Example: Missing word");
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(panel()).not.toHaveClass("max-md:hidden");
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(panel()).toHaveClass("max-md:hidden");
  });
});

it("Achievements: three columns wherever the names fit (container query), two in a narrower card", () => {
  expect(src("app/dashboard/components/AchievementsCase.tsx")).toMatch(/<ul className="grid flex-1 auto-rows-fr grid-cols-2 gap-2\.5 @\[18rem\]:grid-cols-3">/);
});
