export const maxBounces = 3;
export function wallImpact(
  x: number,
  radius: number,
  dir: number,
  bounces: number,
) {
  const touching = dir < 0 ? x <= radius : x >= 800 - radius;
  if (!touching) return "roll";
  return bounces < maxBounces ? "bounce" : "break";
}

export function spikePhase(tick: number, index: number) {
  const t = (tick + index * 71) % 210;
  if (t < 64) return "safe";
  if (t < 112) return "warning";
  if (t < 121) return "rising";
  if (t < 200) return "danger";
  return "lowering";
}
export function spikeHeight(tick: number, index: number) {
  const t = (tick + index * 71) % 210;
  return Math.max(0, Math.min(1, (t - 112) / 9, (210 - t) / 10));
}
export function spikeHit(
  tick: number,
  index: number,
  dx: number,
  feet: number,
) {
  return (
    spikePhase(tick, index) === "danger" && Math.abs(dx) < 24 && feet > 400
  );
}

// All speeds below are expressed per simulation tick (60 Hz), not per render.
export const snowballRollSpeed = 620;
export const snowballJumpSpeed = 355;
export const stompJumpSpeed = 505;
export const deathAnimationMs = 720;
export const respawnDelayMs = 570;

type BallContact = {
  playerX: number;
  playerY: number;
  playerPrevY: number;
  playerVy: number;
  playerDir: number;
  ballX: number;
  ballY: number;
  ballPrevY: number;
  ballSize: number;
};

/** A top landing is distinct from a push against the side of the snowball. */
export function snowballContact(c: BallContact): "stomp" | "push" | null {
  const dx = c.ballX - c.playerX;
  const radius = c.ballSize / 2;
  const top = c.ballY - c.ballSize;
  const previousTop = c.ballPrevY - c.ballSize;
  if (Math.abs(dx) > radius + 16) return null;
  if (
    c.playerVy > 0 &&
    c.playerY > c.playerPrevY &&
    c.playerPrevY <= previousTop + 1 &&
    c.playerY >= top &&
    Math.abs(dx) <= radius + 8
  )
    return "stomp";
  if (
    c.playerDir !== 0 &&
    c.playerDir * dx > 0 &&
    c.playerY > top + 8 &&
    c.playerY - 38 < c.ballY - 5
  )
    return "push";
  return null;
}

type ShotMotion = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  age: number;
  lifetime: number;
};
export function snowShotConfig(
  dir: number,
  forceBoost: boolean,
  rangeBoost: boolean,
) {
  // Standard shot: a little arc, approximately 125px horizontal range.
  // Yellow: an extended arc, approximately 285px. Blue changes freezing
  // strength independently, so the two upgrades combine without replacing one another.
  return {
    vx: dir * (rangeBoost ? 7.5 : 5.7),
    vy: rangeBoost ? -4.4 : -3.1,
    gravity: rangeBoost ? 0.26 : 0.34,
    lifetime: rangeBoost ? 38 : 22,
    force: forceBoost ? 2 : 1,
    size: forceBoost ? 25 : 18,
  };
}
export function advanceShot(m: ShotMotion) {
  m.x += m.vx;
  m.y += m.vy;
  m.vy += m.gravity;
  return ++m.age >= m.lifetime;
}

// Relative swept collision detects a fast rolling ball passing an idle or moving
// player even when neither endpoint overlaps. The player's feet must intersect
// the side of the snowball; an airborne landing is handled by snowballContact.
export function rollingBallContact(
  c: BallContact & { playerPrevX: number; ballPrevX: number },
) {
  const radius = c.ballSize / 2 + 16;
  const before = c.ballPrevX - c.playerPrevX;
  const after = c.ballX - c.playerX;
  const crosses =
    Math.min(before, after) <= radius && Math.max(before, after) >= -radius;
  return (
    crosses &&
    c.playerY > c.ballY - c.ballSize + 8 &&
    c.playerY - 38 < c.ballY - 5
  );
}
export const rideReentryTicks = 22;
