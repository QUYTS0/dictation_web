import clsx from "clsx";
import { Lock } from "lucide-react";
import { TRACKS } from "@/lib/achievements/catalog";
import type { AchievementTierLevel, AchievementTrackId } from "@/lib/types/achievements";

/** Bronze, silver, gold, diamond: the medal's fill, its glow, and a dark icon on it. */
const TIER_MEDAL: Record<AchievementTierLevel, string> = {
  1: "bg-bronze ring-bronze/30",
  2: "bg-silver ring-silver/40",
  3: "bg-gold ring-gold/35",
  4: "bg-diamond ring-diamond/40",
};

/**
 * A track's medal (decorative: the tile or heading beside it names the tier).
 * Unlocked: filled in the tier's color with the track's icon. Locked: a
 * dashed outline with the icon and a small lock.
 */
export function AchievementMedal({ track, tier, size = "md" }: { track: AchievementTrackId; tier: AchievementTierLevel | null; size?: "md" | "sm" }) {
  const Icon = TRACKS[track].icon;
  const box = size === "md" ? "size-12" : "size-10";
  const iconSize = size === "md" ? 20 : 18;
  if (tier === null) {
    return (
      <span aria-hidden="true" data-medal="locked" className={clsx("relative flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-line bg-surface text-muted", box)}>
        <Icon size={iconSize} />
        <span className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full bg-white text-muted ring-1 ring-line">
          <Lock size={11} strokeWidth={2.5} />
        </span>
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      data-medal={tier}
      className={clsx("relative flex shrink-0 items-center justify-center rounded-full text-hero shadow-sm ring-4", TIER_MEDAL[tier], box)}
    >
      {/* A soft highlight, top left. */}
      <span className="absolute inset-0 rounded-full bg-gradient-to-br from-white/55 via-white/10 to-transparent" />
      <Icon size={iconSize} strokeWidth={2.25} className={clsx("relative", track === "flame_keeper" && "fill-current")} />
    </span>
  );
}
