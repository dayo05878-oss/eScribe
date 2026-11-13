// Innards — Level script.
// -----------------------------------------------------------------
// 9 scripted levels for the SALIHUB Innards game (pill-cam
// submersible expedition through a human body). Same shape as
// Air/Land levels.ts: each level declares a base throttle (acts as
// the floor for every subsequent level — "throttle floor" audible
// alert same as Land), a score rate, hazards, and short cockpit /
// system lines.
//
// Phase A ships L1 + L2 playable, L3..L9 defined here so the
// registry + debrief can reference them, but the canvas routes a
// "PHASE A — expedition paused" debrief after L2 completes. The
// 10/11/12 ladder (fatal-consequence tier) will be grafted on
// alongside the other games in a later version.
//
// Level layout:
//   L1 Plate & Pills          — mirror scene, jumpsuit hero picks pill
//   L2 Esophagus Dive         — swallow + water surge + homing beacon window
//   L3 Stomach Arrival        — sightseeing + automated photo snaps
//   L4 Acid Breach            — <5 min to clear the acid pool
//   L5 Bile Ledge             — stranded, respite from acid
//   L6 Flushed Onward         — water glass flushes the vessel free
//   L7 Boundary Stab          — rev through the gut wall into the bloodstream
//   L8 Tsunami Crest          — ride the wave through the barrier
//   L9 (a) Immune Siege / (b) Stomach-worm Rescue — dual ending

export type InnardsTheme =
  | "intro"      // L1 plate / mirror
  | "esophagus" // L2 swallow + water
  | "stomach"   // L3 arrival + photos
  | "acid"      // L4 pressure hull compromise
  | "ledge"     // L5 stranded on bile ledge
  | "flush"     // L6 re-mobilised by water
  | "stab"      // L7 revving at the wall
  | "crest"     // L8 tsunami breakthrough
  | "siege"     // L9 (a) WBC implosion
  | "rescue";   // L9 (b) worm + purgative exit

export type InnardsLevelSpec = {
  n: number;
  theme: InnardsTheme;
  name: string;
  blurb: string;
  // Throttle floor — this level's starting throttle, and the floor
  // for every level after. L1 isn't enforced during the intro scene
  // (no controls engaged yet).
  startThrottle: number;
  // Score rate at full throttle (points per sec at throttle = 1).
  scoreRate: number;
  // Soft duration cap in seconds. Levels auto-advance at this many
  // seconds of in-level time even if the writer idles — same rhythm
  // as Land's prep lane.
  maxDurationSec: number;
  // Sketch background colours — biological pinks / browns.
  paperTop: string;
  paperBottom: string;
  gridColor: string;
  // Named hazard flags, consumed by the canvas when the level
  // activates. Everything is optional; Phase A only reads a subset.
  hazards?: {
    waterSurge?: boolean;     // L2 big push
    homingBeacon?: boolean;   // L2 5s prompt
    photoOps?: number;        // L3 automated snaps per minute
    acidTimerSec?: number;    // L4 pressure hull timer
    bileLedge?: boolean;      // L5 stranded
    flushEvent?: boolean;     // L6 water flush
    wallStab?: boolean;       // L7 rev at wall
    tsunami?: boolean;        // L8 wave breakthrough
    whiteBloodCellSwarm?: boolean;  // L9a
    stomachWorm?: boolean;          // L9b
  };
  intro: string;  // System / radio line shown in the brief banner.
};

