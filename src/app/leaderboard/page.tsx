"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { CalendarCheck, Check, Crown, Layers, Shield, Trophy } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import AppFooter from "@/components/AppFooter";
import { CardHeading } from "@/components/CardHeading";
import { PageHeading } from "@/components/PageHeading";
import { CardHeadingSkeleton, Skeleton, SkeletonLine } from "@/components/Skeleton";
import { ProfileDialog } from "@/components/ProfileDialog";
import { LeagueAllTimeRows, LeagueWeekRows } from "@/components/league/LeagueRows";
import { LeaguePrivacyNotice } from "@/components/league/LeaguePrivacyNotice";
import { useAuth } from "@/context/auth";
import { useReveal } from "@/hooks/useReveal";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import { DEMOTION_COUNT, DEMOTION_MIN_GROUP, LEAGUE_TIERS, PROMOTION_COUNT, formatLeagueReset, lastWeekResultText, leagueName, zoneText } from "@/lib/leagues/tiers";
import { useLeaderboardQuery } from "@/lib/queries/leaderboard";
import type { LeagueTier } from "@/lib/types/leaderboard";

const card = "rounded-2xl border border-line bg-white p-5 shadow-xs";

/** Each league's medal colour, for its disc in the Leagues list (`.tier-disc`). */
const TIER_DISC: Record<LeagueTier, string> = {
  1: "[--tier:var(--color-bronze)]",
  2: "[--tier:var(--color-silver)]",
  3: "[--tier:var(--color-gold)]",
  4: "[--tier:var(--color-platinum)]",
  5: "[--tier:var(--color-diamond)]",
  6: "[--tier:var(--color-master)]",
};

/**
 * The all-time rows while they load: the top five (the podium rows are taller
 * where the avatars hide) and your own row below them.
 */
function AllTimeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the all-time ranking">
      <div className="@container space-y-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={clsx(
              "flex items-center gap-2.5 px-2.5",
              i < 3 ? "h-[50px] max-[359px]:h-[42px] @max-[17rem]:h-[42px]" : "h-[50px] max-[359px]:h-[38px] @max-[17rem]:h-[38px]"
            )}
          >
            <Skeleton className="size-5 shrink-0 rounded-full" />
            <Skeleton className="size-8 shrink-0 rounded-full max-[359px]:hidden @max-[17rem]:hidden" />
            <SkeletonLine height="h-5" width="w-28" className="min-w-0 flex-1" />
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
        <Skeleton className="h-[38px] w-full rounded-xl" />
      </div>
      <p className="mt-2 text-xs text-muted">Updated hourly.</p>
    </div>
  );
}

/**
 * The board while it loads (.claude/tabs-polish-plan.md, 2a): this week's
 * card with ten rows, and beside it (below it on a phone) the leagues, the
 * all-time ranking and the privacy card, each the size of the real one. The
 * "Last week" card, which only some learners have, isn't held.
 */
function LeaderboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the leaderboard" className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      <div className={clsx(card, "lg:col-span-8")}>
        <CardHeadingSkeleton width="w-48" sub="w-52" className="mb-4" />
        <Skeleton className="mb-3 h-14 w-full rounded-xl sm:h-9" />
        <div className="space-y-1">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="flex h-[54px] items-center gap-2.5 px-2.5">
              <Skeleton className="size-5 shrink-0 rounded-full" />
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <span className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-2.5 w-14" />
              </span>
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
        <SkeletonLine height="h-4" width="w-48" className="mt-3" />
      </div>
      <div className="space-y-5 lg:col-span-4">
        <div className={card}>
          <CardHeadingSkeleton width="w-20" sub={null} className="mb-3" />
          <div className="space-y-1.5">
            {Array.from({ length: LEAGUE_TIERS.length }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className={card}>
          <CardHeadingSkeleton width="w-20" sub={null} className="mb-3" />
          <AllTimeSkeleton />
        </div>
        <div className={card}>
          <CardHeadingSkeleton width="w-28" sub={null} className="mb-2" />
          <p className="mb-3 text-sm leading-relaxed text-muted">{PRIVACY_TEXT}</p>
          <Skeleton className="h-[92px] w-full rounded-xl md:h-[72px] lg:h-[112px] xl:h-[92px]" />
        </div>
      </div>
    </div>
  );
}

