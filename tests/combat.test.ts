import { it, expect } from "vitest";
import { wallImpact, spikeHit, spikeHeight, spikePhase } from "../src/combat";

it("reflects three times and breaks on contact four for both sizes and directions", () => {
  for (const r of [23, 38])
    for (const initial of [-1, 1]) {
      let dir = initial;
      for (let n = 0; n < 4; n++) {
        const x = dir < 0 ? r : 800 - r;
        expect(wallImpact(400, r, dir, n)).toBe("roll");
        expect(wallImpact(x, r, dir, n)).toBe(n === 3 ? "break" : "bounce");
        dir *= -1;
        expect(wallImpact(x, r, dir, n + 1)).toBe("roll");
      }
    }
});
it("only damages on fully exposed spikes after a warning, with space to jump", () => {
  for (let i = 0; i < 3; i++)
    for (let tick = 210; tick < 420; tick++) {
      const danger = spikePhase(tick, i) === "danger";
      expect(spikeHit(tick, i, 0, 420)).toBe(danger);
      expect(spikeHit(tick, i, 25, 420)).toBe(false);
      expect(spikeHit(tick, i, 0, 395)).toBe(false);
      if (danger) expect(spikeHeight(tick, i)).toBe(1);
      if (danger && spikePhase(tick - 1, i) !== "danger")
        expect(spikePhase(tick - 50, i)).toBe("warning");
    }
});
