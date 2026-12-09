import type { DiffToken, VocabularyItem } from "@/lib/types";
import type { ShownSentenceFields } from "@/lib/savedSentence";

export interface MistakeRecord {
  segIdx: number;
  expectedText: string;
  userText: string;
  diff: DiffToken[];
}

export type LessonItemType = "word" | "phrase" | "sentence";
export type RightPanelTab = "script" | "words" | "sentences" | "evaluation";
export type VideoSizeMode = "standard" | "large";
export type PracticeMode = "easy" | "hard";
export type InputMode = "dictation" | "listening" | "shadowing";

export interface ShortcutEntry {
  keys: string;
  label: string;
}

export type SubtitleVisibility = "show" | "blur" | "hide";
export interface SubtitleVisibilityState {
  original: SubtitleVisibility;
  translation: SubtitleVisibility;
}

/** A saved item of this video; `shownIndex`/`shownMatch`: where it is in the script on screen (src/lib/savedSentence.ts). */
export type LessonSavedItem = VocabularyItem & { type: LessonItemType } & ShownSentenceFields;

export interface CompletedSentenceReview {
  segmentIndex: number;
  expectedText: string;
  firstUserText: string;
  diff: DiffToken[];
}

export interface ScriptSelectionPopoverState {
  segmentIndex: number;
  selectedText: string;
  selectedWordCount: number;
  sentenceText: string;
  x: number;
  y: number;
  /** Structural metadata from the highlight the selection exactly matches
   *  (see findHighlightPhrase in helpers.ts) — undefined for a free-form
   *  selection that isn't an AI-picked highlight, or for a highlight with no
   *  reusable pattern. Always sourced from the *current* highlight object,
   *  never from a previously-saved vocabulary row. */
  canonicalForm?: string;
  learningPattern?: string;
}

export type ComparedTokenStatus = "correct" | "missing" | "wrong" | "extra" | "neutral";

export interface ComparedToken {
  word: string;
  status: ComparedTokenStatus;
}

export interface ResumeState {
  sessionId: string;
  currentSegmentIndex: number;
  videoCurrentTimeSec: number;
  status: "active" | "completed" | "abandoned";
  accuracy: number;
  totalAttempts: number;
  /** The transcript revision this session is pinned to (Phase 0) — null for
   *  a session created before this column existed. Drives which revision
   *  the transcript query fetches: this exact one, never "current". */
  transcriptId: string | null;
  /** 'legacy_unverified' for a round from before the Phase 3 cutover. */
  provenance?: "current" | "legacy_unverified";
}

// ---- Shadowing evaluation — see "Shadowing and Pronunciation Practice
// Plan.md" §11. Word Match (free, browser speech recognition) and True
// Evaluation (Azure Pronunciation Assessment, quota-limited) are two
// independent results for the same sentence — each has its own state
// machine so the UI can show processing/failed/unsupported without ever
// conflating "no result yet" with "0%". Updating one must never overwrite
// the other; both are read from the same shared, sessionStorage-backed map
// (see useShadowingEvaluations.ts) so they survive switching right-panel
// tabs, unlike component-local state.
export interface EvaluationProblemWord {
  word: string;
  score?: number;
  errorType?: string;
}

export type WordMatchStatus = "idle" | "processing" | "completed" | "failed" | "unsupported";

export interface WordMatchResult {
  status: WordMatchStatus;
  recognizedText?: string;
  accuracy?: number;
  completeness?: number;
  problemWords?: EvaluationProblemWord[];
  error?: string;
  /** Phase 4: the saved recording this result belongs to (absent for a
   *  signed-out visitor, whose results are never saved). */
  attemptId?: string;
  /** The take (clip object URL) this result was computed from. */
  clipId?: string;
  /** true once the server stored this result; false = shown but not saved. */
  persisted?: boolean;
  /** Restored from the server rather than computed on this page. A restored
   *  result without `recognizedText` has only its saved percentages — the
   *  word-by-word comparison was not saved for that recording. */
  restored?: boolean;
  /** When the server stored it (restored results only). */
  evaluatedAt?: string;
}

