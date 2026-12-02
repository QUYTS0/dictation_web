import { Skeleton } from "@/components/Skeleton";
import { HERO_SURFACE_STYLE } from "./heroSurface";
import { PERFORMANCE_CARD, PERFORMANCE_CARDS, PERFORMANCE_ROW } from "./performanceRow";

/**
 * The Dashboard's loading placeholders (.claude/dashboard-polish-plan.md, A2).
 * Each one uses its card's own layout classes with blocks the size of the
 * content, so the card takes exactly the place its placeholder held. They
 * stand for a typical card (three Today rows, a round in progress, words to
 * review); a shorter one settles once. Nothing here is a value.
 */

const CARD = "rounded-2xl border border-line bg-white shadow-xs";

/** A line of text: the block is shorter than the line it stands in. */
function Line({ height, width, dark }: { height: string; width: string; dark?: boolean }) {
  return (
    <span className={`flex max-w-full items-center ${height}`}>
      <Skeleton dark={dark} className={`h-[60%] ${width}`} />
    </span>
  );
}

/** A card's heading (CardHeading): icon tile, title, and the line under it. */
function HeadingSkeleton({ width, sub = "w-40", subHeight = "h-5" }: { width: string; sub?: string | null; subHeight?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Skeleton className="size-8 shrink-0 rounded-lg" />
      <div className="min-w-0">
        <Line height="h-5" width={width} />
        {sub && <Line height={subHeight} width={`max-w-full ${sub}`} />}
      </div>
    </div>
  );
}

/** The level bar while XP loads (in the hero itself, too). */
export function LevelSkeleton() {
  return (
    <div aria-hidden="true" data-testid="hero-level-pending" className="border-t border-white/10 pt-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <Line dark height="h-4" width="w-16" />
        <Line dark height="h-4" width="w-28" />
      </div>
      <Skeleton dark className="h-1.5 w-full rounded-full" />
    </div>
  );
}

/** The weekly track while the week loads (in the hero itself, too). */
export function WeeklyTrackSkeleton() {
  return (
    <div aria-hidden="true" data-testid="weekly-track-pending" className="pt-2">
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <Line dark height="h-4" width="w-48" />
        {/* On a small phone the count takes its own line. */}
        <span className="block max-[389px]:w-full">
          <Line dark height="h-4" width="w-24" />
        </span>
      </div>
      <div className="grid grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex flex-col items-center">
            <Skeleton dark className="mb-2 h-4 w-7" />
            <Skeleton dark className="size-6 rounded-full lg:size-7" />
            <span className="mt-1.5 h-4" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Today's practice time while the week loads (in the hero itself, too). */
export function TodayTargetSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Line dark height="h-5" width="w-20" />
        <Line dark height="h-5" width="w-20" />
      </div>
      <Skeleton dark className="h-2.5 w-full rounded-full" />
    </div>
  );
}

/** One Today row still unknown (in the hero itself, too). */
export function TodayRowSkeleton() {
  return (
    <li aria-hidden="true" data-testid="today-row-pending" className="flex h-[37px] items-center gap-2.5">
      <Skeleton dark className="size-3.5 shrink-0 rounded-full" />
      <Skeleton dark className="h-3.5 w-1/2" />
    </li>
  );
}

