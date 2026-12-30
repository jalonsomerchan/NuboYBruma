import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { maps } from "../src/maps";
import {
  input,
  freeze,
  thaw,
  landing,
  points,
  chainAt,
  roster,
  isBoss,
  jumpSpeed,
  gravity,
  runSpeed,
} from "../src/rules";
import { load, save, result, initial } from "../src/save";
it("lands only on downward crossings within the ledge", () => {
  const l = { x: 20, w: 60, y: 200 };
  expect(landing(30, 199, 201, l)).toBe(true);
  expect(landing(30, 201, 199, l)).toBe(false);
  expect(landing(90, 199, 201, l)).toBe(false);
});
it("combines keyboard and gamepad with dead zone", () => {
  expect(input(new Set(["ArrowLeft", "KeyF"]))).toMatchObject({
    dir: -1,
    fire: true,
  });
  expect(
    input(new Set(), { axes: [0.15], buttons: [{ pressed: true }] } as Gamepad),
  ).toMatchObject({ dir: 0, jump: true });
});
it("caps ice at each resistance and thaws in six seconds", () => {
  roster.forEach(([, , max], i) => expect(freeze(max, i)).toBe(max));
  expect(freeze(0, 0)).toBe(1);
  let n = 360;
  for (let i = 0; i < 360; i++) n = thaw(n);
  expect(n).toBe(0);
});
it("rewards chains and expires them", () => {
  expect(points(chainAt(2, 119))).toBe(300);
  expect(chainAt(2, 120)).toBe(1);
});
it("has 100 unique layouts with routes using discrete jump physics", () => {
  expect(new Set(maps.map((m) => JSON.stringify(m.ledges))).size).toBe(100);
  maps.forEach(({ ledges, enemies }, i) => {
    expect(enemies.filter((e) => isBoss(e.kind)).length).toBe(
      (i < 50 ? i % 10 === 9 : i % 5 === 4) ? 1 : 0,
    );
    for (const e of enemies) expect(ledges[e.platform]).toBeDefined();
    const reached = new Set(ledges.slice(-1));
    for (const from of reached)
      for (const to of ledges) {
        if (reached.has(to)) continue;
        let y = from.y,
          v = -jumpSpeed;
        for (let frame = 1; frame < 80; frame++) {
          const prev = y;
          v += gravity / 60;
          y += v / 60;
          if (
            prev <= to.y &&
            y >= to.y &&
            Math.max(to.x - from.x - from.w, from.x - to.x - to.w) <
              (runSpeed * frame) / 60 - 20
          )
            reached.add(to);
        }
      }
    expect(reached.size, "Level " + (i + 1)).toBe(ledges.length);
  });
});
it("unlocks only on wins, keeps top five and saves settings", async () => {
  let p = result(initial, 0, false, 20, 1, 1, false);
  expect(p.open).toBe(1);
  for (let i = 1; i <= 6; i++) p = result(p, 0, true, i * 100, 2, 2, true);
  expect(p.scores[0]).toEqual([600, 500, 400, 300, 200]);
  expect(p.open).toBe(2);
  expect(p.stars).toEqual([0]);
  await save({ ...p, sound: false });
  expect(await load()).toEqual({ ...p, sound: false });
});
import { canTakeDamage } from "../src/rules";
it("protects against consecutive hits and expires even after idle frames", () => {
  expect(canTakeDamage(3, 125)).toBe(false);
  expect(canTakeDamage(3, 1)).toBe(false);
  expect(canTakeDamage(3, 0)).toBe(true);
  expect(canTakeDamage(2, -1)).toBe(true);
  expect(canTakeDamage(0, 0)).toBe(false);
});
import { playerStart, respawnTicks, rollPower } from "../src/rules";
it("assigns independent starts and three seconds of protection", () => {
  expect(playerStart(0)).toEqual({ x: 55, y: 418 });
  expect(playerStart(1)).toEqual({ x: 120, y: 418 });
  expect(respawnTicks).toBe(180);
});
it("awards potions on 8% of rolls, with equal chances for each kind", () => {
  const rolls = Array.from({ length: 1000 }, (_, i) =>
    rollPower((i + 0.5) / 1000),
  );
  expect(rolls.filter((r) => r === null)).toHaveLength(920);
  expect(rolls.filter((r) => r === 0)).toHaveLength(27);
  expect(rolls.filter((r) => r === 1)).toHaveLength(26);
  expect(rolls.filter((r) => r === 2)).toHaveLength(27);
});
