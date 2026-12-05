"use client";

import { useEffect, useId, useRef } from "react";
import { clsx } from "clsx";
import { ChevronDown, FileText, FileUp, GraduationCap, History, Keyboard, Monitor, RefreshCw, X, type LucideIcon } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { DICTATION_SHORTCUTS, GENERAL_SHORTCUTS, SHADOWING_SHORTCUTS } from "../constants";
import type { PracticeQuotaState } from "../usePracticeEvaluation";
import type { PracticeMode, ShortcutEntry, VideoSizeMode } from "../types";

/** Compact "{h}h {m}m"/"{m}m {ss}s"/"{s}s" duration — mirrors the same
 *  formatter used in EvaluationTab so the two Azure-usage surfaces (the
 *  short inline line in the Evaluation tab and this full breakdown) always
 *  read the same way. */
function formatCompactDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    const remSeconds = seconds % 60;
    return remSeconds === 0 ? `${minutes}m` : `${minutes}m ${remSeconds.toString().padStart(2, "0")}s`;
  }
  const hours = Math.floor(seconds / 3600);
  const remMinutes = Math.floor((seconds % 3600) / 60);
  return remMinutes === 0 ? `${hours}h` : `${hours}h ${remMinutes}m`;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, summary, [tabindex]:not([tabindex="-1"])';

