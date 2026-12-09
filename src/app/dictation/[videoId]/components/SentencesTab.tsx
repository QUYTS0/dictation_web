import { useId, type ReactNode } from "react";
import { BookOpen, Bookmark as BookmarkIcon, type LucideIcon } from "lucide-react";
import type { Bookmark } from "@/lib/types";
import type { ShownSentenceFields } from "@/lib/savedSentence";
import { LessonSavedItemsList } from "./LessonSavedItemsList";
import { BookmarksList } from "./BookmarksList";
import type { LessonSavedItem } from "../types";

/**
 * One of the tab's two lists: its name, how many, and a line saying what it
 * holds, so "saved" and "bookmarked" can't be confused
 * (.claude/practice-page-polish-plan.md, phase 6).
 */
function ListSection({
  title,
  icon: Icon,
  count,
  description,
  children,
}: {
  title: string;
  icon: LucideIcon;
  count: number | null;
  description: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5 px-0.5">
        <h3 id={id} className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
          <Icon size={15} aria-hidden="true" className="shrink-0 text-[var(--text-muted)]" />
          {title}
          {count !== null && count > 0 && (
            <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">{count}</span>
          )}
        </h3>
        <p className="text-xs text-[var(--text-muted)]">{description}</p>
      </div>
      {children}
    </section>
  );
}

const RETRY = "tap font-semibold underline text-[var(--red)] hover:brightness-110";

export function SentencesTab({
  sentenceItems,
  deletingId,
  updatingId,
  onDelete,
  onUpdate,
  learningError,
  learningErrorRetry,
  bookmarks,
  bookmarksLoading,
  bookmarksError,
  bookmarksErrorRetry,
  bookmarkDeletingId,
  onDeleteBookmark,
  onUpdateBookmarkNote,
  onJumpBookmark,
}: {
  sentenceItems: LessonSavedItem[];
  deletingId: string | null;
  updatingId: string | null;
  onDelete: (itemId: string) => void;
  onUpdate: (
    itemId: string,
    values: {
      term: string;
      sentenceContext: string;
      note: string;
      translation: string;
      phonetic: string;
      partOfSpeech: string;
      definition: string;
    }
  ) => void;
  learningError: string | null;
  learningErrorRetry: (() => void) | null;
  bookmarks: (Bookmark & ShownSentenceFields)[];
  bookmarksLoading: boolean;
  bookmarksError: string | null;
  bookmarksErrorRetry: (() => void) | null;
  bookmarkDeletingId: string | null;
  onDeleteBookmark: (id: string) => void;
  onUpdateBookmarkNote: (id: string, note: string) => void;
  onJumpBookmark: (segmentIndex: number) => void;
}) {
  return (
    <div className="momentum-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overflow-x-hidden overscroll-contain">
      <ListSection
        title="Saved to Vocabulary"
        icon={BookOpen}
        count={sentenceItems.length}
        description="Sentences you saved to review on the Vocabulary page."
      >
        {sentenceItems.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] px-3 py-4 text-center text-xs text-[var(--text-muted)]">
            No sentences saved yet. Select words in the script, then choose Sentence.
          </p>
        ) : (
          <LessonSavedItemsList
            items={sentenceItems}
            deletingId={deletingId}
            updatingId={updatingId}
            onDelete={onDelete}
            onUpdate={onUpdate}
            onJump={onJumpBookmark}
          />
        )}
      </ListSection>

      <ListSection
        title="Bookmarks"
        icon={BookmarkIcon}
        count={bookmarksLoading || bookmarksError ? null : bookmarks.length}
        description="Spots in this video to come back to."
      >
        {bookmarksError ? (
          <p role="alert" className="flex items-center gap-2 text-xs text-[var(--red)]">
            {bookmarksError}
            {bookmarksErrorRetry && (
              <button
                type="button"
                onClick={() => bookmarksErrorRetry()}
                className={RETRY}
              >
                Retry
              </button>
            )}
          </p>
        ) : bookmarksLoading ? (
          <p className="text-xs text-[var(--text-muted)]">Loading bookmarks…</p>
        ) : bookmarks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border)] px-3 py-4 text-center text-xs text-[var(--text-muted)]">
            No bookmarks yet. Use the bookmark button to save a sentence for later.
          </p>
        ) : (
          <BookmarksList
            items={bookmarks}
            deletingId={bookmarkDeletingId}
            onDelete={onDeleteBookmark}
            onUpdateNote={onUpdateBookmarkNote}
            onJump={onJumpBookmark}
          />
        )}
      </ListSection>

      {learningError && (
        <p role="alert" className="flex items-center gap-2 text-xs text-[var(--red)]">
          {learningError}
          {learningErrorRetry && (
            <button
              type="button"
              onClick={() => learningErrorRetry()}
              className={RETRY}
            >
              Retry
            </button>
          )}
        </p>
      )}
    </div>
  );
}
