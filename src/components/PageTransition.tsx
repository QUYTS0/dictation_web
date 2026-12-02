"use client";

import { useEffect, useState, type ReactNode } from "react";
import clsx from "clsx";

/** Set once the first page of a visit has mounted: every later page arrived by navigation. */
let firstPageShown = false;

/**
 * Wraps a page's content (in each page.tsx). A page reached by navigation
 * fades in (180 ms, \`animate-page-in\`, none under reduced motion) while the
 * shared header and tab bar stay as they are; the first page of a visit just
 * appears (its placeholders fade in their own way).
 *
 * Deliberately NOT a view transition (React's <ViewTransition>, used until
 * 2026-12-02): that pictured the whole old and new page — over 4,000px tall
 * on a phone — on every page change, and while it ran the browser didn't give
 * taps to the header or tab bar, so tabbing quickly got stuck, and Safari
 * ran out of memory ("A problem repeatedly occurred"). This only animates
 * the new page's opacity: nothing is pictured, nothing waits, taps always land.
 *
 * \`fitViewport\`: a page that fits the screen from lg with its own scrolling
 * panes (the Vocabulary bank); see \`[data-fit-viewport]\` in globals.css.
 */
export function PageTransition({ children, fitViewport = false }: { children: ReactNode; fitViewport?: boolean }) {
  const [fadeIn] = useState(() => firstPageShown);
  useEffect(() => {
    firstPageShown = true;
  }, []);
  return (
    <div data-page="" data-fit-viewport={fitViewport ? "" : undefined} className={clsx("flex flex-1 flex-col", fitViewport && "lg:min-h-0", fadeIn && "animate-page-in")}>
      {children}
    </div>
  );
}
