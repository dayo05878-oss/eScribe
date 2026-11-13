// Land — Level script.
// -----------------------------------------------------------------
// 9 scripted levels for the SALIHUB Land game (pen-sketch landspeed
// F1 on graph paper). Same shape as Air's levels.ts: each level
// declares a base throttle (which also acts as the floor for every
// subsequent level — "throttle floor" alert same as Air), a score
// rate, hazards, and short cockpit / radio lines.
//
// Race rhythm (per the owner's spec):
//   • 21 total laps spread across levels. Each level advances
//     toward the finishing lap count below.
//   • Faster throttle → more score per tick.
//   • Trying to throttle below the previous level's start throttle
//     clamps the slider and plays an audible "stuck" alert.
//
// Level layout:
//   L1 Prep & line-up         (pre-race zigzag, 0 laps)
//   L2 Lights & go            (lap 1 begins)
//   L3 Three chicanes + cruise (laps 1-3)
//   L4 Water + airborne str8s  (laps 4-6)
//   L5 Aggressive rivals       (laps 7-11)
//   L6 Banked velodrome        (laps 12-14)
//   L7 Mirror lost + box-in    (laps 15-17)
//   L8 Bumper cars + mirrors   (laps 18-20)
//   L9 Final lap               (lap 21)

export type LandTheme =
  | "prep"          // L1 zigzag warm-up, drive to start line
  | "lights"        // L2 start lights
  | "chicanes"      // L3 chicanes + cruise
  | "airborne"      // L4 water + airborne straights
  | "aggressive"    // L5 rivals getting mean
  | "banked"        // L6 banked velodrome, bullies push off top
  | "boxin"         // L7 mirror lost + box-in
  | "bumper"        // L8 bumper cars + lose both mirrors
  | "final";        // L9 all-out finish

export type LandLevelSpec = {
  n: number;
  theme: LandTheme;
  name: string;
  blurb: string;
  // Throttle floor — this level's starting throttle, and the floor
  // for every level after. L1's floor isn't enforced until the
  // player has reached the start line (prep window).
  startThrottle: number;
  // Score rate at full throttle (points per sec at throttle = 1).
  scoreRate: number;
  // Finishing lap count AT THE END of this level (inclusive).
  // The start-line roll-up in L1 is lap 0; L2's green-light counts
  // as the start of lap 1.
  endLap: number;
  // Sketch background colours — pencil grey on graph paper.
  paperTop: string;
  paperBottom: string;
  gridColor: string;
  // Named hazard density, per second, consumed by the canvas.
  sprites?: {
    rival?: number;          // base rival spawn rate (per second)
    chicane?: number;        // chicanes per lap for this level
    waterSpot?: boolean;     // L4 airborne trigger
    banking?: boolean;       // L6 banked ends
    bumper?: boolean;        // L8 "bumper car" aggression
  };
  intro: string;  // Cockpit AI / radio line shown in the brief banner.
};

