// Baby Basha Germ — level ladder.
// -----------------------------------------------------------------
// Household gauntlet across 9 levels, split into three zones with
// a zone boss on every third room. Early levels (L1-L3) are
// playable in this ship; L4-L9 are scaffolded so the registry +
// debrief + highscores can show the ladder, with full gameplay
// landing in follow-up passes.
//
// SALIHUB rule: 9 levels total, matches every other doodle so the
// hub's progression ladder stays uniform. The original BabyBashaGerm
// spec called for 12 rooms across 4 zones — we drop the Backyard
// zone's intro rooms to fit the 9-slot ladder, folding the Grime
// Reaper (L9 boss) and Lord Influenza (final boss) into a single
// end-game fight. When V5 Extant+ gates open, we can grow this list
// to 12 and split them back out.

export type BBGZone = "nursery" | "kitchen" | "bathroom" | "backyard";

export type BBGLevel = {
  n: number;                 // 1..12
  zone: BBGZone;
  name: string;              // "Playmat", "Crib Climb", etc.
  intro: string;             // Brief banner shown on level start.
  // Throttle floor for this level (0..1). Higher levels force the
  // writer to bash faster — the rattle is always warming up.
  throttleFloor: number;
  // Visual theme — background colours used by the scene renderer.
  paperTop: string;
  paperBottom: string;
  accent: string;
  // Target counts & durations for the main loop.
  germTarget: number;        // germs to bash to clear the level
  maxDurationSec: number;    // soft cap — level auto-fails after this
  // Boss rooms override the germ-target rule and switch the canvas
  // to the boss scene renderer.
  boss?: "dust-bunny-king" | "sir-spills" | "grime-reaper" | "lord-influenza";
  // Clear bonus added to score on a successful finish.
  clearBonus: number;
  // Locked tier — the level is listed in debriefs and teasers but
  // gameplay stops at the last unlocked level. Flip to false once
  // the content lands in a future release.
  locked?: boolean;
};

