import { maps } from "./maps";
import Dexie from "dexie";
const db = new Dexie("nuboybruma");
db.version(1).stores({ profile: "id" });
export const initial = {
  id: 1,
  open: 1,
  stars: [] as number[],
  scores: {} as Record<string, number[]>,
  kills: 0,
  games: 0,
  combo: 0,
  sound: true,
  fx: true,
  quality: 1,
  hero: 0,
  survivalArena: 0,
  survivalWaves: {} as Record<string, number>,
};
export type Profile = typeof initial;
export const load = async (): Promise<Profile> => ({
  ...initial,
  ...(await db.table("profile").get(1)),
});
export const save = (p: Profile) => db.table("profile").put(p);
export function result(
  p: Profile,
  level: number,
  win: boolean,
  score: number,
  kills: number,
  combo: number,
  star: boolean,
  wave = 1,
) {
  const scores = {
    ...p.scores,
    [level]: [...(p.scores[level] || []), score]
      .sort((a, b) => b - a)
      .slice(0, 5),
  };
  return {
    ...p,
    scores,
    survivalWaves:
      level < 0
        ? {
            ...p.survivalWaves,
            [level]: Math.max(wave, p.survivalWaves[level] ?? 0),
          }
        : p.survivalWaves,
    games: p.games + 1,
    kills: p.kills + kills,
    combo: Math.max(combo, p.combo),
    stars: star && level >= 0 ? [...new Set([...p.stars, level])] : p.stars,
    open:
      win && level >= 0
        ? Math.max(p.open, Math.min(maps.length, level + 2))
        : p.open,
  };
}
