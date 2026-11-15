// Land — Level 12 "The Championship" state model.
// -----------------------------------------------------------------
// Session-only, in-memory championship — tracks player + three AI
// rivals across the three Elite races (L10 Blind, L11 Grudge, L12
// Championship). Points are awarded F1-style (25/18/15/12/10/8/6/
// 4/2/1 for P1-P10). Championship state lives on a ref inside
// land-canvas; this file only provides the pure data model and
// helpers so the game loop stays small.
//
// Tire model (realistic trade-offs):
//   • SOFT:   top-speed MUL  1.15  | grip 1.10 | wear starts lap 3 (penalty -10% per worn lap, floored at -25%)
//   • MEDIUM: top-speed MUL  1.05  | grip 1.00 | wear starts lap 5 (penalty -5%  per worn lap, floored at -15%)
//   • HARD:   top-speed MUL  0.95  | grip 0.90 | no wear (full race)
//   • WET:    top-speed MUL  0.85 (DRY)  / 1.18 (WET) | grip 1.08 wet / 0.75 dry
//
// Wet races are decided at L12 entry (60% dry / 40% wet) and the
// paper palette shifts to grey/blue when the track is wet.

export type TireKind = "SOFT" | "MEDIUM" | "HARD" | "WET";

export type TireSpec = {
  kind: TireKind;
  label: string;
  tagline: string;
  color: string;       // Hex for the pit-stop button swatch
  // Base top-speed multiplier on a dry track
  dryMul: number;
  wetMul: number;
  // Grip multiplier (we read this during steering/bank tightening)
  dryGrip: number;
  wetGrip: number;
  // Lap index where wear starts (0 = immediately). If wearStartLap
  // >= 999 the tire never wears out.
  wearStartLap: number;
  // Per-worn-lap penalty applied to the current top-speed MUL.
  wearPenaltyPerLap: number;
  // Floor on how low the top-speed MUL can go from wear alone.
  wearPenaltyFloor: number;
};

export const TIRES: Record<TireKind, TireSpec> = {
  SOFT: {
    kind: "SOFT",
    label: "SOFT",
    tagline: "Fastest · wears after lap 3",
    color: "#DC2626",
    dryMul: 1.15,
    wetMul: 0.9,
    dryGrip: 1.1,
    wetGrip: 0.75,
    wearStartLap: 3,
    wearPenaltyPerLap: 0.1,
    wearPenaltyFloor: -0.25,
  },
  MEDIUM: {
    kind: "MEDIUM",
    label: "MEDIUM",
    tagline: "Balanced · wears after lap 5",
    color: "#FBBF24",
    dryMul: 1.05,
    wetMul: 0.95,
    dryGrip: 1.0,
    wetGrip: 0.78,
    wearStartLap: 5,
    wearPenaltyPerLap: 0.05,
    wearPenaltyFloor: -0.15,
  },
  HARD: {
    kind: "HARD",
    label: "HARD",
    tagline: "Slow · never wears",
    color: "#F8FAFC",
    dryMul: 0.95,
    wetMul: 0.88,
    dryGrip: 0.9,
    wetGrip: 0.72,
    wearStartLap: 999,
    wearPenaltyPerLap: 0,
    wearPenaltyFloor: 0,
  },
  WET: {
    kind: "WET",
    label: "WET",
    tagline: "Only if it's raining",
    color: "#60A5FA",
    dryMul: 0.85,
    wetMul: 1.18,
    dryGrip: 0.75,
    wetGrip: 1.08,
    wearStartLap: 999,
    wearPenaltyPerLap: 0,
    wearPenaltyFloor: 0,
  },
};

// F1-style points table for positions 1-10. P11+ score 0.
export const F1_POINTS: readonly number[] = [
  25, 18, 15, 12, 10, 8, 6, 4, 2, 1,
];

export function pointsForPosition(pos: number): number {
  if (pos < 1 || pos > F1_POINTS.length) return 0;
  return F1_POINTS[pos - 1];
}

// Rival name pool for the championship. Order defines ID.
export const RIVAL_NAMES: readonly string[] = [
  "#7 VERSTRA",
  "#4 HAMLIN",
  "#11 PÉREZ",
];

export type ChampionshipEntrant = {
  id: "PLAYER" | "R0" | "R1" | "R2";
  name: string;
  points: number;
  // Position per race (1 = winner). Filled after each race.
  positions: { L10?: number; L11?: number; L12?: number };
};

export function initChampionship(): ChampionshipEntrant[] {
  return [
    { id: "PLAYER", name: "YOU", points: 0, positions: {} },
    { id: "R0", name: RIVAL_NAMES[0], points: 0, positions: {} },
    { id: "R1", name: RIVAL_NAMES[1], points: 0, positions: {} },
    { id: "R2", name: RIVAL_NAMES[2], points: 0, positions: {} },
  ];
}

// Record a race result. `positions` is a 4-element array where
// positions[i] = finishPosition (1-4) for entrant with id i.
export function recordRace(
  entrants: ChampionshipEntrant[],
  raceKey: "L10" | "L11" | "L12",
  positions: Record<ChampionshipEntrant["id"], number>,
): ChampionshipEntrant[] {
  return entrants.map((e) => {
    const pos = positions[e.id];
    return {
      ...e,
      points: e.points + pointsForPosition(pos),
      positions: { ...e.positions, [raceKey]: pos },
    };
  });
}

// Sort entrants by points desc (ties broken by L12 position, then L10).
export function standings(entrants: ChampionshipEntrant[]): ChampionshipEntrant[] {
  return entrants.slice().sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const bl12 = b.positions.L12 ?? 99;
    const al12 = a.positions.L12 ?? 99;
    if (al12 !== bl12) return al12 - bl12;
    const bl10 = b.positions.L10 ?? 99;
    const al10 = a.positions.L10 ?? 99;
    return al10 - bl10;
  });
}

// Compute the current top-speed MUL for a tire, given the current
// lap into the stint (how many laps the tire has been on the car),
// and the track wetness.
export function tireSpeedMul(
  tire: TireSpec,
  lapOnTire: number,
  wet: boolean,
): number {
  const base = wet ? tire.wetMul : tire.dryMul;
  if (lapOnTire < tire.wearStartLap) return base;
  const wornLaps = lapOnTire - tire.wearStartLap + 1;
  const penalty = Math.max(
    tire.wearPenaltyFloor,
    -tire.wearPenaltyPerLap * wornLaps,
  );
  return Math.max(0.6, base + penalty);
}

export function tireGrip(tire: TireSpec, wet: boolean): number {
  return wet ? tire.wetGrip : tire.dryGrip;
}

// How many laps the L12 race is. Keep it in one place so the game
// loop, UI, and pit-stop logic all agree.
export const L12_TOTAL_LAPS = 8;
// Pit-stop window: the player can enter the pit lane between these
// laps (inclusive). After PIT_WINDOW_CLOSE they're committed to the
// current tire.
export const PIT_WINDOW_OPEN = 2;
export const PIT_WINDOW_CLOSE = 5;
