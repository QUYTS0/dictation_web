/**
 * Learning performance's three cards: in a row from md; below md a sideways
 * swipe row (scroll-snap, no script) that bleeds to the screen's edges, each
 * card 85% wide so the next one peeks in. Shared with its placeholder.
 */
export const PERFORMANCE_ROW =
  "-mx-4 snap-x snap-mandatory scroll-px-4 overflow-x-auto px-4 pb-1 outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden";
export const PERFORMANCE_CARDS = "flex gap-3 md:grid md:grid-cols-3 md:gap-4";
export const PERFORMANCE_CARD = "w-[85%] shrink-0 snap-start md:w-auto";
