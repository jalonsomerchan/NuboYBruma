import { useLayoutEffect, useRef } from "react";
import { keys } from "./game";
import { connectedPads } from "./controller";

const directions = ["up", "down", "left", "right"] as const;
type Direction = (typeof directions)[number];
type Command = Direction | "confirm" | "back" | "start" | "previous" | "next";
const bindings: Record<string, Command> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "confirm",
  Enter: "confirm",
  NumpadEnter: "confirm",
  Backspace: "back",
  Escape: "back",
  KeyQ: "previous",
  KeyE: "next",
};
export function readPad(pad: Gamepad): Command | undefined {
  const pressed = (i: number) =>
    pad.buttons[i]?.pressed || (pad.buttons[i]?.value || 0) > 0.5;
  if (pressed(9)) return "start";
  if (pressed(1)) return "back";
  if (pressed(0)) return "confirm";
  if (pressed(4)) return "previous";
  if (pressed(5)) return "next";
  const d = directions.find((_, i) => pressed(12 + i));
  if (d) return d;
  const [x = 0, y = 0] = pad.axes;
  if (Math.max(Math.abs(x), Math.abs(y)) < 0.55) return;
  return Math.abs(x) > Math.abs(y)
    ? x < 0
      ? "left"
      : "right"
    : y < 0
      ? "up"
      : "down";
}
const buttons = () =>
  Array.from(
    document.querySelectorAll<HTMLButtonElement>("main button:enabled"),
  ).filter(
    (b) =>
      b.tabIndex >= 0 &&
      b.getClientRects().length > 0 &&
      !b.closest("[hidden],[inert]") &&
      getComputedStyle(b).visibility !== "hidden",
  );
