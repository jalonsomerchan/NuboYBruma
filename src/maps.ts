import { regions, expansionMaps } from "./expansion";
export const worlds = [
  "Bosque nevado",
  "Pueblo invernal",
  "Mina de cristales",
  "Castillo encantado",
  "Montaña de las tormentas",
  ...regions.map((r) => r.name),
];
// Each digit spans 80 px. Pairs encode start and inclusive end on each terrace, bottom first.
const plans = [
  "0369 27 014589",
  "16 035689 48",
  "024679 1569 37",
  "38 0147 2369",
  "0259 2479 05",
  "1479 3679 0245",
  "0279 47 125689",
  "013568 1259 3478",
  "2358 0469 1245",
  "015689 37 0269",
  "0478 2369 0145",
  "1269 05 3479",
  "014589 38 0256",
  "2479 013578 26",
  "035689 1568 48",
  "58 2579 0146",
  "36 125789 0356",
  "012468 0479 2567",
  "1579 235689 0147",
  "0269 1458 37",
  "0258 123679 46",
  "145689 2478 0369",
  "2457 014689 1567",
  "024578 2369 0356",
  "1568 0369 1259",
  "0479 1457 2379",
  "1278 034589 2578",
  "013479 2567 014589",
  "0579 123568 2479",
  "2356 0469 1458",
  "3478 125689 0345",
  "014679 2568 125689",
  "135789 3479 0156",
  "0357 014589 2368",
  "1259 0346 145789",
  "235689 1268 0259",
  "2579 013578 1256",
  "014578 2367 045789",
  "1458 024679 135689",
  "0479 2367 015689",
  "125689 035789 2467",
  "014589 1256 035789",
  "024679 135689 2478",
  "145789 2368 013568",
  "235689 014578 125789",
  "013568 1479 2356",
  "025789 123568 014679",
  "134689 025789 1457",
  "014689 2379 013568",
  "124589 0269 3578",
];
const original = plans.map((plan, i) => {
  const world = Math.floor(i / 10),
    boss = i % 10 === 9;
  // Different terrace profiles (heights measured up from the floor).
  const profiles = [
    [94, 188, 282],
    [104, 173, 273],
    [74, 181, 285],
    [92, 196, 265],
    [105, 200, 288],
    [81, 165, 251],
    [105, 180, 251],
    [79, 153, 254],
    [92, 176, 262],
    [100, 194, 280],
  ];
  const ledges = plan.split(" ").flatMap((row, r) =>
    Array.from(row.matchAll(/(.)(.)/g), ([, a, b]) => ({
      x: +a * 80 + 19,
      w: (+b - +a + 1) * 80 - 38,
      y: 420 - profiles[i % 10][r] + (i < 4 ? 0 : (((+a + world) % 3) - 1) * 6),
    })),
  );
  if (i >= 10 && [5, 6, 7, 8].includes(i % 10)) {
    const base = ledges.at(-1)!;
    ledges.push({ x: Math.min(630, base.x + 15), w: 148, y: 99 });
  }
  const enemies = Array.from(
    { length: boss ? world + 1 : 3 + Math.floor(i / 10) + (i % 3) },
    (_, j) => ({
      platform: (i + j) % ledges.length,
      kind:
        (i + j + Math.floor(j / 3) * 2) % Math.min(8, 2 + Math.floor(i / 4)),
    }),
  );
  ledges.push({ x: 0, w: 800, y: 420 });
  if (boss) enemies.push({ platform: ledges.length - 1, kind: 8 + world });
  return {
    world,
    boss,
    ledges,
    enemies,
    hazards:
      i < 2
        ? []
        : [
            320 + ((i * 47) % 420),
            ...(world >= 2 ? [180 + ((i * 13) % 100)] : []),
          ],
  };
});

export const maps = [...original, ...expansionMaps];
export const worldLevels = worlds.map((_, world) =>
  maps.flatMap((m, i) => (m.world === world ? [i] : [])),
);
