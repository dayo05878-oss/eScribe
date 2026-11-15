// High Seas — pure helpers.
// -----------------------------------------------------------------
// Extracted from high-seas-canvas.tsx to keep the main canvas file
// focused on React state + the rAF game loop. Everything in here is
// stateless: constants, small arithmetic helpers, and the shared
// standings-and-bonus computation that previously lived both inline
// in triggerGameOver and inline in awardPodiumBonuses.
//
// No React, no refs, no side effects — safe to import from tests.

import { MAIN_RACE_END_LAP } from "./levels";

// ---- Tunables (mirrors the canvas file so both consumers agree) ---
export const BASE_LAP_SEC = 11;
export const HIT_RADIUS = 20;
export const INVULN_SEC = 1.6;
// How long (sec) the boat must sit above TOP_SPEED_THRESHOLD before
// the ship-in-a-bottle fully unfurls.
export const TOP_SPEED_THRESHOLD = 0.9;
export const SAIL_UNFURL_SEC = 1.0;
export const DODGE_SEC = 1.6;

// ---- Scoring (podium / fastest lap / penalties) -----
export const PLACEMENT_POINTS = [30, 20, 10] as const;      // 1st / 2nd / 3rd
export const FASTEST_LAP_POINTS = [30, 20] as const;        // fastest / 2nd fastest
export const BUOY_PENALTY = 25;
export const KNOTS_FULL_THROTTLE = 80;                      // scale for KTS readout

// Pad added to a DNF entry's synthetic "total time" so that any
// finisher outranks any DNF before any other tiebreaker kicks in.
export const DNF_PAD = 1_000_000;

// ---- Primitive helpers ---------------------------------------------
export function ts(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

// Linear-mix two "#rrggbb" strings; t clamped to [0,1] caller-side.
export function mixColor(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 0xff;
  const ag = (pa >> 8) & 0xff;
  const ab = pa & 0xff;
  const br = (pb >> 16) & 0xff;
  const bg = (pb >> 8) & 0xff;
  const bb = pb & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${((r << 16) | (g << 8) | bl)
    .toString(16)
    .padStart(6, "0")
    .toUpperCase()}`;
}

export function rollLapSec(r: { baseLapSec: number; noiseSec: number }): number {
  return r.baseLapSec + Math.random() * r.noiseSec;
}

// ---- Standings + bonus computation --------------------------------
// Previously duplicated in two places (triggerGameOver's DNF fallback
// and awardPodiumBonuses' main-race path). Extracting it here keeps
// the player-DNF-last rule, the DNF padding formula, and the bonus
// deletion rule in one spot.

export type StandingsFinisher = {
  key: string;             // "player" or rival id
  name: string;
  isPlayer: boolean;
  total: number | null;    // ms since race start, null = DNF
  best: number | null;     // best lap ms, null = no complete lap
  laps: number;
};

export type StandingsRow = {
  rank: number;
  name: string;
  isPlayer: boolean;
  totalRaceMs: number | null;
  bestLapMs: number | null;
  podiumBonus: number;
  fastestLapBonus: number;
  laps: number;
};

export type StandingsResult = {
  rows: StandingsRow[];
  playerPodiumBonus: number;
  playerFastestBonus: number;
};

// Pure, deterministic. Inputs:
//   finishers     — raw list (player + rivals), any order
//   allTotalMs    — ms since race start (used to pad DNF times)
//   debugJumped   — true if the writer used the debug-jump cheat;
//                   zeroes the player's podium + fastest-lap bonus
//
// Rules, in priority order for the sort:
//   1. If player is DNF, player sorts below every rival (so the
//      podium shows the top three rivals, not the dead player).
//   2. Otherwise, lower synthetic total time wins. DNF entries get a
//      synthetic total of DNF_PAD + (laps missed) × 20s + race time.
//   3. Finishers above DNFs on exact ties.
//   4. More laps above fewer laps.
//   5. Non-player above player on an exact tie.
export function computeStandings(
  finishers: StandingsFinisher[],
  allTotalMs: number,
  debugJumped: boolean,
): StandingsResult {
  const playerFinisher = finishers.find((f) => f.isPlayer);
  // A debug-jumped run is never a "real" finish, even if the player
  // crossed lap 21 after the teleport — the first few levels weren't
  // actually played, so we treat the player as DNF for both the sort
  // (player ranks last) and the bonus column (no PLC, no FL).
  const playerDidFinishMain =
    !!playerFinisher && playerFinisher.total !== null && !debugJumped;

  const sorted = [...finishers].sort((a, b) => {
    if (!playerDidFinishMain) {
      if (a.isPlayer !== b.isPlayer) return a.isPlayer ? 1 : -1;
    }
    const aT =
      a.total ?? DNF_PAD + (MAIN_RACE_END_LAP - a.laps) * 20_000 + allTotalMs;
    const bT =
      b.total ?? DNF_PAD + (MAIN_RACE_END_LAP - b.laps) * 20_000 + allTotalMs;
    if (aT !== bT) return aT - bT;
    const aDnf = a.total === null;
    const bDnf = b.total === null;
    if (aDnf !== bDnf) return aDnf ? 1 : -1;
    if (a.laps !== b.laps) return b.laps - a.laps;
    if (a.isPlayer !== b.isPlayer) return a.isPlayer ? 1 : -1;
    return 0;
  });

  const fastestLaps = finishers
    .filter((f) => f.best !== null)
    .map((f) => ({ key: f.key, ms: f.best as number }))
    .sort((a, b) => a.ms - b.ms);

  const podiumBonusByKey = new Map<string, number>();
  const fastestBonusByKey = new Map<string, number>();
  sorted.forEach((f, i) => {
    if (i < PLACEMENT_POINTS.length) podiumBonusByKey.set(f.key, PLACEMENT_POINTS[i]);
  });
  fastestLaps.forEach((entry, i) => {
    if (i < FASTEST_LAP_POINTS.length)
      fastestBonusByKey.set(entry.key, FASTEST_LAP_POINTS[i]);
  });

  // DNF player + debug-jumped runs: never pay out the podium or the
  // fastest-lap bonus to the player. The standings row still shows
  // the real rank; just zero the score column for "player".
  if (debugJumped || !playerDidFinishMain) {
    podiumBonusByKey.delete("player");
    fastestBonusByKey.delete("player");
  }

  const rows: StandingsRow[] = sorted.map((f, i) => ({
    rank: i + 1,
    name: f.name,
    isPlayer: f.isPlayer,
    totalRaceMs: f.total,
    bestLapMs: f.best,
    podiumBonus: podiumBonusByKey.get(f.key) ?? 0,
    fastestLapBonus: fastestBonusByKey.get(f.key) ?? 0,
    laps: f.laps,
  }));

  return {
    rows,
    playerPodiumBonus: podiumBonusByKey.get("player") ?? 0,
    playerFastestBonus: fastestBonusByKey.get("player") ?? 0,
  };
}
