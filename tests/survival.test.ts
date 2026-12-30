import { describe, it, expect } from "vitest";
import { maps } from "../src/maps";
import { stageMap, survivalStage } from "../src/session";
import { result, initial } from "../src/save";
import { waveSpawns, safeRadius } from "../src/waves";
import { foes, expansionStart, guardianStart } from "../src/rules";
describe("survival arenas", () => {
  it("selects all maps without losing historic infinite record", () => {
    expect(new Set(maps.map((_, i) => survivalStage(i))).size).toBe(100);
    for (let i = 0; i < 100; i++) expect(stageMap(survivalStage(i))).toBe(i);
    expect(stageMap(-999)).toBe(0);
    expect(survivalStage(0)).toBe(-1);
    const p = { ...initial, scores: { "-1": [100] }, open: 1 };
    const next = result(p, survivalStage(97), true, 200, 2, 2, true, 4);
    expect(next.scores[-1]).toEqual([100]);
    expect(next.scores[-98]).toEqual([200]);
    expect(next.survivalWaves[-98]).toBe(4);
    expect(next.open).toBe(1);
    expect(next.stars).toEqual([]);
  });
  it("keeps waves on platforms, away from players and with loaded non-boss foes", () => {
    for (const map of maps)
      for (const wave of [1, 2, 10, 25]) {
        const player = { x: 100, y: 420 };
        const slots = waveSpawns(map, wave, [player]);
        expect(slots.length).toBeGreaterThan(0);
        for (const s of slots) {
          expect(
            Math.hypot(s.x - player.x, s.y - player.y),
          ).toBeGreaterThanOrEqual(safeRadius);
          expect(
            map.ledges.some(
              (l) => s.y === l.y && s.x >= l.x && s.x <= l.x + l.w,
            ),
          ).toBe(true);
          expect(
            s.kind < foes.length ||
              (map.world >= 5 &&
                s.kind >= expansionStart &&
                s.kind < guardianStart),
          ).toBe(true);
        }
      }
  });
});
