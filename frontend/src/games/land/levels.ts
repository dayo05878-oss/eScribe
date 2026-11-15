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
  | "final"         // L9 all-out finish
  | "blind"         // L10 Elite Tier opener — no mirrors, proximity arc + stereo audio
  | "grudge"        // L11 Elite — 3-lap duel vs a persistent rival that mimics your overtakes
  | "championship"; // L12 Elite finale — reconfigured track, F1 points, pit stop with tire choice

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
  // as the start of lap 1. Elite-tier races (L10+) run their own
  // lap counts starting back at 0 — see `startsNewRace` below.
  endLap: number;
  // Elite-tier marker. When `advanceLevel` transitions INTO a spec
  // with `startsNewRace === true`, the lap counter, rival pool,
  // dodge and race clock are all reset so this level starts a
  // brand-new race (21-lap blind sprint, 3-lap duel, championship,
  // etc.) rather than continuing the main 21-lap race from L1-L9.
  startsNewRace?: boolean;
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
    blind?: boolean;         // L10 — no mirrors, stereo audio only
    grudge?: boolean;        // L11 — 3-lap duel, persistent rival with damage model
    championship?: boolean;  // L12 — reconfigured track, points, pit stop, tire choice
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
  // --------------------------------------------------------------
  // ELITE TIER — L10/L11/L12. Each starts a NEW race (lap counter
  // resets). Played back-to-back once L9's chequered flag drops.
  // --------------------------------------------------------------
  {
    n: 10,
    theme: "blind",
    name: "Blind",
    blurb: "21-lap sprint, no mirrors. Trust the sound and the arc.",
    startThrottle: 0.9,
    scoreRate: 22,
    endLap: 21,
    startsNewRace: true,
    paperTop: "#020617",
    paperBottom: "#0F172A",
    gridColor: "#1E293B",
    sprites: { rival: 1.4, blind: true },
    intro: "Elite tier · BLIND. Mirrors are gone. Listen.",
  },
  {
    n: 11,
    theme: "grudge",
    name: "The Grudge",
    blurb: "3-lap duel. One rival. It copies your overtakes. Don't break.",
    startThrottle: 0.9,
    scoreRate: 25,
    endLap: 3,
    startsNewRace: true,
    paperTop: "#1F0A0A",
    paperBottom: "#450A0A",
    gridColor: "#7F1D1D",
    sprites: { grudge: true },
    intro: "Elite tier · GRUDGE. One rival. It learnt from you.",
  },
  {
    n: 12,
    theme: "championship",
    name: "The Championship",
    blurb: "8-lap finale. Reconfigured track. F1 points, pit stop, tire choice.",
    startThrottle: 0.9,
    scoreRate: 28,
    endLap: 8,
    startsNewRace: true,
    paperTop: "#0B1120",
    paperBottom: "#1E293B",
    gridColor: "#F59E0B",
    sprites: { championship: true },
    intro: "Elite finale · CHAMPIONSHIP. Points on the line.",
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

// Total laps in the main (L1-L9) race. Elite-tier levels (L10+)
// run their own independent lap counts and don't contribute to
// this total. Kept as a named export for legacy call sites.
export const TOTAL_LAPS = 21;

// Return the finish-lap count for the race segment that `levelN`
// belongs to. L1-L9 all share the 21-lap main race; L10 is a fresh
// 21-lap blind sprint; L11 is a 3-lap duel; L12 is the 8-lap
// championship finale.
export function segmentFinalLap(levelN: number): number {
  if (levelN <= 9) return 21;
  if (levelN === 10) return 21;
  if (levelN === 11) return 3;
  if (levelN === 12) return 8;
  return 21;
}

// Is this level the final level of its race segment? When we hit
// `endLap` on this spec AND it's a segment-final, the chequered
// flag fires. Otherwise `advanceLevel` just rolls into the next
// level without ending the race.
export function isSegmentFinal(levelN: number): boolean {
  if (levelN === 9) return true;   // main race ends here
  if (levelN === 10) return true;  // blind race ends here
  if (levelN === 11) return true;  // grudge duel ends here
  if (levelN === 12) return true;  // championship finale
  return false;
}