/** Phase 4 persistence state of one Shadowing result. */
export type ResultPersistence = "saved" | "saving" | "unsaved" | "superseded" | "conflict";

export type TrueEvaluationStatus = "idle" | "processing" | "completed" | "failed" | "unavailable";

export interface TrueEvaluationNBestPhoneme {
  phoneme: string;
  score: number;
}

export interface TrueEvaluationSyllable {
  syllable: string;
  accuracyScore: number | null;
  /** The word letters this syllable corresponds to (e.g. "there" for IPA
   *  syllable "ðɛɹ") — absent on evaluations recorded before this field
   *  was added. */
  grapheme?: string;
  /** 100-nanosecond ticks, Azure's native unit — format with
   *  formatAzureDuration() from helpers.ts rather than showing raw ticks. */
  offset?: number;
  duration?: number;
}

export interface TrueEvaluationPhoneme {
  phoneme: string;
  accuracyScore: number | null;
  offset?: number;
  duration?: number;
  /** Azure's ranked alternative phoneme candidates. Absent on older stored
   *  evaluations and whenever Azure has nothing better to suggest. */
  nBestPhonemes?: TrueEvaluationNBestPhoneme[];
}

/** A word's prosody diagnostics (break/intonation), present only when Azure
 *  actually flagged something for this word — see prosodyFeedbackFor() in
 *  lib/azureSpeech.ts. Absent on older stored evaluations. */
export interface ProsodyFeedback {
  breakErrorType?: "UnexpectedBreak" | "MissingBreak";
  breakConfidence?: number;
  intonationErrorType?: "Monotone";
  monotoneConfidence?: number;
}

export interface TrueEvaluationWord {
  word: string;
  accuracyScore: number | null;
  errorType: string;
  offset?: number;
  duration?: number;
  syllables?: TrueEvaluationSyllable[];
  phonemes?: TrueEvaluationPhoneme[];
  prosodyFeedback?: ProsodyFeedback;
}

/** The sanitized per-sentence Azure payload backing the Detailed Report's
 *  "Raw Azure response" section — see AzureRawPronunciationResult in
 *  lib/azureSpeech.ts (kept as a local, loosely-typed alias here so this
 *  client-shared file has no import from the server-only module). Absent on
 *  evaluations recorded before this field was added. */
export type AzureRawPronunciationResult = Record<string, unknown>;

export interface TrueEvaluationResult {
  status: TrueEvaluationStatus;
  pronunciationScore?: number;
  accuracyScore?: number;
  fluencyScore?: number;
  completenessScore?: number;
  prosodyScore?: number;
  recognizedText?: string;
  words?: TrueEvaluationWord[];
  error?: string;
  evaluatedAt?: string;
  /** Identifies which take this result was scored from — the recorded
   *  clip's own object URL (see useAudioRecorder), unique per take. Lets the
   *  UI detect a "new recording, not yet evaluated" state instead of
   *  silently showing a score that belongs to a discarded take. Only set on
   *  a completed result. */
  clipId?: string;
  /** The full sanitized Azure response for this sentence, powering the
   *  Detailed Report. Absent on evaluations recorded before this field was
   *  added — the report simply omits sections/the raw JSON in that case. */
  rawAzureResult?: AzureRawPronunciationResult;
  /** Phase 4: the saved recording (attempt) this evaluation scored. */
  attemptId?: string;
  /** Phase 4: the server's request sequence for this evaluation. */
  seq?: number;
  /** Phase 4: whether the score is stored. "unsaved" results are real
   *  evaluations of the recording that could not be written yet;
   *  "superseded" ones were replaced by a newer evaluation request. */
  persistence?: ResultPersistence;
  /** Restored from the server rather than evaluated on this page. */
  restored?: boolean;
  /** When the scored recording was saved (server created_at) — the canonical
   *  order of saved results. Known for restored results; unknown for a result
   *  that just arrived on this page (the hook then reconciles with the server). */
  recordingCreatedAt?: string;
}

/** A single word's score within one historical attempt — deliberately much
 *  lighter than TrueEvaluationWord (no phonemes/syllables/offsets): kept for
 *  every retained attempt, so it must stay cheap. Full detail is only ever
 *  kept for the latest attempt (see lastSuccessfulTrueEvaluation). */