const PRIVACY_TEXT =
  "Everyone takes part under a generated nickname unless they choose a public name or hide. Boards show names, weekly XP, streaks and kudos — never emails or photos.";

function TierLadder({ current }: { current: LeagueTier }) {
  return (
    <section aria-labelledby="ladder-heading" className={card}>
      <CardHeading id="ladder-heading" icon={Layers} title="Leagues" className="mb-3" />
      <ol data-testid="tier-ladder" className="space-y-1.5">
        {[...LEAGUE_TIERS].reverse().map((t) => (
          <li
            key={t}
            aria-current={t === current ? "step" : undefined}
            className={clsx(
              "flex items-center justify-between rounded-lg px-3 py-1.5 text-sm",
              t === current ? "bg-primary-50 font-bold text-primary-700" : t < current ? "text-muted" : "text-ink"
            )}
          >
            <span className="flex items-center gap-2.5">
              <span aria-hidden="true" data-tier-disc={t} className={clsx("tier-disc size-4 shrink-0 rounded-full", TIER_DISC[t])} />
              {leagueName(t)}
            </span>
            {t === current ? <span className="text-xs font-semibold">You are here</span> : t < current ? <Check size={14} aria-label="passed" /> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The leaderboard (plan §4.4): the learner's whole league group this week
 * (≤ 30) with promotion and demotion zones, the league ladder, last week's
 * result, the all-time top 5, and how the learner appears — with a way to
 * change it (D7). Reading it also places an eligible learner in this
 * week's group (fn_league_board, migration 050).
 */
export default function LeaderboardPage() {
  return (
    <PageTransition>
      <LeaderboardContent />
    </PageTransition>
  );
}

function LeaderboardContent() {
  const { user, loading, openAuthModal } = useAuth();
  const userId = user?.id;
  const week = useLeaderboardQuery(userId, "week");
  const allTime = useLeaderboardQuery(userId, "all", !!week.data && week.data.status !== "hidden");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const returnRef = useRef<HTMLElement | null>(null);
  const openPreferences = () => {
    returnRef.current = document.activeElement as HTMLElement | null;
    setPrefsOpen(true);
  };
  const board = week.data;
  const zone = board ? zoneText(board) : null;
  // Nothing yet (signing in, or the first request): the board's placeholder, then it fades in over it.
  const reveal = useReveal(!board);
  const revealAllTime = useReveal(!allTime.data);

  return (
    <div className="relative flex w-full flex-1 flex-col bg-page font-sans text-ink antialiased">
      <main className={clsx("mx-auto flex w-full flex-1 flex-col gap-6 py-8", PAGE_WIDTH_CLASS.wide, PAGE_PADDING_CLASS.wide)}>
        <PageHeading
          title="Leaderboard"
          icon={Trophy}
          iconClassName="text-reward"
          sub={`Weekly leagues ranked by XP. The top ${PROMOTION_COUNT} move up; in groups of ${DEMOTION_MIN_GROUP} or more, the bottom ${DEMOTION_COUNT} move down.`}
        />

        {!loading && !user ? (
          <section className={card}>
            <p className="text-sm text-muted">Sign in to see your league.</p>
            <button onClick={openAuthModal} className="tap mt-3 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">
              Sign in
            </button>
          </section>
        ) : week.isError && !board ? (
          <p className="text-sm text-danger-ink">The leaderboard isn&apos;t available right now. Please try again later.</p>
        ) : (
          <div className={reveal}>
            {!board ? (
              <LeaderboardSkeleton />
            ) : (
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                <section aria-labelledby="week-heading" className={clsx(card, "lg:col-span-8")}>
                  <CardHeading
                    id="week-heading"
                    icon={Trophy}
                    tone="reward"
                    title={`${leagueName(board.tier)} League · this week`}
                    sub={
                      <span className="tabular-nums">
                        {board.status === "member" && <>{board.rows.length} in your group · </>}
                        Resets {formatLeagueReset(board.weekEndsAt)}
                      </span>
                    }
                    className="mb-4"
                  />
                  {board.status === "hidden" ? (
                    <div data-testid="leaderboard-hidden" className="space-y-2 text-sm text-muted">
                      <p>You&apos;re hidden from leaderboards, so you don&apos;t see them either.</p>
                      <button type="button" onClick={openPreferences} className="font-semibold text-primary-600 hover:text-primary-700">
                        Show me in Preferences
                      </button>
                    </div>
                  ) : board.status === "not_joined" ? (
                    <p data-testid="leaderboard-not-joined" className="text-sm text-muted">
                      Practice anything this week to join this week&apos;s {leagueName(board.tier)} league.
                    </p>
                  ) : (
                    <>
                      {zone && (
                        <p data-testid="leaderboard-zone" className="mb-3 rounded-xl bg-surface px-3 py-2 text-sm text-ink">
                          {zone}
                        </p>
                      )}
                      <LeagueWeekRows rows={board.rows} userId={userId} showZones />
                      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                        <span className="flex items-center gap-1.5">
                          <span className="h-2.5 w-1 rounded-full bg-success" aria-hidden="true" /> Promotion zone
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="h-2.5 w-1 rounded-full bg-danger" aria-hidden="true" /> Demotion zone
                        </span>
                      </p>
                    </>
                  )}
                </section>

                <div className="space-y-5 lg:col-span-4">
                  <TierLadder current={board.tier} />

                  {board.lastWeek && (
                    <section aria-labelledby="last-week-heading" className={card}>
                      <CardHeading id="last-week-heading" icon={CalendarCheck} title="Last week" className="mb-2" />
                      <p data-testid="leaderboard-last-week" className="text-sm text-ink">
                        You {lastWeekResultText(board.lastWeek)}
                        {board.lastWeek.xp !== null && <span className="text-muted"> · {board.lastWeek.xp.toLocaleString()} XP</span>}
                      </p>
                    </section>
                  )}

                  {board.status !== "hidden" && (
                    <section aria-labelledby="alltime-heading" className={card}>
                      <CardHeading id="alltime-heading" icon={Crown} title="All time" className="mb-3" />
                      <div className={revealAllTime}>
                        {allTime.data ? (
                          <>
                            <LeagueAllTimeRows rows={allTime.data.rows} you={allTime.data.you} youName={allTime.data.displayName} />
                            <p className="mt-2 text-xs text-muted">Updated hourly.</p>
                          </>
                        ) : allTime.isError ? (
                          <p className="text-sm text-muted">Couldn&apos;t load the all-time ranking.</p>
                        ) : (
                          <AllTimeSkeleton />
                        )}
                      </div>
                    </section>
                  )}

                  <section aria-labelledby="privacy-heading" data-testid="leaderboard-privacy" className={card}>
                    <CardHeading id="privacy-heading" icon={Shield} title="Your privacy" className="mb-2" />
                    <p className="mb-3 text-sm leading-relaxed text-muted">{PRIVACY_TEXT}</p>
                    {board.status === "hidden" ? (
                      <button type="button" onClick={openPreferences} className="tap text-sm font-semibold text-primary-600 hover:text-primary-700">
                        Change name or visibility
                      </button>
                    ) : (
                      userId && <LeaguePrivacyNotice userId={userId} displayName={board.displayName} onOpenPreferences={openPreferences} persistent />
                    )}
                  </section>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <AppFooter />
      {prefsOpen && <ProfileDialog onClose={() => setPrefsOpen(false)} returnFocusRef={returnRef} />}
    </div>
  );
}
