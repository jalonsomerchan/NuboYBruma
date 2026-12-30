import type { maps } from "./maps";
import { foes, elite, expansionStart } from "./rules";

type Point = { x: number; y: number };
export const waveGraceTicks = 90;
export const safeRadius = 150;

export function waveSpawns(
  map: (typeof maps)[number],
  wave: number,
  players: Point[],
) {
  const roster = [
    ...foes.map((_, i) => i),
    ...(map.world >= 5 ? elite.map((_, i) => expansionStart + i) : []),
  ];
  const requests = map.enemies.map(({ platform, kind }) => ({
    platform,
    kind: roster[(kind + wave - 1) % roster.length],
    offset: 0.5,
  }));
  for (let i = 1; i < Math.min(10, wave); i++) {
    requests.push({
      platform: i % (map.ledges.length - 1),
      kind: roster[(i + wave) % roster.length],
      offset: 0.25,
    });
  }
  // The floor provides extra room when players occupy the upper ledges.
  const free = map.ledges
    .flatMap(({ x, y, w }, platform) => {
      const n = Math.floor(w / 56);
      return Array.from({ length: n }, (_, i) => ({
        x: x + (w * (i + 0.5)) / n,
        y,
        platform,
      }));
    })
    .filter((slot) =>
      players.every(
        (p) => Math.hypot(slot.x - p.x, slot.y - p.y) >= safeRadius,
      ),
    );

  const spawns = [];
  for (const { platform, offset, kind } of requests) {
    if (!free.length) break;
    const ledge = map.ledges[platform];
    const cost = (s: (typeof free)[number]) =>
      Math.hypot(s.x - ledge.x - ledge.w * offset, s.y - ledge.y) +
      (s.platform === platform ? 0 : 300);
    const best = free.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    free.splice(free.indexOf(best), 1);
    spawns.push({ x: best.x, y: best.y, kind });
  }
  return spawns;
}
