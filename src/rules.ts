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
export const powers = [
  { name: "Velocidad", color: 0xff5555, css: "#ff777a", key: "speed" },
  { name: "Fuerza", color: 0x439fff, css: "#84c7ff", key: "force" },
  { name: "Alcance", color: 0xffd849, css: "#ffe077", key: "range" },
] as const;
export type PowerId = 0 | 1 | 2;
export type PowerTimers = [number, number, number];
export const emptyPowers = (): PowerTimers => [0, 0, 0];
export const activePower = (timers: PowerTimers, id: PowerId) => timers[id] > 0;
export function collectPower(timers: PowerTimers, id: PowerId) {
  timers[id] = 1;
}
export const elite = [
  ["Pinza polar", 76, 5, "claw"],
  ["Zorro de cuerda", 105, 5, "sprint"],
  ["Escarabajo jade", 62, 8, "vault"],
  ["Medusa abisal", 72, 5, "pulse"],
  ["Búho vigía", 54, 6, "sniper"],
  ["Liebre de acero", 114, 7, "pounce"],
] as const;
export const guardians = [
  ["Almirante Colmillo", 76, 28, "broadside"],
  ["Rey Péndulo", 84, 30, "gears"],
  ["Sierpe de jade", 106, 31, "fangs"],
  ["Basalto", 65, 34, "eruption"],
  ["Reina Nácar", 96, 35, "tides"],
  ["Helión", 110, 36, "eclipse"],
  ["Doctor Corvo", 98, 37, "feathers"],
  ["Micelio", 81, 40, "spores"],
  ["Mantarraya astral", 114, 42, "orbit"],
  ["Fénix boreal", 119, 45, "aurora"],
] as const;
export const roster = [...foes, ...bosses, ...elite, ...guardians];
export const expansionStart = foes.length + bosses.length;
export const guardianStart = expansionStart + elite.length;
export const isBoss = (id: number) =>
  (id >= foes.length && id < expansionStart) || id >= guardianStart;
const animationRates = [
  10, 14, 18, 6, 16, 19, 7, 12, 15, 12, 21, 11, 8, 8, 5, 12, 9, 10, 6, 12, 10,
  8, 14, 9, 7, 9, 13, 7, 6,
];
const sprites = roster.map((_, id) => {
  const extra = id >= expansionStart;
  return (extra ? ["extra", "extraAlt"] : ["foes", "alt"]).map((texture) => ({
    texture,
    frame: extra ? id - expansionStart : id,
  }));
});
export function skin(id: number, clock: number) {
  return sprites[id][Math.floor(clock / animationRates[id]) % 2];
}
export function landing(
  x: number,
  prev: number,
  y: number,
  p: { x: number; w: number; y: number },
) {
  return x >= p.x && x <= p.x + p.w && prev <= p.y && y >= p.y;
}
export function freeze(hits: number, id: number, force = 1) {
  return Math.min(roster[id][2], hits + force);
}
// Two seconds from the last successful hit at the simulation's 60 Hz.
export const partialSnowTicks = 120;
export const fullSnowTicks = 360;
export const rideExitInvulnerabilityTicks = 30;
export function snowImpact(ice: number, id: number, force = 1) {
  const amount = freeze(ice, id, force);
  return {
    ice: amount,
    partialTicks: amount < roster[id][2] ? partialSnowTicks : 0,
    ttl: amount === roster[id][2] ? fullSnowTicks : 0,
  };
}
export function tickPartialSnow(ice: number, ticks: number) {
  const partialTicks = Math.max(0, ticks - 1);
  return { ice: partialTicks ? ice : 0, partialTicks };
}
export function bossImpact(damage: number, id: number, force = 1) {
  const total = Math.min(roster[id][2], damage + force);
  return { damage: total, defeated: total >= roster[id][2] };
}
export const contactDanger = (
  boss: boolean,
  ice: number,
  ttl: number,
  roll: boolean,
) => boss || (!ice && !ttl && !roll);
export const exitInvulnerability = (current: number) =>
  Math.max(current, rideExitInvulnerabilityTicks);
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
  runSpeed = 225;
export const walkSpeed = 155;
export const boostedRunSpeed = 335;
export function moveSpeed(run: number, boosted: boolean) {
  return boosted ? boostedRunSpeed : run > 9 ? runSpeed : walkSpeed;
}
export const chainAt = (previous: number, elapsed: number) =>
  elapsed < 120 ? previous + 1 : 1;
export const thaw = (ticks: number) => Math.max(0, ticks - 1);
export const canTakeDamage = (
  lives: number,
  invulnerability: number,
  riding = false,
) => lives > 0 && invulnerability <= 0 && !riding;

export const respawnTicks = 3 * 60;
export const playerStart = (slot: number) => ({ x: 55 + 65 * slot, y: 418 });
export function rollPower(roll: number) {
  const chance = 0.08;
  return roll < chance
    ? (Math.floor((roll / chance) * powers.length) as PowerId)
    : null;
}
