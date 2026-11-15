// SALIHUB — My eScribe Engine's companion games carousel.
// -----------------------------------------------------------------
// 7 themed doodles, one per letter of SALIHUB, unlocked in tier
// order. Each game lives on its own start screen with a hero copy
// and (eventually) a Play button; this registry is the single
// source of truth for which letter maps to which theme + copy +
// tier gate + accent colour.
//
// Shipping philosophy:
//   • S + A unlock at V1 Blueprint (two free doodles so every writer
//     has something in SALIHUB from day one).
//   • Each subsequent tier adds exactly one more slot. By V6 Terra
//     all seven are unlocked.
//   • Per writer, the Home carousel reveals only the games whose
//     tier is already owned; the rest render as *locked tiles* with
//     their tier chip so the writer knows what's coming. The
//     writer's own "interests" ultimately drive which unlocked
//     doodle they pick first — each game screen has its own
//     descriptive hero so the choice stays theirs.
//
// To ship a new game:
//   1. Build the game surface under `/src/games/<slug>.tsx`.
//   2. Flip `status` from "reserved" to "ready" below.
//   3. The carousel + start-screen wiring picks it up automatically.

import type { Tier } from "@/src/lib/tier";

// One of the seven SALIHUB letters. Order here IS the carousel order.
export type SaliLetter = "S" | "A" | "L" | "I" | "H" | "U" | "B";

export type GameStatus =
  // "ready" — the game surface is implemented and the Play button is
  //   live. Writers whose tier matches or exceeds `tier` can play.
  | "ready"
  // "reserved" — the slot is declared and gated, but the playable
  //   surface hasn't landed yet. The start screen will show
  //   "Coming soon" and the Play button is disabled. This is where
  //   every slot starts; we scaffold the whole hub before writing
  //   actual game code.
  | "reserved";

export type SaliGame = {
  // Letter that owns this slot. Used as the carousel badge.
  letter: SaliLetter;
  // URL slug (e.g. `space`, `innards`). Routes to
  // `/salihub/<slug>` for the game's start screen.
  slug: string;
  // Short display title (shown on the tile and the start screen).
  title: string;
  // One-line theme line shown on the tile under the title.
  tagline: string;
  // Longer hero paragraph used on the start screen before Play.
  hero: string;
  // Minimum tier that owns this game. Writers below this tier see
  // the locked tile with the tier chip.
  tier: Tier | "extant" | "terra";
  // Brand accent used for the tile + start-screen hero. Every game
  // gets a distinct signature so the carousel feels varied.
  accent: string;
  // Lighter companion for backgrounds / low-contrast surfaces.
  accentSoft: string;
  // Optional emoji glyph alongside the letter for extra flavour.
  glyph: string;
  // Lifecycle status — see GameStatus.
  status: GameStatus;
};

