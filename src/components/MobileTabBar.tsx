"use client";

import Link from "next/link";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import { BookOpen, Bookmark, LayoutDashboard, ListVideo, Trophy } from "lucide-react";
import type { NavKey } from "@/components/AppHeader";

interface Tab {
  key: NavKey;
  href: string;
  label: string;
  icon: LucideIcon;
}

const TABS: Tab[] = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "library", href: "/library", label: "My Learning", icon: ListVideo },
  { key: "vocabulary", href: "/vocabulary", label: "Vocabulary", icon: BookOpen },
  { key: "bookmarks", href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  // "League", not "Leaderboard": the five labels must fit a 320px phone (the header and the page say Leaderboard).
  { key: "leaderboard", href: "/leaderboard", label: "League", icon: Trophy },
];

function TabMark({ icon: Icon, label, current }: { icon: LucideIcon; label: string; current: boolean }) {
  return (
    <>
      <span aria-hidden="true" className={clsx("flex h-7 w-12 items-center justify-center rounded-full transition-colors", current ? "bg-primary-50 text-primary-600" : "text-muted")}>
        <Icon size={20} strokeWidth={current ? 2.25 : 2} />
      </span>
      {/* Below 360px the five labels need tighter letters to keep a gap between them. */}
      <span className={clsx("max-w-full truncate text-xs leading-4 max-[359px]:tracking-tight", current ? "font-semibold text-primary-700" : "font-medium text-muted")}>{label}</span>
    </>
  );
}

/**
 * The phone's tab bar (.claude/dashboard-polish-plan.md, F1), below `md`: the
 * header's five tabs at the bottom, in thumb's reach — Dashboard, My
 * Learning, Vocabulary, Bookmarks, League (History, and with it the
 * "More" menu, went in .claude/tabs-polish-plan.md, 4a). The page ends above
 * it, and so do toasts (globals.css, `data-tab-bar`); the bottom safe area
 * (a phone's home indicator) is kept clear when the browser reports one. It
 * stays put while the page changes, like the header.
 */
export function MobileTabBar({ active }: { active: NavKey }) {
  return (
    <nav
      aria-label="Primary"
      data-tab-bar
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {/* Each tab as wide as its label, the rest shared: the five labels fit on a 320px phone. */}
      <ul className="mx-auto flex h-14 max-w-lg items-stretch px-1 max-[359px]:px-0">
        {TABS.map((tab) => {
          const current = tab.key === active;
          return (
            <li key={tab.key} className="flex min-w-0 flex-auto">
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className="press flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
              >
                <TabMark icon={tab.icon} label={tab.label} current={current} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
