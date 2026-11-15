// Elite Levels — per-game scaffold for the L10/L11/L12 tier that
// sits above every SALIHUB game's standard 9-level ladder.
//
// L1-L9 live in each game's own `levels.ts` (Starter / Advancing /
// Leaderboard rooms, all tier-agnostic and loaded by default).
// L10-L12 are locked behind the Elite Level Unlock (ELU) one-time
// purchase — see `src/lib/elu.ts`. Themes and difficulty rules for
// each slug will be filled in by the designer in a follow-up pass;
// for now this module holds the display-ready placeholder meta
// the hub debrief and each game's ladder need to show the lock,
// the name, and the one-line teaser.
//
// Keeping this out of each game's `levels.ts` has two upsides:
//   1. The six game-specific schemas don't drift — every level type
//      (AirLevelSpec, SpaceLevelSpec, etc.) stays unchanged.
//   2. The gate and debrief UIs read a single uniform shape instead
//      of branching per game.

import { SALIHUB_GAMES } from "@/src/games/registry";

export type EliteLevelMeta = {
  n: 10 | 11 | 12;
  name: string;
  teaser: string;
  /** "hard-room" | "hard-room" | "boss" — mirrors BBG's L10/L11/L12 shape. */
  kind: "hard-room" | "boss";
};

export type EliteGameMeta = {
  slug: string;
  /** Name used in the gate CTA ("Unlock Elite for Space"). */
  title: string;
  /** Short tagline shown under the game in the debrief card. */
  tagline: string;
  levels: readonly [EliteLevelMeta, EliteLevelMeta, EliteLevelMeta];
};

// Per-slug placeholder rows. The owner will replace `name`, `teaser`
// and `tagline` on each entry with themed copy in a later pass — the
// `kind` column (two hard rooms then a boss) is fixed by the system
// design so the ladder reads the same across every game.
const PLACEHOLDER: Record<string, Omit<EliteGameMeta, "slug">> = {
  space: {
    title: "Space",
    tagline: "The Long Dark · The Tagon Hive · Home Coordinates.",
    levels: [
      {
        n: 10,
        kind: "hard-room",
        name: "The Long Dark",
        teaser: "Beyond the heliosphere. Fly on instruments and sound.",
      },
      {
        n: 11,
        kind: "hard-room",
        name: "The Tagon Hive",
        teaser: "A nest of dormant tagons. Quiet in, loud out.",
      },
      {
        n: 12,
        kind: "boss",
        name: "Home Coordinates",
        teaser: "Re-entry. Everything you did in Level 2 matters now.",
      },
    ],
  },
  air: {
    title: "Air",
    tagline: "Deadstick · (TBD) · (TBD).",
    levels: [
      { n: 10, kind: "hard-room", name: "Deadstick", teaser: "Engine ruined. Fly on nerve, restart on faith." },
      { n: 11, kind: "hard-room", name: "Elite L11", teaser: "Theme TBD." },
      { n: 12, kind: "boss", name: "Elite Boss", teaser: "Theme TBD." },
    ],
  },
  land: {
    title: "Land",
    tagline: "Elite circuits — themes TBD.",
    levels: [
      { n: 10, kind: "hard-room", name: "Elite L10", teaser: "Theme TBD." },
      { n: 11, kind: "hard-room", name: "Elite L11", teaser: "Theme TBD." },
      { n: 12, kind: "boss", name: "Elite Boss", teaser: "Theme TBD." },
    ],
  },
  innards: {
    title: "Innards",
    tagline: "Elite anatomy — themes TBD.",
    levels: [
      { n: 10, kind: "hard-room", name: "Elite L10", teaser: "Theme TBD." },
      { n: 11, kind: "hard-room", name: "Elite L11", teaser: "Theme TBD." },
      { n: 12, kind: "boss", name: "Elite Boss", teaser: "Theme TBD." },
    ],
  },
  "high-seas": {
    title: "High Seas",
    tagline: "Elite voyages — themes TBD.",
    levels: [
      { n: 10, kind: "hard-room", name: "Elite L10", teaser: "Theme TBD." },
      { n: 11, kind: "hard-room", name: "Elite L11", teaser: "Theme TBD." },
      { n: 12, kind: "boss", name: "Elite Boss", teaser: "Theme TBD." },
    ],
  },
  underwater: {
    title: "Underwater",
    tagline: "Elite depths — themes TBD.",
    levels: [
      { n: 10, kind: "hard-room", name: "Elite L10", teaser: "Theme TBD." },
      { n: 11, kind: "hard-room", name: "Elite L11", teaser: "Theme TBD." },
      { n: 12, kind: "boss", name: "Elite Boss", teaser: "Theme TBD." },
    ],
  },
  "baby-basha-germ": {
    title: "Baby Basha Germ",
    tagline: "Backyard zone — Sandbox Siege, Patio Jungle, Lord Influenza.",
    levels: [
      {
        n: 10,
        kind: "hard-room",
        name: "Sandbox Siege",
        teaser: "Mutant Fleas leap in. Mounds crumble.",
      },
      {
        n: 11,
        kind: "hard-room",
        name: "Patio Jungle",
        teaser: "Sneeze Clouds dodge your cursor.",
      },
      {
        n: 12,
        kind: "boss",
        name: "Lord Influenza",
        teaser: "Naptime Rush to shatter his armour.",
      },
    ],
  },
};

export const ELITE_GAMES: readonly EliteGameMeta[] = SALIHUB_GAMES.map((g) => {
  const row = PLACEHOLDER[g.slug] ?? {
    title: g.title,
    tagline: "Elite tier — themes TBD.",
    levels: [
      { n: 10 as const, kind: "hard-room" as const, name: "Elite L10", teaser: "Theme TBD." },
      { n: 11 as const, kind: "hard-room" as const, name: "Elite L11", teaser: "Theme TBD." },
      { n: 12 as const, kind: "boss" as const, name: "Elite Boss", teaser: "Theme TBD." },
    ],
  };
  return { slug: g.slug, ...row };
});

export function eliteFor(slug: string): EliteGameMeta | undefined {
  return ELITE_GAMES.find((e) => e.slug === slug);
}

/** `true` when the level number is in the Elite tier (L10-L12). */
export function isEliteLevel(n: number): boolean {
  return n >= 10 && n <= 12;
}

/** Total count of Elite levels in the catalog (7 × 3 = 21). */
export const ELITE_LEVEL_COUNT = ELITE_GAMES.length * 3;
