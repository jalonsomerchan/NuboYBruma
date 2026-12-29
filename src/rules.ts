export const heroes = ["Nubo", "Bruma"];
export const actions = {
  idle: [0, 0, 0, 0, 0, 1],
  walk: [2, 0, 3, 0],
  run: [4, 5, 6, 7],
  jump: [8],
  fall: [9],
  shoot: [10, 11, 11],
  push: [12],
  hurt: [13],
  win: [14],
  lose: [15],
};
export const foes = [
  ["Pingüino", 66, 2, "patrol"],
  ["Foca", 50, 3, "slide"],
  ["Yeti", 35, 5, "jump"],
  ["Murciélago", 82, 2, "fly"],
  ["Muñeco", 34, 3, "shoot"],
  ["Trol", 46, 6, "charge"],
  ["Duende", 95, 3, "hop"],
  ["Espectro", 52, 4, "phase"],
] as const;
export const bosses = [
  ["Asta Real", 58, 14, "fan"],
  ["Don Canela", 79, 17, "rain"],
  ["Geoda", 40, 20, "ring"],
  ["Conde Umbral", 86, 23, "seek"],
  ["Tempestad", 96, 26, "storm"],
] as const;
export const powers = ["Doble", "Turbo", "SuperSalto", "Explosión", "Escudo"];
export const roster = [...foes, ...bosses];
export function landing(
  x: number,
  prev: number,
  y: number,
  p: { x: number; w: number; y: number },
) {
  return x >= p.x && x <= p.x + p.w && prev <= p.y && y >= p.y;
}
export function freeze(hits: number, id: number) {
  return Math.min(roster[id][2], hits + 1);
}
export const points = (chain: number) => 100 * Math.min(chain, 10);
export function input(keys: Set<string>, pad?: Gamepad) {
  const has = (...codes: string[]) => codes.some((c) => keys.has(c));
  const b = (i: number) => pad?.buttons[i]?.pressed;
  const axis = pad?.axes[0] ?? 0;
  return {
    dir:
      Number(!!(has("ArrowRight", "KeyD") || b(15) || axis > 0.3)) -
      Number(!!(has("ArrowLeft", "KeyA") || b(14) || axis < -0.3)),
    jump: !!(has("KeyW", "ArrowUp", "Space") || b(0)),
    fire: !!(has("KeyZ", "KeyF", "KeyX", "Enter") || b(2) || b(7)),
    down: !!(has("ArrowDown", "KeyS") || b(13)),
    pause: b(9),
  };
}
export const gravity = 1250,
  jumpSpeed = 565,
  runSpeed = 245;
export const chainAt = (previous: number, elapsed: number) =>
  elapsed < 120 ? previous + 1 : 1;
export const thaw = (ticks: number) => Math.max(0, ticks - 1);
export const canTakeDamage = (lives: number, invulnerability: number) =>
  lives > 0 && invulnerability <= 0;

export const respawnTicks = 3 * 60;
export const playerStart = (slot: number) => ({ x: 55 + 65 * slot, y: 418 });
export function rollPower(roll: number) {
  const chance = 0.08;
  return roll < chance ? Math.floor((roll / chance) * powers.length) : null;
}
