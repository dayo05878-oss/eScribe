// Space — the SALIHUB cockpit game (Round 2).
// -----------------------------------------------------------------
// Adds the scripted mechanics on top of the Round-1 scaffolding:
//   • Launch rumble — the whole cockpit frame shakes for the first
//     ~2s of ignition (before the capsule clears the gantry).
//   • L2 coord lock — 5-second AI prompt to pin Earth's position.
//     Ignore it and a navigation failure arms, firing at L8 as a
//     mission-ending fatal error.
//   • L5 "Hitchhiker" — a tagon creature drops on the canopy, O₂
//     starts leaking. Player must wiggle PITCH + BANK fast enough
//     to build a shake-loose meter before the tank runs out.
//   • L6 "Twin Tagons" — two creatures (left + right), harder
//     shake threshold, debris still spawning.
//   • L7 "Quasar" — random bright bursts from upper-right hurl
//     energy projectiles that cost lives on contact.
//   • L9 "Event Horizon" — the black hole pulls the ship X toward
//     the well; score bonus scales with time-survived × throttle.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";
import Cockpit from "./cockpit";
import { LEVELS, level as levelSpec, throttleFloor } from "./levels";
import { useBeeps } from "./beeps";
import { hapticSelection } from "./haptics";
import { recordRun } from "./highscores";

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

const STAR_LAYERS = [
  { count: 30, speed: 0.08, size: 0.8 },
  { count: 22, speed: 0.18, size: 1.3 },
  { count: 12, speed: 0.32, size: 2.0 },
] as const;

const LEVEL_DURATION = 22;    // seconds per level before auto-advance
const SHIP_RADIUS = 14;       // central reticle (collision origin)
const INVULN_SECONDS = 1.2;

// Rumble envelope: first 2s of the 5s launch window gets the full
// shake, then it decays over the remaining 3s so the ride smooths
// out before orbit.
const RUMBLE_FULL = 2.0;      // seconds of full-amp rumble
const RUMBLE_TOTAL = 4.5;     // rumble tail length
const RUMBLE_AMP_PX = 6;      // peak translate in pixels

// Coord-lock prompt
const COORD_WINDOW_SEC = 5;
const COORD_FATAL_LEVEL = 8;  // when the ignored coord fault triggers

// L5 / L6 creature drill
const OXYGEN_LEAK_PER_SEC = 0.055; // ~18s to full depletion w/ 1 creature
const OXYGEN_REFILL_PER_SEC = 0.22;
const SHAKE_THRESHOLD_L5 = 1.0;
const SHAKE_THRESHOLD_L6 = 1.6;
const SHAKE_DECAY_PER_SEC = 0.35;  // meter leaks if you stop moving
const SHAKE_GAIN = 2.6;            // multiplier on |Δpitch| + |Δbank|

// L7 quasar
const QUASAR_BURST_EVERY = 3.5;
const QUASAR_PROJECTILES_PER_BURST = 3;
const QUASAR_RUMBLE_AMP = 3;

// L9 gravity
const BH_GRAV_STRENGTH = 0.05;
const BH_PULL_MAX = 0.2;          // cap on gravity pull magnitude (units/s)
const BH_RESIST_STRENGTH = 0.38;  // throttle push-back magnitude (units/s)
const BH_RAMP_SEC = 4;            // seconds for pull to ramp from 0 → full
const BH_CENTER_NX = 0.72;
const BH_CENTER_NY = 0.5;
const L9_START_SHIP_X = 0.2;
const L9_START_SHIP_Y = 0.35;
const L9_HORIZON_RADIUS = 0.08;
const L9_BONUS_PER_SEC = 6;

// ----------------------------------------------------------------- //
// Types                                                             //
// ----------------------------------------------------------------- //

type Sprite = {
  id: number;
  wx: number;
  y: number;
  born: number;
  kind: "ink" | "rock-l" | "rock-s" | "sat" | "debris";
  size: number;
  rot: number;
  satVy: number;
};

type Burst = {
  id: number;
  // Screen-normalized start + velocity; bursts live in screen space,
  // not world space, because they come FROM the quasar glow in the
  // upper-right of the window.
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
};

type Creature = {
  id: number;
  side: "top" | "left" | "right";
  born: number;
};

// Per-level statistics kept across the whole run so the mission
// replay card can show a line per level reached. All numbers are
// cumulative *inside* that level — no cross-level math on this.
type LevelStat = {
  level: number;
  score: number;          // score accrued inside this level
  livesLost: number;      // lives taken by collisions on this level
  o2Low: boolean;         // oxygen dropped below 50% at some point
  o2Incidents: number;    // number of times oxygen crossed 50% down
  creaturesShaken: number;
  inkCollected: number;
  reached: string;        // ISO stamp when the writer first entered
};

// "Best moment" one-liner surfaced at the top of the recap card so
// the writer gets a story moment to remember the run by.
type BestMoment = {
  label: string;
  detail: string;
};

// ----------------------------------------------------------------- //
// Component                                                         //
// ----------------------------------------------------------------- //

export type SpaceCanvasProps = {
  state: MGCControlState | null;
};

