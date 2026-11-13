// Land — the SALIHUB graph-paper landspeed F1 game.
// -----------------------------------------------------------------
// Cockpit-first by default (driver's POV with wheel + gauges +
// three mirrors framing the SVG track). A corner button flips to
// an exterior chase-cam that renders the souped-up F1 car behind
// the player.
//
// Controls (MGC default right-handed cluster):
//   • LEFT  cluster: BRAKE pedal (vertical) + level +/-
//                   buttons + LEFT BANK bar (steering).
//   • RIGHT cluster: THROTTLE (vertical, 0..1) + fwd/rev buttons
//                   + RIGHT BANK bar (steering).
//   • Both BANK bars steer the car left / right (combined).
//
// Scripted 9-level race:
//   L1 Prep (zigzag warm-up, 0 laps)
//   L2 Lights & go (lap 1 begins)
//   L3 Chicane trio + cruise (laps 1-3)
//   L4 Water + airborne straights (laps 4-6)
//   L5 Aggressive rivals (laps 7-11)
//   L6 Banked ends + push-off attempts (laps 12-14)
//   L7 Boxed-in attack + first mirror lost at lap 15 (laps 15-17)
//   L8 Bumper cars + both mirrors lost by lap 20 (laps 18-20)
//   L9 Final lap all-out (lap 21)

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
  Pattern,
  Rect,
  Stop,
} from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";
import { useBeeps } from "@/src/games/space/beeps";
import { LAND_LEVELS, landLevel, landThrottleFloor, TOTAL_LAPS } from "./levels";
import { recordRun } from "./highscores";
import {
  ghostXAt,
  loadGhost,
  maybeSaveBestLap,
  maybeSaveBestRace,
  type GhostData,
  type GhostSample,
} from "./ghost";
import LandGameOverCard, {
  fmtLap,
  type LandBestMoment,
  type LandLevelStat,
  type LandLocalRank,
  type LandRecap,
} from "./game-over-card";
import CockpitView from "./cockpit-view";
import RacecarHero from "./racecar-hero";
import ThrottleFloorBrief from "@/src/games/common/throttle-floor-brief";

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

// Prep lane (L1) ends on the grid at ~8s even if the writer never
// pushes forward — the AI nudges the car to the line.
const PREP_SEC = 8;
// Lights sequence (L2): red → yellow → green across 3.5s.
const LIGHTS_SEC = 3.5;
// Base race pace — seconds per lap at throttle=1.
const BASE_LAP_SEC = 10;
// Width of the track ribbon in normalised units.
const TRACK_WIDTH = 0.72;
// Collision radius between our car and a rival (in pixel space).
const CAR_RADIUS = 18;
const INVULN_SEC = 1.6;

// ----------------------------------------------------------------- //
// Local types                                                       //
// ----------------------------------------------------------------- //

type Rival = {
  id: number;
  x: number;        // 0..1 world lane position
  y: number;        // 0..1 world depth
  vy: number;       // depth speed (down = toward us)
  color: string;
  aggressive: boolean;
};

type ScriptedCrash = {
  id: number;
  x: number;
  y: number;
  t: number;        // age in seconds
};

// ----------------------------------------------------------------- //
// Component                                                         //
// ----------------------------------------------------------------- //

type Props = {
  state: MGCControlState | null;
};