export const INNARDS_LEVELS: readonly InnardsLevelSpec[] = [
  {
    n: 1,
    theme: "intro",
    name: "Plate & Pills",
    blurb: "Mirror reflection: two men, a glass of water, a green pill, a grey pill.",
    startThrottle: 0.0,
    scoreRate: 0,
    maxDurationSec: 8,
    paperTop: "#FEF3C7",
    paperBottom: "#FCD34D",
    gridColor: "#A16207",
    intro: "Mirror check. The jumpsuit picks the green pill and the water. Wait for the swallow.",
  },
  {
    n: 2,
    theme: "esophagus",
    name: "Esophagus Dive",
    blurb: "Pill swallowed. Water surge. Drop a homing beacon within 5 seconds.",
    startThrottle: 0.25,
    scoreRate: 4,
    maxDurationSec: 14,
    paperTop: "#FECACA",
    paperBottom: "#F87171",
    gridColor: "#B91C1C",
    hazards: { waterSurge: true, homingBeacon: true },
    intro: "Swallowed. Beacon window open — tap to mark your way out.",
  },
  {
    n: 3,
    theme: "stomach",
    name: "Stomach Arrival",
    blurb: "Calm pool. Auto-snaps roll. Dashboard whale watches the walls.",
    startThrottle: 0.35,
    scoreRate: 6,
    maxDurationSec: 22,
    paperTop: "#FEE2E2",
    paperBottom: "#FCA5A5",
    gridColor: "#991B1B",
    hazards: { photoOps: 6 },
    intro: "Stomach clear. Snap findings. Watch the rim for acid bloom.",
  },
  {
    n: 4,
    theme: "acid",
    name: "Pressure Hull",
    blurb: "Hull compromised by stomach acid. Keep revving — one minute before breach.",
    startThrottle: 0.45,
    scoreRate: 9,
    maxDurationSec: 60,
    paperTop: "#FDA4AF",
    paperBottom: "#E11D48",
    gridColor: "#4C0519",
    hazards: { acidTimerSec: 300 },
    intro: "Acid eating at the hull. Clear the pool — fast.",
  },
  {
    n: 5,
    theme: "ledge",
    name: "Bile Ledge",
    blurb: "Stranded on a bile shelf — safe from acid, far from home.",
    startThrottle: 0.3,
    scoreRate: 5,
    maxDurationSec: 30,
    paperTop: "#D9F99D",
    paperBottom: "#84CC16",
    gridColor: "#3F6212",
    hazards: { bileLedge: true },
    intro: "Beached on bile. No sightseeing — wait for the next wave.",
  },
  {
    n: 6,
    theme: "flush",
    name: "Flushed Onward",
    blurb: "Fresh water glass. Off the shelf, into the small-intestine funnel.",
    startThrottle: 0.5,
    scoreRate: 10,
    maxDurationSec: 20,
    paperTop: "#BFDBFE",
    paperBottom: "#60A5FA",
    gridColor: "#1D4ED8",
    hazards: { flushEvent: true },
    intro: "Water flushed you off the ledge. Pick your branch.",
  },
  {
    n: 7,
    theme: "stab",
    name: "Boundary Stab",
    blurb: "Rev at the gut wall. Pick bloodstream or keep going to the exit.",
    startThrottle: 0.65,
    scoreRate: 13,
    maxDurationSec: 35,
    paperTop: "#FBCFE8",
    paperBottom: "#DB2777",
    gridColor: "#831843",
    hazards: { wallStab: true },
    intro: "Engine redlining. Stab at the wall — or drift to the long way out.",
  },
  {
    n: 8,
    theme: "crest",
    name: "Tsunami Crest",
    blurb: "A wave of bile and water builds. Only pre-revved breaches survive.",
    startThrottle: 0.8,
    scoreRate: 16,
    maxDurationSec: 20,
    paperTop: "#E9D5FF",
    paperBottom: "#A855F7",
    gridColor: "#581C87",
    hazards: { tsunami: true },
    intro: "Wave building. Rev up — commit before it crests.",
  },
  {
    n: 9,
    theme: "siege",
    name: "Immune Siege / Worm Rescue",
    blurb: "Either white-blood-cell swarm eats the hull, or a stomach worm spits you out.",
    startThrottle: 0.7,
    scoreRate: 20,
    maxDurationSec: 25,
    paperTop: "#0F172A",
    paperBottom: "#1E1B4B",
    gridColor: "#F472B6",
    hazards: { whiteBloodCellSwarm: true, stomachWorm: true },
    intro: "Endgame: swarm at the hull, or worm in the gut. Hold on.",
  },
] as const;

export function innardsLevel(n: number): InnardsLevelSpec {
  const i = Math.max(1, Math.min(INNARDS_LEVELS.length, Math.floor(n)));
  return INNARDS_LEVELS[i - 1];
}

// Floor for a level is the previous level's starting throttle. L1's
// floor is 0 (no engine until the pill is swallowed).
export function innardsThrottleFloor(n: number): number {
  if (n <= 1) return 0;
  return INNARDS_LEVELS[n - 2].startThrottle;
}

// Phase C mounts the full expedition (L1..L9). Older names are
// aliased to the same value so any legacy imports keep working.
export const PHASE_C_MAX_LEVEL = 9;
export const PHASE_B_MAX_LEVEL = PHASE_C_MAX_LEVEL;
export const PHASE_A_MAX_LEVEL = PHASE_C_MAX_LEVEL;
