import { maxPopoverWidth, popoverCenterX, shiftIntoViewportX } from "@/app/dictation/[videoId]/helpers";
import { POPOVER_VIEWPORT_EDGE_PX, SCRIPT_POPOVER_MAX_WIDTH_PX } from "@/app/dictation/[videoId]/constants";

// The script popover and the phrase preview are centred on the selection (CSS moves them left by half their
// width). popoverCenterX keeps all of them on screen, even at their widest.
describe("popoverCenterX", () => {
  const W = SCRIPT_POPOVER_MAX_WIDTH_PX; // 320
  const E = POPOVER_VIEWPORT_EDGE_PX; // 8
  const edges = (x: number, viewport: number) => {
    const width = Math.min(W, viewport - 2 * E);
    const c = popoverCenterX(x, W, viewport);
    return { left: c - width / 2, right: c + width / 2 };
  };

  it("leaves a popover that already fits where it is: centred on the selection", () => {
    expect(popoverCenterX(700, W, 1440)).toBe(700);
    expect(popoverCenterX(195, W, 390)).toBe(195);
  });

  it("moves a popover for a word near the left edge of a phone fully on screen (it was cut off by 82px at 390px)", () => {
    expect(edges(30, 390).left).toBe(E);
    expect(edges(0, 390).left).toBe(E);
  });

  it("moves one near the right edge fully on screen too", () => {
    expect(edges(380, 390).right).toBe(390 - E);
    expect(edges(1435, 1440).right).toBe(1440 - E);
  });

  it("centres it on a screen narrower than the popover's widest, where the CSS narrows it to the screen less the edges", () => {
    expect(popoverCenterX(20, W, 320)).toBe(160);
    expect(popoverCenterX(300, W, 320)).toBe(160);
    expect(edges(20, 320)).toEqual({ left: E, right: 320 - E });
  });

  it("pairs with a CSS max-width that never passes the screen less the edges", () => {
    expect(maxPopoverWidth(W)).toBe("min(320px, calc(100vw - 16px))");
  });
});

// The Round menu hangs from its trigger's right edge; shiftIntoViewportX moves it back on screen.
describe("shiftIntoViewportX", () => {
  const E = POPOVER_VIEWPORT_EDGE_PX; // 8

  it("leaves a menu that fits where it is", () => {
    expect(shiftIntoViewportX(1100, 1360, 1440)).toBe(0);
    expect(shiftIntoViewportX(E, 268, 390)).toBe(0);
  });

  it("moves the Round menu right on a phone (it was cut off by 80px at 320px and 10px at 390px)", () => {
    expect(shiftIntoViewportX(-80, 180, 320)).toBe(80 + E);
    expect(shiftIntoViewportX(-10, 250, 390)).toBe(10 + E);
    const dx = shiftIntoViewportX(-80, 180, 320);
    expect(180 + dx).toBeLessThanOrEqual(320 - E);
  });

  it("moves one past the right edge left", () => {
    expect(shiftIntoViewportX(200, 460, 390)).toBe(390 - E - 460);
  });

  it("lines up a box wider than the screen with the left edge", () => {
    expect(shiftIntoViewportX(50, 450, 320)).toBe(E - 50);
  });
});
