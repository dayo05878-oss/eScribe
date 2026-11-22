// Space — shared object/entity types used by the canvas, sub-sprites,
// and the Mission Replay card. Lifted verbatim out of space-canvas.tsx.
// LevelStat and BestMoment live in game-over-card.tsx; re-exports are
// here for ergonomic imports from a single file.

export type Sprite = {
  id: number;
  wx: number;
  y: number;
  born: number;
  kind: "ink" | "rock-l" | "rock-s" | "sat" | "debris";
  size: number;
  rot: number;
  satVy: number;
  // True once the sprite has entered the visible band and the
  // danger-ping SFX has fired. Prevents spamming the beep every
  // frame while the hazard is on-screen.
  pinged?: boolean;
};

export type Burst = {
  id: number;
  // Screen-normalized start + velocity; bursts live in screen space,
  // not world space, because they come FROM the quasar glow in the
  // upper-right of the window.
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
};

export type Creature = {
  id: number;
  side: "top" | "left" | "right";
  born: number;
};
