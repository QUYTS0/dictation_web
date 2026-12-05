"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { backLabel, pageBefore } from "@/lib/navigation/previousPage";

const CLASS = "tap flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-white/10";

/**
 * The practice page's back arrow (.claude/practice-page-polish-plan.md, 4e,
 * D3): back to the page the learner came from (My Learning, the Dashboard,
 * Bookmarks…), with its scroll and filters as they left them; the Dashboard
 * when the page was opened directly.
 */
export function PracticeBackLink({ pathname }: { pathname: string }) {
  const router = useRouter();
  const before = pageBefore(pathname);
  const label = before ? backLabel(before) : null;
  if (label) {
    return (
      <button type="button" onClick={() => router.back()} aria-label={label} title={label} className={CLASS}>
        <ArrowLeft size={18} />
      </button>
    );
  }
  return (
    <Link href="/dashboard" aria-label="Back to Dashboard" title="Back to Dashboard" className={CLASS}>
      <ArrowLeft size={18} />
    </Link>
  );
}
