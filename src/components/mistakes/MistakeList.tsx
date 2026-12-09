"use client";

import { Fragment } from "react";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import { errorTypeLabel } from "@/lib/constants/errorTypes";
import type { MistakeItem } from "@/lib/queries/historyMistakes";
import { savedSentenceHref } from "@/lib/savedSentence";
import { markMistake, type MarkedWord } from "@/lib/utils/text";
import { formatShortDate } from "@/lib/utils/time";

/**
 * The list's grid, and its placeholder's: one column, two from `lg`. The
 * columns may be narrower than a card's longest line (a video's title is cut
 * with "…" instead of widening the column past the screen).
 */
export const MISTAKE_GRID = "grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))]";
const CARD = "flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-white p-4 shadow-xs";

/** Words with spaces between them, the marked ones in `Mark`. */
function Words({ words, Mark }: { words: MarkedWord[]; Mark: "mark" | "del" }) {
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          {w.marked ? (
            Mark === "mark" ? (
              <mark className="rounded bg-success/10 px-0.5 font-semibold text-success-ink">{w.word}</mark>
            ) : (
              <del className="text-danger-ink decoration-danger-ink/70">{w.word}</del>
            )
          ) : (
            w.word
          )}
        </Fragment>
      ))}
    </>
  );
}

/**
 * One wrong answer (.claude/tabs-polish-plan.md, 4a): the video (a link to
 * that sentence in it), the date, the mistake's type and the sentence's
 * number; then the sentence with what was missed or wrong marked, and the
 * answer with the words that weren't in the sentence struck through.
 *
 * The link carries the answer's script version and start time when known
 * (.claude/saved-items-script-version-plan.md, D4), so it opens the sentence
 * that was typed even after a regeneration. "Sentence N" stays the number in
 * that version: it's history.
 */
export function MistakeCard({ item, showVideo = true }: { item: MistakeItem; showVideo?: boolean }) {
  const { expected, typed } = markMistake(item.expectedText, item.userText);
  const href = savedSentenceHref(item.videoId, {
    segment_index: item.segmentIndex,
    transcript_id: item.transcriptId,
    start_sec: item.startSec,
  });
  return (
    <article data-testid={`mistake-${item.id}`} className={CARD}>
      <div className="flex items-start justify-between gap-3">
        {showVideo ? (
          <Link
            href={href}
            className="tap min-w-0 text-sm font-semibold text-primary-600 hover:underline"
          >
            {/* Cut inside the link, so the cut doesn't clip the link's own touch area. */}
            <span className="block truncate">{item.videoTitle ?? item.videoId}</span>
          </Link>
        ) : (
          <Link
            href={href}
            className="tap text-sm font-semibold text-primary-600 hover:underline"
          >
            Sentence {item.segmentIndex + 1}
          </Link>
        )}
        <span className="shrink-0 whitespace-nowrap text-xs text-muted">{formatShortDate(item.createdAt)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {item.errorType && <Badge>{errorTypeLabel(item.errorType)}</Badge>}
        {showVideo && <span className="text-xs text-muted">Sentence {item.segmentIndex + 1}</span>}
      </div>
      <dl className="space-y-1 text-sm leading-relaxed">
        <div>
          <dt className="sr-only">The sentence (what you missed is marked)</dt>
          <dd className="text-ink">
            <Words words={expected} Mark="mark" />
          </dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="shrink-0 text-muted">You typed:</dt>
          <dd className="min-w-0 text-muted">{typed.length ? <Words words={typed} Mark="del" /> : <em>nothing</em>}</dd>
        </div>
      </dl>
    </article>
  );
}

export function MistakeList({ items, showVideo = true }: { items: MistakeItem[]; showVideo?: boolean }) {
  return (
    <div className={MISTAKE_GRID} data-testid="mistake-list">
      {items.map((item) => (
        <MistakeCard key={item.id} item={item} showVideo={showVideo} />
      ))}
    </div>
  );
}

/** Six mistakes while they load (two lines of sentence, one of answer): more than a phone's screen, three rows on a wide one. */
export function MistakeListSkeleton({ count = 6, label = "Loading mistakes" }: { count?: number; label?: string }) {
  return (
    <div aria-busy="true" aria-label={label} className={MISTAKE_GRID}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={CARD}>
          <div className="flex items-start justify-between gap-3">
            <SkeletonLine height="h-5" width="w-48" />
            <SkeletonLine height="h-4" width="w-16" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-24 rounded-full" />
            <SkeletonLine height="h-4" width="w-20" />
          </div>
          <div className="space-y-1">
            <div>
              <SkeletonLine height="h-[22.75px]" width="w-full" />
              <SkeletonLine height="h-[22.75px]" width="w-2/3" />
            </div>
            <SkeletonLine height="h-[22.75px]" width="w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}
