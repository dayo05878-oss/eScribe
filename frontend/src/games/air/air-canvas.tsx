// Air — the SALIHUB cockpit-flight game.
// -----------------------------------------------------------------
// Cockpit-first by default (writer sees through the canopy with
// instruments framing the SVG game field). A small HUD button
// flips to an exterior chase-cam view at any time.
//
// Controls (MGC default right-handed cluster layout):
//   • LEFT  cluster: PITCH (vertical, bipolar) + level +/-
//                   buttons + LEFT BANK bar.
//   • RIGHT cluster: THROTTLE (vertical, 0..1) + fwd/rev buttons
//                   + RIGHT BANK bar.
//   • BOTH BANK bars act as the rudder pedals — tilt rudder left
//     / right, yaw the plane. Not an aileron.
//
// Scripted levels (one signature mechanic each):
//   L1 Takeoff roll, L2 Airfield circuits + 5s coord lock prompt
//   (ignore → fatal error at L8), L3 valley hug, L4 canyon hug,
//   L5 drone jammer latch, L6 bird strike, L7 single dogfight,
//   L8 tag-team dogfight + mayday prompt, L9 drone swarm.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Pressable,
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
  Polygon,
  Rect,
  Stop,
} from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";
import { AIR_LEVELS, airLevel, airThrottleFloor } from "./levels";
import { useBeeps } from "@/src/games/space/beeps";
import { recordRun } from "./highscores";
import AirGameOverCard, {
  type AirBestMoment,
  type AirLevelStat,
  type AirLocalRank,
  type AirRecap,
} from "./game-over-card";
import CockpitView from "./cockpit-view";
import JetHero from "./jet-hero";
import ThrottleFloorBrief from "@/src/games/common/throttle-floor-brief";
import { useAirVoice } from "./voice";

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

const LEVEL_DURATION = 22;       // seconds per level before auto-advance
const TAKEOFF_SEC = 5;           // L1 roll duration
const COORD_WINDOW_SEC = 5;      // L2 coord-lock prompt window
const INVULN_SEC = 1.0;

// Ground / wall graze scoring windows
const GRAZE_GROUND_NEAR = 0.18;  // altitude below this pays bonus in L3
const GRAZE_WALL_NEAR = 0.15;    // dist-to-wall below this pays bonus in L4

// L5 jammer shake-off
const JAMMER_SHAKE_THRESHOLD = 1.4;
const JAMMER_SHAKE_DECAY = 0.4;
const JAMMER_SHAKE_GAIN = 2.5;

// Collision radii
const PLANE_RADIUS = 14;

// ----------------------------------------------------------------- //
// Local types                                                       //
// ----------------------------------------------------------------- //

type Bird = {
  id: number;
  x: number;        // normalized 0..1 (world)
  y: number;
  vx: number;
  size: number;
};

type Drone = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
};

type Tracer = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

// ----------------------------------------------------------------- //
// Component                                                         //
// ----------------------------------------------------------------- //

type Props = {
  state: MGCControlState | null;
};