export function HeroSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dashboard" className="relative overflow-hidden rounded-2xl p-6 shadow-md md:p-8" style={HERO_SURFACE_STYLE}>
      <div className="relative grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-y-3">
        <div className="min-w-0 space-y-3 lg:col-span-7 lg:col-start-1 lg:row-start-1">
          <Line dark height="h-8 sm:h-9" width="w-56" />
          <Line dark height="h-[22.75px] sm:h-[26px]" width="w-44" />
        </div>
        <div className="min-w-0 space-y-4 rounded-xl border border-white/10 bg-white/[0.04] p-5 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
          <div className="space-y-3">
            <Line dark height="h-[22px]" width="w-20" />
            <TodayTargetSkeleton />
            <ul className="space-y-1 border-t border-white/10 pt-2.5">
              <TodayRowSkeleton />
              <TodayRowSkeleton />
              <TodayRowSkeleton />
            </ul>
          </div>
          <Line dark height="h-7" width="w-36" />
        </div>
        <div className="min-w-0 space-y-3 lg:col-span-7 lg:col-start-1 lg:row-start-2">
          <WeeklyTrackSkeleton />
          <div className="pt-1">
            <LevelSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContinueSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading continue learning" className={`h-full p-5 sm:p-6 ${CARD}`}>
      <div className="mb-4">
        <HeadingSkeleton width="w-48" sub={null} />
      </div>
      <div className="mb-4">
        <div className="mb-1">
          <Line height="h-5" width="w-56" />
        </div>
        <Line height="h-[24.75px] sm:h-[27.5px]" width="w-3/5" />
      </div>
      <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12 md:gap-6">
        <Skeleton className="aspect-video w-full rounded-xl md:col-span-5" />
        <div className="min-w-0 space-y-3 md:col-span-7">
          <div className="space-y-2.5 rounded-xl border border-line bg-surface p-3">
            {/* Two lines on a phone and in the narrow two-column card. */}
            <Line height="h-10 sm:h-5 lg:max-xl:h-10" width="w-48" />
            {[0, 1, 2].map((i) => (
              <div key={i}>
                <div className="mb-1 flex items-center justify-between gap-3">
                  <Line height="h-5" width="w-20" />
                  <Line height="h-5" width="w-10" />
                </div>
                <Skeleton className="h-1.5 w-full rounded-full" />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
            <Line height="h-5" width="w-36" />
            <Skeleton className="h-10 w-full rounded-xl sm:w-[11.5rem] sm:grow xl:grow-0" />
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-4">
        <Line height="h-5" width="w-48" />
        <Line height="h-5" width="w-32" />
      </div>
    </div>
  );
}

export function LeagueSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your league" className={`flex h-full flex-col gap-3.5 overflow-hidden p-5 ${CARD}`}>
      <HeadingSkeleton width="w-28" />
      <Skeleton className="h-10 w-full rounded-lg" />
      <div className="flex-1 space-y-1">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex h-[54px] items-center gap-2.5 px-2.5">
            <Skeleton className="h-4 w-6" />
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <span className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-2.5 w-14" />
            </span>
            <Skeleton className="h-3.5 w-14" />
          </div>
        ))}
        {/* The "···" before the learner's own row. */}
        <span className="block h-4 lg:hidden" />
      </div>
      <div className="border-t border-line pt-3">
        <Line height="h-10 sm:max-lg:h-5 xl:h-5" width="w-4/5" />
      </div>
      <Line height="h-5" width="w-32" />
    </div>
  );
}

/** The review deck's card and "Up next" while the batch loads (inside the real deck, too). */
export function DeckBodySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading review cards" className="grid flex-1 gap-5 @3xl:grid-cols-12">
      <Skeleton className="min-h-[170px] rounded-xl @3xl:col-span-7" />
      <div className="flex flex-col items-start gap-3 @3xl:col-span-5">
        <Line height="h-4" width="w-16" />
        <div className="flex flex-wrap gap-2">
          {["w-[78px]", "w-[78px]", "w-[73px]", "w-[59px]", "w-[94px]", "w-[80px]", "w-[117px]", "w-[53px]"].map((w, i) => (
            <Skeleton key={i} className={`h-[34px] rounded-lg ${w}`} />
          ))}
        </div>
        <Line height="h-5" width="w-12" />
        <Line height="h-4" width="w-40" />
        <span className="mt-auto">
          <Line height="h-5" width="w-32" />
        </span>
      </div>
    </div>
  );
}

/** The deck's card type switch while the batch loads. */
export function DeckModeSkeleton() {
  return <Skeleton className="h-[30px] w-[172px] rounded-lg" />;
}

export function DeckSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your review deck" className={`@container flex h-full flex-col p-5 sm:p-6 ${CARD}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <HeadingSkeleton width="w-28" />
        <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
          <DeckModeSkeleton />
          <Skeleton className="h-[30px] w-[117px] rounded-lg" />
        </div>
      </div>
      <DeckBodySkeleton />
    </div>
  );
}

/** The 7-day chart while the week loads (inside the real card, too). */
export function WeekBarsSkeleton() {
  return (
    <>
      <span className="grid h-24 grid-cols-7 gap-1">
        {[40, 70, 25, 90, 55, 30, 65].map((h, i) => (
          <span key={i} className="flex flex-col items-center py-4">
            <span className="flex w-full flex-1 items-end justify-center py-1">
              <Skeleton className="w-full max-w-8 rounded-t-sm rounded-b-none" style={{ height: `${h}%` }} />
            </span>
          </span>
        ))}
      </span>
      <span className="mt-1.5 block">
        <Line height="h-4" width="w-16" />
      </span>
    </>
  );
}