export default function LandCanvas({ state }: Props) {
  const mgc = useMGC();
  // QA fix: mgc context value changes identity on every level /
  // throttle / bank change; keep it in a ref so resetRun is stable.
  const mgcRef = useRef(mgc);
  mgcRef.current = mgc;
  const beeps = useBeeps();

  // Measure play surface
  const [box, setBox] = useState({ w: 320, h: 180 });
  // Also keep a ref so the game-loop (which closes over its first
  // render) reads the current pixel size for collision checks even
  // after onLayout updates it.
  const boxRef = useRef(box);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const next = { w: width, h: height };
    boxRef.current = next;
    setBox(next);
  }, []);

  // ---- Core state refs (game-loop mutations) ----
  const levelRef = useRef(1);
  const levelElapsedRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);

  const carXRef = useRef(0.5);       // 0..1 lateral car position
  const speedRef = useRef(0);        // 0..1 (smoothed)
  const rpmRef = useRef(0);
  const trackScrollRef = useRef(0);  // how far the road has scrolled (for stripes)

  // Race timing
  const lapRef = useRef(0);          // current lap (0..21)
  const lapStartMsRef = useRef<number>(0);
  const lapTimesRef = useRef<number[]>([]);
  const bestLapMsRef = useRef<number | null>(null);
  const raceStartMsRef = useRef<number | null>(null);

  // Ghost playback — a translucent silhouette of the writer's best
  // lap (and, longer term, best full race). Loaded from AsyncStorage
  // on mount. `lapSamplesRef` is the active lap's rolling buffer;
  // `raceSamplesRef` is the full-race buffer. `lastSampleMsRef` makes
  // sure we only push ~12.5 samples/sec.
  const ghostRef = useRef<GhostData>({ bestLap: null, bestRace: null });
  const [, setGhostTick] = useState(0);
  const lapSamplesRef = useRef<GhostSample[]>([]);
  const raceSamplesRef = useRef<GhostSample[]>([]);
  const lastSampleMsRef = useRef<number>(0);

  // Rivals
  const rivalsRef = useRef<Rival[]>([]);
  const nextRivalIdRef = useRef(0);
  const invulnUntilRef = useRef(0);

  // Airborne for L4 water jumps — ramps up when crossing the water
  // spot at speed, lifts the player's car visual up + sideways drift.
  const airborneRef = useRef(0); // 0..1

  // Scripted dodge window: when a rival is actively pushing / boxing
  // the player must steer away (OR brake / throttle) within DODGE_SEC
  // to avoid a crash. Tracked by a ref so the loop can drain it.
  type DodgeEvent = {
    id: number;
    expiresAt: number;    // ms epoch
    fromSide: "left" | "right";
    initialBank: number;  // bank at the moment the event fired
    initialThrottle: number;
    label: string;
    onFail: () => void;
    onSuccess: () => void;
  };
  const dodgeRef = useRef<DodgeEvent | null>(null);
  const DODGE_SEC = 1.6;

  // Scripted flags
  const lightsStartedAtRef = useRef<number | null>(null); // L2
  const l6PushFiredRef = useRef<Set<number>>(new Set()); // lap 12, 13
  const l6ExplosionShownRef = useRef(false); // lap 14
  const l7BoxAttemptsRef = useRef<Set<number>>(new Set()); // laps 16, 17
  const l7CrashShownRef = useRef(false);
  const l8BumpsRef = useRef<Set<number>>(new Set()); // laps 18, 19, 20
  const mirrorLeftRef = useRef(true);
  const mirrorRightRef = useRef(true);
  const floorStuckRef = useRef(false);

  // Scripted crash visuals
  const crashesRef = useRef<ScriptedCrash[]>([]);

  // Per-level accumulators
  const statsRef = useRef<Map<number, LandLevelStat>>(new Map());
  const momentsRef = useRef<LandBestMoment[]>([]);
  const levelScoreStartRef = useRef<Map<number, number>>(new Map());

  // UI state (re-render driver)
  const [, setTick] = useState(0);
  const [exteriorView, setExteriorView] = useState(false);
  const [brief, setBrief] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [, setFloorStuck] = useState(false);
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  // Ref mirror so the game loop can short-circuit on the same frame
  // a fatal hit triggers (iter 41 minor polish).
  const gameOverReasonRef = useRef<string | null>(null);
  const [recap, setRecap] = useState<LandRecap | null>(null);
  // Pre-launch throttle-floor brief gate.
  const briefingPendingRef = useRef(true);
  const [briefingPending, setBriefingPending] = useState(true);
  // Lights stage: 0 none, 1 red, 2 yellow, 3 green. Mirror into a
  // ref so the game loop (which closes over the first render) can
  // read the latest stage without a stale-closure bug.
  const [lightsStage, setLightsStageState] = useState<0 | 1 | 2 | 3>(0);
  const lightsStageRef = useRef<0 | 1 | 2 | 3>(0);
  const setLightsStage = useCallback((n: 0 | 1 | 2 | 3) => {
    lightsStageRef.current = n;
    setLightsStageState(n);
  }, []);

  // Keep latest MGC state in a ref
  const stateRef = useRef<MGCControlState | null>(state);
  stateRef.current = state;

  // Reset
  const resetRun = useCallback(() => {
    levelRef.current = 1;
    levelElapsedRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    carXRef.current = 0.5;
    speedRef.current = 0;
    rpmRef.current = 0;
    trackScrollRef.current = 0;
    lapRef.current = 0;
    lapStartMsRef.current = 0;
    lapTimesRef.current = [];
    bestLapMsRef.current = null;
    raceStartMsRef.current = null;
    rivalsRef.current = [];
    nextRivalIdRef.current = 0;
    invulnUntilRef.current = 0;
    airborneRef.current = 0;
    dodgeRef.current = null;
    lightsStartedAtRef.current = null;
    l6PushFiredRef.current = new Set();
    l4AirMomentLoggedRef.current = false;
    airWasAirborneRef.current = false;
    l6ExplosionShownRef.current = false;
    l7BoxAttemptsRef.current = new Set();
    l7CrashShownRef.current = false;
    l8BumpsRef.current = new Set();
    mirrorLeftRef.current = true;
    mirrorRightRef.current = true;
    floorStuckRef.current = false;
    crashesRef.current = [];
    statsRef.current = new Map();
    momentsRef.current = [];
    levelScoreStartRef.current = new Map();
    // Ghost recorders — clear buffers but KEEP the loaded ghost so a
    // fresh run can race against it.
    lapSamplesRef.current = [];
    raceSamplesRef.current = [];
    lastSampleMsRef.current = 0;
    lapAccumRef.current = 0;
    setFloorStuck(false);
    setBrief(landLevel(1).intro);
    setWarning(null);
    gameOverReasonRef.current = null;
    setGameOverReason(null);
    setRecap(null);
    setLightsStage(0);
    lightsStageRef.current = 0;
    mgcRef.current.setHud({ score: 0, lives: 3 });
    mgcRef.current.setLevel(1);
  }, [setLightsStage]);

  useEffect(() => {
    resetRun();
    const t = setTimeout(() => setBrief(null), 3500);
    return () => clearTimeout(t);
  }, [resetRun]);

  // Load the ghost once on mount so the first lap can race against it.
  useEffect(() => {
    let alive = true;
    loadGhost().then((d) => {
      if (!alive) return;
      ghostRef.current = d;
      setGhostTick((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setWarning(null), 2600);
    return () => clearTimeout(t);
  }, [warning]);

  const touchStat = useCallback((n: number, mutate: (s: LandLevelStat) => void) => {
    const m = statsRef.current;
    const prev = m.get(n) ?? {
      level: n,
      score: 0,
      lapsInLevel: 0,
      bestLapMs: null,
      reached: landLevel(n).name,
    };
    mutate(prev);
    m.set(n, prev);
  }, []);

  const triggerGameOver = useCallback(
    async (reason: string) => {
      if (gameOverReason) return;
      gameOverReasonRef.current = reason;
      setGameOverReason(reason);
      setWarning(null);
      const stats = Array.from(statsRef.current.values()).sort(
        (a, b) => a.level - b.level,
      );
      const finalScore = Math.max(0, Math.round(scoreRef.current));
      const maxLevel = levelRef.current;
      const totalMs = raceStartMsRef.current
        ? ts() - raceStartMsRef.current
        : 0;
      const rankResp = await recordRun({
        score: finalScore,
        maxLevel,
        lapsCompleted: lapRef.current,
        bestLapMs: bestLapMsRef.current,
        totalRaceMs: totalMs,
        reason,
      }).catch(() => null);
      const rank: LandLocalRank | null = rankResp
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
        lapsCompleted: lapRef.current,
        totalRaceMs: totalMs,
        bestLapMs: bestLapMsRef.current,
        rank,
      });
      // Ghost: on a clean chequered-flag finish, persist the full
      // race path if it beats the stored best. Any other ending (DNF,
      // crash, timeout) is a partial run and does not count.
      if (
        reason.startsWith("Chequered flag") &&
        raceSamplesRef.current.length > 1 &&
        totalMs > 0
      ) {
        const raceBuf = raceSamplesRef.current.slice();
        const laps = lapTimesRef.current.slice();
        void maybeSaveBestRace(raceBuf, totalMs, laps).then((saved) => {
          if (saved) {
            ghostRef.current = { ...ghostRef.current, bestRace: saved };
          }
        });
      }
    },
    [gameOverReason],
  );

  // Game loop
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  useEffect(() => {
    const loop = (t: number) => {
      const last = lastTimeRef.current || t;
      const dtMs = Math.min(64, t - last);
      const dt = dtMs / 1000;
      lastTimeRef.current = t;
      if (!gameOverReason && !briefingPendingRef.current) tickGame(dt);
      setTick((n) => (n + 1) % 1_000_000);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameOverReason]);

  // ---- Per-frame simulation ----
  const tickGame = (dt: number) => {
    const n = levelRef.current;
    const spec = landLevel(n);
    const s = stateRef.current;
    if (!s) return;

    levelElapsedRef.current += dt;

    // Throttle floor enforcement — never during L1 (prep lane: the
    // writer is testing pedals; the AI nudges them to the grid) or
    // during L2 pre-green (red/yellow lights).
    const inPrep = n === 1;
    const inLights = n === 2 && lightsStageRef.current < 3;
    const noFloor = inPrep || inLights;
    const floor = landThrottleFloor(n);
    let effectiveThrottle = s.throttle;
    if (!noFloor && effectiveThrottle < floor) {
      effectiveThrottle = floor;
      if (!floorStuckRef.current) {
        floorStuckRef.current = true;
        setFloorStuck(true);
        setWarning("THROTTLE FLOOR · STUCK AT LEVEL MINIMUM");
        beeps.play("alert");
      }
    } else if (floorStuckRef.current && s.throttle >= floor) {
      floorStuckRef.current = false;
      setFloorStuck(false);
    }

    // Smooth speed toward target
    const targetSpeed = inLights ? 0 : effectiveThrottle;
    speedRef.current += (targetSpeed - speedRef.current) * dt * 1.8;
    rpmRef.current = Math.max(
      0,
      Math.min(1, speedRef.current * 0.9 + Math.abs(s.bank) * 0.1),
    );

    // Steering — bank nudges carX
    carXRef.current = Math.max(
      0.08,
      Math.min(0.92, carXRef.current + s.bank * 0.9 * dt),
    );

    // Track scroll proportional to speed. One lap = BASE_LAP_SEC
    // scaled by (1 / max(0.3, speed)).
    const lapProgressPerSec = speedRef.current / BASE_LAP_SEC;
    trackScrollRef.current = (trackScrollRef.current + speedRef.current * 360 * dt) % 1000;

    // Lap counter advances outside the prep + lights phases
    if (!inPrep && !inLights && lapRef.current < TOTAL_LAPS) {
      // Fractional lap bookkeeping — use a separate accumulator
      lapAccumRef.current += lapProgressPerSec * dt;
      while (lapAccumRef.current >= 1 && lapRef.current < TOTAL_LAPS) {
        lapAccumRef.current -= 1;
        onLapComplete(n);
      }
    }

    // Ghost recording — grab a sample every ~80ms during live racing
    // (not prep, not lights, not gameover). Separate buffers for the
    // active lap and the full race so both ghosts can be saved.
    if (!inPrep && !inLights && !gameOverReasonRef.current && lapStartMsRef.current > 0) {
      const now = ts();
      if (now - lastSampleMsRef.current >= 80) {
        lastSampleMsRef.current = now;
        const lapT = now - lapStartMsRef.current;
        lapSamplesRef.current.push({ t: lapT, x: carXRef.current });
        if (raceStartMsRef.current !== null) {
          raceSamplesRef.current.push({
            t: now - raceStartMsRef.current,
            x: carXRef.current,
          });
        }
      }
    }

    // Per-tick base score
    const baseline = levelScoreStartRef.current.get(n) ?? 0;
    scoreRef.current += spec.scoreRate * speedRef.current * dt;
    touchStat(n, (st) => {
      st.score = Math.round(scoreRef.current - baseline);
      st.bestLapMs = bestLapMsRef.current;
    });

    // Level-specific logic
    runLevelLogic(n, spec, s, dt);

    // Step sprites + collisions
    stepRivals(dt);
    stepCrashes(dt);
    stepDodge(s);
    if (ts() > invulnUntilRef.current) {
      checkCollisions();
    }

    // If the collision just killed the player, stop advancing this
    // tick — otherwise the level can tick over behind the game-over
    // card (iter 41 minor). Push a final HUD sync first so the overlay
    // reflects the true SCORE/LIVES at the moment of death (iter 42).
    if (gameOverReasonRef.current) {
      mgc.setHud({
        score: Math.max(0, Math.round(scoreRef.current)),
        lives: livesRef.current,
      });
      return;
    }

    // Advance to next level when this level's finish-lap is reached.
    // L1 auto-advances on PREP_SEC; L2 on green + a short settling.
    const readyToAdvance =
      (n === 1 && levelElapsedRef.current >= PREP_SEC) ||
      (n === 2 && lightsStageRef.current === 3 && levelElapsedRef.current >= LIGHTS_SEC + 0.5) ||
      (n >= 3 && lapRef.current >= spec.endLap);
    if (readyToAdvance && n < LAND_LEVELS.length) {
      advanceLevel();
    }

    // Finish line — race complete when lap reaches TOTAL_LAPS
    if (lapRef.current >= TOTAL_LAPS && !gameOverReason) {
      mgc.setHud({
        score: Math.max(0, Math.round(scoreRef.current)),
        lives: livesRef.current,
      });
      void triggerGameOver("Chequered flag. You finished the race.");
      return;
    }

    mgc.setHud({
      score: Math.max(0, Math.round(scoreRef.current)),
      lives: livesRef.current,
    });
  };

  const lapAccumRef = useRef(0);

  const onLapComplete = (n: number) => {
    const nowMs = ts();
    if (lapStartMsRef.current > 0) {
      const lapMs = nowMs - lapStartMsRef.current;
      lapTimesRef.current.push(lapMs);
      if (bestLapMsRef.current === null || lapMs < bestLapMsRef.current) {
        // Only log a "new best lap" moment when the improvement is
        // meaningful (>= 10ms); sub-10ms churn would otherwise crowd
        // out more interesting moments in the 3-slot debrief (iter
        // 42).
        const prev = bestLapMsRef.current;
        const meaningful = prev === null || prev - lapMs >= 10;
        bestLapMsRef.current = lapMs;
        if (meaningful) {
          momentsRef.current.push({
            label: "New best lap",
            detail: `Lap ${lapRef.current + 1} · ${fmtLap(lapMs)}`,
          });
        }
      }
      // Ghost: persist the lap buffer if it beats the stored best
      // (or if there is no stored best yet). The returned record is
      // the live ghost for the rest of this run.
      const lapBuf = lapSamplesRef.current.slice();
      void maybeSaveBestLap(lapBuf, lapMs).then((saved) => {
        if (saved) {
          ghostRef.current = { ...ghostRef.current, bestLap: saved };
        }
      });
    } else {
      // First lap starts now — racing has really begun. Only set the
      // race clock if the lights hadn't already armed it.
      if (raceStartMsRef.current === null) {
        raceStartMsRef.current = nowMs;
      }
    }
    lapStartMsRef.current = nowMs;
    lapRef.current += 1;
    lapSamplesRef.current = [];
    touchStat(n, (st) => {
      st.lapsInLevel += 1;
    });
    beeps.play("chime");
  };

  // ---- Level-specific scripted events ----
  const runLevelLogic = (
    n: number,
    spec: ReturnType<typeof landLevel>,
    _s: MGCControlState,
    dt: number,
  ) => {
    switch (n) {
      case 1: {
        // Prep lane: no rivals, just the AI zigzag hint via the
        // brief banner. Spawn a sparse rival-car silhouette far
        // down the road so the writer sees the grid filling up.
        maybeSpawnRival(0.12, "#94A3B8", false, dt);
        break;
      }
      case 2: {
        // Lights sequence
        if (lightsStartedAtRef.current === null) {
          lightsStartedAtRef.current = levelElapsedRef.current;
        }
        const t = levelElapsedRef.current - (lightsStartedAtRef.current ?? 0);
        const stage: 0 | 1 | 2 | 3 = t < 1 ? 1 : t < 2 ? 2 : t < LIGHTS_SEC ? 2 : 3;
        if (stage === 3 && lightsStageRef.current < 3) {
          setLightsStage(3);
          beeps.play("launch");
          setBrief("GREEN — GO!");
          // Race clock starts the instant the lights go green so the
          // total race time is meaningful even if the writer wipes
          // out before the first lap completes.
          if (raceStartMsRef.current === null) {
            raceStartMsRef.current = ts();
          }
          setTimeout(() => setBrief(null), 1800);
        } else if (stage !== lightsStageRef.current) {
          setLightsStage(stage);
        }
        break;
      }
      case 3: {
        maybeSpawnRival(0.2, "#64748B", false, dt);
        break;
      }
      case 4: {
        maybeSpawnRival(0.3, "#64748B", false, dt);
        // Airborne over water — within the water band (y around
        // 0.45..0.55) at speed, the car lifts off visually.
        // trackScroll modulates where the water appears on screen.
        const inWaterBand = spec.sprites?.waterSpot
          ? ((trackScrollRef.current % 600) > 180 && (trackScrollRef.current % 600) < 360)
          : false;
        const targetAir = inWaterBand && speedRef.current > 0.55 ? 1 : 0;
        airborneRef.current += (targetAir - airborneRef.current) * dt * 2.5;
        if (airborneRef.current > 0.6 && !airWasAirborneRef.current) {
          airWasAirborneRef.current = true;
          beeps.play("chime");
          scoreRef.current += 30;
          // Log the "caught air" moment at most ONCE per run — the
          // water band can trigger many times across 21 laps, which
          // was crowding out the three-slot debrief (iter 42).
          if (!l4AirMomentLoggedRef.current) {
            l4AirMomentLoggedRef.current = true;
            momentsRef.current.push({
              label: "Caught air on the straight",
              detail: "L4 water-spot jump",
            });
          }
          setTimeout(() => { airWasAirborneRef.current = false; }, 2000);
        }
        break;
      }
      case 5: {
        maybeSpawnRival(0.5, "#B91C1C", true, dt);
        break;
      }
      case 6: {
        maybeSpawnRival(0.6, "#B91C1C", true, dt);
        // Push-off attempts on lap 12 + 13, explosion visual on 14
        if (
          (lapRef.current === 12 || lapRef.current === 13) &&
          !l6PushFiredRef.current.has(lapRef.current)
        ) {
          l6PushFiredRef.current.add(lapRef.current);
          setWarning("BULLY PUSHING! Steer away OR brake!");
          beeps.play("warn");
          const fromSide: "left" | "right" = carXRef.current < 0.5 ? "right" : "left";
          const rivalX = fromSide === "right" ? 0.75 : 0.25;
          const rival: Rival = {
            id: nextRivalIdRef.current++,
            x: rivalX,
            y: 0.72,
            vy: 0.05,
            color: "#991B1B",
            aggressive: true,
          };
          rivalsRef.current.push(rival);
          const initialBank = _s.bank;
          const initialThrottle = _s.throttle;
          const thisRivalId = rival.id;
          dodgeRef.current = {
            id: nextRivalIdRef.current++,
            expiresAt: ts() + DODGE_SEC * 1000,
            fromSide,
            initialBank,
            initialThrottle,
            label: "PUSH-OFF",
            onFail: () => {
              hitPlayer(`L6 lap ${Math.max(1, lapRef.current)} — pushed off the banking.`);
            },
            onSuccess: () => {
              scoreRef.current += 60;
              setBrief("Dodged the shove 👊");
              setTimeout(() => setBrief(null), 1500);
              // Remove the attacking rival
              rivalsRef.current = rivalsRef.current.filter((x) => x.id !== thisRivalId);
            },
          };
        }
        if (lapRef.current >= 14 && !l6ExplosionShownRef.current) {
          l6ExplosionShownRef.current = true;
          setBrief("One of them flew off the banking! 💥");
          crashesRef.current.push({
            id: nextRivalIdRef.current++,
            x: 0.12,
            y: 0.2,
            t: 0,
          });
          momentsRef.current.push({
            label: "Bully off the banking",
            detail: "L6 lap 14",
          });
          scoreRef.current += 120;
        }
        break;
      }
      case 7: {
        maybeSpawnRival(0.7, "#B91C1C", true, dt);
        if (lapRef.current === 15 && mirrorLeftRef.current && mirrorRightRef.current) {
          mirrorLeftRef.current = false;
          setWarning("MIRROR LOST — LEFT");
          beeps.play("warn");
          momentsRef.current.push({
            label: "Lost the left mirror",
            detail: "L7 lap 15",
          });
        }
        if (
          (lapRef.current === 16 || lapRef.current === 17) &&
          !l7BoxAttemptsRef.current.has(lapRef.current)
        ) {
          l7BoxAttemptsRef.current.add(lapRef.current);
          setWarning("BOX-IN! Accel or brake — don't hold!");
          beeps.play("warn");
          // two rivals from opposite sides
          const leftR: Rival = {
            id: nextRivalIdRef.current++,
            x: 0.2,
            y: 0.7,
            vy: 0.06,
            color: "#991B1B",
            aggressive: true,
          };
          const rightR: Rival = {
            id: nextRivalIdRef.current++,
            x: 0.8,
            y: 0.7,
            vy: 0.06,
            color: "#991B1B",
            aggressive: true,
          };
          rivalsRef.current.push(leftR, rightR);
          const leftId = leftR.id;
          const rightId = rightR.id;
          dodgeRef.current = {
            id: nextRivalIdRef.current++,
            expiresAt: ts() + DODGE_SEC * 1000,
            fromSide: "left",
            initialBank: _s.bank,
            initialThrottle: _s.throttle,
            label: "BOX-IN",
            onFail: () => {
              hitPlayer(`L7 lap ${Math.max(1, lapRef.current)} — boxed in and crashed.`);
            },
            onSuccess: () => {
              scoreRef.current += 80;
              setBrief("You slipped between them!");
              setTimeout(() => setBrief(null), 1500);
              rivalsRef.current = rivalsRef.current.filter(
                (x) => x.id !== leftId && x.id !== rightId,
              );
              // On lap 17 dodge success, show the two of them crash
              // into each other.
              if (lapRef.current === 17) {
                crashesRef.current.push({
                  id: nextRivalIdRef.current++,
                  x: 0.3,
                  y: 0.35,
                  t: 0,
                });
                crashesRef.current.push({
                  id: nextRivalIdRef.current++,
                  x: 0.65,
                  y: 0.35,
                  t: 0,
                });
              }
            },
          };
        }
        if (lapRef.current >= 17 && !l7CrashShownRef.current) {
          l7CrashShownRef.current = true;
          setBrief("Attackers crashed into each other! 🔥");
          crashesRef.current.push({
            id: nextRivalIdRef.current++,
            x: 0.3,
            y: 0.35,
            t: 0,
          });
          crashesRef.current.push({
            id: nextRivalIdRef.current++,
            x: 0.65,
            y: 0.35,
            t: 0,
          });
          scoreRef.current += 180;
        }
        break;
      }
      case 8: {
        maybeSpawnRival(0.85, "#7F1D1D", true, dt);
        if (lapRef.current === 19 && mirrorLeftRef.current) {
          mirrorLeftRef.current = false;
          setWarning("MIRROR LOST — LEFT");
          beeps.play("warn");
        }
        if (lapRef.current === 20 && mirrorRightRef.current) {
          mirrorRightRef.current = false;
          setWarning("MIRROR LOST — RIGHT");
          beeps.play("warn");
          momentsRef.current.push({
            label: "Both mirrors gone, still racing",
            detail: "L8 lap 20",
          });
        }
        // Occasional bumper-car nudge — shove car sideways
        if (!l8BumpsRef.current.has(lapRef.current) && Math.random() < dt * 0.6) {
          l8BumpsRef.current.add(lapRef.current);
          const shove = (Math.random() < 0.5 ? -1 : 1) * 0.08;
          carXRef.current = Math.max(0.1, Math.min(0.9, carXRef.current + shove));
          setWarning("BUMPED!");
          beeps.play("warn");
        }
        break;
      }
      case 9: {
        maybeSpawnRival(1.0, "#450A0A", true, dt);
        break;
      }
    }
  };

  // ---- Rival spawning ----
  const spawnTimerRef = useRef(0);
  const airWasAirborneRef = useRef(false);
  const l4AirMomentLoggedRef = useRef(false);
  const maybeSpawnRival = (rate: number, color: string, aggressive: boolean, dt: number) => {
    if (rate <= 0) return;
    spawnTimerRef.current += dt;
    const interval = 1 / rate;
    while (spawnTimerRef.current >= interval) {
      spawnTimerRef.current -= interval;
      rivalsRef.current.push({
        id: nextRivalIdRef.current++,
        x: 0.2 + Math.random() * 0.6,
        y: -0.05,
        vy: 0.08 + Math.random() * 0.15,
        color,
        aggressive,
      });
    }
  };

  const stepRivals = (dt: number) => {
    const next: Rival[] = [];
    for (const r of rivalsRef.current) {
      const ny = r.y + (r.vy + speedRef.current * 0.25) * dt;
      // Aggressive rivals drift toward our lane, but only weakly so
      // the writer has time to react. Cap the chase at 0.04/sec.
      let nx = r.x;
      if (r.aggressive) {
        const toPlayer = carXRef.current - r.x;
        nx = r.x + Math.sign(toPlayer) * Math.min(Math.abs(toPlayer), 0.04) * dt;
      }
      if (ny < 1.1) next.push({ ...r, x: nx, y: ny });
    }
    rivalsRef.current = next;
  };

  const stepCrashes = (dt: number) => {
    const next: ScriptedCrash[] = [];
    for (const c of crashesRef.current) {
      const nt = c.t + dt;
      if (nt < 2.2) next.push({ ...c, t: nt });
    }
    crashesRef.current = next;
  };

  // Scripted dodge window — succeeds if the driver meaningfully
  // changed bank OR throttle versus the moment the event fired.
  // Fails on expiry.
  const stepDodge = (s: MGCControlState) => {
    const d = dodgeRef.current;
    if (!d) return;
    const now = ts();
    const bankDelta = Math.abs(s.bank - d.initialBank);
    const throttleDelta = Math.abs(s.throttle - d.initialThrottle);
    if (bankDelta > 0.25 || throttleDelta > 0.25) {
      dodgeRef.current = null;
      d.onSuccess();
      beeps.play("chime");
      return;
    }
    if (now > d.expiresAt) {
      dodgeRef.current = null;
      d.onFail();
    }
  };

  const checkCollisions = () => {
    const b = boxRef.current;
    const px = carXRef.current * b.w;
    const py = b.h * 0.7;
    for (const r of rivalsRef.current) {
      const rx = r.x * b.w;
      const ry = r.y * b.h;
      // Rival only collides when it's near the player's depth band
      if (ry < b.h * 0.6 || ry > b.h * 0.82) continue;
      if (Math.hypot(rx - px, ry - py) < CAR_RADIUS * 1.6) {
        hitPlayer(`Collided with a rival at lap ${Math.max(1, lapRef.current)}.`);
        rivalsRef.current = rivalsRef.current.filter((x) => x.id !== r.id);
        return;
      }
    }
  };

  const hitPlayer = (reason: string) => {
    if (ts() < invulnUntilRef.current) return;
    livesRef.current -= 1;
    invulnUntilRef.current = ts() + INVULN_SEC * 1000;
    beeps.play("warn");
    if (livesRef.current <= 0) {
      void triggerGameOver(`Debrief: ${reason}`);
    } else {
      setWarning(`CRASH · ${reason.toUpperCase()}`);
    }
  };

  const advanceLevel = useCallback(() => {
    const prev = levelRef.current;
    const next = Math.min(LAND_LEVELS.length, prev + 1);
    if (next === prev) return;
    levelRef.current = next;
    levelElapsedRef.current = 0;
    invulnUntilRef.current = ts() + INVULN_SEC * 1000;
    // Clear carry-over rivals from the previous level so the first
    // post-transition frame can't collide with a stale L1/L2 spawn
    // right after the invuln window closes (iter 40 MEDIUM).
    rivalsRef.current = [];
    const spec = landLevel(next);
    levelScoreStartRef.current.set(next, scoreRef.current);
    mgcRef.current.setLevel(next);
    setBrief(spec.intro);
    beeps.play("chime");
    setTimeout(() => setBrief(null), 3000);
  }, [beeps]);

  // Render
  const spec = landLevel(levelRef.current);
  const trackLeft = (0.5 - TRACK_WIDTH / 2) * box.w;
  const trackRight = (0.5 + TRACK_WIDTH / 2) * box.w;
  // Stripe offset for scrolling "graph paper"
  const stripeOffset = trackScrollRef.current % 40;

  // Chicane zigzag factor — applied to kerbs on L3
  const chicanePhase = trackScrollRef.current / 100;
  const showChicanes = spec.sprites?.chicane;
  const showHairpin = levelRef.current === 4 && lapRef.current === 5;
  const showBanking = spec.sprites?.banking;
  // Banked tilt (visual) — slight rotation around the center during L6
  const bankTiltDeg = showBanking
    ? Math.sin((trackScrollRef.current / 400) * Math.PI * 2) * 7
    : 0;
  // Airborne lift of the player's car (0..~18px)
  const airLift = airborneRef.current * 22;

  // Active dodge overlay progress (0..1 time remaining)
  const dodge = dodgeRef.current;
  const dodgeProgress = dodge
    ? Math.max(0, (dodge.expiresAt - ts()) / (DODGE_SEC * 1000))
    : 0;

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${box.w} ${box.h}`}>
        <Defs>
          <LinearGradient id="landSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={spec.paperTop} />
            <Stop offset="1" stopColor={spec.paperBottom} />
          </LinearGradient>
          <Pattern id="graph" x="0" y="0" width="30" height="30" patternUnits="userSpaceOnUse">
            <Line x1="0" y1="0" x2="30" y2="0" stroke={spec.gridColor} strokeWidth={0.6} opacity={0.4} />
            <Line x1="0" y1="0" x2="0" y2="30" stroke={spec.gridColor} strokeWidth={0.6} opacity={0.4} />
          </Pattern>
        </Defs>

        {/* Paper background */}
        <Rect x={0} y={0} width={box.w} height={box.h} fill="url(#landSky)" />
        <Rect x={0} y={0} width={box.w} height={box.h} fill="url(#graph)" />

        {/* Track ribbon — tilts on L6 banking. Grouped so we can
            apply a rotation visually without re-computing geometry. */}
        <G
          transform={
            showBanking
              ? `rotate(${bankTiltDeg} ${box.w * 0.5} ${box.h * 0.6})`
              : undefined
          }
        >
          <Path
            d={`
              M ${box.w * 0.35} 0
              L ${trackLeft} ${box.h}
              L ${trackRight} ${box.h}
              L ${box.w * 0.65} 0
              Z
            `}
            fill="#1F2937"
            opacity={0.9}
          />
          {/* Center dashed line (scrolls) */}
          {Array.from({ length: Math.ceil(box.h / 40) + 2 }).map((_, i) => (
            <Rect
              key={`dash-${i}`}
              x={box.w * 0.5 - 2}
              y={i * 40 - stripeOffset}
              width={4}
              height={20}
              fill="#FBBF24"
            />
          ))}

          {/* Chicane zigzag kerbs — alternating red/white blocks that
              scroll past, giving the illusion of three tight S-bends. */}
          {showChicanes
            ? Array.from({ length: Math.ceil(box.h / 60) + 2 }).map((_, i) => {
                const y = i * 60 - (trackScrollRef.current % 60);
                // Depth-based lane offset (perspective)
                const depth = Math.max(0.1, y / box.h);
                const lateralSwing =
                  Math.sin(chicanePhase + i * 0.9) * depth * 55;
                const color = i % 2 === 0 ? "#DC2626" : "#F3F4F6";
                return (
                  <Rect
                    key={`chic-${i}`}
                    x={box.w * 0.5 + lateralSwing - 22}
                    y={y}
                    width={44}
                    height={10}
                    fill={color}
                    stroke="#0F172A"
                    strokeWidth={1}
                  />
                );
              })
            : null}

          {/* Banking side rails — bright kerbs along the very edge
              when L6's banking is active. */}
          {showBanking ? (
            <>
              <Rect
                x={trackLeft - 10}
                y={0}
                width={10}
                height={box.h}
                fill="#DC2626"
              />
              <Rect
                x={trackRight}
                y={0}
                width={10}
                height={box.h}
                fill="#F3F4F6"
              />
            </>
          ) : null}

          {/* Side kerbs */}
          <Rect x={trackLeft - 6} y={0} width={6} height={box.h} fill="#DC2626" opacity={0.6} />
          <Rect x={trackRight} y={0} width={6} height={box.h} fill="#DC2626" opacity={0.6} />

          {/* Hairpin bend (L4) — paint a tight U shape at mid-depth. */}
          {showHairpin ? (
            <Path
              d={`
                M ${trackLeft + 20} ${box.h * 0.2}
                Q ${box.w * 0.5} ${box.h * 0.45} ${trackRight - 20} ${box.h * 0.2}
              `}
              fill="none"
              stroke="#F97316"
              strokeWidth={4}
              strokeDasharray="6 4"
            />
          ) : null}

          {/* Water spot on L4 — animated shimmer stripes */}
          {spec.sprites?.waterSpot ? (
            <G opacity={0.65}>
              <Rect
                x={trackLeft + 20}
                y={box.h * 0.45}
                width={trackRight - trackLeft - 40}
                height={34}
                fill="#38BDF8"
                rx={8}
              />
              {Array.from({ length: 4 }).map((_, i) => (
                <Line
                  key={`wave-${i}`}
                  x1={trackLeft + 24 + i * 20}
                  y1={box.h * 0.45 + 10 + ((trackScrollRef.current + i * 20) % 20)}
                  x2={trackLeft + 32 + i * 20}
                  y2={box.h * 0.45 + 14 + ((trackScrollRef.current + i * 20) % 20)}
                  stroke="#0EA5E9"
                  strokeWidth={2}
                />
              ))}
            </G>
          ) : null}
        </G>

        {/* Rivals */}
        {rivalsRef.current.map((r) => (
          <G key={`r-${r.id}`} transform={`translate(${r.x * box.w - 14} ${r.y * box.h})`}>
            <Rect x={0} y={0} width={28} height={40} rx={6} fill={r.color} stroke="#0F172A" strokeWidth={2} />
            <Rect x={2} y={8} width={24} height={10} fill="#1E293B" />
            <Circle cx={6} cy={36} r={4} fill="#0F172A" />
            <Circle cx={22} cy={36} r={4} fill="#0F172A" />
          </G>
        ))}

        {/* Scripted crash flashes */}
        {crashesRef.current.map((c) => (
          <G key={`c-${c.id}`} transform={`translate(${c.x * box.w} ${c.y * box.h})`}>
            <Circle r={28 - c.t * 10} fill="#F97316" opacity={Math.max(0, 1 - c.t / 2.2)} />
            <Circle r={14 - c.t * 5} fill="#FBBF24" opacity={Math.max(0, 1 - c.t / 2.2)} />
            <Text fill="#0F172A" fontSize={18} fontWeight="900" x={-8} y={6}>!</Text>
          </G>
        ))}

        {/* Lights panel on L2 */}
        {levelRef.current === 2 ? (
          <G transform={`translate(${box.w * 0.5 - 36} ${box.h * 0.18})`}>
            <Rect x={-6} y={-6} width={84} height={34} fill="#0F172A" stroke="#F3F4F6" strokeWidth={2} rx={8} />
            <Circle cx={10} cy={11} r={9} fill={lightsStage >= 1 ? "#DC2626" : "#1E293B"} />
            <Circle cx={36} cy={11} r={9} fill={lightsStage >= 2 ? "#FBBF24" : "#1E293B"} />
            <Circle cx={62} cy={11} r={9} fill={lightsStage >= 3 ? "#15803D" : "#1E293B"} />
          </G>
        ) : null}

        {/* Ghost — faint silhouette of the writer's best lap. Loops
            each lap so the current run always has something to race
            against once a single clean lap has been stored. Rendered
            in BOTH cockpit and exterior views (the chase-cam hero
            sits above the track, so the ghost reads as another car
            on the road). */}
        {(() => {
          const g = ghostRef.current.bestLap;
          const inPrepNow = levelRef.current === 1;
          const inLightsNow = levelRef.current === 2 && lightsStageRef.current !== 3;
          if (
            !g ||
            g.samples.length < 2 ||
            inPrepNow ||
            inLightsNow ||
            lapStartMsRef.current <= 0 ||
            gameOverReason
          ) {
            return null;
          }
          const tLap = ts() - lapStartMsRef.current;
          const loopedT = g.timeMs > 0 ? tLap % g.timeMs : tLap;
          const gx = ghostXAt(g.samples, loopedT);
          const dx = gx * box.w - 18;
          const dy = box.h * 0.66 - airLift;
          return (
            <G
              transform={`translate(${dx} ${dy})`}
              opacity={exteriorView ? 0.42 : 0.32}
              testID="land-ghost-car"
            >
              <Rect
                x={0}
                y={0}
                width={36}
                height={14}
                rx={4}
                fill="#86EFAC"
                stroke="#15803D"
                strokeWidth={2}
              />
            </G>
          );
        })()}

        {/* Player car (exterior view) */}
        {exteriorView ? null : (
          /* In cockpit view we still show a tiny silhouette of the
             car nose at the bottom-centre of the track so the player
             has a target to steer toward. Rises up when "airborne". */
          <G transform={`translate(${carXRef.current * box.w - 18} ${box.h * 0.66 - airLift})`}>
            <Rect x={0} y={0} width={36} height={14} rx={4} fill="#15803D" stroke="#0F172A" strokeWidth={2} />
            {airLift > 4 ? (
              <G opacity={0.4}>
                <Line x1={0} y1={18} x2={-6} y2={24} stroke="#0F172A" strokeWidth={2} />
                <Line x1={36} y1={18} x2={42} y2={24} stroke="#0F172A" strokeWidth={2} />
              </G>
            ) : null}
          </G>
        )}
      </Svg>

      {/* Exterior chase-cam overlay */}
      {exteriorView ? (
        <View
          pointerEvents="none"
          style={[
            styles.exteriorOverlay,
            {
              left: carXRef.current * box.w - 110,
              top: box.h * 0.55,
            },
          ]}
        >
          <RacecarHero
            width={220}
            height={130}
            accent="#15803D"
            leftMirror={mirrorLeftRef.current}
            rightMirror={mirrorRightRef.current}
            showShadow={false}
          />
        </View>
      ) : null}

      {/* Cockpit chrome overlay (default) */}
      {!exteriorView ? (
        <CockpitView
          width={box.w}
          height={box.h}
          state={state}
          speed={speedRef.current}
          rpm={rpmRef.current}
          lap={Math.max(1, lapRef.current)}
          totalLaps={TOTAL_LAPS}
          bestLapText={fmtLap(bestLapMsRef.current)}
          warning={null /* hoisted to a top-level banner so EXTERIOR sees it too */}
          leftMirror={mirrorLeftRef.current}
          rightMirror={mirrorRightRef.current}
        />
      ) : null}

      {/* Lap + best-lap mini HUD — always visible, including in
          EXTERIOR view where the cockpit chrome is hidden. */}
      <View style={styles.hudStrip} pointerEvents="none" testID="land-hud-strip">
        <Text style={styles.hudItem}>
          {lapRef.current === 0 ? "WARM-UP" : `LAP ${lapRef.current}/${TOTAL_LAPS}`}
        </Text>
        <Text style={styles.hudDivider}>·</Text>
        <Text style={styles.hudItem}>
          BEST {fmtLap(bestLapMsRef.current)}
        </Text>
      </View>

      {/* Warning banner — hoisted here so it's visible in both
          EXTERIOR and COCKPIT views. */}
      {warning ? (
        <View style={styles.warnBanner} pointerEvents="none" testID="land-warn-banner">
          <Text style={styles.warnBannerText}>{warning}</Text>
        </View>
      ) : null}

      {/* Brief banner */}
      {brief ? (
        <View style={styles.briefBanner} pointerEvents="none" testID="land-brief-banner">
          <Text style={styles.briefBannerText}>{brief}</Text>
        </View>
      ) : null}

      {/* Dodge-window ring — a bright pill with a shrinking bar
          showing how much time is left to steer / brake / accel out
          of the attack. */}
      {dodge ? (
        <View style={styles.dodgePill} pointerEvents="none">
          <Text style={styles.dodgePillText}>
            {dodge.label} — DODGE NOW!
          </Text>
          <View style={styles.dodgeBarTrack}>
            <View
              style={[
                styles.dodgeBarFill,
                { width: `${Math.round(dodgeProgress * 100)}%` },
              ]}
            />
          </View>
        </View>
      ) : null}

      {/* Airborne banner — flashes while the car is off the ground */}
      {airborneRef.current > 0.6 ? (
        <View style={styles.airBanner} pointerEvents="none">
          <Text style={styles.airBannerText}>AIRBORNE!</Text>
        </View>
      ) : null}

      {/* View toggle — hidden once the debrief card takes over so
          it can't sit on top of REPLAY / EXIT. */}
      {!gameOverReason ? (
        <Pressable
          style={styles.viewToggle}
          onPress={() => setExteriorView((v) => !v)}
          hitSlop={12}
          testID="land-view-toggle"
        >
          <Text style={styles.viewToggleText}>
            {exteriorView ? "COCKPIT" : "EXTERIOR"}
          </Text>
        </Pressable>
      ) : null}

      <LandGameOverCard
        reason={gameOverReason}
        recap={recap}
        fallbackLevel={levelRef.current}
        fallbackLevelName={spec.name}
        fallbackScore={Math.round(scoreRef.current)}
        viewportH={box.h}
        onReplay={resetRun}
        onInstantRematch={resetRun}
        onExit={() => {
          // If launched via deep-link/refresh, there is no history —
          // fall back to the start screen instead of a hard crash.
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/salihub/land" as any);
          }
        }}
      />

      {briefingPending ? (
        <ThrottleFloorBrief
          slug="land"
          accent="#15803D"
          vehicle="racecar"
          cta="DRIVE"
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
  viewToggle: {
    position: "absolute",
    top: 8,
    right: 8,
    minWidth: 72,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.75)",
    borderWidth: 1,
    borderColor: "#15803D",
    zIndex: 25,
  },
  viewToggleText: {
    color: "#BBF7D0",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  hudStrip: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.75)",
    borderWidth: 1,
    borderColor: "#15803D",
    zIndex: 20,
  },
  hudItem: {
    color: "#BBF7D0",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  hudDivider: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "900",
  },
  warnBanner: {
    position: "absolute",
    top: 58,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(127,29,29,0.92)",
    borderWidth: 1,
    borderColor: "#FBBF24",
    maxWidth: "88%",
    zIndex: 18,
  },
  warnBannerText: {
    color: "#FEF3C7",
    fontWeight: "900",
    letterSpacing: 1.1,
    fontSize: 11,
    textAlign: "center",
  },
  exteriorOverlay: {
    position: "absolute",
    zIndex: 5,
  },
  dodgePill: {
    position: "absolute",
    top: 48,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "rgba(127,29,29,0.92)",
    borderWidth: 1.5,
    borderColor: "#FBBF24",
    minWidth: 180,
  },
  dodgePillText: {
    color: "#FEF3C7",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.3,
    textAlign: "center",
  },
  dodgeBarTrack: {
    marginTop: 4,
    height: 4,
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 2,
    overflow: "hidden",
  },
  dodgeBarFill: {
    height: "100%",
    backgroundColor: "#FBBF24",
  },
  airBanner: {
    position: "absolute",
    top: "32%",
    alignSelf: "center",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(56,189,248,0.88)",
  },
  airBannerText: {
    color: "#0F172A",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 2.5,
  },
});