export interface AttemptWordScore {
  word: string;
  accuracyScore: number | null;
  errorType: string;
}

/** One retained historical evaluation of a sentence — see
 *  "Video-wide learning history" plan. Compact by design (scores + light
 *  per-word scores only, no phonemes/syllables/nBest/rawAzureResult) so
 *  keeping several of these per sentence in sessionStorage stays cheap; the
 *  one full-detail copy of the latest attempt still lives on
 *  lastSuccessfulTrueEvaluation. */
export interface SentenceEvaluationAttempt {
  evaluatedAt: string;
  clipId?: string;
  /** Phase 4: the saved recording this history point scored. */
  attemptId?: string;
  /** When that recording was saved (server created_at), if known. */
  createdAt?: string;
  pronunciationScore?: number;
  accuracyScore?: number;
  fluencyScore?: number;
  completenessScore?: number;
  prosodyScore?: number;
  words: AttemptWordScore[];
}

export interface SentenceEvaluation {
  segmentIndex: number;
  referenceText: string;
  wordCount: number;
  audioDuration: number;

  wordMatch?: WordMatchResult;
  /** The current attempt's status machine (idle/processing/completed/
   *  failed/unavailable) — reset to "processing" the instant a new
   *  evaluation starts, so it can go stale/failed without losing the last
   *  good score (see lastSuccessfulTrueEvaluation below). */
  trueEvaluation?: TrueEvaluationResult;
  /** The most recent *completed* True Evaluation for this sentence, kept
   *  untouched by a subsequent start/failure — this is what session
   *  aggregation and "previous score" UI should read, so a failed retry
   *  never destroys the last good result. Always has status "completed". */
  lastSuccessfulTrueEvaluation?: TrueEvaluationResult;
  /** Every retained completed attempt for this sentence, oldest first,
   *  capped at MAX_ATTEMPTS_PER_SENTENCE (see useShadowingEvaluations.ts) —
   *  its last entry always matches lastSuccessfulTrueEvaluation's scores.
   *  Absent on evaluations recorded before this field was added; readers
   *  should treat that the same as a single-point history containing just
   *  lastSuccessfulTrueEvaluation (see toAttempt() in useShadowingEvaluations.ts). */
  attempts?: SentenceEvaluationAttempt[];
  /** Attempt ids of SAVED results that arrived on this page without the
   *  server's ordering metadata (recording time). They are shown on their
   *  take's card but never become the representative score or enter the
   *  history until a server read placed them (R1) — the round summary keeps
   *  its last confirmed selection meanwhile. */
  selectionPending?: string[];
  /** Phase 4: the most recent SAVED recording of this sentence in the round
   *  (from the server) — lets the UI say "your latest recording hasn't been
   *  evaluated" instead of presenting an older take's score as current. */
  latestRecording?: {
    attemptId: string;
    createdAt: string;
    azureStatus: "not_evaluated" | "pending" | "completed" | "failed";
    isPracticeValid: boolean;
  };
}

/** Phase 4: what the Evaluation tab shows about saving the current take
 *  and its results (see useShadowingRecordings.ts). */
export interface ShadowingPersistenceView {
  signedIn: boolean;
  /** Save state of the take currently on screen (null: no take / visitor). */
  recordingSave: {
    status: "saving" | "saved" | "failed";
    error?: string;
    retryable?: boolean;
    isPracticeValid?: boolean;
  } | null;
  onRetrySave: () => void;
  /** An unsaved score of the current take can still be saved (token held). */
  canRetryScoreSave: boolean;
  scoreSaveError?: string;
  onRetryScoreSave: () => void;
  /** A Shadowing save from this page completed the round. */
  roundCompleted: boolean;
  /** Saved results could not be loaded from the server. */
  loadError: string | null;
  /** A saved score waits for the round summary to re-read the server
   *  ("pending"), or that re-read failed ("failed" — retry with onRetrySummaryRefresh). */
  summaryRefresh?: "pending" | "failed" | null;
  onRetrySummaryRefresh?: () => void;
}
