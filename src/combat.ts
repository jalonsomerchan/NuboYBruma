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
