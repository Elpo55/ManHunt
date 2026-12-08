import { expect, it } from "vitest";
import { visiblePointCount } from "../../apps/mobile/src/lib/game/replayTime";

it("inclut les points au même instant sans parcourir le trajet complet", () => {
  const points = [1000, 2000, 2000, 4000].map((t) => ({ t }));
  expect(visiblePointCount([], 9000)).toBe(0);
  expect(visiblePointCount(points, 999)).toBe(0);
  expect(visiblePointCount(points, 1000)).toBe(1);
  expect(visiblePointCount(points, 2000)).toBe(3);
  expect(visiblePointCount(points, 3000)).toBe(3);
  expect(visiblePointCount(points, 9000)).toBe(4);
});
