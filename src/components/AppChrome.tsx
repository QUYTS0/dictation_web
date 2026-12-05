"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { notePage } from "@/lib/navigation/previousPage";
import AppHeader, { type NavKey } from "@/components/AppHeader";
import { MobileTabBar } from "@/components/MobileTabBar";

/** Routes under the shared header, and the tab each belongs to. */
const TAB_ROUTES: ReadonlyArray<readonly [prefix: string, tab: NavKey]> = [
  ["/dashboard", "dashboard"],
  ["/library", "library"],
  ["/vocabulary", "vocabulary"],
  ["/bookmarks", "bookmarks"],
  ["/leaderboard", "leaderboard"],
  // A round's report is the video's history: it belongs to My Learning.
  ["/results", "library"],
  // Mistakes isn't a tab: it's opened from the Dashboard's Needs attention.
  ["/mistakes", "dashboard"],
];

/**
 * The header tab a page belongs to, or null for a page that has its own
 * header or none: the landing page, the practice workspace
 * (/dictation, /listening) and the focused review session (/vocabulary/review).
 */
export function activeTabFor(pathname: string): NavKey | null {
  if (pathname === "/vocabulary/review" || pathname.startsWith("/vocabulary/review/")) return null;
  for (const [prefix, tab] of TAB_ROUTES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return tab;
  }
  return null;
}

/**
 * The app's ONE header (.claude/dashboard-polish-plan.md, phase E), rendered
 * by the root layout above every page. It stays mounted while the learner
 * moves between tabs — so it doesn't flash or reload its streak and XP, and
 * its tab background slides to the new tab — and only the page below it
 * changes. Pages don't render a header themselves. On a phone the tabs are
 * the bottom tab bar instead (MobileTabBar), and the header is one row.
 */
export function AppChrome() {
  const pathname = usePathname() ?? "";
  // Every page passes through here: remember the order, so a back arrow can return where the learner came from.
  useEffect(() => notePage(pathname), [pathname]);
  const active = activeTabFor(pathname);
  if (!active) return null;
  return (
    <>
      <AppHeader active={active} />
      <MobileTabBar active={active} />
    </>
  );
}
