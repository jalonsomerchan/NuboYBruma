import { spikeHit, wallImpact } from "./combat";
import { combatArt, makeTrap } from "./effects";
import Phaser from "phaser";
import { waveGraceTicks, waveSpawns } from "./waves";
import { volley } from "./attacks";
import { maps } from "./maps";
import {
  actions,
  heroes,
  roster,
  skin,
  isBoss,
  expansionStart,
  powers,
  input,
  landing,
  freeze,
  points,
  gravity,
  jumpSpeed,
  runSpeed,
  chainAt,
  thaw,
  canTakeDamage,
  playerStart,
  respawnTicks,
  rollPower,
} from "./rules";
import { tone } from "./audio";
import type { Profile } from "./save";
export const keys = new Set<string>();
export const blank = {
  hp: [3],
  score: 0,
  combo: 0,
  left: 0,
  wave: 1,
  kills: 0,
  best: 0,
  star: false,
  power: "",
  boss: "",
};
type HUD = typeof blank;
export function launch(
  parent: HTMLElement,
  index: number,
  coop: boolean,
  p: Profile,
  hud: (h: HUD) => void,
  end: (h: HUD, win: boolean) => void,
) {
  const endless = index < 0,
    map = maps[endless ? 0 : index],
    q = p.quality;
  const h = { ...blank, hp: coop ? [3, 3] : [3] };
  const sound = (f: number, d?: number, t?: number) => {
    if (p.sound) tone(f, d, t);
  };
  class Stage extends Phaser.Scene {
    constructor() {
      super("stage");
    }
    preload() {
      this.load.image("bg", "/bg" + map.world + ".webp");
      this.load.image("tile", "/tile" + map.world + ".png");
      for (const k of [
        ...heroes,
        "foes",
        "alt",
        ...(map.world >= 5 ? ["extra", "extraAlt"] : []),
      ])
        this.load.spritesheet(k, "/" + k + ".png", {
          frameWidth: 128,
          frameHeight: 128,
        });
    }
    create() {
      const bg = this.add
        .image(400, 225, "bg")
        .setDisplaySize(840, 470)
        .setTint(0xb9c5e0);
      this.cameras.main.setZoom(q).centerOn(400, 225);
      for (const l of map.ledges)
        this.add
          .image(l.x, l.y, "tile")
          .setOrigin(0)
          .setDisplaySize(l.w, l.y === 420 ? 40 : 26);
      const icon = (x: number, y: number, f: number, size: number) =>
        this.add.image(x, y, "foes", f).setDisplaySize(size, size);
      const effects = this.add.graphics().setDepth(5);
      combatArt(this);
      const traps = map.hazards.map((x, i) => makeTrap(this, x, i));
      for (const name of heroes)
        for (const [act, frames] of Object.entries(actions))
          this.anims.create({
            key: name + act,
            frames: frames.map((frame) => ({ key: name, frame })),
            frameRate: act === "idle" ? 3 : act === "shoot" ? 18 : 11,
            repeat: -1,
          });
      let tick = 0,
        last = -200,
        over = false;
      const actor = (x: number, y: number, id: number, player = false) => {
        const boss = isBoss(id),
          size = boss ? 76 : player ? 52 : 46;
        const b = this.physics.add.body(x, y, 1, 1);
        const base = skin(id, 0);
        const s = this.add
          .sprite(
            x,
            y,
            player ? heroes[id] : base.texture,
            player ? 0 : base.frame,
          )
          .setOrigin(0.5, 1)
          .setDepth(player ? 4 : 2);
        return {
          b,
          s,
          id,
          size,
          boss,
          secret: false,
          ground: false,
          dir: 1,
          ice: 0,
          ttl: 0,
          roll: false,
          bounces: 0,
          cd: 0,
          inv: player ? 100 : 0,
          buff: -1,
          time: 0,
          drop: 0,
          prev: y,
          jumped: false,
          run: 0,
          push: 0,
          clock: 0,
          windup: id >= expansionStart && !boss ? Math.floor(x + y) % 97 : 0,
          coat: icon(x, y, 13, size).setDepth(3).setVisible(false),
          mark: this.add
            .text(x, y, "!", {
              font: "bold 26px sans-serif",
              color: "#ffdf45",
              stroke: "#461437",
              strokeThickness: 5,
            })
            .setDepth(5)
            .setVisible(false),
        };
      };
      type Actor = ReturnType<typeof actor>;
      const players = h.hp.map((_, i) => {
        const { x, y } = playerStart(i);
        return actor(x, y, (p.hero + i) % 2, true);
      });
      const enemies: Actor[] = [];
      for (const { platform, kind } of map.enemies) {
        const l = map.ledges[platform];
        enemies.push(actor(l.x + l.w / 2, l.y, kind));
      }
      const pool = this.add.group(),
        drops: { s: Phaser.GameObjects.Image; id: number }[] = [];
      const shots: {
        s: Phaser.GameObjects.Image;
        vx: number;
        vy: number;
        bad: boolean;
        blast: boolean;
      }[] = [];
      const bolt = (
        x: number,
        y: number,
        vx: number,
        vy: number,
        bad = false,
        blast = false,
      ) => {
        const s = pool.get(x, y, "foes", 13) as Phaser.GameObjects.Image;
        if (bad)
          s.setTexture("flare")
            .setOrigin(0.74, 0.5)
            .setRotation(Math.atan2(vy, vx));
        else s.setTexture("foes", 13).setOrigin(0.5).setRotation(0);
        s.setActive(true)
          .setVisible(true)
          .setDepth(6)
          .setDisplaySize(bad ? 38 : blast ? 26 : 18, blast ? 26 : 18);
        shots.push({ s, vx, vy, bad, blast });
      };
      const burst = (x: number, y: number, color = 0xffffff) => {
        if (!p.fx) return;
        for (let i = 0; i < 8; i++) {
          const s = this.add.rectangle(x, y, 5, 5, color).setDepth(7);
          this.tweens.add({
            targets: s,
            x: x + Math.cos(i * 2.4) * 34,
            y: y + Math.sin(i * 2.4) * 32,
            angle: 180,
            alpha: 0,
            duration: 320,
            onComplete: () => s.destroy(),
          });
        }
      };
      const drop = (x: number, y: number, id: number) => {
        const s = icon(x, y, id < 0 ? 14 : 15, 30).setTint(
          [0xffffaa, 0x66ff99, 0xff88ff, 0xff8855, 0xffffff][id] ?? 0xffffff,
        );
        drops.push({ s, id });
        this.tweens.add({
          targets: s,
          y: y - 6,
          duration: 700,
          yoyo: true,
          repeat: -1,
        });
      };
      const top = map.ledges.at(-2)!;
      drop(top.x + top.w / 2, top.y - 18, -1);

      const near = (a: Actor, x: number, y: number, r: number) =>
        Math.abs(a.b.x - x) < r && Math.abs(a.b.y - 20 - y) < r;
      const kill = (a: Actor) => {
        if (!a.s.active) return;
        const { x, y } = a.b;
        a.s.destroy();
        a.b.destroy();
        a.coat.destroy();
        a.mark.destroy();
        enemies.splice(enemies.indexOf(a), 1);
        h.kills++;
        h.combo = chainAt(h.combo, tick - last);
        last = tick;
        h.best = Math.max(h.best, h.combo);
        const old = h.score;
        h.score += points(h.combo) * (a.boss ? 10 : 1);
        if (Math.floor(h.score / 2500) > Math.floor(old / 2500))
          h.hp = h.hp.map((n) => (n ? n + 1 : 0));
        const power = rollPower(Math.random());
        if (power !== null && (endless || enemies.length > 0))
          drop(Phaser.Math.Clamp(x, 45, 755), y - 16, power);
        const text = this.add
          .text(x, y - 20, "+" + points(h.combo) * (a.boss ? 10 : 1), {
            font: '20px "Lilita One"',
            stroke: "#102458",
            strokeThickness: 4,
            color: "#ffeb69",
          })
          .setOrigin(0.5)
          .setDepth(9);
        this.tweens.add({
          targets: text,
          y: y - 72,
          alpha: 0,
          duration: 690,
          onComplete: () => text.destroy(),
        });
        sound(350 + h.combo * 90);
        burst(x, y - 20, 0xffdb43);
      };
      function hit(a: Actor) {
        if (a.roll || a.ttl) return;
        a.ice = freeze(a.ice, a.id);
        burst(a.b.x, a.b.y - 18);
        sound(670);
        if (a.ice === roster[a.id][2]) {
          a.ttl = 360;
          a.s.setAngle(0).setAlpha(1);
          a.b.setVelocity(0, 0);
        }
      }
      const harm = (a: Actor, i: number) => {
        if (!canTakeDamage(h.hp[i], a.inv)) return;
        const shielded = a.buff === 4;
        if (shielded) {
          a.time = 0;
          a.buff = -1;
        } else h.hp[i]--;
        a.inv = 125;
        sound(230, 0.32, 48);
        burst(a.b.x, a.b.y - 20, 0xff6262);
        if (p.fx) this.cameras.main.shake(100, 0.004);
        if (!h.hp[i]) a.s.play(heroes[a.id] + "lose");
        else if (!shielded) {
          const { x, y } = playerStart(i);
          a.b.reset(x, y);
          Object.assign(a, {
            prev: y,
            dir: 1,
            drop: 0,
            run: 0,
            push: 0,
            cd: 0,
            ground: false,
            inv: respawnTicks,
          });
          a.s
            .setPosition(x, y + 2)
            .setFlipX(false)
            .play(heroes[a.id] + "hurt");
          burst(x, y - 20, 0x88ffff);
        }
      };
      function move(a: Actor) {
        const { b } = a;
        const radius = a.roll ? a.size / 2 : 16;
        b.position.x = Phaser.Math.Clamp(b.x, radius, 800 - radius);
        if (map.world >= 5 && b.y < 83 && b.velocity.y < 0) {
          b.position.y = 83;
          b.setVelocityY(0);
        }
        a.ground = false;
        if (a.drop > 0) a.drop--;
        else if (b.velocity.y >= 0)
          for (const l of map.ledges)
            if (landing(b.x, a.prev, b.y, l)) {
              b.position.y = l.y;
              b.setVelocityY(0);
              a.ground = true;
              break;
            }
        if (b.y > 450) {
          b.position.y = 420;
          b.setVelocityY(0);
        }
        a.prev = b.y;
        a.s
          .setPosition(b.x, b.y + 2)
          .setDisplaySize(a.size, a.size)
          .setFlipX(a.dir < 0);
      }
      const finish = (won: boolean) => {
        over = true;
        players.forEach((a, i) =>
          a.s.play(heroes[a.id] + (won && h.hp[i] ? "win" : "lose")),
        );
        sound(won ? 450 : 260, 0.65, won ? 1400 : 50);
        this.physics.pause();
        this.time.delayedCall(900, () => end(h, won));
      };
      this.physics.world.on("worldstep", () => {
        if (over) return;
        tick++;
        effects.clear();
        for (const update of traps) update(tick);
        for (const item of drops)
          if (item.id >= 0)
            effects
              .lineStyle(
                2,
                [0xffee70, 0x66ff99, 0xff88ff, 0xff8855, 0xffffff][item.id],
              )
              .strokeCircle(item.s.x, item.s.y, 16);
        if (tick - last >= 120) h.combo = 0;
        const pads = Array.from(navigator.getGamepads?.() ?? []).filter(
          Boolean,
        ) as Gamepad[];
        players.forEach((a, i) => {
          if (!h.hp[i]) {
            a.b.setVelocity(0, 0);
            a.b.setAllowGravity(false);
            a.s.setAlpha(0.5);
            return;
          }
          move(a);
          const { b, s } = a,
            { x, y } = b;
          const c = input(
            i ? new Set() : keys,
            pads[coop && pads.length < 2 ? i - 1 : i],
          );
          if (--a.time <= 0) a.buff = -1;
          a.inv = Math.max(0, a.inv - 1);
          if (a.buff === 4)
            effects.lineStyle(3, 0x8cfaff).strokeCircle(x, y - 22, 29);
          a.cd--;
          a.push--;
          if (c.dir) a.dir = c.dir;
          a.run = c.dir ? a.run + 1 : 0;
          b.setVelocityX(
            c.dir * (a.buff === 1 ? 335 : a.run > 9 ? runSpeed : 185),
          );
          if (c.down && a.ground && y < 420) a.drop = 10;
          if (c.jump && !a.jumped && a.ground) {
            b.setVelocityY(a.buff === 2 ? -690 : -jumpSpeed);
            sound(275, 0.18, 780);
          }
          a.jumped = c.jump;
          if (c.fire && a.cd <= 0) {
            a.cd = 14;
            sound(510, 0.09, 200);
            bolt(x, y - 21, a.dir * 7, 0, false, a.buff === 3);
            if (a.buff === 0) bolt(x, y - 29, a.dir * 7, -0.6);
          }
          for (const d of [...drops])
            if (near(a, d.s.x, d.s.y, 31)) {
              if (d.id < 0) {
                h.star = true;
                h.score += 500;
              } else {
                a.buff = d.id;
                a.time = 600;
              }
              burst(x, y - 20, 0xffdd44);
              sound(880, 0.3);
              this.tweens.killTweensOf(d.s);
              d.s.destroy();
              drops.splice(drops.indexOf(d), 1);
            }
          if (x > 760 && y < 150 && !a.secret) {
            h.score += 100;
            burst(x, y - 20, 0xffdd44);
            sound(980);
            a.secret = true;
          }
          if (map.hazards.some((v, index) => spikeHit(tick, index, v - x, y)))
            harm(a, i);
          s.setAlpha(a.inv > 0 && tick % 8 < 4 ? 0.55 : 1).setTint(
            a.buff === 4 ? 0x72ffff : 0xffffff,
          );
          s.play(
            heroes[a.id] +
              (!h.hp[i]
                ? "lose"
                : a.inv > 108
                  ? "hurt"
                  : a.push > 0
                    ? "push"
                    : a.cd > 4
                      ? "shoot"
                      : !a.ground
                        ? b.velocity.y < 0
                          ? "jump"
                          : "fall"
                        : c.dir
                          ? a.run > 9
                            ? "run"
                            : "walk"
                          : "idle"),
            true,
          );
        });
        bg.x = 410 - players[0].b.x / 40;
        for (const a of [...enemies]) {
          if (!a.s.active) continue;
          move(a);
          const { b, s, id } = a,
            { x, y } = b,
            [, speed, max, pattern] = roster[id];
          const target = players.reduce((best, pl, i) =>
            h.hp[i] &&
            (!h.hp[players.indexOf(best)] ||
              Math.hypot(pl.b.x - x, pl.b.y - y) <
                Math.hypot(best.b.x - x, best.b.y - y))
              ? pl
              : best,
          );
          const dx = target.b.x - x;
          const period =
            id >= expansionStart
              ? a.boss
                ? 156 - map.world * 3
                : 172 - (id % 4) * 10
              : Math.max(100, 190 - h.wave * 4 - id * 3);
          const phase = (++a.clock - a.windup) % period;
          const flying =
            pattern === "fly" || pattern === "phase" || pattern === "pulse";
          const appearance = skin(id, a.clock);

          a.mark.setVisible(false);
          if (a.ice > 0 && !a.ttl) {
            effects
              .fillStyle(0x051948)
              .fillRoundedRect(x - 19, y - a.size - 5, 38, 6, 3);
            effects
              .fillStyle(0x6efaff)
              .fillRect(x - 17, y - a.size - 3, (34 * a.ice) / max, 2);
          }
          if (a.roll) {
            a.coat.setVisible(false);
            s.setTexture("foes", 13)
              .setOrigin(0.5)
              .setPosition(x, y - a.size / 2)
              .setAlpha(1);
            const impact = wallImpact(x, a.size / 2, a.dir, a.bounces);
            if (impact === "bounce") {
              a.bounces++;
              a.dir *= -1;
              burst(x, y - a.size / 2, 0xb6efff);
              sound(275 + 65 * a.bounces, 0.13, 680);
            }
            b.setVelocityX(a.dir * 620);
            s.angle += a.dir * 22;
            for (const other of [...enemies])
              if (other !== a && near(other, x, y - 20, 42)) {
                if (other.boss && !other.ttl) {
                  for (let j = 0; j < 5; j++) hit(other);
                  kill(a);
                  break;
                }
                kill(other);
              }
            if (a.s.active && impact === "break") kill(a);
            continue;
          }
          if (a.ttl) {
            a.ttl = thaw(a.ttl);
            if (!a.ttl) {
              a.ice = 0;
              s.setTexture(appearance.texture, appearance.frame);
            } else {
              s.setTexture("foes", 13).setAlpha(
                a.ttl < 70 && tick % 10 < 5 ? 0.6 : 1,
              );
              a.coat.setVisible(false);
            }
          } else {
            if (flying) {
              if (y < 95) b.position.y = 95;
              if (y > 418) b.position.y = 418;
            }
            const edge = () =>
              !map.ledges.some(
                (l) =>
                  l.y === y &&
                  x + a.dir * 14 >= l.x &&
                  x + a.dir * 14 <= l.x + l.w,
              );
            if ((a.ground && edge()) || x <= 16 || x >= 784) a.dir *= -1;
            if (
              (pattern === "jump" || pattern === "hop" || a.boss) &&
              phase === 12 &&
              a.ground
            )
              b.setVelocityY(pattern === "hop" ? -320 : -540);

            if (pattern === "charge" && phase === 40)
              a.dir = Math.sign(dx) || 1;
            if (pattern === "vault" && phase === 42 && a.ground) {
              a.dir = Math.sign(dx) || 1;
              b.setVelocityY(-555);
            }
            if (
              pattern === "pounce" &&
              (phase === 42 || phase === 100) &&
              a.ground
            ) {
              a.dir = Math.sign(dx) || 1;
              b.setVelocityY(-375);
            }
            if (pattern === "sprint" && (phase === 42 || phase === 91))
              a.dir = Math.sign(dx) || 1;
            if (pattern === "sniper" && phase < 52) a.dir = Math.sign(dx) || 1;
            if (
              s.texture.key !== appearance.texture ||
              Number(s.frame.name) !== appearance.frame
            )
              s.setTexture(appearance.texture, appearance.frame);
            const dash =
              (pattern === "pounce" && !a.ground) ||
              (pattern === "sprint" &&
                ((phase >= 42 && phase < 63) ||
                  (phase >= 91 && phase < 112))) ||
              (pattern === "slide" && phase < 55) ||
              (pattern === "charge" && phase > 40 && phase < 95);
            b.setVelocityX(
              (pattern === "sniper" && phase < 52 ? 0 : speed) *
                a.dir *
                (dash ? 3 : 1) *
                Math.min(2, 1 + h.wave * 0.035) *
                (1 - (0.55 * a.ice) / max),
            );
            if (a.boss || pattern === "shoot" || id >= expansionStart) {
              a.mark
                .setPosition(x - 6, Math.max(39, y - a.size - 14))
                .setVisible(phase > 0 && phase < 42);
              if (
                (pattern === "sprint" || pattern === "pounce") &&
                phase > 67 &&
                phase < (pattern === "sprint" ? 91 : 100)
              )
                a.mark.setVisible(true);
              if (phase > 0 && phase < 42 && pattern === "eruption") {
                for (let j = 0; j < 7; j++)
                  effects
                    .fillStyle(0xff754f, 0.8)
                    .fillTriangle(
                      ((target.b.x + j * 117) % 800) - 7,
                      420,
                      ((target.b.x + j * 117) % 800) + 7,
                      420,
                      (target.b.x + j * 117) % 800,
                      405,
                    );
              }
              if (phase === 42)
                volley(
                  pattern,
                  x,
                  y,
                  target.b.x,
                  target.b.y,
                  target.b.velocity.x,
                  Math.floor((a.clock - a.windup) / period),
                  bolt,
                );
            }
            if (flying)
              b.setVelocityY(
                Math.sin(tick / (id === 3 ? 15 : 32)) * 55 - gravity / 60,
              );
            s.setAlpha(pattern === "phase" && phase < 70 ? 0.43 : 1).setAngle(
              Math.sin(tick / (4 + id)) * ((id % 3) + 1) * 3,
            );
            s.displayHeight += Math.sin(tick / (3 + id)) * 4;
            a.coat
              .setVisible(a.ice > 0)
              .setPosition(x, y - 21)
              .setAlpha((0.85 * a.ice) / max);
          }
          players.forEach((pl, i) => {
            if (!h.hp[i] || !near(pl, x, y - 20, a.boss ? 40 : 31)) return;
            if (a.ttl && !a.roll) {
              a.roll = true;
              a.dir = pl.dir;
              pl.push = 14;
              sound(185);
            } else if (!a.roll) harm(pl, i);
          });
        }
        for (let j = shots.length - 1; j >= 0; j--) {
          const { s, vx, vy, bad, blast } = shots[j];
          s.x += vx;
          s.y += vy;
          if (bad && p.fx) {
            const tail = (tick + j) % 5;
            const scale = (26 + tail * 2) / Math.hypot(vx, vy);
            effects
              .fillStyle(tail % 2 ? 0xffb829 : 0xff5221, 0.95)
              .fillRect(s.x - vx * scale - 2, s.y - vy * scale - 2, 4, 4);
          }
          let gone = s.x < 0 || s.x > 800 || s.y < 0 || s.y > 450;
          if (bad)
            players.forEach((a, i) => {
              if (h.hp[i] && near(a, s.x, s.y, 20)) {
                harm(a, i);
                gone = true;
              }
            });
          else
            for (const a of enemies)
              if (!a.roll && near(a, s.x, s.y, a.boss ? 39 : 25)) {
                if (a.ttl) {
                  a.roll = true;
                  a.dir = Math.sign(vx);
                } else if (blast)
                  enemies.filter((e) => near(e, s.x, s.y, 85)).forEach(hit);
                else hit(a);
                gone = true;
                break;
              }
          if (gone) {
            pool.killAndHide(s);
            shots.splice(j, 1);
          }
        }
        h.left = enemies.length;
        const boss = enemies.find((a) => a.boss);
        h.boss = boss
          ? roster[boss.id][0] + " " + (roster[boss.id][2] - boss.ice)
          : "";
        h.power = players
          .map((a) =>
            a.buff >= 0 ? powers[a.buff] + " " + Math.ceil(a.time / 60) : "",
          )
          .filter(Boolean)
          .join(" · ");
        if (tick % 5 === 1 || !h.left) hud({ ...h, hp: [...h.hp] });
        if (!h.hp.some(Boolean)) finish(false);
        else if (!h.left) {
          if (endless) {
            h.wave++;
            const alive = players.filter((_, i) => h.hp[i] > 0);
            for (const player of alive)
              player.inv = Math.max(player.inv, waveGraceTicks);
            for (let j = shots.length - 1; j >= 0; j--) {
              if (!shots[j].bad) continue;
              pool.killAndHide(shots[j].s);
              shots.splice(j, 1);
            }
            for (const { x, y, kind } of waveSpawns(
              map,
              h.wave,
              alive.map((a) => a.b),
            )) {
              enemies.push(actor(x, y, kind));
            }
          } else finish(true);
        }
      });
    }
  }
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: 800 * q,
    height: 450 * q,
    pixelArt: true,
    physics: {
      default: "arcade",
      arcade: { gravity: { x: 0, y: gravity }, fps: 60 },
    },
    scene: Stage,
  });
}