export default function SpaceCanvas({ state }: SpaceCanvasProps) {
  const mgc = useMGC();
  const beeps = useBeeps();

  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [levelN, setLevelN] = useState(1);
  // Mirror `levelN` in a ref so the long-lived `step()` closure
  // (which only re-binds on `phase` change) always reads the
  // current level. Without this the game loop stays stuck on L1
  // forever — asteroids never spawn past 1, scores freeze, L9
  // gravity never activates, so the recap card can only ever
  // come from the Level 8 "Navigation lost" ending.
  const levelNRef = useRef(1);
  useEffect(() => {
    levelNRef.current = levelN;
  }, [levelN]);
  const [phase, setPhase] = useState<"launch" | "play">("launch");
  const [countdown, setCountdown] = useState(5);
  const [, setFrame] = useState(0);

  // Scripted UI state that needs to drive React re-renders.
  const [coordPromptOpen, setCoordPromptOpen] = useState(false);
  const [coordTimerLeft, setCoordTimerLeft] = useState(COORD_WINDOW_SEC);
  const [evasiveActive, setEvasiveActive] = useState(false);
  const [gameOver, setGameOver] = useState<string | null>(null);
  // Short banner that flashes when a new mechanic kicks in.
  const [mechanicBanner, setMechanicBanner] = useState<string | null>(null);
  const mechanicBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Flash a label (e.g. "COORD LOCK", "GRAVITY PULL") for ~1.6s.
  const flashMechanicBanner = useCallback((label: string) => {
    if (mechanicBannerTimerRef.current) {
      clearTimeout(mechanicBannerTimerRef.current);
    }
    setMechanicBanner(label);
    mechanicBannerTimerRef.current = setTimeout(() => {
      setMechanicBanner(null);
      mechanicBannerTimerRef.current = null;
    }, 1600);
  }, []);

  // Clean up the banner timer if the component unmounts mid-flash.
  useEffect(() => {
    return () => {
      if (mechanicBannerTimerRef.current) {
        clearTimeout(mechanicBannerTimerRef.current);
      }
    };
  }, []);

  // --- Latest control snapshot --------------------------------------
  const ctrlRef = useRef<MGCControlState | null>(state);
  ctrlRef.current = state;

  // --- Core world refs ----------------------------------------------
  const shipYRef = useRef(0.5);
  const shipRotRef = useRef(0);
  const shipXRef = useRef(0.5);
  const scrollRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const invulnRef = useRef(0);
  const spritesRef = useRef<Sprite[]>([]);
  const burstsRef = useRef<Burst[]>([]);
  const nextSpriteIdRef = useRef(1);
  const spawnTimersRef = useRef<Record<string, number>>({});
  const elapsedRef = useRef(0);
  const levelTimerRef = useRef(0);
  const launchProgressRef = useRef(0);
  const stuckRef = useRef({ last: 0 });
  const [stuckFlash, setStuckFlash] = useState(0);

  // --- Scripted mechanic refs ---------------------------------------
  // null = untouched, true = player locked it, false = ignored (arm
  // the fatal error for level 8).
  const coordsLockedRef = useRef<boolean | null>(null);
  const coordPromptStartRef = useRef(0);
  const coordPromptActiveRef = useRef(false);
  const oxygenRef = useRef(1);
  const creaturesRef = useRef<Creature[]>([]);
  const shakeEnergyRef = useRef(0);
  const shakeNeededRef = useRef(SHAKE_THRESHOLD_L5);
  const lastCtrlRef = useRef({ pitch: 0, bank: 0 });
  const quasarTimerRef = useRef(0);
  const l9SurvivedRef = useRef(0);
  const l9BonusRef = useRef(0);
  const fatalMsgRef = useRef<string | null>(null);

  // --- Run stats ----------------------------------------------------
  // Cumulative stats per level reached, rebuilt on every `reset`.
  // The recap card, highscores, and the "best moment" line all read
  // from here when the mission ends.
  const statsRef = useRef<Map<number, LevelStat>>(new Map());
  // Per-level score baseline so `score accrued on this level` doesn't
  // bleed over from earlier levels.
  const levelScoreStartRef = useRef(0);
  // Oxygen hysteresis — only count a new incident after O₂ has
  // climbed back above 70% so we don't tick for every 1Hz blip.
  const o2IncidentArmedRef = useRef(true);
  // Peak score delta in a short window — drives the "Hot Streak"
  // best-moment line.
  const peakStreakRef = useRef(0);
  const streakWindowRef = useRef({ start: 0, score: 0 });
  // Tracks the longest no-hit streak (seconds since last life lost).
  const lastHitAtRef = useRef(0);
  const longestNoHitRef = useRef(0);
  // L9: closest approach to the event horizon (lower = closer).
  const bhClosestXRef = useRef(1);

  // Snapshot of the completed run surfaced on the Game-Over card.
  const [recap, setRecap] = useState<{
    stats: LevelStat[];
    moments: BestMoment[];
    finalScore: number;
    maxLevel: number;
    rank: { slot: number | null; isNewRecord: boolean; previousBest: number | null } | null;
  } | null>(null);

  // --- Starfield (one-time) -----------------------------------------
  const stars = useMemo(() => {
    const out: { x: number; y: number; layer: number }[] = [];
    STAR_LAYERS.forEach((layer, li) => {
      for (let i = 0; i < layer.count; i++) {
        out.push({
          x: pseudo(li * 1000 + i * 2),
          y: pseudo(li * 1000 + i * 2 + 1),
          layer: li,
        });
      }
    });
    return out;
  }, []);

  // --- Push current level to MGC HUD --------------------------------
  useEffect(() => {
    mgc.setLevel(levelN);
  }, [levelN, mgc]);

  // --- Level-entry scripting ---------------------------------------
  // Runs whenever we land on a new level. Each case sets up the
  // scripted mechanic and wires beeps + UI.
  useEffect(() => {
    if (phase !== "play") return;

    // Initialise or extend this level's stat row and reset the
    // per-level score baseline so "score on this level" is clean.
    if (!statsRef.current.has(levelN)) {
      statsRef.current.set(levelN, {
        level: levelN,
        score: 0,
        livesLost: 0,
        o2Low: false,
        o2Incidents: 0,
        creaturesShaken: 0,
        inkCollected: 0,
        reached: new Date().toISOString(),
      });
    }
    levelScoreStartRef.current = scoreRef.current;
    o2IncidentArmedRef.current = true;
    // Reset streak window — hot streaks are per-level so we don't
    // credit a L2 blip to L9's bh survival.
    streakWindowRef.current = { start: elapsedRef.current, score: scoreRef.current };

    if (levelN === 2) {
      coordPromptActiveRef.current = true;
      coordPromptStartRef.current = elapsedRef.current;
      setCoordPromptOpen(true);
      setCoordTimerLeft(COORD_WINDOW_SEC);
      beeps.play("warn");
      flashMechanicBanner("COORD LOCK");
    }

    if (levelN === 5) {
      creaturesRef.current = [
        { id: nextSpriteIdRef.current++, side: "top", born: elapsedRef.current },
      ];
      shakeEnergyRef.current = 0;
      shakeNeededRef.current = SHAKE_THRESHOLD_L5;
      setEvasiveActive(true);
      beeps.play("warn");
      flashMechanicBanner("OXYGEN LEAK");
    }

    if (levelN === 6) {
      // L6 starts with the debris field; a few seconds in, two tagons
      // drop on the hull. We schedule that via a timeout so writers
      // still get the "navigating debris, feeling confident…" moment.
      const t = setTimeout(() => {
        creaturesRef.current = [
          { id: nextSpriteIdRef.current++, side: "left", born: elapsedRef.current },
          { id: nextSpriteIdRef.current++, side: "right", born: elapsedRef.current },
        ];
        shakeEnergyRef.current = 0;
        shakeNeededRef.current = SHAKE_THRESHOLD_L6;
        setEvasiveActive(true);
        beeps.play("warn");
        flashMechanicBanner("TWIN HITCHHIKERS");
      }, 6000);
      return () => clearTimeout(t);
    }

    if (levelN === 7) {
      quasarTimerRef.current = elapsedRef.current + 1.2; // first burst
      flashMechanicBanner("QUASAR");
    }

    if (levelN === 9) {
      // Position the ship far from the BH so the player has breathing
      // room and actual agency (pitch away, throttle to resist). BH
      // sits at (0.72, 0.5); start them on the left and slightly up.
      shipXRef.current = L9_START_SHIP_X;
      shipYRef.current = L9_START_SHIP_Y;
      bhClosestXRef.current = 1;
      l9SurvivedRef.current = 0;
      l9BonusRef.current = 0;
      flashMechanicBanner("GRAVITY PULL");
    }

    if (levelN === COORD_FATAL_LEVEL) {
      // Fatal error arms the moment we hit L8 if Earth coords were
      // never locked. Gives one dramatic beat before mission end.
      if (coordsLockedRef.current === false) {
        setTimeout(() => {
          triggerGameOver("Navigation lost — Earth coordinates unset.");
        }, 1800);
        beeps.play("warn");
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelN, phase]);

  // --- Lifecycle: launch sequence -----------------------------------
  useEffect(() => {
    if (phase !== "launch") return;
    let raf: number | null = null;
    let t0: number | null = null;
    let lastCount = 6;
    let lastHaptic = -1;
    const tick = (t: number) => {
      if (t0 == null) t0 = t;
      const elapsed = (t - t0) / 1000;
      const left = Math.max(0, 5 - elapsed);
      const next = Math.ceil(left);
      if (next < lastCount) {
        lastCount = next;
        if (next > 0) beeps.play("alert");
        else beeps.play("launch");
      }
      // Rumble haptics — tick ~8×/s during the first 2s after
      // ignition (elapsed >= 5s is actually post-countdown, but the
      // visual rumble starts from launchProgress≈1 onward). We fire
      // from t=3s onward (last 2s of countdown + first 2s of ascent)
      // to give the "ignition is rattling the capsule" feeling.
      const sinceIgnition = elapsed - 3;
      if (sinceIgnition >= 0 && sinceIgnition < RUMBLE_FULL + 1) {
        const bucket = Math.floor(sinceIgnition * 8);
        if (bucket !== lastHaptic) {
          lastHaptic = bucket;
          hapticSelection();
        }
      }
      setCountdown(next);
      launchProgressRef.current = Math.min(1, elapsed / 5);
      if (elapsed >= 5.1) {
        setPhase("play");
        mgc.setHud({ score: 0, lives: 3 });
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf != null) cancelAnimationFrame(raf);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // --- Layout --------------------------------------------------------
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: Math.max(1, width), h: Math.max(1, height) });
  };

  // --- Reset ---------------------------------------------------------
  const reset = useCallback(() => {
    shipXRef.current = 0.5;
    shipYRef.current = 0.5;
    shipRotRef.current = 0;
    scrollRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    invulnRef.current = 0;
    spritesRef.current = [];
    burstsRef.current = [];
    creaturesRef.current = [];
    nextSpriteIdRef.current = 1;
    spawnTimersRef.current = {};
    elapsedRef.current = 0;
    levelTimerRef.current = 0;
    launchProgressRef.current = 0;
    coordsLockedRef.current = null;
    coordPromptActiveRef.current = false;
    oxygenRef.current = 1;
    shakeEnergyRef.current = 0;
    quasarTimerRef.current = 0;
    l9SurvivedRef.current = 0;
    l9BonusRef.current = 0;
    fatalMsgRef.current = null;
    statsRef.current = new Map();
    levelScoreStartRef.current = 0;
    o2IncidentArmedRef.current = true;
    peakStreakRef.current = 0;
    streakWindowRef.current = { start: 0, score: 0 };
    lastHitAtRef.current = 0;
    longestNoHitRef.current = 0;
    bhClosestXRef.current = 1;
    setRecap(null);
    setGameOver(null);
    setCoordPromptOpen(false);
    setEvasiveActive(false);
    setLevelN(1);
    setPhase("launch");
    setCountdown(5);
    mgc.setHud({ score: 0, lives: 3 });
  }, [mgc]);

  const jumpToLevel = useCallback(
    (n: number) => {
      const next = Math.max(1, Math.min(LEVELS.length, n));
      spritesRef.current = [];
      burstsRef.current = [];
      creaturesRef.current = [];
      spawnTimersRef.current = {};
      levelTimerRef.current = 0;
      invulnRef.current = 0;
      oxygenRef.current = 1;
      shakeEnergyRef.current = 0;
      setEvasiveActive(false);
      setCoordPromptOpen(false);
      coordPromptActiveRef.current = false;
      // Reposition the ship when entering L9 so the player has
      // breathing room before the black hole's gravity dominates.
      // BH sits at (0.72, 0.5); start the ship far left + slightly
      // off-axis so there's pitch work to do, not just throttle.
      if (next === 9) {
        shipXRef.current = L9_START_SHIP_X;
        shipYRef.current = L9_START_SHIP_Y;
        bhClosestXRef.current = 1;
        l9SurvivedRef.current = 0;
        l9BonusRef.current = 0;
      }
      setLevelN(next);
      setPhase("play");
      beeps.play("chime");
    },
    [beeps],
  );

  // --- Scripted-action helpers --------------------------------------
  const lockCoords = useCallback(() => {
    coordsLockedRef.current = true;
    coordPromptActiveRef.current = false;
    setCoordPromptOpen(false);
    beeps.play("chime");
    // Reward: a small score blip for finishing the drill correctly.
    scoreRef.current += 12;
    mgc.setHud({ score: Math.floor(scoreRef.current) });
  }, [beeps, mgc]);

  const dismissCoords = useCallback(() => {
    coordsLockedRef.current = false;
    coordPromptActiveRef.current = false;
    setCoordPromptOpen(false);
  }, []);

  const triggerGameOver = useCallback(
    (msg: string) => {
      // Guard against re-entry — a late sprite collision landing on
      // the same frame we crossed the event horizon shouldn't
      // overwrite the recap.
      if (fatalMsgRef.current) return;
      fatalMsgRef.current = msg;
      setGameOver(msg);
      // Clear any flashing mechanic banner so it can't overlap the
      // Mission Replay recap card.
      if (mechanicBannerTimerRef.current) {
        clearTimeout(mechanicBannerTimerRef.current);
        mechanicBannerTimerRef.current = null;
      }
      setMechanicBanner(null);
      beeps.play("warn");
      hapticSelection();

      // Always read the freshest level from the ref — this callback
      // is captured by `step()` when `phase` flips to "play", so the
      // enclosed `levelN` prop would freeze at that moment.
      const curLevel = levelNRef.current;
      // Finalise the current level's score so the row isn't stale.
      const curStat = statsRef.current.get(curLevel);
      if (curStat) {
        curStat.score = Math.max(
          0,
          scoreRef.current - levelScoreStartRef.current,
        );
      }

      // Snapshot every level we touched, sorted ascending.
      const statsSnapshot = Array.from(statsRef.current.values())
        .map((s) => ({ ...s, score: Math.floor(s.score) }))
        .sort((a, b) => a.level - b.level);
      const finalScore = Math.floor(scoreRef.current);
      const maxLevel = statsSnapshot.length
        ? statsSnapshot[statsSnapshot.length - 1].level
        : curLevel;

      // Build the "best moments" list — up to 4 lines picked from
      // whatever actually happened in the run.
      const moments: BestMoment[] = [];
      const topLvl = statsSnapshot.reduce<LevelStat | null>(
        (acc, s) => (acc && acc.score >= s.score ? acc : s),
        null,
      );
      if (topLvl && topLvl.score > 0) {
        moments.push({
          label: "TOP LEVEL",
          detail: `L${topLvl.level} · ${topLvl.score} pts`,
        });
      }
      const totalShaken = statsSnapshot.reduce(
        (n, s) => n + s.creaturesShaken,
        0,
      );
      if (totalShaken > 0) {
        moments.push({
          label: "CREATURES SHAKEN",
          detail: `${totalShaken} wrangled`,
        });
      }
      const totalInk = statsSnapshot.reduce((n, s) => n + s.inkCollected, 0);
      if (totalInk > 0) {
        moments.push({ label: "INK COLLECTED", detail: `${totalInk} wells` });
      }
      if (bhClosestXRef.current < 1) {
        // Ship starts L9 at (L9_START_SHIP_X, L9_START_SHIP_Y);
        // horizon radius is L9_HORIZON_RADIUS. Normalise so
        // "100% into the well" means the ship actually crossed, 0%
        // means it never left its entry distance.
        const startDist = Math.hypot(
          BH_CENTER_NX - L9_START_SHIP_X,
          BH_CENTER_NY - L9_START_SHIP_Y,
        );
        const progress = clamp01(
          (startDist - bhClosestXRef.current) /
            Math.max(0.001, startDist - L9_HORIZON_RADIUS),
        );
        moments.push({
          label: "EVENT HORIZON",
          detail: `${Math.round(progress * 100)}% into the well`,
        });
      }
      if (l9BonusRef.current > 0 && moments.length < 4) {
        moments.push({
          label: "GRAVITY BONUS",
          detail: `+${Math.floor(l9BonusRef.current)} pts`,
        });
      }
      if (moments.length === 0) {
        moments.push({
          label: "BRIEF RUN",
          detail: "Try pushing deeper next time.",
        });
      }

      // Surface the recap immediately with `rank: null`, then fill
      // in the leaderboard slot once AsyncStorage answers. This way
      // the card never blocks on I/O.
      setRecap({
        stats: statsSnapshot,
        moments: moments.slice(0, 4),
        finalScore,
        maxLevel,
        rank: null,
      });
      recordRun({ score: finalScore, maxLevel, reason: msg })
        .then((rankInfo) => {
          setRecap((prev) =>
            prev
              ? {
                  ...prev,
                  rank: {
                    slot: rankInfo.slot,
                    isNewRecord: rankInfo.isNewRecord,
                    previousBest: rankInfo.previousBest?.score ?? null,
                  },
                }
              : prev,
          );
        })
        .catch(() => {
          // Storage failure is non-fatal; the card stays with rank
          // null and just doesn't show the leaderboard line.
        });
    },
    [beeps],
  );

  // --- Game loop ----------------------------------------------------
  useEffect(() => {
    let raf: number | null = null;
    let last = nowSeconds();
    const tick = () => {
      const t = nowSeconds();
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      if (!fatalMsgRef.current && phase === "play") step(dt);
      setFrame((f) => (f + 1) & 0xffff);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf != null) cancelAnimationFrame(raf);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function step(dt: number) {
    const c = ctrlRef.current;
    if (!c) return;
    // Read the *current* level through the ref — the step closure
    // was captured when `phase` flipped to "play", so the enclosed
    // `levelN` prop would freeze at the value it had when gameplay
    // started (and never advance past L1). The ref is updated in
    // the useEffect tied to the `levelN` state.
    const levelN = levelNRef.current;
    elapsedRef.current += dt;
    levelTimerRef.current += dt;
    const spec = levelSpec(levelN);

    // --- Coord-lock countdown -------------------------------------
    if (coordPromptActiveRef.current) {
      const left = Math.max(
        0,
        COORD_WINDOW_SEC - (elapsedRef.current - coordPromptStartRef.current),
      );
      setCoordTimerLeft(left);
      if (left <= 0) dismissCoords();
    }

    // --- Throttle floor enforcement -------------------------------
    const floor = throttleFloor(levelN);
    let effectiveThrottle = c.throttle;
    if (c.throttle < floor - 0.01) {
      effectiveThrottle = floor;
      const now = elapsedRef.current;
      if (now - stuckRef.current.last > 0.9) {
        stuckRef.current.last = now;
        beeps.play("alert");
        setStuckFlash((v) => v + 1);
      }
    }

    // World speed from throttle + direction
    let worldDir = 1;
    if (c.direction === "neutral") worldDir = 0.3;
    if (c.direction === "reverse") worldDir = -1;
    const worldSpeed = effectiveThrottle * 0.65 * worldDir;
    scrollRef.current += worldSpeed * dt;

    // Pitch → vertical
    const targetY = 0.5 - c.pitch * 0.38;
    shipYRef.current += (targetY - shipYRef.current) * clamp01(dt * 4);

    // Bank → horizontal drift + visual rotation
    const bankDrift = c.bank * 0.45;
    shipXRef.current = clamp(0.1, shipXRef.current + bankDrift * dt, 0.9);
    const targetRot = c.bank * 28;
    shipRotRef.current += (targetRot - shipRotRef.current) * clamp01(dt * 8);

    // L9: gravity pull drags the ship toward the black hole (which
    // sits at 0.72/0.5). Throttle fights the pull, bank nudges
    // vertically off-axis. The run ends when the ship crosses the
    // event horizon — i.e. when the Euclidean distance from the BH
    // center drops under a small threshold.
    if (spec.theme === "black-hole") {
      const dx = BH_CENTER_NX - shipXRef.current;
      const dy = BH_CENTER_NY - shipYRef.current;
      // Softened squared distance (keeps pull finite near the core).
      const d2 = dx * dx + dy * dy + 0.05;
      const invD = 1 / Math.sqrt(d2);
      // Ramp the pull in over the first ~3s of L9 so the player gets
      // a moment to read the field before being yanked. After ramp,
      // the pull magnitude is also capped so it can't exceed what a
      // full-throttle resist can beat.
      const l9Time = l9SurvivedRef.current;
      const ramp = clamp01(l9Time / BH_RAMP_SEC);
      const rawPull = BH_GRAV_STRENGTH * ramp / Math.max(d2, 0.02);
      const pullMag = Math.min(rawPull, BH_PULL_MAX);
      // Pull vector points from ship → BH center.
      const pullX = (dx * invD) * pullMag;
      const pullY = (dy * invD) * pullMag;
      // Resist points AWAY from BH. Only throttle ABOVE the level's
      // throttle floor contributes — otherwise passive players (sitting
      // at the floor) get free resist and never die.
      const throttleAboveFloor = clamp01(
        (effectiveThrottle - floor) / Math.max(0.001, 1 - floor),
      );
      const resistMag = throttleAboveFloor * BH_RESIST_STRENGTH;
      const resistX = (-dx * invD) * resistMag;
      const resistY = (-dy * invD) * resistMag;
      shipXRef.current = clamp(
        0.05,
        shipXRef.current + (pullX + resistX) * dt,
        0.95,
      );
      shipYRef.current = clamp(
        0.05,
        shipYRef.current + (pullY + resistY) * dt,
        0.95,
      );
      // Measure distance after the update for the fatal check +
      // closest-approach recap stat.
      const distFromBh = Math.hypot(
        BH_CENTER_NX - shipXRef.current,
        BH_CENTER_NY - shipYRef.current,
      );
      if (distFromBh < bhClosestXRef.current) {
        bhClosestXRef.current = distFromBh;
      }
      // Survival bonus accrues each tick we're alive on L9 (accrues
      // first so the final bonus isn't always 0 on near-instant ends).
      l9SurvivedRef.current += dt;
      const bonus = L9_BONUS_PER_SEC * effectiveThrottle * dt;
      l9BonusRef.current += bonus;
      scoreRef.current += bonus;
      if (distFromBh < L9_HORIZON_RADIUS) {
        triggerGameOver("Crossed the event horizon.");
      }
    }

    // Invuln cooldown
    if (invulnRef.current > 0) invulnRef.current = Math.max(0, invulnRef.current - dt);

    // Base per-level score
    scoreRef.current += spec.scoreRate * effectiveThrottle * dt;
    mgc.setHud({ score: Math.floor(scoreRef.current) });

    // --- Creature drill (L5 / L6) --------------------------------
    if (creaturesRef.current.length > 0) {
      // Oxygen leaks faster per creature.
      const leak = OXYGEN_LEAK_PER_SEC * creaturesRef.current.length;
      oxygenRef.current = Math.max(0, oxygenRef.current - leak * dt);
      if (oxygenRef.current <= 0) {
        triggerGameOver("Oxygen depleted. Mission end.");
      }
      // Build shake-energy from control deltas.
      const dP = Math.abs(c.pitch - lastCtrlRef.current.pitch);
      const dB = Math.abs(c.bank - lastCtrlRef.current.bank);
      shakeEnergyRef.current = Math.max(
        0,
        shakeEnergyRef.current + (dP + dB) * SHAKE_GAIN - SHAKE_DECAY_PER_SEC * dt,
      );
      if (shakeEnergyRef.current >= shakeNeededRef.current) {
        // Shake the critter(s) loose.
        const shakenCount = creaturesRef.current.length;
        creaturesRef.current = [];
        shakeEnergyRef.current = 0;
        setEvasiveActive(false);
        beeps.play("chime");
        // Short recovery bonus + oxygen refill begins next frame.
        scoreRef.current += 20;
        mgc.setHud({ score: Math.floor(scoreRef.current) });
        const st = statsRef.current.get(levelN);
        if (st) st.creaturesShaken += shakenCount;
      }
    } else if (oxygenRef.current < 1) {
      // Auto-repair kicks in once no creatures remain.
      oxygenRef.current = Math.min(1, oxygenRef.current + OXYGEN_REFILL_PER_SEC * dt);
    }

    // Oxygen incident tracking — a single incident is "O₂ dropped
    // below 50% then recovered above 70%", so two separate dips in
    // the same level count as two incidents.
    if (oxygenRef.current < 0.5 && o2IncidentArmedRef.current) {
      o2IncidentArmedRef.current = false;
      const st = statsRef.current.get(levelN);
      if (st) {
        st.o2Low = true;
        st.o2Incidents += 1;
      }
    } else if (oxygenRef.current > 0.7 && !o2IncidentArmedRef.current) {
      o2IncidentArmedRef.current = true;
    }

    // Closest approach to the black hole — surfaces as a best moment.
    // (moved into the gravity block; this stub remains for clarity.)

    lastCtrlRef.current = { pitch: c.pitch, bank: c.bank };

    // NOTE: a legacy L9 closest-approach tracker used to live here
    // and compared `shipXRef.current` against `bhClosestXRef.current`
    // — that mixed an X coordinate with a Euclidean distance and
    // corrupted the "EVENT HORIZON xx% into the well" best-moment
    // line. The proper distance-based tracking now lives inside the
    // black-hole block above (around line 729).

    // --- Quasar bursts (L7) --------------------------------------
    if (spec.theme === "quasar") {
      if (elapsedRef.current >= quasarTimerRef.current) {
        // Spawn a cluster of projectiles from the upper-right glow.
        for (let i = 0; i < QUASAR_PROJECTILES_PER_BURST; i++) {
          const spread = (i - 1) * 0.12;
          burstsRef.current.push({
            id: nextSpriteIdRef.current++,
            x: 0.95,
            y: 0.08 + pseudo(nextSpriteIdRef.current * 7) * 0.15,
            vx: -(0.35 + pseudo(nextSpriteIdRef.current * 11) * 0.2),
            vy: 0.2 + spread + pseudo(nextSpriteIdRef.current * 13) * 0.1,
            born: elapsedRef.current,
          });
        }
        beeps.play("warn");
        quasarTimerRef.current = elapsedRef.current + QUASAR_BURST_EVERY;
      }
    }

    // Update bursts + cull
    const safe = size ?? { w: 1, h: 1 };
    const shipPxX = shipXRef.current * safe.w;
    const shipPxY = shipYRef.current * safe.h;
    const nextBursts: Burst[] = [];
    let burstHits = 0;
    for (const b of burstsRef.current) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -0.1 || b.y > 1.1 || elapsedRef.current - b.born > 6) continue;
      const bx = b.x * safe.w;
      const by = b.y * safe.h;
      const dx = bx - shipPxX;
      const dy = by - shipPxY;
      if (dx * dx + dy * dy < (SHIP_RADIUS + 10) * (SHIP_RADIUS + 10)) {
        if (invulnRef.current <= 0) {
          burstHits += 1;
          invulnRef.current = INVULN_SECONDS;
          continue;
        }
      }
      nextBursts.push(b);
    }
    burstsRef.current = nextBursts;

    // --- Spawn regular sprites -----------------------------------
    if (worldDir > 0 && effectiveThrottle > 0.05 && spec.sprites) {
      maybeSpawn("inkwell", spec.sprites.inkwell, 4, "ink", 7);
      maybeSpawn("asteroidLarge", spec.sprites.asteroidLarge, 16, "rock-l", 22);
      maybeSpawn("asteroidSmall", spec.sprites.asteroidSmall, 8, "rock-s", 11);
      maybeSpawn("satellite", spec.sprites.satellite, 10, "sat", 14);
      maybeSpawn("debris", spec.sprites.debris, 6, "debris", 9);
    }

    // --- Collide + cull sprites ----------------------------------
    const nextSprites: Sprite[] = [];
    let hudScoreDelta = 0;
    let hudLivesDelta = -burstHits;

    for (const sp of spritesRef.current) {
      if (sp.kind === "sat") sp.y += sp.satVy * dt;
      const screenNx = sp.wx - scrollRef.current;
      const sx = screenNx * safe.w;
      const sy = sp.y * safe.h;
      if (sx < -60 || sx > safe.w + 60 || sp.y < -0.1 || sp.y > 1.1) continue;
      if (elapsedRef.current - sp.born > 14) continue;

      const dx = sx - shipPxX;
      const dy = sy - shipPxY;
      const d2 = dx * dx + dy * dy;
      const hitR = SHIP_RADIUS + sp.size - 4;
      if (d2 < hitR * hitR) {
        if (sp.kind === "ink") {
          hudScoreDelta += 1;
          continue;
        }
        if (invulnRef.current <= 0) {
          hudLivesDelta -= 1;
          invulnRef.current = INVULN_SECONDS;
          continue;
        }
      }
      nextSprites.push(sp);
    }
    spritesRef.current = nextSprites;

    if (hudScoreDelta !== 0 || hudLivesDelta !== 0) {
      scoreRef.current += hudScoreDelta;
      livesRef.current = Math.max(0, livesRef.current + hudLivesDelta);
      if (hudLivesDelta < 0) beeps.play("warn");
      if (hudScoreDelta > 0) beeps.play("chime");
      mgc.setHud({
        score: Math.floor(scoreRef.current),
        lives: livesRef.current,
      });
      // Credit per-level counters so the mission replay card shows
      // accurate ink/lives numbers.
      const statHit = statsRef.current.get(levelN);
      if (statHit) {
        if (hudScoreDelta > 0) statHit.inkCollected += hudScoreDelta;
        if (hudLivesDelta < 0) statHit.livesLost += -hudLivesDelta;
      }
      if (livesRef.current <= 0) {
        triggerGameOver("Hull breach — mission end.");
      }
    }

    // --- Rolling per-level score ----------------------------------
    // Keeps `stat.score` up-to-date each tick so if we end the run
    // mid-level the recap still shows the real value we accrued
    // inside that level (not just the levels we finished cleanly).
    const rollingStat = statsRef.current.get(levelN);
    if (rollingStat) {
      rollingStat.score = Math.max(
        0,
        scoreRef.current - levelScoreStartRef.current,
      );
    }

    // --- Auto-advance ---------------------------------------------
    // Hold the player on L5/L6 until the creatures are gone, so the
    // drill plays out before we skip forward.
    const stuckOnCreature =
      (levelN === 5 || levelN === 6) && creaturesRef.current.length > 0;
    if (
      !stuckOnCreature &&
      levelTimerRef.current >= LEVEL_DURATION &&
      levelN < LEVELS.length
    ) {
      levelTimerRef.current = 0;
      spritesRef.current = [];
      burstsRef.current = [];
      setLevelN((l) => Math.min(LEVELS.length, l + 1));
      beeps.play("chime");
    }
  }

  function maybeSpawn(
    bucket: string,
    rate: number | undefined,
    sizeMin: number,
    kind: Sprite["kind"],
    sizeMax: number,
  ) {
    if (!rate) return;
    const now = elapsedRef.current;
    const last = spawnTimersRef.current[bucket] ?? 0;
    if (now - last < 1 / rate) return;
    spawnTimersRef.current[bucket] = now;
    const id = nextSpriteIdRef.current++;
    spritesRef.current.push({
      id,
      wx: scrollRef.current + 1.1,
      y: 0.12 + pseudo(id * 31 + bucket.length) * 0.76,
      born: now,
      kind,
      size: sizeMin + pseudo(id * 53) * (sizeMax - sizeMin),
      rot: pseudo(id * 17) * 360,
      satVy: kind === "sat" ? (pseudo(id * 97) - 0.5) * 0.08 : 0,
    });
  }

  // ----------------------------------------------------------------- //
  // Render                                                            //
  // ----------------------------------------------------------------- //
  if (!size) {
    return <View style={styles.root} onLayout={onLayout} testID="space-game-surface" />;
  }

  const W = size.w;
  const H = size.h;
  const spec = levelSpec(levelN);
  const ctrl = ctrlRef.current;
  const effectiveThrottle = ctrl
    ? Math.max(throttleFloor(levelN), ctrl.throttle)
    : 0;
  const shipX = shipXRef.current * W;
  const shipY = shipYRef.current * H;
  const scrollX = scrollRef.current;
  const invuln = invulnRef.current > 0;
  const launchZoom = phase === "launch" ? 1 + launchProgressRef.current * 1.1 : 1;
  const shipOpacity = invuln
    ? Math.floor(elapsedRef.current * 10) % 2 === 0
      ? 0.4
      : 1
    : 1;

  // --- Rumble envelope ---------------------------------------------
  // Launch (first 2s): full amplitude, then decays to zero by t=4.5s.
  // L7 bursts: small per-frame rumble for 0.4s after each burst.
  let rumbleAmp = 0;
  if (phase === "launch") {
    const t = launchProgressRef.current * 5; // seconds since ignition
    if (t < RUMBLE_FULL) rumbleAmp = RUMBLE_AMP_PX;
    else if (t < RUMBLE_TOTAL) {
      rumbleAmp = RUMBLE_AMP_PX * (1 - (t - RUMBLE_FULL) / (RUMBLE_TOTAL - RUMBLE_FULL));
    }
  }
  if (spec.theme === "quasar") {
    const sinceBurst = elapsedRef.current - (quasarTimerRef.current - QUASAR_BURST_EVERY);
    if (sinceBurst > 0 && sinceBurst < 0.4) {
      rumbleAmp = Math.max(rumbleAmp, QUASAR_RUMBLE_AMP * (1 - sinceBurst / 0.4));
    }
  }
  const rumbleX = Math.sin(elapsedRef.current * 83) * rumbleAmp;
  const rumbleY = Math.cos(elapsedRef.current * 71) * rumbleAmp * 0.7;

  // Oxygen alarm level — drives the cockpit O₂ lamp pulse.
  const oxygenAlarm =
    creaturesRef.current.length > 0
      ? 0.4 + (1 - oxygenRef.current) * 0.6
      : oxygenRef.current < 0.6
      ? (0.6 - oxygenRef.current) * 1.2
      : 0;

  const shakeProgress = Math.min(1, shakeEnergyRef.current / shakeNeededRef.current);

  return (
    <View style={styles.root} onLayout={onLayout} testID="space-game-surface">
      {/* Shaking world — everything inside rumbles together (SVG +
          cockpit overlay) so the ignition feels like one unit. */}
      <View
        style={[
          styles.rumbleHost,
          { transform: [{ translateX: rumbleX }, { translateY: rumbleY }] },
        ]}
        pointerEvents="box-none"
      >
        <Svg width={W} height={H}>
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={spec.skyTop} />
              <Stop offset="0.5" stopColor={spec.skyMid} />
              <Stop offset="1" stopColor={spec.skyBottom} />
            </LinearGradient>
            <RadialGradient id="earth" cx="50%" cy="120%" rx="80%" ry="80%">
              <Stop offset="0" stopColor="#1D4ED8" />
              <Stop offset="0.6" stopColor="#1E3A8A" stopOpacity="0.8" />
              <Stop offset="1" stopColor="#0B0236" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="quasar" cx="80%" cy="20%" rx="70%" ry="70%">
              <Stop offset="0" stopColor="#FDE68A" stopOpacity="0.9" />
              <Stop offset="0.3" stopColor="#F97316" stopOpacity="0.5" />
              <Stop offset="1" stopColor="#4C1D95" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="bh" cx="70%" cy="50%" rx="40%" ry="40%">
              <Stop offset="0" stopColor="#000000" />
              <Stop offset="0.6" stopColor="#4C1D95" stopOpacity="0.9" />
              <Stop offset="1" stopColor="#1A0944" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="burst" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#FDE68A" />
              <Stop offset="0.5" stopColor="#F97316" stopOpacity="0.7" />
              <Stop offset="1" stopColor="#F97316" stopOpacity="0" />
            </RadialGradient>
          </Defs>

          <G transform={`scale(${launchZoom})`}>
            <Rect x={0} y={0} width={W} height={H} fill="url(#sky)" />

            {phase === "launch"
              ? Array.from({ length: 24 }).map((_, i) => {
                  const u = (i / 24 + launchProgressRef.current * 0.9) % 1;
                  const fy = u * H;
                  const fx = ((pseudo(i * 7) - 0.5) * W * 0.6) + W / 2;
                  return (
                    <Circle
                      key={`flame-${i}`}
                      cx={fx}
                      cy={fy}
                      r={2 + pseudo(i * 3) * 3}
                      fill="#F97316"
                      opacity={0.8 - u * 0.7}
                    />
                  );
                })
              : null}

            {spec.theme === "launch" || spec.theme === "earth-orbit" ? (
              <G>
                <Rect x={0} y={H * 0.55} width={W} height={H * 0.6} fill="url(#earth)" />
                <Circle cx={W * 0.3} cy={H * 0.9} r={14} fill="#15803D" opacity={0.6} />
                <Circle cx={W * 0.7} cy={H * 0.95} r={22} fill="#15803D" opacity={0.55} />
              </G>
            ) : null}

            {spec.theme === "quasar" ? (
              <Rect x={0} y={0} width={W} height={H} fill="url(#quasar)" />
            ) : null}

            {spec.theme === "black-hole" ? (
              <G>
                <Rect x={0} y={0} width={W} height={H} fill="url(#bh)" />
                <Circle cx={W * BH_CENTER_NX} cy={H * BH_CENTER_NY} r={Math.min(W, H) * 0.14} fill="#000" />
                <Circle
                  cx={W * BH_CENTER_NX}
                  cy={H * BH_CENTER_NY}
                  r={Math.min(W, H) * 0.14}
                  fill="none"
                  stroke="#F97316"
                  strokeWidth={2}
                  opacity={0.6}
                />
              </G>
            ) : null}

            {stars.map((st, i) => {
              const layer = STAR_LAYERS[st.layer];
              const shift = scrollX * layer.speed;
              let fx = st.x - shift;
              fx = fx - Math.floor(fx);
              return (
                <Circle
                  key={`star-${i}`}
                  cx={fx * W}
                  cy={st.y * H * (phase === "launch" ? launchProgressRef.current : 1)}
                  r={layer.size}
                  fill="#FFFFFF"
                  opacity={(0.3 + st.layer * 0.25) * (phase === "launch" ? launchProgressRef.current : 1)}
                />
              );
            })}

            {/* Regular sprites */}
            {spritesRef.current.map((sp) => {
              const sx = (sp.wx - scrollX) * W;
              const sy = sp.y * H;
              if (sx < -50 || sx > W + 50) return null;
              if (sp.kind === "ink") {
                return (
                  <G key={sp.id}>
                    <Circle cx={sx} cy={sy} r={sp.size * 1.6} fill="#22D3EE" opacity={0.15} />
                    <Circle cx={sx} cy={sy} r={sp.size} fill="#67E8F9" />
                    <Circle cx={sx - 1.5} cy={sy - 1.5} r={1.5} fill="#F0F9FF" />
                  </G>
                );
              }
              if (sp.kind === "rock-l" || sp.kind === "rock-s") {
                const r = sp.size;
                return (
                  <G key={sp.id} transform={`translate(${sx},${sy}) rotate(${sp.rot})`}>
                    <Circle cx={0} cy={0} r={r} fill="#78716C" />
                    <Circle cx={-r * 0.3} cy={-r * 0.2} r={r * 0.2} fill="#A8A29E" />
                    <Circle cx={r * 0.35} cy={r * 0.25} r={r * 0.15} fill="#57534E" />
                  </G>
                );
              }
              if (sp.kind === "sat") {
                return (
                  <G key={sp.id} transform={`translate(${sx},${sy})`}>
                    <Rect x={-6} y={-4} width={12} height={8} fill="#D8CFB8" />
                    <Rect x={-16} y={-2} width={10} height={4} fill="#1E3A8A" />
                    <Rect x={6} y={-2} width={10} height={4} fill="#1E3A8A" />
                    <Circle cx={0} cy={0} r={1.5} fill="#F97316" />
                  </G>
                );
              }
              return (
                <G key={sp.id} transform={`translate(${sx},${sy}) rotate(${sp.rot})`}>
                  <Polygon
                    points={`-${sp.size},-${sp.size * 0.3} ${sp.size * 0.8},-${sp.size * 0.6} ${sp.size * 0.6},${sp.size * 0.4} -${sp.size * 0.4},${sp.size * 0.7}`}
                    fill="#8E8575"
                    stroke="#2B261A"
                    strokeWidth={0.8}
                  />
                </G>
              );
            })}

            {/* Quasar energy projectiles */}
            {burstsRef.current.map((b) => {
              const bx = b.x * W;
              const by = b.y * H;
              return (
                <G key={b.id}>
                  <Circle cx={bx} cy={by} r={14} fill="url(#burst)" />
                  <Circle cx={bx} cy={by} r={4} fill="#FDE68A" />
                </G>
              );
            })}

            {/* Reticle */}
            {phase === "play" ? (
              <G opacity={shipOpacity}>
                <Circle cx={shipX} cy={shipY} r={SHIP_RADIUS} fill="none" stroke="#67E8F9" strokeWidth={1.3} opacity={0.6} />
                <Rect x={shipX - 1} y={shipY - 24} width={2} height={14} fill="#67E8F9" opacity={0.7} />
                <Rect x={shipX - 1} y={shipY + 10} width={2} height={14} fill="#67E8F9" opacity={0.7} />
                <Rect x={shipX - 24} y={shipY - 1} width={14} height={2} fill="#67E8F9" opacity={0.7} />
                <Rect x={shipX + 10} y={shipY - 1} width={14} height={2} fill="#67E8F9" opacity={0.7} />
              </G>
            ) : null}
          </G>
        </Svg>

        {/* Cockpit frame overlay — pointerEvents none inside */}
        <Cockpit
          width={W}
          height={H}
          throttle={effectiveThrottle}
          oxygenAlarm={oxygenAlarm}
          throttleStuck={stuckFlash > 0}
        />

        {/* Creature overlay — cling onto the canopy frame edges */}
        {creaturesRef.current.length > 0 ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {creaturesRef.current.map((cr) => (
              <CreatureSprite key={cr.id} side={cr.side} elapsed={elapsedRef.current} W={W} H={H} />
            ))}
          </View>
        ) : null}
      </View>

      {/* ---- Non-shaking UI overlays ----------------------------- */}

      {/* Level banner */}
      <View style={styles.levelBanner} pointerEvents="none">
        <Text style={styles.levelBannerTitle}>
          LVL {levelN} · {spec.name.toUpperCase()}
        </Text>
        <Text style={styles.levelBannerBody}>{spec.intro}</Text>
      </View>

      {/* Mechanic banner — flashes briefly when a new scripted
          mechanic kicks in (COORD LOCK, OXYGEN LEAK, QUASAR, etc.) */}
      {mechanicBanner ? (
        <View style={styles.mechanicBanner} pointerEvents="none">
          <Text style={styles.mechanicBannerText}>{mechanicBanner}</Text>
        </View>
      ) : null}

      {/* Launch countdown */}
      {phase === "launch" ? (
        <View style={styles.countdown} pointerEvents="none">
          <Text style={styles.countdownNum}>
            {countdown > 0 ? countdown : "LIFTOFF"}
          </Text>
          <Text style={styles.countdownSub}>
            {countdown > 0 ? "Launch sequence" : "Climbing to orbit"}
          </Text>
        </View>
      ) : null}

      {/* L2 — Coord lock prompt */}
      {coordPromptOpen ? (
        <View style={styles.coordModal} pointerEvents="box-none">
          <View style={styles.coordCard}>
            <Text style={styles.coordEyebrow}>MEE AI</Text>
            <Text style={styles.coordTitle}>Lock Earth coordinates?</Text>
            <Text style={styles.coordBody}>
              I can pin the home vector now so we can always find our
              way back. Skip and the fix won&apos;t be there later.
            </Text>
            <View style={styles.coordRow}>
              <Text style={styles.coordTimer}>
                {Math.ceil(coordTimerLeft)}s
              </Text>
              <View style={styles.coordBtns}>
                <TouchableOpacity
                  onPress={dismissCoords}
                  style={[styles.coordBtn, styles.coordBtnGhost]}
                  testID="space-coord-dismiss"
                >
                  <Text style={[styles.coordBtnText, { color: "#C4B5FD" }]}>DISMISS</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={lockCoords}
                  style={[styles.coordBtn, styles.coordBtnLock]}
                  testID="space-coord-lock"
                >
                  <Text style={styles.coordBtnText}>LOCK IT</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      ) : null}

      {/* Evasive maneuvers + shake meter for L5/L6 */}
      {evasiveActive ? (
        <View style={styles.evasive} pointerEvents="none">
          <Text style={styles.evasiveTitle}>⚠ EVASIVE MANEUVERS</Text>
          <Text style={styles.evasiveBody}>
            {creaturesRef.current.length > 1
              ? "Two hostiles on the hull. Wrench them off!"
              : "Hostile on the canopy. Shake it loose!"}
          </Text>
          <View style={styles.shakeBarOuter}>
            <View
              style={[
                styles.shakeBarInner,
                { width: `${shakeProgress * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.oxygen}>
            O₂ {Math.round(oxygenRef.current * 100)}%
          </Text>
        </View>
      ) : null}

      {/* Debug buttons */}
      <View style={styles.debug} pointerEvents="box-none">
        <Pressable
          onLongPress={() => jumpToLevel(levelN + 1)}
          delayLongPress={500}
          style={styles.debugBtn}
          testID="space-debug-next"
        >
          <Text style={styles.debugText}>
            DBG ▸ L{Math.min(LEVELS.length, levelN + 1)}
          </Text>
        </Pressable>
        {levelN > 1 ? (
          <Pressable
            onLongPress={() => jumpToLevel(levelN - 1)}
            delayLongPress={500}
            style={styles.debugBtn}
            testID="space-debug-prev"
          >
            <Text style={styles.debugText}>DBG ◂ L{levelN - 1}</Text>
          </Pressable>
        ) : null}
      </View>

      {gameOver ? (
        <View style={styles.gameOver} pointerEvents="box-none">
          <View style={[styles.gameOverCard, { maxHeight: H * 0.9 }]}>
            <ScrollView
              style={{ alignSelf: "stretch" }}
              contentContainerStyle={styles.gameOverCardContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.gameOverTitle}>MISSION REPLAY</Text>
              <Text style={styles.gameOverSub}>
                Level {recap?.maxLevel ?? levelN} ·{" "}
                {(recap?.maxLevel
                  ? LEVELS[(recap.maxLevel ?? 1) - 1]?.name
                  : spec.name) ?? spec.name}
              </Text>
              <Text style={styles.gameOverReason}>{gameOver}</Text>

              {/* Final score block — padded so the badge has a seat. */}
              <View style={styles.scoreRow}>
                <Text style={styles.gameOverScore}>
                  SCORE {recap?.finalScore ?? Math.floor(scoreRef.current)}
                </Text>
                {recap?.rank?.isNewRecord ? (
                  <View style={styles.newHighBadge}>
                    <Text style={styles.newHighBadgeText}>NEW HIGH</Text>
                  </View>
                ) : null}
              </View>

              {/* Leaderboard slot — only once storage has answered. */}
              {recap?.rank && !recap.rank.isNewRecord && recap.rank.slot ? (
                <Text style={styles.rankLine}>
                  Ranked #{recap.rank.slot} locally
                  {recap.rank.previousBest != null
                    ? ` · best ${recap.rank.previousBest}`
                    : ""}
                </Text>
              ) : null}
              {recap?.rank?.isNewRecord ? (
                <Text style={styles.rankLine}>
                  You beat
                  {recap.rank.previousBest != null
                    ? ` the previous best of ${recap.rank.previousBest}.`
                    : " a blank board — first run on record."}
                </Text>
              ) : null}

              {/* Best moments — up to 4 lines. */}
              {recap && recap.moments.length > 0 ? (
                <View style={styles.momentsBox}>
                  {recap.moments.map((m, i) => (
                    <View key={`${m.label}-${i}`} style={styles.momentRow}>
                      <Text style={styles.momentLabel}>{m.label}</Text>
                      <Text style={styles.momentDetail}>{m.detail}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Per-level table — flattened into the outer scroll
                  so gesture handling stays simple on native. */}
              {recap && recap.stats.length > 0 ? (
                <View style={styles.statsBox}>
                  <View style={styles.statsHeaderRow}>
                    <Text style={[styles.statsHeader, styles.colLvl]}>LVL</Text>
                    <Text style={[styles.statsHeader, styles.colName]}>
                      NAME
                    </Text>
                    <Text style={[styles.statsHeader, styles.colScore]}>
                      SCORE
                    </Text>
                    <Text style={[styles.statsHeader, styles.colFlags]}>
                      FLAGS
                    </Text>
                  </View>
                  {recap.stats.map((s) => {
                    const lvlName = LEVELS[s.level - 1]?.name ?? "—";
                    return (
                      <View key={s.level} style={styles.statsRow}>
                        <Text style={[styles.statsCell, styles.colLvl]}>
                          L{s.level}
                        </Text>
                        <Text
                          style={[styles.statsCell, styles.colName]}
                          numberOfLines={1}
                        >
                          {lvlName}
                        </Text>
                        <Text style={[styles.statsCell, styles.colScore]}>
                          {s.score}
                        </Text>
                        <Text
                          style={[styles.statsCell, styles.colFlags]}
                          numberOfLines={1}
                        >
                          {s.o2Incidents > 0
                            ? `O₂×${s.o2Incidents}`
                            : s.o2Low
                            ? "O₂!"
                            : ""}
                          {s.livesLost > 0 ? ` ♥-${s.livesLost}` : ""}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              <TouchableOpacity
                onPress={reset}
                style={styles.replayBtn}
                testID="space-replay"
              >
                <Text style={styles.replayText}>REPLAY</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      ) : null}
    </View>
  );
}

// ----------------------------------------------------------------- //
// Creature visual — a small clingy tagon.                           //
// ----------------------------------------------------------------- //

function CreatureSprite({
  side,
  elapsed,
  W,
  H,
}: {
  side: "top" | "left" | "right";
  elapsed: number;
  W: number;
  H: number;
}) {
  // Position clings to the canopy frame.
  const wobble = Math.sin(elapsed * 10) * 2;
  const pos =
    side === "top"
      ? { left: W / 2 - 24, top: 16 + wobble, rot: 180 }
      : side === "left"
      ? { left: 10 + wobble, top: H * 0.35, rot: 90 }
      : { left: W - 58 + wobble, top: H * 0.35, rot: -90 };
  return (
    <View
      style={{
        position: "absolute",
        left: pos.left,
        top: pos.top,
        width: 48,
        height: 44,
        transform: [{ rotate: `${pos.rot}deg` }],
      }}
    >
      <Svg width={48} height={44} viewBox="0 0 48 44">
        {/* Body */}
        <Path
          d="M 24 4 Q 44 10, 38 28 Q 32 42, 24 40 Q 16 42, 10 28 Q 4 10, 24 4 Z"
          fill="#4C1D95"
          stroke="#1A0944"
          strokeWidth={1.2}
        />
        {/* Drilling arms */}
        <Path d="M 12 20 L 4 30" stroke="#1A0944" strokeWidth={2} />
        <Path d="M 36 20 L 44 30" stroke="#1A0944" strokeWidth={2} />
        <Circle cx={4} cy={30} r={2.5} fill="#F97316" />
        <Circle cx={44} cy={30} r={2.5} fill="#F97316" />
        {/* Eyes */}
        <Circle cx={18} cy={18} r={3} fill="#FDE68A" />
        <Circle cx={30} cy={18} r={3} fill="#FDE68A" />
        <Circle cx={18} cy={18} r={1.2} fill="#1A0944" />
        <Circle cx={30} cy={18} r={1.2} fill="#1A0944" />
        {/* Suckers */}
        <Circle cx={14} cy={30} r={2} fill="#7C3AED" />
        <Circle cx={24} cy={34} r={2} fill="#7C3AED" />
        <Circle cx={34} cy={30} r={2} fill="#7C3AED" />
      </Svg>
    </View>
  );
}

// ----------------------------------------------------------------- //
// Helpers                                                           //
// ----------------------------------------------------------------- //

function clamp(min: number, v: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}
function pseudo(seed: number) {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}
function nowSeconds() {
  if (typeof performance !== "undefined" && performance.now) return performance.now() / 1000;
  return Date.now() / 1000;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: "#050017",
  },
  rumbleHost: {
    ...StyleSheet.absoluteFillObject,
  },
  levelBanner: {
    position: "absolute",
    top: 8,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(10,2,40,0.55)",
    borderRadius: 8,
    maxWidth: 240,
  },
  levelBannerTitle: {
    color: "#FDE68A",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  levelBannerBody: {
    color: "#F5E9FF",
    fontSize: 10,
    marginTop: 2,
  },
  mechanicBanner: {
    position: "absolute",
    top: "28%",
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(249,115,22,0.92)",
    borderWidth: 1,
    borderColor: "#FDE68A",
    shadowColor: "#F97316",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 18,
    // Sits above the coord modal / evasive banner / game over so the
    // mechanic callout is always readable at the moment it fires.
    zIndex: 60,
    elevation: 60,
  },
  mechanicBannerText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 3,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  countdown: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5,0,23,0.35)",
  },
  countdownNum: {
    color: "#FDE68A",
    fontSize: 72,
    fontWeight: "900",
    letterSpacing: 2,
    textShadowColor: "rgba(249,115,22,0.8)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 24,
  },
  countdownSub: {
    color: "#F5E9FF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 4,
  },
  coordModal: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5,0,23,0.4)",
  },
  coordCard: {
    width: "72%",
    maxWidth: 420,
    padding: 18,
    backgroundColor: "#140C2E",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#7C3AED",
    gap: 6,
  },
  coordEyebrow: {
    color: "#67E8F9",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2,
  },
  coordTitle: {
    color: "#F5E9FF",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  coordBody: {
    color: "#C4B5FD",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  coordRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  coordTimer: {
    color: "#FDE68A",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1.5,
    minWidth: 42,
  },
  coordBtns: {
    flexDirection: "row",
    gap: 8,
  },
  coordBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  coordBtnGhost: {
    borderColor: "#4C1D95",
    backgroundColor: "transparent",
  },
  coordBtnLock: {
    borderColor: "#F97316",
    backgroundColor: "#F97316",
  },
  coordBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  evasive: {
    position: "absolute",
    bottom: 94,
    alignSelf: "center",
    width: "60%",
    maxWidth: 340,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "rgba(220,38,38,0.85)",
    alignItems: "center",
    gap: 4,
  },
  evasiveTitle: {
    color: "#FDE68A",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  evasiveBody: {
    color: "#FFE4E6",
    fontSize: 10,
    fontWeight: "700",
  },
  shakeBarOuter: {
    width: "100%",
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(0,0,0,0.3)",
    marginTop: 4,
    overflow: "hidden",
  },
  shakeBarInner: {
    height: 6,
    backgroundColor: "#FDE68A",
  },
  oxygen: {
    color: "#FDE68A",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginTop: 2,
  },
  debug: {
    position: "absolute",
    top: 8,
    right: 12,
    flexDirection: "row",
    gap: 6,
  },
  debugBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  debugText: {
    color: "#67E8F9",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  gameOver: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5,0,23,0.6)",
  },
  gameOverCard: {
    paddingHorizontal: 0,
    paddingVertical: 0,
    backgroundColor: "#1A0944",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#7C3AED",
    minWidth: 260,
    maxWidth: 360,
    width: "92%",
    overflow: "hidden",
  },
  gameOverCardContent: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    alignItems: "center",
    gap: 4,
  },
  gameOverTitle: {
    color: "#F5E9FF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  gameOverSub: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  gameOverReason: {
    color: "#FCA5A5",
    fontSize: 12,
    marginTop: 4,
    textAlign: "center",
  },
  gameOverScore: {
    color: "#FDE68A",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.4,
    marginVertical: 8,
    textAlign: "center",
  },
  scoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 6,
    marginBottom: 2,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  newHighBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: "#FACC15",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#B45309",
  },
  newHighBadgeText: {
    color: "#452210",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  rankLine: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 6,
  },
  momentsBox: {
    width: "100%",
    marginTop: 6,
    marginBottom: 6,
    gap: 3,
  },
  momentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "rgba(124,58,237,0.18)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.35)",
  },
  momentLabel: {
    color: "#A7F3D0",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  momentDetail: {
    color: "#F5E9FF",
    fontSize: 11,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
    marginLeft: 8,
  },
  statsBox: {
    width: "100%",
    marginTop: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "rgba(124,58,237,0.45)",
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  statsHeaderRow: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: "rgba(124,58,237,0.35)",
  },
  statsHeader: {
    color: "#F5E9FF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(167,139,250,0.25)",
  },
  statsCell: {
    color: "#E9D5FF",
    fontSize: 11,
    fontWeight: "700",
  },
  colLvl: { width: 28 },
  colName: { flex: 1 },
  colScore: { width: 54, textAlign: "right" },
  colFlags: { width: 72, textAlign: "right" },
  replayBtn: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#F97316",
  },
  replayText: {
    color: "#fff",
    fontWeight: "900",
    letterSpacing: 1.4,
    fontSize: 12,
  },
});
void Platform;
