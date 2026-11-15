// High Seas — Level script.
// -----------------------------------------------------------------
// 9 scripted levels for the SALIHUB High Seas doodle (cigar-boat
// racing with four outboards on a watercolour sea). Shares the
// Air / Land shape: each level declares a start throttle (which is
// the floor for every subsequent level — stuck-throttle alert
// identical to the other racing games), a score rate, buoy + rival
// densities, and short intro/radio lines.
//
// Lap distribution (chosen by the owner):
//   L1:1  L2:1  L3:2  L4:2  L5:2  L6:3  L7:3  L8:3  L9:4  = 21 laps
//
// Difficulty curve: aggression + top throttle ramp up each level.

export type SeaTheme =
  | "harbor"       // L1 harbor burble — idle out of the marina
  | "startline"    // L2 air horn, open water begins
  | "openwater"    // L3 wide channel, sparse buoys
  | "chop"         // L4 chop + buoy chicane
  | "aggressive"   // L5 rivals start blocking
  | "swell"        // L6 bigger swells, buoys harder to read
  | "narrow"       // L7 narrows, box-in attempts
  | "squall"       // L8 driving spray, both bumper + buoys
  | "final"        // L9 final sprint to the chequered buoy
  | "blind"        // L10 Blind Water — no mirrors, sonar only
  | "grudge"       // L11 The Grudge — 3-lap duel
  | "homeward";    // L12 The Long Way Back — return leg

export type SeaLevelSpec = {
  n: number;
  theme: SeaTheme;
  name: string;
  blurb: string;
  // Throttle floor — this level's starting throttle, and the floor
  // for every level after.
  startThrottle: number;
  // Score rate at full throttle (points per sec at throttle = 1).
  scoreRate: number;
  // Cumulative lap at the end of this level (inclusive).
  endLap: number;
  // Painterly sea palette.
  seaTop: string;
  seaBottom: string;
  skyTop: string;
  // Hazard density per second.
  sprites?: {
    rival?: number;          // base rival spawn rate (per second)
    buoy?: number;           // buoy spawn rate (per second)
    bump?: boolean;          // L8 wave-bump sideways shoves
    box?: boolean;           // L7 box-in attempt
  };
  intro: string;
};

