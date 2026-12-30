import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4291 } });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  for (const hasTouch of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: 844, height: 390 },
      hasTouch,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.goto(server.resolvedUrls.local[0]);
    await page.evaluate(async () => {
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) =>
          setTimeout(() => reject(Error("Service worker not ready")), 15000),
        ),
      ]);
    });
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    async function clearFirstStage(next) {
      // The unboosted parabola has limited range: climb to the middle
      // terrace and sweep right instead of sniping from the starting edge.
      const target = page.getByText(next);
      await page.keyboard.down("Space");
      await page.keyboard.down("KeyF");
      await page.waitForTimeout(800);
      assert.equal(await page.locator(".power-hud").count(), 0);
      await page.keyboard.up("Space");
      await page.waitForTimeout(4500);
      await page.keyboard.down("ArrowRight");
      await page.keyboard.down("Space");
      await page.waitForTimeout(750);
      await page.keyboard.up("ArrowRight");
      await page.keyboard.up("Space");
      await page.waitForTimeout(4500);
      if (!(await target.isVisible())) {
        await page.keyboard.down("ArrowRight");
        await page.waitForTimeout(1900);
        await page.keyboard.up("ArrowRight");
      }
      await target.waitFor({ timeout: 10000 });
      await page.keyboard.up("KeyF");
    }
    await click("Ajustes");
    await click("Resolución · 800 × 450");
    await click("Cerrar");
    await page.reload();
    await click("Ajustes");
    await page.getByText("Resolución · 1200 × 675").waitFor();
    await click("Cerrar");
    await click(hasTouch ? "Cooperativo" : "Jugar");
    await click("Bruma");
    await click("Nivel 1");
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.locator("canvas").getAttribute("width"), "1200");
    if (hasTouch) {
      const r = await page.locator(".touch button").nth(3).boundingBox();
      await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    } else {
      await clearFirstStage(/Nivel 2/);
      await page.locator("canvas").waitFor();
    }
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/test-" + hasTouch + ".png" });
    await click("Pausa");
    await click("Continuar");
    await page.keyboard.press("Escape");
    await click("Menú principal");
    await click("Supervivencia");
    await click("Empezar · Pantalla 1");
    await page.getByText(/Oleada 1/).waitFor();
    await page.waitForTimeout(500);
    if (!hasTouch) {
      await clearFirstStage(/Oleada 2/);
      const lives = page.locator(".hud span").first();
      const before = await lives.innerText();
      await page.waitForTimeout(1000);
      assert.equal(await lives.innerText(), before);
      // Unlock only inside this isolated browser profile.
      const unlock = async (open) =>
        page.evaluate(
          async (open) =>
            new Promise((resolve, reject) => {
              const req = indexedDB.open("nuboybruma");
              req.onsuccess = () => {
                const tx = req.result.transaction("profile", "readwrite");
                const store = tx.objectStore("profile"),
                  profile = store.get(1);
                profile.onsuccess = () => {
                  if (open === 50 && profile.result.open !== 2)
                    reject(new Error("unlock"));
                  store.put({ ...profile.result, open });
                };
                tx.oncomplete = () => {
                  req.result.close();
                  resolve(true);
                };
              };
            }),
          open,
        );
      await unlock(50);
      // Cross the same ground hazard again while protected after respawning.
      await page.reload();
      await click("Jugar");
      await page.getByText("5. Montaña de las tormentas").waitFor();
      for (let i = 0; i < 4; i++)
        await page.locator(".row button").first().click();
      await click("Seleccionar nivel 3");
      await click("Nivel 3");
      const health = page.locator(".hud span").first();
      // A crossing can now be harmless. Turn around and try again after the trap cycles.
      async function crossUntil(target, firstDirection) {
        let direction = firstDirection;
        for (let attempt = 0; attempt < 5; attempt++) {
          await page.keyboard.down(direction);
          const reached = await target
            .waitFor({ timeout: attempt === 0 ? 3650 : 4600 })
            .then(
              () => true,
              (e) => {
                if (e.name !== "TimeoutError") throw e;
                return false;
              },
            );
          await page.keyboard.up(direction);
          if (reached) return;
          direction = direction === "ArrowRight" ? "ArrowLeft" : "ArrowRight";
        }
        throw new Error("No contact with extended spikes");
      }
      await page.waitForTimeout(1000);
      await crossUntil(health.filter({ hasText: /^\s*2\s*$/ }), "ArrowRight");
      await page.screenshot({ path: "/tmp/respawn.png" });
      await page.keyboard.down("ArrowRight");
      await page.waitForTimeout(1800);
      await page.keyboard.up("ArrowRight");
      assert.equal((await health.innerText()).trim(), "2");
      await page.waitForTimeout(1360);
      await crossUntil(health.filter({ hasText: /^\s*1\s*$/ }), "ArrowLeft");
      await page.waitForTimeout(2100);
      await crossUntil(
        page.getByRole("heading", { name: "Derrota" }),
        "ArrowRight",
      );
      assert.equal(
        await page.locator("button:focus").innerText(),
        "Volver a jugar",
      );
      await page.keyboard.press("Enter");
      await page.getByText(/Nivel 3/).waitFor();
      await unlock(100);
      for (const [world, name] of [
        "Asta Real",
        "Don Canela",
        "Geoda",
        "Conde Umbral",
        "Tempestad",
        "Almirante Colmillo",
        "Rey Péndulo",
        "Sierpe de jade",
        "Basalto",
        "Reina Nácar",
        "Helión",
        "Doctor Corvo",
        "Micelio",
        "Mantarraya astral",
        "Fénix boreal",
      ].entries()) {
        await page.reload();
        await click("Jugar");
        await page.getByText("15. Trono de la aurora").waitFor();
        for (let i = world; i < 14; i++)
          await page.locator(".row button").first().click();
        const n = world < 5 ? (world + 1) * 10 : 50 + (world - 4) * 5;
        assert.equal(
          await page.locator(".levels button").count(),
          world < 5 ? 10 : 5,
        );
        await click("Seleccionar nivel " + n);
        await click("Nivel " + n);
        await page.getByText(new RegExp(name)).waitFor();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: "/tmp/boss" + world + ".png" });
      }
    }
    assert.deepEqual(errors, []);
    console.log("Offline OK", hasTouch ? "touch" : "keyboard");
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
