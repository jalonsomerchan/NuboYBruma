import type Phaser from "phaser";
import { maps } from "./maps";

// Shadow, midtone and highlight for the ornaments in world order.
const themes = [
  ["ice", "214889", "49bcff", "dcffff"],
  ["lamp", "803748", "ff952e", "fff6ab"],
  ["crystal", "492399", "c461ff", "ffe1ff"],
  ["lamp", "463375", "a480ff", "fff0ff"],
  ["ice", "364f89", "79e0ff", "ffffff"],
  ["lamp", "743930", "ef943c", "fff2aa"],
  ["brace", "76402d", "e79449", "ffe6a1"],
  ["vine", "135658", "25c983", "bcffac"],
  ["crystal", "832240", "ff5220", "ffdf54"],
  ["vine", "16447b", "20d3c7", "aaffff"],
  ["brace", "98482f", "ffad36", "fff0a0"],
  ["lamp", "244565", "33e5c4", "dbfff6"],
  ["vine", "612687", "ed65e7", "ffdaff"],
  ["crystal", "342686", "7873ff", "ccffff"],
  ["ice", "414098", "58ffda", "ffffff"],
] as const;

const ornaments = {
  ice: [
    "kwhhmk",
    "kwhhmk",
    ".kwhk.",
    ".kwhk.",
    ".khmk.",
    "..khk.",
    "..khk.",
    "..kk..",
  ],
  crystal: [
    "..kkk..",
    ".khwmk.",
    "khhwhmk",
    "khwhhmk",
    "khwhhmk",
    ".khhmk.",
    ".khmmk.",
    "..kmk..",
    "...k...",
  ],
  lamp: [
    "...k...",
    "..khk..",
    "...k...",
    ".kkkkk.",
    "khhhmmk",
    ".kwhmk.",
    ".kwwhk.",
    ".kwhhk.",
    ".kkkkk.",
    "..khk..",
    "...k...",
  ],
  vine: [
    "...mk..",
    "hhkmk..",
    "mhhmk..",
    ".mmmk..",
    "...mkhh",
    "..kmhhm",
    "..kmmm.",
    "hhkm...",
    "mhhm...",
    ".mmm...",
    "..km...",
    "..khh..",
    "...mm..",
  ],
  brace: [
    "kkkkkkkk",
    "khwhhhmk",
    "khhhmmk.",
    "kmhmkk..",
    "kmhmk...",
    "kmmk....",
    "kmk.....",
    "kk......",
  ],
};

export function drawTerrain(scene: Phaser.Scene, index: number) {
  const { world, ledges, boss } = maps[index];
  const [style, dark, mid, light] = themes[world];
  const colors: Record<string, string> = {
    k: "#171233",
    m: "#" + dark,
    h: "#" + mid,
    w: "#" + light,
  };
  const tile = scene.textures.get("tile").getSourceImage() as HTMLImageElement;
  const texture = scene.textures.createCanvas("terrain", 800, 450)!;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = colors[color] ?? color;
    ctx.fillRect(x, y, w, h);
  }
  function ornament(
    kind: keyof typeof ornaments,
    x: number,
    y: number,
    scale: number,
    flip = false,
  ) {
    const rows = ornaments[kind];
    rows.forEach((row, j) =>
      [...row].forEach((c, i) => {
        if (c !== ".")
          rect(
            x +
              ((flip ? row.length - 1 - i : i) - Math.floor(row.length / 2)) *
                scale,
            y + j * scale,
            scale,
            scale,
            c,
          );
      }),
    );
  }
  // Recessed masonry behind the playable area. Keep the inner rim in
  // the existing margin between the outer ledges and the screen edge.
  for (const right of [false, true]) {
    ctx.save();
    if (right) {
      ctx.translate(800, 0);
      ctx.scale(-1, 1);
    }
    rect(0, 0, 14, 450, "k");
    for (let i = 0, y = -index % 19; y < 420; i++) {
      const seed = index * 13 + i * 7 + (right ? 4 : 0);
      const h = 23 + (seed % 14),
        w = 12 + (seed % 4);
      ctx.drawImage(tile, 55 + ((seed * 37) % 630), 32, 49, 39, 0, y, w, h - 1);
      rect(0, y, w, h - 1, "#120e3466");
      rect(w - 2, y, 2, h - 2, "m");
      rect(w - 2, y, 1, 6, "h");
      if ((i + index) % 3 === 0) {
        rect(0, y - 3, 18, 9, "k");
        rect(0, y - 2, 16, 6, "m");
        rect(0, y - 2, 16, 2, "h");
        rect(12, y - 2, 3, 2, "w");
        ornament(boss ? "crystal" : style, 8, y + 5, 1);
      }
      y += h;
    }
    ctx.restore();
  }

  for (const [i, { x, y, w }] of ledges.entries()) {
    const floor = y === 420;
    const seed = index * 17 + i * 11;
    const variant = seed % 4;
    const h = floor ? 40 : [22, 26, 20, 24][variant];
    ctx.save();
    ctx.translate(x, y);
    if (seed % 3 === 1) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    // Use full end caps and sample the middle at a consistent pixel density.
    function strip(
      start: number,
      width: number,
      offset: number,
      height: number,
    ) {
      const cap = 16;
      const span = width - cap * 2;
      const repeats = Math.ceil((span * tile.height) / (height * 680));
      const source = Math.round((span * tile.height) / (height * repeats));
      const from = 60 + ((seed * 43) % (681 - source));
      const slice = (sx: number, sw: number, dx: number, dw: number) =>
        ctx.drawImage(
          tile,
          sx,
          0,
          sw,
          tile.height,
          start + dx,
          offset,
          dw,
          height,
        );
      slice(0, 60, 0, cap);
      for (let j = 0; j < repeats; j++) {
        const left = Math.round((j * span) / repeats);
        const right = Math.round(((j + 1) * span) / repeats);
        ctx.save();
        if (j % 2) {
          ctx.translate(2 * (start + cap) + left + right, 0);
          ctx.scale(-1, 1);
        }
        slice(from, source, cap + left, right - left);
        ctx.restore();
      }
      slice(740, 60, width - cap, cap);
    }
    if (!floor) {
      if (variant === 1) {
        ctx.globalAlpha = 0.78;
        strip(14, w - 28, 10, 21);
        ctx.globalAlpha = 1;
      }
      if (variant === 2 || boss) {
        ornament("brace", 20, h - 5, 2);
        ornament("brace", w - 20, h - 5, 2, true);
      }
      if (variant !== 2) {
        const count =
          style === "ice" || style === "vine"
            ? Math.ceil(w / 68)
            : Math.ceil(w / 200);
        for (let j = 0; j < count; j++) {
          const pos = Math.round(
            ((j + 0.35 + ((seed + j * 3) % 7) * 0.05) * w) / count,
          );
          ornament(
            style,
            pos,
            h - 5 + (variant === 1 ? 5 : 0),
            1 + ((seed + j) % 2),
            j % 2 === 0,
          );
        }
      }
    }
    ctx.shadowColor = "#10093199";
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 4;
    if (floor) {
      for (let j = 0; j < 3; j++)
        ctx.drawImage(tile, 0, 0, 800, tile.height, j * 266 - 2, 0, 272, h);
    } else strip(0, w, 0, h);
    ctx.restore();
  }
  texture.refresh();
  scene.add.image(0, 0, "terrain").setOrigin(0);
}
