import { Badge, type BadgeTone } from "@/components/Badge";
import { getVocabularyLearningStatus, type VocabularyLearningStatus } from "@/lib/utils/vocabulary";
import type { VocabularyItem } from "@/lib/types";

const STATUS_LABEL: Record<VocabularyLearningStatus, string> = {
  new: "New",
  learning: "Learning",
  due: "Due for review",
};

const STATUS_TONE: Record<VocabularyLearningStatus, BadgeTone> = {
  new: "neutral",
  learning: "primary",
  due: "reward",
};

/** Truthful replacement for the old note-based "Mastery %" bar — status is
 *  derived purely from the item's SM-2 review fields via
 *  getVocabularyLearningStatus (src/lib/utils/vocabulary.ts), never from
 *  whether it happens to have a personal note. Shared by VocabularyCard
 *  (header row) and VocabularyDetailDrawer. */
export function VocabularyStatusBadge({ item }: { item: VocabularyItem }) {
  const status = getVocabularyLearningStatus(item);
  return (
    <span data-testid="vocab-status-badge" className="inline-flex shrink-0">
      <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
    </span>
  );
}
