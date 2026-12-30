import { chromium } from "@playwright/test";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4297 },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  const page = await browser.newPage({
      viewport: { width: 1000, height: 600 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4297");
  async function launch(level) {
    await page.evaluate(async (level) => {
      window.g?.destroy(true);
      const { launch, keys } = await import("/src/game.ts");
      const { initial } = await import("/src/save.ts");
      keys.clear();
      const host = document.createElement("div");
      document.body.appendChild(host);
      window.hud = null;
      window.g = launch(
        host,
        level,
        false,
        { ...initial, quality: 1, fx: false, sound: false },
        (h) => (window.hud = h),
        () => {},
      );
      window.keys = keys;
    }, level);
    await page.waitForFunction(() => window.hud?.left > 0);
  }
  await page.evaluate(() => {
    window.fixture = () => {
      const stage = window.g.scene.getScene("stage");
      const bodies = [...stage.physics.world.bodies],
        [pl, ...enemies] = bodies,
        keys = window.keys;
      const ticks = (n) =>
        new Promise((resolve, reject) => {
          const step = () => {
            if (--n <= 0) {
              clearTimeout(timer);
              stage.physics.world.off("worldstep", step);
              resolve();
            }
          };
          const timer = setTimeout(() => {
            stage.physics.world.off("worldstep", step);
            reject(Error("worldstep timeout"));
          }, 10000);
          stage.physics.world.on("worldstep", step);
        });
      const check = (v, msg) => {
        if (!v) throw Error(msg);
      };
      const reset = (b, x, y) => {
        b.reset(x, y);
        b.setVelocity(0, 0);
      };
      const isolate = (except) => {
        const others = enemies.filter((e) => e !== except);
        for (const [i, e] of others.entries()) {
          e.setAllowGravity(false);
          reset(e, i % 2 ? 755 : 45, 138);
        }
      };
      const fire = async (enemy) => {
        reset(pl, 300, 420);
        reset(enemy, 365, 420);
        enemy.setVelocityY(-125);
        await ticks(1);
        reset(enemy, 365, 420);
        keys.add("KeyD");
        await ticks(1);
        keys.delete("KeyD");
        keys.add("KeyF");
        await ticks(1);
        keys.delete("KeyF");
        for (let i = 0; i < 15; i++) {
          if (enemy.allowGravity) reset(enemy, 365, 420);
          await ticks(1);
        }
      };
      const coatVisible = (body) =>
        stage.children.list.some(
          (s) =>
            s.visible &&
            s.depth === 3 &&
            s.texture?.key === "foes" &&
            Number(s.frame?.name) === 13 &&
            Math.abs(s.x - body.x) < 3,
        );
      return {
        stage,
        pl,
        enemies,
        keys,
        ticks,
        check,
        reset,
        isolate,
        fire,
        coatVisible,
      };
    };
  });
  await launch(0);
  const partial = await page.evaluate(async () => {
    const { pl, enemies, ticks, check, reset, isolate, fire, coatVisible } =
        window.fixture(),
      enemy = enemies[1];
    // Let spawn immunity expire, with the hero far from all hostile actors.
    enemy.setAllowGravity(false);
    reset(enemy, 700, 138);
    reset(pl, 400, 420);
    for (let i = 0; i < 4; i++) {
      isolate(enemy);
      reset(enemy, 700, 138);
      await ticks(30);
    }
    enemy.setAllowGravity(true);
    isolate(enemy);
    await fire(enemy);
    check(
      !enemy.allowGravity &&
        Math.abs(enemy.velocity.x) < 1 &&
        coatVisible(enemy),
      "first hit not visibly partial " +
        JSON.stringify({
          hp: window.hud.hp,
          pl: { x: pl.x, y: pl.y },
          enemy: {
            x: enemy.x,
            y: enemy.y,
            vx: enemy.velocity.x,
            g: enemy.allowGravity,
          },
          coat: coatVisible(enemy),
        }),
    );
    const x = enemy.x,
      y = enemy.y,
      hp = window.hud.hp[0];
    reset(pl, x, y);
    await ticks(10);
    check(
      window.hud.hp[0] === hp &&
        Math.abs(enemy.x - x) < 1 &&
        Math.abs(enemy.y - y) < 1,
      "partly frozen contact or motion",
    );
    reset(pl, 100, 420);
    isolate(enemy);
    await ticks(65);
    // A second impact refreshes the 120-tick timer.
    await fire(enemy);
    reset(pl, 100, 420);
    isolate(enemy);
    await ticks(80);
    check(
      !enemy.allowGravity && coatVisible(enemy),
      "second shot failed to refresh",
    );
    await ticks(46);
    check(
      enemy.allowGravity &&
        !coatVisible(enemy) &&
        Math.abs(enemy.velocity.x) > 1,
      "enemy did not thaw and move again",
    );
    reset(pl, enemy.x, enemy.y);
    await ticks(6);
    check(window.hud.hp[0] === hp - 1, "thawed enemy not dangerous");
    return { partial: true, refreshed: true, thawed: true, hp: window.hud.hp };
  });
  console.log("partial snow", partial);
  await launch(2);
  const spikes = await page.evaluate(async () => {
    const { pl, enemies, keys, ticks, check, reset, isolate, fire } =
      window.fixture();
    const { maps } = await import("/src/maps.ts");
    const hazard = maps[2].hazards[0], ball = enemies[0];
    // Exhaust spawn immunity before creating a rolling snowball.
    for (let i = 0; i < 5; i++) {
      isolate(ball);
      reset(ball, 700, 138);
      reset(pl, 100, 420);
      await ticks(30);
    }
    for (let i = 0; i < 3; i++) {
      isolate(ball);
      await fire(ball);
    }
    check(Math.abs(ball.velocity.x) > 500, "snowball did not roll");
    let vx = ball.velocity.x;
    reset(ball, hazard - Math.sign(vx) * 90, 420);
    ball.setVelocityX(vx);
    reset(pl, hazard - Math.sign(vx) * 35, 420);
    await ticks(9);
    check(!pl.allowGravity && Math.abs(pl.x - ball.x) < 3, "not riding");
    const hp = window.hud.hp[0];
    // Remain in the trap's hitbox for a complete spike cycle. This forces
    // contact during the dangerous phase regardless of the initial clock.
    for (let i = 0; i < 211; i++) {
      isolate(ball);
      vx = ball.velocity.x;
      reset(ball, hazard, 420);
      ball.setVelocityX(vx);
      await ticks(1);
      check(!pl.allowGravity && Math.abs(pl.x - ball.x) < 3, "spikes dismounted rider");
      check(window.hud.hp[0] === hp, "spikes hurt rider");
    }
    keys.add("Space");
    await ticks(2);
    keys.delete("Space");
    check(pl.allowGravity, "rider could not jump off");
    // Prevent remounting and verify that walking over the same spikes
    // after exit immunity expires still costs a heart.
    for (let i = 0; i < 250 && window.hud.hp[0] === hp; i++) {
      isolate(ball);
      vx = ball.velocity.x;
      reset(ball, 700, 138);
      ball.setVelocityX(vx);
      reset(pl, hazard, 420);
      await ticks(1);
    }
    check(window.hud.hp[0] === hp - 1, "spikes harmless after dismount");
    return { ridingHp: hp, walkingHp: window.hud.hp[0] };
  });
  console.log("snowball spike protection", spikes);
  await launch(9);
  const boss = await page.evaluate(async () => {
    const {
        stage,
        pl,
        enemies,
        keys,
        ticks,
        check,
        reset,
        isolate,
        coatVisible,
      } = window.fixture(),
      boss = enemies.at(-1);
    check(window.hud.boss === "Asta Real 14", "unexpected boss health");
    const hit = async () => {
      isolate(boss);
      reset(pl, 300, 420);
      reset(boss, 368, 420);
      boss.setVelocityY(-125);
      await ticks(1);
      reset(boss, 368, 420);
      keys.add("KeyD");
      await ticks(1);
      keys.delete("KeyD");
      keys.add("KeyF");
      await ticks(1);
      keys.delete("KeyF");
      reset(pl, 100, 420);
      // Keep the boss on the target spot while a real projectile crosses.
      for (let i = 0; i < 14 && boss.enable; i++) {
        reset(boss, 368, 420);
        await ticks(1);
      }
      await ticks(6);
    };
    await hit();
    check(
      window.hud.boss === "Asta Real 13",
      "boss did not lose HP " + window.hud.boss,
    );
    check(
      boss.allowGravity && !coatVisible(boss) && Math.abs(boss.velocity.x) > 1,
      "boss was frozen/slowed",
    );
    reset(pl, 100, 420);
    for (let i = 0; i < 5; i++) {
      isolate(boss);
      reset(boss, 660, 420);
      await ticks(30);
    }
    check(window.hud.boss === "Asta Real 13", "boss recovered HP");
    for (let i = 0; i < 20 && boss.enable; i++) {
      await hit();
    }
    check(
      !boss.enable || !stage.physics.world.bodies.contains(boss),
      "boss did not die on final hit",
    );
    check(!window.hud.boss, "boss HUD not cleared");
    return {
      hitDamage: true,
      notFrozen: true,
      permanentDamage: true,
      defeated: true,
    };
  });
  console.log("boss", boss);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
