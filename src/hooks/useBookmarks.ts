import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { invalidateBookmarksQuery } from "@/lib/queries/bookmarks";
import type { Bookmark } from "@/lib/types";
import { isSameSentence, withShownSentence, type ScriptSentence, type WithShownSentence } from "@/lib/savedSentence";

export type ShownBookmark = WithShownSentence<Bookmark>;

/**
 * Bookmark plumbing for a single video on the practice page.
 *
 * `sentences` is the script on screen. A bookmark may belong to another version of it (a regeneration, or a round
 * on an older version), so each comes with where it is on screen (`shownIndex`, src/lib/savedSentence.ts), and the
 * bookmark button counts only a bookmark that IS the sentence on screen: its own version, or the same text
 * (.claude/saved-items-script-version-plan.md §6).
 */
export function useBookmarks(videoId: string, user: User | null, sentences: ScriptSentence[] = []) {
  const queryClient = useQueryClient();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorRetry, setErrorRetry] = useState<(() => void) | null>(null);
  const fetchBookmarksRef = useRef<() => void>(() => {});

  const fetchBookmarks = useCallback(() => {
    let isCancelled = false;
    setLoading(true);
    setError(null);
    setErrorRetry(null);

    void fetch(`/api/bookmarks?videoId=${encodeURIComponent(videoId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to fetch bookmarks");
        const data = (await res.json()) as { items?: Bookmark[] };
        if (isCancelled) return;
        setBookmarks(data.items ?? []);
      })
      .catch((err: unknown) => {
        if (isCancelled) return;
        const message =
          err instanceof Error && err.message ? err.message : "Failed to load bookmarks.";
        setError(message);
        setErrorRetry(() => () => fetchBookmarksRef.current());
      })
      .finally(() => {
        if (!isCancelled) setLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [videoId]);

  useEffect(() => {
    fetchBookmarksRef.current = fetchBookmarks;
  }, [fetchBookmarks]);

  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBookmarks([]);
      return;
    }
    return fetchBookmarks();
  }, [user, videoId, fetchBookmarks]);

  const shownBookmarks = useMemo(() => withShownSentence(bookmarks, sentences), [bookmarks, sentences]);

  const bookmarkedSegmentIndexes = useMemo(
    () => new Set(shownBookmarks.filter((b) => isSameSentence(b.shownMatch)).map((b) => b.shownIndex)),
    [shownBookmarks]
  );

  const toggleBookmark = useCallback(
    async (segmentIndex: number, startSec: number, sentenceText: string, note?: string) => {
      // The bookmark the button shows for this sentence: its own version first, then one with the same text.
      const onThisSentence = shownBookmarks.filter((b) => b.shownIndex === segmentIndex && isSameSentence(b.shownMatch));
      const existing = onThisSentence.find((b) => b.shownMatch === "same") ?? onThisSentence[0];
      if (existing) {
        const res = await fetch(`/api/bookmarks?id=${encodeURIComponent(existing.id)}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Failed to remove bookmark");
        setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
        invalidateBookmarksQuery(queryClient, user?.id);
        return;
      }

      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          segmentIndex,
          startSec,
          sentenceText,
          note,
          // The version on screen (051): this bookmark won't touch another version's at the same number.
          transcriptId: sentences.find((s) => s.segmentIndex === segmentIndex)?.transcript_id,
        }),
      });
      if (!res.ok) throw new Error("Failed to save bookmark");
      const data = (await res.json()) as { item: Bookmark };
      setBookmarks((prev) => [data.item, ...prev.filter((b) => b.id !== data.item.id)]);
      invalidateBookmarksQuery(queryClient, user?.id);
    },
    [shownBookmarks, sentences, queryClient, user?.id, videoId]
  );

  const deleteBookmark = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/bookmarks?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to remove bookmark");
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
      invalidateBookmarksQuery(queryClient, user?.id);
    },
    [queryClient, user?.id]
  );

  const updateBookmarkNote = useCallback(
    async (id: string, note: string) => {
      const res = await fetch("/api/bookmarks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, note }),
      });
      if (!res.ok) throw new Error("Failed to update bookmark");
      const data = (await res.json()) as { item: Bookmark };
      setBookmarks((prev) => prev.map((b) => (b.id === id ? data.item : b)));
      invalidateBookmarksQuery(queryClient, user?.id);
    },
    [queryClient, user?.id]
  );

  return {
    bookmarks: shownBookmarks,
    bookmarkedSegmentIndexes,
    loading,
    error,
    errorRetry,
    toggleBookmark,
    deleteBookmark,
    updateBookmarkNote,
  };
}
