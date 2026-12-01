/**
 * Text and headings (.claude/dashboard-polish-plan.md, phase C): one heading
 * for every Dashboard card, nothing below 12px, monospace for numbers only.
 * (What fits at which width is checked in a browser.)
 */
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { CardHeading } from "@/app/dashboard/components/CardHeading";
import { LevelProgress } from "@/app/dashboard/components/LevelProgress";
import { WeeklyTrack } from "@/app/dashboard/components/WeeklyTrack";
import { LeagueWeekRows } from "@/components/league/LeagueRows";
import type { DashboardWeek } from "@/lib/types/learning";
import type { LeagueWeekRow } from "@/lib/types/leaderboard";
import type { XpSummary } from "@/lib/types/xp";
import { formatXpShort } from "@/lib/xp/levels";

const root = join(process.cwd(), "src");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const dir = (path: string) =>
  readdirSync(join(root, path))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => `${path}/${f}`);

/** The Dashboard and the shared pieces on it. */
const FILES = [
  "app/dashboard/page.tsx",
  ...dir("app/dashboard/components"),
  ...dir("components/league"),
  ...dir("components/vocabulary"),
  ...["AppHeader", "AppFooter", "StreakPill", "XpPill", "ToastProvider", "UserButton"].map((f) => `components/${f}.tsx`),
];

it.each(FILES)("%s: no text below 12px", (file) => {
  const small = (read(file).match(/text-\[(\d+(?:\.\d+)?)px\]/g) ?? []).filter((c) => parseFloat(c.slice(6)) < 12);
  expect(small).toEqual([]);
});

describe("one heading for every card", () => {
  it.each(["ContinueLearningCard", "LeagueCard", "VocabularyDeck", "LearningPerformance", "NeedsAttentionCard", "AchievementsCase"])("%s uses CardHeading, with no heading style of its own", (card) => {
    const code = read(`app/dashboard/components/${card}.tsx`);
    expect(code).toContain("<CardHeading");
    expect(code).not.toMatch(/<h2[\s>]/);
  });

  it("title as a level-2 heading with its id; the line under it only when given, its place kept when empty", () => {
    const { container, rerender } = render(<CardHeading id="x-heading" icon={Trophy} title="Bronze League" />);
    expect(screen.getByRole("heading", { level: 2, name: "Bronze League" })).toHaveAttribute("id", "x-heading");
    expect(container.querySelector("p")).toBeNull();
    rerender(<CardHeading id="x-heading" icon={Trophy} title="Bronze League" sub="" />);
    expect(container.querySelector("p")).toHaveClass("min-h-5");
    rerender(<CardHeading id="x-heading" icon={Trophy} title="Bronze League" sub="Resets Mon 07:00" action={<button>Go</button>} />);
    expect(screen.getByText("Resets Mon 07:00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
  });
});

describe("a day's XP in at most four characters (plus the +)", () => {
  it.each([
    [0, "0"],
    [85, "85"],
    [999, "999"],
    [1000, "1k"],
    [1049, "1k"],
    [1250, "1.2k"], // rounded down: never more than was earned
    [1999, "1.9k"],
    [9999, "9.9k"],
    [10_000, "10k"],
    [12_840, "12k"],
  ])("%i → %s", (xp, label) => {
    expect(formatXpShort(xp)).toBe(label);
    expect(label.length).toBeLessThanOrEqual(4);
  });

  it("under a day: short; in the day's accessible name: in full", () => {
    const week: DashboardWeek = { timeZone: "UTC", today: "2026-12-01", weekStart: "2026-11-30", days: [{ date: "2026-12-01", practiced: true, activeSec: 600 }], goalMinutes: 20, goalIsDefault: false };
    const xp = { days: [{ date: "2026-12-01", xp: 1250, activity: { dictationSentences: 0, shadowingSentences: 0, wordsReviewed: 0, listeningMin: 0 } }] } as unknown as XpSummary;
    render(<WeeklyTrack week={week} xp={xp} />);
    expect(screen.getByTestId("track-day-2026-12-01")).toHaveTextContent("+1.2k");
    expect(screen.getByRole("button", { name: /^Today/ })).toHaveAccessibleName(/\+1,250 XP/);
  });
});

describe("monospace is for numbers", () => {
  const mono = (el: Element | null) => !!el?.closest(".font-mono");

  it("phrases aren't monospaced", () => {
    const week: DashboardWeek = { timeZone: "UTC", today: "2026-12-01", weekStart: "2026-11-30", days: [{ date: "2026-12-01", practiced: true, activeSec: 600 }], goalMinutes: 20, goalIsDefault: false };
    render(<WeeklyTrack week={week} />);
    expect(mono(screen.getByTestId("weekly-track-count"))).toBe(false);
    render(<LevelProgress xp={{ totalXp: 2340 } as XpSummary} />);
    expect(mono(screen.getByTestId("hero-level-xp"))).toBe(false);
  });

  it("a league row's XP is, and keeps its unit for screen readers when the list is too narrow to show it", () => {
    const row: LeagueWeekRow = { rank: 1, memberKey: "m", name: "Learner QK7PT", initials: "LQ", weekXp: 980, streakDays: 3, kudos: 0, youGaveKudos: false, isYou: true, zone: "safe" };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeagueWeekRows rows={[row]} userId="user-1" />
      </QueryClientProvider>
    );
    const xp = screen.getByText("980");
    expect(mono(xp)).toBe(true);
    expect(xp).toHaveTextContent("980 XP");
    expect(xp.querySelector("span")!.className).toMatch(/@max-\[[\d.]+rem\]:sr-only/);
  });
});
