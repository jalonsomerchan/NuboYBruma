import type Phaser from "phaser";
import { spikeHeight, spikePhase } from "./combat";
import { powers } from "./rules";

// Pixel coordinates keep the projectile's bright tip on the collision point.
const palette: Record<string, string> = {
  k: "#210f39",
  p: "#80113f",
  r: "#ef2442",
  o: "#ff6922",
  y: "#ffce39",
  w: "#fffde0",
  s: "#35507b",
  b: "#8eadd6",
  i: "#d8fcff",
};
export function combatArt(scene: Phaser.Scene) {
  function pixelTexture(key: string, rows: string[], colors = palette) {
    const texture = scene.textures.createCanvas(
      key,
      Math.max(...rows.map((r) => r.length)),
      rows.length,
    )!;
    const ctx = texture.getContext();
    rows.forEach((row, y) =>
      [...row].forEach((color, x) => {
        if (!colors[color]) return;
        ctx.fillStyle = colors[color];
        ctx.fillRect(x, y, 1, 1);
      }),
    );
    texture.refresh();
  }
  for (const [id, power] of powers.entries())
    pixelTexture(
      "potion" + id,
      [
        "....kkkk....",
        "...kyyyyk...",
        "...kwwwwk...",
        "....kiik....",
        "....kiik....",
        "...kiiibk...",
        "..kiiibbkk..",
        ".kiwwbbbppk.",
        ".kiwccccppk.",
        ".kiccccccck.",
        ".kcccccccck.",
        ".kcccccccck.",
        "..kkkkkkkk..",
      ],
      {
        ...palette,
        c: "#" + power.color.toString(16).padStart(6, "0"),
        p: "#315170",
      },
    );
  pixelTexture("flare", [
    "..........kkkkk.....",
    "......pppkrryyokk...",
    "..r....rooyywwyyok..",
    "....pooyyywwwwwwyok.",
    "o.royyywwwwwwwwwwyok",
    "....prrooyyywwwwyok.",
    "..p....proooyyyook..",
    "......pppkrrrookk...",
    "..........kkkkk.....",
  ]);
  pixelTexture("spikes", [
    "..........k..........",
    "...k.....kwk.....k...",
    "..kwk....kwk....kwk..",
    "..kwk....kyk....kwk..",
    "..kyk...kwyok...kyk..",
    ".kwyok..kwook..kwyok.",
    ".kyook..kyork..kyook.",
    ".kyork..kyork..kyork.",
    ".korkk.kyoorrk.korok.",
    "kyorrkpkorrppkpkorrrk",
    "korrppkkrppppkkorrppk",
    "kpppppkkkkkkkkkpppppk",
  ]);
  pixelTexture("socket", [
    ".kkkkkkkkkkkkkkkkkkkkk.",
    "kbbissssssssssssssibbbk",
    "kwsbkkkkkkkkkkkkkkkbswk",
    "kbsskbssbssbssbssbkssbk",
    ".kkkkkkkkkkkkkkkkkkkkk.",
  ]);
}
export function makeTrap(scene: Phaser.Scene, x: number, index: number) {
  const blades = scene.add
    .image(x, 420, "spikes")
    .setOrigin(0.5, 1)
    .setDepth(1);
  scene.add.image(x, 422, "socket").setDisplaySize(46, 10).setDepth(2);
  const lamp = scene.add.rectangle(x, 421, 23, 3, 0x71daff).setDepth(3);
  const warning = scene.add
    .text(x, 397, "!", {
      font: "bold 20px sans-serif",
      color: "#ffe55a",
      stroke: "#461437",
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(3);
  return (tick: number) => {
    const phase = spikePhase(tick, index);
    const alert = phase === "warning" || phase === "rising";
    const height = spikeHeight(tick, index);
    blades.setVisible(height > 0).setDisplaySize(42, 24 * height);
    lamp.setFillStyle(
      alert
        ? tick % 12 < 6
          ? 0xffbe24
          : 0xfffadc
        : phase === "danger"
          ? 0xff2841
          : 0x71daff,
    );
    warning.setVisible(alert).setY(397 + Math.sin(tick * 0.25) * 2);
  };
}
