import { chooseTravel, mobility } from "./navigation";
import { drawTerrain } from "./terrain";
import {
  spikeHit,
  wallImpact,
  snowballContact,
  rollingBallContact,
  rideReentryTicks,
  snowballRollSpeed,
  snowballJumpSpeed,
  stompJumpSpeed,
  snowShotConfig,
  advanceShot,
  deathAnimationMs,
  respawnDelayMs,
} from "./combat";
import { combatArt, makeTrap } from "./effects";
import Phaser from "phaser";
import { stageMap } from "./session";
import { gameplayPads } from "./controller";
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
  snowImpact,
  tickPartialSnow,
  bossImpact,
  contactDanger,
  exitInvulnerability,
  points,
  gravity,
  jumpSpeed,
  moveSpeed,
  emptyPowers,
  collectPower,
  activePower,
  type PowerId,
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
  power: [] as { id: PowerId; player: number; remaining: number }[],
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
    mapIndex = stageMap(index),
    map = maps[mapIndex],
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
      drawTerrain(this, mapIndex);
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
          partialTicks: 0,
          damage: 0,
          damageFlash: 0,
          ttl: 0,
          roll: false,
          bounces: 0,
          cd: 0,
          inv: player ? 100 : 0,
          buffs: emptyPowers(),
          respawning: false,
          moveDir: 0,
          framePrevY: y,
          framePrevX: x,
          prevX: x,
          rideLock: 0,
          navTicks: 0,
          navVx: 0,
          navCd: 35 + Math.floor(x % 70),
          frameVy: 0,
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
      const riders = new Map<Actor, Actor>();
      if (endless) {
        for (const { x, y, kind } of waveSpawns(
          map,
          1,
          players.map((a) => a.b),
        ))
          enemies.push(actor(x, y, kind));
      } else
        for (const { platform, kind } of map.enemies) {
          const l = map.ledges[platform];
          enemies.push(actor(l.x + l.w / 2, l.y, kind));
        }
      const pool = this.add.group(),
        drops: { s: Phaser.GameObjects.Image; id: PowerId | -1 }[] = [];
      const shots: {
        s: Phaser.GameObjects.Image;
        motion: Parameters<typeof advanceShot>[0];
        bad: boolean;
        force: number;
      }[] = [];
      const bolt = (
        x: number,
        y: number,
        vx: number,
        vy: number,
        bad = false,
        snow?: ReturnType<typeof snowShotConfig>,
      ) => {
        const s = pool.get(x, y, "foes", 13) as Phaser.GameObjects.Image;
        if (bad)
          s.setTexture("flare")
            .setOrigin(0.74, 0.5)
            .setRotation(Math.atan2(vy, vx));
        else s.setTexture("foes", 13).setOrigin(0.5).setRotation(0);
        s.clearTint()
          .setActive(true)
          .setVisible(true)
          .setDepth(6)
          .setDisplaySize(
            bad ? 38 : (snow?.size ?? 18),
            bad ? 18 : (snow?.size ?? 18),
          );
        if (!bad && snow?.force === 2) s.setTint(0x9ae0ff);
        shots.push({
          s,
          motion: {
            x,
            y,
            vx,
            vy,
            age: 0,
            gravity: snow?.gravity ?? 0,
            lifetime: snow?.lifetime ?? Infinity,
          },
          bad,
          force: snow?.force ?? 1,
        });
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
      const drop = (x: number, y: number, id: PowerId | -1) => {
        const s =
          id < 0
            ? icon(x, y, 14, 30)
            : this.add
                .image(x, y, "potion" + id)
                .setDisplaySize(24, 26)
                .setDepth(4);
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
      const syncRider = (pl: Actor, ball: Actor) => {
        const { x, y } = ball.b;
        const offset =
          [...riders.keys()].filter((r) => riders.get(r) === ball).indexOf(pl) *
          10;
        pl.b.position.x = Phaser.Math.Clamp(x - ball.dir * offset, 16, 784);
        pl.b.position.y = y - ball.size + 10;
        pl.b.setVelocity(0, 0);
        pl.dir = ball.dir;
        pl.prev = pl.b.y;
        pl.prevX = pl.b.x;
        pl.ground = false;
        pl.s.setPosition(pl.b.x, pl.b.y + 2).setFlipX(pl.dir < 0);
      };
      const dismount = (pl: Actor, jump = false, carryVelocity = false) => {
        const ball = riders.get(pl);
        if (!ball) return;
        riders.delete(pl);
        pl.rideLock = rideReentryTicks;
        pl.inv = exitInvulnerability(pl.inv);
        pl.b.setAllowGravity(true);
        pl.b.setVelocityX(carryVelocity ? ball.dir * 140 : 0);
        pl.b.setVelocityY(jump ? -jumpSpeed : Math.min(0, ball.b.velocity.y));
        pl.ground = false;
      };
      const mount = (pl: Actor, ball: Actor) => {
        riders.set(pl, ball);
        pl.b.setAllowGravity(false);
        syncRider(pl, ball);
        pl.s.play(heroes[pl.id] + "push", true);
      };
      const kill = (a: Actor) => {
        if (!a.s.active) return;
        const { x, y } = a.b;
        for (const [pl, ball] of riders)
          if (ball === a) {
            syncRider(pl, ball);
            dismount(pl);
          }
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
      function hit(a: Actor, force = 1) {
        if (!a.s.active || a.roll || a.ttl) return;
        burst(a.b.x, a.b.y - 18);
        sound(670);
        // Bosses have HP, never snow buildup or immobilisation.
        if (a.boss) {
          const damage = bossImpact(a.damage, a.id, force);
          a.damage = damage.damage;
          a.damageFlash = 9;
          if (damage.defeated) kill(a);
          return;
        }
        Object.assign(a, snowImpact(a.ice, a.id, force));
        a.navTicks = 0;
        a.drop = 0;
        a.s.setAngle(0).setAlpha(1);
        a.b.setVelocity(0, 0);
        // A partly iced flying enemy remains suspended; a completed ball falls.
        a.b.setAllowGravity(a.ttl > 0);
      }
      const rollBall = (a: Actor, dir: number) => {
        a.roll = true;
        a.dir = dir || a.dir;
        a.b.setVelocityX(a.dir * snowballRollSpeed);
      };
      const harm = (a: Actor, i: number, enemy = false) => {
        if (enemy && riders.has(a)) return;
        if (a.respawning || !canTakeDamage(h.hp[i], a.inv)) return;
        dismount(a);
        h.hp[i]--;
        a.inv = respawnTicks;
        a.respawning = true;
        a.moveDir = 0;
        a.buffs = emptyPowers();
        const { x, y } = a.b;
        a.b.setVelocity(0, 0);
        a.b.setAllowGravity(false);
        a.s.setVisible(false);
        sound(230, 0.32, 48);
        burst(x, y - 20, 0xff6262);
        if (p.fx) this.cameras.main.shake(100, 0.004);
        // Keep the hero's identity: a frosted, translucent spirit rises from
        // the point of impact, independent of the player's next life.
        const spirit = this.add
          .sprite(x, y + 2, heroes[a.id], 0)
          .setOrigin(0.5, 1)
          .setDisplaySize(a.size, a.size)
          .setFlipX(a.dir < 0)
          .setDepth(9)
          .setTint(0x9bdcff)
          .setAlpha(0.92);
        const halo = this.add
          .ellipse(x, y - 20, 44, 13, 0xc8f7ff, 0.18)
          .setStrokeStyle(2, 0xd8faff, 0.8)
          .setDepth(8);
        this.tweens.add({
          targets: spirit,
          y: y - 83,
          alpha: 0,
          scaleX: spirit.scaleX * 0.68,
          scaleY: spirit.scaleY * 1.15,
          duration: deathAnimationMs,
          onComplete: () => spirit.destroy(),
        });
        this.tweens.add({
          targets: halo,
          y: y - 97,
          alpha: 0,
          duration: deathAnimationMs,
          onComplete: () => halo.destroy(),
        });
        if (h.hp[i])
          this.time.delayedCall(respawnDelayMs, () => {
            if (over) return;
            const { x, y } = playerStart(i);
            a.b.reset(x, y);
            a.b.setAllowGravity(true);
            Object.assign(a, {
              prev: y,
              framePrevY: y,
              framePrevX: x,
              prevX: x,
              rideLock: 0,
              frameVy: 0,
              dir: 1,
              drop: 0,
              run: 0,
              push: 0,
              cd: 0,
              jumped: false,
              ground: false,
              inv: respawnTicks,
              respawning: false,
            });
            a.s
              .setPosition(x, y + 2)
              .setVisible(true)
              .setAlpha(1)
              .setFlipX(false)
              .play(heroes[a.id] + "hurt");
            burst(x, y - 20, 0x88ffff);
          });
      };
      function move(a: Actor) {
        const { b } = a;
        const radius = a.roll || a.ttl ? a.size / 2 : 16;
        a.framePrevX = a.prevX;
        a.framePrevY = a.prev;
        a.frameVy = b.velocity.y;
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
        a.prevX = b.x;
        a.s
          .setPosition(b.x, b.y + 2)
          .setDisplaySize(a.size, a.size)
          .setFlipX(a.dir < 0);
      }
      const finish = (won: boolean) => {
        over = true;
        players.forEach((a, i) => {
          if (!a.respawning)
            a.s.play(heroes[a.id] + (won && h.hp[i] ? "win" : "lose"));
        });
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
          if (item.id !== -1)
            effects
              .lineStyle(2, powers[item.id].color)
              .strokeCircle(item.s.x, item.s.y, 16);
        if (tick - last >= 120) h.combo = 0;
        const pads = gameplayPads();
        players.forEach((a, i) => {
          if (!h.hp[i] || a.respawning) return;
          const riding = riders.get(a);
          if (!riding) move(a);
          else syncRider(a, riding);
          const { b, s } = a,
            { x, y } = b;
          const c = input(
            i ? new Set() : keys,
            pads[coop && pads.length < 2 ? i - 1 : i],
          );
          a.rideLock = Math.max(0, a.rideLock - 1);
          a.inv = Math.max(0, a.inv - 1);
          a.cd--;
          a.push--;
          if (c.dir) a.dir = c.dir;
          a.moveDir = c.dir;
          a.run = c.dir ? a.run + 1 : 0;
          if (riding) {
            if (c.jump && !a.jumped) {
              dismount(a, true, true);
              sound(275, 0.18, 780);
            }
            a.jumped = c.jump;
            // Snowballs protect against enemies, but floor traps still matter.
            if (
              riders.has(a) &&
              map.hazards.some((v, index) =>
                spikeHit(tick, index, v - riding.b.x, riding.b.y),
              )
            )
              harm(a, i);
            if (riders.has(a) || a.respawning || c.jump) return;
          }
          b.setVelocityX(c.dir * moveSpeed(a.run, activePower(a.buffs, 0)));
          if (c.down && a.ground && y < 420) a.drop = 10;
          if (c.jump && !a.jumped && a.ground) {
            b.setVelocityY(-jumpSpeed);
            sound(275, 0.18, 780);
          }
          a.jumped = c.jump;
          if (c.fire && a.cd <= 0) {
            a.cd = 14;
            sound(510, 0.09, 200);
            const config = snowShotConfig(
              a.dir,
              activePower(a.buffs, 1),
              activePower(a.buffs, 2),
            );
            bolt(x, y - 21, config.vx, config.vy, false, config);
          }
          for (const d of [...drops])
            if (near(a, d.s.x, d.s.y, 31)) {
              if (d.id === -1) {
                h.star = true;
                h.score += 500;
              } else {
                collectPower(a.buffs, d.id);
              }
              burst(x, y - 20, d.id === -1 ? 0xffdd44 : powers[d.id].color);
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
          if (a.respawning) return;
          s.setAlpha(a.inv > 0 && tick % 8 < 4 ? 0.55 : 1);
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
          if (a.partialTicks) {
            Object.assign(a, tickPartialSnow(a.ice, a.partialTicks));
            if (!a.partialTicks) a.b.setAllowGravity(true);
          }
          move(a);
          const { b, s, id } = a,
            { x, y } = b,
            [, speed, max, pattern] = roster[id];
          const target = players.reduce((best, pl, i) =>
            h.hp[i] &&
            !pl.respawning &&
            (!h.hp[players.indexOf(best)] ||
              best.respawning ||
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
          const phase =
            ((a.partialTicks ? a.clock : ++a.clock) - a.windup) % period;
          const flying =
            pattern === "fly" || pattern === "phase" || pattern === "pulse";
          const appearance = skin(id, a.clock);

          a.mark.setVisible(false);
          if (a.damageFlash > 0) a.damageFlash--;
          if (a.boss) {
            s.setTint(a.damageFlash > 0 ? 0xffb3b3 : 0xffffff);
          }
          if ((a.ice > 0 && !a.ttl) || a.boss) {
            effects
              .fillStyle(0x051948)
              .fillRoundedRect(x - 19, y - a.size - 5, 38, 6, 3);
            effects
              .fillStyle(a.boss ? 0xff6262 : 0x6efaff)
              .fillRect(
                x - 17,
                y - a.size - 3,
                (34 * (a.boss ? max - a.damage : a.ice)) / max,
                2,
              );
          }
          if (a.ttl || a.roll) {
            for (const [i, pl] of players.entries()) {
              if (!h.hp[i] || pl.respawning || riders.has(pl)) continue;
              const ballContact = {
                playerX: pl.b.x,
                playerY: pl.b.y,
                playerPrevY: pl.framePrevY,
                playerVy: pl.frameVy,
                playerDir: pl.moveDir,
                ballX: x,
                ballY: y,
                ballPrevY: a.framePrevY,
                ballSize: a.size,
                playerPrevX: pl.framePrevX,
                ballPrevX: a.framePrevX,
              };
              const contact = snowballContact(ballContact);
              if (contact === "stomp") {
                // Both move upward; the player rebounds faster than the ball
                // so the two cannot continuously trigger contact each tick.
                pl.b.position.y = y - a.size;
                pl.prev = pl.b.y;
                pl.frameVy = -stompJumpSpeed;
                pl.ground = false;
                pl.b.setVelocityY(-stompJumpSpeed);
                pl.s.setPosition(pl.b.x, pl.b.y + 2);
                pl.s.play(heroes[pl.id] + "jump", true);
                b.setVelocityY(-snowballJumpSpeed);
                a.ground = false;
                burst(x, y - a.size / 2, 0xd8faff);
                sound(300, 0.16, 750);
                break;
              }
              if (contact === "push" && !a.roll) {
                rollBall(a, pl.moveDir);
                pl.push = 14;
                pl.rideLock = 12;
                sound(185);
                break;
              }
              if (a.roll && !pl.rideLock && rollingBallContact(ballContact))
                mount(pl, a);
            }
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
            b.setVelocityX(a.dir * snowballRollSpeed);
            s.angle += a.dir * 22;
            for (const other of [...enemies])
              if (other !== a && near(other, x, y - 20, 42)) {
                if (other.boss && !other.ttl) {
                  hit(other, 5);
                  kill(a);
                  break;
                }
                kill(other);
              }
            if (a.s.active && impact === "break") kill(a);
            else if (a.s.active)
              for (const [pl, ball] of riders)
                if (ball === a) syncRider(pl, ball);
            continue;
          }
          if (a.ttl) {
            a.ttl = thaw(a.ttl);
            if (!a.ttl) {
              a.ice = 0;
              s.setTexture(appearance.texture, appearance.frame)
                .setOrigin(0.5, 1)
                .setPosition(x, y + 2);
            } else {
              s.setTexture("foes", 13)
                .setOrigin(0.5)
                .setPosition(x, y - a.size / 2)
                .setAngle(0)
                .setAlpha(a.ttl < 70 && tick % 10 < 5 ? 0.6 : 1);
              b.setVelocityX(0);
              a.coat.setVisible(false);
            }
          } else if (a.partialTicks) {
            // Frozen in place, no attacks or animation; flash before thaw.
            b.setVelocity(0, 0);
            b.setAllowGravity(false);
            s.setAlpha(1).setAngle(0);
            a.coat
              .setVisible(true)
              .setPosition(x, y - 21)
              .setAlpha(
                Math.max(0.38, (0.85 * a.ice) / max) *
                  (a.partialTicks < 30 && tick % 10 < 5 ? 0.55 : 1),
              );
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
            const profile = mobility(pattern, a.boss);
            if (a.navCd > 0) a.navCd--;
            if (a.navTicks && (a.ground || --a.navTicks <= 0)) a.navTicks = 0;
            if (profile && a.ground && !a.navTicks && a.navCd <= 0) {
              const plan = chooseTravel(
                map.ledges,
                b,
                target.b,
                profile,
                map.world >= 5 ? 83 : 0,
              );
              a.navCd = plan ? profile.interval : 22;
              if (plan) {
                a.navTicks = plan.ticks + 8;
                a.navVx = plan.vx;
                a.drop = plan.drop;
                a.ground = false;
                b.setVelocityY(plan.vy);
                if (plan.vx) a.dir = Math.sign(plan.vx);
              }
            }
            if (!a.navTicks && ((a.ground && edge()) || x <= 16 || x >= 784))
              a.dir *= -1;
            if (
              (pattern === "jump" || pattern === "hop" || a.boss) &&
              phase === 12 &&
              a.ground &&
              !a.navTicks
            )
              b.setVelocityY(pattern === "hop" ? -320 : -540);

            if (!a.navTicks && pattern === "charge" && phase === 40)
              a.dir = Math.sign(dx) || 1;
            if (
              !a.navTicks &&
              pattern === "vault" &&
              phase === 42 &&
              a.ground
            ) {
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
            if (a.navTicks && a.navVx) a.dir = Math.sign(a.navVx);
            b.setVelocityX(
              a.navTicks
                ? a.navVx
                : (pattern === "sniper" && phase < 52 ? 0 : speed) *
                    a.dir *
                    (dash ? 3 : 1) *
                    Math.min(2, 1 + h.wave * 0.035),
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
                Phaser.Math.Clamp((target.b.y - 36 - y) * 1.5, -85, 85) +
                  Math.sin(tick / (id === 3 ? 15 : 32)) * 28 -
                  gravity / 60,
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
        }
        for (let j = shots.length - 1; j >= 0; j--) {
          const { s, motion, bad, force } = shots[j];
          const expired = advanceShot(motion);
          const { vx, vy } = motion;
          s.setPosition(motion.x, motion.y);
          if (bad && p.fx) {
            const tail = (tick + j) % 5;
            const scale = (26 + tail * 2) / Math.hypot(vx, vy);
            effects
              .fillStyle(tail % 2 ? 0xffb829 : 0xff5221, 0.95)
              .fillRect(s.x - vx * scale - 2, s.y - vy * scale - 2, 4, 4);
          }
          let gone = expired || s.x < 0 || s.x > 800 || s.y < 0 || s.y > 450;
          if (bad)
            players.forEach((a, i) => {
              if (h.hp[i] && !a.respawning && near(a, s.x, s.y, 20)) {
                harm(a, i, true);
                gone = true;
              }
            });
          else
            for (const a of enemies)
              if (!a.roll && near(a, s.x, s.y, a.boss ? 39 : 25)) {
                if (a.ttl) rollBall(a, Math.sign(vx));
                else hit(a, force);
                gone = true;
                break;
              }
          if (gone) {
            pool.killAndHide(s);
            shots.splice(j, 1);
          }
        }
        // Resolve enemy hits after rolling balls and snow impacts; the same tick
        // can freeze an enemy harmless or board a rolling ball before contact.
        for (const a of enemies)
          if (contactDanger(a.boss, a.ice, a.ttl, a.roll))
            players.forEach((pl, i) => {
              if (near(pl, a.b.x, a.b.y - 20, a.boss ? 40 : 31))
                harm(pl, i, true);
            });
        h.left = enemies.length;
        const boss = enemies.find((a) => a.boss);
        h.boss = boss
          ? roster[boss.id][0] + " " + (roster[boss.id][2] - boss.damage)
          : "";
        h.power = players.flatMap((a, player) =>
          ([0, 1, 2] as const)
            .filter((id) => activePower(a.buffs, id))
            .map((id) => ({
              id,
              player,
              remaining: -1,
            })),
        );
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
