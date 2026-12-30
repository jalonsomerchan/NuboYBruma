import { expect, it } from "vitest";
import {
  advanceShot,
  snowShotConfig,
  snowballContact,
  rollingBallContact,
  snowballJumpSpeed,
  stompJumpSpeed,
  deathAnimationMs,
  respawnDelayMs,
} from "../src/combat";
import {
  activePower,
  collectPower,
  emptyPowers,
  freeze,
  moveSpeed,
  powers,
  rollPower,
  roster,
} from "../src/rules";

it("keeps upgrades independently active until a heart is lost, without expiration", () => {
  const timers = emptyPowers();
  const teammate = emptyPowers();
  expect(powers.map((p) => p.key)).toEqual(["speed", "force", "range"]);
  collectPower(timers, 0);
  collectPower(timers, 1);
  collectPower(timers, 2);
  collectPower(teammate, 2);
  expect(timers).toEqual([1, 1, 1]);
  expect(moveSpeed(20, activePower(timers, 0))).toBeGreaterThan(
    moveSpeed(20, false),
  );
  expect(moveSpeed(0, false)).toBeLessThan(moveSpeed(20, false));
  collectPower(timers, 2);
  expect(timers).toEqual([1, 1, 1]);
  expect(emptyPowers()).toEqual([0, 0, 0]);
  expect(teammate).toEqual([0, 0, 1]);
  expect(rollPower(0.07999)).toBe(2);
  expect(rollPower(0.08)).toBeNull();
});

it("simulates a short parabolic attack, a longer yellow arc, and stronger blue hits independently", () => {
  function simulate(range: boolean, force: boolean, dir: number) {
    const config = snowShotConfig(dir, force, range);
    const motion = { x: 400, y: 200, age: 0, ...config };
    let apex = motion.y;
    while (!advanceShot(motion)) apex = Math.min(apex, motion.y);
    return {
      apex,
      distance: Math.abs(motion.x - 400),
      final: motion.y,
      config,
    };
  }
  for (const dir of [-1, 1]) {
    const normal = simulate(false, false, dir);
    const yellow = simulate(true, false, dir);
    const blue = simulate(false, true, dir);
    const both = simulate(true, true, dir);
    expect(normal.distance).toBeLessThan(140);
    expect(normal.apex).toBeLessThan(190);
    expect(normal.final).toBeGreaterThan(200);
    expect(yellow.distance).toBeGreaterThan(normal.distance * 2);
    expect(yellow.apex).toBeLessThan(normal.apex);
    expect(yellow.final).toBeGreaterThan(200);
    expect(blue.distance).toBe(normal.distance);
    expect(blue.config.force).toBe(2);
    expect(both.distance).toBe(yellow.distance);
    expect(both.config.force).toBe(2);
  }
  expect(freeze(0, 1, 2)).toBe(2);
  expect(freeze(2, 1, 2)).toBe(roster[1][2]);
  expect(freeze(0, 0)).toBe(1);
});

it("pushes snowballs from either side only while moving toward them, not from under or above", () => {
  const c = {
    playerX: 367,
    playerY: 420,
    playerPrevY: 420,
    playerVy: 0,
    playerDir: 1,
    ballX: 400,
    ballY: 420,
    ballPrevY: 420,
    ballSize: 46,
  };
  expect(snowballContact(c)).toBe("push");
  expect(snowballContact({ ...c, playerX: 433, playerDir: -1 })).toBe("push");
  expect(snowballContact({ ...c, playerDir: -1 })).toBeNull();
  expect(snowballContact({ ...c, playerDir: 0 })).toBeNull();
  expect(snowballContact({ ...c, playerY: 375, playerPrevY: 375 })).toBeNull();
  expect(snowballContact({ ...c, playerY: 465, playerPrevY: 465 })).toBeNull();
});

it("bounces when landing on top of a stationary or moving snowball, not on subsequent upward frames", () => {
  for (const size of [46, 76]) {
    const top = 420 - size;
    const c = {
      playerX: 400,
      playerY: top + 5,
      playerPrevY: top - 4,
      playerVy: 250,
      playerDir: 0,
      ballX: 400,
      ballY: 420,
      ballPrevY: 420,
      ballSize: size,
    };
    expect(snowballContact(c)).toBe("stomp");
    expect(snowballContact({ ...c, ballY: 422 })).toBe("stomp");
    expect(snowballContact({ ...c, playerX: 550 })).toBeNull();
    expect(
      snowballContact({
        ...c,
        playerPrevY: top,
        playerY: top - 8,
        playerVy: -stompJumpSpeed,
        ballY: 414,
      }),
    ).toBeNull();
  }
  expect(stompJumpSpeed).toBeGreaterThan(snowballJumpSpeed);
  expect(snowballJumpSpeed).toBeGreaterThan(0);
});