const focus = (b?: HTMLButtonElement) => {
  b?.focus({ preventScroll: true });
  b?.scrollIntoView({ block: "nearest", inline: "nearest" });
};
const driving = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyF",
  "KeyZ",
  "KeyX",
  "Space",
  "Enter",
  "NumpadEnter",
]);
function move(
  list: HTMLButtonElement[],
  active: HTMLButtonElement,
  d: Direction,
) {
  // Group by rendered row so the level grid, footer and toolbar follow their visual layout.
  const items = list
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
  const rows: (typeof items)[] = [];
  for (const item of items) {
    const row = rows.at(-1);
    if (row && item.y - row[0].y < item.h / 2) row.push(item);
    else rows.push([item]);
  }
  const i = rows.findIndex((row) => row.some((item) => item.b === active));
  if (i < 0) return;
  const row = rows[i].sort((a, b) => a.x - b.x);
  const j = row.findIndex((item) => item.b === active);
  const step = d === "down" || d === "right" ? 1 : -1;
  if ((d === "left" || d === "right") && row.length > 1) {
    focus(row[(j + step + row.length) % row.length].b);
    return;
  }
  const next = rows[(i + step + rows.length) % rows.length];
  const x = row[j].x;
  focus(
    next.reduce((best, item) =>
      Math.abs(item.x - x) < Math.abs(best.x - x) - 1 ? item : best,
    ).b,
  );
}
export function useMenu(
  page: string,
  pause: () => void,
  resume: () => void,
  stop: () => void,
) {
  const home = useRef(0);
  const keyboardDown = useRef(new Set<string>());
  const held = useRef(
    new Map<number, { command: Command; repeatAt: number }>(),
  );
  useLayoutEffect(() => {
    const playing = page === "Juego";
    const root = document.querySelector("main")!;
    function preferred(list: HTMLButtonElement[]) {
      return (
        (page === "Inicio" ? list[home.current] : undefined) ??
        (page === "Supervivencia" || page === "Récords"
          ? list.find((b) => b.matches(".levels .chosen"))
          : undefined) ??
        list.find((b) => b.matches(".primary")) ??
        list.find((b) => b.matches(".chosen")) ??
        list.find((b) => !b.matches(".close")) ??
        list[0]
      );
    }
    held.current.clear();
    for (const pad of connectedPads()) {
      const command = readPad(pad);
      if (command)
        held.current.set(pad.index, {
          command,
          repeatAt: performance.now() + 365,
        });
    }
    if (!playing) {
      root.dataset.navigating = "true";
      focus(preferred(buttons()));
    } else (document.activeElement as HTMLElement | null)?.blur();
    function remember(e: Event) {
      if (page !== "Inicio") return;
      const index = buttons().indexOf(
        (e.target as Element).closest("button") as HTMLButtonElement,
      );
      if (index >= 0) home.current = index;
    }
    function activate(b: HTMLButtonElement, shortcut = false) {
      focus(b);
      b.click();
      if (b.dataset.world)
        requestAnimationFrame(() => {
          if (b.isConnected && (shortcut || b.disabled)) {
            const options = buttons();
            focus(
              options.find((t) => t.matches(".levels .chosen")) ??
                options.find((t) => t.dataset.world),
            );
          }
        });
    }
    function run(c: Command) {
      root.dataset.navigating = "true";
      if (playing) {
        if (c === "start" || c === "back") pause();
        return;
      }
      if (c === "back") {
        if (page === "Pausa") resume();
        else if (page !== "Inicio") stop();
        return;
      }
      if (c === "start" && page === "Pausa") {
        resume();
        return;
      }
      const list = buttons();
      const active =
        list.find((b) => b === document.activeElement) ?? preferred(list);
      if (!active) return;
      if (c === "previous" || c === "next") {
        const b = list.find((b) => b.dataset.world === c);
        if (b) activate(b, true);
        return;
      }
      if (c === "confirm" || c === "start") {
        activate(active);
        return;
      }
      move(list, active, c);
    }
    function press(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      const repeated = e.repeat || keyboardDown.current.has(e.code);
      keyboardDown.current.add(e.code);
      if (playing && e.code !== "Escape") {
        if (driving.has(e.code)) {
          e.preventDefault();
          if (!repeated) keys.add(e.code);
        } else if (e.code === "Tab") e.preventDefault();
        return;
      }
      if (e.code === "Tab") {
        e.preventDefault();
        root.dataset.navigating = "true";
        const list = buttons(),
          i = list.indexOf(document.activeElement as HTMLButtonElement);
        if (list.length)
          focus(
            list[
              i < 0
                ? e.shiftKey
                  ? list.length - 1
                  : 0
                : (i + (e.shiftKey ? -1 : 1) + list.length) % list.length
            ],
          );
        return;
      }
      const command = bindings[e.code];
      if (!command) return;
      e.preventDefault();
      if (!repeated || directions.some((d) => d === command)) run(command);
    }
    let frame = 0;
    function poll(now: number) {
      if (document.hasFocus() && !document.hidden) {
        const pads = connectedPads();
        let pending: Command | undefined;
        for (const index of held.current.keys())
          if (!pads.some((pad) => pad.index === index))
            held.current.delete(index);
        for (const pad of pads) {
          if (!pad) continue;
          const command = readPad(pad);
          const prior = held.current.get(pad.index);
          if (!command) {
            held.current.delete(pad.index);
            continue;
          }
          const first = prior?.command !== command;
          if (
            !first &&
            (!directions.some((d) => d === command) || now < prior.repeatAt)
          )
            continue;
          held.current.set(pad.index, {
            command,
            repeatAt: now + (first ? 365 : 135),
          });
          if (
            !pending &&
            (!playing || command === "start" || command === "back")
          )
            pending = command;
        }
        if (pending) run(pending);
      }
      frame = requestAnimationFrame(poll);
    }
    frame = requestAnimationFrame(poll);
    const release = (e: KeyboardEvent) => {
      keys.delete(e.code);
      keyboardDown.current.delete(e.code);
    };
    const blur = () => {
      keys.clear();
      keyboardDown.current.clear();
      if (playing) pause();
    };
    const visibility = () => {
      if (document.hidden) blur();
    };
    const pointer = () => delete root.dataset.navigating;
    root.addEventListener("click", remember, true);
    root.addEventListener("pointerdown", pointer);
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", press, true);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("keyup", release);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("click", remember, true);
      root.removeEventListener("pointerdown", pointer);
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", press, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("keyup", release);
    };
  }, [page, pause, resume, stop]);
}
