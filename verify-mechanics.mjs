import { chromium } from "@playwright/test";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4294 },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 600 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4294");
  await page.evaluate(async () => {
    const { launch, keys } = await import("/src/game.ts");
    const { initial } = await import("/src/save.ts");
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;top:0;left:0;z-index:10000";
    document.body.appendChild(host);
    const game = launch(
      host,
      0,
      false,
      { ...initial, quality: 1, sound: false, fx: false },
      (h) => (window.__hud = h),
      (h, won) => (window.__finished = won),
    );
    window.__game = game;
    window.__keys = keys;
  });
  await page.waitForFunction(() => window.__hud?.left === 3);
  const info = await page.evaluate(async () => {
    const stage = window.__game.scene.getScene("stage");
    const bodies = Array.from(stage.physics.world.bodies);
    const [pl, enemy, enemy2] = bodies;
    const keys = window.__keys;
    const ticks = (n) =>
      new Promise((resolve, reject) => {
        const go = () => {
          if (--n <= 0) {
            clearTimeout(timeout);
            stage.physics.world.off("worldstep", go);
            resolve();
          }
        };
        const timeout = setTimeout(() => {
          stage.physics.world.off("worldstep", go);
          reject(Error("paused worldstep"));
        }, 10000);
        stage.physics.world.on("worldstep", go);
      });
    const check = (v, msg) => {
      if (!v) throw Error(msg);
    };
    const reset = (b, x, y, vy = 0) => {
      b.reset(x, y);
      b.setVelocity(0, vy);
    };
    const shot = () =>
      stage.children.list.find(
        (s) =>
          s.active && s.visible && s.depth === 6 && s.texture?.key === "foes",
      );
    const sprite = () =>
      stage.children.list.find(
        (s) => s.type === "Sprite" && s.texture.key === "Nubo" && s.depth === 4,
      );
    // normal shot trajectory, unobstructed
    reset(pl, 100, 420);
    await ticks(2);
    keys.add("KeyF");
    await ticks(1);
    keys.delete("KeyF");
    const first = shot();
    check(first, "no player projectile");
    const ax = first.x,
      ay = first.y;
    await ticks(7);
    check(first.active && first.y < ay && first.x > ax, "shot did not rise");
    const peak = first.y;
    await ticks(11);
    check(first.active && first.y > peak, "shot did not fall");
    await ticks(5);
    check(!first.active, "short shot not expired");

    // Put actual enemy on the floor, freeze it with two distinct shots.
    reset(pl, 300, 420);
    reset(enemy, 365, 420);
    await ticks(2);
    for (let i = 0; i < 2; i++) {
      reset(pl, 300, 420);
      reset(enemy, 365, 420);
      keys.add("KeyF");
      await ticks(1);
      keys.delete("KeyF");
      await ticks(14);
    }
    const ball = stage.children.list.find(
      (s) =>
        s.type === "Sprite" &&
        s.texture.key === "foes" &&
        Number(s.frame.name) === 13,
    );
    check(ball, "enemy did not become snowball");
    check(Math.abs(enemy.velocity.x) < 1, "frozen ball was not stationary");
    const bx = enemy.x,
      by = enemy.y;
    reset(pl, bx, by - 46 - 20, 200);
    await ticks(2);
    let bounced = false;
    for (let i = 0; i < 12; i++) {
      await ticks(1);
      if (enemy.velocity.y < -200 && pl.velocity.y < -350) {
        bounced = true;
        break;
      }
    }
    check(bounced, "top contact did not bounce both");
    const bounce = {
      ballY: enemy.y,
      ballVy: enemy.velocity.y,
      playerVy: pl.velocity.y,
    };
    window.__testParts = {
      stage,
      pl,
      enemy,
      enemy2,
      keys,
      ticks,
      reset,
      check,
      sprite,
    };
    return {
      normalShot: { firstX: ax, firstY: ay, peak },
      bounce,
      hp: window.__hud.hp,
    };
  });
  console.log("shot and stomp", info);

  const push = await page.evaluate(async () => {
    const { pl, enemy, keys, ticks, reset, check } = window.__testParts;
    await ticks(47);
    reset(pl, enemy.x - 43, 420);
    keys.add("KeyD");
    await ticks(8);
    keys.delete("KeyD");
    check(enemy.velocity.x > 500, "side contact failed to push ball");
    return { vx: enemy.velocity.x, x: enemy.x };
  });
  console.log("push", push);
  const movingBounce = await page.evaluate(async () => {
    const { pl, enemy, ticks, reset, check } = window.__testParts;
    reset(pl, enemy.x + (enemy.velocity.x * 6) / 60, enemy.y - 46 - 20, 200);
    for (let i = 0; i < 12; i++) {
      await ticks(1);
      if (enemy.velocity.y < -200 && pl.velocity.y < -350)
        return { vx: enemy.velocity.x, vy: enemy.velocity.y };
    }
    check(false, "rolling snowball did not bounce on landing");
  });
  console.log("moving ball stomp", movingBounce);

  const death = await page.evaluate(async () => {
    const { stage, pl, enemy2, ticks, reset, check, sprite } =
      window.__testParts;
    await ticks(110);
    if (!Array.from(stage.physics.world.bodies).includes(enemy2))
      throw Error("second enemy removed");
    reset(pl, 400, 420);
    reset(enemy2, 400, 420);
    await ticks(5);
    check(window.__hud.hp[0] === 2, "life not lost");
    check(!sprite().visible, "dead player still visible");
    const ghost = stage.children.list.find(
      (s) => s.type === "Sprite" && s.texture.key === "Nubo" && s.depth === 9,
    );
    check(ghost && ghost.alpha > 0, "spirit not displayed");
    const y = ghost.y;
    await ticks(10);
    check(ghost.y < y && ghost.alpha < 1, "spirit not rising/fading");
    return { hp: window.__hud.hp, ghostY: ghost.y, alpha: ghost.alpha };
  });
  console.log("death", death);

  await page.evaluate(async () => {
    const { ticks, check, sprite, pl } = window.__testParts;
    await ticks(48);
    check(sprite().visible && Math.abs(pl.x - 55) < 1, "respawn failed");
    check(window.__hud.hp[0] === 2, "unexpected second damage");
  });
  console.log("respawn OK");

  // Test actual drops and acquisition for each potion in a fresh scene.
  for (const id of [0, 1, 2]) {
    await page.evaluate(async () => {
      window.__game.destroy(true);
      window.__keys.clear();
      const { launch, keys } = await import("/src/game.ts");
      const { initial } = await import("/src/save.ts");
      const host = document.createElement("div");
      document.body.appendChild(host);
      window.__hud = null;
      window.__game = launch(
        host,
        0,
        false,
        { ...initial, quality: 1, sound: false, fx: false },
        (h) => (window.__hud = h),
        () => {},
      );
      window.__keys = keys;
    });
    await page.waitForFunction(() => window.__hud?.left === 3);
    const potion = await page.evaluate(async (id) => {
      const stage = window.__game.scene.getScene("stage");
      const [pl, enemy, enemy2, enemy3] = Array.from(
        stage.physics.world.bodies,
      );
      const keys = window.__keys;
      const ticks = (n) =>
        new Promise((resolve, reject) => {
          const go = () => {
            if (--n <= 0) {
              clearTimeout(timeout);
              stage.physics.world.off("worldstep", go);
              resolve();
            }
          };
          const timeout = setTimeout(() => {
            stage.physics.world.off("worldstep", go);
            reject(Error("paused worldstep"));
          }, 10000);
          stage.physics.world.on("worldstep", go);
        });
      const check = (v, msg) => {
        if (!v) throw Error(msg);
      };
      const reset = (b, x, y, vy = 0) => {
        b.reset(x, y);
        b.setVelocity(0, vy);
      };
      for (let i = 0; i < 3; i++) {
        reset(pl, 300, 420);
        reset(enemy, 365, 420);
        keys.add("KeyF");
        await ticks(1);
        keys.delete("KeyF");
        await ticks(14);
      }
      check(Math.abs(enemy.velocity.x) > 500, "ball did not roll");
      const oldRandom = Math.random;
      try {
        Math.random = () => ((id + 0.5) * 0.08) / 3;
        for (let i = 0; i < 4; i++) {
          // Exercise the real wall collision and removal logic on both sides.
          const vx = enemy.velocity.x;
          reset(enemy, vx > 0 ? 777 : 23, 420);
          enemy.setVelocityX(vx);
          await ticks(1);
        }
      } finally {
        Math.random = oldRandom;
      }
      const drop = stage.children.list.find(
        (s) => s.texture?.key === "potion" + id,
      );
      check(drop, "missing potion " + id);
      reset(pl, drop.x, 420);
      await ticks(7);
      check(
        window.__hud.power.some((p) => p.id === id),
        "potion not active " + id,
      );
      if (id === 0) {
        keys.add("KeyD");
        await ticks(2);
        keys.delete("KeyD");
        check(pl.velocity.x === 335, "boosted speed incorrect");
      }
      if (id === 1) {
        // Third enemy is a two-hit penguin; one boosted shot must freeze it.
        reset(pl, 340, 232);
        reset(enemy3, 400, 232);
        await ticks(2);
        keys.add("KeyF");
        await ticks(1);
        keys.delete("KeyF");
        await ticks(14);
        const frozen = stage.children.list.some(
          (s) =>
            s.type === "Sprite" &&
            s.texture.key === "foes" &&
            Number(s.frame.name) === 13,
        );
        check(
          frozen && Math.abs(enemy3.velocity.x) < 1,
          "blue shot did not freeze with double strength " +
            JSON.stringify({
              enemy3: { x: enemy3.x, y: enemy3.y, vx: enemy3.velocity.x },
              pl: { x: pl.x, y: pl.y },
              sprites: stage.children.list
                .filter((s) => s.type === "Sprite")
                .map((s) => ({
                  tex: s.texture.key,
                  f: s.frame.name,
                  x: s.x,
                  y: s.y,
                })),
              hud: window.__hud,
            }),
        );
      }
      if (id === 2) {
        reset(pl, 100, 420);
        reset(enemy2, 640, 326);
        reset(enemy3, 400, 232);
        keys.add("KeyF");
        await ticks(1);
        keys.delete("KeyF");
        const projectile = stage.children.list.find(
          (s) =>
            s.active && s.visible && s.depth === 6 && s.texture?.key === "foes",
        );
        check(projectile, "missing yellow shot");
        const startX = projectile.x;
        await ticks(30);
        check(
          projectile.active && projectile.x - startX > 200,
          "yellow shot did not extend range",
        );
      }
      return window.__hud.power;
    }, id);
    console.log("potion", id, potion);
  }
  if (errors.length) throw Error(errors.join("\n"));
  console.log("New mechanics OK");
} finally {
  await browser.close();
  await server.close();
}
