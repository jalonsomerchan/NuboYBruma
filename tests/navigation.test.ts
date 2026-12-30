import { expect, it } from "vitest";
import { maps } from "../src/maps";
import { chooseTravel, mobility, predictTravel } from "../src/navigation";
const ledges = [
  { x: 100, w: 220, y: 320 },
  { x: 290, w: 130, y: 230 },
  { x: 0, w: 800, y: 420 },
];
const profile = mobility("patrol", false)!;
it("plans accessible first landings toward a player above or below the enemy", () => {
  const upward = chooseTravel(
    ledges,
    { x: 220, y: 320 },
    { x: 350, y: 230 },
    profile,
  )!;
  expect(upward).not.toBeNull();
  expect(upward.platform).toBe(1);
  expect(upward.vy).toBeLessThan(0);
  const downward = chooseTravel(
    ledges,
    { x: 360, y: 230 },
    { x: 360, y: 420 },
    profile,
  )!;
  expect(downward).not.toBeNull();
  expect(downward.platform).toBe(2);
});
it("doesn't plan floor drops or impossible jumps; some foes are dedicated guards", () => {
  expect(mobility("shoot", false)).toBeNull();
  expect(mobility("slide", false)).toBeNull();
  expect(mobility("hop", false)!.interval).toBeLessThan(profile.interval);
  expect(
    chooseTravel(
      [
        { x: 0, w: 800, y: 420 },
        { x: 600, w: 90, y: 100 },
      ],
      { x: 70, y: 420 },
      { x: 630, y: 100 },
      profile,
    ),
  ).toBeNull();
});
it("predicts a valid first reachable platform across all 100 maps and includes real route variety", () => {
  let up = 0,
    down = 0,
    mapsWithPlans = 0;
  for (const map of maps) {
    let plans = 0;
    for (const l of map.ledges) {
      for (const to of map.ledges) {
        const from = { x: l.x + l.w / 2, y: l.y };
        const plan = chooseTravel(
          map.ledges,
          from,
          { x: to.x + to.w / 2, y: to.y },
          mobility("hop", false)!,
          map.world >= 5 ? 83 : 0,
        );
        if (!plan) continue;
        expect(plan.landing.y).not.toBeUndefined();
        expect(
          predictTravel(
            map.ledges,
            from,
            plan.vx,
            plan.vy,
            plan.drop,
            map.world >= 5 ? 83 : 0,
          ),
        ).toEqual(plan);
        const dst = map.ledges[plan.platform];
        expect(plan.landing.x).toBeGreaterThanOrEqual(dst.x + 8);
        expect(plan.landing.x).toBeLessThanOrEqual(dst.x + dst.w - 8);
        if (dst.y < l.y) up++;
        if (dst.y > l.y) down++;
        plans++;
      }
    }
    if (plans) mapsWithPlans++;
  }
  expect(up).toBeGreaterThan(100);
  expect(down).toBeGreaterThan(100);
  expect(mapsWithPlans).toBe(maps.length);
});
