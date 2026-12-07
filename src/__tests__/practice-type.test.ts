/**
 * The practice page readable everywhere (.claude/practice-page-polish-plan.md,
 * phase 1): nothing below 12px, no all-caps labels, icons instead of emoji,
 * monospace only where letter shapes or keys matter, and the player's faint
 * text at least 4.5:1. (Contrast in context is checked in a browser.)
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

const root = join(process.cwd(), "src");
const DIR = join(root, "app/dictation/[videoId]");
const files: string[] = [];
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith(".tsx")) files.push(p);
  }
};
walk(DIR);
files.push(join(root, "components/HintDisplay.tsx"), join(root, "components/StatusCard.tsx"));
const FILES = files.map((p) => relative(root, p).replace(/\\/g, "/"));
/** Code without comments, so a comment explaining a rule doesn't break it. */
const code = (file: string) => readFileSync(join(root, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}|\/\/.*$/gm, "");

/** Where monospace stays: the hint's letters and the input's letter mask line up, keyboard keys, raw score data. */
const MONO_ALLOWED = new Set([
  "components/HintDisplay.tsx",
  "app/dictation/[videoId]/components/SentenceWordInput.tsx",
  "app/dictation/[videoId]/components/KeyboardShortcutsButton.tsx",
  "app/dictation/[videoId]/components/SettingsDrawer.tsx",
  "app/dictation/[videoId]/components/PronunciationReportModal.tsx",
  "app/dictation/[videoId]/components/PracticeNotices.tsx",
]);

describe("every practice page file", () => {
  it.each(FILES)("%s: no text below 12px", (file) => {
    const small = (code(file).match(/text-\[(\d+(?:\.\d+)?)px\]/g) ?? []).filter((c) => parseFloat(c.slice(6)) < 12);
    expect(small).toEqual([]);
  });

  it.each(FILES)("%s: no all-caps labels", (file) => {
    expect(code(file)).not.toMatch(/\buppercase\b/);
  });

  it.each(FILES)("%s: icons, not emoji", (file) => {
    expect(code(file).match(/\p{Extended_Pictographic}/gu) ?? []).toEqual([]);
  });

  it.each(FILES.filter((f) => !MONO_ALLOWED.has(f)))("%s: no monospace words", (file) => {
    expect(code(file)).not.toMatch(/\bfont-mono\b/);
  });

  it("monospace where it stays is only keys, letter shapes and raw data", () => {
    for (const file of MONO_ALLOWED) {
      for (const line of code(file).split("\n").filter((l) => /\bfont-mono\b/.test(l))) {
        expect(line).toMatch(/<kbd|<pre|showMask|font-mono text-base tracking-wide/);
      }
    }
  });
});

describe("the player theme", () => {
  const css = readFileSync(join(DIR, "player-theme.css"), "utf8");
  const token = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))![1];
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };

  it.each(["text-faint", "text-muted", "text"])("--%s is at least 4.5:1 on every surface", (name) => {
    for (const surface of ["bg", "surface", "surface-2"]) expect(ratio(token(name), token(surface))).toBeGreaterThanOrEqual(4.5);
  });
});
