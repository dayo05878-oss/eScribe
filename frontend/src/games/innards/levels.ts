// Innards — Level script.
// -----------------------------------------------------------------
// 10 scripted levels for the SALIHUB Innards game (pill-cam
// submersible expedition through a human body).
//
// Anatomical progression (consistent across L1→L9):
//   L1  Plate & Pills      — MOUTH / mirror scene, hero picks pill
//   L2  Esophagus Dive     — ESOPHAGUS + water surge + beacon window
//   L3  Stomach Arrival    — STOMACH — sightseeing + sample pods (real objective)
//   L4  Acid Breach        — STOMACH — acid eats hull before you escape
//   L5  Pyloric Ledge      — DUODENUM — stranded above the bile duct
//   L6  Small Intestine    — SMALL INTESTINE — flush carries you deeper
//   L7  Villi Boundary     — SMALL INTESTINE WALL — rev through the mucosa
//   L8  Bloodstream Fork   — BLOODSTREAM ENTRY — crest the wave, pick a route
//   L9  Siege / Rescue     — ENDGAME — immune swarm (bloodstream) or worm pulls you out (gut)
//
// L10 (Flashback / The Colony) splits based on the L9 ending:
//   • Path A (after L9b WIN / Worm Rescue):
//     "Foresight run" — re-entry with telemetry-marked hazards.
//   • Path B (after L9a FAIL / Immune Siege):
//     "Forensic replay" puzzle — reconstruct what went wrong.
//   Twist for both: halfway through, the immune system shifts hazards.
//
// L2 beacon miss is NOT fatal — it's logged into telemetry and
// surfaces as a harsher branch much later (L12 planned).

