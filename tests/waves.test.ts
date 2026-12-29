import { expect, it } from "vitest";
import { maps } from "../src/maps";
import { waveSpawns, safeRadius, waveGraceTicks } from "../src/waves";
import { canTakeDamage } from "../src/rules";
const map = maps[0];
it("moves the next wave away from occupied spawn points", () => {
  const players = map.ledges
    .slice(0, 2)
    .map((l) => ({ x: l.x + l.w / 2, y: l.y }));
  const wave = waveSpawns(map, 2, players);
  expect(wave).toHaveLength(4);
  for (const s of wave)
    for (const p of players)
      expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeGreaterThanOrEqual(150);
});
it("keeps full waves separated and on platforms even with two players in the center", () => {
  for (let x = 0; x <= 800; x += 40)
    for (let y = 60; y <= 420; y += 30) {
      const players = [
        { x, y },
        { x: 800 - x, y: 280 },
      ];
      const wave = waveSpawns(map, 25, players);
      if (
        wave.length !== 12 ||
        wave.some(
          (s, i) =>
            !map.ledges.some(
              (l) => s.y === l.y && s.x >= l.x + 24 && s.x <= l.x + l.w - 24,
            ) ||
            players.some(
              (p) => Math.hypot(p.x - s.x, p.y - s.y) < safeRadius,
            ) ||
            wave.slice(0, i).some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 55),
        )
      )
        throw Error("Unsafe wave at " + x + ", " + y);
    }
});
it("protects for a second and a half without shortening respawn protection", () => {
  expect(waveGraceTicks).toBe(90);
  expect(canTakeDamage(1, waveGraceTicks - 89)).toBe(false);
  expect(canTakeDamage(1, waveGraceTicks - 90)).toBe(true);
});
