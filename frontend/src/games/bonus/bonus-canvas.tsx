// Baby Basha Germ — SALIHUB game 7 canvas.
// -----------------------------------------------------------------
// A toddler wielding a plush rattle climbs through household rooms
// smashing germs. On mobile there's no mouse cursor, so the MGC
// console drives everything:
//
//   • BANK (left/right) — slides a crosshair across the room floor.
//   • THROTTLE          — winds the rattle. Crossing a threshold
//                         triggers a BASH at the crosshair, then
//                         forces the throttle to cool back under
//                         the threshold before the next bash fires.
//   • PITCH (up/down)   — moves the toddler between platform tiers
//                         (L2 crib climb uses this; L1 Playmat is
//                         single-tier).
//
// Phase A ships L1-L3 (Nursery zone) fully playable, including the
// L3 Dust Bunny King boss. L4-L9 scaffold the same loop with the
// corresponding germ pool and a "coming in next release" banner so
// writers can taste the ladder shape without the full content.

import { useCallback, useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";
import { useBeeps } from "@/src/games/space/beeps";
import { useBBGSounds } from "./sounds";
import ThrottleFloorBrief from "@/src/games/common/throttle-floor-brief";
import { BBG_LEVELS, bbgLevel, bbgThrottleFloor } from "./levels";
import { recordRun } from "./highscores";
import BBGGameOverCard, {
  type BBGLevelStat,
  type BBGLocalRank,
  type BBGRecap,
} from "./game-over-card";
import ToyboxShop, {
  UPGRADES,
  type UpgradeKey,
  type UpgradeState,
} from "./toybox-shop";
import { MILESTONES, type MilestoneKey } from "./milestones";
import { readForgivenessFor, livesForMode } from "@/src/lib/forgiveness";

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

// Throttle crosses this → bash fires. Must drop back under to re-arm.
const BASH_TRIGGER = 0.80;
const BASH_REARM = 0.55;
// After a bash the rattle is on cooldown even if throttle is held.
const BASH_COOLDOWN_SEC = 0.22;
// Hit radius (in screen px) around the crosshair at which a germ
// counts as bashed.
const BASH_RADIUS = 46;
// Multiplier timer — a combo decays if the writer goes this long
// between bashes.
const COMBO_DECAY_SEC = 2.2;
// Score per germ at combo x1 (scales with multiplier).
const GERM_BASE_SCORE = 20;
// A sneeze hit from a germ docks a life and resets the combo.
const SNEEZE_INVULN_SEC = 1.0;

// L2 crib climb — vertical tiers the toddler can stand on.
const CRIB_TIERS = 3;

// L3 boss — inhale pause duration where the nose is vulnerable.
const BOSS_INHALE_SEC = 1.6;
// Interval between minion spawns while boss is "active" (non-inhale).
const BOSS_MINION_EVERY = 1.8;
// Damage required to K.O. the Dust Bunny King.
const BOSS_HP_L3 = 6;

// L6 Sir Spills-a-Lot — bash him directly for damage, but each hit
// also sheds a Crumb Creep. If that crumb survives long enough it
// flies back and heals him by 1 HP.
const BOSS_HP_L6 = 8;
const SPILLS_HEAL_AFTER = 4.0;      // seconds before crumb flies home

// L9 Grime Reaper — hides inside a soap bubble shield. The writer
// cracks the shield (SHIELD_HP taps), then has a short "exposed"
// window to bash his crown before the shield reforms.
const BOSS_HP_L9 = 10;
const REAPER_SHIELD_HP = 3;
const REAPER_EXPOSED_SEC = 2.4;
const REAPER_REFORM_SEC = 1.2;

// Naptime Rush — fills from bashes, triggers invincibility phase.
// Full meter = 60 germs bashed worth of charge. During Rush every
// germ on screen is auto-smashed and the writer scores at 3x combo
// for RUSH_DURATION_SEC seconds. The meter drains completely after.
const RUSH_CHARGE_PER_BASH = 1.0;        // regular germs
const RUSH_CHARGE_PER_BOSS_HIT = 3.0;    // boss hits charge faster
const RUSH_CHARGE_FULL = 60;
const RUSH_DURATION_SEC = 5.0;
const RUSH_MULTIPLIER = 3;
// Each auto-smash drops a shockwave burst at the germ's last
// position; renders as an expanding translucent ring that fades.
const SHOCKWAVE_LIFETIME_SEC = 0.55;
const SHOCKWAVE_MAX_RADIUS = 72;

// Combo milestones — climb the rattle-to-sippy-cup reward ladder.
// Full definitions live in ./milestones.ts so the debrief can share
// the same thresholds, emojis, labels and medal colours.

// Upgrade effects — derived from the current UpgradeState tier.
function bashDamage(tier: number): number {
  return 1 + tier;                   // tier 0 = 1 dmg, tier 3 = 4 dmg
}
function bashRadiusBonus(tier: number): number {
  return tier * 10;                  // +10px per tier
}
function comboDecayFor(tier: number): number {
  return COMBO_DECAY_SEC + tier * 0.8;
}

// Germ walking speed on L1 (x/sec, normalised 0..1 lateral).
const DUST_MITE_SPEED = 0.11;
const DROOL_BLOB_SPEED = 0.16;
// Kitchen zone germ speeds.
const CRUMB_CREEP_SPEED = 0.22;     // bouncy, fast
const SPILL_SLIME_SPEED = 0.13;     // slow but splits when hit
const SPILL_MINI_SPEED = 0.26;      // the fragments are fast

// Bathroom zone germ speeds.
const SOAP_SCUM_SPEED = 0.34;       // very fast skater — lead your aim
const MOLD_SPORE_SPEED = 0.09;      // slow but armored (3 HP shell)

// L5 spill-slime vertical bob amplitude + period
const SPILL_BOB_AMP = 14;
const SPILL_BOB_PERIOD = 1.2;

// L4 crumb-creep bounce arc
const CRUMB_HOP_HEIGHT = 46;
const CRUMB_HOP_PERIOD = 0.9;

// Minimum germ spawn interval scales down with level.
function germSpawnInterval(level: number): number {
  return Math.max(0.5, 1.9 - (level - 1) * 0.15);
}

type GermKind =
  | "dust-mite"
  | "drool-blob"
  | "lint-minion"
  | "crumb-creep"     // L4/L6 bouncing germ
  | "spill-slime"     // L5 splits into 2 mini-slimes on hit
  | "spill-mini"      // fragment from a spill-slime
  | "soap-scum"       // L7 fast horizontal skater
  | "mold-spore";     // L8 armored — 3 taps to crack the shell

type Germ = {
  id: number;
  // Position in screen coords (so the hit test matches crosshair px).
  x: number;
  y: number;
  // Lateral speed (px/sec).
  vx: number;
  // Which crib tier (0..CRIB_TIERS-1); L1 germs live on tier 0.
  tier: number;
  kind: GermKind;
  // 1-click germs die at hp 0; boss minions / armoured mold take
  // more taps.
  hp: number;
  maxHp: number;
  // Age in seconds — drives vertical bounce animations for the
  // Kitchen germs so the renderer doesn't need its own ref clock.
  age: number;
  // Base y position (used to anchor bob/hop motion around).
  baseY: number;
  // L6 Sir-Spills minions have a "heal timer" — if they survive this
  // long they return to the boss and heal him by 1 HP.
  healTimer?: number;
};

type BossState = {
  hp: number;
  // Elapsed in current phase (sec).
  phase: "roaming" | "inhaling" | "shielded" | "exposed" | "reforming";
  phaseElapsed: number;
  // Boss position (screen px) — bounces across the top of the room.
  x: number;
  vx: number;
  // L9 Grime Reaper — current shield HP. Null for bosses that
  // don't use a shield phase.
  shieldHp?: number;
};

type Props = { state: MGCControlState | null };

export default function BBGCanvas({ state }: Props) {
  const mgc = useMGC();
  const mgcRef = useRef(mgc);
  mgcRef.current = mgc;
  const beeps = useBeeps();
  const bbgSfx = useBBGSounds();
  // Interval accumulator for the giggle chain during Naptime Rush —
  // kicks off one `hee-hee-hee` burst roughly every 0.9 s of fever.
  const giggleEveryRef = useRef(0);

  const stateRef = useRef<MGCControlState | null>(state);
  stateRef.current = state;

  // --- Game refs (never trigger re-render) ----------------------- //
  const levelRef = useRef(1);
  const levelElapsedRef = useRef(0);
  const scoreRef = useRef(0);
  const germsBashedRef = useRef(0);
  const germsThisLevelRef = useRef(0);
  const comboRef = useRef(1);        // multiplier
  const maxComboRef = useRef(1);
  const comboTimerRef = useRef(0);   // sec since last bash
  const bashReadyRef = useRef(true); // throttle has re-crossed BASH_REARM
  const bashCooldownRef = useRef(0); // sec remaining
  const invulnUntilRef = useRef(0);  // elapsed-sec gate for sneeze damage
  const germsRef = useRef<Germ[]>([]);
  const germSpawnTimerRef = useRef(0);
  const nextGermIdRef = useRef(1);
  const bossRef = useRef<BossState | null>(null);
  const livesRef = useRef(3);
  const maxLivesRef = useRef(3);
  const runStartMsRef = useRef<number | null>(null);
  const gameOverReasonRef = useRef<string | null>(null);
  const toddlerTierRef = useRef(0); // which crib tier (L2) the baby is on

  // Per-level stats for the debrief.
  const statsRef = useRef<Map<number, BBGLevelStat>>(new Map());
  const levelScoreStartRef = useRef<Map<number, number>>(new Map());

  // Upgrades (persist for the run).
  const upgradesRef = useRef<UpgradeState>({
    rattle: 0,
    shockwave: 0,
    diaper: 0,
    aura: 0,
  });
  const [, setUpgradeTick] = useState(0);
  const [shopOpen, setShopOpen] = useState(false);
  const shopPendingLevelRef = useRef<number | null>(null);

  // Naptime Rush meter.
  const rushChargeRef = useRef(0);          // 0..RUSH_CHARGE_FULL
  const rushActiveRef = useRef(false);
  const rushElapsedRef = useRef(0);

  // Transient shockwave bursts spawned during Naptime Rush. Each
  // expands + fades over SHOCKWAVE_LIFETIME_SEC. Also used for
  // combo-milestone celebrations so the writer sees a big ring the
  // moment they hit x5 / x8 / x10.
  type Shockwave = {
    id: number;
    x: number;
    y: number;
    age: number;              // 0..1 normalised against lifetime
    color: string;
  };
  const shockwavesRef = useRef<Shockwave[]>([]);
  const nextShockwaveIdRef = useRef(1);

  // Combo-milestone claims — each fires once per run.
  const milestonesHitRef = useRef<Set<MilestoneKey>>(new Set());

  // Pulse animation for the Rush meter hint — kept running on a
  // continuous loop; the pulse View is only mounted when the meter
  // is ≥75% charged and the Rush isn't already active, so the
  // Animated.Value cost stays tiny when nothing is happening.
  const rushPulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(rushPulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(rushPulse, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [rushPulse]);

  // --- Pre-launch brief gate ------------------------------------- //
  const briefingPendingRef = useRef(true);
  const [briefingPending, setBriefingPending] = useState(true);

  // --- UI state (minimal — render driver only) ------------------- //
  const [, setTick] = useState(0);
  const [brief, setBrief] = useState<string | null>(null);
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  const [recap, setRecap] = useState<BBGRecap | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const ts = () =>
    typeof performance !== "undefined" ? performance.now() : Date.now();

  // --- Lives / forgiveness --------------------------------------- //
  useEffect(() => {
    let alive = true;
    void readForgivenessFor("bonus").then((mode) => {
      if (!alive) return;
      const lv = livesForMode(mode);
      maxLivesRef.current = lv;
      livesRef.current = lv;
      mgcRef.current.setHud({ score: 0, lives: lv });
    });
    return () => {
      alive = false;
    };
  }, []);

  const touchStat = useCallback(
    (n: number, mutate: (s: BBGLevelStat) => void) => {
      const m = statsRef.current;
      const prev = m.get(n) ?? {
        level: n,
        score: 0,
        germsBashed: 0,
        reached: bbgLevel(n).name,
      };
      mutate(prev);
      m.set(n, prev);
    },
    [],
  );

  // Spawn a shockwave burst at (x, y). Keeps the list bounded so the
  // Rush auto-smash can't flood the renderer.
  const spawnShockwave = useCallback((x: number, y: number, color: string) => {
    const list = shockwavesRef.current;
    if (list.length > 24) list.shift();
    list.push({
      id: nextShockwaveIdRef.current++,
      x,
      y,
      age: 0,
      color,
    });
  }, []);

  // Check the current combo against milestone thresholds. Each fires
  // exactly once per run — award bonus points, flash a celebratory
  // shockwave at the toddler, and show a brief banner.
  const checkMilestones = useCallback(
    (combo: number) => {
      for (const m of MILESTONES) {
        if (combo < m.threshold) continue;
        if (milestonesHitRef.current.has(m.key)) continue;
        milestonesHitRef.current.add(m.key);
        scoreRef.current += m.bonus;
        touchStat(levelRef.current, (st) => (st.score += m.bonus));
        // Big shockwave ring + banner.
        spawnShockwave(box.w / 2, box.h * 0.82, m.color);
        setBrief(`${m.emoji} ${m.label.toUpperCase()} · +${m.bonus}`);
        setTimeout(() => setBrief(null), 1800);
        bbgSfx.play("cleanse");
      }
    },
    [box.w, box.h, bbgSfx, spawnShockwave, touchStat],
  );

  // --- Reset / replay -------------------------------------------- //
  const resetRun = useCallback(() => {
    levelRef.current = 1;
    levelElapsedRef.current = 0;
    scoreRef.current = 0;
    germsBashedRef.current = 0;
    germsThisLevelRef.current = 0;
    comboRef.current = 1;
    maxComboRef.current = 1;
    comboTimerRef.current = 0;
    bashReadyRef.current = true;
    bashCooldownRef.current = 0;
    invulnUntilRef.current = 0;
    germsRef.current = [];
    germSpawnTimerRef.current = 0;
    nextGermIdRef.current = 1;
    bossRef.current = null;
    livesRef.current = maxLivesRef.current;
    toddlerTierRef.current = 0;
    statsRef.current = new Map();
    levelScoreStartRef.current = new Map();
    upgradesRef.current = { rattle: 0, shockwave: 0, diaper: 0, aura: 0 };
    setShopOpen(false);
    shopPendingLevelRef.current = null;
    rushChargeRef.current = 0;
    rushActiveRef.current = false;
    rushElapsedRef.current = 0;
    shockwavesRef.current = [];
    nextShockwaveIdRef.current = 1;
    milestonesHitRef.current = new Set();
    runStartMsRef.current = null;
    gameOverReasonRef.current = null;
    setGameOverReason(null);
    setRecap(null);
    setBrief(bbgLevel(1).intro);
    mgcRef.current.setHud({ score: 0, lives: livesRef.current });
    mgcRef.current.setLevel(1);
  }, []);

  useEffect(() => {
    resetRun();
    const t = setTimeout(() => setBrief(null), 3500);
    return () => clearTimeout(t);
  }, [resetRun]);

  // --- End run --------------------------------------------------- //
  const endRun = useCallback(
    async (reason: string) => {
      if (gameOverReasonRef.current) return;
      gameOverReasonRef.current = reason;
      setGameOverReason(reason);
      const totalMs =
        runStartMsRef.current !== null ? ts() - runStartMsRef.current : 0;
      const stats = Array.from(statsRef.current.values()).sort(
        (a, b) => a.level - b.level,
      );
      const milestones = Array.from(milestonesHitRef.current);
      beeps.play("alert");
      try {
        const rankResp = await recordRun({
          score: Math.round(scoreRef.current),
          maxLevel: levelRef.current,
          germsBashed: germsBashedRef.current,
          maxCombo: maxComboRef.current,
          totalRunMs: totalMs,
          reason,
        });
        const rank: BBGLocalRank | null = rankResp
          ? {
              slot: rankResp.slot,
              isNewRecord: rankResp.isNewRecord,
              previousBest: rankResp.previousBest?.score ?? null,
            }
          : null;
        setRecap({
          stats,
          finalScore: Math.round(scoreRef.current),
          maxLevel: levelRef.current,
          germsBashed: germsBashedRef.current,
          maxCombo: maxComboRef.current,
          totalRunMs: totalMs,
          rank,
          milestones,
        });
      } catch {
        setRecap({
          stats,
          finalScore: Math.round(scoreRef.current),
          maxLevel: levelRef.current,
          germsBashed: germsBashedRef.current,
          maxCombo: maxComboRef.current,
          totalRunMs: totalMs,
          rank: null,
          milestones,
        });
      }
    },
    [beeps],
  );

  // --- Advance level --------------------------------------------- //
  const advanceLevel = useCallback(() => {
    const prev = levelRef.current;
    // Stop at the last *unlocked* level — Backyard zone (L10-L12)
    // ships as a locked upgrade tier until the content lands.
    const nextLevel = prev + 1;
    const nextSpec =
      nextLevel <= BBG_LEVELS.length ? BBG_LEVELS[nextLevel - 1] : null;
    if (!nextSpec || nextSpec.locked) {
      void endRun(
        prev >= BBG_LEVELS.length
          ? "You cleaned the whole house. Rattle on."
          : "You cleared every open room. Backyard is locked for now.",
      );
      return;
    }
    // Open the Toybox Shop between every level. The game loop pauses
    // naturally because the shop short-circuits runTick (see loop).
    shopPendingLevelRef.current = prev;
    setShopOpen(true);
  }, [endRun]);

  // Advance after the writer taps "Next Room" in the shop.
  const continueFromShop = useCallback(() => {
    const prev = shopPendingLevelRef.current ?? levelRef.current;
    const next = prev + 1;
    levelRef.current = next;
    levelElapsedRef.current = 0;
    germsThisLevelRef.current = 0;
    germsRef.current = [];
    germSpawnTimerRef.current = 0;
    bossRef.current = null;
    toddlerTierRef.current = 0;
    mgcRef.current.setLevel(next);
    setBrief(bbgLevel(next).intro);
    setTimeout(() => setBrief(null), 3200);
    levelScoreStartRef.current.set(next, scoreRef.current);
    shopPendingLevelRef.current = null;
    setShopOpen(false);
  }, []);

  // Buy an upgrade — deducts cost from running score and bumps tier.
  const buyUpgrade = useCallback((key: UpgradeKey) => {
    const def = UPGRADES.find((u) => u.key === key);
    if (!def) return;
    const tier = upgradesRef.current[key];
    if (tier >= def.costs.length) return;
    const cost = def.costs[tier];
    if (scoreRef.current < cost) return;
    scoreRef.current -= cost;
    upgradesRef.current = {
      ...upgradesRef.current,
      [key]: tier + 1,
    };
    setUpgradeTick((n) => n + 1);
    beeps.play("chime");
  }, [beeps]);

  // --- Game loop ------------------------------------------------- //
  useEffect(() => {
    let raf = 0;
    let last = ts();
    const tick = () => {
      const now = ts();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (
        !gameOverReasonRef.current &&
        !briefingPendingRef.current &&
        !shopOpen &&
        box.w > 0 &&
        box.h > 0
      ) {
        if (runStartMsRef.current === null) runStartMsRef.current = now;
        runTick(dt);
      }
      setTick((n) => (n + 1) % 1_000_000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box.w, box.h, shopOpen]);

  const runTick = (dt: number) => {
    const s = stateRef.current;
    if (!s) return;
    const n = levelRef.current;
    const spec = bbgLevel(n);
    levelElapsedRef.current += dt;
    comboTimerRef.current += dt;
    const decayMs = comboDecayFor(upgradesRef.current.aura);
    if (comboTimerRef.current > decayMs && comboRef.current > 1) {
      comboRef.current = 1;
    }

    // --- Naptime Rush fever mode --- //
    if (rushActiveRef.current) {
      rushElapsedRef.current += dt;
      // Giggle chain — fire a short "hee-hee-hee" every ~0.9s.
      giggleEveryRef.current -= dt;
      if (giggleEveryRef.current <= 0) {
        giggleEveryRef.current = 0.9;
        bbgSfx.play("giggle");
      }
      // Auto-smash every germ on screen — one per frame is enough
      // for a mobile room count, and the visual chain reads as a
      // "cleanse wave" sweeping away everything.
      if (germsRef.current.length > 0) {
        const victim = germsRef.current[0];
        germsRef.current = germsRef.current.slice(1);
        germsBashedRef.current += 1;
        germsThisLevelRef.current += 1;
        scoreRef.current += GERM_BASE_SCORE * RUSH_MULTIPLIER;
        touchStat(n, (st) => {
          st.score += GERM_BASE_SCORE * RUSH_MULTIPLIER;
          st.germsBashed += 1;
        });
        // Rainbow-ish pink/amber shockwave bursts — NAPTIME palette.
        spawnShockwave(
          victim.x,
          victim.y,
          Math.random() < 0.5 ? "#F472B6" : "#FBBF24",
        );
      }
      if (rushElapsedRef.current >= RUSH_DURATION_SEC) {
        rushActiveRef.current = false;
        rushElapsedRef.current = 0;
        rushChargeRef.current = 0;
        setBrief("NAPTIME OVER");
        setTimeout(() => setBrief(null), 1200);
      }
    } else if (rushChargeRef.current >= RUSH_CHARGE_FULL) {
      // Auto-trigger when the meter fills — pure reward phase, no
      // extra tap needed. Resets any damage window so invuln sticks.
      rushActiveRef.current = true;
      rushElapsedRef.current = 0;
      invulnUntilRef.current = levelElapsedRef.current + RUSH_DURATION_SEC;
      setBrief("NAPTIME RUSH · x3 · invincible!");
      setTimeout(() => setBrief(null), 2200);
      bbgSfx.play("cleanse");
      giggleEveryRef.current = 0.3;
    }

    // --- Shockwave burst decay --- //
    if (shockwavesRef.current.length > 0) {
      const alive: Shockwave[] = [];
      for (const sw of shockwavesRef.current) {
        sw.age += dt / SHOCKWAVE_LIFETIME_SEC;
        if (sw.age < 1) alive.push(sw);
      }
      shockwavesRef.current = alive;
    }

    // --- Throttle floor + bash arming --- //
    // (The rattle is ALWAYS moving — mirrors the other games' rule.)
    const floor = bbgThrottleFloor(n);
    const effectiveThrottle = Math.max(floor, s.throttle);
    bashCooldownRef.current = Math.max(0, bashCooldownRef.current - dt);
    if (effectiveThrottle < BASH_REARM) bashReadyRef.current = true;
    const canBash =
      bashReadyRef.current &&
      bashCooldownRef.current <= 0 &&
      effectiveThrottle >= BASH_TRIGGER;
    if (canBash) {
      bashReadyRef.current = false;
      bashCooldownRef.current = BASH_COOLDOWN_SEC;
      doBash(s, spec);
    }

    // --- Pitch → toddler tier (L2+) --- //
    if (n === 2) {
      const rawTier = Math.round(((1 - s.pitch) / 2) * (CRIB_TIERS - 1) + ((s.pitch + 1) / 2) * 0);
      // simpler: map pitch (-1..1) to tier (0..CRIB_TIERS-1), pitch up = higher tier
      const t01 = (s.pitch + 1) / 2; // 0..1
      toddlerTierRef.current = Math.min(
        CRIB_TIERS - 1,
        Math.max(0, Math.round(t01 * (CRIB_TIERS - 1))),
      );
      void rawTier; // unused helper
    }

    // --- Spawn germs or run boss --- //
    if (spec.boss) {
      runBossTick(dt, spec.boss);
    } else {
      germSpawnTimerRef.current -= dt;
      if (germSpawnTimerRef.current <= 0) {
        germSpawnTimerRef.current = germSpawnInterval(n);
        spawnGerm(n);
      }
      // Advance germs
      const alive: Germ[] = [];
      for (const g of germsRef.current) {
        g.age += dt;
        g.x += g.vx * dt;
        if (g.x < -30) g.x = box.w + 20;
        if (g.x > box.w + 30) g.x = -20;
        // Kitchen motion: crumbs hop in an arc, slimes bob vertically.
        if (g.kind === "crumb-creep") {
          const t01 = (g.age % CRUMB_HOP_PERIOD) / CRUMB_HOP_PERIOD;
          g.y = g.baseY - Math.sin(t01 * Math.PI) * CRUMB_HOP_HEIGHT;
        } else if (g.kind === "spill-slime") {
          g.y =
            g.baseY +
            Math.sin((g.age / SPILL_BOB_PERIOD) * Math.PI * 2) * SPILL_BOB_AMP;
        }
        alive.push(g);
      }
      germsRef.current = alive;
    }

    // --- Level clear check --- //
    if (!spec.boss && germsThisLevelRef.current >= spec.germTarget) {
      scoreRef.current += spec.clearBonus;
      setBrief(`ROOM CLEAN · +${spec.clearBonus}`);
      touchStat(n, (st) => (st.score += spec.clearBonus));
      beeps.play("chime");
      setTimeout(() => setBrief(null), 1800);
      advanceLevel();
      return;
    }

    // --- Timeout fail --- //
    if (levelElapsedRef.current >= spec.maxDurationSec) {
      void endRun(
        `${spec.name} ran out the clock. The germs won this round.`,
      );
      return;
    }

    // --- Sneeze damage from near-miss germs --- //
    const nowSec = levelElapsedRef.current;
    if (nowSec > invulnUntilRef.current) {
      // Baby position is centre of lower third.
      const bx = box.w / 2;
      const by = box.h * 0.82;
      for (const g of germsRef.current) {
        const dx = g.x - bx;
        const dy = g.y - by;
        if (dx * dx + dy * dy < 36 * 36) {
          takeSneeze();
          break;
        }
      }
    }

    // Publish HUD
    mgcRef.current.setHud({
      score: Math.max(0, Math.round(scoreRef.current)),
      lives: livesRef.current,
    });
  };

  const spawnGerm = (level: number) => {
    const w = box.w;
    const h = box.h;
    const spec = bbgLevel(level);
    const fromLeft = Math.random() < 0.5;
    // L1 single-tier floor; L2 crib has 3 tiers; others single-tier
    // with varying y positions baked per kind.
    let tier = 0;
    if (level === 2) tier = Math.floor(Math.random() * CRIB_TIERS);
    const yByTier = [h * 0.78, h * 0.58, h * 0.38];
    const y = level === 2 ? yByTier[tier] : h * 0.78;

    // Zone-specific germ kinds.
    let kind: GermKind;
    if (spec.zone === "nursery") {
      kind = level === 2 ? "drool-blob" : "dust-mite";
    } else if (spec.zone === "kitchen") {
      // L4 = pure crumb-creep, L5 = mix of crumb + spill-slime.
      if (level === 4) {
        kind = "crumb-creep";
      } else {
        // L5 — spill slimes are rarer but worth more; crumbs fill the
        // room so the writer practises their double-tap pacing.
        kind = Math.random() < 0.35 ? "spill-slime" : "crumb-creep";
      }
    } else {
      // Bathroom (L7-L9).
      if (level === 7) {
        // Pure soap scum skaters — speed-aiming practice.
        kind = "soap-scum";
      } else {
        // L8 — half mold spores (armored, 3 taps) + half fast scum.
        kind = Math.random() < 0.55 ? "mold-spore" : "soap-scum";
      }
    }

    const speed =
      kind === "crumb-creep"
        ? CRUMB_CREEP_SPEED
        : kind === "spill-slime"
        ? SPILL_SLIME_SPEED
        : kind === "soap-scum"
        ? SOAP_SCUM_SPEED
        : kind === "mold-spore"
        ? MOLD_SPORE_SPEED
        : kind === "drool-blob"
        ? DROOL_BLOB_SPEED
        : DUST_MITE_SPEED;
    const vx = speed * w * (fromLeft ? 1 : -1);
    const hp = kind === "mold-spore" ? 3 : 1;
    germsRef.current.push({
      id: nextGermIdRef.current++,
      x: fromLeft ? -20 : w + 20,
      y,
      vx,
      tier,
      kind,
      hp,
      maxHp: hp,
      age: 0,
      baseY: y,
    });
  };

  // Spawn two mini-slime fragments at the given position. Used when
  // a Spill Slime is bashed on L5 — the writer must chase the splits.
  const spawnSpillMinis = (atX: number, atY: number) => {
    const w = box.w;
    const vx1 = SPILL_MINI_SPEED * w * 1;
    const vx2 = SPILL_MINI_SPEED * w * -1;
    germsRef.current.push({
      id: nextGermIdRef.current++,
      x: atX,
      y: atY,
      vx: vx1,
      tier: 0,
      kind: "spill-mini",
      hp: 1,
      maxHp: 1,
      age: 0,
      baseY: atY,
    });
    germsRef.current.push({
      id: nextGermIdRef.current++,
      x: atX,
      y: atY,
      vx: vx2,
      tier: 0,
      kind: "spill-mini",
      hp: 1,
      maxHp: 1,
      age: 0,
      baseY: atY,
    });
  };

  // Apply 1 point of damage to the current boss; handle K.O.,
  // score bonus and advance. Isolated so both the inhale-window
  // (Dust Bunny King) and always-on (Sir Spills) hit paths share
  // the same side-effects.
  const damageBoss = (
    boss: BossState,
    spec: ReturnType<typeof bbgLevel>,
  ) => {
    boss.hp -= 1;
    scoreRef.current += 120 * comboRef.current;
    touchStat(spec.n, (st) => (st.score += 120 * comboRef.current));
    rushChargeRef.current = Math.min(
      RUSH_CHARGE_FULL,
      rushChargeRef.current + RUSH_CHARGE_PER_BOSS_HIT,
    );
    beeps.play("chime");
    if (boss.hp <= 0) {
      scoreRef.current += spec.clearBonus;
      touchStat(spec.n, (st) => (st.score += spec.clearBonus));
      setBrief(`BOSS DOWN · +${spec.clearBonus}`);
      setTimeout(() => setBrief(null), 2000);
      advanceLevel();
    }
  };

  const doBash = (s: MGCControlState, spec: ReturnType<typeof bbgLevel>) => {
    // During Naptime Rush, bashes are automatic from the loop — any
    // throttle trigger here is cosmetic. Still play the squeaky.
    if (rushActiveRef.current) {
      bbgSfx.play("squeak");
      return;
    }
    // Crosshair is driven by BANK: -1 left, +1 right, mapped to screen.
    const cx = box.w * ((s.bank + 1) / 2);
    const cy = box.h * 0.82; // bash hits at floor height
    const dmg = bashDamage(upgradesRef.current.rattle);
    const radius = BASH_RADIUS + bashRadiusBonus(upgradesRef.current.shockwave);
    bbgSfx.play("squeak");
    if (spec.boss && bossRef.current) {
      // Boss hit logic
      const boss = bossRef.current;
      let hitSomething = false;

      // Try minions first — hop-tolerant hit test so crumbs mid-arc
      // still count as hits.
      for (const g of germsRef.current) {
        const dx = g.x - cx;
        const dy = g.y - cy;
        const horiz = Math.abs(dx);
        const vert = Math.max(0, Math.abs(dy) - 60);
        if (horiz < BASH_RADIUS && vert < BASH_RADIUS) {
          g.hp -= 1;
          if (g.hp <= 0) {
            germsBashedRef.current += 1;
            germsThisLevelRef.current += 1;
            awardGerm(spec.n, 1);
            hitSomething = true;
          }
        }
      }
      germsRef.current = germsRef.current.filter((g) => g.hp > 0);

      // Boss-body hit tests differ per boss.
      if (spec.boss === "dust-bunny-king") {
        // Nose only — and only during the inhale window.
        if (boss.phase === "inhaling") {
          const dx = boss.x - cx;
          const bossY = box.h * 0.32;
          const dy = bossY - cy;
          if (dx * dx + dy * dy < (BASH_RADIUS + 20) * (BASH_RADIUS + 20)) {
            damageBoss(boss, spec);
            hitSomething = true;
          }
        }
      } else if (spec.boss === "sir-spills") {
        // Always damageable, but each hit sheds a Crumb Creep.
        const dx = boss.x - cx;
        const bossY = box.h * 0.32;
        const dy = bossY - cy;
        const horiz = Math.abs(dx);
        const vert = Math.max(0, Math.abs(dy) - 50);
        if (horiz < BASH_RADIUS + 20 && vert < BASH_RADIUS + 20) {
          damageBoss(boss, spec);
          // Shed a crumb creep that WILL fly back to heal if not
          // killed. Spawn to the side so the writer can see it leave.
          const side = Math.random() < 0.5 ? -1 : 1;
          germsRef.current.push({
            id: nextGermIdRef.current++,
            x: boss.x + side * 20,
            y: box.h * 0.55,
            vx: side * box.w * 0.24,
            tier: 0,
            kind: "crumb-creep",
            hp: 1,
            maxHp: 1,
            age: 0,
            baseY: box.h * 0.55,
            healTimer: 0,
          });
          hitSomething = true;
        }
      } else if (spec.boss === "grime-reaper") {
        // Bubble shield ball sits around the reaper. Taps on the ball
        // crack the shield; once shield HP hits 0 the boss "exposes"
        // and the crown is damageable for REAPER_EXPOSED_SEC seconds.
        const dx = boss.x - cx;
        const bossY = box.h * 0.32;
        const dy = bossY - cy;
        const horiz = Math.abs(dx);
        const vert = Math.max(0, Math.abs(dy) - 60);
        if (horiz < BASH_RADIUS + 20 && vert < BASH_RADIUS + 20) {
          if (boss.phase === "exposed") {
            damageBoss(boss, spec);
          } else if (boss.phase === "shielded") {
            // Crack the shield
            boss.shieldHp = Math.max(0, (boss.shieldHp ?? 0) - 1);
            beeps.play("blip");
            if (boss.shieldHp <= 0) {
              boss.phase = "exposed";
              boss.phaseElapsed = 0;
              setBrief("SHIELD CRACKED · crown exposed!");
              setTimeout(() => setBrief(null), 1600);
            }
          }
          hitSomething = true;
        }
      } else {
        // inhale-style tap as a hit so the level is still clearable.
        if (boss.phase === "inhaling") {
          const dx = boss.x - cx;
          const bossY = box.h * 0.32;
          const dy = bossY - cy;
          if (dx * dx + dy * dy < (BASH_RADIUS + 20) * (BASH_RADIUS + 20)) {
            damageBoss(boss, spec);
            hitSomething = true;
          }
        }
      }

      if (hitSomething) {
        comboRef.current = Math.min(10, comboRef.current + 1);
        maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
        comboTimerRef.current = 0;
        checkMilestones(comboRef.current);
      } else {
        // whiff: combo drops a notch after a clear miss
        comboRef.current = 1;
      }
      return;
    }

    // Standard level — look for a germ under the crosshair. Kitchen
    // germs (crumb-creeps, spill-slimes) bob/hop vertically, so the
    // hit test allows ~60px of vertical slack while keeping lateral
    // aiming precise: horiz < radius and vert < radius beyond the
    // slack band.
    let hit: Germ | null = null;
    let bestScore = radius * radius + 1;
    for (const g of germsRef.current) {
      const dx = g.x - cx;
      const dy = g.y - cy;
      const horiz = Math.abs(dx);
      const vert = Math.max(0, Math.abs(dy) - 60);
      if (horiz >= radius || vert >= radius) continue;
      const score = horiz * horiz + vert * vert;
      if (score < bestScore) {
        bestScore = score;
        hit = g;
      }
    }
    if (hit) {
      const target = hit;
      target.hp -= dmg;
      if (target.hp <= 0) {
        // Spill-slime splits into two mini-slimes BEFORE it's cleared
        // from the field. Minis are themselves 1-hp 1-click kills.
        if (target.kind === "spill-slime") {
          spawnSpillMinis(target.x, target.y);
        }
        germsRef.current = germsRef.current.filter((g) => g !== target);
        germsBashedRef.current += 1;
        germsThisLevelRef.current += 1;
        awardGerm(spec.n, 1);
        rushChargeRef.current = Math.min(
          RUSH_CHARGE_FULL,
          rushChargeRef.current + RUSH_CHARGE_PER_BASH,
        );
      }
      comboRef.current = Math.min(10, comboRef.current + 1);
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      comboTimerRef.current = 0;
      checkMilestones(comboRef.current);
    } else {
      // miss resets combo but doesn't dock lives
      comboRef.current = 1;
    }
  };

  const awardGerm = (level: number, count: number) => {
    const award = GERM_BASE_SCORE * comboRef.current * count;
    scoreRef.current += award;
    touchStat(level, (st) => {
      st.score += award;
      st.germsBashed += count;
    });
  };

  const runBossTick = (
    dt: number,
    kind: NonNullable<ReturnType<typeof bbgLevel>["boss"]>,
  ) => {
    if (!bossRef.current) {
      bossRef.current = {
        hp:
          kind === "dust-bunny-king"
            ? BOSS_HP_L3
            : kind === "sir-spills"
            ? BOSS_HP_L6
            : kind === "grime-reaper"
            ? BOSS_HP_L9
            : 10,
        phase: kind === "grime-reaper" ? "shielded" : "roaming",
        phaseElapsed: 0,
        x: box.w * 0.5,
        vx: box.w * (kind === "sir-spills" ? 0.08 : 0.18),
        shieldHp: kind === "grime-reaper" ? REAPER_SHIELD_HP : undefined,
      };
    }
    const boss = bossRef.current;
    boss.phaseElapsed += dt;

    // Dust Bunny King (L3) — roaming + inhaling cycle. Nose vulnerable
    // only during the inhale window.
    if (kind === "dust-bunny-king") {
      if (boss.phase === "roaming") {
        boss.x += boss.vx * dt;
        if (boss.x < box.w * 0.15) {
          boss.x = box.w * 0.15;
          boss.vx = Math.abs(boss.vx);
        }
        if (boss.x > box.w * 0.85) {
          boss.x = box.w * 0.85;
          boss.vx = -Math.abs(boss.vx);
        }
        // Spawn lint minions
        germSpawnTimerRef.current -= dt;
        if (germSpawnTimerRef.current <= 0) {
          germSpawnTimerRef.current = BOSS_MINION_EVERY;
          germsRef.current.push({
            id: nextGermIdRef.current++,
            x: boss.x,
            y: box.h * 0.6,
            vx: (Math.random() < 0.5 ? -1 : 1) * box.w * 0.22,
            tier: 0,
            kind: "lint-minion",
            hp: 1,
            maxHp: 1,
            age: 0,
            baseY: box.h * 0.6,
          });
        }
        // Advance minions
        for (const g of germsRef.current) {
          g.age += dt;
          g.x += g.vx * dt;
        }
        germsRef.current = germsRef.current.filter(
          (g) => g.x > -30 && g.x < box.w + 30,
        );
        if (boss.phaseElapsed > 3.5) {
          boss.phase = "inhaling";
          boss.phaseElapsed = 0;
        }
      } else {
        if (boss.phaseElapsed > BOSS_INHALE_SEC) {
          boss.phase = "roaming";
          boss.phaseElapsed = 0;
        }
      }
      return;
    }

    // Sir Spills-a-Lot (L6) — always vulnerable, but each hit sheds a
    // Crumb Creep minion that will fly BACK to him and heal 1 HP if
    // not killed within ~4 seconds. Also drifts across the kitchen
    // island slowly, so the crosshair has to track him.
    if (kind === "sir-spills") {
      boss.x += boss.vx * dt;
      if (boss.x < box.w * 0.18) {
        boss.x = box.w * 0.18;
        boss.vx = Math.abs(boss.vx);
      }
      if (boss.x > box.w * 0.82) {
        boss.x = box.w * 0.82;
        boss.vx = -Math.abs(boss.vx);
      }
      const bossY = box.h * 0.32;
      // Advance / heal crumb minions
      const survivors: Germ[] = [];
      for (const g of germsRef.current) {
        g.age += dt;
        // Crumb Creep hop arc
        if (g.kind === "crumb-creep") {
          const t01 = (g.age % CRUMB_HOP_PERIOD) / CRUMB_HOP_PERIOD;
          g.y = g.baseY - Math.sin(t01 * Math.PI) * CRUMB_HOP_HEIGHT;
          g.healTimer = (g.healTimer ?? 0) + dt;
          if (g.healTimer >= SPILLS_HEAL_AFTER) {
            // Fly back to Sir Spills — direct line toward his body.
            const dx = boss.x - g.x;
            const dy = bossY - g.y;
            const mag = Math.max(1, Math.hypot(dx, dy));
            g.x += (dx / mag) * box.w * 0.6 * dt;
            g.y += (dy / mag) * box.h * 0.6 * dt;
            if (mag < 40) {
              // Reabsorbed → heal boss and remove crumb.
              boss.hp = Math.min(BOSS_HP_L6, boss.hp + 1);
              setBrief("REABSORBED · boss healed");
              setTimeout(() => setBrief(null), 1200);
              continue;
            }
          }
        } else {
          g.x += g.vx * dt;
        }
        if (g.x > -30 && g.x < box.w + 30) survivors.push(g);
      }
      germsRef.current = survivors;
      return;
    }

    // Grime Reaper (L9) — hides inside a soap bubble. Shield must be
    // cracked (REAPER_SHIELD_HP taps) to enter the "exposed" window
    // during which the crown is damageable. After the window the
    // shield reforms and the writer starts over.
    if (kind === "grime-reaper") {
      boss.x += boss.vx * dt;
      if (boss.x < box.w * 0.18) {
        boss.x = box.w * 0.18;
        boss.vx = Math.abs(boss.vx);
      }
      if (boss.x > box.w * 0.82) {
        boss.x = box.w * 0.82;
        boss.vx = -Math.abs(boss.vx);
      }
      if (boss.phase === "exposed") {
        if (boss.phaseElapsed > REAPER_EXPOSED_SEC) {
          boss.phase = "reforming";
          boss.phaseElapsed = 0;
          boss.shieldHp = REAPER_SHIELD_HP;
        }
      } else if (boss.phase === "reforming") {
        if (boss.phaseElapsed > REAPER_REFORM_SEC) {
          boss.phase = "shielded";
          boss.phaseElapsed = 0;
        }
      }
      // Advance soap-scum / mold-spore skaters that may still be on
      // the field from the shelf climb (we keep them around through
      // the fight for extra pressure).
      for (const g of germsRef.current) {
        g.age += dt;
        g.x += g.vx * dt;
      }
      germsRef.current = germsRef.current.filter(
        (g) => g.x > -30 && g.x < box.w + 30,
      );
      return;
    }

    // Future bosses — fall back to the Dust Bunny King's cycle until
    // their own phases are authored.
    if (boss.phase === "roaming") {
      boss.x += boss.vx * dt;
      if (boss.x < box.w * 0.15) {
        boss.x = box.w * 0.15;
        boss.vx = Math.abs(boss.vx);
      }
      if (boss.x > box.w * 0.85) {
        boss.x = box.w * 0.85;
        boss.vx = -Math.abs(boss.vx);
      }
      if (boss.phaseElapsed > 3.5) {
        boss.phase = "inhaling";
        boss.phaseElapsed = 0;
      }
    } else if (boss.phaseElapsed > BOSS_INHALE_SEC) {
      boss.phase = "roaming";
      boss.phaseElapsed = 0;
    }
  };

  const takeSneeze = () => {
    livesRef.current -= 1;
    comboRef.current = 1;
    invulnUntilRef.current = levelElapsedRef.current + SNEEZE_INVULN_SEC;
    beeps.play("alert");
    if (livesRef.current <= 0) {
      void endRun("You caught a cold. Blow nose, try again.");
    }
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({
      w: Math.max(0, Math.floor(width)),
      h: Math.max(0, Math.floor(height)),
    });
  };

  const s = stateRef.current;
  const crosshairX = s ? box.w * ((s.bank + 1) / 2) : box.w / 2;
  const level = levelRef.current;
  const spec = bbgLevel(level);
  const combo = comboRef.current;
  const bossSpec = bossRef.current;

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {box.w > 0 && box.h > 0 ? (
        <Svg
          width={box.w}
          height={box.h}
          viewBox={`0 0 ${box.w} ${box.h}`}
        >
          <Defs>
            <LinearGradient id="bbg-sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={spec.paperTop} stopOpacity={1} />
              <Stop offset="1" stopColor={spec.paperBottom} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect
            x={0}
            y={0}
            width={box.w}
            height={box.h}
            fill="url(#bbg-sky)"
          />

          {/* Crib tiers for L2 */}
          {level === 2 ? (
            <G>
              {[0.78, 0.58, 0.38].map((ry, i) => (
                <Rect
                  key={`tier-${i}`}
                  x={0}
                  y={box.h * ry + 10}
                  width={box.w}
                  height={3}
                  fill={spec.accent}
                  opacity={0.35}
                />
              ))}
            </G>
          ) : null}

          {/* Toy blocks on the floor (decor) */}
          {!spec.boss ? (
            <G opacity={0.65}>
              {Array.from({ length: 5 }).map((_, i) => {
                const x = (box.w * (i + 0.5)) / 5;
                return (
                  <Rect
                    key={`block-${i}`}
                    x={x - 10}
                    y={box.h * 0.9}
                    width={20}
                    height={16}
                    rx={2}
                    fill={["#FDE68A", "#BFDBFE", "#FCA5A5", "#A7F3D0", "#DDD6FE"][i % 5]}
                    stroke="#1F2937"
                    strokeWidth={1}
                  />
                );
              })}
            </G>
          ) : null}

          {/* Transient shockwave bursts (Naptime Rush + milestones) */}
          {shockwavesRef.current.map((sw) => {
            const r = sw.age * SHOCKWAVE_MAX_RADIUS;
            const op = 0.8 * (1 - sw.age);
            return (
              <G key={`sw-${sw.id}`}>
                <Circle
                  cx={sw.x}
                  cy={sw.y}
                  r={r}
                  fill="none"
                  stroke={sw.color}
                  strokeWidth={3}
                  opacity={op}
                />
                <Circle
                  cx={sw.x}
                  cy={sw.y}
                  r={r * 0.55}
                  fill={sw.color}
                  opacity={op * 0.25}
                />
              </G>
            );
          })}

          {/* Germs */}
          {germsRef.current.map((g) => (
            <GermGlyph key={`g-${g.id}`} g={g} />
          ))}

          {/* Boss (L3+) */}
          {spec.boss && bossSpec ? (
            spec.boss === "sir-spills" ? (
              <G>
                {/* Gelatinous puddle body */}
                <Path
                  d={`M${bossSpec.x - 56} ${box.h * 0.36} Q${bossSpec.x - 60} ${box.h * 0.18} ${bossSpec.x - 10} ${box.h * 0.20} Q${bossSpec.x + 10} ${box.h * 0.14} ${bossSpec.x + 46} ${box.h * 0.22} Q${bossSpec.x + 64} ${box.h * 0.32} ${bossSpec.x + 48} ${box.h * 0.40} Q${bossSpec.x + 10} ${box.h * 0.46} ${bossSpec.x - 20} ${box.h * 0.44} Q${bossSpec.x - 54} ${box.h * 0.42} ${bossSpec.x - 56} ${box.h * 0.36} Z`}
                  fill="#FDE68A"
                  stroke="#92400E"
                  strokeWidth={2}
                  opacity={0.95}
                />
                {/* Sticky-jam swirl */}
                <Path
                  d={`M${bossSpec.x - 20} ${box.h * 0.30} Q${bossSpec.x} ${box.h * 0.26} ${bossSpec.x + 24} ${box.h * 0.32} Q${bossSpec.x + 10} ${box.h * 0.38} ${bossSpec.x - 10} ${box.h * 0.36} Z`}
                  fill="#F87171"
                  opacity={0.7}
                />
                {/* Eyes */}
                <Circle cx={bossSpec.x - 10} cy={box.h * 0.28} r={5} fill="#0F172A" />
                <Circle cx={bossSpec.x + 10} cy={box.h * 0.28} r={5} fill="#0F172A" />
                <Circle cx={bossSpec.x - 10} cy={box.h * 0.27} r={1.5} fill="#F8FAFC" />
                <Circle cx={bossSpec.x + 10} cy={box.h * 0.27} r={1.5} fill="#F8FAFC" />
                {/* Mouth */}
                <Path
                  d={`M${bossSpec.x - 10} ${box.h * 0.36} Q${bossSpec.x} ${box.h * 0.40} ${bossSpec.x + 10} ${box.h * 0.36}`}
                  stroke="#0F172A"
                  strokeWidth={1.8}
                  fill="none"
                />
                {/* HP pips */}
                {Array.from({ length: BOSS_HP_L6 }).map((_, i) => (
                  <Circle
                    key={`hp-${i}`}
                    cx={bossSpec.x - 40 + i * 12}
                    cy={box.h * 0.10}
                    r={4}
                    fill={i < bossSpec.hp ? "#FBBF24" : "#4B5563"}
                  />
                ))}
              </G>
            ) : spec.boss === "grime-reaper" ? (
              <G>
                {/* Soap-bubble shield (opacity drops as it cracks) */}
                {bossSpec.phase !== "exposed" ? (
                  <Circle
                    cx={bossSpec.x}
                    cy={box.h * 0.32}
                    r={54}
                    fill="#BAE6FD"
                    stroke="#0369A1"
                    strokeWidth={2.4}
                    opacity={0.35 + ((bossSpec.shieldHp ?? 0) / REAPER_SHIELD_HP) * 0.4}
                  />
                ) : null}
                {/* Sparkle/sheen on the bubble when shielded */}
                {bossSpec.phase === "shielded" ? (
                  <Circle
                    cx={bossSpec.x - 18}
                    cy={box.h * 0.26}
                    r={6}
                    fill="#F0F9FF"
                    opacity={0.85}
                  />
                ) : null}
                {/* Reaper body — hooded figure */}
                <Path
                  d={`M${bossSpec.x - 22} ${box.h * 0.46} Q${bossSpec.x - 26} ${box.h * 0.22} ${bossSpec.x} ${box.h * 0.20} Q${bossSpec.x + 26} ${box.h * 0.22} ${bossSpec.x + 22} ${box.h * 0.46} Z`}
                  fill="#1E293B"
                  stroke="#000"
                  strokeWidth={1.5}
                />
                {/* Crown — glows gold when exposed */}
                <Path
                  d={`M${bossSpec.x - 16} ${box.h * 0.22} L${bossSpec.x - 10} ${box.h * 0.16} L${bossSpec.x - 4} ${box.h * 0.20} L${bossSpec.x} ${box.h * 0.14} L${bossSpec.x + 4} ${box.h * 0.20} L${bossSpec.x + 10} ${box.h * 0.16} L${bossSpec.x + 16} ${box.h * 0.22} Z`}
                  fill={bossSpec.phase === "exposed" ? "#FDE68A" : "#64748B"}
                  stroke={bossSpec.phase === "exposed" ? "#B45309" : "#334155"}
                  strokeWidth={1.8}
                />
                {/* Eyes */}
                <Circle cx={bossSpec.x - 7} cy={box.h * 0.30} r={3} fill="#F0ABFC" />
                <Circle cx={bossSpec.x + 7} cy={box.h * 0.30} r={3} fill="#F0ABFC" />
                {/* HP pips */}
                {Array.from({ length: BOSS_HP_L9 }).map((_, i) => (
                  <Circle
                    key={`hp-${i}`}
                    cx={bossSpec.x - 54 + i * 12}
                    cy={box.h * 0.08}
                    r={4}
                    fill={i < bossSpec.hp ? "#FBBF24" : "#4B5563"}
                  />
                ))}
                {/* Shield-crack pips (only while not exposed) */}
                {bossSpec.phase !== "exposed" ? (
                  <G>
                    {Array.from({ length: REAPER_SHIELD_HP }).map((_, i) => (
                      <Rect
                        key={`sh-${i}`}
                        x={bossSpec.x - 18 + i * 12}
                        y={box.h * 0.50}
                        width={8}
                        height={4}
                        rx={1}
                        fill={i < (bossSpec.shieldHp ?? 0) ? "#BAE6FD" : "#334155"}
                        stroke="#0369A1"
                        strokeWidth={0.8}
                      />
                    ))}
                  </G>
                ) : null}
              </G>
            ) : (
              <G>
                <Circle
                  cx={bossSpec.x}
                  cy={box.h * 0.32}
                  r={44}
                  fill="#9CA3AF"
                  opacity={0.85}
                />
                <Circle
                  cx={bossSpec.x}
                  cy={box.h * 0.32}
                  r={36}
                  fill="#D1D5DB"
                  opacity={0.7}
                />
                {/* Eyes */}
                <Circle cx={bossSpec.x - 12} cy={box.h * 0.30} r={5} fill="#0F172A" />
                <Circle cx={bossSpec.x + 12} cy={box.h * 0.30} r={5} fill="#0F172A" />
                {/* Nose — glows pink when inhaling (vulnerable) */}
                <Circle
                  cx={bossSpec.x}
                  cy={box.h * 0.34}
                  r={bossSpec.phase === "inhaling" ? 10 : 6}
                  fill={bossSpec.phase === "inhaling" ? "#F472B6" : "#FB7185"}
                  opacity={bossSpec.phase === "inhaling" ? 1 : 0.8}
                />
                {/* HP pips */}
                {Array.from({ length: BOSS_HP_L3 }).map((_, i) => (
                  <Circle
                    key={`hp-${i}`}
                    cx={bossSpec.x - 30 + i * 12}
                    cy={box.h * 0.22}
                    r={4}
                    fill={i < bossSpec.hp ? "#FBBF24" : "#4B5563"}
                  />
                ))}
              </G>
            )
          ) : null}

          {/* Toddler at floor centre */}
          <G>
            <Circle cx={box.w / 2} cy={box.h * 0.82} r={18} fill="#FDE68A" stroke="#92400E" strokeWidth={2} />
            {/* Rattle */}
            <Path
              d={`M${box.w / 2 + 14} ${box.h * 0.78} L${box.w / 2 + 28} ${box.h * 0.72}`}
              stroke="#92400E"
              strokeWidth={3}
            />
            <Circle
              cx={box.w / 2 + 32}
              cy={box.h * 0.70}
              r={9}
              fill="#F472B6"
              stroke="#9D174D"
              strokeWidth={1.5}
            />
          </G>

          {/* Crosshair */}
          <G>
            <Circle
              cx={crosshairX}
              cy={box.h * 0.82}
              r={BASH_RADIUS - 6}
              fill="none"
              stroke="#111827"
              strokeWidth={2}
              opacity={bashReadyRef.current && bashCooldownRef.current <= 0 ? 0.9 : 0.35}
            />
            <Circle
              cx={crosshairX}
              cy={box.h * 0.82}
              r={3}
              fill="#111827"
            />
          </G>
        </Svg>
      ) : null}

      {/* HUD overlay */}
      <View style={styles.hud} pointerEvents="none">
        <View style={styles.hudChip}>
          <Text style={styles.hudLabel}>
            L{level}/{BBG_LEVELS.filter((lv) => !lv.locked).length}
          </Text>
          <Text style={styles.hudValue}>{spec.name.toUpperCase()}</Text>
        </View>
        <View style={[styles.hudChip, styles.hudCombo]}>
          <Text style={styles.hudLabel}>COMBO</Text>
          <Text style={styles.hudValue}>x{combo}</Text>
        </View>
        {!spec.boss ? (
          <View style={styles.hudChip}>
            <Text style={styles.hudLabel}>GERMS</Text>
            <Text style={styles.hudValue}>
              {germsThisLevelRef.current}/{spec.germTarget}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Combo milestone pips — light up at x5 / x8 / x10 */}
      <View style={styles.pips} pointerEvents="none">
        {MILESTONES.map((m) => {
          const hit = milestonesHitRef.current.has(m.key);
          return (
            <View
              key={m.key}
              style={[
                styles.pipBox,
                hit ? { borderColor: m.color, backgroundColor: m.color } : null,
              ]}
            >
              <Text
                style={[
                  styles.pipEmoji,
                  hit ? styles.pipEmojiOn : null,
                ]}
              >
                {m.emoji}
              </Text>
              <Text
                style={[
                  styles.pipThresh,
                  hit ? { color: "#0F172A" } : null,
                ]}
              >
                x{m.threshold}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Naptime Rush meter — left edge, grows gold as it fills */}
      <View style={styles.rushMeter} pointerEvents="none">
        <View
          style={[
            styles.rushFill,
            {
              height: `${Math.round(
                (rushChargeRef.current / RUSH_CHARGE_FULL) * 100,
              )}%`,
              backgroundColor: rushActiveRef.current
                ? "#F472B6"
                : rushChargeRef.current >= RUSH_CHARGE_FULL
                ? "#FBBF24"
                : "#A78BFA",
            },
          ]}
        />
        <Text style={styles.rushLabel}>
          {rushActiveRef.current ? "NAP" : "💤"}
        </Text>
      </View>

      {/* Imminent-nap glow pulse — only when ≥75% charged and we're
          not already in a Rush. Pure cosmetic hint for the writer. */}
      {!rushActiveRef.current &&
      rushChargeRef.current >= RUSH_CHARGE_FULL * 0.75 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.rushPulse,
            {
              opacity: rushPulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0.25, 0.85],
              }),
              transform: [
                {
                  scale: rushPulse.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.18],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}

      {/* Brief banner */}
      {brief ? (
        <View style={styles.brief} pointerEvents="none">
          <Text style={styles.briefText}>{brief}</Text>
        </View>
      ) : null}

      <BBGGameOverCard
        reason={gameOverReason}
        recap={recap}
        fallbackLevel={level}
        fallbackLevelName={spec.name}
        fallbackScore={Math.round(scoreRef.current)}
        viewportH={box.h}
        onReplay={resetRun}
        onExit={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/salihub/bonus" as any);
        }}
      />

      {briefingPending ? (
        <ThrottleFloorBrief
          slug="bonus"
          accent="#7C3AED"
          vehicle="rattle"
          cta="BASH"
          onReady={() => {
            briefingPendingRef.current = false;
            setBriefingPending(false);
          }}
        />
      ) : null}

      <ToyboxShop
        visible={shopOpen}
        score={Math.max(0, Math.round(scoreRef.current))}
        levelJustCleared={shopPendingLevelRef.current ?? level}
        upgrades={upgradesRef.current}
        onBuy={buyUpgrade}
        onContinue={continueFromShop}
      />
    </View>
  );
}

// ----------------------------------------------------------------- //
// Per-germ glyph                                                    //
// ----------------------------------------------------------------- //

function GermGlyph({ g }: { g: Germ }) {
  if (g.kind === "dust-mite") {
    return (
      <G>
        <Circle cx={g.x} cy={g.y} r={14} fill="#A3A3A3" stroke="#525252" strokeWidth={1.5} />
        <Circle cx={g.x - 4} cy={g.y - 4} r={2} fill="#0F172A" />
        <Circle cx={g.x + 4} cy={g.y - 4} r={2} fill="#0F172A" />
        {/* legs */}
        {[-8, -3, 3, 8].map((dx, i) => (
          <Path
            key={`leg-${i}`}
            d={`M${g.x + dx} ${g.y + 10} L${g.x + dx + (i % 2 ? 4 : -4)} ${g.y + 15}`}
            stroke="#525252"
            strokeWidth={1.5}
          />
        ))}
      </G>
    );
  }
  if (g.kind === "drool-blob") {
    return (
      <G>
        <Path
          d={`M${g.x - 14} ${g.y} Q${g.x} ${g.y - 20} ${g.x + 14} ${g.y} Q${g.x} ${g.y + 16} ${g.x - 14} ${g.y} Z`}
          fill="#BEF264"
          stroke="#365314"
          strokeWidth={1.5}
        />
        <Circle cx={g.x - 4} cy={g.y - 4} r={2} fill="#0F172A" />
        <Circle cx={g.x + 4} cy={g.y - 4} r={2} fill="#0F172A" />
      </G>
    );
  }
  if (g.kind === "crumb-creep") {
    // Bouncy cheerio/cracker chunk with two angry eyes. "Healing"
    // crumbs (healTimer >= SPILLS_HEAL_AFTER) glow red so the writer
    // knows to swat them before they fly home.
    const glow = (g.healTimer ?? 0) >= SPILLS_HEAL_AFTER;
    return (
      <G>
        <Path
          d={`M${g.x - 12} ${g.y - 2} Q${g.x - 10} ${g.y - 12} ${g.x} ${g.y - 10} Q${g.x + 10} ${g.y - 12} ${g.x + 12} ${g.y - 2} L${g.x + 10} ${g.y + 8} L${g.x - 10} ${g.y + 8} Z`}
          fill={glow ? "#F97316" : "#FBBF24"}
          stroke={glow ? "#9A3412" : "#92400E"}
          strokeWidth={1.5}
        />
        <Circle cx={g.x - 4} cy={g.y - 3} r={1.8} fill="#0F172A" />
        <Circle cx={g.x + 4} cy={g.y - 3} r={1.8} fill="#0F172A" />
        <Path
          d={`M${g.x - 3} ${g.y + 3} Q${g.x} ${g.y + 6} ${g.x + 3} ${g.y + 3}`}
          stroke="#0F172A"
          strokeWidth={1.2}
          fill="none"
        />
      </G>
    );
  }
  if (g.kind === "spill-slime") {
    return (
      <G>
        <Path
          d={`M${g.x - 18} ${g.y + 4} Q${g.x - 20} ${g.y - 14} ${g.x} ${g.y - 12} Q${g.x + 20} ${g.y - 14} ${g.x + 18} ${g.y + 4} Q${g.x + 10} ${g.y + 14} ${g.x} ${g.y + 10} Q${g.x - 10} ${g.y + 14} ${g.x - 18} ${g.y + 4} Z`}
          fill="#86EFAC"
          stroke="#166534"
          strokeWidth={1.8}
        />
        <Circle cx={g.x - 6} cy={g.y - 3} r={2} fill="#0F172A" />
        <Circle cx={g.x + 6} cy={g.y - 3} r={2} fill="#0F172A" />
        {/* drip */}
        <Circle cx={g.x + 12} cy={g.y + 12} r={2} fill="#86EFAC" stroke="#166534" strokeWidth={1} />
      </G>
    );
  }
  if (g.kind === "spill-mini") {
    return (
      <G>
        <Circle cx={g.x} cy={g.y} r={7} fill="#BBF7D0" stroke="#166534" strokeWidth={1.4} />
        <Circle cx={g.x - 2} cy={g.y - 1} r={1.2} fill="#0F172A" />
        <Circle cx={g.x + 2} cy={g.y - 1} r={1.2} fill="#0F172A" />
      </G>
    );
  }
  if (g.kind === "soap-scum") {
    // Fast skater — long oval with speed lines trailing behind.
    return (
      <G>
        <Path
          d={`M${g.x - 16} ${g.y} Q${g.x - 10} ${g.y - 10} ${g.x} ${g.y - 8} Q${g.x + 14} ${g.y - 8} ${g.x + 16} ${g.y} Q${g.x + 10} ${g.y + 8} ${g.x} ${g.y + 10} Q${g.x - 10} ${g.y + 10} ${g.x - 16} ${g.y} Z`}
          fill="#E0E7FF"
          stroke="#3730A3"
          strokeWidth={1.5}
        />
        <Circle cx={g.x - 4} cy={g.y - 1} r={1.6} fill="#0F172A" />
        <Circle cx={g.x + 4} cy={g.y - 1} r={1.6} fill="#0F172A" />
        {/* Speed trail opposite travel direction */}
        <Path
          d={`M${g.x + (g.vx > 0 ? -22 : 22)} ${g.y - 3} L${g.x + (g.vx > 0 ? -16 : 16)} ${g.y - 3}`}
          stroke="#A5B4FC"
          strokeWidth={1.2}
          opacity={0.7}
        />
        <Path
          d={`M${g.x + (g.vx > 0 ? -22 : 22)} ${g.y + 3} L${g.x + (g.vx > 0 ? -16 : 16)} ${g.y + 3}`}
          stroke="#A5B4FC"
          strokeWidth={1.2}
          opacity={0.7}
        />
      </G>
    );
  }
  if (g.kind === "mold-spore") {
    // Armored shell — shows crack lines as HP drops.
    const cracks = g.maxHp - g.hp; // 0..2
    return (
      <G>
        <Circle cx={g.x} cy={g.y} r={14} fill="#065F46" stroke="#022C22" strokeWidth={2} />
        {/* Shell plates */}
        <Path
          d={`M${g.x - 10} ${g.y - 2} Q${g.x} ${g.y - 12} ${g.x + 10} ${g.y - 2}`}
          stroke="#022C22"
          strokeWidth={1.5}
          fill="none"
        />
        {/* Crack overlay */}
        {cracks >= 1 ? (
          <Path
            d={`M${g.x - 8} ${g.y - 6} L${g.x - 2} ${g.y} L${g.x + 6} ${g.y - 4}`}
            stroke="#A7F3D0"
            strokeWidth={1.4}
            fill="none"
          />
        ) : null}
        {cracks >= 2 ? (
          <Path
            d={`M${g.x + 2} ${g.y + 2} L${g.x + 8} ${g.y + 8} M${g.x - 6} ${g.y + 4} L${g.x} ${g.y + 10}`}
            stroke="#A7F3D0"
            strokeWidth={1.4}
            fill="none"
          />
        ) : null}
        <Circle cx={g.x - 4} cy={g.y - 3} r={1.6} fill="#F8FAFC" />
        <Circle cx={g.x + 4} cy={g.y - 3} r={1.6} fill="#F8FAFC" />
      </G>
    );
  }
  // lint-minion
  return (
    <G>
      <Circle cx={g.x} cy={g.y} r={10} fill="#CBD5E1" stroke="#475569" strokeWidth={1.5} />
      <Circle cx={g.x - 3} cy={g.y - 2} r={1.5} fill="#0F172A" />
      <Circle cx={g.x + 3} cy={g.y - 2} r={1.5} fill="#0F172A" />
    </G>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: "hidden", position: "relative" },
  hud: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    gap: 8,
    zIndex: 10,
  },
  hudChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.78)",
  },
  hudCombo: {
    backgroundColor: "rgba(124,58,237,0.86)",
  },
  hudLabel: {
    color: "#CBD5E1",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  hudValue: {
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  brief: {
    position: "absolute",
    top: 60,
    alignSelf: "center",
    left: "10%",
    right: "10%",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "rgba(15,23,42,0.86)",
    alignItems: "center",
    zIndex: 10,
  },
  briefText: {
    color: "#F9FAFB",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  rushMeter: {
    position: "absolute",
    top: 60,
    left: 4,
    bottom: 40,
    width: 14,
    borderRadius: 7,
    backgroundColor: "rgba(15,23,42,0.6)",
    borderWidth: 1,
    borderColor: "#7C3AED",
    overflow: "hidden",
    justifyContent: "flex-end",
    alignItems: "center",
    zIndex: 11,
  },
  rushPulse: {
    position: "absolute",
    top: 54,
    left: -2,
    bottom: 34,
    width: 22,
    borderRadius: 11,
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: "#FBBF24",
    // Soft outer halo on iOS; Android uses elevation.
    shadowColor: "#FBBF24",
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
    zIndex: 10,
  },
  rushFill: {
    width: "100%",
    backgroundColor: "#A78BFA",
  },
  rushLabel: {
    position: "absolute",
    top: 2,
    fontSize: 8,
    color: "#F8FAFC",
    fontWeight: "900",
  },
  pips: {
    position: "absolute",
    top: 54,
    right: 10,
    flexDirection: "column",
    gap: 6,
    zIndex: 11,
  },
  pipBox: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "rgba(124,58,237,0.55)",
    backgroundColor: "rgba(15,23,42,0.6)",
    alignItems: "center",
    minWidth: 42,
  },
  pipEmoji: {
    fontSize: 14,
    opacity: 0.35,
  },
  pipEmojiOn: {
    opacity: 1,
  },
  pipThresh: {
    color: "#CBD5E1",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
});
