// High Seas — the SALIHUB watercolour speedboat game.
// -----------------------------------------------------------------
// Cockpit-first by default: driver's POV from behind the wheel of
// a cigar boat with four outboards on the transom. The horizon
// slides past as the boat scrolls down the course. Buoys and rival
// boats come down the lanes toward us; the writer steers with the
// BANK bars and modulates the throttle.
//
// Scripted 9-level race (21 laps):
//   L1 Harbor Burble           lap 1  (idle, no hazards)
//   L2 Air Horn                lap 2  (start horn, sparse buoys)
//   L3 Open Water              laps 3-4
//   L4 Buoy Chicane            laps 5-6
//   L5 Dirty Rivals            laps 7-8
//   L6 Ocean Swell             laps 9-11
//   L7 The Narrows             laps 12-14 (box-in attempt)
//   L8 Squall                  laps 15-17 (wave bumps)
//   L9 Chequered Buoy          laps 18-21
//
// Stuck throttle: every level after L1 has a floor equal to the
// previous level's start throttle. Trying to pull below it clamps
// the throttle and plays the "alert" beep.
//
// The ship-in-a-bottle on the dashboard furls → full canvas when
// the writer holds top speed on a clear stretch (passed to
// CockpitView via the `sailFurl` prop, 0..1).

