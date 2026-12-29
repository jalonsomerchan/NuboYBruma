import { expansionStart, guardianStart } from "./rules";
// Terraces run from bottom to top. Pairs of digits are inclusive column
// ranges. Each letter in the patrol order adds one of the six new rivals.
export const regions = [
  {
    name: "Puerto del naufragio",
    levels: [
      ["0269 134578 0369 48", "a1a5a36", 240, 614],
      ["123578 0469 125689", "3a61a52a", 340, 722],
      ["015789 2467 0459 1268", "5aa172a6", 280, 550],
      ["035689 123679 0157 3478", "a6a4a152a", 385, 680],
      ["0279 1468 035789", "a1a53", 262, 584],
    ],
  },
  {
    name: "Fábrica de las horas",
    levels: [
      ["1469 0257 134689 27", "b1a6b27a", 298, 598],
      ["024589 1458 0269 3478", "a5bb3a6b", 212, 531],
      ["036789 1256 035789 1479", "b6a4b572b", 365, 707],
      ["013578 2469 124589 36", "ab5b7a4b6", 305, 655],
      ["1568 024579 1358", "b1a6b", 233, 616],
    ],
  },
  {
    name: "Jardín de jade",
    levels: [
      ["025689 1347 2469 0156", "ca5b3c16", 340, 560],
      ["0369 125689 3478 0269", "b1c67c4a", 287, 666],
      ["134679 0258 123479 46", "c7b5ca16c", 378, 688],
      ["014579 2356 024689 1579", "6bc2cba7a", 235, 568],
      ["235689 0369 1568 37", "cbac3", 315, 655],
    ],
  },
  {
    name: "Caldera de obsidiana",
    levels: [
      ["0469 124589 2568 0159", "ca2b6cb5", 265, 624],
      ["125789 0356 1479 2367", "ac7b5ac42", 376, 712],
      ["013468 2579 014589 26", "b3ac5bc2c", 204, 544],
      ["124679 035789 2468 013579", "cb25a6cb5", 352, 580],
      ["0268 145789 0346 1478", "cb5a2c", 262, 681],
    ],
  },
  {
    name: "Arrecife sumergido",
    levels: [
      ["2468 013579 1478 0256", "dca5bd36", 275, 705],
      ["014689 2357 035689 1479", "b6da5cd72", 320, 640],
      ["0368 125789 034679 2356", "dca71bd5c", 237, 540],
      ["125689 0357 246789 0368", "c7dba6d4a", 370, 710],
      ["1458 0269 134578 37", "ad5bcd", 283, 599],
    ],
  },
  {
    name: "Dunas del eclipse",
    levels: [
      ["014578 235689 0469 37", "eca6b27da", 345, 680],
      ["036789 1457 2369 014578", "ab5e6ca7e", 230, 552],
      ["135689 0257 146789 2578", "ecd4ba5ec", 312, 722],
      ["024679 1579 034578 1369", "dcae5b7ec", 286, 601],
      ["014689 2357 0469 25", "ec5b7a", 361, 663],
    ],
  },
  {
    name: "Necrópolis de niebla",
    levels: [
      ["035679 1268 245789 0356", "f3cd6ab5f", 225, 574],
      ["145789 0368 1257 024689", "d7fe5cabf", 374, 704],
      ["0259 134678 025689 3479", "ecfba7d5f", 304, 612],
      ["013579 2468 145789 0367", "fb7deac6f", 275, 665],
      ["0468 125789 0369 1456", "da7fce", 336, 590],
    ],
  },
  {
    name: "Gruta de esporas",
    levels: [
      ["125789 034679 1457 024689", "dfc6baedf", 256, 714],
      ["035689 1357 0269 145789", "cefa5cb7df", 391, 625],
      ["013579 246789 1356 024679", "fbcea6dfc", 315, 670],
      ["134689 025679 134578 0269", "dcab7f5cef", 243, 542],
      ["0279 135689 2357 014689", "bcfdae", 282, 622],
    ],
  },
  {
    name: "Observatorio sideral",
    levels: [
      ["145689 0269 135789 2468", "edbc7fac5f", 245, 606],
      ["013469 2578 024589 1367", "cfde5fabc7", 352, 685],
      ["025789 1346 024679 1458", "d6acfeb7df", 309, 558],
      ["134578 0269 145689 2357", "febcda7cef", 208, 702],
      ["0357 124689 0469 2356", "ed7fabc", 278, 588],
    ],
  },
  {
    name: "Trono de la aurora",
    levels: [
      ["024689 1457 035679 1258", "fbeacd5efc", 332, 684],
      ["035789 1269 134578 0246", "cdebfadfce", 247, 570],
      ["125689 034679 1357 024578", "bdfeac7fce", 385, 702],
      ["014679 235689 014578 1369", "fcbedafcebf", 270, 602],
      ["025689 1458 013579 2467", "fbcdeaf", 298, 622],
    ],
  },
] as const;
const heights = [
  [79, 157, 243, 318],
  [97, 169, 246, 312],
  [72, 164, 235, 315],
  [81, 170, 237, 320],
  [94, 172, 251, 318],
];
export const expansionMaps = regions.flatMap(({ levels }, region) =>
  levels.map(([layout, order, left, right], stage) => {
    const boss = stage === 4;
    const ledges = layout.split(" ").flatMap((row, r) =>
      Array.from(row.matchAll(/(.)(.)/g), ([, a, b]) => {
        const skew = (((region + Number(a) * 2 + r) % 5) - 2) * 3;
        return {
          x: +a * 80 + 18,
          w: (+b - +a + 1) * 80 - 36,
          y: 420 - heights[(stage + region) % 5][r] + skew,
        };
      }),
    );
    const enemies = Array.from(order, (code, j) => ({
      kind:
        code < "a" ? Number(code) : expansionStart + code.charCodeAt(0) - 97,
      platform: (j + stage + region) % ledges.length,
    }));
    ledges.push({ x: 0, w: 800, y: 420 });
    if (boss)
      enemies.push({
        platform: ledges.length - 1,
        kind: guardianStart + region,
      });
    return {
      world: 5 + region,
      boss,
      ledges,
      enemies,
      hazards:
        region < 5
          ? [left, right]
          : [left, Math.round((left + right) / 2), right],
    };
  }),
);