export const BBG_LEVELS: readonly BBGLevel[] = [
  // ---------- Zone 1 : Nursery (fully playable this ship) ----------
  {
    n: 1,
    zone: "nursery",
    name: "Playmat",
    intro: "Foam floor. Slow dust mites. Learn the rattle swing.",
    throttleFloor: 0.18,
    paperTop: "#FEF3C7",
    paperBottom: "#FDE68A",
    accent: "#7C3AED",
    germTarget: 10,
    maxDurationSec: 60,
    clearBonus: 150,
  },
  {
    n: 2,
    zone: "nursery",
    name: "Crib Climb",
    intro: "Three rails. Drool blobs between the bars. Jump to reach.",
    throttleFloor: 0.24,
    paperTop: "#FBCFE8",
    paperBottom: "#F9A8D4",
    accent: "#7C3AED",
    germTarget: 14,
    maxDurationSec: 70,
    clearBonus: 250,
  },
  {
    n: 3,
    zone: "nursery",
    name: "Dust Bunny King",
    intro: "Changing table showdown. Pop minions, wait for the sneeze window.",
    throttleFloor: 0.30,
    paperTop: "#E9D5FF",
    paperBottom: "#C4B5FD",
    accent: "#7C3AED",
    germTarget: 0,          // boss room — score driven, not count
    maxDurationSec: 80,
    boss: "dust-bunny-king",
    clearBonus: 600,
  },

  // ---------- Zone 2 : Kitchen (scaffolded) ----------
  {
    n: 4,
    zone: "kitchen",
    name: "Highchair Heights",
    intro: "Climb the chair rungs. Watch the falling cheerios.",
    throttleFloor: 0.36,
    paperTop: "#FED7AA",
    paperBottom: "#FDBA74",
    accent: "#EA580C",
    germTarget: 16,
    maxDurationSec: 70,
    clearBonus: 350,
  },
  {
    n: 5,
    zone: "kitchen",
    name: "Countertop Chaos",
    intro: "Slick granite. Spills split when bashed — double-tap fast.",
    throttleFloor: 0.42,
    paperTop: "#FDBA74",
    paperBottom: "#FB923C",
    accent: "#EA580C",
    germTarget: 20,
    maxDurationSec: 75,
    clearBonus: 450,
  },
  {
    n: 6,
    zone: "kitchen",
    name: "Sir Spills-a-Lot",
    intro: "Jelly tower on the island. Smash the crumbs before he reabsorbs.",
    throttleFloor: 0.48,
    paperTop: "#FDBA74",
    paperBottom: "#F97316",
    accent: "#EA580C",
    germTarget: 0,
    maxDurationSec: 90,
    boss: "sir-spills",
    clearBonus: 800,
  },

  // ---------- Zone 3 : Bathroom / Finale (scaffolded) ----------
  {
    n: 7,
    zone: "bathroom",
    name: "Bathmat Rapids",
    intro: "Floating ducks, soapy puddles, skating soap-scum germs.",
    throttleFloor: 0.54,
    paperTop: "#BAE6FD",
    paperBottom: "#7DD3FC",
    accent: "#0369A1",
    germTarget: 22,
    maxDurationSec: 70,
    clearBonus: 500,
  },
  {
    n: 8,
    zone: "bathroom",
    name: "Towel Rack Ascent",
    intro: "Armoured mold spores — three rapid taps to crack the shell.",
    throttleFloor: 0.58,
    paperTop: "#7DD3FC",
    paperBottom: "#38BDF8",
    accent: "#0369A1",
    germTarget: 18,
    maxDurationSec: 75,
    clearBonus: 600,
  },
  {
    n: 9,
    zone: "bathroom",
    name: "Grime Reaper",
    intro: "Soap-bubble shield, then the shower-curtain climb. Crack and crown him.",
    throttleFloor: 0.62,
    paperTop: "#67E8F9",
    paperBottom: "#22D3EE",
    accent: "#0369A1",
    germTarget: 0,
    maxDurationSec: 110,
    boss: "grime-reaper",
    clearBonus: 1500,
  },

  // ---------- Zone 4 : Backyard (LOCKED upgrade tier) ----------
  // Visible in debriefs + start-screen teaser so writers can see
  // the full 12-room spec, but gameplay stops at L9 until the pack
  // ships. Flip `locked: false` on each row when their content
  // (germs, bosses, scenes) lands.
  {
    n: 10,
    zone: "backyard",
    name: "Sandbox Siege",
    intro: "Steep sandcastle mounds crumble under your feet. Mutant Fleas leap in.",
    throttleFloor: 0.66,
    paperTop: "#FDE68A",
    paperBottom: "#FBBF24",
    accent: "#B45309",
    germTarget: 24,
    maxDurationSec: 75,
    clearBonus: 700,
    locked: true,
  },
  {
    n: 11,
    zone: "backyard",
    name: "Patio Jungle",
    intro: "Climb chairs, picnic tables, garden hoses. Sneeze Clouds dodge your cursor.",
    throttleFloor: 0.70,
    paperTop: "#FBBF24",
    paperBottom: "#D97706",
    accent: "#B45309",
    germTarget: 20,
    maxDurationSec: 80,
    clearBonus: 900,
    locked: true,
  },
  {
    n: 12,
    zone: "backyard",
    name: "Lord Influenza",
    intro: "Multi-eyed swamp king. Trigger Naptime Rush to shatter his armour.",
    throttleFloor: 0.75,
    paperTop: "#D97706",
    paperBottom: "#92400E",
    accent: "#B45309",
    germTarget: 0,
    maxDurationSec: 130,
    boss: "lord-influenza",
    clearBonus: 2500,
    locked: true,
  },
] as const;

export function bbgLevel(n: number): BBGLevel {
  const idx = Math.min(Math.max(1, n), BBG_LEVELS.length) - 1;
  return BBG_LEVELS[idx];
}

export function bbgThrottleFloor(n: number): number {
  return bbgLevel(n).throttleFloor;
}
