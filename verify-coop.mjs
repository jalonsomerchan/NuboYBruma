import { chromium } from "@playwright/test";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4296 },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 600 },
  });
  await page.goto("http://127.0.0.1:4296");
  await page.evaluate(async () => {
    const { launch, keys } = await import("/src/game.ts");
    const { initial } = await import("/src/save.ts");
    const host = document.createElement("div");
    document.body.appendChild(host);
    window.g = launch(
      host,
      0,
      true,
      { ...initial, quality: 1, fx: false, sound: false },
      (h) => (window.hud = h),
      () => {},
    );
    window.keys = keys;
  });
  await page.waitForFunction(() => window.hud?.left === 3);
  const info = await page.evaluate(async () => {
    const stage = window.g.scene.getScene("stage");
    const [p1, p2, ball, e2, e3] = Array.from(stage.physics.world.bodies);
    const keys = window.keys;
    function ticks(n) {
      return new Promise((resolve, reject) => {
        const step = () => {
          if (!--n) {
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
    }
    const check = (v, msg) => {
      if (!v) throw Error(msg);
    };
    e2.setAllowGravity(false);
    e3.setAllowGravity(false);
    function isolate() {
      e2.reset(45, 138);
      e3.reset(755, 138);
    }
    isolate();
    p2.reset(100, 420);
    for (let i = 0; i < 3; i++) {
      p1.reset(300, 420);
      ball.reset(365, 420);
      keys.add("KeyF");
      await ticks(1);
      keys.delete("KeyF");
      await ticks(14);
    }
    check(Math.abs(ball.velocity.x) > 500, "ball not rolling");
    const vx = ball.velocity.x;
    ball.reset(400, 420);
    ball.setVelocityX(vx);
    p1.reset(400 + Math.sign(vx) * 52, 420);
    p2.reset(400 + Math.sign(vx) * 65, 420);
    await ticks(12);
    check(!p1.allowGravity && !p2.allowGravity, "both players not riding");
    check(
      Math.abs(p1.x - ball.x) < 14 && Math.abs(p2.x - ball.x) < 14,
      "not following",
    );
    keys.add("Space");
    await ticks(2);
    keys.delete("Space");
    check(
      p1.allowGravity && p1.velocity.y < -300,
      "first player did not jump off",
    );
    check(!p2.allowGravity, "first player dismounted both");
    for (let i = 0; i < 4 && ball.enable; i++) {
      const dir = Math.sign(ball.velocity.x);
      ball.reset(dir > 0 ? 777 : 23, 420);
      ball.setVelocityX(dir * 620);
      await ticks(1);
    }
    check(p2.allowGravity, "second player remained attached to destroyed ball");
    return {
      hp: window.hud.hp,
      firstJump: true,
      bothMounted: true,
      secondReleased: true,
    };
  });
  console.log("co-op", info);
} finally {
  await browser.close();
  await server.close();
}
