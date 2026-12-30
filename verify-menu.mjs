import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4292 } });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: ["--no-sandbox"],
});
try {
  for (const mode of process.env.TEST_KIND
    ? [process.env.TEST_KIND]
    : ["keyboard", "gamepad", "touch"]) {
    const context = await browser.newContext({
      viewport: {
        width: mode === "touch" ? 844 : 1280,
        height: mode === "touch" ? 390 : 800,
      },
      hasTouch: mode === "touch",
    });
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(7000);
    if (mode === "gamepad")
      await page.addInitScript(() => {
        const make = (index) => ({
          connected: true,
          index,
          mapping: "standard",
          buttons: Array.from({ length: 17 }, () => ({
            pressed: false,
            value: 0,
          })),
          axes: [0, 0, 0, 0],
        });
        window.pads = [null, make(1), make(2)];
        Object.defineProperty(navigator, "getGamepads", {
          value: () => window.pads,
        });
      });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const heading = (name) =>
      page.getByRole("heading", { name, exact: true }).waitFor();
    const focus = (loc) => loc.evaluate((el) => document.activeElement === el);
    async function act(command, hold = 0) {
      if (mode !== "gamepad") {
        await page.keyboard.press(command);
        return;
      }
      const code = {
        ArrowLeft: 14,
        ArrowRight: 15,
        ArrowUp: 12,
        ArrowDown: 13,
        Enter: 0,
        Escape: 1,
        Start: 9,
        q: 4,
        e: 5,
      }[command];
      await page.evaluate(
        async ({ code, hold }) => {
          const frames = () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            );
          window.pads[1].buttons[code] = { pressed: true, value: 1 };
          await frames();
          if (hold) await new Promise((r) => setTimeout(r, hold));
          window.pads[1].buttons[code] = { pressed: false, value: 0 };
          await frames();
        },
        { code, hold },
      );
    }
    async function choose(loc, hold = 0) {
      await loc.waitFor();
      if (mode === "touch") {
        await loc.tap();
        return;
      }
      for (let n = 0; n < 60; n++) {
        if (await focus(loc)) {
          await act("Enter", hold);
          return;
        }
        if (mode === "keyboard") {
          await act("Tab");
          continue;
        }
        const path = await loc.evaluate((target) => {
          const items = [...document.querySelectorAll("main button:enabled")]
            .filter(
              (b) =>
                b.tabIndex >= 0 &&
                b.getClientRects().length &&
                !b.closest("[hidden],[inert]"),
            )
            .map((b) => {
              const r = b.getBoundingClientRect();
              return {
                b,
                x: r.left + r.width / 2,
                y: r.top + r.height / 2,
                h: r.height,
              };
            })
            .sort((a, b) => a.y - b.y);
          const rows = [];
          for (const item of items) {
            const row = rows.at(-1);
            if (row && item.y - row[0].y < item.h / 2) row.push(item);
            else rows.push([item]);
          }
          for (const row of rows) row.sort((a, b) => a.x - b.x);
          const next = (b, d) => {
            const i = rows.findIndex((row) => row.some((el) => el.b === b));
            if (i < 0) return items[0]?.b;
            const row = rows[i],
              j = row.findIndex((el) => el.b === b),
              sign = d === "ArrowRight" || d === "ArrowDown" ? 1 : -1;
            if ((d === "ArrowLeft" || d === "ArrowRight") && row.length > 1)
              return row[(j + sign + row.length) % row.length].b;
            const r = rows[(i + sign + rows.length) % rows.length],
              x = row[j].x;
            return r.reduce((best, item) =>
              Math.abs(item.x - x) < Math.abs(best.x - x) - 1 ? item : best,
            ).b;
          };
          const queue = [[document.activeElement, []]],
            seen = new Set([document.activeElement]);
          for (const [b, path] of queue) {
            if (b === target) return path;
            for (const d of [
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
            ]) {
              const v = next(b, d);
              if (v && !seen.has(v)) {
                seen.add(v);
                queue.push([v, [...path, d]]);
              }
            }
          }
          return null;
        });
        assert(path?.length, "control unreachable");
        await act(path[0]);
      }
      throw Error("No focused option " + (await loc.innerText()));
    }
    const back = async () =>
      mode === "touch" ? button("Cerrar").tap() : act("Escape");
    async function pause() {
      if (mode === "touch") await button("Pausa").tap();
      else await act(mode === "gamepad" ? "Start" : "Escape");
      await heading("Pausa");
    }
    await page.goto(server.resolvedUrls.local[0]);
    await page.bringToFront();
    await button("Jugar").waitFor();
    if (mode !== "touch") assert.ok(await focus(button("Jugar")));
    await choose(button("Ajustes"));
    await heading("Ajustes");
    await choose(button("Efectos · Sí"));
    await button("Efectos · No").waitFor();
    await choose(button("Resolución · 800 × 450"));
    await button("Resolución · 1200 × 675").waitFor();
    await back();
    if (mode !== "touch") assert.ok(await focus(button("Ajustes")));
    await choose(button("Controles"));
    await heading("Controles");
    await back();
    await choose(button("Récords"));
    await heading("Récords");
    await choose(button("Supervivencia"));
    await button("Pantalla 1").waitFor();
    await choose(button("Pantalla 2"));
    await page
      .getByText("Pantalla 2 · Sin partidas", { exact: true })
      .waitFor();
    await back();
    await choose(button("Supervivencia"), 350);
    await heading("Supervivencia");
    let count = 0;
    for (let w = 0; w < 15; w++) {
      const expected = w < 5 ? 10 : 5;
      await page.waitForFunction(
        (n) => document.querySelectorAll(".arena-card").length === n,
        expected,
      );
      count += await page.locator(".arena-card").count();
      assert.equal(await page.locator(".arena-card:disabled").count(), 0);
      if (w < 14) {
        if (mode === "touch") await button("Mundo siguiente").tap();
        else await act("e");
        await page.waitForFunction(
          (n) =>
            document.querySelector(".arena-card.chosen")?.dataset.arena ===
            String(n),
          w < 4 ? (w + 1) * 10 : 50 + (w - 4) * 5,
        );
      }
    }
    assert.equal(count, 100);
    await choose(button("Pantalla 98"));
    await choose(button("Bruma"));
    assert.equal(await button("Bruma").getAttribute("aria-pressed"), "true");
    await choose(button("Empezar · Pantalla 98"), 350);
    await page.getByText(/Oleada 1 · P98/).waitFor();
    await page.locator("canvas").first().waitFor();
    await pause();
    await choose(button("Continuar"), 350);
    await page.locator(".hud").waitFor();
    await pause();
    await choose(button("Menú principal"));
    await button("Jugar").waitFor();
    await choose(button("Supervivencia"));
    await heading("Supervivencia");
    assert.equal(
      await button("Pantalla 98").getAttribute("aria-pressed"),
      "true",
    );
    await back();
    for (const name of ["Jugar", "Cooperativo"]) {
      await choose(button(name));
      await heading(name === "Jugar" ? "Campaña" : "Cooperativo");
      await choose(button("Nivel 1"));
      await page.locator("canvas").first().waitFor();
      await pause();
      await choose(button("Menú principal"));
      await button("Jugar").waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      mode +
        " OK, 100 pantallas, ajustes, ayuda, récords, héroe, pausa, campaña, cooperativo",
    );
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
