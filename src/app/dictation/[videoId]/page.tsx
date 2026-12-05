"use client";

import "./player-theme.css";
import { use, useState, useCallback, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import {
  PanelRightOpen,
  Check,
  X,
  Bookmark,
  Type,
  Quote,
  AlignLeft,
  StickyNote,
  Loader2,
  Volume2,
  Undo2,
  Flame,
  Settings,
  Maximize,
  Minimize,
  Columns2,
  CircleX,
  ClipboardPaste,
  FileUp,
  Mic,
  RefreshCw,
  RotateCw,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useQueryClient } from "@tanstack/react-query";

import YouTubePlayer from "@/components/YouTubePlayer";
import UserButton from "@/components/UserButton";
import { StatusCard } from "@/components/StatusCard";
import { PracticeBackLink } from "./components/PracticeBackLink";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";

import { usePlayerStore } from "@/store/playerStore";
import { useAuth, useRequireAuth } from "@/context/auth";
import { useManualTranscriptPaste } from "./useManualTranscriptPaste";
import { useSrtTranscriptUpload } from "./useSrtTranscriptUpload";
import { useAutoTranscribeSpeech } from "./useAutoTranscribeSpeech";
import { useVideoSizeMode } from "./useVideoSizeMode";
import { useSoundPreference } from "./useSoundPreference";
import { usePlaybackRatePreference } from "./usePlaybackRatePreference";
import { useAutoAdvancePreference } from "./useAutoAdvancePreference";
import { usePracticeModePreference } from "./usePracticeModePreference";
import { useSubtitleVisibilityPreference } from "./useSubtitleVisibilityPreference";
import { useInputModePreference } from "./useInputModePreference";
import { useStreakQuery } from "@/lib/queries/streak";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";
import { useLessonCapture } from "./useLessonCapture";
import { useDictationSession } from "./useDictationSession";
import { useShadowingEvaluations } from "./useShadowingEvaluations";
import { useShadowingRecordings } from "./useShadowingRecordings";
import { usePracticeEvaluation } from "./usePracticeEvaluation";
import { useAutoWordMatchPreference } from "./useAutoWordMatchPreference";
import { useScriptTranslation } from "./useScriptTranslation";
import { useVocabHighlights } from "./useVocabHighlights";
import { useBookmarks } from "@/hooks/useBookmarks";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { usePlaybackToggle } from "@/hooks/usePlaybackToggle";
import { playCorrectChime, playComboMilestoneChime } from "@/lib/utils/chime";
import { getTranscriptErrorMessage } from "@/lib/youtubeCaptions/errors";
import { splitSentenceIntoWords } from "./helpers";
import { deriveEvaluationUiState, feedbackFor, weakestMetric } from "./evaluationFeedback";

import { ConfettiBurst } from "@/components/ConfettiBurst";
import { SettingsDrawer } from "./components/SettingsDrawer";
import { KeyboardShortcutsButton } from "./components/KeyboardShortcutsButton";
import { TranscriptDownloadMenu } from "./components/TranscriptDownloadMenu";
import { RightPanelTabs } from "./components/RightPanelTabs";
import { DefaultLayout } from "./components/layouts/DefaultLayout";
import {
  SCRIPT_POPOVER_MAX_WIDTH_PX,
  VIDEO_SIZE_MODE_CLASS,
  COMBO_MILESTONE_INTERVAL,
  REPLAY_HINT_SEEN_KEY,
  SHADOWING_HINT_SEEN_KEY,
} from "./constants";
import { checkAnswer as evaluateAutoAdvanceAnswer } from "@/lib/utils/text";
import { canonicalFormDiffersFromSurface } from "@/lib/utils/vocabulary";
import type { RightPanelTab, ShadowingPersistenceView } from "./types";
import { computeWordMatch } from "@/lib/practice/wordMatch";
import { applyStoredEvaluationWait, useEvaluationWaits } from "./useEvaluationWaits";
import { azureResultFrom } from "./shadowingServerMerge";
import { useListeningCoverage } from "./useListeningCoverage";
import { useActivityPulse } from "./useActivityPulse";
import { usePracticeActivitySources } from "./usePracticeActivitySources";
import { ListeningCoverageLine } from "./components/ListeningCoverageLine";
import { PracticeReportView } from "./components/PracticeReportView";
import { RoundMenu } from "./components/RoundMenu";
import { NewRoundDialog } from "./components/NewRoundDialog";
import { useNewRoundFlow } from "./useNewRoundFlow";
import { roundMenuModel, type PendingLocalWork } from "@/lib/practice/roundMenu";
import { ScriptVersionsDialog } from "./components/ScriptVersionsDialog";
import { useReportViewLayout } from "./useReportViewLayout";
import { parseContinuationRequest, resolveContinuationStart, type ContinuationStart } from "@/lib/practice/roundActions";
import { fetchRoundReport, roundReportKeys } from "@/lib/queries/roundReport";
import { useListeningResume } from "./useListeningResume";
import { invalidateLearningViews } from "@/lib/queries/learningInvalidation";
import { persistLastMode, videoLibraryKeys } from "@/lib/queries/videoLibrary";
import type { InputMode } from "./types";

// ---- Page component ----

interface PageProps {
  params: Promise<{ videoId: string }>;
}

export default function DictationPage({ params }: PageProps) {
  const { videoId } = use(params);
  const { user, loading: authLoading } = useAuth();
  const requireAuth = useRequireAuth();

  // Stores
  const playerStore = usePlayerStore();
  // Local state
  const [showLearningPanel, setShowLearningPanel] = useState(true);
  const [rightPanelTab, setRightPanelTab] = useState<RightPanelTab>("script");
  const [showVideo, setShowVideo] = useState(true);
  const [workspaceInputValue, setWorkspaceInputValue] = useState("");
  const [isZenMode, setIsZenMode] = useState(false);
  const [showHintPanel, setShowHintPanel] = useState(false);
  const [bookmarkDeletingId, setBookmarkDeletingId] = useState<string | null>(null);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
  const [showScriptVersions, setShowScriptVersions] = useState(false);
  const closeScriptVersions = useCallback(() => setShowScriptVersions(false), []);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [showReplayHint, setShowReplayHint] = useState(false);
  // Hybrid control-bar discoverability (see "Shadowing Evaluation
  // Improvement Plan" Part B): a completed/failed evaluation the user
  // hasn't opened the Evaluation tab to see yet; a one-time onboarding hint
  // shown the first time Shadowing is entered; and a compact mobile result
  // notification shown after a successful evaluation completes off-screen.
  const [hasUnreadEvaluation, setHasUnreadEvaluation] = useState(false);
  const [showShadowingHint, setShowShadowingHint] = useState(false);
  const [mobileEvalNotice, setMobileEvalNotice] = useState<{
    score: number | null;
    feedbackTitle: string | null;
  } | null>(null);
  const { inputMode, setInputMode, applyServerMode } = useInputModePreference(videoId);
  const queryClient = useQueryClient();
  // Learning Reports P2: an explicit same-round Shadowing continuation
  // (/dictation/<id>?round=<roundId>&mode=shadowing&start=…), read once.
  // It names the round to load and outranks the video's saved last mode.
  const [continuation] = useState(() => (typeof window === "undefined" ? null : parseContinuationRequest(window.location.search)));
  const [continuationIssue, setContinuationIssue] = useState<null | "newer_round" | "unavailable">(null);
  const continuationAppliedRef = useRef(false);
  useEffect(() => {
    if (continuation && inputMode !== "shadowing") setInputMode("shadowing");
    // Once, for the request this page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continuation]);

  const { videoSizeMode, setVideoSizeMode } = useVideoSizeMode();
  const { soundEnabled, setSoundEnabled } = useSoundPreference();
  const { playbackRate, setPlaybackRate } = usePlaybackRatePreference();
  const { autoAdvance, setAutoAdvance } = useAutoAdvancePreference();
  const { practiceMode, setPracticeMode } = usePracticeModePreference();
  const { subtitleVisibility, setOriginalVisibility, setTranslationVisibility } = useSubtitleVisibilityPreference();
  const streakDays = useStreakQuery(user?.id).data?.streakDays ?? 0;

  const workspaceInputRef = useRef<HTMLInputElement>(null);
  const previousShowVideoRef = useRef(showVideo);
  const replayHintShownRef = useRef(false);

  const {
    currentSegIdx,
    uxState,
    checkResult,
    setCheckResult,
    hintLevel,
    setHintLevel,
    combo,
    isLastResultClean,
    resumeState,
    resumeLoading,
    previousReview,
    regenerating,
    regenerateError,
    pendingRevisionNotice,
    dismissPendingRevisionNotice,
    autoGenerateErrorCode,
    nextAutoRetryAt,
    checkAnswerError,
    restartError,
    restartPending,
    resumeLookupFailed,
    sentenceAccuracy,
    roundState,
    currentRoundId,
    getRoundContext,
    applyShadowingRoundUpdate,
    segments,
    transcriptTitle,
    transcriptVersion,
    ytPlayerRef,
    restoredInputState,
    consumeRestoredInputState,
    reportInputState,
    handlePlayerReady,
    handleSegmentEnd,
    handleAnswerSubmit,
    handleStart,
    handleReplay,
    handleSkip,
    handlePrevious,
    handleResume,
    restartRound,
    handleManualTranscriptSaved,
    handleRegenerateTranscript,
    jumpToSegment,
    handleActiveSegmentChange,
    restoreListeningPosition,
    reviewSegment,
    exitCompletedView,
    newerActiveRound,
    resumeChecked,
  } = useDictationSession({
    videoId,
    user,
    authLoading,
    autoEnterPaused: inputMode !== "dictation",
    inputMode,
    onServerLastMode: continuation ? undefined : applyServerMode,
    requestedRoundId: continuation?.roundId ?? null,
  });

  // Round results as the page's main content (plan Phase 6 §9).
  const { reportOpen, openReport, closeReport, openScript } = useReportViewLayout({
    showPanel: showLearningPanel,
    setShowPanel: setShowLearningPanel,
  });
  // How the report was opened: from the Round menu it is a look at the round
  // (in progress or not) — never a completion celebration.
  const [reportOpenedFromMenu, setReportOpenedFromMenu] = useState(false);
  // Where focus returns when the learner goes back to practice.
  const reportReturnFocusRef = useRef<HTMLElement | null>(null);
  // The last answer text actually submitted (an unsent draft is anything else).
  const [lastSubmittedAnswer, setLastSubmittedAnswer] = useState<string | null>(null);

  const currentSegment = segments[currentSegIdx];

  // Lives here (not inside DefaultLayout) so both ControlBar's Record/Stop
  // button and the Evaluation tab in RightPanelTabs — a sibling of
  // DefaultLayout, not a descendant — can share the same recorder instance;
  // see "Shadowing and Pronunciation Practice Plan.md" §5.4/§7. Instantiated
  // unconditionally (hooks can't be conditional); it stays inert until
  // start() is called, so this is harmless in Dictation/Listening.
  const recorder = useAudioRecorder({ maxDurationSec: 20 });
  // Captures a live transcript in parallel with recording, for the
  // Evaluation tab's Word Match (§8.1/§10) — the Web Speech API can only
  // listen to a live mic stream, not transcribe an already-recorded Blob,
  // so this has to run alongside recording rather than after it.
  const speech = useSpeechRecognition();
  const isShadowingMode = inputMode === "shadowing";
  // Lifted up from ControlBar (rather than called there) so the same
  // toggle function can also be bound to the Shift+P keyboard shortcut —
  // see "Shadowing Evaluation Improvement Plan" Part B §B8.
  const { isPlaying: isPlayingMyRecording, toggle: toggleMyRecordingPlayback } = usePlaybackToggle(
    recorder.clip?.url ?? null
  );
  const { autoWordMatch, setAutoWordMatch } = useAutoWordMatchPreference();
  // True Evaluation (Azure) network/quota engine — instantiated here (not
  // inside EvaluationTab) so an in-flight request's eventual result always
  // has somewhere stable to land even if the user switches right-panel tabs
  // while it's pending. See usePracticeEvaluation.ts.
  const practiceEval = usePracticeEvaluation();
  // Per-sentence Shadowing evaluations (Word Match + True Evaluation, each
  // independent) + the live session summary derived from them — see
  // "Shadowing and Pronunciation Practice Plan.md" §10/§11. Lives here (not
  // EvaluationTab) so the sessionStorage-backed map survives switching
  // right-panel tabs, switching sentences, and a same-tab refresh.
  const transcriptId = segments[0]?.transcript_id ?? null;

  // Phase 5: Listening coverage (Listening mode, signed in) and activity
  // pulses (any mode). Both hand their observations to the app-level flush
  // coordinator, which outlives this page, tagged with the round the page
  // is on NOW (so a later Restart can't move them into the new round).
  const listeningCoverage = useListeningCoverage({
    enabled: inputMode === "listening",
    userId: user?.id,
    videoId,
    transcriptId,
    roundId: currentRoundId,
  });
  const { noteInteraction } = useActivityPulse({ userId: user?.id, videoId, roundId: currentRoundId });
  const { onPlaybackSample: onListeningSample } = listeningCoverage;
  // Qualifying activity (plan §5.3/§6.3b) — and nothing else on this page:
  //  1. PLAYING playback ticks (Listening, and sentence playback in
  //     Dictation/Shadowing); never while paused or buffering.
  const handlePlaybackSample = useCallback(
    (positionSec: number, rate: number) => {
      onListeningSample(positionSec, rate);
      noteInteraction();
    },
    [onListeningSample, noteInteraction]
  );
  // Listening resume (Phase 6): the first Play/Space starts at the saved
  // Listening checkpoint of the revision on screen (see useListeningResume).
  useListeningResume({
    inputMode,
    userId: user?.id,
    videoId,
    transcriptId,
    uxState,
    progress: listeningCoverage.progress,
    restoreListeningPosition,
  });

  // Results belong to one account's round of one video — another video or
  // account never inherits an open results view.
  useEffect(() => {
    closeReport();
  }, [videoId, user?.id, closeReport]);

  // Reaching the end of the lesson opens the round results.
  const previousUxStateRef = useRef(uxState);
  useEffect(() => {
    if (uxState === "session_completed" && previousUxStateRef.current !== "session_completed") {
      setReportOpenedFromMenu(false);
      openReport();
    }
    previousUxStateRef.current = uxState;
  }, [uxState, openReport]);
  // The report hides the player, however it was opened (end of the lesson,
  // "View round results"): it must never keep playing out of sight — no
  // unseen audio, no playback ticks crediting Listening or activity time.
  useEffect(() => {
    if (reportOpen) ytPlayerRef.current?.pauseVideo();
  }, [reportOpen, ytPlayerRef]);

  // An EXPLICIT mode switch: always visible (leaves the results / end-of-round
  // state — D17) and saved as this video's last mode for any device. It
  // creates no practice credit and no activity pulse.
  const handleSelectInputMode = useCallback(
    (mode: InputMode) => {
      closeReport();
      exitCompletedView();
      if (mode === inputMode) return;
      setInputMode(mode);
      if (user) {
        const uid = user.id;
        void persistLastMode(videoId, mode).then((ok) => {
          if (ok) void queryClient.invalidateQueries({ queryKey: videoLibraryKeys.allForUser(uid) });
        });
      }
    },
    [closeReport, exitCompletedView, inputMode, setInputMode, user, videoId, queryClient]
  );

  //  2–4. Answer input, hint use and running recordings.
  usePracticeActivitySources({
    noteInteraction,
    answerInputRef: workspaceInputRef,
    showHintPanel,
    hintLevel,
    isRecording: recorder.status === "recording",
  });
  //  5. Submissions — see handleWorkspaceCheck below.
  const referenceTextFor = useCallback((segmentIndex: number) => segments[segmentIndex]?.text ?? "", [segments]);
  const guestEligibleSentences = useMemo(() => segments.filter((s) => (s.text ?? "").trim().length > 0).length, [segments]);
  const {
    scopeKey: evaluationScopeKey,
    evaluations,
    summary: evaluationSummary,
    summaryRefresh: shadowingSummaryRefresh,
    reloadFromServer: reloadShadowingResults,
    serverLoadError: shadowingLoadError,
    startWordMatch,
    completeWordMatch,
    setWordMatchPersisted,
    failWordMatch,
    markWordMatchUnsupported,
    startTrueEvaluation,
    completeTrueEvaluation,
    setTrueEvaluationPersistence,
    failTrueEvaluation,
  } = useShadowingEvaluations({
    videoId,
    transcriptId,
    userId: user?.id ?? null,
    roundId: currentRoundId,
    // The round's eligible sentences of its pinned revision (server, Phase 3
    // rule: non-empty normalized text) — the same denominator as every round
    // report. Unknown while the round loads: the summary shows counts only
    // instead of briefly dividing by another number. A visitor has no round:
    // the displayed non-empty sentences are their only denominator.
    eligibleSentences: user ? (roundState.progress?.requiredSentenceCount ?? null) : guestEligibleSentences,
    // Eligible sentences with a practice-valid recording (server coverage).
    recordedSentences: user ? (roundState.progress?.coveredSentences.shadowing ?? null) : null,
    referenceTextFor,
  });

  // Phase 4: every finished take is saved as practice right away, then its
  // Word Match; Pronunciation needs the saved attempt's id.
  const [shadowingRoundCompleted, setShadowingRoundCompleted] = useState(false);
  // A saved Word Match result changes the round report and the Dashboard's
  // Shadowing aggregates. (A saved Azure result — direct, polling or
  // recovery — is handled by useShadowingEvaluations itself.)
  const refreshShadowingAggregates = useCallback(() => {
    if (user) invalidateLearningViews(queryClient, user.id, { roundIds: [getRoundContext().roundId] });
  }, [user, queryClient, getRoundContext]);
  const handleWordMatchPersisted = useCallback(
    (...args: Parameters<typeof setWordMatchPersisted>) => {
      setWordMatchPersisted(...args);
      refreshShadowingAggregates();
    },
    [setWordMatchPersisted, refreshShadowingAggregates]
  );
  const recordings = useShadowingRecordings({
    getRoundContext,
    applyRoundUpdate: applyShadowingRoundUpdate,
    onWordMatchPersisted: handleWordMatchPersisted,
    onScorePersistence: setTrueEvaluationPersistence,
    onRoundCompleted: () => setShadowingRoundCompleted(true),
  });
  // A different account (or signing out) must not see this one's takes,
  // tokens or notices.
  const resetRecordings = recordings.reset;
  // Waits for an evaluation already running elsewhere (bounded GET polling);
  // each is cancelled on unmount, on reset, or when its scope is left.
  const evaluationWaits = useEvaluationWaits();
  const { cancelAll: cancelAllEvaluationWaits, cancelOutsideScope: cancelEvaluationWaitsOutside } = evaluationWaits;
  useEffect(() => {
    resetRecordings();
    cancelAllEvaluationWaits();
    setShadowingRoundCompleted(false);
  }, [user?.id, videoId, resetRecordings, cancelAllEvaluationWaits]);
  // A round or revision change (or any other scope change) cancels waits
  // whose results could no longer be shown; a sentence/mode switch does not
  // (the result still lands on its own sentence).
  useEffect(() => {
    cancelEvaluationWaitsOutside(evaluationScopeKey);
  }, [evaluationScopeKey, cancelEvaluationWaitsOutside]);

  // Tracks whether the user has manually picked a right-panel tab since the
  // current recording started — auto-opening the Evaluation tab after a
  // recording is only "acceptable" (per the Shadowing plan) when the user
  // hasn't already navigated elsewhere themselves.
  const userNavigatedTabRef = useRef(false);
  // Mirrors rightPanelTab for use inside async callbacks (e.g. the True
  // Evaluation network response) so "was the user looking at the
  // Evaluation tab when this landed" reflects the tab at completion time,
  // not a stale value captured when the request started.
  const rightPanelTabRef = useRef(rightPanelTab);
  rightPanelTabRef.current = rightPanelTab;
  // The right panel's own container — scrolled into view (mobile only, and
  // only on an explicit "View details"/score-badge click) by
  // handleOpenEvaluationDetails below.
  const rightPanelRef = useRef<HTMLDivElement>(null);

  const handleSelectRightPanelTab = useCallback((tab: RightPanelTab) => {
    userNavigatedTabRef.current = true;
    if (tab === "evaluation") setHasUnreadEvaluation(false);
    setRightPanelTab(tab);
  }, []);

  const handleStartRecording = useCallback(() => {
    userNavigatedTabRef.current = false;
    setShowShadowingHint(false);
    if (typeof window !== "undefined") window.localStorage.setItem(SHADOWING_HINT_SEEN_KEY, "1");
    recorder.start();
    speech.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // One-time onboarding hint the first time Shadowing is entered — mirrors
  // the existing REPLAY_HINT_SEEN_KEY pattern (a plain localStorage flag
  // checked/set inside a mount-style effect, never during render, so there
  // is no SSR/hydration mismatch), except this key is version-suffixed so a
  // future copy change can deliberately re-show it. Never auto-dismisses on
  // a timer — only an explicit close, Escape, or starting a recording
  // dismisses it.
  const shadowingHintCheckedRef = useRef(false);
  useEffect(() => {
    if (!isShadowingMode || shadowingHintCheckedRef.current) return;
    shadowingHintCheckedRef.current = true;
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(SHADOWING_HINT_SEEN_KEY)) return;
    setShowShadowingHint(true);
  }, [isShadowingMode]);

  const dismissShadowingHint = useCallback(() => {
    setShowShadowingHint(false);
    if (typeof window !== "undefined") window.localStorage.setItem(SHADOWING_HINT_SEEN_KEY, "1");
  }, []);

  const handleStopRecording = useCallback(() => {
    recorder.stop();
    speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Word Match requires a live mic stream (see useSpeechRecognition) — a
  // "Retry" after a recognition failure re-records rather than re-running
  // anything against the existing take.
  const handleRetryWordMatch = useCallback(() => {
    handleStartRecording();
  }, [handleStartRecording]);

  // A recorded take (and its transcript) only ever refers to the sentence it
  // was made for — moving to a different sentence must not leave a stale
  // recording or Word Match transcript around.
  useEffect(() => {
    if (!isShadowingMode) return;
    recorder.discard();
    speech.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSegIdx, isShadowingMode]);

  // Leaving Shadowing (mode switch or navigating away) releases the mic
  // stream/AudioContext and revokes the clip's object URL immediately,
  // rather than waiting for an unrelated unmount elsewhere.
  useEffect(() => {
    if (isShadowingMode) return;
    recorder.discard();
    speech.reset();
    if (rightPanelTab === "evaluation") setRightPanelTab("script");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShadowingMode]);

  // Opens the Evaluation tab the moment a fresh recording finishes, but only
  // if the user hasn't already navigated elsewhere themselves since starting
  // it (userNavigatedTabRef) — never force-switches away from wherever
  // they've deliberately gone. Keyed by the clip's own object URL (unique
  // per take) so this fires exactly once per recording.
  const autoOpenClipRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isShadowingMode || !recorder.clip) return;
    if (autoOpenClipRef.current === recorder.clip.url) return;
    autoOpenClipRef.current = recorder.clip.url;
    if (!userNavigatedTabRef.current) setRightPanelTab("evaluation");
  }, [isShadowingMode, recorder.clip]);

  // Phase 4: a take that finished (never a cancelled/discarded one — those
  // produce no clip) is saved as a practice attempt immediately, with its
  // identity captured now: user, video, revision, sentence, duration, round.
  // Each take is saved once (keyed by its own object URL); the in-memory clip
  // stays available for a retry while the page is open. The scope its
  // results belong to on this page is captured here too.
  const clipOriginRef = useRef(new Map<string, { origin: string; segmentIndex: number }>());
  useEffect(() => {
    if (!isShadowingMode || !recorder.clip || !currentSegment) return;
    const clipUrl = recorder.clip.url;
    if (clipOriginRef.current.has(clipUrl)) return;
    clipOriginRef.current.set(clipUrl, { origin: evaluationScopeKey, segmentIndex: currentSegIdx });
    if (!user || !transcriptId) return;
    recordings.saveRecording({
      clipUrl,
      userId: user.id,
      videoId,
      transcriptId,
      segmentIndex: currentSegIdx,
      durationSec: recorder.clip.durationSec,
      origin: evaluationScopeKey,
    });
  }, [isShadowingMode, recorder.clip, currentSegment, currentSegIdx, evaluationScopeKey, user, transcriptId, videoId, recordings]);

  // Runs Word Match automatically once a recording finishes — see "Shadowing
  // and Pronunciation Practice Plan.md" §3. Sets "processing" the moment a
  // clip appears (recorder.stop() resolves before speech recognition's own
  // async stop()), then finalizes once recognition's status settles.
  // Refs (not state) track which clip has already been started/finalized —
  // keyed by the clip's own object URL, unique per take — so this never
  // double-fires as the effect re-runs on every speech.status change.
  const wordMatchStartedClipRef = useRef<string | null>(null);
  const wordMatchFinalizedClipRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isShadowingMode || !autoWordMatch || !recorder.clip || !currentSegment) return;
    const clipUrl = recorder.clip.url;
    const origin = clipOriginRef.current.get(clipUrl)?.origin ?? evaluationScopeKey;
    const meta = {
      referenceText: currentSegment.text,
      wordCount: splitSentenceIntoWords(currentSegment.text).length,
      audioDuration: recorder.clip.durationSec,
    };

    if (speech.status === "unsupported") {
      if (wordMatchStartedClipRef.current !== clipUrl) {
        wordMatchStartedClipRef.current = clipUrl;
        markWordMatchUnsupported(origin, currentSegIdx, meta);
        recordings.setWordMatchOutcome(clipUrl, { status: "unsupported" });
      }
      return;
    }

    if (wordMatchStartedClipRef.current !== clipUrl) {
      wordMatchStartedClipRef.current = clipUrl;
      startWordMatch(origin, currentSegIdx, meta);
    }

    if (speech.status === "done" && wordMatchFinalizedClipRef.current !== clipUrl) {
      wordMatchFinalizedClipRef.current = clipUrl;
      const recognizedText = speech.transcript ?? "";
      // Same algorithm the server recomputes from the pinned sentence
      // (src/lib/practice/wordMatch.ts) — shown instantly, saved via the
      // take's attempt once it has one.
      const scores = computeWordMatch(currentSegment.text, recognizedText);
      completeWordMatch(origin, currentSegIdx, { recognizedText, ...scores, clipId: clipUrl });
      recordings.setWordMatchOutcome(clipUrl, { status: "completed", recognizedText });
    } else if (speech.status === "error" && wordMatchFinalizedClipRef.current !== clipUrl) {
      wordMatchFinalizedClipRef.current = clipUrl;
      failWordMatch(origin, currentSegIdx, "Couldn't access speech recognition for this take.");
      recordings.setWordMatchOutcome(clipUrl, { status: "failed" });
    }
  }, [
    isShadowingMode,
    autoWordMatch,
    recorder.clip,
    currentSegment,
    speech.status,
    speech.transcript,
    currentSegIdx,
    evaluationScopeKey,
    recordings,
    startWordMatch,
    completeWordMatch,
    failWordMatch,
    markWordMatchUnsupported,
  ]);

  // Shared six-value evaluation lifecycle for the current sentence — the
  // single source of truth for both the control bar's third center button
  // and the Evaluation tab's own state, so the two surfaces can never
  // disagree (see "Shadowing Evaluation Improvement Plan" Part B §B6).
  const currentEvaluationEntry = evaluations[currentSegIdx];
  const currentClipUrl = recorder.clip?.url ?? null;
  const currentScoreAttemptId =
    currentEvaluationEntry?.trueEvaluation?.persistence === "unsaved" ? currentEvaluationEntry.trueEvaluation.attemptId : undefined;
  const { view: recordingView, retrySave, canRetryScoreSave, retryScoreSave, recoveryErrors } = recordings;
  const shadowingPersistence = useMemo<ShadowingPersistenceView>(
    () => ({
      signedIn: !!user,
      recordingSave: recordingView(currentClipUrl),
      onRetrySave: () => {
        if (currentClipUrl) retrySave(currentClipUrl);
      },
      canRetryScoreSave: canRetryScoreSave(currentScoreAttemptId),
      scoreSaveError: currentScoreAttemptId ? recoveryErrors[currentScoreAttemptId] || undefined : undefined,
      onRetryScoreSave: () => {
        if (currentScoreAttemptId) void retryScoreSave(currentScoreAttemptId);
      },
      roundCompleted: shadowingRoundCompleted && roundState.status === "completed",
      loadError: shadowingLoadError,
      summaryRefresh: shadowingSummaryRefresh,
      onRetrySummaryRefresh: reloadShadowingResults,
    }),
    [
      user,
      recordingView,
      currentClipUrl,
      retrySave,
      canRetryScoreSave,
      currentScoreAttemptId,
      recoveryErrors,
      retryScoreSave,
      shadowingRoundCompleted,
      roundState.status,
      shadowingLoadError,
      shadowingSummaryRefresh,
      reloadShadowingResults,
    ]
  );
  const evaluationUiState = useMemo(
    () =>
      deriveEvaluationUiState({
        hasClip: !!recorder.clip,
        recordingClipId: recorder.clip?.url ?? null,
        trueEvaluation: currentEvaluationEntry?.trueEvaluation,
        lastSuccessful: currentEvaluationEntry?.lastSuccessfulTrueEvaluation,
      }),
    [recorder.clip, currentEvaluationEntry]
  );
  // The badge shows the CURRENT take's saved score (even while the round
  // summary waits for the server to place it), else the sentence's
  // representative score.
  const currentTakeResult = currentEvaluationEntry?.trueEvaluation;
  const latestScore =
    (currentTakeResult?.status === "completed" &&
    currentTakeResult.persistence === "saved" &&
    !!recorder.clip &&
    currentTakeResult.clipId === recorder.clip.url
      ? currentTakeResult.pronunciationScore
      : currentEvaluationEntry?.lastSuccessfulTrueEvaluation?.pronunciationScore) ?? null;

  // Manual, quota-limited True Evaluation trigger — captures the current
  // segment/clip by value so the eventual result always lands on the right
  // sentence even if the user has since moved on to another one. Also owns
  // the hybrid control-bar discoverability behavior: auto-selects the
  // Evaluation tab on desktop so its loading state is visible, and — for
  // whichever surface (desktop tab-dot vs. mobile notification) the user
  // isn't already looking at when the result lands — surfaces it there.
  const handleTriggerTrueEvaluation = useCallback(() => {
    if (!currentSegment || !recorder.clip || practiceEval.busySegmentIndex !== null) return;
    const segmentIndex = currentSegIdx;
    const referenceText = currentSegment.text;
    const { blob: audioBlob, durationSec } = recorder.clip;
    const clipId = recorder.clip.url;
    // The take's own scope — a result lands only where the take was made.
    const origin = clipOriginRef.current.get(clipId)?.origin ?? evaluationScopeKey;
    if (!user) {
      failTrueEvaluation(origin, segmentIndex, "Sign in to get a pronunciation score.", "unavailable");
      return;
    }
    startTrueEvaluation(origin, segmentIndex, {
      referenceText,
      wordCount: splitSentenceIntoWords(referenceText).length,
      audioDuration: durationSec,
    });
    const isDesktopViewport = typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
    if (isDesktopViewport) setRightPanelTab("evaluation");
    void (async () => {
      // Phase 4: evaluation is attempt-scoped — wait for the take's save.
      const attemptId = await recordings.ensureSaved(clipId);
      if (!attemptId) {
        failTrueEvaluation(origin, segmentIndex, "Save this recording first — use “Retry saving” above, then evaluate.");
        return;
      }
      const outcome = await practiceEval.evaluate(segmentIndex, { audioBlob, attemptId });
      const wasViewingEvaluationTab = rightPanelTabRef.current === "evaluation";
      if (outcome.ok) {
        const d = outcome.data;
        const persistence = d.persisted ? "saved" : d.superseded ? "superseded" : d.conflict ? "conflict" : "unsaved";
        // Explicit fields only: the recovery token never enters the map or
        // sessionStorage.
        completeTrueEvaluation(origin, segmentIndex, {
          pronunciationScore: d.pronunciationScore,
          accuracyScore: d.accuracyScore,
          fluencyScore: d.fluencyScore,
          completenessScore: d.completenessScore,
          prosodyScore: d.prosodyScore,
          words: d.words,
          recognizedText: d.recognizedText,
          rawAzureResult: d.rawAzureResult,
          clipId,
          attemptId: d.attemptId,
          seq: d.seq,
          persistence,
        });
        if (persistence === "unsaved" && d.recoveryToken) {
          recordings.rememberRecovery(d.attemptId, d.recoveryToken, origin, segmentIndex);
        }
        if (!wasViewingEvaluationTab) {
          const isMobileViewport = typeof window !== "undefined" && !window.matchMedia("(min-width: 768px)").matches;
          if (isMobileViewport) {
            const scores = {
              accuracy: d.accuracyScore ?? null,
              fluency: d.fluencyScore ?? null,
              completeness: d.completenessScore ?? null,
              prosody: d.prosodyScore ?? null,
            };
            const feedback = feedbackFor(scores, weakestMetric(scores));
            setMobileEvalNotice({
              score: d.pronunciationScore ?? null,
              feedbackTitle: feedback?.title ?? null,
            });
          }
          setHasUnreadEvaluation(true);
        }
      } else if (outcome.status === "server_result") {
        // Nothing new was started: this recording's evaluation is running
        // elsewhere (another tab, a previous click) or already saved. Read
        // the stored outcome with bounded polling — never re-post Evaluate.
        const waited = await evaluationWaits.wait({ attemptId: outcome.attemptId, clipId, origin });
        // The take was forgotten meanwhile (reset) — nothing to update.
        if (waited.kind !== "cancelled" && recordings.view(clipId) === null) return;
        applyStoredEvaluationWait(waited, outcome.attemptId, {
          complete: (dto) => {
            completeTrueEvaluation(origin, segmentIndex, { ...azureResultFrom(dto), clipId, persistence: "saved" });
          },
          fail: (message) => failTrueEvaluation(origin, segmentIndex, message),
          updated: () => {
            if (rightPanelTabRef.current !== "evaluation") setHasUnreadEvaluation(true);
          },
        });
      } else {
        failTrueEvaluation(origin, segmentIndex, outcome.error, outcome.status);
        if (!wasViewingEvaluationTab) setHasUnreadEvaluation(true);
      }
    })();
  }, [
    currentSegment,
    recorder.clip,
    practiceEval,
    currentSegIdx,
    evaluationScopeKey,
    user,
    recordings,
    evaluationWaits,
    startTrueEvaluation,
    completeTrueEvaluation,
    failTrueEvaluation,
  ]);

  // Score badge / mobile "View details" — opens the Evaluation tab without
  // starting a new network request. On mobile, also scrolls the right
  // panel into view exactly once, in direct response to this explicit
  // click (never automatically on completion) — instant rather than smooth
  // when the user prefers reduced motion.
  const handleOpenEvaluationDetails = useCallback(() => {
    setHasUnreadEvaluation(false);
    setMobileEvalNotice(null);
    handleSelectRightPanelTab("evaluation");
    if (typeof window === "undefined") return;
    const isMobileViewport = !window.matchMedia("(min-width: 768px)").matches;
    if (!isMobileViewport) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      rightPanelRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
    });
  }, [handleSelectRightPanelTab]);

  useEffect(() => {
    if (!mobileEvalNotice) return;
    const timer = window.setTimeout(() => setMobileEvalNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [mobileEvalNotice]);

  const {
    bookmarkedSegmentIndexes,
    bookmarks,
    loading: bookmarksLoading,
    error: bookmarksError,
    errorRetry: bookmarksErrorRetry,
    toggleBookmark,
    deleteBookmark,
    updateBookmarkNote,
  } = useBookmarks(videoId, user);

  const {
    translationBySegmentIndex,
    translationLoading: scriptTranslationLoading,
    translationError: scriptTranslationError,
    regenerateTranslation,
    regeneratingTranslation,
    regenerateTranslationError,
  } = useScriptTranslation({
    videoId,
    transcriptId: segments[0]?.transcript_id,
    enabled: true,
    wantTranslation: subtitleVisibility.translation !== "hide",
  });

  const {
    phrasesBySegmentIndex,
    highlightsError: vocabHighlightsError,
    regenerateVocabHighlights,
    regeneratingHighlights,
    regenerateHighlightsError,
  } = useVocabHighlights({
    videoId,
    transcriptId: segments[0]?.transcript_id,
    enabled: rightPanelTab === "script",
  });

  // ---- Deep-link jump: "?segment=" opens the video directly at a bookmarked
  // sentence. Resume-from-last-position takes priority if both apply, and we
  // wait for the resume check to finish first to avoid racing it.
  const segmentJumpAppliedRef = useRef(false);
  useEffect(() => {
    if (segmentJumpAppliedRef.current) return;
    if (resumeLoading || resumeState) return;
    if (uxState !== "transcript_ready" && uxState !== "paused_waiting_input" && uxState !== "playing") return;
    if (segments.length === 0) return;
    const segmentParam = new URLSearchParams(window.location.search).get("segment");
    if (!segmentParam) return;
    const segIdx = Number(segmentParam);
    if (!Number.isInteger(segIdx) || segIdx < 0 || segIdx >= segments.length) return;
    segmentJumpAppliedRef.current = true;
    jumpToSegment(segIdx);
  }, [resumeLoading, resumeState, uxState, segments.length, jumpToSegment]);

  const handleRegenerateClick = useCallback(() => {
    if (regenerating) return;
    const confirmed = window.confirm(
      "Regenerate this video's script from YouTube's captions? The current script and your progress in this session will be replaced."
    );
    if (!confirmed) return;
    void handleRegenerateTranscript();
  }, [regenerating, handleRegenerateTranscript]);

  // "Try again" from the transcript_failed screen — unlike the Settings-drawer
  // regenerate above, there's no working script to lose (that's exactly why
  // this screen is showing), so it skips the confirmation prompt.
  const handleTryAgainClick = useCallback(() => {
    if (regenerating) return;
    void handleRegenerateTranscript();
  }, [regenerating, handleRegenerateTranscript]);

  const handleWorkspaceCheck = useCallback(() => {
    const trimmed = workspaceInputValue.trim();
    if (!trimmed) return;
    noteInteraction();
    setLastSubmittedAnswer(trimmed);
    void handleAnswerSubmit(trimmed);
  }, [handleAnswerSubmit, workspaceInputValue, noteInteraction]);

  // ---- Round results actions ----
  const handleReviewSentence = useCallback(
    (segIdx: number) => {
      closeReport();
      reviewSegment(segIdx);
    },
    [closeReport, reviewSegment]
  );
  /**
   * Same-round Shadowing continuation (plan §5.3): Shadowing mode, paused at
   * the first sentence of the pinned script that still needs this step —
   * re-derived from the round's saved results each time (not a stored
   * playhead). The round stays as it is: no new round, completion untouched;
   * new takes save into this round.
   */
  const handleContinueShadowing = useCallback(
    async (start: ContinuationStart, roundId: string | null = currentRoundId) => {
      if (!user || !roundId) return;
      let startIdx = 0;
      try {
        const data = await queryClient.fetchQuery({
          queryKey: roundReportKeys.report(user.id, roundId),
          queryFn: () => fetchRoundReport(roundId),
        });
        startIdx = resolveContinuationStart(start, segments, data.round.sentences);
      } catch {
        // The report couldn't be read: start at the round's first sentence.
        startIdx = resolveContinuationStart("first", segments, []);
      }
      handleSelectInputMode("shadowing");
      reviewSegment(startIdx);
    },
    [user, currentRoundId, queryClient, segments, handleSelectInputMode, reviewSegment]
  );
  // Apply a continuation request once its round is known.
  useEffect(() => {
    if (!continuation || continuationAppliedRef.current || !user || !resumeChecked || segments.length === 0) return;
    continuationAppliedRef.current = true;
    if (newerActiveRound) {
      setContinuationIssue("newer_round");
      return;
    }
    const roundId = resumeState?.sessionId ?? currentRoundId;
    if (roundId !== continuation.roundId || resumeState?.status === "abandoned" || !transcriptId) {
      setContinuationIssue("unavailable");
      return;
    }
    void handleContinueShadowing(continuation.start, roundId);
  }, [continuation, user, resumeChecked, segments.length, newerActiveRound, resumeState, currentRoundId, transcriptId, handleContinueShadowing]);
  const handleBackToPractice = useCallback(() => {
    closeReport();
    exitCompletedView();
    // Back where the learner opened the report from (the Round menu), when
    // it is still on the page.
    const returnTo = reportReturnFocusRef.current;
    reportReturnFocusRef.current = null;
    if (returnTo) requestAnimationFrame(() => returnTo.isConnected && returnTo.focus({ preventScroll: true }));
  }, [closeReport, exitCompletedView]);
  const handleOpenScript = useCallback(() => {
    // Focus follows the explicit action: the panel mounts on the next frame.
    requestAnimationFrame(() => rightPanelRef.current?.focus({ preventScroll: true }));
    setRightPanelTab("script");
    openScript();
  }, [openScript]);

  // ---- The one "new round" flow (Learning Reports P2 follow-up) ----
  // Every entry point (Round menu, completed/resume cards, report actions)
  // opens the same confirmation; only its confirm button restarts.
  const recordingsPending = recordings.pendingWork();
  const pendingWork: PendingLocalWork = {
    recording: recorder.status === "recording",
    answerSaving: uxState === "checking_answer",
    recordingsSaving: recordingsPending.saving,
    recordingsFailed: recordingsPending.failed,
    scoresUnsaved: recordingsPending.scoresUnsaved,
    evaluationRunning: practiceEval.busySegmentIndex !== null,
    draft: inputMode === "dictation" && workspaceInputValue.trim().length > 0 && workspaceInputValue.trim() !== lastSubmittedAnswer,
  };
  const { discardUnsaved: discardUnsavedRecordings, retryUnsaved: retryUnsavedRecordings } = recordings;
  const { discard: discardClip } = recorder;
  const { reset: resetSpeech } = speech;
  const handleNewRoundStarted = useCallback(() => {
    // The server confirmed the new round (the session hook already moved to
    // it): leave the report and clear what belonged to the old round's
    // sentence on screen. Saved takes, pending scores and buffered activity
    // keep the round they were made in.
    closeReport();
    setWorkspaceInputValue("");
    setLastSubmittedAnswer(null);
    setShowHintPanel(false);
    setResetSignal((v) => v + 1);
    discardClip();
    resetSpeech();
  }, [closeReport, discardClip, resetSpeech]);
  const newRoundFlow = useNewRoundFlow({
    status: roundState.status ?? resumeState?.status ?? null,
    newerActiveRound,
    pendingWork,
    restart: restartRound,
    restartPending,
    discardUnsaved: discardUnsavedRecordings,
    onStarted: handleNewRoundStarted,
  });
  const handlePracticeAgain = newRoundFlow.request;

  // ---- Round menu ----
  const roundMenu = roundMenuModel({
    signedIn: !!user,
    loading: !!user && !resumeChecked,
    lookupFailed: resumeLookupFailed,
    roundId: user ? currentRoundId : null,
    roundNumber: roundState.roundNumber ?? null,
    status: roundState.status ?? resumeState?.status ?? null,
    newerActiveRound,
    inputMode,
    recording: recorder.status === "recording",
    restartPending,
  });
  const currentRoundHref = `/dictation/${encodeURIComponent(videoId)}`;
  const handleViewRoundReport = useCallback(() => {
    // Read-only: pauses playback (the report effect), keeps the practice
    // view mounted with its answer, sentence, clip and pending requests.
    reportReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setReportOpenedFromMenu(true);
    openReport();
  }, [openReport]);
  const handleOpenResultsFromPage = useCallback(() => {
    setReportOpenedFromMenu(false);
    openReport();
  }, [openReport]);

  // Listening Mode's Play/Pause control — toggles the actual player state
  // directly (no seeking), so pausing always preserves the current timestamp.
  const isVideoPlaying = playerStore.status === "playing";
  const handleTogglePlayback = useCallback(() => {
    if (usePlayerStore.getState().status === "playing") {
      ytPlayerRef.current?.pauseVideo();
    } else {
      ytPlayerRef.current?.playVideo();
    }
  }, [ytPlayerRef]);

  // ---- Keyboard shortcuts ----
  const { inputFocusSignal } = useKeyboardShortcuts({
    onReplay: handleReplay,
    onPrevious: handlePrevious,
    onSkip: handleSkip,
    onTogglePlayback: handleTogglePlayback,
    isListeningMode: inputMode !== "dictation",
    isZenMode,
    onZenModeChange: setIsZenMode,
    isShadowingMode,
    onToggleRecording: () => (recorder.status === "recording" ? handleStopRecording() : handleStartRecording()),
    onToggleMyRecordingPlayback: toggleMyRecordingPlayback,
    onEvaluate: handleTriggerTrueEvaluation,
    onOpenEvaluationDetails: handleOpenEvaluationDetails,
    // Nothing may act on the hidden practice view behind the report, or
    // behind the new-round confirmation.
    suspended: reportOpen || newRoundFlow.open,
  });

  // ---- Manual transcript paste fallback (used when captions aren't available) ----
  const {
    manualPasteText,
    setManualPasteText,
    manualPasteSubmitting,
    manualPasteError,
    handleManualTranscriptSubmit,
  } = useManualTranscriptPaste({
    videoId,
    videoDurationSec: playerStore.durationSec,
    onTranscriptSaved: handleManualTranscriptSaved,
  });
  const manualPasteTextareaRef = useRef<HTMLTextAreaElement>(null);
  const focusManualPasteTextarea = useCallback(() => {
    manualPasteTextareaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    manualPasteTextareaRef.current?.focus();
  }, []);

  // ---- Load a .srt file — available both from the "transcript failed"
  // fallback screen and from the Script tab so an existing (auto-fetched)
  // script can be swapped out for one with better accuracy. Routes through
  // handleRegenerateTranscript so a replacement resets any in-progress
  // session the same way "Regenerate script" does. ----
  const {
    srtFileInputRef,
    srtParsing,
    srtUploadError,
    openSrtFilePicker,
    handleSrtFileInputChange,
  } = useSrtTranscriptUpload({
    onSegmentsParsed: (parsedSegments, importSource) => handleRegenerateTranscript(parsedSegments, importSource),
  });

  const handleLoadSrtClick = useCallback(() => {
    if (segments.length > 0) {
      const confirmed = window.confirm(
        "Load a .srt file to replace this video's script? The current script and your progress in this session will be replaced."
      );
      if (!confirmed) return;
    }
    openSrtFilePicker();
  }, [segments.length, openSrtFilePicker]);

  // ---- Experimental mic-based auto-transcribe (see useAutoTranscribeSpeech
  // for why this can't listen to the video's audio directly) — fills the
  // manual-paste textarea above so the user still reviews before saving.
  const {
    isSupported: autoTranscribeSupported,
    status: autoTranscribeStatus,
    error: autoTranscribeError,
    liveText: autoTranscribeLiveText,
    start: startAutoTranscribe,
    stop: stopAutoTranscribe,
  } = useAutoTranscribeSpeech({ ytPlayerRef });

  useEffect(() => {
    if (autoTranscribeStatus === "listening" || autoTranscribeStatus === "done") {
      setManualPasteText(autoTranscribeLiveText);
    }
  }, [autoTranscribeLiveText, autoTranscribeStatus, setManualPasteText]);

  // Auto-advance: as soon as the typed text exactly matches the sentence
  // (post-normalization), submit automatically instead of waiting for
  // Enter/Check — lets confident typists skip the manual submit step.
  // Deliberately does NOT clear checkResult on every keystroke: after a wrong
  // submission, per-word red highlighting must persist across edits to other
  // words (it only updates once the user resubmits or fixes that word).
  const handleWorkspaceValueChange = useCallback(
    (value: string) => {
      setWorkspaceInputValue(value);

      if (!autoAdvance || !currentSegment) return;
      if (uxState !== "paused_waiting_input" && uxState !== "playing") return;
      const trimmed = value.trim();
      if (!trimmed) return;
      if (evaluateAutoAdvanceAnswer(currentSegment.text, trimmed, "relaxed").isCorrect) {
        setLastSubmittedAnswer(trimmed);
        void handleAnswerSubmit(trimmed);
      }
    },
    [autoAdvance, currentSegment, uxState, handleAnswerSubmit]
  );

  const handleToggleCurrentBookmark = useCallback(() => {
    if (!currentSegment) return;
    requireAuth(() => {
      void toggleBookmark(currentSegment.segmentIndex, currentSegment.start, currentSegment.text).catch(() => {});
    });
  }, [currentSegment, requireAuth, toggleBookmark]);

  const handleBookmarkJump = useCallback(
    (segmentIndex: number) => {
      jumpToSegment(segmentIndex);
    },
    [jumpToSegment]
  );

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  }, []);

  // Derived flag: show dictation input during playback and while paused/checking
  const shouldShowInput =
    (uxState === "paused_waiting_input" ||
      uxState === "checking_answer" ||
      uxState === "playing") &&
    !!currentSegment;
  // Same three states, without the currentSegment requirement — used to decide which
  // of the two stacked sections (DefaultLayout vs the status-message card) should grow
  // to fill the column's remaining height.
  const isPracticing =
    uxState === "paused_waiting_input" || uxState === "checking_answer" || uxState === "playing";
  // Watch & listen and Shadowing skip the ready card and land in practice,
  // so while their transcript loads the practice block draws its own shape
  // (.claude/practice-page-polish-plan.md, 2a); the layout around it is the
  // practising one, so nothing moves when it arrives.
  const practiceLoading = uxState === "loading_transcript" && inputMode !== "dictation";
  const practiceShaped = isPracticing || practiceLoading;

  // One-time hint pointing new users at Shift+Space replay, shown the first
  // time the answer box appears in this browser (never again after that).
  useEffect(() => {
    if (!shouldShowInput || replayHintShownRef.current) return;
    replayHintShownRef.current = true;
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(REPLAY_HINT_SEEN_KEY)) return;
    window.localStorage.setItem(REPLAY_HINT_SEEN_KEY, "1");
    setShowReplayHint(true);
    const t = window.setTimeout(() => setShowReplayHint(false), 5000);
    return () => window.clearTimeout(t);
  }, [shouldShowInput]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWorkspaceInputValue("");
    setShowHintPanel(false);
  }, [currentSegIdx]);

  useEffect(() => {
    if (!shouldShowInput || inputMode !== "dictation") return;
    const t = window.setTimeout(() => workspaceInputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [inputFocusSignal, shouldShowInput, inputMode]);

  // Only after a first answer with mistakes (D7): after a first-try answer both
  // cards held the same text, and the verdict and the streak already said it.
  const shouldShowPreviousReview =
    !!previousReview &&
    previousReview.segmentIndex === currentSegIdx - 1 &&
    previousReview.diff.some((token) => token.status !== "correct") &&
    uxState !== "session_completed";
  const shouldRenderVideoPlayer =
    uxState !== "loading_transcript" &&
    uxState !== "transcript_processing";
  // Zen mode is meant to be immersive, so it always shows the video at its
  // largest size regardless of the user's saved Standard/Large preference.
  const effectiveVideoSizeMode = isZenMode ? "large" : videoSizeMode;
  const videoBlock = shouldRenderVideoPlayer && (
    <div className={clsx("mx-auto flex h-full w-full max-md:!max-w-none transition-all duration-300", VIDEO_SIZE_MODE_CLASS[effectiveVideoSizeMode])}>
      <div className="h-full w-full">
        <YouTubePlayer
          ref={ytPlayerRef}
          videoId={videoId}
          segments={segments}
          onSegmentEnd={handleSegmentEnd}
          onReady={handlePlayerReady}
          continuous={inputMode === "listening"}
          onActiveSegmentChange={handleActiveSegmentChange}
          onPlaybackSample={handlePlaybackSample}
          onPlaybackStateChange={listeningCoverage.onPlaybackStateChange}
        />
      </div>
    </div>
  );

  const {
    learningError,
    learningErrorRetry,
    learningSaving,
    learningDeletingId,
    learningUpdatingId,
    lessonSavedInCurrentVideo,
    scriptPopover,
    scriptPopoverNoteMode,
    setScriptPopoverNoteMode,
    scriptPopoverNoteInputRef,
    scriptTextContainerRef,
    reviewTextContainerRef,
    scriptPopoverRef,
    handleLearningNoteChange,
    pendingDeleteItem,
    requestDeleteLessonCapture,
    undoDeleteLessonCapture,
    updateLessonCapture,
    handleScriptMouseUp,
    handleReviewMouseUp,
    handleScriptWordMouseUp,
    handleScriptPopoverAction,
    phraseHoverPreview,
    handlePhraseMouseEnter,
    handlePhraseMouseLeave,
    handlePhraseTap,
    scriptPopoverPreview,
    scriptPopoverPreviewLoading,
    scriptPopoverPreviewError,
    retryScriptPopoverPreview,
    scriptPopoverSavedItem,
    scriptPopoverSavedFeedback,
    scriptSelectedType,
  } = useLessonCapture({
    videoId,
    user,
    requireAuth,
    segments,
    currentSegIdx,
    currentSegmentText: currentSegment?.text,
    phrasesBySegmentIndex,
    onAfterSave: () => setShowLearningPanel(true),
  });

  const wordItems = useMemo(
    () => lessonSavedInCurrentVideo.filter((item) => item.type === "word" || item.type === "phrase"),
    [lessonSavedInCurrentVideo]
  );
  const sentenceItems = useMemo(
    () => lessonSavedInCurrentVideo.filter((item) => item.type === "sentence"),
    [lessonSavedInCurrentVideo]
  );

  useEffect(() => {
    const wasShowingVideo = previousShowVideoRef.current;
    // Reads the store fresh at the moment showVideo actually flips, rather
    // than subscribing to playerStore.currentTimeSec/uxState (which would
    // re-run this effect on every ~200ms tick and risk seeking from a
    // value captured in an unrelated earlier render). The player itself is
    // the one continuously updating currentTimeSec while visible; this
    // effect only needs to (re)sync once, on a real hidden→shown edge.
    if (!wasShowingVideo && showVideo) {
      const live = usePlayerStore.getState();
      // Only re-sync a player that has actually played: before first
      // playback currentTimeSec is the 0:00 initialization default, and
      // seeking there would discard an armed resume target.
      if (live.status === "playing" || live.status === "paused" || live.status === "ended") {
        ytPlayerRef.current?.seekTo(live.currentTimeSec, live.status === "playing");
      }
    }
    previousShowVideoRef.current = showVideo;
  }, [showVideo, ytPlayerRef]);

  useEffect(() => {
    ytPlayerRef.current?.setPlaybackRate(playbackRate);
  }, [playbackRate, ytPlayerRef]);

  const workspaceTitle = transcriptTitle ?? `Video ${videoId}`;
  /** In Dictation the ready card stands in for itself while the transcript loads (2a); the other modes skip it and go straight to practice. */
  const readyCardLoading = uxState === "loading_transcript" && inputMode === "dictation";

  const isCheckingWorkspace = uxState === "checking_answer" && checkResult === null;
  const workspaceStatus: "idle" | "success" | "error" = checkResult
    ? checkResult.isCorrect
      ? "success"
      : "error"
    : "idle";

  // Play a confirmation chime on each correct answer (a brighter tone on combo milestones).
  // Fires once per successful check result (a fresh object each time), not on every render.
  useEffect(() => {
    if (!checkResult?.isCorrect || !soundEnabled) return;
    if (combo > 0 && combo % COMBO_MILESTONE_INTERVAL === 0) {
      playComboMilestoneChime();
    } else {
      playCorrectChime();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkResult]);

  // ---- Render ----
  return (
    <div className="player-dark-theme relative flex min-h-svh h-auto w-full flex-col overflow-x-hidden overflow-y-auto bg-[var(--bg)] font-sans text-[var(--text)] antialiased md:h-dvh md:overflow-hidden">
      <input
        ref={srtFileInputRef}
        type="file"
        accept=".srt,.vtt,text/srt,application/x-subrip,text/vtt"
        onChange={handleSrtFileInputChange}
        className="hidden"
      />
      {newRoundFlow.open && (
        <NewRoundDialog
          flow={newRoundFlow}
          newerActiveRound={newerActiveRound}
          currentRoundHref={currentRoundHref}
          onRetryUnsaved={retryUnsavedRecordings}
        />
      )}
      <AnimatePresence>
        {isZenMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="absolute inset-0 bg-black/70 backdrop-blur-2xl z-0 pointer-events-none"
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="popLayout">
        {!isZenMode && (
          <motion.header
            initial={{ y: -64, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -64, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="sticky top-0 z-10 w-full border-b border-[var(--border)] bg-[var(--surface)]/80 px-4 py-1 backdrop-blur-md"
          >
            <div className="mx-auto flex w-full max-w-none items-center justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <PracticeBackLink pathname={`/dictation/${videoId}`} />
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-semibold leading-tight text-[var(--text)]">
                    {uxState === "loading_transcript" && !transcriptTitle ? (
                      <>
                        <span className="sr-only">Loading the video…</span>
                        <SkeletonLine dark height="h-[17.5px]" width="w-44 max-w-[40vw]" />
                      </>
                    ) : (
                      workspaceTitle
                    )}
                  </h1>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                {user && streakDays > 0 && (
                  <div className="hidden items-center gap-1 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] px-2 py-1 text-[var(--accent)] md:flex sm:gap-1.5 sm:px-2.5">
                    <Flame size={14} className="fill-[var(--accent)]/30" />
                    <span className="text-xs font-semibold sm:hidden">{streakDays}</span>
                    <span className="hidden text-xs font-semibold sm:inline">{streakDays} day streak</span>
                  </div>
                )}
                <div className="hidden h-6 w-px bg-[var(--border)] md:block" />
                <div className="hidden md:block">
                  <TranscriptDownloadMenu
                    segments={segments}
                    videoId={videoId}
                    title={transcriptTitle}
                    version={transcriptVersion}
                  />
                </div>
                <button
                  onClick={handleToggleCurrentBookmark}
                  disabled={!currentSegment}
                  className={clsx(
                    "tap hidden h-8 w-8 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 md:flex",
                    currentSegment && bookmarkedSegmentIndexes.has(currentSegIdx)
                      ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] hover:bg-white/10"
                  )}
                  title="Bookmark this sentence"
                  aria-label="Bookmark this sentence"
                >
                  <Bookmark size={15} className={currentSegment && bookmarkedSegmentIndexes.has(currentSegIdx) ? "fill-[var(--accent)]" : undefined} />
                </button>
                <div className="hidden md:block">
                  <KeyboardShortcutsButton />
                </div>
                <RoundMenu
                  model={roundMenu}
                  onViewReport={handleViewRoundReport}
                  onNewRound={handlePracticeAgain}
                  currentRoundHref={currentRoundHref}
                />
                <button
                  onClick={() => setShowSettingsDrawer(true)}
                  className="tap flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] transition-colors hover:bg-white/10"
                  title="Settings"
                  aria-label="Open settings"
                >
                  <Settings size={15} />
                </button>
                <button
                  onClick={handleToggleFullscreen}
                  className="tap hidden h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] transition-colors hover:bg-white/10 md:flex"
                  title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                >
                  {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
                </button>
                <button
                  onClick={() => setShowLearningPanel((prev) => !prev)}
                  aria-expanded={showLearningPanel}
                  aria-controls="lesson-panel"
                  className={clsx(
                    "tap flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
                    showLearningPanel
                      ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] hover:bg-white/10"
                  )}
                  title="Toggle split view"
                  aria-label="Toggle lesson panel split view"
                >
                  <Columns2 size={15} />
                </button>
                <UserButton />
              </div>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      <main className="mx-auto flex w-full flex-col gap-4 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] md:flex-1 md:min-h-0 md:overflow-hidden lg:flex-row">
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
        <motion.div
          layout
          transition={{ type: "tween", ease: "easeInOut", duration: 0.3 }}
          className={clsx(
            "flex flex-col md:min-h-0 md:overflow-y-auto md:overflow-x-hidden lg:h-full lg:min-w-0 lg:flex-1 lg:overflow-hidden",
            (!practiceShaped || reportOpen) && "md:flex-1",
            isZenMode && "z-50"
          )}
        >
          <SettingsDrawer
            open={showSettingsDrawer}
            onClose={() => setShowSettingsDrawer(false)}
            showVideo={showVideo}
            onToggleAudioMode={() => setShowVideo((v) => !v)}
            onActivateZenMode={() => {
              setIsZenMode(true);
              setShowSettingsDrawer(false);
            }}
            videoSizeMode={videoSizeMode}
            setVideoSizeMode={setVideoSizeMode}
            autoAdvance={autoAdvance}
            setAutoAdvance={setAutoAdvance}
            practiceMode={practiceMode}
            setPracticeMode={setPracticeMode}
            inputMode={inputMode}
            onSelectInputMode={handleSelectInputMode}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled(!soundEnabled)}
            autoWordMatch={autoWordMatch}
            onToggleAutoWordMatch={() => setAutoWordMatch(!autoWordMatch)}
            practiceQuota={practiceEval.quota}
            regenerateTranslation={() => void regenerateTranslation()}
            regeneratingTranslation={regeneratingTranslation}
            regenerateTranslationError={regenerateTranslationError}
            regenerateVocabHighlights={() => void regenerateVocabHighlights()}
            regeneratingHighlights={regeneratingHighlights}
            regenerateHighlightsError={regenerateHighlightsError}
            onRegenerateScript={handleRegenerateClick}
            regenerating={regenerating}
            regenerateError={regenerateError}
            pendingRevisionNotice={pendingRevisionNotice}
            onDismissPendingRevisionNotice={dismissPendingRevisionNotice}
            onLoadSrtFile={handleLoadSrtClick}
            srtParsing={srtParsing}
            srtUploadError={srtUploadError}
            onOpenScriptVersions={
              user
                ? () => {
                    setShowSettingsDrawer(false);
                    setShowScriptVersions(true);
                  }
                : undefined
            }
          />
          {showScriptVersions && (
            <ScriptVersionsDialog
              open
              onClose={closeScriptVersions}
              userId={user?.id}
              videoId={videoId}
              onScreenTranscriptId={transcriptId}
            />
          )}

          {/* The practice area stays MOUNTED while the results are shown (no
              second player instance, no lost playhead) — only hidden. */}
          <div
            className={clsx(
              "flex flex-col gap-2 pt-2 lg:pt-3",
              practiceShaped ? "lg:min-h-0 lg:flex-1" : "flex-shrink-0",
              (reportOpen || continuationIssue) && "hidden"
            )}
            data-testid="practice-area"
            aria-hidden={reportOpen || !!continuationIssue || undefined}
          >
          <DefaultLayout
            isZenMode={isZenMode}
            showVideo={showVideo}
            videoBlock={videoBlock}
            uxState={uxState}
            practiceLoading={practiceLoading}
            currentSegIdx={currentSegIdx}
            totalSegments={segments.length}
            onReset={() => {
              setWorkspaceInputValue("");
              setCheckResult(null);
              setShowHintPanel(false);
              setResetSignal((v) => v + 1);
            }}
            onPrevious={handlePrevious}
            onReplay={handleReplay}
            onNext={handleSkip}
            currentSegment={currentSegment}
            isBookmarked={!!currentSegment && bookmarkedSegmentIndexes.has(currentSegIdx)}
            onToggleBookmark={currentSegment ? handleToggleCurrentBookmark : undefined}
            combo={combo}
            subtitleVisibility={subtitleVisibility}
            setOriginalVisibility={setOriginalVisibility}
            setTranslationVisibility={setTranslationVisibility}
            workspaceInputRef={workspaceInputRef}
            resetSignal={resetSignal}
            onWorkspaceValueChange={handleWorkspaceValueChange}
            onWorkspaceCheck={handleWorkspaceCheck}
            practiceMode={practiceMode}
            workspaceStatus={workspaceStatus}
            isCheckingWorkspace={isCheckingWorkspace}
            isLastResultClean={isLastResultClean}
            checkAnswerError={checkAnswerError}
            checkResult={checkResult}
            showHintPanel={showHintPanel}
            onToggleHintPanel={() => {
              // One tap shows the first letters (D2); the card then offers "More help".
              // The level reaches the server with the answer, exactly as when it was chosen in the card.
              if (!showHintPanel && hintLevel === 0) setHintLevel(1);
              setShowHintPanel((prev) => !prev);
            }}
            hintLevel={hintLevel}
            onHintLevelChange={(l) => setHintLevel(l)}
            shouldShowPreviousReview={shouldShowPreviousReview}
            previousReview={previousReview}
            reviewTextContainerRef={reviewTextContainerRef}
            handleReviewMouseUp={handleReviewMouseUp}
            accuracy={sentenceAccuracy.percent}
            translationText={translationBySegmentIndex.get(currentSegIdx)}
            translationLoading={scriptTranslationLoading}
            initialInputState={restoredInputState}
            onRestoreConsumed={consumeRestoredInputState}
            onInputStateChange={reportInputState}
            inputMode={inputMode}
            onSelectInputMode={handleSelectInputMode}
            isVideoPlaying={isVideoPlaying}
            onTogglePlayback={handleTogglePlayback}
            currentTimeSec={playerStore.currentTimeSec}
            durationSec={playerStore.durationSec}
            playbackRate={playbackRate}
            setPlaybackRate={setPlaybackRate}
            recorderStatus={recorder.status}
            onStartRecording={handleStartRecording}
            onStopRecording={handleStopRecording}
            recorderElapsedSec={recorder.elapsedSec}
            recorderLevel={recorder.level}
            recordingClip={recorder.clip}
            isPlayingMyRecording={isPlayingMyRecording}
            onToggleMyRecordingPlayback={toggleMyRecordingPlayback}
            evaluationEngineConfigured={practiceEval.quota.engineConfigured}
            evaluationLimitReached={practiceEval.quota.limitReached}
            evaluationUiState={evaluationUiState}
            latestScore={latestScore}
            onTriggerEvaluation={handleTriggerTrueEvaluation}
            onOpenEvaluationDetails={handleOpenEvaluationDetails}
            listeningStatus={
              <ListeningCoverageLine signedIn={!!user} hasTranscript={!!transcriptId} progress={listeningCoverage.progress} />
            }
            practiceProgress={
              roundState.progress?.requiredSentenceCount
                ? { covered: roundState.progress.coveredSentences.overall, required: roundState.progress.requiredSentenceCount }
                : null
            }
          />
          </div>

          {(!practiceShaped || isZenMode || reportOpen) && (
          <div className={clsx("py-3", (!practiceShaped || reportOpen) && "lg:min-h-0 lg:flex-1 lg:overflow-y-auto")}>
          <div className="relative overflow-hidden bg-[var(--surface)] backdrop-blur-xl border border-[var(--border)] rounded-3xl p-4 flex flex-col gap-3 shadow-xl transition-all duration-300 ease-out text-[var(--text)]">

            {reportOpen && (
              <>
                {roundState.completedByThisPage && !reportOpenedFromMenu && <ConfettiBurst />}
                <PracticeReportView
                  autoFocus={reportOpenedFromMenu}
                  userId={user?.id}
                  roundId={user ? currentRoundId : null}
                  videoTitle={workspaceTitle}
                  inputMode={inputMode}
                  onReviewSentence={handleReviewSentence}
                  onSwitchMode={handleSelectInputMode}
                  onBackToPractice={handleBackToPractice}
                  onOpenScript={handleOpenScript}
                  onPracticeAgain={handlePracticeAgain}
                  onContinueShadowing={(start) => void handleContinueShadowing(start)}
                  restartError={restartError}
                  guestFallback={
                    <div className="flex flex-col gap-2 text-sm text-[var(--text-muted)]">
                      <p>
                        Sentence accuracy this visit:{" "}
                        <span className="font-semibold text-[var(--text)]">
                          {sentenceAccuracy.percent === null ? "—" : `${sentenceAccuracy.percent}%`}
                        </span>{" "}
                        ({sentenceAccuracy.correct}/{sentenceAccuracy.practiced} sentences correct on your latest answer).
                      </p>
                      <p>Sign in to save your progress and keep a full report of every round.</p>
                    </div>
                  }
                />
              </>
            )}
            {!reportOpen && (
            <>

            {uxState === "transcript_processing" && (
              <StatusCard
                icon={<RefreshCw size={24} />}
                title="Generating transcript…"
                description="This may take a moment. The page will update automatically."
                pulse
              />
            )}

            {uxState === "transcript_failed" && (
              <div role="alert" className="rounded-xl border border-[var(--red)]/40 bg-[var(--red)]/10 backdrop-blur-md p-5 flex flex-col gap-3">
                <div className="flex flex-col gap-2">
                  <CircleX size={24} aria-hidden="true" className="text-[var(--red)]" />
                  <p className="font-semibold text-[var(--text)]">
                    {nextAutoRetryAt ? "Automatic transcript access is temporarily unavailable" : "Transcript unavailable"}
                  </p>
                  <p className="text-sm text-[var(--text-muted)]">{getTranscriptErrorMessage(autoGenerateErrorCode)}</p>
                  {nextAutoRetryAt && (
                    <p className="text-xs text-[var(--text-muted)] animate-pulse">Retrying automatically…</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleTryAgainClick}
                    disabled={regenerating}
                    className="px-4 py-1.5 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {regenerating ? (
                      "Trying…"
                    ) : (
                      <>
                        <RotateCw size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
                        Try again
                      </>
                    )}
                  </button>
                  <button
                    onClick={focusManualPasteTextarea}
                    className="px-4 py-1.5 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
                  >
                    <ClipboardPaste size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
                    Paste transcript
                  </button>
                  <button
                    onClick={handleLoadSrtClick}
                    disabled={srtParsing}
                    className="px-4 py-1.5 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {srtParsing ? (
                      "Loading…"
                    ) : (
                      <>
                        <FileUp size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
                        Upload SRT or VTT
                      </>
                    )}
                  </button>
                  <span className="text-xs text-[var(--text-muted)]">Keeps the file&apos;s real timing.</span>
                </div>
                {srtUploadError && (
                  <p className="text-sm text-[var(--red)]">{srtUploadError}</p>
                )}
                {autoTranscribeSupported && (
                  <div className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                    <p className="text-xs text-[var(--text-muted)]">
                      Experimental: play the video out loud and let your microphone listen along
                      to auto-fill the box below. Turn your speakers up (don&apos;t use
                      headphones) and allow mic access when prompted — accuracy varies a lot with
                      audio quality, so review the result before saving.
                    </p>
                    <div className="flex items-center gap-2">
                      {autoTranscribeStatus === "listening" ? (
                        <button
                          onClick={stopAutoTranscribe}
                          className="px-4 py-1.5 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
                        >
                          Stop listening
                        </button>
                      ) : (
                        <button
                          onClick={startAutoTranscribe}
                          className="px-4 py-1.5 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
                        >
                          <Mic size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
                          Auto-transcribe (experimental)
                        </button>
                      )}
                      {autoTranscribeStatus === "listening" && (
                        <span className="text-xs text-[var(--text-muted)] animate-pulse">Listening…</span>
                      )}
                      {autoTranscribeStatus === "done" && (
                        <span className="text-xs text-[var(--text-muted)]">Done — review the text below.</span>
                      )}
                    </div>
                    {autoTranscribeError && (
                      <p className="text-sm text-[var(--red)]">{autoTranscribeError}</p>
                    )}
                  </div>
                )}
                <textarea
                  ref={manualPasteTextareaRef}
                  value={manualPasteText}
                  onChange={(e) => setManualPasteText(e.target.value)}
                  placeholder="Paste the video's transcript here — plain sentences, or YouTube's own timestamped transcript panel (e.g. &quot;0:07 ...&quot;) for real per-sentence timing."
                  rows={6}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
                />
                {manualPasteError && (
                  <p className="text-sm text-[var(--red)]">{manualPasteError}</p>
                )}
                <div>
                  <button
                    onClick={handleManualTranscriptSubmit}
                    disabled={manualPasteSubmitting || manualPasteText.trim().length === 0}
                    className="px-5 py-2 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {manualPasteSubmitting ? "Saving..." : "Use this transcript"}
                  </button>
                </div>
              </div>
            )}

            {((uxState === "transcript_ready" && segments.length > 0) || readyCardLoading) && (
              // While the transcript loads this card is its own placeholder
              // (.claude/practice-page-polish-plan.md, 2a): the same text and
              // layout, grey shapes for the count and the buttons, so nothing
              // moves when it's ready. The buttons follow the resume check
              // when it's in (it settles before the transcript is fetched);
              // before that, a signed-in learner is assumed to be returning.
              <div
                aria-busy={readyCardLoading || undefined}
                aria-label={readyCardLoading ? "Loading the transcript" : undefined}
                className={clsx(
                  "rounded-xl border backdrop-blur-md p-4 flex flex-col gap-3 mb-4 transition-colors",
                  readyCardLoading ? "border-[var(--border)] bg-[var(--surface-glass)]" : "border-[var(--green)]/40 bg-[var(--green)]/10"
                )}
              >
                {readyCardLoading ? (
                  <SkeletonLine dark height="h-6" width="w-60 max-w-full" />
                ) : (
                  // Short enough for one line at 320px, as its placeholder is.
                  <p className="text-[var(--green)] font-semibold">
                    {segments.length} {segments.length === 1 ? "sentence" : "sentences"} ready
                  </p>
                )}
                {resumeState?.status === "completed" ? (
                  <>
                    <p className="text-sm text-[var(--text-muted)]">
                      {resumeState.provenance === "legacy_unverified"
                        ? "You completed this round (it started before detailed tracking). Reopening it never restarts it — review it, practise more in it, or start a new round."
                        : "You completed this round. Reopening it never restarts it — review it, practice more in it, or start a new round."}
                    </p>
                    {readyCardLoading ? (
                      <ReadyCardButtonsSkeleton count={3} />
                    ) : (
                    <div className={READY_BUTTONS}>
                      <button
                        onClick={handleOpenResultsFromPage}
                        className="tap w-full sm:w-auto whitespace-nowrap px-6 py-2 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors"
                      >
                        View round results
                      </button>
                      <button
                        onClick={() => reviewSegment(Math.min(Math.max(resumeState.currentSegmentIndex, 0), segments.length - 1))}
                        className="tap w-full sm:w-auto whitespace-nowrap px-4 py-2 rounded-xl border border-[var(--border)] text-[var(--text)] font-semibold text-sm hover:bg-white/10 transition-colors"
                      >
                        Review sentences
                      </button>
                      <button onClick={handlePracticeAgain} className="tap w-full sm:w-auto whitespace-nowrap px-4 py-2 rounded-xl border border-[var(--border)] text-[var(--text)] font-semibold text-sm hover:bg-white/10 transition-colors">
                        Practice again — new round
                      </button>
                    </div>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm text-[var(--text-muted)]">Press the button below to start. The video will play each sentence one at a time and pause so you can type what you heard.</p>
                    {readyCardLoading ? (
                      <ReadyCardButtonsSkeleton count={resumeChecked ? (resumeState ? 2 : 1) : user || authLoading ? 2 : 1} />
                    ) : (
                    <div className={READY_BUTTONS}>
                      {resumeState ? (
                        <>
                          <button onClick={handleResume} className="tap w-full sm:w-auto whitespace-nowrap px-6 py-2 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors">
                            Resume at sentence {resumeState.currentSegmentIndex + 1}
                          </button>
                          <button onClick={handlePracticeAgain} className="tap w-full sm:w-auto whitespace-nowrap px-4 py-2 rounded-xl border border-[var(--border)] text-[var(--text)] font-semibold text-sm hover:bg-white/10 transition-colors">
                            Start new round
                          </button>
                        </>
                      ) : (
                        <button onClick={handleStart} className="tap w-full sm:w-auto whitespace-nowrap px-6 py-2 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors">
                          Start Dictation
                        </button>
                      )}
                    </div>
                    )}
                  </>
                )}
                {resumeLoading && (
                  // While the card is a placeholder its grey buttons already say it; a visible line would push the page down and back.
                  <p role="status" className={readyCardLoading ? "sr-only" : "text-xs text-[var(--text-muted)]"}>
                    Checking for saved progress…
                  </p>
                )}
                {restartError && <p className="text-xs text-[var(--red)]" role="alert">{restartError}</p>}
              </div>
            )}

            <AnimatePresence>
              {isZenMode && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                  transition={{ duration: 0.3, delay: 0.15, ease: "easeOut" }}
                  className="mt-8 flex flex-wrap items-start justify-center gap-6"
                >
                  <RoundMenu
                    variant="zen"
                    model={roundMenu}
                    onViewReport={handleViewRoundReport}
                    onNewRound={handlePracticeAgain}
                    currentRoundHref={currentRoundHref}
                  />
                  <button onClick={() => setIsZenMode(false)} className="group flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center text-white/50 group-hover:text-white group-hover:bg-white/20 transition-all group-hover:scale-110">
                      <X size={24} />
                    </div>
                    <span className="text-xs font-semibold text-white/60 group-hover:text-white/85 transition-colors">Exit Zen Mode (Esc)</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {uxState === "session_completed" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
                <p className="text-sm font-semibold text-[var(--accent)]">
                  {roundState.status === "completed" ? "Round complete" : "You reached the end of the video"}
                </p>
                <button
                  type="button"
                  onClick={handleOpenResultsFromPage}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[#1a1206] hover:brightness-110"
                >
                  View round results
                </button>
              </div>
            )}
            </>
            )}
          </div>
          </div>
          )}
        </motion.div>

        <AnimatePresence initial={false} mode="popLayout">
          {showLearningPanel && (
            <motion.div
              key="learning-panel"
              ref={rightPanelRef}
              id="lesson-panel"
              role="region"
              aria-label="Lesson panel"
              tabIndex={-1}
              initial={isZenMode ? { opacity: 0, x: 24 } : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={isZenMode ? { opacity: 0, x: 24 } : { opacity: 0, x: 16 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className={clsx(
                "flex h-[min(100svh,750px)] min-h-[360px] w-full flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]",
                "md:h-auto md:min-h-0 md:flex-1 md:pb-0 lg:flex-none",
                isZenMode
                  ? "md:fixed md:top-4 md:right-4 md:bottom-4 md:z-[60] md:w-[360px] md:max-w-[calc(100vw-2rem)]"
                  : "lg:h-full lg:pt-3 lg:w-[clamp(340px,24vw,400px)]"
              )}
            >
                <div className="w-full h-full min-h-0 flex flex-col bg-[var(--surface)] backdrop-blur-xl border border-[var(--border-strong)] rounded-3xl shadow-lg overflow-hidden text-[var(--text)]">
                <RightPanelTabs
                  rightPanelTab={rightPanelTab}
                  setRightPanelTab={handleSelectRightPanelTab}
                  scriptSegments={segments}
                  scriptLoading={uxState === "loading_transcript"}
                  currentSegIdx={currentSegIdx}
                  inputMode={inputMode}
                  onSeekToSegment={jumpToSegment}
                  translationBySegmentIndex={translationBySegmentIndex}
                  scriptTranslationLoading={scriptTranslationLoading}
                  scriptTranslationError={scriptTranslationError}
                  phrasesBySegmentIndex={phrasesBySegmentIndex}
                  vocabHighlightsError={vocabHighlightsError}
                  scriptTextContainerRef={scriptTextContainerRef}
                  handleScriptMouseUp={handleScriptMouseUp}
                  handleScriptWordMouseUp={handleScriptWordMouseUp}
                  handlePhraseMouseEnter={handlePhraseMouseEnter}
                  handlePhraseMouseLeave={handlePhraseMouseLeave}
                  handlePhraseTap={handlePhraseTap}
                  wordItems={wordItems}
                  sentenceItems={sentenceItems}
                  learningError={learningError}
                  learningErrorRetry={learningErrorRetry}
                  learningDeletingId={learningDeletingId}
                  learningUpdatingId={learningUpdatingId}
                  onDeleteLearningItem={requestDeleteLessonCapture}
                  onUpdateLearningItem={updateLessonCapture}
                  bookmarks={bookmarks}
                  bookmarksLoading={bookmarksLoading}
                  bookmarksError={bookmarksError}
                  bookmarksErrorRetry={bookmarksErrorRetry}
                  bookmarkDeletingId={bookmarkDeletingId}
                  onDeleteBookmark={(id) => {
                    setBookmarkDeletingId(id);
                    void deleteBookmark(id)
                      .catch(() => {})
                      .finally(() => setBookmarkDeletingId(null));
                  }}
                  onUpdateBookmarkNote={(id, note) => void updateBookmarkNote(id, note).catch(() => {})}
                  onJumpBookmark={handleBookmarkJump}
                  recorderStatus={recorder.status}
                  recordingClip={recorder.clip}
                  evaluations={evaluations}
                  autoWordMatchEnabled={autoWordMatch}
                  onRetryWordMatch={handleRetryWordMatch}
                  trueEvalQuota={practiceEval.quota}
                  evaluationSummary={evaluationSummary}
                  hasUnreadEvaluation={hasUnreadEvaluation}
                  shadowingPersistence={shadowingPersistence}
                />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        {/* Outside Zen mode the top bar's toggle is the only panel control —
            no second button competes for space when the panel is closed. Zen
            mode hides the top bar, so it keeps this one. */}
        {!showLearningPanel && isZenMode && (
          <div className="fixed inset-x-0 bottom-4 z-[60] flex justify-center md:inset-x-auto md:top-4 md:right-4 md:bottom-auto">
            <button
              onClick={() => setShowLearningPanel(true)}
              aria-expanded={false}
              aria-controls="lesson-panel"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white/60 shadow-sm backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white"
              aria-label="Show lesson panel"
              title="Show lesson panel"
            >
              <PanelRightOpen size={16} />
            </button>
          </div>
        )}

        <AnimatePresence>
          {scriptPopover && (
            <motion.div
              ref={scriptPopoverRef}
              initial={{ opacity: 0, scale: 0.92, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 4 }}
              transition={{ duration: 0.12 }}
              className="fixed z-[80] -translate-x-1/2 -translate-y-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-2.5 shadow-xl backdrop-blur-xl flex flex-wrap items-center gap-1.5"
              style={{ left: scriptPopover.x, top: scriptPopover.y, maxWidth: `${SCRIPT_POPOVER_MAX_WIDTH_PX}px` }}
              tabIndex={0}
              role="dialog"
              aria-modal="false"
              aria-label="Script selection actions"
              aria-describedby="script-selection-actions-help"
            >
              {scriptPopoverSavedItem && (
                <div className="flex w-full items-center gap-1 rounded-lg bg-[var(--green)]/15 px-2.5 py-1 text-xs font-medium text-[var(--green)]">
                  <Check size={12} /> Already saved as {scriptPopoverSavedItem.type}
                </div>
              )}
              <div className="w-full rounded-xl bg-[var(--surface-2)] px-2.5 py-2">
                {/* Canonical learning form vs. the exact inflected surface
                    text — deterministic, independent of the translation
                    fetch below. Only shown when they actually differ (e.g.
                    "give up" vs. the selected "given up"); a plain word
                    selection with no canonicalForm renders nothing extra
                    here. */}
                {canonicalFormDiffersFromSurface(scriptPopover.canonicalForm, scriptPopover.selectedText) && (
                  <div className="mb-1.5">
                    <div className="text-sm font-semibold text-[var(--text)]">{scriptPopover.canonicalForm}</div>
                    <div className="text-xs text-[var(--text-faint)]">
                      In this sentence: {scriptPopover.selectedText}
                    </div>
                  </div>
                )}
                {scriptPopoverPreviewLoading ? (
                  <div className="h-3.5 w-24 animate-pulse rounded bg-white/10" />
                ) : scriptPopoverPreview?.wordDetails ? (
                  <div className="flex items-start gap-2">
                    {scriptPopoverPreview.image && (
                      <img
                        src={scriptPopoverPreview.image.thumbnailUrl}
                        alt={scriptPopover.selectedText}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                      />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--text)]">
                          {scriptPopover.selectedText}
                        </span>
                        {scriptPopoverPreview.wordDetails.phonetic && (
                          <span className="text-xs text-[var(--text-muted)]">
                            {scriptPopoverPreview.wordDetails.phonetic}
                          </span>
                        )}
                        {scriptPopoverPreview.wordDetails.audioUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              const audioUrl = scriptPopoverPreview.wordDetails?.audioUrl;
                              if (audioUrl) void new Audio(audioUrl).play().catch(() => {});
                            }}
                            className="text-[var(--text-faint)] transition-colors hover:text-[var(--accent)]"
                            aria-label="Play pronunciation"
                          >
                            <Volume2 size={13} />
                          </button>
                        )}
                        {scriptPopoverPreview.wordDetails.partOfSpeech && (
                          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
                            {scriptPopoverPreview.wordDetails.partOfSpeech.charAt(0).toUpperCase() + scriptPopoverPreview.wordDetails.partOfSpeech.slice(1)}
                          </span>
                        )}
                      </div>
                      {scriptPopoverPreview.wordDetails.definition && (
                        <p className="line-clamp-2 text-xs leading-snug text-[var(--text-muted)]">
                          {scriptPopoverPreview.wordDetails.definition}
                        </p>
                      )}
                      {scriptPopoverPreview.translation && (
                        <p className="text-sm font-medium text-[var(--accent)]">
                          {scriptPopoverPreview.translation.text}
                        </p>
                      )}
                      {scriptPopoverPreview.image && (
                        <a
                          href={scriptPopoverPreview.image.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate text-xs text-[var(--text-faint)] hover:text-[var(--text-muted)]"
                        >
                          {scriptPopoverPreview.image.attribution}
                        </a>
                      )}
                    </div>
                  </div>
                ) : scriptPopoverPreview?.translation ? (
                  <p className="text-sm font-medium text-[var(--accent)]">
                    {scriptPopoverPreview.translation.text}
                  </p>
                ) : null}

                {!scriptPopoverPreviewLoading && scriptPopoverPreviewError && (
                  <p className="text-xs font-medium text-[var(--accent)]">
                    {scriptPopoverPreview?.translationError?.message ?? "Translation unavailable, try again shortly."}{" "}
                    <button
                      type="button"
                      onClick={retryScriptPopoverPreview}
                      className="underline underline-offset-2 hover:no-underline"
                    >
                      Retry
                    </button>
                  </p>
                )}

                {/* Deterministic structural metadata from the highlight itself —
                    independent of the translation fetch above, so it renders even
                    while that's loading or has failed. Omitted entirely (no empty
                    placeholder) when this highlight has no reusable pattern. */}
                {scriptPopover.learningPattern && (
                  <div className="mt-1.5 border-t border-[var(--border)]/60 pt-1.5">
                    <div className="text-xs font-bold text-[var(--text-faint)]">
                      Pattern
                    </div>
                    <p className="whitespace-pre-wrap break-words text-xs font-medium leading-snug text-[var(--text-muted)]">
                      {scriptPopover.learningPattern}
                    </p>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-[var(--surface-2)] p-1">
                {scriptPopoverSavedFeedback ? (
                  <span className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--green)]">
                    <Check size={13} />
                    Saved
                  </span>
                ) : learningSaving ? (
                  <span className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                    <Loader2 size={13} className="animate-spin" />
                    Saving…
                  </span>
                ) : (
                  <>
                    <button
                      onClick={() => handleScriptPopoverAction("word")}
                      disabled={scriptPopover.selectedWordCount !== 1}
                      className={clsx(
                        "flex items-center gap-1 rounded-lg px-3 py-2.5 sm:px-2.5 sm:py-1.5 text-xs font-medium transition-colors disabled:opacity-30 disabled:hover:bg-transparent hover:bg-white/10",
                        scriptSelectedType === "word"
                          ? "bg-white/10 text-[var(--accent)] ring-1 ring-[var(--accent-border)]"
                          : "text-[var(--text-muted)] hover:text-[var(--accent)]"
                      )}
                      title="Save word (W)"
                    >
                      <Type size={13} /> Word
                    </button>
                    <button
                      onClick={() => handleScriptPopoverAction("phrase")}
                      disabled={scriptPopover.selectedWordCount < 2}
                      className={clsx(
                        "flex items-center gap-1 rounded-lg px-3 py-2.5 sm:px-2.5 sm:py-1.5 text-xs font-medium transition-colors disabled:opacity-30 disabled:hover:bg-transparent hover:bg-white/10",
                        scriptSelectedType === "phrase"
                          ? "bg-white/10 text-[var(--accent)] ring-1 ring-[var(--accent-border)]"
                          : "text-[var(--text-muted)] hover:text-[var(--accent)]"
                      )}
                      title="Save phrase (P)"
                    >
                      <Quote size={13} /> Phrase
                    </button>
                    <button
                      onClick={() => handleScriptPopoverAction("sentence")}
                      className="flex items-center gap-1 rounded-lg px-3 py-2.5 sm:px-2.5 sm:py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-white/10 hover:text-[var(--accent)]"
                      title="Save sentence (S)"
                    >
                      <AlignLeft size={13} /> Sentence
                    </button>
                  </>
                )}
              </div>

              <button
                onClick={() => {
                  const segment = segments.find((s) => s.segmentIndex === scriptPopover.segmentIndex);
                  if (!segment) return;
                  requireAuth(() => {
                    void toggleBookmark(segment.segmentIndex, segment.start, segment.text).catch(() => {});
                  });
                }}
                className={clsx(
                  "flex items-center gap-1 rounded-xl border px-3 py-2.5 sm:px-2.5 sm:py-1.5 text-xs font-medium transition-colors",
                  bookmarkedSegmentIndexes.has(scriptPopover.segmentIndex)
                    ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--text-muted)] hover:bg-white/10"
                )}
              >
                <Bookmark size={13} />
                {bookmarkedSegmentIndexes.has(scriptPopover.segmentIndex) ? "Bookmarked" : "Bookmark"}
              </button>

              <button
                onClick={() => handleScriptPopoverAction("note")}
                className="flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2.5 sm:px-2.5 sm:py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-white/10"
              >
                <StickyNote size={13} /> Note
              </button>

              {scriptPopoverNoteMode && (
                <div className="flex w-full items-end gap-1.5 pt-1">
                  <textarea
                    ref={scriptPopoverNoteInputRef}
                    onChange={(e) => {
                      handleLearningNoteChange(e);
                      e.target.style.height = "auto";
                      e.target.style.height = `${e.target.scrollHeight}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        setScriptPopoverNoteMode(false);
                      }
                    }}
                    placeholder="Optional note (Shift+Enter for new line)"
                    rows={2}
                    className="min-w-0 flex-1 resize-none rounded-lg border border-[var(--border)] bg-white/5 px-2 py-1 text-xs leading-snug text-[var(--text)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                  />
                  <button
                    onClick={() => setScriptPopoverNoteMode(false)}
                    className="rounded-lg border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-muted)]"
                  >
                    <Check size={13} />
                  </button>
                </div>
              )}
              <span id="script-selection-actions-help" className="sr-only">
                Actions for selected script text: save word, phrase, sentence, or add note. Keyboard
                shortcuts W, P, and S save word, phrase, and sentence respectively.
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {phraseHoverPreview && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.1 }}
              className="pointer-events-none fixed z-[80] max-w-64 -translate-x-1/2 -translate-y-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg backdrop-blur-xl"
              style={{ left: phraseHoverPreview.x, top: phraseHoverPreview.y - 8 }}
              role="tooltip"
            >
              {canonicalFormDiffersFromSurface(phraseHoverPreview.canonicalForm, phraseHoverPreview.text) ? (
                <>
                  <div className="font-semibold text-[var(--text)]">{phraseHoverPreview.canonicalForm}</div>
                  <div className="text-xs text-[var(--text-faint)]">In this sentence: {phraseHoverPreview.text}</div>
                </>
              ) : (
                <div className="font-semibold text-[var(--text)]">{phraseHoverPreview.text}</div>
              )}
              {phraseHoverPreview.loading ? (
                <div className="mt-1 h-3 w-24 animate-pulse rounded bg-white/10" />
              ) : phraseHoverPreview.data?.translation ? (
                <div className="mt-0.5 text-[var(--accent)]">
                  {phraseHoverPreview.data.translation.text}
                </div>
              ) : phraseHoverPreview.data ? (
                <div className="mt-0.5 text-[var(--text-faint)]">No translation found</div>
              ) : (
                <div className="mt-0.5 text-[var(--text-faint)]">Couldn&apos;t load translation</div>
              )}
              {!phraseHoverPreview.loading && phraseHoverPreview.data?.wordDetails?.definition && (
                <div className="mt-1 line-clamp-2 text-[var(--text-muted)]">
                  {phraseHoverPreview.data.wordDetails.definition}
                </div>
              )}
              {phraseHoverPreview.learningPattern && (
                <div className="mt-1 border-t border-[var(--border)]/60 pt-1">
                  <div className="text-xs font-bold text-[var(--text-faint)]">
                    Pattern
                  </div>
                  <div className="break-words text-[var(--text-muted)]">{phraseHoverPreview.learningPattern}</div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {showReplayHint && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            role="status"
            className="fixed left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] shadow-xl backdrop-blur-xl"
          >
            <span>
              Tip: press{" "}
              <kbd className="rounded border border-[var(--border-strong)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
                Shift + Space
              </kbd>{" "}
              to replay the sentence
            </span>
            <button
              type="button"
              onClick={() => setShowReplayHint(false)}
              className="text-[var(--text-faint)] transition-colors hover:text-[var(--text)]"
              aria-label="Dismiss hint"
            >
              <X size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingDeleteItem && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            role="status"
            className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] shadow-xl backdrop-blur-xl"
          >
            <span className="max-w-[14rem] truncate">Removed &ldquo;{pendingDeleteItem.term}&rdquo;</span>
            <button
              type="button"
              onClick={undoDeleteLessonCapture}
              className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-[var(--accent)] transition-colors hover:bg-white/20"
            >
              <Undo2 size={12} /> Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* One-time Shadowing onboarding hint — see "Shadowing Evaluation
          Improvement Plan" Part B §B7/§B14. Anchored to the control bar
          area (bottom-of-screen, mirroring the undo-toast's positioning)
          rather than the top-of-screen replay hint, since it's pointing at
          Record/Evaluate, not the script. Stays until dismissed — no
          auto-timeout, since it also doubles as a first-run explanation. */}
      <AnimatePresence>
        {showShadowingHint && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            role="status"
            className="fixed bottom-20 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] shadow-xl backdrop-blur-xl"
          >
            <span>Record yourself, listen back, then evaluate your pronunciation.</span>
            <button
              type="button"
              onClick={dismissShadowingHint}
              className="shrink-0 text-[var(--text-faint)] transition-colors hover:text-[var(--text)]"
              aria-label="Dismiss hint"
            >
              <X size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compact mobile result notification — shown only when a successful
          evaluation completes while the user isn't already viewing the
          Evaluation tab, on a viewport narrow enough that the right panel
          may be off-screen. Never auto-scrolls; "View details" is the only
          thing that navigates there. See Part B §B4/§B9. */}
      <AnimatePresence>
        {mobileEvalNotice && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2 }}
            role="status"
            aria-live="polite"
            className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--text)] shadow-2xl backdrop-blur-xl md:hidden"
          >
            <span className="min-w-0 flex-1 truncate">
              {mobileEvalNotice.score !== null ? (
                <>Pronunciation score: {Math.round(mobileEvalNotice.score)}</>
              ) : (
                "Pronunciation evaluation is ready"
              )}
              {mobileEvalNotice.feedbackTitle ? ` · ${mobileEvalNotice.feedbackTitle}` : ""}
            </span>
            <button
              type="button"
              onClick={handleOpenEvaluationDetails}
              className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-[var(--accent)] transition-colors hover:bg-white/20"
            >
              View details
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The ready card's buttons: one per row on a phone, a row from sm. */
const READY_BUTTONS = "mt-1 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3";

/** The ready card's buttons while the transcript loads, each the size of the real one. */
function ReadyCardButtonsSkeleton({ count }: { count: number }) {
  return (
    <div className={READY_BUTTONS}>
      {Array.from({ length: count }, (_, i) => (
        // The first is the filled button (36px), the others are outlined (38px).
        <Skeleton key={i} dark className={clsx("w-full rounded-xl", i === 0 ? "h-9 sm:w-48" : "h-[38px] sm:w-40")} />
      ))}
    </div>
  );
}
