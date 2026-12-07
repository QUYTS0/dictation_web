"use client";

import Link from "next/link";
import type { parseContinuationRequest } from "@/lib/practice/roundActions";
import type { useDictationSession } from "../useDictationSession";

type Session = ReturnType<typeof useDictationSession>;

/**
 * A same-round Shadowing link (`?round=…&mode=shadowing`) that can't be followed: a newer round is in
 * progress, or the round ended / isn't this account's / has no saved script. Moved out of the practice
 * page as it was (.claude/practice-page-split-plan.md, step 2).
 */
export function ContinuationBlockedNotice({
  continuationIssue,
  newerActiveRound,
  videoId,
  continuation,
}: Pick<Session, "newerActiveRound"> & {
  continuationIssue: null | "newer_round" | "unavailable";
  videoId: string;
  continuation: ReturnType<typeof parseContinuationRequest>;
}) {
  return (
    <>
      {continuationIssue && (
        <section
          role="alert"
          data-testid="continuation-blocked"
          className="flex w-full flex-col gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--text)] lg:max-w-2xl"
        >
          <h2 className="text-base font-semibold">
            {continuationIssue === "newer_round" ? "This isn't your current round" : "This round can't be continued"}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            {continuationIssue === "newer_round"
              ? `A newer round${newerActiveRound ? ` (Round ${newerActiveRound.roundNumber})` : ""} is in progress, so practising in this older round is turned off. Its results stay in its report.`
              : "It ended, isn't available for this account, or has no saved script version. Its results stay in its report."}
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={`/dictation/${encodeURIComponent(videoId)}`} className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[#1a1206]">
              {continuationIssue === "newer_round" ? "Go to current round" : "Open this video"}
            </a>
            {continuation && (
              <Link href={`/results/${encodeURIComponent(continuation.roundId)}`} className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold">
                Review report
              </Link>
            )}
          </div>
        </section>
      )}
    </>
  );
}
