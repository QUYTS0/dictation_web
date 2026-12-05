/**
 * The app page the learner was on before this one, in this tab, so a page's
 * back arrow can return there (.claude/practice-page-polish-plan.md, 4e, D3).
 * AppChrome notes every page as it's shown; nothing survives a reload, so a
 * page opened directly (or reloaded) has no previous page and falls back to
 * its default.
 */
let current: string | null = null;
let previous: string | null = null;

/** Called by AppChrome with each page's pathname. */
export function notePage(pathname: string): void {
  if (pathname === current) return;
  previous = current;
  current = pathname;
}

/** The page shown before `pathname` (also right while `pathname` renders for the first time, before it's noted). */
export function pageBefore(pathname: string): string | null {
  return current === pathname ? previous : current;
}

/** What a back link to `pathname` says: "Back to My Learning". Null for a page that isn't a destination of its own. */
export function backLabel(pathname: string): string | null {
  const names: Array<[prefix: string, name: string]> = [
    ["/dashboard", "Dashboard"],
    ["/library", "My Learning"],
    ["/vocabulary", "Vocabulary"],
    ["/bookmarks", "Bookmarks"],
    ["/leaderboard", "Leaderboard"],
    ["/mistakes", "Mistakes"],
    ["/results", "the report"],
  ];
  for (const [prefix, name] of names) if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return `Back to ${name}`;
  return null;
}

/** For tests. */
export function resetPreviousPage(): void {
  current = null;
  previous = null;
}
