"use client";

import { useState } from "react";
import { Award } from "lucide-react";
import { TIER_NAMES, TRACKS, trackStatus } from "@/lib/achievements/catalog";
import type { AchievementTrack, AchievementTrackId } from "@/lib/types/achievements";
import { AchievementDetailDialog } from "./AchievementDetailDialog";
import { AchievementMedal } from "./AchievementMedal";
import { CardHeading } from "@/components/CardHeading";

/**
 * The trophy case (plan §1, §3.4): one tile per track with its highest
 * unlocked tier as a medal in that tier's color (a dashed one with a lock
 * while none is unlocked) and progress toward the next; a tile opens the
 * track's details. The tiles share the card's height. Unlocks are recorded
 * and decided by the database — this only shows them. Badges award no XP.
 */
export function AchievementsCase({ tracks }: { tracks: AchievementTrack[] }) {
  const [openTrack, setOpenTrack] = useState<AchievementTrackId | null>(null);
  const totalTiers = tracks.reduce((n, t) => n + t.tiers.length, 0);
  const unlockedTiers = tracks.reduce((n, t) => n + t.tiers.filter((x) => x.unlockedAt).length, 0);
  const selected = tracks.find((t) => t.track === openTrack);

  return (
    <section data-testid="achievements" aria-labelledby="achievements-heading" className="@container flex h-full flex-col gap-4 rounded-2xl border border-line bg-white p-5 shadow-xs">
      <CardHeading
        id="achievements-heading"
        icon={Award}
        title="Achievements"
        sub={
          <span data-testid="achievements-count" className="tabular-nums">
            {unlockedTiers}/{totalTiers} tiers
          </span>
        }
      />

      {/* Three columns wherever the names fit (from an 18rem card: a 390px phone too). */}
      <ul className="grid flex-1 auto-rows-fr grid-cols-2 gap-2.5 @[18rem]:grid-cols-3">
        {tracks.map((t) => {
          const info = TRACKS[t.track];
          const { current, next, pct } = trackStatus(t);
          const tierLabel = current ? TIER_NAMES[current.tier] : "Locked";
          const toward = next ? (info.describeProgress ? info.describeProgress(t.value, next.threshold) : `${info.format(t.value)} of ${info.format(next.threshold)}`) : null;
          const progress = next ? `${toward} for ${TIER_NAMES[next.tier]}` : "every tier unlocked";
          return (
            <li key={t.track}>
              <button
                type="button"
                data-testid={`achievement-${t.track}`}
                data-unlocked={!!current}
                onClick={() => setOpenTrack(t.track)}
                aria-haspopup="dialog"
                aria-label={`${info.name}: ${tierLabel}, ${progress}`}
                className="flex h-full min-h-[124px] w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-line bg-white p-2.5 text-center press hover:border-primary-500/40"
              >
                <AchievementMedal track={t.track} tier={current?.tier ?? null} />
                <span className="w-full" aria-hidden="true">
                  <span className="block text-balance text-xs font-bold leading-tight text-ink">{info.name}</span>
                  <span className={current ? "mt-0.5 block text-xs text-ink" : "mt-0.5 block text-xs text-muted"}>{tierLabel}</span>
                  {next && (
                    <span className="mx-auto mt-1.5 block h-1 w-full max-w-24 overflow-hidden rounded-full bg-line">
                      <span className="animate-progress-fill block h-full rounded-full bg-primary-600" style={{ width: `${pct}%` }} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {selected && <AchievementDetailDialog track={selected} onClose={() => setOpenTrack(null)} />}
    </section>
  );
}
