import { maps } from "./maps";
export const survivalStage = (arena: number) => -1 - stageMap(arena);
export function stageMap(stage: number) {
  const n = stage < 0 ? -1 - stage : stage;
  return Number.isInteger(n) && n >= 0 && n < maps.length ? n : 0;
}
