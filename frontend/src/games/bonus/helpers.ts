// Baby Basha Germ — pure helpers.
// -----------------------------------------------------------------
// Extracted from bonus-canvas.tsx to shrink the main game-loop
// file and let tests touch the shared bits without mounting the
// React tree. Everything in here is stateless: tunable constants,
// small math helpers, and type definitions used across the canvas
// and its subcomponents.

// ---- Core gameplay tunables -------------------------------------
export const BASH_RADIUS = 46;           // px — bash hit radius
export const BASH_TRIGGER = 0.80;        // throttle ≥ triggers bash
export const BASH_REARM = 0.55;          // throttle must drop below to re-arm
export const BASH_COOLDOWN_SEC = 0.22;   // seconds between bashes
export const GERM_BASE_SCORE = 20;
export const COMBO_DECAY_SEC = 2.2;      // decays combo after idle
export const SNEEZE_INVULN_SEC = 1.0;
export const CRIB_TIERS = 3;

// ---- Rush meter -------------------------------------------------
export const RUSH_CHARGE_FULL = 60;
export const RUSH_CHARGE_PER_BASH = 1.0; // regular germs
export const RUSH_MULTIPLIER = 3;        // during NAPTIME RUSH
export const RUSH_DURATION_SEC = 5.0;

// ---- Zone colours (also referenced from the Rules card) ---------
export const NURSERY_PAPER_TOP = "#FDF2F8";
export const KITCHEN_PAPER_TOP = "#FFFBEB";
export const BATHROOM_PAPER_TOP = "#E0F2FE";
export const BACKYARD_PAPER_TOP = "#FDE68A";

// ---- Germ-kind union — single source of truth -------------------
export type GermKind =
  | "dust-mite"
  | "drool-blob"
  | "lint-minion"
  | "crumb-creep"     // L4/L6 bouncing germ
  | "spill-slime"     // L5 splits into 2 mini-slimes on hit
  | "spill-mini"      // fragment from a spill-slime
  | "soap-scum"       // L7 fast horizontal skater
  | "mold-spore"      // L8 armored — 3 taps to crack the shell
  | "mutant-flea"     // L10 backyard — hops hard, 2 HP
  | "sneeze-cloud";   // L11 backyard — dodges the crosshair

// ---- Germ movement constants ------------------------------------
export const DUST_MITE_SPEED = 0.11;
export const DROOL_BLOB_SPEED = 0.16;
export const CRUMB_CREEP_SPEED = 0.22;
export const CRUMB_HOP_HEIGHT = 46;
export const CRUMB_HOP_PERIOD = 0.9;
export const SPILL_SLIME_SPEED = 0.13;
export const SPILL_MINI_SPEED = 0.26;
export const SPILL_BOB_AMP = 14;
export const SPILL_BOB_PERIOD = 1.2;
export const SOAP_SCUM_SPEED = 0.34;
export const MOLD_SPORE_SPEED = 0.09;
export const FLEA_SPEED = 0.28;
export const FLEA_HOP_HEIGHT = 68;
export const FLEA_HOP_PERIOD = 0.72;
export const FLEA_HP = 2;
export const SNEEZE_CLOUD_SPEED = 0.19;
export const SNEEZE_DODGE_TRIGGER_PX = 120;
export const SNEEZE_DODGE_DIST = 48;
export const SNEEZE_DODGE_SEC = 0.45;
export const SNEEZE_DODGE_COOLDOWN = 1.3;

// ---- Boss tunables ----------------------------------------------
export const BOSS_HP_L3 = 12;
export const BOSS_HP_L6 = 16;
export const BOSS_HP_L9 = 10;
export const BOSS_HP_L12 = 12;
export const BOSS_INHALE_SEC = 1.6;
export const BOSS_MINION_EVERY = 1.8;
export const SPILLS_HEAL_AFTER = 4.0;
export const REAPER_SHIELD_HP = 3;
export const REAPER_EXPOSED_SEC = 1.3;
export const REAPER_REFORM_SEC = 1.2;
export const FLU_EYES = 4;
export const FLU_EYE_REOPEN_SEC = 4.0;
export const FLU_CLOUD_SPAWN_EVERY = 0.8;
export const FLU_SHATTER_DMG = 4;
export const FLU_CLOUD_CHARGE_BONUS = 2;
export const FLU_HOMING_EVERY = 10;
export const FLU_HOMING_SPEED_FACTOR = 0.5;

// ---- HP + speed lookup helpers ----------------------------------
// Pure selectors so the spawn / damage branches don't have to
// duplicate the kind-to-tunable switchboard.
export function germSpeedFor(kind: GermKind): number {
  switch (kind) {
    case "crumb-creep":
      return CRUMB_CREEP_SPEED;
    case "spill-slime":
      return SPILL_SLIME_SPEED;
    case "soap-scum":
      return SOAP_SCUM_SPEED;
    case "mold-spore":
      return MOLD_SPORE_SPEED;
    case "mutant-flea":
      return FLEA_SPEED;
    case "sneeze-cloud":
      return SNEEZE_CLOUD_SPEED;
    case "drool-blob":
      return DROOL_BLOB_SPEED;
    case "spill-mini":
      return SPILL_MINI_SPEED;
    case "lint-minion":
      // Minions share the dust-mite cadence so L3 Dust Bunny King
      // doesn't blow its own rhythm with faster helpers.
      return DUST_MITE_SPEED;
    case "dust-mite":
    default:
      return DUST_MITE_SPEED;
  }
}

export function germHpFor(kind: GermKind): number {
  if (kind === "mold-spore") return 3;
  if (kind === "mutant-flea") return FLEA_HP;
  return 1;
}

// ---- Boss zone & fight helpers ----------------------------------
export type BossKind =
  | "dust-bunny-king"
  | "sir-spills"
  | "grime-reaper"
  | "lord-influenza";

export function bossHpFor(kind: BossKind): number {
  switch (kind) {
    case "dust-bunny-king":
      return BOSS_HP_L3;
    case "sir-spills":
      return BOSS_HP_L6;
    case "grime-reaper":
      return BOSS_HP_L9;
    case "lord-influenza":
      return BOSS_HP_L12;
  }
}

// Mid-HP colour ramp for Lord Influenza's crown. Pure function so
// renders are deterministic against hp and make test expectations
// obvious.
export function fluCrownColor(hp: number): string {
  if (hp > 8) return "#FBBF24"; // gold
  if (hp > 4) return "#F97316"; // orange
  return "#DC2626";             // red (near-KO)
}

// Shared tier colour for toy-block floor decor — reused from the
// non-backyard rooms so each block's colour stays stable across
// renders while still feeling playful.
export const TOY_BLOCK_COLORS = [
  "#FDE68A",
  "#BFDBFE",
  "#FCA5A5",
  "#A7F3D0",
  "#DDD6FE",
] as const;

// ---- Time util --------------------------------------------------
export function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}
