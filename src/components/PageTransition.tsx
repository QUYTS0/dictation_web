"use client";

import * as React from "react";
import type { ReactNode } from "react";

interface ViewTransitionProps {
  enter?: string;
  exit?: string;
  default?: string;
  children: ReactNode;
}

/**
 * React's <ViewTransition> is in the React that Next bundles for the app, but
 * not yet in the release installed for tests. Read it from the module, so the
 * same code runs in both; without it (and in browsers without view
 * transitions) the pages simply swap.
 */
const ViewTransition = (React as unknown as { ViewTransition?: React.ComponentType<ViewTransitionProps> }).ViewTransition;

/**
 * Wraps a page's content (in each page.tsx: a layout persists across
 * navigations, so its content would never enter or leave). On a page change
 * the old page fades out and the new one fades in (`page-out` / `page-in`
 * in globals.css) while the shared header stays put. Updates within a page
 * never animate (`default="none"`).
 */
export function PageTransition({ children }: { children: ReactNode }) {
  if (!ViewTransition) return <>{children}</>;
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}
