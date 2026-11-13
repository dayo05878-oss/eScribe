// Innards — the SALIHUB pill-cam submersible game.
// -----------------------------------------------------------------
// Phase A: L1 + L2 playable, L3..L9 scaffolded in `levels.ts` and
// surfaced on the debrief card. Cockpit-first throughout — the
// writer never sees the hero's face, only the porthole + dashboard
// chrome around the live SVG scene.
//
// Controls (MGC default right-handed cluster):
//   • Throttle = vessel engine speed (floored by level minimum).
//   • Bank = micro-steer left/right inside the tunnel.
//   • Dropping the homing beacon = tap the HOMING BEACON button in
//     the 5-second L2 window (cosmetic in Phase A per owner spec;
//     scored as a bonus).
//
// Game loop stays identical in shape to Land: a single
// requestAnimationFrame tick drives time, scores, level advance,
// and the SVG background scroll.

import { useCallback, useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";
import { useBeeps } from "@/src/games/space/beeps";
import {
  INNARDS_LEVELS,
  innardsLevel,
  innardsThrottleFloor,
} from "./levels";
import { recordRun } from "./highscores";
import InnardsGameOverCard, {
  type InnardsLocalRank,
  type InnardsRecap,
} from "./game-over-card";
import InnardsCockpitView from "./cockpit-view";
import IntroScene from "./intro-scene";
import StomachScene from "./stomach-scene";
import AcidScene from "./acid-scene";
import LedgeScene from "./ledge-scene";
import FlushScene from "./flush-scene";
import StabScene from "./stab-scene";
import CrestScene from "./crest-scene";
import EndgameScene, { type EndgameMode } from "./endgame-scene";

// ----------------------------------------------------------------- //
// Dev helper                                                        //
// ----------------------------------------------------------------- //
// Set to 1 for production. Raise 2..9 to jump straight into a scene
// for screenshot QA (does NOT alter gameplay after resetRun).
const DEV_START_LEVEL = 1;
// When DEV_START_LEVEL === 9, this decides which branch to boot
// into: false → L9b rescue (win branch), true → L9a siege (loss).
const DEV_START_L9_SIEGE = false;

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

// L1 (plate scene) auto-advances after this many seconds.
const INTRO_SEC = 8;
// L2 (esophagus) beacon window — writer has this long after L2
// begins to tap the HOMING BEACON button for a bonus.
const BEACON_WINDOW_SEC = 5;
// Score bonus for dropping the beacon in time.
const BEACON_BONUS = 150;
// Score per auto-photo (reserved for L3+, declared here so Phase A
// can seed the recap).
const PHOTO_BONUS = 25;
// Base esophagus scroll speed (world units per second at throttle=1).
const ESOPHAGUS_BASE_SPEED = 1.1;
// Water surge multiplier during L2 — scroll speed spikes briefly.
const WATER_SURGE_MULT = 2.6;
// Water surge triggers at this offset into L2 (seconds).
const WATER_SURGE_AT = 5;
// Water surge duration (seconds).
const WATER_SURGE_LEN = 2.4;

// -------- L3 (Stomach) tuning --------
// Interval between automatic photo snaps (seconds). spec.hazards
// .photoOps gives the target per level duration; we convert it here.
const L3_FLASH_LEN = 0.35;
// Clear bonus for surviving L3 (adds to score on L3 → L4 transition).
const L3_CLEAR_BONUS = 300;

// -------- L4 (Acid / Pressure Hull) tuning --------
// Hull integrity starts at this (1 = pristine, 0 = breach).
const L4_HULL_START = 1;
// Baseline acid burn rate per second (hull units/s). Scaled by
// (1 - 0.8 * throttle) so revving pushes acid off the hull.
const L4_BURN_RATE = 1 / 90; // 1/90 per sec → ~90s to melt through at idle
// How much throttle reduces burn (fraction).
const L4_THROTTLE_SHIELD = 0.75;
// Splash events: every N seconds a corrosive splash hits the port­hole.
const L4_SPLASH_EVERY = 4.5;
// Corrosive splash extra damage (one-off per splash).
const L4_SPLASH_DAMAGE = 0.04;
// Length of splash visual (seconds).
const L4_SPLASH_LEN = 1.2;
// Clear bonus for surviving L4 full duration (breach never reached).
const L4_CLEAR_BONUS = 600;
// Consolation bonus if the player times out / hull breaches.
const L4_CONSOLATION_BONUS = 150;

// -------- L5 (Bile Ledge) tuning --------
// Flush builds up at a steady rate; writer just needs to wait.
const L5_CLEAR_BONUS = 200;

// -------- L6 (Flushed Onward) tuning --------
// Forced scroll speed — the water flush is irresistible.
const L6_FLUSH_SPEED = 2.4;
const L6_CLEAR_BONUS = 400;

// -------- L7 (Boundary Stab) tuning --------
// Stab meter grows with throttle × dt. At rate 0.06, idle throttle
// floor of 0.65 takes ~26s to breach; full throttle breaches in
// ~17s. If the writer idles past the 35s cap without breaching →
// fail with modest consolation.
const L7_STAB_RATE = 0.06;
const L7_CLEAR_BONUS = 500;
// If timeout without breaching → fail with modest consolation.
const L7_CONSOLATION_BONUS = 100;

// -------- L8 (Tsunami Crest) tuning --------
// Last N seconds of L8 are averaged into the branch decision.
const L8_WINDOW_SEC = 6;
// Average-throttle threshold that routes to the siege ending.
// Below this → rescue (win) ending; at or above → siege (loss).
const L8_SIEGE_THRESHOLD = 0.85;
const L8_CLEAR_BONUS = 600;

// -------- L9 tuning --------
// L9a (Immune Siege / LOSS): hull drains fast, inevitable breach.
// At idle throttle floor of 0.7, hull breaches in ~14s; at full
// throttle it holds past the 25s cap and times out with the
// "swarm overwhelmed" message. Either way it's a fail — the
// rate just controls which flavour of loss the writer sees.
const L9A_HULL_DRAIN = 1 / 14;
const L9A_HULL_THROTTLE_SHIELD = 0.55;
const L9A_CONSOLATION_BONUS = 500;
// L9b (Worm Rescue / WIN): rescue meter grows with throttle × dt.
// At idle throttle 0.7, rescue reaches 1.0 in ~22s; at full
// throttle in ~15s. Cap is 25s, so the writer can idle to a win.
const L9B_RESCUE_RATE = 0.065;
const L9B_WIN_BONUS = 2000;
const L9B_CONSOLATION_BONUS = 400;

// ----------------------------------------------------------------- //
// Component                                                         //
// ----------------------------------------------------------------- //

type Props = {
  state: MGCControlState | null;
};

export default function InnardsCanvas({ state }: Props) {
  const mgc = useMGC();
  const mgcRef = useRef(mgc);
  mgcRef.current = mgc;
  const beeps = useBeeps();

  // --- live state refs (never trigger re-render) ---------------- //
  const levelRef = useRef(1);
  const levelElapsedRef = useRef(0);
  const scoreRef = useRef(0);
  const scrollRef = useRef(0);             // esophagus/tunnel scroll offset
  const throttleRef = useRef(0);
  const bankRef = useRef(0);
  const jostleRef = useRef(0);
  const depthRef = useRef(0);              // 0..1 progress through body
  const beaconDroppedRef = useRef(false);
  const beaconDeadlineRef = useRef<number | null>(null); // ts() ms when window closes
  const photosTakenRef = useRef(0);
  const nextPhotoAtRef = useRef<number | null>(null); // seconds into L3
  const photoFlashRef = useRef(0); // 0..1, decays each frame
  const hullIntegrityRef = useRef(L4_HULL_START);
  const nextSplashAtRef = useRef<number | null>(null); // seconds into L4
  const splashRef = useRef(0); // 0..1, decays each frame
  // Phase C refs (L5–L9)
  const flushPctRef = useRef(0);               // L5: 0..1
  const stabPctRef = useRef(0);                // L7: 0..1
  const crestPctRef = useRef(0);               // L8: 0..1
  const crestSamplesRef = useRef<number[]>([]); // L8 throttle samples
  const l8SiegeRef = useRef<boolean | null>(null); // decided at end of L8
  const l9ProgressRef = useRef(0);             // L9b: rescue 0..1; L9a cosmetic
  const l9WbcProgressRef = useRef(0);          // L9a: 0..1 (cosmetic swarm advance)
  const briefTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Second brief slot — holds the "delayed intro after clear bonus"
  // timer so a fast level transition can cancel the previous level's
  // intro before it overwrites the current level's clear brief. Bug
  // caught by iter 45 (L7 at full throttle lasts ~2s → old intro
  // wrote over the "WALL BREACHED · +500" banner).
  const introTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runStartMsRef = useRef<number | null>(null);
  const totalMsRef = useRef(0);
  const gameOverReasonRef = useRef<string | null>(null);
  const floorStuckRef = useRef(false);
  const surgeAnnouncedRef = useRef(false);
  const warningRef = useRef<string | null>(null);
  const hullAlertRef = useRef<string | null>(null);

  // --- React state (only for things the UI genuinely re-renders) --- //
  const [brief, setBrief] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [hullAlert, setHullAlert] = useState<string | null>(null);
  const [floorStuck, setFloorStuck] = useState(false);
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  const [recap, setRecap] = useState<InnardsRecap | null>(null);
  const [showBeacon, setShowBeacon] = useState(false);
  const [beaconProgress, setBeaconProgress] = useState(1); // 1..0 (shrinks)
  const [box, setBox] = useState({ w: 0, h: 0 });
  // `renderTick` nudges the component on every rAF so the SVG scene
  // (which reads refs) repaints without us lifting every pixel into
  // React state.
  const [renderTick, setRenderTick] = useState(0);

  const ts = () =>
    (typeof performance !== "undefined" ? performance.now() : Date.now());

  // Single pipe for every brief banner — cancels any pending hide
  // timer so a new brief never gets wiped out by a stale one from
  // the previous beat. Pass `null` + holdMs=0 to clear immediately.
  const showBrief = useCallback((text: string | null, holdMs = 2600) => {
    if (briefTimerRef.current) {
      clearTimeout(briefTimerRef.current);
      briefTimerRef.current = null;
    }
    setBrief(text);
    if (text !== null && holdMs > 0) {
      briefTimerRef.current = setTimeout(() => {
        setBrief(null);
        briefTimerRef.current = null;
      }, holdMs);
    }
  }, []);

  // ---- reset ---- //
  const resetRun = useCallback(() => {
    if (introTimerRef.current) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    const startLevel = Math.max(1, Math.min(9, DEV_START_LEVEL));
    levelRef.current = startLevel;
    levelElapsedRef.current = 0;
    scoreRef.current = 0;
    scrollRef.current = 0;
    throttleRef.current = startLevel >= 2 ? innardsLevel(startLevel).startThrottle : 0;
    bankRef.current = 0;
    jostleRef.current = 0;
    depthRef.current = 0;
    beaconDroppedRef.current = false;
    beaconDeadlineRef.current = null;
    photosTakenRef.current = 0;
    nextPhotoAtRef.current = null;
    photoFlashRef.current = 0;
    hullIntegrityRef.current = L4_HULL_START;
    nextSplashAtRef.current = startLevel === 4 ? L4_SPLASH_EVERY : null;
    splashRef.current = 0;
    flushPctRef.current = 0;
    stabPctRef.current = 0;
    crestPctRef.current = 0;
    crestSamplesRef.current = [];
    // When jumping straight to L9 for dev QA, pre-seed the branch
    // decision so EndgameScene renders a deterministic mode instead
    // of defaulting to rescue every time.
    l8SiegeRef.current =
      startLevel === 9 ? DEV_START_L9_SIEGE : null;
    l9ProgressRef.current = 0;
    l9WbcProgressRef.current = 0;
    runStartMsRef.current = null;
    totalMsRef.current = 0;
    gameOverReasonRef.current = null;
    floorStuckRef.current = false;
    surgeAnnouncedRef.current = false;
    setFloorStuck(false);
    setWarning(null);
    warningRef.current = null;
    setHullAlert(null);
    hullAlertRef.current = null;
    showBrief(innardsLevel(startLevel).intro, 3200);
    setGameOverReason(null);
    setRecap(null);
    setShowBeacon(false);
    setBeaconProgress(1);
    mgcRef.current.setHud({ score: 0, lives: 3 });
    mgcRef.current.setLevel(startLevel);
  }, [showBrief]);

  useEffect(() => {
    resetRun();
    return () => {
      if (briefTimerRef.current) {
        clearTimeout(briefTimerRef.current);
        briefTimerRef.current = null;
      }
      if (introTimerRef.current) {
        clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
    };
  }, [resetRun]);

  // ---- advance level ---- //
  const advanceLevel = useCallback(() => {
    const prev = levelRef.current;
    const next = prev + 1;
    if (next > INNARDS_LEVELS.length) return;

    // Award clear bonus for the level the writer just finished
    // before we flip to the next one.
    let clearBrief: string | null = null;
    if (prev === 3) {
      scoreRef.current += L3_CLEAR_BONUS;
      clearBrief = `STOMACH CLEARED · +${L3_CLEAR_BONUS}`;
      beeps.play("chime");
    }

    if (prev === 4) {
      // L4 survived without the hull breaching — full clear bonus.
      scoreRef.current += L4_CLEAR_BONUS;
      clearBrief = `HULL HELD · +${L4_CLEAR_BONUS}`;
      beeps.play("chime");
      // Clear any lingering hull alert from L4.
      hullAlertRef.current = null;
      setHullAlert(null);
    }

    if (prev === 5) {
      scoreRef.current += L5_CLEAR_BONUS;
      clearBrief = `FLUSH INCOMING · +${L5_CLEAR_BONUS}`;
      beeps.play("chime");
    }

    if (prev === 6) {
      scoreRef.current += L6_CLEAR_BONUS;
      clearBrief = `GUT SPRINT CLEARED · +${L6_CLEAR_BONUS}`;
      beeps.play("chime");
    }

    if (prev === 7) {
      scoreRef.current += L7_CLEAR_BONUS;
      clearBrief = `WALL BREACHED · +${L7_CLEAR_BONUS}`;
      beeps.play("chime");
    }

    if (prev === 8) {
      scoreRef.current += L8_CLEAR_BONUS;
      const samples = crestSamplesRef.current;
      const prevSpec = innardsLevel(8);
      const effectiveFallback = Math.max(throttleRef.current, prevSpec.startThrottle);
      const avg =
        samples.length > 0
          ? samples.reduce((a, b) => a + b, 0) / samples.length
          : effectiveFallback;
      const siege = avg >= L8_SIEGE_THRESHOLD;
      l8SiegeRef.current = siege;
      clearBrief = siege
        ? `CRESTED HOT · +${L8_CLEAR_BONUS} · routing to BLOODSTREAM`
        : `WAVE PASSED YOU · +${L8_CLEAR_BONUS} · routing to GUT EXIT`;
      beeps.play("chime");
    }

    levelRef.current = next;
    levelElapsedRef.current = 0;

    // Queue the clear-bonus brief first, then roll the intro once
    // the writer has had ~1.4s to read it. The introTimer is tracked
    // so a fast level transition (e.g. L7 at full throttle, which
    // can last <2s) cancels the previous level's intro BEFORE it
    // overwrites this level's clear-bonus message.
    if (introTimerRef.current) {
      clearTimeout(introTimerRef.current);
      introTimerRef.current = null;
    }
    const intro = innardsLevel(next).intro;
    if (clearBrief) {
      showBrief(clearBrief, 1700);
      introTimerRef.current = setTimeout(() => {
        showBrief(intro, 2600);
        introTimerRef.current = null;
      }, 1800);
    } else {
      showBrief(intro, 2600);
    }

    mgcRef.current.setLevel(next);
    beeps.play("chime");
    if (next === 2) {
      // Open the beacon prompt for 5 seconds.
      setShowBeacon(true);
      beaconDeadlineRef.current = ts() + BEACON_WINDOW_SEC * 1000;
      setBeaconProgress(1);
    }
    if (next === 3) {
      // Schedule the first auto-photo. photoOps is "snaps per level
      // duration", so interval = duration / photoOps.
      const spec = innardsLevel(3);
      const ops = Math.max(1, spec.hazards?.photoOps ?? 6);
      const interval = spec.maxDurationSec / ops;
      nextPhotoAtRef.current = interval * 0.5; // first snap arrives earlier
    }
    if (next === 4) {
      hullIntegrityRef.current = L4_HULL_START;
      nextSplashAtRef.current = L4_SPLASH_EVERY;
      splashRef.current = 0;
    }
    if (next === 5) {
      flushPctRef.current = 0;
    }
    if (next === 7) {
      stabPctRef.current = 0;
    }
    if (next === 8) {
      crestPctRef.current = 0;
      crestSamplesRef.current = [];
    }
    if (next === 9) {
      l9ProgressRef.current = 0;
      l9WbcProgressRef.current = 0;
      if (l8SiegeRef.current) {
        hullIntegrityRef.current = 1;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beeps, showBrief]);

  // ---- end run ---- //
  const endRun = useCallback(
    async (reason: string, outcome: InnardsRecap["outcome"]) => {
      if (gameOverReasonRef.current) return;
      gameOverReasonRef.current = reason;
      if (introTimerRef.current) {
        clearTimeout(introTimerRef.current);
        introTimerRef.current = null;
      }
      setGameOverReason(reason);
      const now = ts();
      const totalMs =
        runStartMsRef.current !== null ? now - runStartMsRef.current : 0;
      totalMsRef.current = totalMs;
      const level = levelRef.current;
      const spec = innardsLevel(level);
      // Shorten the L9 name based on which branch actually played
      // so the debrief REACHED cell doesn't truncate as "L9 · Immune
      // Siege /…". Cosmetic polish caught by iter 45.
      const branchName =
        level === 9 && l8SiegeRef.current !== null
          ? l8SiegeRef.current
            ? "Immune Siege"
            : "Worm Rescue"
          : spec.name;
      const finalScore = Math.max(0, Math.round(scoreRef.current));
      // Publish the FINAL score (including any end-run bonus) to the
      // MGC header so the top strip matches the debrief card. Without
      // this the next rAF tick never fires (loop guards on
      // gameOverReasonRef) and the header stays on the pre-bonus
      // value. Bug caught by iter 45.
      mgcRef.current.setHud({ score: finalScore, lives: 3 });
      let rank: InnardsLocalRank | null = null;
      try {
        const res = await recordRun({
          score: finalScore,
          maxLevel: level,
          beaconDropped: beaconDroppedRef.current,
          photosTaken: photosTakenRef.current,
          totalMs,
          reason,
        });
        rank = {
          slot: res.slot,
          isNewRecord: res.isNewRecord,
          previousBest: res.previousBest ? res.previousBest.score : null,
        };
      } catch {
        rank = null;
      }
      setRecap({
        finalScore,
        maxLevel: level,
        maxLevelName: branchName,
        beaconDropped: beaconDroppedRef.current,
        photosTaken: photosTakenRef.current,
        totalMs,
        rank,
        outcome,
      });
    },
    [],
  );

  // ---- MGC control push ---- //
  useEffect(() => {
    if (!state) return;
    const floor = innardsThrottleFloor(levelRef.current);
    let raw = state.throttle;
    if (raw < floor) {
      raw = floor;
      if (!floorStuckRef.current) {
        floorStuckRef.current = true;
        setFloorStuck(true);
        setWarning("THROTTLE FLOOR · STUCK AT LEVEL MINIMUM");
        warningRef.current = "THROTTLE FLOOR · STUCK AT LEVEL MINIMUM";
        beeps.play("warn");
      }
    } else if (raw > floor + 0.02 && floorStuckRef.current) {
      floorStuckRef.current = false;
      setFloorStuck(false);
      setWarning(null);
      warningRef.current = null;
    }
    throttleRef.current = raw;
    bankRef.current = state.bank;
  }, [state, beeps]);

  // ---- rAF game loop ---- //
  useEffect(() => {
    let raf = 0;
    let last = ts();
    const tick = () => {
      const now = ts();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!gameOverReasonRef.current) {
        runTick(dt);
      }
      // nudge render to pick up SVG ref changes
      setRenderTick((n) => (n + 1) % 1_000_000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runTick = (dt: number) => {
    const n = levelRef.current;
    const spec = innardsLevel(n);
    levelElapsedRef.current += dt;
    if (runStartMsRef.current === null) runStartMsRef.current = ts();

    // Score accrual (throttle-weighted after L1)
    if (n >= 2) {
      scoreRef.current += spec.scoreRate * throttleRef.current * dt;
    }

    // Beacon countdown — guarded by the deadline ref (which is
    // cleared on tap OR on timeout) so stale closure state can't
    // leave the prompt open across levels.
    if (beaconDeadlineRef.current !== null) {
      const remainingMs = beaconDeadlineRef.current - ts();
      const pct = Math.max(0, Math.min(1, remainingMs / (BEACON_WINDOW_SEC * 1000)));
      setBeaconProgress(pct);
      if (remainingMs <= 0) {
        // Window closed — Phase A: cosmetic only; just hide the pill
        // and leave beaconDropped false. (L10–12 will attach fatal
        // consequences to this.)
        setShowBeacon(false);
        beaconDeadlineRef.current = null;
      }
    }

    // Level-specific tick
    if (n === 1) {
      // L1: scene auto-advances to L2 at INTRO_SEC regardless of
      // controls — the hero is still at the table.
      depthRef.current = 0.02 * (levelElapsedRef.current / INTRO_SEC);
      if (levelElapsedRef.current >= INTRO_SEC) {
        advanceLevel();
      }
    } else if (n === 2) {
      // L2: scroll + water surge + jostle
      const inSurge =
        levelElapsedRef.current >= WATER_SURGE_AT &&
        levelElapsedRef.current < WATER_SURGE_AT + WATER_SURGE_LEN;
      const effectiveThrottle = Math.max(throttleRef.current, spec.startThrottle);
      const speed =
        ESOPHAGUS_BASE_SPEED *
        effectiveThrottle *
        (inSurge ? WATER_SURGE_MULT : 1);
      scrollRef.current += speed * dt;
      depthRef.current = Math.min(0.2, 0.05 + scrollRef.current * 0.06);
      // Jostle ramps up during surge and decays otherwise
      const targetJostle = inSurge ? 0.9 : Math.min(0.4, effectiveThrottle * 0.5);
      jostleRef.current += (targetJostle - jostleRef.current) * dt * 3;
      if (inSurge && !surgeAnnouncedRef.current) {
        surgeAnnouncedRef.current = true;
        showBrief("WATER SURGE — hold on!", 1500);
        beeps.play("warn");
      }
      if (levelElapsedRef.current >= spec.maxDurationSec) {
        advanceLevel();
      }
    } else if (n === 3) {
      // L3: Stomach — calm pool, gentle scroll, auto-photo snaps.
      const effectiveThrottle = Math.max(throttleRef.current, spec.startThrottle);
      const speed = ESOPHAGUS_BASE_SPEED * 0.45 * effectiveThrottle;
      scrollRef.current += speed * dt;
      depthRef.current = Math.min(0.42, 0.22 + (levelElapsedRef.current / spec.maxDurationSec) * 0.2);
      // Jostle calms down in the stomach pool
      const targetJostle = Math.min(0.2, effectiveThrottle * 0.25);
      jostleRef.current += (targetJostle - jostleRef.current) * dt * 2;

      // Camera flash decay
      if (photoFlashRef.current > 0) {
        photoFlashRef.current = Math.max(0, photoFlashRef.current - dt / L3_FLASH_LEN);
      }

      // Auto-photo snap
      if (
        nextPhotoAtRef.current !== null &&
        levelElapsedRef.current >= nextPhotoAtRef.current
      ) {
        photosTakenRef.current += 1;
        scoreRef.current += PHOTO_BONUS;
        photoFlashRef.current = 1;
        const ops = Math.max(1, spec.hazards?.photoOps ?? 6);
        const interval = spec.maxDurationSec / ops;
        nextPhotoAtRef.current = levelElapsedRef.current + interval;
        showBrief(`📸  AUTO-SNAP · +${PHOTO_BONUS}`, 900);
        beeps.play("chime");
      }

      if (levelElapsedRef.current >= spec.maxDurationSec) {
        advanceLevel();
      }
    } else if (n === 4) {
      // L4: Pressure Hull — hull integrity burns down as stomach
      // acid eats the shell. Revving pushes acid off the hull and
      // slows the burn. Periodic splashes do one-off damage.
      const effectiveThrottle = Math.max(throttleRef.current, spec.startThrottle);
      const speed = ESOPHAGUS_BASE_SPEED * 0.25 * effectiveThrottle;
      scrollRef.current += speed * dt;
      depthRef.current = Math.min(0.55, 0.42 + (levelElapsedRef.current / spec.maxDurationSec) * 0.13);

      // Jostle climbs as hull integrity falls
      const hullDanger = 1 - hullIntegrityRef.current;
      const targetJostle = Math.min(1, 0.3 + hullDanger * 0.7);
      jostleRef.current += (targetJostle - jostleRef.current) * dt * 2;

      // Continuous acid burn
      const burn = L4_BURN_RATE * (1 - L4_THROTTLE_SHIELD * effectiveThrottle) * dt;
      hullIntegrityRef.current = Math.max(0, hullIntegrityRef.current - burn);

      // Splash decay
      if (splashRef.current > 0) {
        splashRef.current = Math.max(0, splashRef.current - dt / L4_SPLASH_LEN);
      }

      // Splash event
      if (
        nextSplashAtRef.current !== null &&
        levelElapsedRef.current >= nextSplashAtRef.current
      ) {
        hullIntegrityRef.current = Math.max(0, hullIntegrityRef.current - L4_SPLASH_DAMAGE);
        splashRef.current = 1;
        nextSplashAtRef.current = levelElapsedRef.current + L4_SPLASH_EVERY;
        showBrief("ACID SPLASH — hull damage!", 1300);
        beeps.play("warn");
      }

      // Hull alert banner (dedicated channel — won't collide with
      // the throttle-floor warning because it renders on its own row)
      let nextAlert: string | null = null;
      if (hullIntegrityRef.current < 0.25) {
        nextAlert = "HULL CRITICAL · BREACH IMMINENT";
      } else if (hullIntegrityRef.current < 0.5) {
        nextAlert = "HULL AT 50% · PUSH THROTTLE";
      }
      if (nextAlert !== hullAlertRef.current) {
        hullAlertRef.current = nextAlert;
        setHullAlert(nextAlert);
        if (nextAlert) beeps.play("warn");
      }

      // Breach — fail with consolation bonus
      if (hullIntegrityRef.current <= 0) {
        scoreRef.current += L4_CONSOLATION_BONUS;
        void endRun(
          `Hull breached. Acid flood · +${L4_CONSOLATION_BONUS} salvage`,
          "fail",
        );
        return;
      }

      if (levelElapsedRef.current >= spec.maxDurationSec) {
        advanceLevel();
      }
    } else if (n === 5) {
      // L5: Bile Ledge — stranded, just wait for the flush. Throttle
      // doesn't help here; the flush meter is time-based.
      const t = Math.min(1, levelElapsedRef.current / spec.maxDurationSec);
      flushPctRef.current = t;
      depthRef.current = Math.min(0.65, 0.55 + t * 0.08);
      // Very mild rocking jostle
      const targetJostle = 0.05 + Math.sin(levelElapsedRef.current * 1.4) * 0.03;
      jostleRef.current += (targetJostle - jostleRef.current) * dt * 1.5;
      if (levelElapsedRef.current >= spec.maxDurationSec) {
        advanceLevel();
      }
    } else if (n === 6) {
      // L6: Flushed Onward — fast forced scroll, strong jostle,
      // writer banks for cosmetic speed streaks.
      const effectiveThrottle = Math.max(throttleRef.current, spec.startThrottle);
      const speed = L6_FLUSH_SPEED * (0.6 + 0.4 * effectiveThrottle);
      scrollRef.current += speed * dt;
      depthRef.current = Math.min(0.78, 0.63 + (levelElapsedRef.current / spec.maxDurationSec) * 0.15);
      const targetJostle = Math.min(0.75, 0.4 + effectiveThrottle * 0.4);
      jostleRef.current += (targetJostle - jostleRef.current) * dt * 3;
      if (levelElapsedRef.current >= spec.maxDurationSec) {
        advanceLevel();
      }
    } else if (n === 7) {
      // L7: Boundary Stab — stab meter grows with throttle×dt. At
      // 1.0 we breach the wall. Otherwise, timeout = fail.
      const effectiveThrottle = Math.max(throttleRef.current, spec.startThrottle);
      stabPctRef.current = Math.min(
        1,
        stabPctRef.current + effectiveThrottle * L7_STAB_RATE * dt,
      );
      depthRef.current = Math.min(0.88, 0.78 + stabPctRef.current * 0.1);
      const targetJostle = Math.min(0.9, 0.2 + stabPctRef.current * 0.7);
      jostleRef.current += (targetJostle - jostleRef.current) * dt * 2.5;

      if (stabPctRef.current >= 1) {
        advanceLevel();
        return;
      }
      if (levelElapsedRef.current >= spec.maxDurationSec) {
        scoreRef.current += L7_CONSOLATION_BONUS;
        void endRun(
          `Wall held you off. Expedition stalled · +${L7_CONSOLATION_BONUS} salvage`,
          "fail",
        );
        return;
      }
    } else if (n === 8) {
      // L8: Tsunami Crest — wave builds over the level duration.
      // Sample throttle during the final L8_WINDOW_SEC seconds to
      // decide the L9 branch.
      const t = Math.min(1, levelElapsedRef.current / spec.maxDurationSec);
      crestPctRef.current = t;
      depthRef.current = Math.min(0.92, 0.85 + t * 0.07);
      const targetJostle = Math.min(1, 0.3 + t * 0.7);
      jostleRef.current += (targetJostle - jostleRef.current) * dt * 2;

      const remaining = spec.maxDurationSec - levelElapsedRef.current;
      if (remaining <= L8_WINDOW_SEC) {
        // Record the EFFECTIVE throttle (what the engine is actually
        // using after the floor) rather than the raw input, so the
        // "idle = floor" path samples 0.8 not 0.65. Bug caught by
        // iter 45.
        const effectiveThrottle = Math.max(throttleRef.current, spec.startThrottle);
        crestSamplesRef.current.push(effectiveThrottle);
      }

      if (levelElapsedRef.current >= spec.maxDurationSec) {
        advanceLevel();
      }
    } else if (n === 9) {
      // L9: dual endgame driven by l8SiegeRef.
      const effectiveThrottle = Math.max(throttleRef.current, spec.startThrottle);
      depthRef.current = Math.min(1, 0.92 + (levelElapsedRef.current / spec.maxDurationSec) * 0.08);

      if (l8SiegeRef.current) {
        // L9a — Immune Siege (LOSS). Hull drains fast; swarm closes.
        const drain = L9A_HULL_DRAIN * (1 - L9A_HULL_THROTTLE_SHIELD * effectiveThrottle) * dt;
        hullIntegrityRef.current = Math.max(0, hullIntegrityRef.current - drain);
        l9WbcProgressRef.current = Math.min(1, 1 - hullIntegrityRef.current);

        const hullDanger = 1 - hullIntegrityRef.current;
        const targetJostle = Math.min(1, 0.4 + hullDanger * 0.6);
        jostleRef.current += (targetJostle - jostleRef.current) * dt * 2.5;

        let nextAlert: string | null = null;
        if (hullIntegrityRef.current < 0.3) {
          nextAlert = "SWARM INSIDE · HULL FAILING";
        } else if (hullIntegrityRef.current < 0.6) {
          nextAlert = "WBC CONTACT · PUSH THROTTLE";
        }
        if (nextAlert !== hullAlertRef.current) {
          hullAlertRef.current = nextAlert;
          setHullAlert(nextAlert);
          if (nextAlert) beeps.play("warn");
        }

        if (hullIntegrityRef.current <= 0) {
          scoreRef.current += L9A_CONSOLATION_BONUS;
          void endRun(
            `Lost to the swarm · heroic failure · +${L9A_CONSOLATION_BONUS}`,
            "fail",
          );
          return;
        }
        // Even if the writer survives the duration, the siege wins —
        // that's the whole point of the twist. Fail at timeout.
        if (levelElapsedRef.current >= spec.maxDurationSec) {
          scoreRef.current += L9A_CONSOLATION_BONUS;
          void endRun(
            `Swarm overwhelmed the hull · +${L9A_CONSOLATION_BONUS}`,
            "fail",
          );
          return;
        }
      } else {
        // L9b — Worm's Rescue (WIN).
        l9ProgressRef.current = Math.min(
          1,
          l9ProgressRef.current + effectiveThrottle * L9B_RESCUE_RATE * dt,
        );
        const targetJostle = Math.min(0.5, 0.2 + l9ProgressRef.current * 0.3);
        jostleRef.current += (targetJostle - jostleRef.current) * dt * 2;

        if (l9ProgressRef.current >= 1) {
          scoreRef.current += L9B_WIN_BONUS;
          void endRun(
            `Worm's grace · expedition complete · +${L9B_WIN_BONUS}`,
            "win",
          );
          return;
        }
        if (levelElapsedRef.current >= spec.maxDurationSec) {
          scoreRef.current += L9B_CONSOLATION_BONUS;
          void endRun(
            `Worm moved on without you · +${L9B_CONSOLATION_BONUS} salvage`,
            "fail",
          );
          return;
        }
      }
    }

    // Publish HUD
    mgcRef.current.setHud({
      score: Math.max(0, Math.round(scoreRef.current)),
      lives: 3,
    });
  };

  useEffect(() => {
    if (levelRef.current === 1) surgeAnnouncedRef.current = false;
  }, [gameOverReason]);

  // ---- Beacon tap ---- //
  const onBeaconTap = () => {
    if (!showBeacon || beaconDroppedRef.current) return;
    beaconDroppedRef.current = true;
    scoreRef.current += BEACON_BONUS;
    setShowBeacon(false);
    beaconDeadlineRef.current = null;
    setBrief(`BEACON DROPPED · +${BEACON_BONUS}`);
    setTimeout(() => setBrief(null), 1600);
    beeps.play("chime");
  };

  const onExit = () => {
    router.replace("/salihub/innards" as any);
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: Math.max(0, Math.floor(width)), h: Math.max(0, Math.floor(height)) });
  };

  const level = levelRef.current;
  const levelSpec = innardsLevel(level);

  return (
    <View style={styles.root} onLayout={onLayout}>
      {/* Background scene */}
      {box.w > 0 && box.h > 0 ? (
        level === 1 ? (
          <IntroScene
            width={box.w}
            height={box.h}
            progress={Math.min(1, levelElapsedRef.current / INTRO_SEC)}
          />
        ) : level === 2 ? (
          <EsophagusScene
            width={box.w}
            height={box.h}
            scroll={scrollRef.current}
            bank={bankRef.current}
            elapsed={levelElapsedRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
          />
        ) : level === 3 ? (
          <StomachScene
            width={box.w}
            height={box.h}
            scroll={scrollRef.current}
            bank={bankRef.current}
            elapsed={levelElapsedRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
            flash={photoFlashRef.current}
          />
        ) : level === 4 ? (
          <AcidScene
            width={box.w}
            height={box.h}
            elapsed={levelElapsedRef.current}
            bank={bankRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
            integrity={hullIntegrityRef.current}
            splash={splashRef.current}
          />
        ) : level === 5 ? (
          <LedgeScene
            width={box.w}
            height={box.h}
            elapsed={levelElapsedRef.current}
            bank={bankRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
            flushPct={flushPctRef.current}
          />
        ) : level === 6 ? (
          <FlushScene
            width={box.w}
            height={box.h}
            elapsed={levelElapsedRef.current}
            scroll={scrollRef.current}
            bank={bankRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
          />
        ) : level === 7 ? (
          <StabScene
            width={box.w}
            height={box.h}
            elapsed={levelElapsedRef.current}
            bank={bankRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
            stabPct={stabPctRef.current}
          />
        ) : level === 8 ? (
          <CrestScene
            width={box.w}
            height={box.h}
            elapsed={levelElapsedRef.current}
            bank={bankRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
            crestPct={crestPctRef.current}
          />
        ) : (
          <EndgameScene
            width={box.w}
            height={box.h}
            elapsed={levelElapsedRef.current}
            bank={bankRef.current}
            paperTop={levelSpec.paperTop}
            paperBottom={levelSpec.paperBottom}
            mode={(l8SiegeRef.current ? "siege" : "rescue") as EndgameMode}
            progress={
              l8SiegeRef.current
                ? l9WbcProgressRef.current
                : l9ProgressRef.current
            }
          />
        )
      ) : null}

      {/* Cockpit chrome — only once the pill has been swallowed (L2+) */}
      {level >= 2 && box.w > 0 && box.h > 0 ? (
        <InnardsCockpitView
          width={box.w}
          height={box.h}
          throttle={throttleRef.current}
          depth={depthRef.current}
          jostle={jostleRef.current}
          warning={warning}
          hullIntegrity={
            level === 4 || (level === 9 && l8SiegeRef.current)
              ? hullIntegrityRef.current
              : null
          }
          secondary={
            level === 5
              ? { label: "FLUSH", value: flushPctRef.current, tone: "blue" }
              : level === 7
              ? { label: "STAB", value: stabPctRef.current, tone: "pink" }
              : level === 8
              ? { label: "CREST", value: crestPctRef.current, tone: "purple" }
              : level === 9 && !l8SiegeRef.current
              ? { label: "RESCUE", value: l9ProgressRef.current, tone: "green" }
              : null
          }
        />
      ) : null}

      {/* Brief banner — intro / event lines */}
      {brief ? (
        <View style={styles.briefBanner} pointerEvents="none" testID="innards-brief-banner">
          <Text style={styles.briefBannerText}>{brief}</Text>
        </View>
      ) : null}

      {/* Warning banner — only on L1 since cockpit shows it on L2+ */}
      {warning && level < 2 ? (
        <View style={styles.warnBanner} pointerEvents="none" testID="innards-warn-banner">
          <Text style={styles.warnBannerText}>{warning}</Text>
        </View>
      ) : null}

      {/* Dedicated hull-alert banner (L4 + L9a siege). Renders
          beneath the brief banner so it doesn't fight with
          floor-stuck warnings or level-intro briefs. */}
      {hullAlert && (level === 4 || level === 9) && !gameOverReason ? (
        <View style={styles.hullAlert} pointerEvents="none" testID="innards-hull-alert">
          <Text style={styles.hullAlertText}>{hullAlert}</Text>
        </View>
      ) : null}

      {/* Floor-stuck label — only shown on L1 (L2+ renders it inside
          the cockpit via the `warning` prop, so we don't double up). */}
      {floorStuck && level < 2 ? (
        <View style={styles.floorPill} pointerEvents="none" testID="innards-hud-warning">
          <Text style={styles.floorPillText}>
            THROTTLE FLOOR · STUCK AT LEVEL MINIMUM
          </Text>
        </View>
      ) : null}

      {/* Beacon tap button — only during the 5s window */}
      {showBeacon && !gameOverReason ? (
        <Pressable
          onPress={onBeaconTap}
          style={styles.beaconBtn}
          testID="innards-beacon-btn"
        >
          <View style={styles.beaconInner}>
            <Text style={styles.beaconKicker}>HOMING BEACON</Text>
            <Text style={styles.beaconTitle}>TAP TO DROP</Text>
            <View style={styles.beaconBar}>
              <View style={[styles.beaconFill, { width: `${Math.round(beaconProgress * 100)}%` }]} />
            </View>
          </View>
        </Pressable>
      ) : null}

      {/* Mini HUD (level + depth) — always visible */}
      <View style={styles.hudStrip} pointerEvents="none" testID="innards-hud-strip">
        <Text style={styles.hudItem}>L{level}/9 · {levelSpec.name.toUpperCase()}</Text>
      </View>

      {/* Game-over debrief */}
      <InnardsGameOverCard
        reason={gameOverReason}
        recap={recap}
        fallbackLevel={level}
        fallbackLevelName={levelSpec.name}
        fallbackScore={Math.max(0, Math.round(scoreRef.current))}
        viewportH={box.h}
        onReplay={resetRun}
        onInstantRematch={resetRun}
        onExit={onExit}
      />
    </View>
  );
}

// ----------------------------------------------------------------- //
// Esophagus / tunnel background scene                               //
// ----------------------------------------------------------------- //

// L2 timing constants (duplicated here as locals so the scene stays
// self-contained; kept in sync with the tunables at the top of file)
const SCENE_SURGE_AT = 5;
const SCENE_SURGE_LEN = 2.4;

function EsophagusScene({
  width,
  height,
  scroll,
  bank,
  elapsed,
  paperTop,
  paperBottom,
}: {
  width: number;
  height: number;
  scroll: number;
  bank: number;
  elapsed: number;
  paperTop: string;
  paperBottom: string;
}) {
  const cx = width / 2 + bank * 24; // tiny lateral drift from steering
  const cy = height * 0.46;
  const stroke = "#7F1D1D";
  const wallDark = "#7F1D1D";
  const wallMid = "#B91C1C";

  // Uvula fades out over the first ~2 seconds (we've just passed it)
  const uvulaOpacity = Math.max(0, 1 - elapsed / 2);

  // Surge state
  const inSurge =
    elapsed >= SCENE_SURGE_AT && elapsed < SCENE_SURGE_AT + SCENE_SURGE_LEN;
  const surgePhase = inSurge
    ? (elapsed - SCENE_SURGE_AT) / SCENE_SURGE_LEN
    : 0;

  // The tunnel is a stack of concentric rings scrolling toward the
  // viewer. Each ring's radius pulses with a sine wave of `scroll`
  // to mimic peristaltic contractions of the esophageal muscle.
  const RINGS = 12;
  const maxR = Math.min(width, height) * 0.62;
  const rings = Array.from({ length: RINGS }).map((_, i) => {
    const phase = ((i + (scroll % 1)) / RINGS) % 1;
    // Peristalsis factor — a sine riding with scroll
    const peri = 1 + Math.sin(phase * Math.PI * 2 + scroll * 2) * 0.08;
    const r = maxR * (1 - phase) * peri;
    const alpha = 0.22 + phase * 0.6;
    return { r, alpha, phase, peri };
  });

  // A few mucus droplet streams flowing past the camera. Each has
  // a stable angular position and scrolls outward along that ray.
  const DROPLETS = 14;
  const droplets = Array.from({ length: DROPLETS }).map((_, i) => {
    const ang = (i * 2.399) % (Math.PI * 2); // golden-angle-ish
    const phase = ((i * 0.37 + scroll) % 1);
    const r = maxR * (0.2 + phase * 0.95);
    const dx = cx + Math.cos(ang) * r;
    const dy = cy + Math.sin(ang) * r * 0.72;
    const radius = 2 + phase * 5;
    const opacity = 0.35 + phase * 0.5;
    return { dx, dy, radius, opacity, phase };
  });

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="tunnelGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="wallSheen" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#F9A8D4" stopOpacity={0.9} />
          <Stop offset="0.5" stopColor="#F9A8D4" stopOpacity={0} />
          <Stop offset="1" stopColor="#F9A8D4" stopOpacity={0.9} />
        </LinearGradient>
        <LinearGradient id="waterSurge" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#38BDF8" stopOpacity={0.9} />
          <Stop offset="0.6" stopColor="#0EA5E9" stopOpacity={0.4} />
          <Stop offset="1" stopColor="#0EA5E9" stopOpacity={0} />
        </LinearGradient>
      </Defs>

      {/* Fleshy wall base */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#tunnelGrad)" />

      {/* Tunnel ring stack with peristalsis */}
      {rings
        .sort((a, b) => b.r - a.r)
        .map((ring, i) => (
          <Circle
            key={`ring-${i}`}
            cx={cx}
            cy={cy}
            r={ring.r}
            fill="none"
            stroke={wallDark}
            strokeWidth={2.6 - ring.phase * 1.2}
            opacity={ring.alpha}
          />
        ))}

      {/* Secondary rings offset for muscle striations */}
      {rings
        .filter((_, i) => i % 2 === 0)
        .map((ring, i) => (
          <Circle
            key={`ring2-${i}`}
            cx={cx}
            cy={cy}
            r={ring.r * 0.96}
            fill="none"
            stroke={wallMid}
            strokeWidth={1.2}
            opacity={ring.alpha * 0.5}
          />
        ))}

      {/* Side sheen overlay (hints at a glossy, wet mucosa) */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#wallSheen)" opacity={0.25} />

      {/* Inner dark core — deeper gut ahead */}
      <Circle cx={cx} cy={cy} r={maxR * 0.14} fill="#450A0A" opacity={0.85} />
      <Circle cx={cx} cy={cy} r={maxR * 0.08} fill="#1F0404" opacity={0.95} />

      {/* Mucus droplet stream */}
      {droplets.map((d, i) => (
        <G key={`dp-${i}`}>
          <Circle
            cx={d.dx}
            cy={d.dy}
            r={d.radius}
            fill="#FBCFE8"
            opacity={d.opacity * 0.7}
          />
          <Circle
            cx={d.dx - d.radius * 0.3}
            cy={d.dy - d.radius * 0.3}
            r={d.radius * 0.3}
            fill="#F8FAFC"
            opacity={d.opacity * 0.6}
          />
        </G>
      ))}

      {/* Uvula — hanging teardrop at the top, fades out as we
          descend. Rendered after rings so it layers above the mouth
          opening. */}
      {uvulaOpacity > 0.02 ? (
        <G opacity={uvulaOpacity}>
          <Path
            d={`M${cx - 12} 0
                Q${cx - 14} 20 ${cx - 6} 34
                Q${cx} 42 ${cx + 6} 34
                Q${cx + 14} 20 ${cx + 12} 0 Z`}
            fill="#F9A8D4"
            stroke={stroke}
            strokeWidth={1.8}
          />
          <Path
            d={`M${cx - 4} 14 Q${cx} 24 ${cx + 4} 14`}
            fill="none"
            stroke="#BE185D"
            strokeWidth={1}
          />
        </G>
      ) : null}

      {/* Water surge cascade — fills top of frame during the 2.4s
          surge window, growing then receding. */}
      {inSurge ? (
        <G opacity={0.85 * (1 - Math.abs(surgePhase - 0.5) * 1.3)}>
          <Rect x={0} y={0} width={width} height={height * 0.6} fill="url(#waterSurge)" />
          {/* Foamy crests */}
          {Array.from({ length: 6 }).map((_, i) => {
            const fx = (width * (i + 0.5 + Math.sin(elapsed * 4 + i) * 0.1)) / 6;
            const fy = height * (0.08 + (i % 3) * 0.08);
            return (
              <Circle
                key={`foam-${i}`}
                cx={fx}
                cy={fy}
                r={6 + (i % 3) * 2}
                fill="#F0F9FF"
                opacity={0.8}
              />
            );
          })}
          {/* Streak lines rushing down */}
          {Array.from({ length: 10 }).map((_, i) => {
            const sx = (width * i) / 10 + (Math.sin(elapsed * 6 + i) * 4);
            return (
              <Line
                key={`stk-${i}`}
                x1={sx}
                y1={0}
                x2={sx + 3}
                y2={height * 0.55}
                stroke="#BAE6FD"
                strokeWidth={1.4}
                opacity={0.7}
              />
            );
          })}
        </G>
      ) : null}

      {/* Faint grid lines for consistency with the other SALIHUB
          games (graph-paper hint) */}
      <G opacity={0.08}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`h-${i}`}
            x1={0}
            y1={(height * (i + 1)) / 9}
            x2={width}
            y2={(height * (i + 1)) / 9}
            stroke={stroke}
            strokeWidth={0.7}
          />
        ))}
      </G>
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0F172A", overflow: "hidden" },
  briefBanner: {
    position: "absolute",
    top: 10,
    alignSelf: "center",
    left: "25%",
    right: "25%",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.86)",
    alignItems: "center",
  },
  briefBannerText: {
    color: "#F9FAFB",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.6,
    textAlign: "center",
  },
  warnBanner: {
    position: "absolute",
    top: 72,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#B91C1C",
  },
  warnBannerText: {
    color: "#FEF2F2",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  hullAlert: {
    position: "absolute",
    top: 72,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#DC2626",
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  hullAlertText: {
    color: "#FEF2F2",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  floorPill: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#DC2626",
  },
  floorPillText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  beaconBtn: {
    position: "absolute",
    right: 14,
    top: 72,
    borderRadius: 14,
    overflow: "hidden",
  },
  beaconInner: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "#15803D",
    alignItems: "center",
    gap: 4,
    minWidth: 140,
  },
  beaconKicker: {
    color: "#BBF7D0",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  beaconTitle: {
    color: "#F0FDF4",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  beaconBar: {
    marginTop: 2,
    height: 4,
    width: 120,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.3)",
    overflow: "hidden",
  },
  beaconFill: {
    height: 4,
    backgroundColor: "#FDE68A",
    borderRadius: 999,
  },
  hudStrip: {
    position: "absolute",
    left: 10,
    top: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.75)",
  },
  hudItem: {
    color: "#F9FAFB",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
});