export const SALIHUB_GAMES: readonly SaliGame[] = [
  {
    letter: "S",
    slug: "space",
    title: "Space",
    tagline: "Zero-gravity doodle",
    hero:
      "A game of zero gravity survival through asteroid belts, event horizons, and other hazards.",
    tier: "blueprint",
    accent: "#1E1B4B",
    accentSoft: "#312E81",
    glyph: "✦",
    // Shipped as a tech-demo surface — the sliders drive a ship +
    // parallax starfield rendered via Skia. No scoring yet; those
    // layers arrive in later passes. See `/src/games/space/space.tsx`.
    status: "ready",
  },
  {
    letter: "A",
    slug: "air",
    title: "Air",
    tagline: "Single-seat jet, nine levels",
    hero:
      "A game of survival through daring acrobatics, airborne threats, and technical issues.",
    tier: "blueprint",
    accent: "#0369A1",
    accentSoft: "#BAE6FD",
    glyph: "✈",
    // Shipped as the second SALIHUB doodle. Cockpit-first flight
    // sim with 9 scripted levels; MGC BANK bars drive the rudder
    // pedals (yaw) rather than ailerons. See `/src/games/air/`.
    status: "ready",
  },
  {
    letter: "L",
    slug: "land",
    title: "Land",
    tagline: "Pen-sketch landspeed F1",
    hero:
      "A racing game with treacherous tracks and even more treacherous competitors.",
    tier: "author",
    accent: "#15803D",
    accentSoft: "#DCFCE7",
    glyph: "🏁",
    // Shipped as the third SALIHUB doodle. Pen-sketch landspeed F1
    // on graph paper with 9 scripted levels and 21 laps. See
    // `/src/games/land/`.
    status: "ready",
  },
  {
    letter: "I",
    slug: "innards",
    title: "Innards",
    tagline: "Pill-cam expedition",
    hero:
      "An exploratory pill-cam tiny tour down the bio corridor, with surprises galore in store.",
    tier: "studio",
    accent: "#B45309",
    accentSoft: "#FEF3C7",
    glyph: "◉",
    // Shipped as the fourth SALIHUB doodle. Hand-drawn SVG pill-cam
    // expedition — Phase A exposes L1 (plate/mirror) + L2 (esophagus
    // dive); L3–L9 (stomach, acid, bile ledge, flush, boundary stab,
    // tsunami, siege/rescue) ship in the next drop. See
    // `/src/games/innards/`.
    status: "ready",
  },
  {
    letter: "H",
    slug: "high-seas",
    title: "High Seas",
    tagline: "Watercolour speedboat",
    hero:
      "A game of surf war as turf war, where survival alone is worth the high score.",
    tier: "carpet",
    accent: "#0F766E",
    accentSoft: "#CCFBF1",
    glyph: "⛵",
    // Shipped as the fifth SALIHUB doodle. Cigar-boat racing on a
    // watercolour sea with four outboards, aggressive AI rivals,
    // buoy obstacles, 9 scripted levels and 21 laps — plus the
    // signature dashboard ship-in-a-bottle that unfurls its sails
    // when the writer holds top speed on the straights. See
    // `/src/games/high-seas/`.
    status: "ready",
  },
  {
    letter: "U",
    slug: "underwater",
    title: "Underwater",
    tagline: "Mini-sub descent",
    hero:
      "A game of survival amongst ocean predators and successive deep-sea dangers.",
    tier: "extant",
    accent: "#1D4ED8",
    accentSoft: "#DBEAFE",
    // Swapped from the `◐` half-moon (which read like a broken
    // letter crowding the big "U") to a bubbles glyph. Matches the
    // colour-emoji voice already used on Land (🏁) and High Seas (⛵)
    // so the carousel reads clean.
    glyph: "🫧",
    // Shipped as the sixth SALIHUB doodle. Single-seat deep-sea
    // submersible with a 9-level scripted descent (launch, surface
    // shakedown + beacon lock, shallow valleys, shadowed canyon,
    // squid pin, deep chase with rearview mirror, pike siege,
    // emergency ascent, and the L9 drift-net escape with a tiny
    // torch arm). Thruster-floor rule mirrors Land/Air/High Seas.
    // See `/src/games/underwater/`.
    status: "ready",
  },
  {
    letter: "B",
    slug: "bonus",
    title: "Baby Basha Germ",
    tagline: "Future hygiene officer at work",
    hero:
      "BabyBashaGerm, a future hygiene officer with diaper and pacifier battles household germs.",
    tier: "terra",
    accent: "#7C3AED",
    accentSoft: "#EDE9FE",
    glyph: "✺",
    // Seventh and final SALIHUB doodle. Nursery zone (L1-L3) is
    // fully playable this ship, with the L3 Dust Bunny King boss
    // + inhale-window mechanic. Kitchen (L4-L6) and Bathroom
    // (L7-L9) share the same core loop with placeholder germ pools
    // until zone-specific art + bosses land. See `/src/games/bonus/`.
    status: "ready",
  },
] as const;

// Lookup helper used by the start-screen route.
export function gameBySlug(slug: string): SaliGame | undefined {
  return SALIHUB_GAMES.find((g) => g.slug === slug);
}
