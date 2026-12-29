import { it, expect } from "vitest";
import { maps, worldLevels, worlds } from "../src/maps";
import {
  elite,
  guardians,
  roster,
  skin,
  expansionStart,
  guardianStart,
  isBoss,
} from "../src/rules";
import { initial, result } from "../src/save";
import { volley } from "../src/attacks";

it("retains the first 50 levels and groups five stages per new world", () => {
  expect(worlds).toHaveLength(15);
  expect(worldLevels.map((group) => group.length)).toEqual([
    ...Array(5).fill(10),
    ...Array(10).fill(5),
  ]);
  expect(worldLevels.flat()).toEqual(maps.map((_, i) => i));
  for (const [world, levels] of worldLevels.entries()) {
    const boss = maps[levels.at(-1)!].enemies.find((e) => isBoss(e.kind))!;
    if (world >= 5) expect(boss.kind).toBe(guardianStart + world - 5);
  }
});
it("continues a saved game after the original finale without losing records", () => {
  let p = {
    ...initial,
    open: 50,
    stars: [4],
    scores: { 4: [800] } as Record<string, number[]>,
  };
  for (let i = 49; i < 100; i++) {
    expect(p.open).toBe(i + 1);
    p = result(p, i, true, 500, 6, 3, true);
  }
  expect(p.open).toBe(100);
  expect(p.scores[4]).toEqual([800]);
  expect(p.stars).toContain(99);
});
it("places all new enemies on separate ledges with valid sprite frames", () => {
  const seen = new Set();
  for (const { enemies, ledges, hazards } of maps.slice(50)) {
    expect(new Set(enemies.map((e) => e.platform)).size).toEqual(
      enemies.length,
    );
    expect(hazards.every((x) => x > 170 && x < 780)).toBe(true);
    expect(
      enemies.some((e) => e.kind >= expansionStart && !isBoss(e.kind)),
    ).toBe(true);
    for (const { platform, kind } of enemies) {
      expect(ledges[platform].w).toBeGreaterThan(100);
      expect(roster[kind]).toBeDefined();
      if (kind < expansionStart) continue;
      seen.add(kind);
      const frame = skin(kind, 0).frame;
      expect(frame).toBeLessThan(16);
      expect(
        Array.from({ length: 30 }, (_, tick) => skin(kind, tick).texture),
      ).toContain("extraAlt");
    }
  }
  expect(seen.size).toBe(elite.length + guardians.length);
});
it("gives each new boss a distinct attack with finite, moving projectiles", () => {
  const patterns = guardians.map(([, , , pattern]) => {
    const shots: number[][] = [];
    volley(pattern, 350, 330, 430, 210, 185, 1, (x, y, vx, vy, bad) => {
      expect(bad).toBe(true);
      expect(Math.hypot(vx, vy)).toBeGreaterThan(1);
      expect(Math.hypot(vx, vy)).toBeLessThan(6);
      shots.push([x, y, vx, vy]);
    });
    expect(shots.length).toBeGreaterThan(4);
    return JSON.stringify(shots);
  });
  expect(new Set(patterns).size).toBe(10);
});