export const LAND_LEVELS: readonly LandLevelSpec[] = [
  {
    n: 1,
    theme: "prep",
    name: "Prep & Line-Up",
    blurb: "Warm up the car. Zigzag, test the pedals, roll to the grid.",
    startThrottle: 0.2,
    scoreRate: 0,
    endLap: 0,
    paperTop: "#F8FAFC",
    paperBottom: "#E2E8F0",
    gridColor: "#CBD5E1",
    intro: "Prep lane. Test throttle, brakes, tyres. Roll to the grid.",
  },
  {
    n: 2,
    theme: "lights",
    name: "Lights & Go",
    blurb: "Red. Yellow. Green. Launch.",
    startThrottle: 0.35,
    scoreRate: 2,
    endLap: 1,
    paperTop: "#F8FAFC",
    paperBottom: "#E2E8F0",
    gridColor: "#94A3B8",
    intro: "Start lights armed. Hold throttle, launch on green.",
  },
  {
    n: 3,
    theme: "chicanes",
    name: "Chicane Trio",
    blurb: "Three chicanes back-to-back, then two cruise laps.",
    startThrottle: 0.45,
    scoreRate: 5,
    endLap: 3,
    paperTop: "#F1F5F9",
    paperBottom: "#CBD5E1",
    gridColor: "#64748B",
    sprites: { chicane: 3, rival: 0.4 },
    intro: "Three chicanes incoming. Cut tight, hold the line.",
  },
  {
    n: 4,
    theme: "airborne",
    name: "Water & Air",
    blurb: "Water spot on two straights — hit high, fly, stick the landing.",
    startThrottle: 0.55,
    scoreRate: 7,
    endLap: 6,
    paperTop: "#E0F2FE",
    paperBottom: "#BAE6FD",
    gridColor: "#0EA5E9",
    sprites: { rival: 0.5, waterSpot: true },
    intro: "Water on the straight. High-point jump — land clean.",
  },
  {
    n: 5,
    theme: "aggressive",
    name: "Hostile Mirrors",
    blurb: "Rivals getting dirty — side and rear mirrors matter now.",
    startThrottle: 0.65,
    scoreRate: 9,
    endLap: 11,
    paperTop: "#FEF3C7",
    paperBottom: "#FDE68A",
    gridColor: "#CA8A04",
    sprites: { rival: 0.8 },
    intro: "Hostile mirrors. Rivals pushing harder every lap.",
  },
  {
    n: 6,
    theme: "banked",
    name: "Banked Velodrome",
    blurb: "Raised and tilted ends. Two bullies try to push you off the top.",
    startThrottle: 0.75,
    scoreRate: 11,
    endLap: 14,
    paperTop: "#FED7AA",
    paperBottom: "#FB923C",
    gridColor: "#9A3412",
    sprites: { rival: 0.9, banking: true },
    intro: "Banking at the ends. Accel or brake to dodge the shove.",
  },
  {
    n: 7,
    theme: "boxin",
    name: "Boxed In",
    blurb: "Lose a side mirror. Two rivals try to box you — out-think them.",
    startThrottle: 0.8,
    scoreRate: 13,
    endLap: 17,
    paperTop: "#FBCFE8",
    paperBottom: "#F9A8D4",
    gridColor: "#9D174D",
    sprites: { rival: 1.0 },
    intro: "Side mirror gone. Two cars will box you — in or out.",
  },
  {
    n: 8,
    theme: "bumper",
    name: "Bumper Cars",
    blurb: "Dirty bumping at speed. You lose both side mirrors here.",
    startThrottle: 0.85,
    scoreRate: 15,
    endLap: 20,
    paperTop: "#E9D5FF",
    paperBottom: "#C4B5FD",
    gridColor: "#4C1D95",
    sprites: { rival: 1.2, bumper: true },
    intro: "Bumper cars at race pace. Mirrors going. Hold straight.",
  },
  {
    n: 9,
    theme: "final",
    name: "Last Lap",
    blurb: "All out. Best last lap, best average, lowest total — all score.",
    startThrottle: 0.95,
    scoreRate: 20,
    endLap: 21,
    paperTop: "#0F172A",
    paperBottom: "#1E1B4B",
    gridColor: "#60A5FA",
    sprites: { rival: 1.5 },
    intro: "Last lap. All out. Clear them. Finish first.",
  },
] as const;

export function landLevel(n: number): LandLevelSpec {
  const i = Math.max(1, Math.min(LAND_LEVELS.length, Math.floor(n)));
  return LAND_LEVELS[i - 1];
}

// Floor for a level is the previous level's starting throttle. L1's
// floor is its own start throttle (and isn't enforced during the
// prep roll — the player is testing the pedals).
export function landThrottleFloor(n: number): number {
  if (n <= 1) return LAND_LEVELS[0].startThrottle;
  return LAND_LEVELS[n - 2].startThrottle;
}

// Total laps in the race (reached at the end of L9).
export const TOTAL_LAPS = LAND_LEVELS[LAND_LEVELS.length - 1].endLap;