export function PerformanceSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your progress" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <HeadingSkeleton width="w-44" />
        {/* The video counts. */}
        <Line height="h-5" width="w-[22rem] max-w-full" />
      </div>
      <div className={PERFORMANCE_ROW}>
        <div className={PERFORMANCE_CARDS}>
        {[true, false, false].map((chart, i) => (
          <div key={i} className={`@container flex flex-col gap-3 p-5 ${PERFORMANCE_CARD} ${CARD}`}>
            <Line height="h-5" width="w-32" />
            {chart ? (
              <>
                <Line height="h-9 @max-[14rem]:h-8" width="w-28" />
                <Line height="h-5" width="w-36" />
                <div className="mt-auto pt-1">
                  <WeekBarsSkeleton />
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-between gap-3">
                <span className="min-w-0">
                  <Line height="h-9 @max-[14rem]:h-8" width="w-20" />
                  <span className="mt-1 block">
                    <Line height="h-5" width="w-32 max-w-full" />
                  </span>
                </span>
                <Skeleton className="size-[88px] shrink-0 rounded-full @max-[14rem]:size-16" />
              </div>
            )}
          </div>
        ))}
        </div>
      </div>
    </div>
  );
}

/** An example while it loads (inside the real panel, too). */
export function MistakeExampleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading an example" className="space-y-3">
      {/* Taller on a phone, where the sentences wrap. */}
      <Skeleton className="h-[132px] w-full rounded-lg bg-white sm:h-[72px]" />
      <Line height="h-4" width="w-40" />
      <Skeleton className="h-[84px] w-full rounded-lg bg-white sm:h-16" />
    </div>
  );
}

/** The error diagnostics' bars and example while they load (inside the real card, too). */
export function DiagnosticsBodySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your mistakes" className="grid items-start gap-5 @3xl:grid-cols-12">
      <div className="space-y-2.5 @3xl:col-span-5">
        <Line height="h-5" width="w-28" />
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border border-line p-3">
              <div className="mb-1.5 flex justify-between">
                <Line height="h-[21.5px]" width="w-24" />
                <Line height="h-[21.5px]" width="w-14" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
      {/* On a phone the example is closed: only its button shows. */}
      <Skeleton className="h-[46px] w-full rounded-xl md:hidden" />
      <div className="space-y-3 rounded-xl border border-line bg-surface p-4 max-md:hidden @3xl:col-span-7">
        <Line height="h-4" width="w-36" />
        <Line height="h-[60px] sm:h-10" width="w-full" />
        <MistakeExampleSkeleton />
      </div>
    </div>
  );
}

export function DiagnosticsSkeleton() {
  return (
    <div aria-hidden="true" className={`@container h-full p-5 sm:p-6 ${CARD}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        {/* The sentence under the title takes two lines on a phone. */}
        <HeadingSkeleton width="w-32" sub="w-80" subHeight="h-10 sm:h-5" />
        <Skeleton className="h-9 w-60 rounded-xl" />
      </div>
      <DiagnosticsBodySkeleton />
    </div>
  );
}

export function AchievementsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading achievements" className={`@container flex h-full flex-col gap-4 p-5 ${CARD}`}>
      <HeadingSkeleton width="w-28" />
      <div className="grid flex-1 auto-rows-fr grid-cols-2 gap-2.5 @[18rem]:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          // In narrow three-column tiles the names take two lines.
          <Skeleton key={i} className="min-h-[124px] rounded-xl @min-[18rem]:@max-[28rem]:min-h-[138px]" />
        ))}
      </div>
    </div>
  );
}

/**
 * The whole Dashboard before it's known who is signed in. It is also what the
 * server sends, so the layout is on screen before any script runs.
 */
export function DashboardSkeleton() {
  return (
    <>
      <HeroSkeleton />
      <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-1">
          <ContinueSkeleton />
        </div>
        <div className="relative min-w-0 lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1 lg:min-h-[36rem]">
          <LeagueSkeleton />
        </div>
        <div className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-2">
          <DeckSkeleton />
        </div>
      </div>
      <PerformanceSkeleton />
      <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <DiagnosticsSkeleton />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <AchievementsSkeleton />
        </div>
      </div>
    </>
  );
}
