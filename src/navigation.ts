import { gravity, landing } from "./rules";

type Ledge = { x: number; y: number; w: number };
type Point = { x: number; y: number };
type Travel = {
  vx: number;
  vy: number;
  drop: number;
  ticks: number;
  landing: Point;
  platform: number;
};

export function mobility(pattern: string, boss: boolean) {
  if (boss) return { interval: 146, jump: 545, speed: 175 };
  switch (pattern) {
    case "patrol":
      return { interval: 126, jump: 510, speed: 155 };
    case "jump":
      return { interval: 98, jump: 555, speed: 170 };
    case "hop":
      return { interval: 72, jump: 560, speed: 225 };
    case "vault":
      return { interval: 86, jump: 565, speed: 230 };
    case "pounce":
      return { interval: 69, jump: 525, speed: 240 };
    case "sprint":
      return { interval: 105, jump: 510, speed: 205 };
    case "charge":
      return { interval: 154, jump: 530, speed: 170 };
    default:
      return null;
  }
}

/** Predict the first one-way platform actually reached, including intervening platforms.
 * Matches the 60 Hz arcade simulation (semi-implicit Euler), including edge clamp. */
export function predictTravel(
  ledges: readonly Ledge[],
  from: Point,
  vx: number,
  vy: number,
  drop = 0,
  top = 0,
): Travel | null {
  let { x, y } = from;
  const initialVy = vy;
  for (let t = 1; t <= 125; t++) {
    const prev = y;
    x = Math.max(16, Math.min(784, x + vx / 60));
    vy += gravity / 60;
    y += vy / 60;
    if (top && y < top && vy < 0) {
      y = top;
      vy = 0;
    }
    if (t <= drop || vy < 0) continue;
    const platform = ledges.findIndex((l) => landing(x, prev, y, l));
    if (platform !== -1)
      return {
        vx,
        vy: initialVy,
        drop,
        ticks: t,
        landing: { x, y: ledges[platform].y },
        platform,
      };
  }
  return null;
}

/** Only launch a platform transition that has a real, reachable first landing and
 * improves pursuit. If none is safe, the ordinary patrol keeps searching. */
export function chooseTravel(
  ledges: readonly Ledge[],
  from: Point,
  target: Point,
  profile: NonNullable<ReturnType<typeof mobility>>,
  top = 0,
): Travel | null {
  const source = ledges.findIndex(
    (l) => Math.abs(l.y - from.y) < 1 && from.x >= l.x && from.x <= l.x + l.w,
  );
  if (source < 0 || Math.abs(target.y - from.y) < 30) return null;
  const cost = (p: Point) =>
    Math.abs(p.x - target.x) + 1.65 * Math.abs(p.y - target.y);
  const oldCost = cost(from);
  let best: Travel | null = null;
  let bestCost = oldCost - 24;
  for (const vx of [
    -profile.speed,
    -profile.speed / 2,
    0,
    profile.speed / 2,
    profile.speed,
  ]) {
    for (const [vy, drop] of [
      [-profile.jump, 0],
      [0, 10],
    ]) {
      if (drop && source === ledges.length - 1) continue;
      const plan = predictTravel(ledges, from, vx, vy, drop, top);
      if (!plan || plan.platform === source) continue;
      const l = ledges[plan.platform];
      if (plan.landing.x < l.x + 8 || plan.landing.x > l.x + l.w - 8) continue;
      const score = cost(plan.landing) + plan.ticks * 0.22;
      if (score < bestCost) {
        best = plan;
        bestCost = score;
      }
    }
  }
  return best;
}