export const SEA_LEVELS: readonly SeaLevelSpec[] = [
  {
    n: 1,
    theme: "harbor",
    name: "Harbor Burble",
    blurb: "Idle out of the marina on quad outboards. One warm-up lap.",
    startThrottle: 0.2,
    scoreRate: 1,
    endLap: 1,
    seaTop: "#BAE6FD",
    seaBottom: "#0369A1",
    skyTop: "#E0F2FE",
    intro: "No-wake zone. Burble out. One warm-up lap to the mouth.",
  },
  {
    n: 2,
    theme: "startline",
    name: "Air Horn",
    blurb: "Start-line horn sounds. Open water begins.",
    startThrottle: 0.35,
    scoreRate: 3,
    endLap: 2,
    seaTop: "#A5F3FC",
    seaBottom: "#0E7490",
    skyTop: "#E0F2FE",
    sprites: { buoy: 0.3 },
    intro: "Horn in three. Lock the home course if you want a clean route back. Line is live.",
  },
  {
    n: 3,
    theme: "openwater",
    name: "Open Water",
    blurb: "Wide channel. Sparse buoys. Find your lane.",
    startThrottle: 0.45,
    scoreRate: 5,
    endLap: 4,
    seaTop: "#67E8F9",
    seaBottom: "#155E75",
    skyTop: "#DBEAFE",
    sprites: { buoy: 0.5, rival: 0.3 },
    intro: "Wide water. Pick your line, keep the buoys on your right.",
  },
  {
    n: 4,
    theme: "chop",
    name: "Buoy Chicane",
    blurb: "Chop builds. Buoys zig-zag — thread the gaps.",
    startThrottle: 0.55,
    scoreRate: 7,
    endLap: 6,
    seaTop: "#38BDF8",
    seaBottom: "#164E63",
    skyTop: "#BAE6FD",
    sprites: { buoy: 0.9, rival: 0.45 },
    intro: "Chop building. Buoys stagger — don't kiss the orange.",
  },
  {
    n: 5,
    theme: "aggressive",
    name: "Dirty Rivals",
    blurb: "Rivals start blocking. Four motors matter now.",
    startThrottle: 0.65,
    scoreRate: 9,
    endLap: 8,
    seaTop: "#0EA5E9",
    seaBottom: "#0C4A6E",
    skyTop: "#A5F3FC",
    sprites: { buoy: 1.0, rival: 0.75 },
    intro: "Rivals pushing lines. Four motors or nothing — hold line.",
  },
  {
    n: 6,
    theme: "swell",
    name: "Ocean Swell",
    blurb: "Big swells. Pure precision — no rivals, just the buoys at speed.",
    startThrottle: 0.72,
    scoreRate: 11,
    endLap: 11,
    seaTop: "#0284C7",
    seaBottom: "#082F49",
    skyTop: "#7DD3FC",
    sprites: { buoy: 1.3 },
    intro: "Swells running. No rivals this leg — just you and the buoys. Pick clean.",
  },
  {
    n: 7,
    theme: "narrow",
    name: "The Narrows",
    blurb: "Lanes shrink. Two rivals try to box you in.",
    startThrottle: 0.8,
    scoreRate: 13,
    endLap: 14,
    seaTop: "#0369A1",
    seaBottom: "#0F172A",
    skyTop: "#38BDF8",
    sprites: { buoy: 1.2, rival: 1.0, box: true },
    intro: "Narrows ahead. Two boats will box you — accel or brake.",
  },
  {
    n: 8,
    theme: "squall",
    name: "Squall",
    blurb: "Driving spray. Wave-bumps shove you sideways.",
    startThrottle: 0.88,
    scoreRate: 16,
    endLap: 17,
    seaTop: "#0C4A6E",
    seaBottom: "#020617",
    skyTop: "#334155",
    sprites: { buoy: 1.4, rival: 1.2, bump: true },
    intro: "Squall over the course. Hold straight through the wave-bumps.",
  },
  {
    n: 9,
    theme: "final",
    name: "Chequered Buoy",
    blurb: "Final sprint. All four motors, full throttle, home.",
    startThrottle: 0.95,
    scoreRate: 22,
    endLap: 21,
    seaTop: "#1E1B4B",
    seaBottom: "#020617",
    skyTop: "#312E81",
    sprites: { buoy: 1.6, rival: 1.5 },
    intro: "Last stretch. Chequered buoy ahead. Full canvas — go.",
  },
  {
    n: 10,
    theme: "blind",
    name: "Blind Water",
    blurb: "Dark leg, no mirrors. Sonar is your only read on the pack.",
    startThrottle: 0.96,
    scoreRate: 12,
    endLap: 23,
    seaTop: "#0F172A",
    seaBottom: "#020617",
    skyTop: "#111827",
    sprites: { buoy: 1.1, rival: 0.9 },
    intro: "Lights off. No mirrors. Listen for the ping — pass them quiet.",
  },
  {
    n: 11,
    theme: "grudge",
    name: "The Grudge",
    blurb: "Three laps, one rival. He's been watching how you race.",
    startThrottle: 0.96,
    scoreRate: 14,
    endLap: 26,
    seaTop: "#450A0A",
    seaBottom: "#020617",
    skyTop: "#7F1D1D",
    sprites: { buoy: 0.8, rival: 0.4 },
    intro: "He knows your side, your brake point, your habits. Beat him clean.",
  },
  {
    n: 12,
    theme: "homeward",
    name: "The Long Way Back",
    blurb: "Fuel is the clock. Course is yours to find — or follow.",
    startThrottle: 0.45,
    scoreRate: 8,
    endLap: 28,
    seaTop: "#1E293B",
    seaBottom: "#0F172A",
    skyTop: "#334155",
    sprites: { buoy: 0.5 },
    intro: "Race is done. Dock's that way — somewhere. Watch the fuel.",
  },
] as const;

export function seaLevel(n: number): SeaLevelSpec {
  const i = Math.max(1, Math.min(SEA_LEVELS.length, Math.floor(n)));
  return SEA_LEVELS[i - 1];
}

// Floor for a level is the PREVIOUS level's start throttle — this
// is the "stuck throttle" that the writer can't drop below.
// L1's floor is its own start throttle (idle hover is the minimum).
// Exception: L12 "The Long Way Back" is the fuel-management return
// leg — the throttle must be freely droppable so the writer can
// conserve fuel, so its own startThrottle is also its floor.
export function seaThrottleFloor(n: number): number {
  if (n <= 1) return SEA_LEVELS[0].startThrottle;
  if (n === 12) return SEA_LEVELS[11].startThrottle;
  return SEA_LEVELS[n - 2].startThrottle;
}

export const TOTAL_LAPS = SEA_LEVELS[SEA_LEVELS.length - 1].endLap;
// Main race ends at the chequered buoy (end of L9). Podium +
// fastest-lap bonuses are calculated against this boundary; L10-12
// are the "home leg" that plays out after the podium is settled.
export const MAIN_RACE_END_LAP = 21;
