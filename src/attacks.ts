import type { roster } from "./rules";
type Pattern = (typeof roster)[number][3];
type Fire = (
  x: number,
  y: number,
  vx: number,
  vy: number,
  bad: boolean,
) => void;
export function volley(
  pattern: Pattern,
  x: number,
  y: number,
  tx: number,
  ty: number,
  targetVx: number,
  cycle: number,
  fire: Fire,
) {
  const angle = Math.atan2(ty - y, tx - x);
  const dir = cycle % 2 ? 1 : -1;
  const ray = (a: number, s = 3) =>
    fire(x, y - 22, Math.cos(a) * s, Math.sin(a) * s, true);
  const fan = (count: number, gap: number, speed: number, aim = angle) => {
    for (let j = 0; j < count; j++)
      ray(aim + (j - (count - 1) / 2) * gap, speed);
  };
  const ring = (n: number, s: number, offset = 0) => {
    for (let j = 0; j < n; j++) ray(offset + (j * 2 * Math.PI) / n, s);
  };
  const rain = (n: number, drift: number, speed: number) => {
    for (let j = 0; j < n; j++)
      fire((tx + (j * 800) / n) % 800, 40, drift, speed, true);
  };
  switch (pattern) {
    case "claw":
      ring(2, 3.8);
      break;
    case "pulse":
      fan(3, 0.52, 3.2, Math.PI / 2);
      break;
    case "sniper":
      ray(Math.atan2(ty - y, tx + targetVx * 0.32 - x), 5.5);
      break;
    case "broadside":
      fan(5, 0.25, 3.7);
      ray(Math.PI - angle, 4);
      break;
    case "gears":
      ring(12, 3, cycle * 0.31);
      ring(6, 1.9, cycle * 0.31 + 0.26);
      break;
    case "fangs":
      fan(3, 0.19, 5.1);
      fan(2, 0.76, 3.3);
      break;
    case "eruption":
      for (let i = 0; i < 7; i++)
        fire((tx + i * 117) % 800, 444, dir * 0.6, -3.6, true);
      break;
    case "tides":
      for (let i = 0; i < 5; i++)
        fire(dir === 1 ? 0 : 800, 70 + i * 81 + dir * 13, dir * 3.4, 0, true);
      fan(2, 0.35, 4);
      break;
    case "eclipse":
      ring(10, 3.6, angle + 0.31);
      ray(angle, 5);
      break;
    case "feathers":
      rain(6, dir * 1.65, 3.2);
      fan(3, 0.3, 4.2);
      break;
    case "spores":
      ring(9, 2, cycle * 0.39);
      fan(4, 0.3, 4.4);
      break;
    case "orbit":
      ring(8, 3.1, cycle * 0.52);
      fan(3, 0.22, 5.3, Math.atan2(ty - y, tx + targetVx * 0.24 - x));
      break;
    case "aurora":
      if (dir === 1) {
        rain(7, 0, 4);
        fan(3, 0.36, 4.8);
      } else {
        ring(12, 3.6, angle);
        fan(2, 0.45, 5.1);
      }
      break;
    case "rain":
      rain(6, 0, 3);
      break;
    case "storm":
      rain(6, 0, 3);
      ray(angle);
      break;
    case "ring":
      ring(10, 3);
      break;
    case "fan":
      fan(3, 0.4, 3);
      break;
    case "seek":
      fan(2, 0.36, 5);
      break;
    case "shoot":
      ray(angle);
      break;
  }
}
