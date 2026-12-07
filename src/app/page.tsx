"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import {
  AlertCircle,
  ArrowRight,
  AudioLines,
  BookOpen,
  ChartColumn,
  CheckCheck,
  Flame,
  Headphones,
  Keyboard,
  Repeat,
  Sparkles,
  Video,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { isValidYouTubeUrl } from "@/lib/utils/url";
import { useAuth } from "@/context/auth";

/*
 * The landing page: what a signed-out visitor sees (a signed-in one goes to
 * the Dashboard). .claude/app-audit-followups-plan.md, phase 3:
 * - The page's own look, the one exception to the design guide's "solid
 *   surfaces, no entrance animation" (the owner's choice, 2026-12-07): two
 *   blurred colour blobs behind everything, in the app's indigo and the
 *   Listening blue, and the hero, link box and feature cards rise in on load
 *   (not under reduced motion). The cards themselves are the app's solid
 *   white card, so text stays crisp over the colour; the header is the
 *   guide's sticky header.
 * - The three practice modes, by the app's names and icons, each with a line
 *   saying what it is; the start button follows the choice.
 * - Copy for the whole app (the three modes, feedback, pronunciation,
 *   vocabulary, reports, the daily habit), not only Dictation.
 */

type StudyMode = "dictation" | "listening" | "shadowing";

const MODES: { value: StudyMode; label: string; line: string; icon: LucideIcon }[] = [
  { value: "dictation", label: "Dictation", line: "Type each sentence you hear", icon: Keyboard },
  { value: "listening", label: "Listening", line: "Follow along with the script", icon: Headphones },
  { value: "shadowing", label: "Shadowing", line: "Repeat each sentence aloud", icon: AudioLines },
];

function practiceHref(videoId: string, mode: StudyMode): string {
  return mode === "dictation" ? `/dictation/${videoId}` : `/dictation/${videoId}?mode=${mode}`;
}