export type InnardsTheme =
  | "intro"      // L1 plate / mirror
  | "esophagus" // L2 swallow + water
  | "stomach"   // L3 arrival + samples
  | "acid"      // L4 pressure hull compromise
  | "ledge"     // L5 stranded on pyloric ledge
  | "flush"     // L6 re-mobilised by water (small intestine)
  | "stab"      // L7 revving at the villi wall
  | "crest"     // L8 tsunami breakthrough into bloodstream
  | "siege"     // L9 (a) WBC implosion
  | "rescue"    // L9 (b) worm + purgative exit
  | "colony"    // L10 flashback — either foresight or forensic replay
  | "escort"    // L11 — grey-pill escort through bloodstream junction
  | "mirror";   // L12 — mirror finale, the other man speaks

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
  // activates. Everything is optional.
  hazards?: {
    waterSurge?: boolean;     // L2 big push
    homingBeacon?: boolean;   // L2 5s prompt
    photoOps?: number;        // L3 automated snaps per minute
    samplePods?: number;      // L3 — collect-me objective (writer taps pods)
    acidTimerSec?: number;    // L4 pressure hull timer
    bileLedge?: boolean;      // L5 stranded
    flushEvent?: boolean;     // L6 water flush
    wallStab?: boolean;       // L7 rev at wall
    tsunami?: boolean;        // L8 wave breakthrough
    whiteBloodCellSwarm?: boolean;  // L9a
    stomachWorm?: boolean;          // L9b
    greyPillEscort?: boolean;       // L11 — escort the other pill
    foresightRun?: boolean;         // L10 Path A
    forensicReplay?: boolean;       // L10 Path B
    mirrorFinale?: boolean;         // L12 — mirror reflection ending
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
    blurb: "Pill swallowed. Water surge. Drop a homing beacon if you can — it's logged for later.",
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
    blurb: "Calm pool. Two sample pods drift by — grab them for the archive.",
    startThrottle: 0.35,
    scoreRate: 6,
    maxDurationSec: 22,
    paperTop: "#FEE2E2",
    paperBottom: "#FCA5A5",
    gridColor: "#991B1B",
    hazards: { photoOps: 6, samplePods: 2 },
    intro: "Stomach pool. Two samples drift by — tap to collect for the archive.",
  },
  {
    n: 4,
    theme: "acid",
    name: "Acid Breach",
    blurb: "Stomach acid eats the hull. Rev out before it melts through.",
    startThrottle: 0.45,
    scoreRate: 9,
    maxDurationSec: 60,
    paperTop: "#FDA4AF",
    paperBottom: "#E11D48",
    gridColor: "#4C0519",
    hazards: { acidTimerSec: 300 },
    intro: "Stomach acid eating at the hull. Clear the pool — fast.",
  },
  {
    n: 5,
    theme: "ledge",
    name: "Pyloric Ledge",
    blurb: "Beached just past the stomach gate, above the bile duct — safe but stranded.",
    startThrottle: 0.3,
    scoreRate: 5,
    maxDurationSec: 30,
    paperTop: "#D9F99D",
    paperBottom: "#84CC16",
    gridColor: "#3F6212",
    hazards: { bileLedge: true },
    intro: "Beached on bile — past the pylorus. Wait for the next wave.",
  },
  {
    n: 6,
    theme: "flush",
    name: "Small Intestine",
    blurb: "Fresh water flushes the duodenum. Carried deep into the small intestine.",
    startThrottle: 0.5,
    scoreRate: 10,
    maxDurationSec: 20,
    paperTop: "#BFDBFE",
    paperBottom: "#60A5FA",
    gridColor: "#1D4ED8",
    hazards: { flushEvent: true },
    intro: "Water flushed you off the ledge. Down the small intestine.",
  },
  {
    n: 7,
    theme: "stab",
    name: "Villi Boundary",
    blurb: "Rev at the intestinal wall — stab through the villi into the submucosa.",
    startThrottle: 0.65,
    scoreRate: 13,
    maxDurationSec: 35,
    paperTop: "#FBCFE8",
    paperBottom: "#DB2777",
    gridColor: "#831843",
    hazards: { wallStab: true },
    intro: "Villi wall ahead. Engine redlining — stab through.",
  },
  {
    n: 8,
    theme: "crest",
    name: "Bloodstream Fork",
    blurb: "Wave of bile and blood. Pre-revved breaches enter the bloodstream; idle rides the gut.",
    startThrottle: 0.8,
    scoreRate: 16,
    maxDurationSec: 20,
    paperTop: "#E9D5FF",
    paperBottom: "#A855F7",
    gridColor: "#581C87",
    hazards: { tsunami: true },
    intro: "Wave building. Rev HARD for the bloodstream — or idle for the gut.",
  },
  {
    n: 9,
    theme: "siege",
    name: "Siege / Rescue",
    blurb: "Either the immune swarm eats the hull (bloodstream), or a stomach worm spits you free (gut).",
    startThrottle: 0.7,
    scoreRate: 20,
    maxDurationSec: 25,
    paperTop: "#0F172A",
    paperBottom: "#1E1B4B",
    gridColor: "#F472B6",
    hazards: { whiteBloodCellSwarm: true, stomachWorm: true },
    intro: "Endgame: swarm at the hull, or worm in the gut. Hold on.",
  },
  {
    n: 10,
    theme: "colony",
    name: "The Colony",
    blurb: "Flashback — re-enter the body knowing what you know now. Either foresee the hazards or reconstruct the death.",
    startThrottle: 0.4,
    scoreRate: 12,
    maxDurationSec: 40,
    paperTop: "#1E1B4B",
    paperBottom: "#3B0764",
    gridColor: "#F472B6",
    hazards: { foresightRun: true, forensicReplay: true },
    intro: "Flashback engaged. The colony remembers what you forgot.",
  },
  {
    n: 11,
    theme: "escort",
    name: "The Grey Pill",
    blurb: "Rendezvous with the other craft. BRACE to shield its hull through three hazards.",
    startThrottle: 0.5,
    scoreRate: 14,
    maxDurationSec: 36,
    paperTop: "#1F2937",
    paperBottom: "#374151",
    gridColor: "#A78BFA",
    hazards: { greyPillEscort: true },
    intro: "Grey-pill craft inbound. Brace on cue — shield its hull.",
  },
  {
    n: 12,
    theme: "mirror",
    name: "The Plate, From the Other Side",
    blurb: "Mirror flip — the other man is awake too. Every flag you set is a line he hears.",
    startThrottle: 0.0,
    scoreRate: 0,
    maxDurationSec: 16,
    paperTop: "#0F172A",
    paperBottom: "#1E1B4B",
    gridColor: "#FDE68A",
    hazards: { mirrorFinale: true },
    intro: "Mirror flip. The other man opens his eyes.",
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

// Phase E mounts L1..L12. Older names remain aliased so legacy
// imports keep resolving.
export const PHASE_E_MAX_LEVEL = 12;
export const PHASE_D_MAX_LEVEL = PHASE_E_MAX_LEVEL;
export const PHASE_C_MAX_LEVEL = PHASE_E_MAX_LEVEL;
export const PHASE_B_MAX_LEVEL = PHASE_E_MAX_LEVEL;
export const PHASE_A_MAX_LEVEL = PHASE_E_MAX_LEVEL;