export default function AirCanvas({ state }: Props) {
  const mgc = useMGC();
  const beeps = useBeeps();
  const voice = useAirVoice();
  // QA fix: mgc + voice context values get a new identity on every
  // level/throttle/bank change. Keep them in refs so resetRun stays
  // stable — otherwise the mount effect retriggers on every tick and
  // the run keeps resetting to L1.
  const mgcRef = useRef(mgc);
  mgcRef.current = mgc;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  // Measure the play surface so we can map normalized positions
  // into pixels regardless of handedness / portrait.
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 320, h: 180 });
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  }, []);

  // ---- Game state (refs for fast game-loop mutations) ----------- //
  const levelRef = useRef(1);
  const levelElapsedRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const altitudeRef = useRef(0);       // 0..1
  const airspeedRef = useRef(0);       // 0..1
  const headingRef = useRef(0);        // degrees
  const planeXRef = useRef(0.5);       // normalized horizontal position
  const invulnUntilRef = useRef(0);
  const birdsRef = useRef<Bird[]>([]);
  const dronesRef = useRef<Drone[]>([]);
  const tracersRef = useRef<Tracer[]>([]);
  const nextSpriteId = useRef(0);

  // Scripted-event trackers
  const coordLockedRef = useRef<boolean | null>(null); // null=unprompted, true=locked, false=ignored
  const coordPromptStartRef = useRef<number | null>(null);
  const jammerActiveRef = useRef(false);
  const jammerShakeRef = useRef(0);
  const prevPitchRef = useRef(0);
  const prevBankRef = useRef(0);
  const birdStrikeFiredRef = useRef(false);
  const engineHealthRef = useRef(1);   // 0..1, L6 damage
  const dronesEvadedRef = useRef(0);
  const swarmTimeRef = useRef(0);
  const l9ElapsedRef = useRef(0);
  const maydayShownRef = useRef(false);
  const rotateCueFiredRef = useRef(false);

  // Per-level accumulators for the recap
  const statsRef = useRef<Map<number, AirLevelStat>>(new Map());
  const momentsRef = useRef<AirBestMoment[]>([]);

  // Visual / UI state (re-rendered)
  const [, setTick] = useState(0);        // forces re-render for SVG
  const [, setFloorStuck] = useState(false);
  const [exteriorView, setExteriorView] = useState(false);
  const [brief, setBrief] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [atcPrompt, setAtcPrompt] = useState<string | null>(null);
  const [showCoordPrompt, setShowCoordPrompt] = useState(false);
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  const [recap, setRecap] = useState<AirRecap | null>(null);

  // Pre-launch throttle-floor brief gate.
  const briefingPendingRef = useRef(true);
  const [briefingPending, setBriefingPending] = useState(true);

  // Mirror UI state to refs so the per-frame game loop sees the latest
  // value — reading state directly in tickGame is stale (captured at
  // mount) and re-fires every frame. Flagged by testing agent iter 40.
  const floorStuckRef = useRef(false);
  const showCoordPromptRef = useRef(false);
  const setFloorStuckSafe = useCallback((v: boolean) => {
    floorStuckRef.current = v;
    setFloorStuck(v);
  }, []);
  const setShowCoordPromptSafe = useCallback((v: boolean) => {
    showCoordPromptRef.current = v;
    setShowCoordPrompt(v);
  }, []);

  // Keep latest external MGC state in a ref (for the loop)
  const stateRef = useRef<MGCControlState | null>(state);
  stateRef.current = state;

  // Reset per-run state when the mission restarts (or on mount).
  const resetRun = useCallback(() => {
    levelRef.current = 1;
    levelElapsedRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    altitudeRef.current = 0;
    airspeedRef.current = 0;
    headingRef.current = 0;
    planeXRef.current = 0.5;
    invulnUntilRef.current = 0;
    birdsRef.current = [];
    dronesRef.current = [];
    tracersRef.current = [];
    coordLockedRef.current = null;
    coordPromptStartRef.current = null;
    jammerActiveRef.current = false;
    jammerShakeRef.current = 0;
    birdStrikeFiredRef.current = false;
    engineHealthRef.current = 1;
    dronesEvadedRef.current = 0;
    swarmTimeRef.current = 0;
    l9ElapsedRef.current = 0;
    maydayShownRef.current = false;
    rotateCueFiredRef.current = false;
    statsRef.current = new Map();
    momentsRef.current = [];
    floorStuckRef.current = false;
    showCoordPromptRef.current = false;
    setFloorStuck(false);
    setBrief(airLevel(1).intro);
    setWarning(null);
    setAtcPrompt(null);
    setShowCoordPrompt(false);
    setGameOverReason(null);
    setRecap(null);
    mgcRef.current.setHud({ score: 0, lives: 3 });
    mgcRef.current.setLevel(1);
    // Reset voice "once" tracker so a replayed run can hear
    // scripted lines again, and interrupt any trailing audio.
    voiceRef.current.stopAll();
    voiceRef.current.resetOnce();
    voiceRef.current.say("l1_cleared", { once: true });
  }, []);

  useEffect(() => {
    resetRun();
    // Clear the intro banner after 3.5s
    const t = setTimeout(() => setBrief(null), 3500);
    return () => clearTimeout(t);
  }, [resetRun]);

  // Dismiss the warning banner after a short beat.
  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setWarning(null), 2600);
    return () => clearTimeout(t);
  }, [warning]);

  // Helper — append / upgrade a level stat row.
  const touchStat = useCallback((n: number, mutate: (s: AirLevelStat) => void) => {
    const m = statsRef.current;
    const prev = m.get(n) ?? {
      level: n,
      score: 0,
      tightestGraze: null,
      dronesEvaded: 0,
      secondsSurvived: 0,
      reached: airLevel(n).name,
    };
    mutate(prev);
    m.set(n, prev);
  }, []);

  const triggerGameOver = useCallback(
    async (reason: string) => {
      if (gameOverReason) return;
      setGameOverReason(reason);
      setWarning(null);
      // Materialise the recap payload.
      const stats = Array.from(statsRef.current.values()).sort(
        (a, b) => a.level - b.level,
      );
      const finalScore = Math.max(0, Math.round(scoreRef.current));
      const maxLevel = levelRef.current;
      const rankResp = await recordRun({
        score: finalScore,
        maxLevel,
        reason,
      }).catch(() => null);
      const rank: AirLocalRank | null = rankResp
        ? {
            slot: rankResp.slot,
            isNewRecord: rankResp.isNewRecord,
            previousBest: rankResp.previousBest?.score ?? null,
          }
        : null;
      setRecap({
        stats,
        moments: momentsRef.current.slice(0, 3),
        finalScore,
        maxLevel,
        rank,
      });
    },
    [gameOverReason],
  );

  // ---------------------------------------------------------------- //
  // Game loop                                                        //
  // ---------------------------------------------------------------- //
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTimeRef.current || ts;
      const dtMs = Math.min(64, ts - last); // clamp delta so background tabs don't nuke physics
      const dt = dtMs / 1000;
      lastTimeRef.current = ts;

      if (!gameOverReason && !briefingPendingRef.current) {
        tickGame(dt);
      }

      setTick((n) => (n + 1) % 1_000_000);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameOverReason]);

  // ---- The per-frame simulation --------------------------------- //
  const tickGame = (dt: number) => {
    const n = levelRef.current;
    const spec = airLevel(n);
    const s = stateRef.current;
    if (!s) return;

    levelElapsedRef.current += dt;

    // Throttle floor enforcement — after L1's takeoff window
    const inTakeoff = n === 1 && levelElapsedRef.current < TAKEOFF_SEC;
    const floor = airThrottleFloor(n);
    let effectiveThrottle = s.throttle;
    if (!inTakeoff && effectiveThrottle < floor) {
      effectiveThrottle = floor;
      if (!floorStuckRef.current) {
        setFloorStuckSafe(true);
        setWarning("THROTTLE FLOOR · STUCK AT LEVEL MINIMUM");
        beeps.play("alert");
        voiceRef.current.say("throttle_stuck", { once: true });
      }
    } else if (floorStuckRef.current && s.throttle >= floor) {
      setFloorStuckSafe(false);
    }

    // L1 "rotate" cue — fires once as the takeoff roll ends.
    if (n === 1 && !rotateCueFiredRef.current && levelElapsedRef.current >= TAKEOFF_SEC - 0.5) {
      rotateCueFiredRef.current = true;
      voice.say("l1_rotate", { once: true });
    }

    // Airspeed & altitude integration
    const targetSpeed = Math.min(1, effectiveThrottle * engineHealthRef.current);
    airspeedRef.current += (targetSpeed - airspeedRef.current) * dt * 1.6;

    // Pitch drives altitude change; takeoff roll ignores pitch until L1>TAKEOFF
    if (!inTakeoff) {
      const climbRate = s.pitch * 0.09 * airspeedRef.current;
      altitudeRef.current = Math.max(0, Math.min(1, altitudeRef.current + climbRate * dt));
    } else {
      // Auto-climb to a baseline during the takeoff animation
      const t = levelElapsedRef.current / TAKEOFF_SEC;
      altitudeRef.current = Math.min(0.28, t * 0.28);
      airspeedRef.current = Math.min(1, t * 0.45);
    }

    // Rudder (BANK) yaws heading and nudges plane X
    headingRef.current = (headingRef.current + s.bank * 50 * dt) % 360;
    if (headingRef.current < 0) headingRef.current += 360;
    planeXRef.current = Math.max(
      0.05,
      Math.min(0.95, planeXRef.current + s.bank * 0.6 * dt),
    );

    // Per-tick base score
    scoreRef.current += spec.scoreRate * airspeedRef.current * dt;
    touchStat(n, (st) => {
      st.score = Math.round(scoreRef.current - stateBeforeLevel(n));
      st.secondsSurvived = Math.round(levelElapsedRef.current);
    });

    // Level-specific logic
    runLevelLogic(n, spec, s, dt);

    // Collision window
    if (ts() > invulnUntilRef.current) {
      checkCollisions(n, spec);
    }

    // Advance level if time expired (and we're not in an open scripted gate)
    const gateOpen =
      (n === 2 && showCoordPromptRef.current) ||
      (n === 5 && jammerActiveRef.current);
    if (levelElapsedRef.current >= LEVEL_DURATION && !gateOpen) {
      advanceLevel();
    }

    // Publish HUD updates (coalesced — these are cheap)
    mgc.setHud({
      score: Math.max(0, Math.round(scoreRef.current)),
      lives: livesRef.current,
    });

    prevPitchRef.current = s.pitch;
    prevBankRef.current = s.bank;
  };

  // Score baseline at start of a level — used to compute per-level
  // score for the recap table.
  const levelScoreStartRef = useRef<Map<number, number>>(new Map());
  const stateBeforeLevel = (n: number) =>
    levelScoreStartRef.current.get(n) ?? 0;

  const advanceLevel = useCallback(() => {
    const prev = levelRef.current;
    const next = Math.min(AIR_LEVELS.length, prev + 1);
    if (next === prev) {
      // Beat level 9 — survival bonus already banked. Mission "done".
      voice.say("debrief_win");
      void triggerGameOver("Debrief: You outflew the swarm.");
      return;
    }
    levelRef.current = next;
    levelElapsedRef.current = 0;
    invulnUntilRef.current = ts() + INVULN_SEC * 1000;
    const spec = airLevel(next);
    levelScoreStartRef.current.set(next, scoreRef.current);
    mgc.setLevel(next);
    setBrief(spec.intro);
    beeps.play("chime");
    // Pilot/ATC callout for the new phase.
    voice.say("level_clear");
    // Then — after a short beat — the phase-specific line. We
    // stagger with a timeout so the two lines don't crush into
    // one another.
    const phaseLine: Record<number, Parameters<typeof voice.say>[0] | null> = {
      1: null,
      2: "l2_lock_coords",
      3: "l3_valley",
      4: "l4_canyon",
      5: null,                 // L5 fires on the actual jammer latch
      6: null,                 // L6 fires on the actual bird strike
      7: "l7_bandit",
      8: null,                 // L8 fires mayday on its own trigger
      9: "l9_swarm",
    };
    const line = phaseLine[next];
    if (line) {
      setTimeout(() => voice.say(line, { once: true }), 1800);
    }
    birdStrikeFiredRef.current = false;
    jammerActiveRef.current = false;
    jammerShakeRef.current = 0;
    setTimeout(() => setBrief(null), 3200);
  }, [mgc, beeps, voice, triggerGameOver]);

  // ---- Level-specific scripted events --------------------------- //
  const runLevelLogic = (
    n: number,
    spec: ReturnType<typeof airLevel>,
    s: MGCControlState,
    dt: number,
  ) => {
    switch (n) {
      case 2: {
        // Prompt once at ~3s in; auto-fail (set to false) if ignored
        // for COORD_WINDOW_SEC seconds. Use coordPromptStartRef === null
        // as the one-shot guard; coordLockedRef stays null until the
        // player answers (or we auto-fail below).
        if (
          coordLockedRef.current === null &&
          coordPromptStartRef.current === null &&
          levelElapsedRef.current > 3
        ) {
          setShowCoordPromptSafe(true);
          setAtcPrompt("Lock airfield coordinates? Tap YES within 5s.");
          coordPromptStartRef.current = levelElapsedRef.current;
        }
        if (
          showCoordPromptRef.current &&
          coordPromptStartRef.current !== null &&
          levelElapsedRef.current - coordPromptStartRef.current > COORD_WINDOW_SEC
        ) {
          // Ignored — arm the fatal at L8
          coordLockedRef.current = false;
          setShowCoordPromptSafe(false);
          setAtcPrompt(null);
          setWarning("NAV FAULT — COORDS UNSET");
          beeps.play("warn");
          voiceRef.current.say("l2_nav_fault", { once: true });
        }
        break;
      }
      case 3: {
        // Valley — ground band renders; bonus for low altitude
        const closeness = Math.max(0, GRAZE_GROUND_NEAR - altitudeRef.current);
        if (closeness > 0) {
          const bonus = closeness * 24 * dt;
          scoreRef.current += bonus;
          touchStat(3, (st) => {
            if (st.tightestGraze === null || altitudeRef.current < st.tightestGraze)
              st.tightestGraze = altitudeRef.current;
          });
        }
        // Sparse birds in the valley
        maybeSpawnBird(spec.sprites?.bird ?? 0, dt);
        break;
      }
      case 4: {
        // Canyon — walls are a function of planeXRef distance
        const distL = planeXRef.current - 0.2;
        const distR = 0.8 - planeXRef.current;
        const graze = Math.min(distL, distR);
        if (graze < GRAZE_WALL_NEAR) {
          const bonus = (GRAZE_WALL_NEAR - graze) * 40 * dt;
          scoreRef.current += bonus;
          touchStat(4, (st) => {
            if (st.tightestGraze === null || graze < st.tightestGraze)
              st.tightestGraze = graze;
          });
        }
        if (graze < 0.02) {
          hitPlayer("Canyon wall strike.");
        }
        break;
      }
      case 5: {
        // eWar — latch a jammer at 1.5s
        if (!jammerActiveRef.current && levelElapsedRef.current > 1.5) {
          jammerActiveRef.current = true;
          setWarning("eWAR · JAMMING DETECTED — SHAKE LOOSE");
          beeps.play("warn");
          voice.say("l5_jammer_on", { once: true });
        }
        if (jammerActiveRef.current) {
          const shake = Math.abs(s.pitch - prevPitchRef.current) + Math.abs(s.bank - prevBankRef.current);
          jammerShakeRef.current = Math.max(
            0,
            jammerShakeRef.current + shake * JAMMER_SHAKE_GAIN - JAMMER_SHAKE_DECAY * dt,
          );
          if (jammerShakeRef.current > JAMMER_SHAKE_THRESHOLD) {
            jammerActiveRef.current = false;
            jammerShakeRef.current = 0;
            setWarning("JAMMER OFF — AVIONICS CLEAR");
            beeps.play("chime");
            voice.say("l5_jammer_off");
            scoreRef.current += 60;
            momentsRef.current.push({
              label: "Shook the jammer loose",
              detail: `L5 · ${Math.round(levelElapsedRef.current)}s`,
            });
          }
        }
        break;
      }
      case 6: {
        if (!birdStrikeFiredRef.current && levelElapsedRef.current > 3) {
          birdStrikeFiredRef.current = true;
          engineHealthRef.current = 0.55;
          setWarning("BIRD STRIKE — ENGINE DEGRADED");
          beeps.play("alert");
          voice.say("l6_bird_strike", { once: true });
          // Spawn a burst of birds
          for (let i = 0; i < 6; i++) spawnBird();
        }
        // Slow engine auto-repair
        engineHealthRef.current = Math.min(1, engineHealthRef.current + 0.015 * dt);
        maybeSpawnBird(spec.sprites?.bird ?? 0, dt);
        break;
      }
      case 7: {
        maybeSpawnDrone(spec.sprites?.drone ?? 0, dt);
        maybeFireTracers(spec.sprites?.tracer ?? 0, dt);
        break;
      }
      case 8: {
        if (!maydayShownRef.current && levelElapsedRef.current > 2) {
          maydayShownRef.current = true;
          setAtcPrompt("MAYDAY recommended. Return to base?");
          voice.say("l8_mayday", { once: true });
          setTimeout(() => setAtcPrompt(null), 4000);
        }
        // Coord fatal — if coord-lock was ignored at L2
        if (coordLockedRef.current === false) {
          setWarning("NAV FAULT · BASE UNFINDABLE");
          beeps.play("alert");
          void triggerGameOver(
            "Debrief: Lost — base coordinates were never set.",
          );
          return;
        }
        maybeSpawnDrone(spec.sprites?.drone ?? 0, dt);
        maybeFireTracers(spec.sprites?.tracer ?? 0, dt);
        break;
      }
      case 9: {
        l9ElapsedRef.current += dt;
        swarmTimeRef.current = l9ElapsedRef.current;
        // Swarm scoring — every second alive earns a scaled bonus
        scoreRef.current += 6 * dt;
        touchStat(9, (st) => {
          st.secondsSurvived = Math.round(swarmTimeRef.current);
        });
        maybeSpawnDrone((spec.sprites?.drone ?? 2.5) + Math.min(2, l9ElapsedRef.current / 8), dt);
        maybeFireTracers((spec.sprites?.tracer ?? 3) + Math.min(3, l9ElapsedRef.current / 6), dt);
        break;
      }
    }

    // Step sprites
    stepBirds(dt);
    stepDrones(dt);
    stepTracers(dt);
  };

  // ---- Sprite spawning / stepping ------------------------------- //
  const spawnBird = () => {
    birdsRef.current.push({
      id: nextSpriteId.current++,
      x: 1.1,
      y: 0.2 + Math.random() * 0.5,
      vx: -0.3 - Math.random() * 0.25,
      size: 6 + Math.random() * 6,
    });
  };

  const spawnTimerRef = useRef<Record<string, number>>({});
  const maybeSpawnBird = (rate: number, dt: number) => {
    if (rate <= 0) return;
    const key = "bird";
    spawnTimerRef.current[key] = (spawnTimerRef.current[key] ?? 0) + dt;
    const interval = 1 / rate;
    while (spawnTimerRef.current[key] >= interval) {
      spawnTimerRef.current[key] -= interval;
      spawnBird();
    }
  };

  const stepBirds = (dt: number) => {
    const next: Bird[] = [];
    for (const b of birdsRef.current) {
      const nx = b.x + b.vx * dt;
      if (nx > -0.1) next.push({ ...b, x: nx });
    }
    birdsRef.current = next;
  };

  const spawnDrone = () => {
    const fromLeft = Math.random() < 0.3;
    dronesRef.current.push({
      id: nextSpriteId.current++,
      x: fromLeft ? -0.1 : 1.1,
      y: 0.2 + Math.random() * 0.6,
      vx: fromLeft ? 0.2 + Math.random() * 0.15 : -(0.22 + Math.random() * 0.15),
      vy: (Math.random() - 0.5) * 0.08,
      alive: true,
    });
  };

  const maybeSpawnDrone = (rate: number, dt: number) => {
    if (rate <= 0) return;
    const key = "drone";
    spawnTimerRef.current[key] = (spawnTimerRef.current[key] ?? 0) + dt;
    const interval = 1 / rate;
    while (spawnTimerRef.current[key] >= interval) {
      spawnTimerRef.current[key] -= interval;
      spawnDrone();
    }
  };

  const stepDrones = (dt: number) => {
    const next: Drone[] = [];
    for (const d of dronesRef.current) {
      const nx = d.x + d.vx * dt;
      const ny = Math.max(0.05, Math.min(0.95, d.y + d.vy * dt));
      if (nx > -0.15 && nx < 1.15) next.push({ ...d, x: nx, y: ny });
      else if (d.alive) dronesEvadedRef.current += 1;
    }
    dronesRef.current = next;
  };

  const fireTracer = () => {
    // Fire from a random drone; if none, from a canyon-wall origin
    const src = dronesRef.current[Math.floor(Math.random() * dronesRef.current.length)];
    const fromX = src?.x ?? (Math.random() < 0.5 ? 1.1 : -0.1);
    const fromY = src?.y ?? 0.3 + Math.random() * 0.4;
    const dx = planeXRef.current - fromX;
    const dy = 0.5 - fromY;
    const m = Math.hypot(dx, dy) || 1;
    const spd = 0.7 + Math.random() * 0.3;
    tracersRef.current.push({
      id: nextSpriteId.current++,
      x: fromX,
      y: fromY,
      vx: (dx / m) * spd,
      vy: (dy / m) * spd,
    });
  };

  const maybeFireTracers = (rate: number, dt: number) => {
    if (rate <= 0) return;
    const key = "tracer";
    spawnTimerRef.current[key] = (spawnTimerRef.current[key] ?? 0) + dt;
    const interval = 1 / rate;
    while (spawnTimerRef.current[key] >= interval) {
      spawnTimerRef.current[key] -= interval;
      fireTracer();
    }
  };

  const stepTracers = (dt: number) => {
    const next: Tracer[] = [];
    for (const t of tracersRef.current) {
      const nx = t.x + t.vx * dt;
      const ny = t.y + t.vy * dt;
      if (nx > -0.2 && nx < 1.2 && ny > -0.2 && ny < 1.2) {
        next.push({ ...t, x: nx, y: ny });
      }
    }
    tracersRef.current = next;
  };

  // ---- Collisions ------------------------------------------------ //
  const planePx = () => ({ x: planeXRef.current * box.w, y: box.h * 0.5 });
  const checkCollisions = (n: number, spec: ReturnType<typeof airLevel>) => {
    const p = planePx();
    // Birds
    for (const b of birdsRef.current) {
      const bx = b.x * box.w;
      const by = b.y * box.h;
      const d = Math.hypot(bx - p.x, by - p.y);
      if (d < PLANE_RADIUS + b.size * 0.4) {
        hitPlayer("Bird strike.");
        birdsRef.current = birdsRef.current.filter((x) => x.id !== b.id);
        return;
      }
    }
    // Drones — body collision
    for (const d of dronesRef.current) {
      const dx = d.x * box.w;
      const dy = d.y * box.h;
      if (Math.hypot(dx - p.x, dy - p.y) < PLANE_RADIUS + 12) {
        hitPlayer("Drone rammed the airframe.");
        dronesRef.current = dronesRef.current.filter((x) => x.id !== d.id);
        return;
      }
    }
    // Tracers
    for (const t of tracersRef.current) {
      const tx = t.x * box.w;
      const ty = t.y * box.h;
      if (Math.hypot(tx - p.x, ty - p.y) < PLANE_RADIUS + 4) {
        hitPlayer("Tracer hit.");
        tracersRef.current = tracersRef.current.filter((x) => x.id !== t.id);
        return;
      }
    }
  };

  const hitPlayer = (reason: string) => {
    if (ts() < invulnUntilRef.current) return;
    livesRef.current -= 1;
    invulnUntilRef.current = ts() + INVULN_SEC * 1000;
    beeps.play("warn");
    touchStat(levelRef.current, (st) => {
      // best moments list collects dramatic notes
    });
    if (livesRef.current <= 0) {
      void triggerGameOver(`Debrief: ${reason}`);
    } else {
      setWarning(`HIT · ${reason.toUpperCase()}`);
    }
  };

  // ---------------------------------------------------------------- //
  // Coord-lock buttons                                                //
  // ---------------------------------------------------------------- //
  const onCoordYes = () => {
    coordLockedRef.current = true;
    setShowCoordPromptSafe(false);
    setAtcPrompt(null);
    beeps.play("chime");
    voice.say("l2_coords_locked");
    setWarning("COORDS LOCKED");
    scoreRef.current += 40;
    momentsRef.current.push({
      label: "Locked airfield coords in time",
      detail: `L2 · ${Math.round(levelElapsedRef.current)}s`,
    });
  };
  const onCoordNo = () => {
    coordLockedRef.current = false;
    setShowCoordPromptSafe(false);
    setAtcPrompt(null);
    setWarning("COORDS SKIPPED — NAV FAULT ARMED");
    beeps.play("warn");
    voice.say("l2_nav_fault");
  };

  // ---------------------------------------------------------------- //
  // Render                                                            //
  // ---------------------------------------------------------------- //
  const spec = airLevel(levelRef.current);

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${box.w} ${box.h}`}>
        <Defs>
          <LinearGradient id="airSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={spec.skyTop} />
            <Stop offset="0.55" stopColor={spec.skyMid} />
            <Stop offset="1" stopColor={spec.skyBottom} />
          </LinearGradient>
          <LinearGradient id="groundGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#15803D" />
            <Stop offset="1" stopColor="#065F46" />
          </LinearGradient>
          <LinearGradient id="canyonGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#B45309" />
            <Stop offset="0.5" stopColor="#F59E0B" />
            <Stop offset="1" stopColor="#B45309" />
          </LinearGradient>
        </Defs>

        {/* Sky */}
        <Rect x={0} y={0} width={box.w} height={box.h} fill="url(#airSky)" />

        {/* Valley ground band — L3 */}
        {spec.sprites?.ground ? (
          <Rect
            x={0}
            y={box.h * (1 - 0.18 + Math.max(0, altitudeRef.current - 0.05) * 0.3)}
            width={box.w}
            height={box.h}
            fill="url(#groundGrad)"
          />
        ) : null}

        {/* Canyon walls — L4 */}
        {spec.sprites?.canyon ? (
          <G>
            <Rect x={0} y={0} width={box.w * 0.2} height={box.h} fill="url(#canyonGrad)" />
            <Rect
              x={box.w * 0.8}
              y={0}
              width={box.w * 0.2}
              height={box.h}
              fill="url(#canyonGrad)"
            />
          </G>
        ) : null}

        {/* Bird sprites */}
        {birdsRef.current.map((b) => (
          <Polygon
            key={`b-${b.id}`}
            points={`${b.x * box.w},${b.y * box.h} ${b.x * box.w - b.size},${b.y * box.h - b.size * 0.4} ${b.x * box.w + b.size * 0.3},${b.y * box.h + b.size * 0.3}`}
            fill="#0F172A"
          />
        ))}

        {/* Drone sprites */}
        {dronesRef.current.map((d) => (
          <G key={`d-${d.id}`}>
            <Circle
              cx={d.x * box.w}
              cy={d.y * box.h}
              r={10}
              fill="#1F2937"
              stroke="#DC2626"
              strokeWidth={1.2}
            />
            <Circle cx={d.x * box.w} cy={d.y * box.h} r={3} fill="#DC2626" />
          </G>
        ))}

        {/* Tracers */}
        {tracersRef.current.map((t) => (
          <Circle
            key={`t-${t.id}`}
            cx={t.x * box.w}
            cy={t.y * box.h}
            r={2.5}
            fill="#FBBF24"
          />
        ))}

        {/* Plane marker — rendered only in exterior view; cockpit
            hides it behind the dashboard */}
        {exteriorView ? (
          <G transform={`translate(${planeXRef.current * box.w - 60} ${box.h * 0.5 - 40})`}>
            {/* Composite small inline rendering so Svg children stay simple */}
            <Rect x={0} y={0} width={120} height={80} fill="transparent" />
          </G>
        ) : null}
      </Svg>

      {/* Chase-cam overlay for exterior view */}
      {exteriorView ? (
        <View
          pointerEvents="none"
          style={[
            styles.exteriorOverlay,
            {
              left: planeXRef.current * box.w - 100,
              top: box.h * 0.5 - 70,
            },
          ]}
        >
          <JetHero width={200} height={130} showShadow={false} accent="#0EA5E9" />
        </View>
      ) : null}

      {/* Cockpit chrome overlay (default view) */}
      {!exteriorView ? (
        <CockpitView
          width={box.w}
          height={box.h}
          state={state}
          airspeed={airspeedRef.current}
          altitude={altitudeRef.current}
          heading={headingRef.current}
          warning={warning}
        />
      ) : null}

      {/* Brief banner */}
      {brief ? (
        <View style={styles.briefBanner} pointerEvents="none">
          <Text style={styles.briefBannerText}>{brief}</Text>
        </View>
      ) : null}

      {/* ATC prompt for L2 coord lock + L8 mayday */}
      {showCoordPrompt ? (
        <View style={styles.coordPrompt} testID="air-coord-prompt">
          <Text style={styles.coordPromptText}>{atcPrompt ?? ""}</Text>
          <View style={styles.coordBtnRow}>
            <TouchableOpacity style={styles.coordYes} onPress={onCoordYes} testID="air-coord-yes">
              <Text style={styles.coordBtnText}>YES</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.coordNo} onPress={onCoordNo} testID="air-coord-no">
              <Text style={styles.coordBtnText}>NO</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : atcPrompt ? (
        <View style={styles.atcToast} pointerEvents="none">
          <Text style={styles.atcToastText}>{atcPrompt}</Text>
        </View>
      ) : null}

      {/* View toggle button */}
      <Pressable
        style={styles.viewToggle}
        onPress={() => setExteriorView((v) => !v)}
        hitSlop={8}
        testID="air-view-toggle"
      >
        <Text style={styles.viewToggleText}>
          {exteriorView ? "COCKPIT" : "EXTERIOR"}
        </Text>
      </Pressable>

      {/* Mission recap */}
      <AirGameOverCard
        reason={gameOverReason}
        recap={recap}
        fallbackLevel={levelRef.current}
        fallbackLevelName={spec.name}
        fallbackScore={Math.round(scoreRef.current)}
        viewportH={box.h}
        onReplay={resetRun}
      />

      {briefingPending ? (
        <ThrottleFloorBrief
          slug="air"
          accent="#0369A1"
          vehicle="jet"
          cta="TAKE OFF"
          onReady={() => {
            briefingPendingRef.current = false;
            setBriefingPending(false);
          }}
        />
      ) : null}
    </View>
  );
}

function ts() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

// ----------------------------------------------------------------- //
// Styles                                                            //
// ----------------------------------------------------------------- //

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    overflow: "hidden",
    position: "relative",
  },
  briefBanner: {
    position: "absolute",
    top: 22,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: "rgba(15,23,42,0.75)",
    borderRadius: 8,
    maxWidth: "80%",
  },
  briefBannerText: {
    color: "#FBBF24",
    fontWeight: "900",
    letterSpacing: 0.4,
    fontSize: 12,
    textAlign: "center",
  },
  coordPrompt: {
    position: "absolute",
    top: "25%",
    alignSelf: "center",
    backgroundColor: "rgba(2,6,23,0.9)",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FBBF24",
    gap: 10,
    maxWidth: "70%",
    zIndex: 15,
  },
  coordPromptText: {
    color: "#F9FAFB",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  coordBtnRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
  },
  coordYes: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#15803D",
  },
  coordNo: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#991B1B",
  },
  coordBtnText: {
    color: "#fff",
    fontWeight: "900",
    letterSpacing: 1,
    fontSize: 12,
  },
  atcToast: {
    position: "absolute",
    top: "20%",
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: "rgba(15,23,42,0.85)",
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#FBBF24",
  },
  atcToastText: {
    color: "#FBBF24",
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 0.4,
  },
  viewToggle: {
    position: "absolute",
    top: 8,
    right: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.75)",
    borderWidth: 1,
    borderColor: "#FBBF24",
    zIndex: 25,
  },
  viewToggleText: {
    color: "#FBBF24",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  exteriorOverlay: {
    position: "absolute",
    zIndex: 5,
  },
});