it("lets the spirit finish independently of respawn and before the existing 900ms defeat transition", () => {
  expect(respawnDelayMs).toBeGreaterThan(0);
  expect(deathAnimationMs).toBeGreaterThan(respawnDelayMs);
  expect(deathAnimationMs).toBeLessThan(900);
});

it("detects fast lateral rolling contact including a stationary player, but not a player above or below", () => {
  const contact = {
    playerX: 400,
    playerPrevX: 400,
    playerY: 420,
    playerPrevY: 420,
    playerVy: 0,
    playerDir: 0,
    ballX: 460,
    ballPrevX: 340,
    ballY: 420,
    ballPrevY: 420,
    ballSize: 46,
  };
  expect(rollingBallContact(contact)).toBe(true);
  expect(rollingBallContact({ ...contact, playerY: 370 })).toBe(false);
  expect(rollingBallContact({ ...contact, playerY: 469 })).toBe(false);
  expect(rollingBallContact({ ...contact, ballPrevX: 460, ballX: 470 })).toBe(
    false,
  );
  expect(rollingBallContact({ ...contact, ballPrevX: 460, ballX: 340 })).toBe(
    true,
  );
});

it("partial snow stops contact damage and refreshes two seconds from the last hit", async () => {
  const { snowImpact, tickPartialSnow, partialSnowTicks, contactDanger } =
    await import("../src/rules");
  let state = snowImpact(0, 1);
  expect(state).toEqual({ ice: 1, partialTicks: 120, ttl: 0 });
  expect(contactDanger(false, state.ice, state.ttl, false)).toBe(false);
  for (let i = 0; i < 100; i++)
    Object.assign(state, tickPartialSnow(state.ice, state.partialTicks));
  expect(state.partialTicks).toBe(20);
  state = snowImpact(state.ice, 1);
  expect(state.ice).toBe(2);
  expect(state.partialTicks).toBe(partialSnowTicks);
  for (let i = 0; i < 119; i++)
    Object.assign(state, tickPartialSnow(state.ice, state.partialTicks));
  expect(state.ice).toBe(2);
  Object.assign(state, tickPartialSnow(state.ice, state.partialTicks));
  expect(state.ice).toBe(0);
  expect(contactDanger(false, state.ice, 0, false)).toBe(true);
  expect(snowImpact(2, 1)).toEqual({ ice: 3, partialTicks: 0, ttl: 360 });
  expect(snowImpact(1, 1, 2).ttl).toBe(360);
});
it("every boss loses HP without snow status, remains dangerous, and dies on the last hit", async () => {
  const { bossImpact, isBoss, contactDanger } = await import("../src/rules");
  for (const [id, boss] of roster.entries())
    if (isBoss(id)) {
      let current = 0;
      while (current < boss[2]) {
        const impact = bossImpact(current, id, 2);
        expect(impact.damage).toBe(Math.min(current + 2, boss[2]));
        expect(impact.defeated).toBe(impact.damage === boss[2]);
        current = impact.damage;
        expect(contactDanger(true, 0, 0, false)).toBe(true);
      }
    }
});
it("gives half a second of immunity on exit without shortening an existing protection", async () => {
  const { exitInvulnerability, rideExitInvulnerabilityTicks, canTakeDamage } =
    await import("../src/rules");
  expect(rideExitInvulnerabilityTicks).toBe(30);
  expect(exitInvulnerability(0)).toBe(30);
  expect(exitInvulnerability(99)).toBe(99);
  for (let remaining = 30; remaining > 0; remaining--)
    expect(canTakeDamage(3, remaining)).toBe(false);
  expect(canTakeDamage(3, 0)).toBe(true);
});

it("protects a snowball rider from damage even after timed immunity expires", async () => {
  const { canTakeDamage, exitInvulnerability } = await import("../src/rules");
  expect(canTakeDamage(3, 0, true)).toBe(false);
  expect(canTakeDamage(3, -1, true)).toBe(false);
  expect(canTakeDamage(3, exitInvulnerability(0), false)).toBe(false);
  expect(canTakeDamage(3, 0, false)).toBe(true);
});
