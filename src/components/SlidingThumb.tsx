/**
 * The white "selected" background of a segmented control, sliding to the
 * chosen segment. Decorative: the buttons keep their own roles and states.
 * Put it first in a `relative` track, with the buttons `relative` (above it)
 * and all the same width. `inset` is the track's padding, `gap` the space
 * between segments. It slides only on a change, never under reduced motion.
 */
export function SlidingThumb({ index, count, inset, gap = "0px" }: { index: number; count: number; inset: string; gap?: string }) {
  return (
    <span
      aria-hidden="true"
      data-testid="sliding-thumb"
      data-index={index}
      className="pointer-events-none absolute rounded-md bg-white shadow-xs motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)]"
      style={{
        top: inset,
        bottom: inset,
        left: inset,
        width: `calc((100% - 2 * ${inset} - ${count - 1} * ${gap}) / ${count})`,
        transform: `translateX(calc(${index} * (100% + ${gap})))`,
      }}
    />
  );
}
