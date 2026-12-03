/**
 * The other tabs' shared basics (.claude/tabs-polish-plan.md, phase 1): one
 * page title and one section heading, nothing below 12px, no all-caps labels,
 * dates that can't be misread, colours from the palette with text-safe
 * shades. (What fits at which width is checked in a browser.)
 */
import { readFileSync } from "fs";
import { join } from "path";
import { render, screen } from "@testing-library/react";
import { Trophy } from "lucide-react";
import { Badge, ModeBadge, type BadgeTone } from "@/components/Badge";
import { PageHeading } from "@/components/PageHeading";
import { formatShortDate } from "@/lib/utils/time";

const root = join(process.cwd(), "src");
const read = (path: string) => readFileSync(join(root, path), "utf8");
/** Code without comments, so a comment explaining a rule doesn't break it. */
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}|\/\/.*$/gm, "");

const PAGES = ["library", "vocabulary", "mistakes", "bookmarks", "leaderboard"].map((t) => `app/${t}/page.tsx`);
/** The five tabs and the components only they use. */
const FILES = [
  ...PAGES,
  "components/library/LibraryCard.tsx",
  "components/mistakes/MistakeList.tsx",
  "components/league/LeaguePrivacyNotice.tsx",
  ...["VocabularyCard", "VocabularyDetailDrawer", "VocabularyPronunciationButton", "VocabularyStatusBadge"].map((f) => `app/vocabulary/components/${f}.tsx`),
  "components/PageHeading.tsx",
  "app/results/[sessionId]/page.tsx",
  "components/report/RoundSessions.tsx",
  "components/mistakes/VideoMistakes.tsx",
  "components/Badge.tsx",
];

describe("every tab file", () => {
  it.each(FILES)("%s: no text below 12px", (file) => {
    const small = (code(file).match(/text-\[(\d+(?:\.\d+)?)px\]/g) ?? []).filter((c) => parseFloat(c.slice(6)) < 12);
    expect(small).toEqual([]);
  });

  it.each(FILES)("%s: no all-caps labels", (file) => {
    expect(code(file)).not.toMatch(/\buppercase\b/);
  });

  it.each(FILES)("%s: dates in words, never the browser's numeric default", (file) => {
    expect(code(file)).not.toMatch(/toLocaleDateString\(\)/);
    expect(code(file)).not.toMatch(/new Date\([^)]*\)\.toLocaleString\(\)/);
  });

  it.each(FILES)("%s: colours from the palette (destructive buttons share ConfirmDialog's red)", (file) => {
    const raw = (code(file).match(/\b(?:bg|text|border|ring|fill|stroke)-(?:emerald|purple|amber|red|slate|gray|sky|blue|green|orange|rose|indigo|yellow|teal|cyan|violet|pink)-\d+/g) ?? []).filter(
      (c) => c !== "bg-red-600" && c !== "bg-red-700"
    );
    expect(raw).toEqual([]);
  });

  it.each(FILES)("%s: monospace for numbers only (none on these tabs)", (file) => {
    expect(code(file)).not.toMatch(/\bfont-mono\b/);
  });
});

describe("one page title", () => {
  it.each(PAGES)("%s uses PageHeading and draws no title style of its own", (page) => {
    const c = code(page);
    expect(c).toMatch(/<PageHeading\b/);
    // The only <h1> left is Vocabulary's hidden one (its visible title is the status line).
    const ownH1 = (c.match(/<h1\b[^>]*>/g) ?? []).filter((h) => !/sr-only/.test(h));
    expect(ownH1).toEqual([]);
  });

  it("PageHeading: the Dashboard's title style, an optional count, line and actions", () => {
    render(<PageHeading title="My Learning" count={4} sub="Your saved videos." actions={<button>Add</button>} icon={Trophy} />);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent("My Learning(4)");
    expect(h1).toHaveClass("text-2xl", "font-extrabold", "sm:text-3xl");
    expect(screen.getByText("Your saved videos.")).toHaveClass("text-sm", "text-muted");
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });

  it("PageHeading as='p': a visible title that isn't the page's heading; no count when null", () => {
    render(<PageHeading as="p" title="6 words are due" count={null} testId="t" />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByTestId("t")).toHaveTextContent(/^6 words are due$/);
  });
});

describe("one section heading", () => {
  it("CardHeading lives with the shared components; the Leaderboard uses it", () => {
    expect(() => read("components/CardHeading.tsx")).not.toThrow();
    expect(() => read("app/dashboard/components/CardHeading.tsx")).toThrow();
    for (const page of ["app/leaderboard/page.tsx", "app/results/[sessionId]/page.tsx"]) {
      expect(code(page)).toMatch(/<CardHeading\b/);
      expect(code(page)).not.toMatch(/<h2\b/);
    }
  });
});

describe("dates", () => {
  const now = new Date(2026, 11, 2, 12);
  it("this year: weekday, month and day, no year and no slashes", () => {
    const s = formatShortDate(new Date(2026, 11, 1, 9).toISOString(), now)!;
    expect(s).toMatch(/Dec/);
    expect(s).toMatch(/\b1\b/);
    expect(s).not.toMatch(/2026|\//);
  });
  it("another year: with the year", () => {
    expect(formatShortDate(new Date(2025, 11, 1, 9).toISOString(), now)).toMatch(/2025/);
  });
  it("invalid: null", () => {
    expect(formatShortDate("not a date", now)).toBeNull();
  });
});

describe("badges and the text-safe shades", () => {
  const css = read("app/globals.css");
  const token = (name: string) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1] ?? "";
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lum = (c: number[]) => {
    const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const over = (fg: number[], alpha: number) => fg.map((v) => v * alpha + (1 - alpha)); // a tint on white
  const ratio = (a: number[], b: number[]) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  // Each text colour against white, the surface and its badge's tint.
  it.each([
    ["success-ink", "success", 0.1],
    ["reward-ink", "reward", 0.15],
    ["danger-ink", "danger", 0.1],
    ["listen", "listen", 0.1],
  ])("%s is at least 4.5:1 on white, surface and its tint", (text, tint, alpha) => {
    const fg = rgb(token(text));
    expect(ratio(fg, [1, 1, 1])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(fg, rgb(token("surface")))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(fg, over(rgb(token(tint)), alpha))).toBeGreaterThanOrEqual(4.5);
  });

  it.each<[BadgeTone, string[]]>([
    ["neutral", ["bg-surface", "text-muted"]],
    ["primary", ["bg-primary-50", "text-primary-700"]],
    ["success", ["bg-success/10", "text-success-ink"]],
    ["reward", ["bg-reward/15", "text-reward-ink"]],
    ["listen", ["bg-listen/10", "text-listen"]],
    ["danger", ["bg-danger/10", "text-danger-ink"]],
  ])("Badge %s: 12px, its tinted pair", (tone, classes) => {
    render(<Badge tone={tone}>Label</Badge>);
    expect(screen.getByText("Label")).toHaveClass("text-xs", "font-semibold", ...classes);
  });

  it("ModeBadge: the mode's name with its icon, neutral", () => {
    const { container } = render(<ModeBadge mode="shadowing" />);
    expect(screen.getByText("Shadowing")).toHaveClass("bg-surface", "text-muted");
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});