function ShortcutGroup({ title, shortcuts }: { title: string; shortcuts: ShortcutEntry[] }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-[var(--text-faint)]">{title}</p>
      <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
        {shortcuts.map((shortcut) => (
          <div key={shortcut.keys + shortcut.label} className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[var(--text-muted)]">{shortcut.label}</span>
            <kbd className="shrink-0 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--text-muted)]">
              {shortcut.keys}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A group of settings: its heading (amber, with an icon) over the card that holds its rows. */
function Section({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className={GROUP_HEADING}>
        <Icon size={16} aria-hidden="true" className="shrink-0" />
        {title}
      </h3>
      {children}
    </section>
  );
}

const GROUP_HEADING = "flex items-center gap-1.5 px-1 text-sm font-bold text-[var(--accent)]";

/** A group's settings, one row each, a line between them. */
function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]">
      {children}
    </div>
  );
}

/** An on/off setting: its state shows in the track, and screen readers hear it as a switch. */
function SettingSwitch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-description` : undefined}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/5"
    >
      <span className="min-w-0 flex-1">
        <span id={`${id}-label`} className="block text-sm font-semibold text-[var(--text)]">
          {label}
        </span>
        {description && (
          <span id={`${id}-description`} className="mt-0.5 block text-xs leading-snug text-[var(--text-muted)]">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={clsx(
          "relative h-6 w-10 shrink-0 rounded-full border transition-colors",
          checked ? "border-[var(--accent)] bg-[var(--accent)]" : "border-[var(--border-strong)] bg-[var(--surface)]"
        )}
      >
        <span
          className={clsx(
            "absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full transition-transform",
            checked ? "translate-x-4 bg-[#1a1206]" : "bg-[var(--text-muted)]"
          )}
        />
      </span>
    </button>
  );
}

/** Two or three choices side by side, one of them chosen. */
function Segmented<T extends string>({
  label,
  description,
  value,
  options,
  onChange,
}: {
  label: string;
  description?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2 px-3 py-3">
      <p id={`${id}-label`} className="text-sm font-semibold text-[var(--text)]">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        className="flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={clsx(
              "min-h-8 flex-1 rounded-full px-3 text-xs font-semibold transition-colors pointer-coarse:min-h-10",
              value === option.value ? "bg-[var(--accent)] text-[#1a1206]" : "text-[var(--text-muted)] hover:bg-white/10"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {description && (
        <p id={`${id}-description`} className="text-xs leading-snug text-[var(--text-muted)]">
          {description}
        </p>
      )}
    </div>
  );
}

const SCRIPT_ROW =
  "flex min-h-12 w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-semibold text-[var(--text)] transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50";
const ROW_ICON = "shrink-0 text-[var(--text-muted)]";

/**
 * Settings (practice plan, phase 5): Practice (difficulty, auto-advance,
 * sounds, Shadowing's word match; the mode is on the control bar, in More on
 * a phone, and on the ready card), Display (Hide video, video size), Script
 * (load a file, versions, then the regenerate actions, quiet because they
 * cost AI calls and replace data) and, on wide screens, the keyboard
 * shortcuts, closed until opened. Playback speed lives on the control bar
 * instead: it's used often enough to want in one tap. A floating right-side
 * panel; near full width below `md`.
 */
export function SettingsDrawer({
  open,
  onClose,
  suspended = false,
  hideVideo,
  onHideVideoChange,
  videoSizeMode,
  setVideoSizeMode,
  autoAdvance,
  setAutoAdvance,
  practiceMode,
  setPracticeMode,
  soundEnabled,
  onToggleSound,
  autoWordMatch,
  onToggleAutoWordMatch,
  practiceQuota,
  regenerateTranslation,
  regeneratingTranslation,
  regenerateTranslationError,
  regenerateVocabHighlights,
  regeneratingHighlights,
  regenerateHighlightsError,
  onRegenerateScript,
  regenerating,
  regenerateError,
  pendingRevisionNotice,
  onDismissPendingRevisionNotice,
  onLoadSrtFile,
  srtParsing,
  srtUploadError,
  onOpenScriptVersions,
}: {
  open: boolean;
  onClose: () => void;
  /** A confirmation opened from here is showing: Escape and Tab are its, not the drawer's. */
  suspended?: boolean;
  hideVideo: boolean;
  onHideVideoChange: (value: boolean) => void;
  videoSizeMode: VideoSizeMode;
  setVideoSizeMode: (mode: VideoSizeMode) => void;
  autoAdvance: boolean;
  setAutoAdvance: (updater: (prev: boolean) => boolean) => void;
  practiceMode: PracticeMode;
  setPracticeMode: (mode: PracticeMode) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  autoWordMatch: boolean;
  onToggleAutoWordMatch: () => void;
  /** Optional — undefined when Shadowing/Azure isn't relevant to the caller.
   *  Drives the "Pronunciation evaluation usage" breakdown below. */
  practiceQuota?: PracticeQuotaState;
  regenerateTranslation: () => void;
  regeneratingTranslation: boolean;
  regenerateTranslationError: string | null;
  /** Separate from regenerateTranslation/onRegenerateScript — only re-runs
   *  the deterministic local (winkNLP/EFLLex/SUBTLEX/WordNet, + optional
   *  Azure) vocabulary-highlight pipeline; doesn't touch translation or the
   *  transcript itself. */
  regenerateVocabHighlights: () => void;
  regeneratingHighlights: boolean;
  regenerateHighlightsError: string | null;
  /** Asks first (the page's confirmation): it replaces the script and the session's progress. */
  onRegenerateScript: () => void;
  regenerating: boolean;
  regenerateError: string | null;
  /** Set when a regenerate/manual-save published a different revision while
   *  the current lesson kept showing its own — an explicit Restart is
   *  needed to pick it up. Null when there's nothing to report. */
  pendingRevisionNotice: string | null;
  onDismissPendingRevisionNotice: () => void;
  /** Asks first when there's a script to replace. */
  onLoadSrtFile: () => void;
  srtParsing: boolean;
  srtUploadError: string | null;
  /** Opens the read-only Script Versions dialog (Phase 9). Omitted for
   *  guests — the listing is for signed-in users. */
  onOpenScriptVersions?: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const suspendedRef = useRef(suspended);
  useEffect(() => {
    suspendedRef.current = suspended;
  }, [suspended]);

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const firstFocusable = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    firstFocusable?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (suspendedRef.current) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;

      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.getClientRects().length > 0
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[70] bg-black/50"
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-drawer-title"
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ type: "tween", ease: "easeOut", duration: 0.25 }}
            className="fixed right-4 top-4 bottom-4 z-[75] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-5 overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl backdrop-blur-xl text-[var(--text)]"
          >
            <div className="flex items-center justify-between">
              <h2 id="settings-drawer-title" className="text-base font-semibold text-[var(--text)]">
                Settings
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="tap flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-white/10"
                aria-label="Close settings"
              >
                <X size={16} />
              </button>
            </div>

            <Section title="Practice" icon={GraduationCap}>
              <Card>
              <Segmented
                label="Difficulty"
                description="Easy shows each word's shape as you type; Hard hides it until you ask for a hint."
                value={practiceMode}
                options={[
                  { value: "easy", label: "Easy" },
                  { value: "hard", label: "Hard" },
                ]}
                onChange={setPracticeMode}
              />
                <SettingSwitch
                  label="Auto-advance"
                  description="Check the answer as soon as what you type matches the sentence."
                  checked={autoAdvance}
                  onChange={(value) => setAutoAdvance(() => value)}
                />
                <SettingSwitch label="Sound effects" checked={soundEnabled} onChange={onToggleSound} />
                <SettingSwitch
                  label="Auto Word Match"
                  description="In Shadowing, compare what you said with the script right after you record. Uses your browser's speech recognition: free, but not in every browser."
                  checked={autoWordMatch}
                  onChange={onToggleAutoWordMatch}
                />
              {practiceQuota?.engineConfigured && (
                <div className="flex flex-col gap-1 px-3 py-3">
                  <p className="text-xs font-semibold text-[var(--text)]">Pronunciation evaluation usage</p>
                  <p className="text-sm font-semibold text-[var(--text)] tabular-nums">
                    {formatCompactDuration(practiceQuota.usedSec)} / {formatCompactDuration(practiceQuota.limitSec)} this
                    month
                  </p>
                  <p className="text-xs leading-snug text-[var(--text-muted)]">
                    Shared across everyone using this site, not tracked per person or device — the monthly free Azure
                    Pronunciation Assessment quota resets at the start of each calendar month.
                  </p>
                </div>
              )}
              </Card>
            </Section>

            <Section title="Display" icon={Monitor}>
              <Card>
              <SettingSwitch
                label="Hide video"
                description="Listen without the picture (no subtitles or lips to read). The video is covered and plays on."
                checked={hideVideo}
                onChange={onHideVideoChange}
              />
              <Segmented
                label="Video size"
                value={videoSizeMode}
                options={[
                  { value: "standard", label: "Standard" },
                  { value: "large", label: "Large" },
                ]}
                onChange={setVideoSizeMode}
              />
              </Card>
            </Section>

            <Section title="Script" icon={FileText}>
              <Card>
                <button
                  type="button"
                  onClick={onLoadSrtFile}
                  disabled={srtParsing}
                  title="Replace this video's script by loading a .srt or .vtt subtitle file"
                  className={SCRIPT_ROW}
                >
                  <FileUp size={14} aria-hidden="true" className={ROW_ICON} />
                  {srtParsing ? "Loading…" : "Load a .srt or .vtt file"}
                </button>
                {onOpenScriptVersions && (
                  <button
                    type="button"
                    onClick={onOpenScriptVersions}
                    title="See every version of this video's script, what uses each one, and preview them"
                    className={SCRIPT_ROW}
                  >
                    <History size={14} aria-hidden="true" className={ROW_ICON} />
                    Script versions
                  </button>
                )}
              </Card>
              <p className="mt-1 px-1 text-xs leading-snug text-[var(--text-muted)]">
                If the script, its translation or its highlighted words look wrong, make them again:
              </p>
              <Card>
                <button
                  type="button"
                  onClick={regenerateTranslation}
                  disabled={regeneratingTranslation}
                  title="Re-translate this video's script if the Vietnamese doesn't match the English"
                  className={SCRIPT_ROW}
                >
                  <RefreshCw size={14} aria-hidden="true" className={ROW_ICON} />
                  {regeneratingTranslation ? "Regenerating translation…" : "Regenerate translation"}
                </button>
                <button
                  type="button"
                  onClick={regenerateVocabHighlights}
                  disabled={regeneratingHighlights}
                  title="Re-run difficult-word highlighting for this video's script"
                  className={SCRIPT_ROW}
                >
                  <RefreshCw size={14} aria-hidden="true" className={ROW_ICON} />
                  {regeneratingHighlights ? "Regenerating highlights…" : "Regenerate vocabulary highlights"}
                </button>
                <button
                  type="button"
                  onClick={onRegenerateScript}
                  disabled={regenerating}
                  title="Re-fetch this video's script from YouTube's captions if it doesn't match the audio"
                  className={SCRIPT_ROW}
                >
                  <RefreshCw size={14} aria-hidden="true" className={ROW_ICON} />
                  {regenerating ? "Regenerating…" : "Regenerate script"}
                </button>
              </Card>
              {regenerateError && <p className="text-xs text-[var(--red)]">{regenerateError}</p>}
              {pendingRevisionNotice && (
                <p className="flex items-center justify-between gap-2 text-xs text-[var(--accent)]">
                  <span>{pendingRevisionNotice}</span>
                  <button
                    type="button"
                    onClick={onDismissPendingRevisionNotice}
                    className="tap shrink-0 text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    Dismiss
                  </button>
                </p>
              )}
              {srtUploadError && <p className="text-xs text-[var(--red)]">{srtUploadError}</p>}
              {regenerateTranslationError && <p className="text-xs text-[var(--red)]">{regenerateTranslationError}</p>}
              {regenerateHighlightsError && <p className="text-xs text-[var(--red)]">{regenerateHighlightsError}</p>}
            </Section>

            {/* Keyboards are for wide screens; closed until opened. */}
            <details className="group hidden md:block">
              <summary className={clsx(GROUP_HEADING, "cursor-pointer list-none rounded-lg py-1 hover:bg-white/5 [&::-webkit-details-marker]:hidden")}>
                <Keyboard size={16} aria-hidden="true" className="shrink-0" />
                Keyboard shortcuts
                <ChevronDown size={16} aria-hidden="true" className="ml-auto text-[var(--text-muted)] transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 flex flex-col gap-4">
                <ShortcutGroup title="Dictation" shortcuts={DICTATION_SHORTCUTS} />
                <ShortcutGroup title="Shadowing" shortcuts={SHADOWING_SHORTCUTS} />
                <ShortcutGroup title="General" shortcuts={GENERAL_SHORTCUTS} />
              </div>
            </details>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