function ModeChooser({ mode, onChange }: { mode: StudyMode; onChange: (mode: StudyMode) => void }) {
  return (
    <fieldset className="text-left">
      <legend className="mb-2 text-sm font-semibold text-ink">How do you want to practise?</legend>
      {/* Rows on a phone (a third of 320px is too narrow for "Shadowing" and its line), three columns from sm. */}
      <div className="grid gap-2 sm:grid-cols-3">
        {MODES.map((m) => {
          const on = mode === m.value;
          const Icon = m.icon;
          return (
            <label
              key={m.value}
              className={clsx(
                "flex min-h-10 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-primary-500/40 sm:flex-col sm:items-start sm:gap-1 sm:p-3",
                on ? "border-primary-500 bg-primary-50" : "border-line bg-white hover:border-primary-300"
              )}
            >
              <input
                type="radio"
                name="landing-mode"
                value={m.value}
                checked={on}
                onChange={() => onChange(m.value)}
                className="sr-only"
              />
              <span className={clsx("flex w-28 shrink-0 items-center gap-1.5 text-sm font-semibold sm:w-auto", on ? "text-primary-700" : "text-ink")}>
                <Icon size={18} aria-hidden="true" className={on ? "text-primary-600" : "text-muted"} />
                {m.label}
              </span>
              <span className="min-w-0 text-xs leading-snug text-muted">{m.line}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

const LANDING_FEATURES: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: Repeat,
    title: "One sentence at a time",
    description: "The video waits while you replay, slow down or ask for a hint.",
  },
  {
    icon: CheckCheck,
    title: "Feedback on every answer",
    description: "See the words you missed and ask the AI why.",
  },
  {
    icon: AudioLines,
    title: "Pronunciation scores",
    description: "Record yourself and see how clearly you said each word.",
  },
  {
    icon: BookOpen,
    title: "Your own vocabulary",
    description: "Save words from the script and review them with flashcards.",
  },
  {
    icon: ChartColumn,
    title: "Round reports",
    description: "Your accuracy, the sentences to redo and an AI summary.",
  },
  {
    icon: Flame,
    title: "A daily habit",
    description: "A daily goal, a streak and a weekly league.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const reduceMotion = useReducedMotion();
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<StudyMode>("dictation");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  /** Rises in on load; under reduced motion it's simply there. */
  const riseIn = (delay: number) =>
    reduceMotion ? { initial: false as const } : { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, delay } };

  const handleStart = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!url.trim()) {
      setError("Please paste a YouTube URL.");
      return;
    }

    if (!isValidYouTubeUrl(url.trim())) {
      setError("That doesn't look like a valid YouTube URL.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/video/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await res.json();

      if (!res.ok || data.status !== "ok") {
        setError(data.message ?? "Failed to resolve the video. Please try again.");
        return;
      }

      router.push(practiceHref(data.videoId, mode));
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  // While sign-in is checked (and on the way to the Dashboard): the page's
  // colour only. Never "Loading…" text, and never the landing page for a
  // signed-in learner (design guide §4).
  if (authLoading || user) {
    return <main aria-busy="true" aria-label="Loading" className="min-h-screen w-full bg-page" />;
  }

  const modeLabel = MODES.find((m) => m.value === mode)!.label;

  return (
    <div className="relative flex min-h-screen w-full flex-col bg-page font-sans text-ink antialiased">
      {/* The colour behind the page: a layer of its own that clips the blobs,
          so they never widen the page. The header isn't inside it, so it
          still sticks (an overflow-hidden page box would stop it). */}
      <div aria-hidden="true" data-testid="landing-backdrop" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-[10%] -top-[10%] h-[40%] w-[40%] rounded-full bg-primary-300 opacity-50 blur-[120px]" />
        <div className="absolute bottom-[10%] right-0 h-[40%] w-[40%] rounded-full bg-listen/30 blur-[120px]" />
      </div>

      <div className="relative flex flex-1 flex-col">
        <header className="sticky top-0 z-30 w-full border-b border-line bg-white/95 px-6 py-4 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            {/* The app header's brand (AppHeader), without the link: this is the page it links to. */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm sm:h-10 sm:w-10" aria-hidden="true">
                <Headphones size={20} />
              </span>
              <span className="max-[359px]:sr-only">
                <span className="block text-lg font-bold leading-none tracking-tight text-ink sm:text-xl">
                  Dicta<span className="text-primary-600">Learn</span>
                </span>
                <span className="text-xs font-medium uppercase tracking-wide text-muted">Studio</span>
              </span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={openAuthModal}
                className="tap rounded-lg px-3 py-2 text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                Sign in
              </button>
              <a
                href="#landing-youtube-url"
                className="tap press rounded-xl bg-hero px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-hero-2"
              >
                Get started
              </a>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 py-16">
          <section className="mx-auto mb-16 max-w-3xl pt-8 text-center">
            <motion.div {...riseIn(0)}>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-100 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">
                <Sparkles size={14} aria-hidden="true" className="text-primary-600" />
                <span>Listen · Type · Speak</span>
              </div>
              <h1 className="mb-6 text-4xl font-semibold leading-tight tracking-tight text-balance text-ink md:text-6xl">
                Learn English from <span className="text-primary-600">any YouTube video</span>
              </h1>
              <p className="mx-auto mb-8 max-w-2xl text-lg leading-relaxed text-muted md:text-xl">
                Paste a link and practise it sentence by sentence.
              </p>
            </motion.div>

            <motion.form
              {...riseIn(0.1)}
              onSubmit={handleStart}
              className="mx-auto flex max-w-2xl flex-col gap-4 rounded-2xl border border-line bg-white p-3 shadow-xs transition-colors focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/30 md:p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex flex-1 items-center">
                  <Video className="absolute left-4 text-muted" size={20} aria-hidden="true" />
                  <input
                    id="landing-youtube-url"
                    type="text"
                    inputMode="url"
                    aria-label="YouTube URL"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "landing-url-error" : undefined}
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      setError(null);
                    }}
                    placeholder="Paste YouTube URL here (e.g. https://www.youtube.com/...)"
                    className="w-full border-none bg-transparent py-3 pr-4 pl-12 text-base text-ink placeholder:text-muted outline-none focus:ring-0"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="press flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary-600 px-8 py-3 font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "Loading…" : `Start ${modeLabel}`}{" "}
                  {!submitting && <ArrowRight size={18} aria-hidden="true" />}
                </button>
              </div>
              <ModeChooser mode={mode} onChange={setMode} />
            </motion.form>
            {error && (
              <p id="landing-url-error" role="alert" className="mt-3 flex items-center justify-center gap-1.5 text-sm text-danger-ink">
                <AlertCircle size={16} aria-hidden="true" className="shrink-0" />
                {error}
              </p>
            )}
            <p className="mt-4 text-sm text-muted">Start without signing in. Sign in to save your progress, words and pronunciation scores.</p>
          </section>

          <section className="mt-12 grid w-full gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {LANDING_FEATURES.map((feature, i) => (
              <motion.div key={feature.title} {...riseIn(0.2 + (i % 3) * 0.1)}>
                <LandingFeatureCard icon={<feature.icon size={24} aria-hidden="true" />} title={feature.title} description={feature.description} />
              </motion.div>
            ))}
          </section>
        </main>
      </div>
    </div>
  );
}

function LandingFeatureCard({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="h-full rounded-2xl border border-line bg-white p-6 shadow-xs transition-colors hover:border-primary-500/40">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-600">{icon}</div>
      <h2 className="mb-2 text-lg font-semibold text-ink">{title}</h2>
      <p className="text-sm leading-relaxed text-muted">{description}</p>
    </div>
  );
}