import { useCallback, useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import {
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, {
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";
import { readForgivenessFor, livesForMode } from "@/src/lib/forgiveness";
import { SEA_LEVELS, seaLevel, seaThrottleFloor, TOTAL_LAPS } from "./levels";
import { recordRun } from "./highscores";
import SeaGameOverCard, {
  fmtLap,
  type SeaLevelStat,
  type SeaLocalRank,
  type SeaRecap,
} from "./game-over-card";
import CockpitView from "./cockpit-view";
import ThrottleFloorBrief from "@/src/games/common/throttle-floor-brief";
import { useBoatSounds } from "./sounds";

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

const BASE_LAP_SEC = 11;
const HIT_RADIUS = 20;
const INVULN_SEC = 1.6;
// How long (sec) the boat must sit above TOP_SPEED_THRESHOLD before
// the ship-in-a-bottle fully unfurls.
const TOP_SPEED_THRESHOLD = 0.9;
const SAIL_UNFURL_SEC = 1.0;

type Buoy = {
  id: number;
  x: number;     // 0..1 lateral
  y: number;     // 0..1 depth (0 = far, 1 = at us)
  vy: number;    // extra vertical speed on top of boat speed
  kind: "orange" | "yellow" | "chequered";
};

type Rival = {
  id: number;
  x: number;
  y: number;
  vy: number;
  color: string;
  aggressive: boolean;
};

type BoxEvent = {
  id: number;
  expiresAt: number;
  initialBank: number;
  initialThrottle: number;
  leftId: number;
  rightId: number;
};

const DODGE_SEC = 1.6;

type Props = {
  state: MGCControlState | null;
};

function ts() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export default function HighSeasCanvas({ state }: Props) {
  const mgc = useMGC();
  const mgcRef = useRef(mgc);
  mgcRef.current = mgc;
  const sounds = useBoatSounds();

  const [box, setBox] = useState({ w: 320, h: 180 });
  const boxRef = useRef(box);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const next = { w: width, h: height };
    boxRef.current = next;
    setBox(next);
  }, []);

  // Core state
  const levelRef = useRef(1);
  const levelElapsedRef = useRef(0);
  const scoreRef = useRef(0);
  const maxLivesRef = useRef(3);
  const livesRef = useRef(3);
  const boatXRef = useRef(0.5);
  const speedRef = useRef(0);
  const rpmRef = useRef(0);
  const scrollRef = useRef(0);
  const enginesRef = useRef<[boolean, boolean, boolean, boolean]>([
    true,
    true,
    true,
    true,
  ]);

  // Race timing
  const lapRef = useRef(0);
  const lapStartMsRef = useRef<number>(0);
  const lapTimesRef = useRef<number[]>([]);
  const bestLapMsRef = useRef<number | null>(null);
  const raceStartMsRef = useRef<number | null>(null);
  const lapAccumRef = useRef(0);

  // Hazards
  const buoysRef = useRef<Buoy[]>([]);
  const rivalsRef = useRef<Rival[]>([]);
  const nextIdRef = useRef(1);
  const invulnUntilRef = useRef(0);
  const buoyTimerRef = useRef(0);
  const rivalTimerRef = useRef(0);
  const bumpTimerRef = useRef(0);
  const boxEventRef = useRef<BoxEvent | null>(null);
  const l7BoxFiredRef = useRef(false);
  const hornFiredRef = useRef(false);

  // Scoring accumulators
  const statsRef = useRef<Map<number, SeaLevelStat>>(new Map());
  const levelScoreStartRef = useRef<Map<number, number>>(new Map());
  const floorStuckRef = useRef(false);
  const [, setFloorStuck] = useState(false);

  // Sail unfurl state — accumulates seconds held above threshold
  const sailHoldRef = useRef(0);

  // UI state
  const [, setTick] = useState(0);
  const [brief, setBrief] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  const gameOverReasonRef = useRef<string | null>(null);
  const [recap, setRecap] = useState<SeaRecap | null>(null);

  // Pre-launch throttle-floor brief — holds the loop at zero until
  // the writer dismisses it the first time they open this doodle.
  const briefingPendingRef = useRef(true);
  const [briefingPending, setBriefingPending] = useState(true);

  // Latest MGC state in a ref
  const stateRef = useRef<MGCControlState | null>(state);
  stateRef.current = state;

  // Forgiveness → lives. Loads once per mount.
  useEffect(() => {
    let alive = true;
    void readForgivenessFor("high-seas").then((mode) => {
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

  // Reset / replay
  const resetRun = useCallback(() => {
    levelRef.current = 1;
    levelElapsedRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = maxLivesRef.current;
    boatXRef.current = 0.5;
    speedRef.current = 0;
    rpmRef.current = 0;
    scrollRef.current = 0;
    enginesRef.current = [true, true, true, true];
    lapRef.current = 0;
    lapStartMsRef.current = 0;
    lapTimesRef.current = [];
    bestLapMsRef.current = null;
    raceStartMsRef.current = null;
    lapAccumRef.current = 0;
    buoysRef.current = [];
    rivalsRef.current = [];
    nextIdRef.current = 1;
    invulnUntilRef.current = 0;
    buoyTimerRef.current = 0;
    rivalTimerRef.current = 0;
    bumpTimerRef.current = 0;
    boxEventRef.current = null;
    l7BoxFiredRef.current = false;
    hornFiredRef.current = false;
    statsRef.current = new Map();
    levelScoreStartRef.current = new Map();
    floorStuckRef.current = false;
    sailHoldRef.current = 0;
    setFloorStuck(false);
    setBrief(seaLevel(1).intro);
    setWarning(null);
    gameOverReasonRef.current = null;
    setGameOverReason(null);
    setRecap(null);
    mgcRef.current.setHud({ score: 0, lives: livesRef.current });
    mgcRef.current.setLevel(1);
  }, []);

  useEffect(() => {
    resetRun();
    const t = setTimeout(() => setBrief(null), 3500);
    return () => clearTimeout(t);
  }, [resetRun]);

  // Warning auto-dismiss
  useEffect(() => {
    if (!warning) return;
    const t = setTimeout(() => setWarning(null), 2600);
    return () => clearTimeout(t);
  }, [warning]);

  const touchStat = useCallback(
    (n: number, mutate: (s: SeaLevelStat) => void) => {
      const m = statsRef.current;
      const prev = m.get(n) ?? {
        level: n,
        score: 0,
        lapsInLevel: 0,
        bestLapMs: null,
        reached: seaLevel(n).name,
      };
      mutate(prev);
      m.set(n, prev);
    },
    [],
  );

  const triggerGameOver = useCallback(
    async (reason: string, victory: boolean) => {
      if (gameOverReasonRef.current) return;
      gameOverReasonRef.current = reason;
      setGameOverReason(reason);
      setWarning(null);
      sounds.silence();
      if (victory) sounds.play("victory");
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
      const rank: SeaLocalRank | null = rankResp
        ? {
            slot: rankResp.slot,
            isNewRecord: rankResp.isNewRecord,
            previousBest: rankResp.previousBest?.score ?? null,
          }
        : null;
      setRecap({
        stats,
        finalScore,
        maxLevel,
        lapsCompleted: lapRef.current,
        totalRaceMs: totalMs,
        bestLapMs: bestLapMsRef.current,
        rank,
      });
    },
    [sounds],
  );

  // ----- Game loop -----
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  useEffect(() => {
    const loop = (t: number) => {
      const last = lastTimeRef.current || t;
      const dtMs = Math.min(64, t - last);
      const dt = dtMs / 1000;
      lastTimeRef.current = t;
      if (!gameOverReasonRef.current && !briefingPendingRef.current) tickGame(dt);
      setTick((n) => (n + 1) % 1_000_000);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tickGame = (dt: number) => {
    const n = levelRef.current;
    const spec = seaLevel(n);
    const s = stateRef.current;
    if (!s) return;

    levelElapsedRef.current += dt;

    // Throttle floor (except L1 which is the idle lap)
    const noFloor = n === 1 && levelElapsedRef.current < 2.5;
    const floor = seaThrottleFloor(n);
    let effThrottle = s.throttle;
    if (!noFloor && effThrottle < floor) {
      effThrottle = floor;
      if (!floorStuckRef.current) {
        floorStuckRef.current = true;
        setFloorStuck(true);
        setWarning("THROTTLE FLOOR · STUCK AT LEVEL MINIMUM");
        sounds.play("buoy");
      }
    } else if (floorStuckRef.current && s.throttle >= floor) {
      floorStuckRef.current = false;
      setFloorStuck(false);
    }

    // Engines-out penalty — speed caps at liveCount/4
    const liveCount = enginesRef.current.filter(Boolean).length;
    const engineCap = Math.max(0.25, liveCount / 4);
    const targetSpeed = Math.min(effThrottle, engineCap);
    speedRef.current += (targetSpeed - speedRef.current) * dt * 1.7;
    rpmRef.current = Math.max(
      0,
      Math.min(1, speedRef.current * 0.9 + Math.abs(s.bank) * 0.1),
    );

    // Audio mix
    sounds.setThrottleMix(speedRef.current);

    // Steering — bank nudges lateral position
    boatXRef.current = Math.max(
      0.08,
      Math.min(0.92, boatXRef.current + s.bank * 0.85 * dt),
    );

    // World scroll
    scrollRef.current = (scrollRef.current + speedRef.current * 360 * dt) % 1000;

    // L2 air-horn one-shot — fire ONCE per run at level start
    if (n === 2 && !hornFiredRef.current) {
      hornFiredRef.current = true;
      sounds.play("horn");
    }

    // Lap counter advances outside idle lap
    const lapProgressPerSec = speedRef.current / BASE_LAP_SEC;
    if (lapRef.current < TOTAL_LAPS) {
      lapAccumRef.current += lapProgressPerSec * dt;
      while (lapAccumRef.current >= 1 && lapRef.current < TOTAL_LAPS) {
        lapAccumRef.current -= 1;
        onLapComplete(n);
      }
    }

    // Per-tick score
    const baseline = levelScoreStartRef.current.get(n) ?? 0;
    scoreRef.current += spec.scoreRate * speedRef.current * dt;
    touchStat(n, (st) => {
      st.score = Math.round(scoreRef.current - baseline);
      st.bestLapMs = bestLapMsRef.current;
    });

    // Level-specific logic
    runLevelLogic(n, spec, s, dt);

    // Step sprites + collisions
    stepBuoys(dt);
    stepRivals(dt);
    stepBoxEvent(s);
    if (ts() > invulnUntilRef.current) {
      checkCollisions();
    }

    if (gameOverReasonRef.current) {
      mgc.setHud({
        score: Math.max(0, Math.round(scoreRef.current)),
        lives: livesRef.current,
      });
      return;
    }

    // Sail unfurl state — count seconds held above threshold.
    if (speedRef.current >= TOP_SPEED_THRESHOLD && Math.abs(s.bank) < 0.25) {
      sailHoldRef.current = Math.min(
        SAIL_UNFURL_SEC,
        sailHoldRef.current + dt,
      );
    } else {
      sailHoldRef.current = Math.max(0, sailHoldRef.current - dt * 0.8);
    }

    // Advance to next level
    const readyToAdvance = lapRef.current >= spec.endLap && n < SEA_LEVELS.length;
    if (readyToAdvance) {
      advanceLevel();
    }

    // Race complete
    if (lapRef.current >= TOTAL_LAPS && !gameOverReasonRef.current) {
      mgc.setHud({
        score: Math.max(0, Math.round(scoreRef.current)),
        lives: livesRef.current,
      });
      void triggerGameOver(
        "Chequered buoy cleared. You finished the race.",
        true,
      );
      return;
    }

    mgc.setHud({
      score: Math.max(0, Math.round(scoreRef.current)),
      lives: livesRef.current,
    });
  };

  const onLapComplete = (n: number) => {
    const nowMs = ts();
    if (lapStartMsRef.current > 0) {
      const lapMs = nowMs - lapStartMsRef.current;
      lapTimesRef.current.push(lapMs);
      if (bestLapMsRef.current === null || lapMs < bestLapMsRef.current) {
        bestLapMsRef.current = lapMs;
      }
    } else {
      // First lap starts now
      if (raceStartMsRef.current === null) {
        raceStartMsRef.current = nowMs;
      }
    }
    lapStartMsRef.current = nowMs;
    lapRef.current += 1;
    touchStat(n, (st) => {
      st.lapsInLevel += 1;
    });
    sounds.play("buoy");
  };

  const runLevelLogic = (
    n: number,
    spec: ReturnType<typeof seaLevel>,
    s: MGCControlState,
    dt: number,
  ) => {
    // Buoy spawning
    const buoyRate = spec.sprites?.buoy ?? 0;
    if (buoyRate > 0) {
      buoyTimerRef.current += dt;
      const interval = 1 / buoyRate;
      while (buoyTimerRef.current >= interval) {
        buoyTimerRef.current -= interval;
        const isFinalFlag =
          n === 9 && lapRef.current >= 20 && Math.random() < 0.15;
        buoysRef.current.push({
          id: nextIdRef.current++,
          x: 0.15 + Math.random() * 0.7,
          y: -0.05,
          vy: 0.1 + Math.random() * 0.1,
          kind: isFinalFlag
            ? "chequered"
            : Math.random() < 0.7
              ? "orange"
              : "yellow",
        });
      }
    }

    // Rival spawning
    const rivalRate = spec.sprites?.rival ?? 0;
    if (rivalRate > 0) {
      rivalTimerRef.current += dt;
      const interval = 1 / rivalRate;
      while (rivalTimerRef.current >= interval) {
        rivalTimerRef.current -= interval;
        const aggressive = n >= 5;
        rivalsRef.current.push({
          id: nextIdRef.current++,
          x: 0.15 + Math.random() * 0.7,
          y: -0.05,
          vy: 0.06 + Math.random() * 0.12,
          color: n >= 7 ? "#7F1D1D" : n >= 5 ? "#B91C1C" : "#475569",
          aggressive,
        });
      }
    }

    // L7 box-in (one scripted attempt)
    if (spec.sprites?.box && !l7BoxFiredRef.current && levelElapsedRef.current > 4) {
      l7BoxFiredRef.current = true;
      setWarning("BOX-IN! Steer OR throttle — don't hold!");
      sounds.play("buoy");
      const leftR: Rival = {
        id: nextIdRef.current++,
        x: Math.max(0.12, boatXRef.current - 0.18),
        y: 0.7,
        vy: 0.08,
        color: "#991B1B",
        aggressive: true,
      };
      const rightR: Rival = {
        id: nextIdRef.current++,
        x: Math.min(0.88, boatXRef.current + 0.18),
        y: 0.7,
        vy: 0.08,
        color: "#991B1B",
        aggressive: true,
      };
      rivalsRef.current.push(leftR, rightR);
      boxEventRef.current = {
        id: nextIdRef.current++,
        expiresAt: ts() + DODGE_SEC * 1000,
        initialBank: s.bank,
        initialThrottle: s.throttle,
        leftId: leftR.id,
        rightId: rightR.id,
      };
    }

    // L8 wave bumps — periodic sideways shove
    if (spec.sprites?.bump) {
      bumpTimerRef.current += dt;
      if (bumpTimerRef.current > 2.4) {
        bumpTimerRef.current = 0;
        const shove = (Math.random() < 0.5 ? -1 : 1) * 0.07;
        boatXRef.current = Math.max(
          0.1,
          Math.min(0.9, boatXRef.current + shove),
        );
        setWarning("WAVE-BUMP!");
        sounds.play("splash");
      }
    }
  };

  const stepBuoys = (dt: number) => {
    const next: Buoy[] = [];
    const playerY = 0.78;
    for (const b of buoysRef.current) {
      const ny = b.y + (b.vy + speedRef.current * 0.3) * dt;
      // Score for buoys that passed the player without hitting
      if (ny > playerY + 0.1 && b.y <= playerY + 0.1) {
        scoreRef.current += 15;
      }
      if (ny < 1.15) next.push({ ...b, y: ny });
    }
    buoysRef.current = next;
  };

  const stepRivals = (dt: number) => {
    const next: Rival[] = [];
    for (const r of rivalsRef.current) {
      const ny = r.y + (r.vy + speedRef.current * 0.25) * dt;
      let nx = r.x;
      if (r.aggressive) {
        const toPlayer = boatXRef.current - r.x;
        nx = r.x + Math.sign(toPlayer) * Math.min(Math.abs(toPlayer), 0.05) * dt;
      }
      if (ny < 1.15) next.push({ ...r, x: nx, y: ny });
    }
    rivalsRef.current = next;
  };

  const stepBoxEvent = (s: MGCControlState) => {
    const d = boxEventRef.current;
    if (!d) return;
    const now = ts();
    const bankDelta = Math.abs(s.bank - d.initialBank);
    const throttleDelta = Math.abs(s.throttle - d.initialThrottle);
    if (bankDelta > 0.3 || throttleDelta > 0.3) {
      // Dodged
      boxEventRef.current = null;
      scoreRef.current += 80;
      setBrief("Slipped the squeeze!");
      setTimeout(() => setBrief(null), 1500);
      const { leftId, rightId } = d;
      rivalsRef.current = rivalsRef.current.filter(
        (r) => r.id !== leftId && r.id !== rightId,
      );
      sounds.play("buoy");
      return;
    }
    if (now > d.expiresAt) {
      boxEventRef.current = null;
      hitPlayer(`L7 — boxed in and rammed.`);
    }
  };

  const checkCollisions = () => {
    const b = boxRef.current;
    const px = boatXRef.current * b.w;
    const py = b.h * 0.78;
    // Buoys
    for (const buoy of buoysRef.current) {
      const bx = buoy.x * b.w;
      const by = buoy.y * b.h;
      if (by < b.h * 0.65 || by > b.h * 0.9) continue;
      if (Math.hypot(bx - px, by - py) < HIT_RADIUS * 1.5) {
        if (buoy.kind === "chequered") {
          // Chequered buoy — bonus, no damage
          scoreRef.current += 75;
          sounds.play("buoy");
          buoysRef.current = buoysRef.current.filter((x) => x.id !== buoy.id);
          continue;
        }
        buoysRef.current = buoysRef.current.filter((x) => x.id !== buoy.id);
        sounds.play("splash");
        hitPlayer(`Clipped a buoy at lap ${Math.max(1, lapRef.current)}.`);
        return;
      }
    }
    // Rivals
    for (const r of rivalsRef.current) {
      const rx = r.x * b.w;
      const ry = r.y * b.h;
      if (ry < b.h * 0.6 || ry > b.h * 0.9) continue;
      if (Math.hypot(rx - px, ry - py) < HIT_RADIUS * 1.6) {
        rivalsRef.current = rivalsRef.current.filter((x) => x.id !== r.id);
        sounds.play("crash");
        hitPlayer(`Rammed a rival at lap ${Math.max(1, lapRef.current)}.`);
        return;
      }
    }
  };

  const hitPlayer = (reason: string) => {
    if (ts() < invulnUntilRef.current) return;
    livesRef.current -= 1;
    invulnUntilRef.current = ts() + INVULN_SEC * 1000;
    // Kill a random live engine on each hit for visual damage
    const liveIdx = enginesRef.current
      .map((e, i) => (e ? i : -1))
      .filter((i) => i >= 0);
    if (liveIdx.length > 1) {
      const k = liveIdx[Math.floor(Math.random() * liveIdx.length)];
      const next = enginesRef.current.slice() as [
        boolean,
        boolean,
        boolean,
        boolean,
      ];
      next[k] = false;
      enginesRef.current = next;
    }
    if (livesRef.current <= 0) {
      void triggerGameOver(`Debrief: ${reason}`, false);
    } else {
      setWarning(`CRASH · ${reason.toUpperCase()}`);
    }
  };

  const advanceLevel = useCallback(() => {
    const prev = levelRef.current;
    const next = Math.min(SEA_LEVELS.length, prev + 1);
    if (next === prev) return;
    levelRef.current = next;
    levelElapsedRef.current = 0;
    invulnUntilRef.current = ts() + INVULN_SEC * 1000;
    // Repair ONE dead engine on level-up so the writer isn't
    // compounding damage across 9 levels.
    const next4 = enginesRef.current.slice() as [
      boolean,
      boolean,
      boolean,
      boolean,
    ];
    const dead = next4.findIndex((e) => !e);
    if (dead >= 0) next4[dead] = true;
    enginesRef.current = next4;
    // Clear buoys + rivals so a stale spawn can't collide on frame 1
    buoysRef.current = [];
    rivalsRef.current = [];
    boxEventRef.current = null;
    l7BoxFiredRef.current = false;
    const spec = seaLevel(next);
    levelScoreStartRef.current.set(next, scoreRef.current);
    mgcRef.current.setLevel(next);
    setBrief(spec.intro);
    setTimeout(() => setBrief(null), 3000);
  }, []);

  // ----- Render -----
  const spec = seaLevel(levelRef.current);
  const horizonY = box.h * 0.32;
  const stripeOffset = scrollRef.current % 40;
  const sailFurl = Math.max(0, Math.min(1, sailHoldRef.current / SAIL_UNFURL_SEC));

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${box.w} ${box.h}`}>
        <Defs>
          <LinearGradient id="hs-sky-bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={spec.skyTop} />
            <Stop offset="1" stopColor={spec.seaTop} />
          </LinearGradient>
          <LinearGradient id="hs-sea-bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={spec.seaTop} />
            <Stop offset="1" stopColor={spec.seaBottom} />
          </LinearGradient>
        </Defs>

        {/* Sky */}
        <Rect x={0} y={0} width={box.w} height={horizonY} fill="url(#hs-sky-bg)" />
        {/* Sea */}
        <Rect
          x={0}
          y={horizonY}
          width={box.w}
          height={box.h - horizonY}
          fill="url(#hs-sea-bg)"
        />

        {/* Horizon line */}
        <Line
          x1={0}
          y1={horizonY}
          x2={box.w}
          y2={horizonY}
          stroke="#0F172A"
          strokeOpacity={0.4}
          strokeWidth={1}
        />

        {/* Distant whitecaps */}
        <G opacity={0.75}>
          <Ellipse cx={box.w * 0.2} cy={horizonY + 10} rx={10} ry={1.5} fill="#F8FAFC" />
          <Ellipse cx={box.w * 0.52} cy={horizonY + 16} rx={14} ry={2} fill="#F8FAFC" />
          <Ellipse cx={box.w * 0.78} cy={horizonY + 12} rx={12} ry={1.8} fill="#F8FAFC" />
        </G>

        {/* Scrolling wave stripes */}
        {Array.from({ length: Math.ceil(box.h / 40) + 2 }).map((_, i) => {
          const y = horizonY + 20 + i * 36 - stripeOffset;
          if (y > box.h) return null;
          const depth = (y - horizonY) / (box.h - horizonY);
          const w = 40 + depth * 200;
          return (
            <Line
              key={`wv-${i}`}
              x1={box.w * 0.5 - w / 2}
              y1={y}
              x2={box.w * 0.5 + w / 2}
              y2={y}
              stroke="#F8FAFC"
              strokeOpacity={0.35}
              strokeWidth={1.2}
            />
          );
        })}

        {/* Buoys */}
        {buoysRef.current.map((b) => {
          const cx = b.x * box.w;
          const cy = b.y * box.h;
          const scale = 0.55 + b.y * 0.9;
          const fill =
            b.kind === "chequered"
              ? "#F8FAFC"
              : b.kind === "yellow"
                ? "#FBBF24"
                : "#F97316";
          return (
            <G key={`bu-${b.id}`} transform={`translate(${cx} ${cy}) scale(${scale})`}>
              {b.kind === "chequered" ? (
                <>
                  <Rect x={-8} y={-10} width={16} height={6} fill="#F8FAFC" />
                  <Rect x={-8} y={-10} width={4} height={6} fill="#0F172A" />
                  <Rect x={0} y={-10} width={4} height={6} fill="#0F172A" />
                  <Rect x={-4} y={-10} width={4} height={3} fill="#0F172A" />
                  <Rect x={4} y={-10} width={4} height={3} fill="#0F172A" />
                </>
              ) : null}
              <Path
                d="M -9 -2 L 9 -2 L 6 10 L -6 10 Z"
                fill={fill}
                stroke="#0F172A"
                strokeWidth={1.2}
              />
              <Line x1={-9} y1={2} x2={9} y2={2} stroke="#0F172A" strokeWidth={1} />
              {/* Water ring */}
              <Ellipse cx={0} cy={11} rx={13} ry={2} fill="#F8FAFC" opacity={0.6} />
            </G>
          );
        })}

        {/* Rivals */}
        {rivalsRef.current.map((r) => {
          const cx = r.x * box.w;
          const cy = r.y * box.h;
          const scale = 0.6 + r.y * 0.8;
          return (
            <G key={`rv-${r.id}`} transform={`translate(${cx} ${cy}) scale(${scale})`}>
              {/* Cigar hull from above */}
              <Path
                d="M -22 6 Q -16 -4 0 -6 Q 16 -4 22 6 L 18 10 L -18 10 Z"
                fill={r.color}
                stroke="#0F172A"
                strokeWidth={1.2}
              />
              {/* Cockpit opening */}
              <Rect x={-6} y={-2} width={12} height={5} fill="#0F172A" />
              {/* Wake */}
              <G opacity={0.6}>
                <Line x1={-10} y1={12} x2={-14} y2={18} stroke="#F8FAFC" strokeWidth={1.4} />
                <Line x1={10} y1={12} x2={14} y2={18} stroke="#F8FAFC" strokeWidth={1.4} />
              </G>
            </G>
          );
        })}

        {/* Player wake (behind the nose silhouette) */}
        <G opacity={0.6} transform={`translate(${boatXRef.current * box.w} ${box.h * 0.84})`}>
          <Path
            d={`M -20 0 Q 0 ${8 + speedRef.current * 10} 20 0`}
            fill="none"
            stroke="#F8FAFC"
            strokeWidth={2}
          />
          <Path
            d={`M -14 4 Q 0 ${12 + speedRef.current * 8} 14 4`}
            fill="none"
            stroke="#F8FAFC"
            strokeOpacity={0.7}
            strokeWidth={1.4}
          />
        </G>

        {/* Nose silhouette of the player's boat (cockpit view's floor) */}
        <G transform={`translate(${boatXRef.current * box.w} ${box.h * 0.78})`}>
          <Path
            d="M -16 0 Q -12 -8 0 -10 Q 12 -8 16 0 L 14 4 L -14 4 Z"
            fill="#0F766E"
            stroke="#0F172A"
            strokeWidth={1.5}
            opacity={ts() < invulnUntilRef.current ? 0.55 : 1}
          />
        </G>
      </Svg>

      {/* Cockpit chrome overlay (always on) */}
      <CockpitView
        width={box.w}
        height={box.h}
        state={state}
        speed={speedRef.current}
        rpm={rpmRef.current}
        lap={Math.max(1, lapRef.current)}
        totalLaps={TOTAL_LAPS}
        bestLapText={fmtLap(bestLapMsRef.current)}
        warning={null /* hoisted below so it's not clipped by SVG */}
        engines={enginesRef.current}
        lives={livesRef.current}
        maxLives={maxLivesRef.current}
        sailFurl={sailFurl}
      />

      {/* Brief banner */}
      {brief ? (
        <View style={styles.briefBanner} pointerEvents="none" testID="hs-brief">
          <Text style={styles.briefBannerText}>{brief}</Text>
        </View>
      ) : null}

      {/* Warning banner */}
      {warning ? (
        <View style={styles.warnBanner} pointerEvents="none" testID="hs-warn">
          <Text style={styles.warnBannerText}>{warning}</Text>
        </View>
      ) : null}

      {/* Box-in dodge pill */}
      {boxEventRef.current ? (
        <View style={styles.dodgePill} pointerEvents="none">
          <Text style={styles.dodgePillText}>BOX-IN — DODGE NOW!</Text>
          <View style={styles.dodgeBarTrack}>
            <View
              style={[
                styles.dodgeBarFill,
                {
                  width: `${Math.round(
                    Math.max(
                      0,
                      ((boxEventRef.current.expiresAt - ts()) /
                        (DODGE_SEC * 1000)) *
                        100,
                    ),
                  )}%`,
                },
              ]}
            />
          </View>
        </View>
      ) : null}

      <SeaGameOverCard
        reason={gameOverReason}
        recap={recap}
        fallbackLevel={levelRef.current}
        fallbackLevelName={spec.name}
        fallbackScore={Math.round(scoreRef.current)}
        viewportH={box.h}
        onReplay={resetRun}
        onExit={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/salihub/high-seas" as any);
          }
        }}
      />

      {briefingPending ? (
        <ThrottleFloorBrief
          slug="high-seas"
          accent="#0F766E"
          vehicle="boat"
          cta="CAST OFF"
          onReady={() => {
            briefingPendingRef.current = false;
            setBriefingPending(false);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: "hidden", position: "relative" },
  briefBanner: {
    position: "absolute",
    top: 22,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: "rgba(15,23,42,0.78)",
    borderRadius: 8,
    maxWidth: "80%",
    zIndex: 18,
  },
  briefBannerText: {
    color: "#CCFBF1",
    fontWeight: "900",
    letterSpacing: 0.4,
    fontSize: 12,
    textAlign: "center",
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
    zIndex: 25,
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
});
