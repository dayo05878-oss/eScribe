// Space — tiny math helpers used by the canvas tick loop. Pure
// functions, no React, no side effects. Lifted out of
// space-canvas.tsx so the big file can shrink.

export function clamp(min: number, v: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

// Deterministic pseudo-random — same seed always produces the
// same [0..1) value. Used to drive repeatable star placement,
// coin flips, and debris rotation seeds.
export function pseudo(seed: number): number {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

// Monotonic seconds since page load (performance.now on web /
// native, Date.now fallback on older runtimes). Prefer this over
// Date.now() when timing game-frame deltas because performance.now
// is immune to wall-clock jumps.
export function nowSeconds(): number {
  if (typeof performance !== "undefined" && performance.now) {
    return performance.now() / 1000;
  }
  return Date.now() / 1000;
}
