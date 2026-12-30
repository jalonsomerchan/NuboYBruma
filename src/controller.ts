export function connectedPads(): Gamepad[] {
  try {
    return Array.from(navigator.getGamepads?.() ?? []).filter(
      (p): p is Gamepad => !!p && p.connected !== false,
    );
  } catch {
    return [];
  }
}
const gated = new Set<number>();
export function gatePads() {
  for (const pad of connectedPads()) gated.add(pad.index);
}
export function gameplayPads(): (Gamepad | undefined)[] {
  const pads = connectedPads();
  for (const index of gated)
    if (!pads.some((p) => p.index === index)) gated.delete(index);
  return pads.map((pad) => {
    if (!gated.has(pad.index)) return pad;
    if (
      pad.buttons.some((b) => b.pressed || b.value > 0.5) ||
      pad.axes.some((a) => Math.abs(a) > 0.35)
    )
      return undefined;
    gated.delete(pad.index);
    return pad;
  });
}
