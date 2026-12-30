import { chromium } from "@playwright/test";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4292 } });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  for (const pad of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 960, height: 540 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(4000);
    if (pad)
      await page.addInitScript(() => {
        const make = (index) => ({
          index,
          buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
          axes: [0, 0, 0, 0],
        });
        window.pads = [make(0), make(1)];
        Object.defineProperty(navigator, "getGamepads", {
          value: () => window.pads,
        });
      });
    await page.goto(server.resolvedUrls.local[0]);
    const act = async (...commands) => {
      for (const command of commands) {
        if (!pad) await page.keyboard.press(command);
        else
          await page.evaluate(async (command) => {
            const id = {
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
            const p = window.pads[1];
            const tick = () =>
              new Promise((r) =>
                requestAnimationFrame(() => requestAnimationFrame(r)),
              );
            if (id != null) p.buttons[id].pressed = true;
            else if (command === "s") p.axes[1] = 0.9;
            else throw Error(command);
            await tick();
            if (id != null) p.buttons[id].pressed = false;
            p.axes[1] = 0;
            await tick();
          }, command);
      }
    };
    const focused = async (label) => {
      const result = await page.evaluate(
        () => document.activeElement.title || document.activeElement.innerText,
      );
      assert.equal(result.trim(), label);
    };
    const title = async (label) =>
      page.getByRole("heading", { name: label, exact: true }).waitFor();
    const pause = pad ? "Start" : "Escape";
    await page.locator("nav").waitFor();
    await focused("Jugar");
    await act("ArrowUp", "ArrowRight");
    await focused("Ajustes");
    await act("Enter");
    await title("Ajustes");
    await focused("Sonido · Sí");
    await act("s", "Enter");
    await focused("Efectos · No");
    await act("Escape");
    await focused("Ajustes");
    await act("ArrowDown", "ArrowUp", "ArrowUp");
    await focused("Controles");
    await act("Enter");
    await title("Controles");
    await page.screenshot({ path: "/tmp/menu-controls.png" });
    await act("Escape", "ArrowLeft", "Enter");
    await title("Récords");
    await focused("1");
    await act("ArrowRight", "ArrowDown");
    await focused("7");
    await act("e");
    await page.waitForTimeout(100);
    await focused("11");
    await act("q", "Escape", "ArrowUp");
    await focused("Infinito");
    await act("Enter");
    await title("Infinito");
    await act("Escape", "ArrowUp", "Enter");
    await title("Cooperativo");
    await act("Escape", "ArrowUp", "Enter");
    await title("Campaña");
    await focused("Nivel 1");
    await act("ArrowUp", "ArrowRight");
    await focused("Bruma");
    await act("Enter", "ArrowDown", "Enter");
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(500);
    await act(pause);
    await title("Pausa");
    await focused("Continuar");
    await act(pause);
    await page.locator(".hud").waitFor();
    await act(pause, "ArrowDown", "Enter");
    await page.locator("nav").waitFor();
    await focused("Jugar");
    assert.deepEqual(errors, []);
    console.log(pad ? "Gamepad OK" : "Keyboard OK");
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
