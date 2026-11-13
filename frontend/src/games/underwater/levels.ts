// Underwater — Level script.
// -----------------------------------------------------------------
// 9 scripted levels for the SALIHUB Underwater doodle (single-seat
// deep-sea submersible). Shares the Air / Land / High Seas shape:
// each level declares a start throttle (which is the floor for
// every subsequent level — stuck-throttle alert identical to the
// other racing games), a score rate, hazard flags, and a short
// intro line the system reads through the dashboard chime.
//
// This isn't a lapped race; it's a descent with scripted beats.
// We still thread a shared `endLap` field so the High Seas HUD lap
// counter can be reused (each "lap" is a scripted beat / waypoint
// in the level). Total 21 "beats" = cumulative progress.
//
// Difficulty curve: throttle floor + hazard density ramps per level.

export type SeaDepthTheme =
  | "cradle"       // L1 — launched from the mothership, 10s countdown
  | "surface"      // L2 — surface shakedown + mothership beacon prompt
  | "shallow"      // L3 — descent through shallow valleys + fish schools
  | "canyon"       // L4 — canyon with sharks shadowing
  | "squid"        // L5 — single squid attack
  | "chase"        // L6 — canyon chase through stalagmites/stalactites
  | "pike"         // L7 — pike school siege, canopy cracks
  | "ascent"       // L8 — emergency rush to the surface
  | "trawler";     // L9 — surfaced into a drift net, torch escape

export type UWLevelSpec = {
  n: number;
  theme: SeaDepthTheme;
  name: string;
  blurb: string;
  // Throttle floor — this level's starting throttle, and the floor
  // for every level after.
  startThrottle: number;
  // Score rate at full throttle (points per sec at throttle = 1).
  scoreRate: number;
  // Cumulative beat at the end of this level (inclusive).
  endLap: number;
  // Ambient palette for the parallax background.
  waterTop: string;
  waterBottom: string;
  // Hazard density per second.
  sprites?: {
    fish?: number;       // friendly school density (L3)
    shark?: number;      // circling sharks (L4+)
    buoyRock?: number;   // stalagmite/stalactite obstacles (L6)
    pike?: number;       // snapping pike (L7)
    netCell?: number;    // trawler-net cells to burn (L9)
    boxIn?: boolean;     // L5 squid pin-down
    ascent?: boolean;    // L8 emergency rush
    torch?: boolean;     // L9 torch-arm mini-mechanic
  };
  intro: string;
};

export const UW_LEVELS: readonly UWLevelSpec[] = [
  {
    n: 1,
    theme: "cradle",
    name: "Launch Cradle",
    blurb: "Countdown. Cradle lowers. Hatch clears. Sub detaches.",
    // Idle during the 10s countdown but once the cradle releases the
    // sub should glide at a soft 0.2 cruise. This value doubles as L2's
    // throttle floor so the beat counter can't stall at zero speed.
    startThrottle: 0.2,
    scoreRate: 0.5,
    endLap: 1,
    waterTop: "#BFDBFE",
    waterBottom: "#60A5FA",
    intro: "Launch in ten. Cradle locked. Stand by for release.",
  },
  {
    n: 2,
    theme: "surface",
    name: "Surface Shakedown",
    blurb: "Get a feel for the controls. Lock the mothership beacon.",
    startThrottle: 0.2,
    scoreRate: 2,
    endLap: 2,
    waterTop: "#93C5FD",
    waterBottom: "#3B82F6",
    intro: "Shakedown. Tap LOCK BEACON within 5 seconds to find home later.",
  },
  {
    n: 3,
    theme: "shallow",
    name: "Shallow Valleys",
    blurb: "Descent. Friendly schools. Floor rises and falls.",
    startThrottle: 0.3,
    scoreRate: 4,
    endLap: 4,
    waterTop: "#60A5FA",
    waterBottom: "#1D4ED8",
    sprites: { fish: 0.8 },
    intro: "Descending. Shallow valleys. Schools inbound — just flow around.",
  },
  {
    n: 4,
    theme: "canyon",
    name: "Shadowed Canyon",
    blurb: "Lights on. Sharks shadowing. Keep the line.",
    startThrottle: 0.4,
    scoreRate: 6,
    endLap: 6,
    waterTop: "#1D4ED8",
    waterBottom: "#1E1B4B",
    sprites: { shark: 0.4 },
    intro: "Lights on. Canyon tight. Sharks shadowing — don't stall.",
  },
  {
    n: 5,
    theme: "squid",
    name: "Squid Pin",
    blurb: "A giant squid locks on. Weave — you can't fight back.",
    startThrottle: 0.5,
    scoreRate: 8,
    endLap: 8,
    waterTop: "#1E3A8A",
    waterBottom: "#0F172A",
    sprites: { shark: 0.2, boxIn: true },
    intro: "Contact! Giant squid. Weave hard — no arms to fight back.",
  },
  {
    n: 6,
    theme: "chase",
    name: "Deep Chase",
    blurb: "Full thrust into the canyon. Dodge rock + watch the mirror.",
    startThrottle: 0.6,
    scoreRate: 11,
    endLap: 11,
    waterTop: "#1E1B4B",
    waterBottom: "#020617",
    sprites: { buoyRock: 1.2 },
    intro: "Thruster to max — into the canyon. Rearview: squid still chasing.",
  },
  {
    n: 7,
    theme: "pike",
    name: "Pike Siege",
    blurb: "Lights draw a pike school. Canopy begins to crack.",
    startThrottle: 0.7,
    scoreRate: 13,
    endLap: 14,
    waterTop: "#111827",
    waterBottom: "#000000",
    sprites: { pike: 1.4 },
    intro: "Pike swarm! Canopy stressing. Keep moving or they'll pin you.",
  },
  {
    n: 8,
    theme: "ascent",
    name: "Emergency Ascent",
    blurb: "Rush up fast. Pike drop off as pressure fades.",
    startThrottle: 0.8,
    scoreRate: 16,
    endLap: 17,
    waterTop: "#0F172A",
    waterBottom: "#1D4ED8",
    sprites: { pike: 0.6, ascent: true },
    intro: "Blow ballast. Straight up. Pike peel off as pressure drops.",
  },
  {
    n: 9,
    theme: "trawler",
    name: "The Drift Net",
    blurb: "Surfaced in a trawler's net. Torch through — enforcement closing.",
    startThrottle: 0.5,  // still stuck at L8 floor but torch-arm shifts gameplay
    scoreRate: 22,
    // L9 reserves 8 beats — one per net cell burned — so the HUD lap
    // counter (0/N) matches the number of cells left to cut. Without
    // this the counter would read 21/21 after only 4 of 8 cells.
    endLap: 25,
    waterTop: "#38BDF8",
    waterBottom: "#1E3A8A",
    sprites: { netCell: 1.2, torch: true },
    intro: "Net! Deploy torch-arm. Burn through — enforcement closing fast.",
  },
] as const;

export function uwLevel(n: number): UWLevelSpec {
  const i = Math.max(1, Math.min(UW_LEVELS.length, Math.floor(n)));
  return UW_LEVELS[i - 1];
}

// Floor for a level is the PREVIOUS level's start throttle — this
// is the "stuck throttle" that the writer can't drop below.
// L1's floor is 0 (idle during cradle countdown).
export function uwThrottleFloor(n: number): number {
  if (n <= 1) return UW_LEVELS[0].startThrottle;
  return UW_LEVELS[n - 2].startThrottle;
}

export const TOTAL_BEATS = UW_LEVELS[UW_LEVELS.length - 1].endLap;
