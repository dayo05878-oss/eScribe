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
import ThrottleFloorBrief from "@/src/games/common/throttle-floor-brief";
import { BBG_LEVELS, bbgLevel, bbgThrottleFloor } from "./levels";
import { recordRun } from "./highscores";
import BBGGameOverCard, {
  type BBGLevelStat,
  type BBGLocalRank,
  type BBGRecap,
} from "./game-over-card";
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

// Germ walking speed on L1 (x/sec, normalised 0..1 lateral).
const DUST_MITE_SPEED = 0.11;
const DROOL_BLOB_SPEED = 0.16;

// Minimum germ spawn interval scales down with level.
function germSpawnInterval(level: number): number {
  return Math.max(0.5, 1.9 - (level - 1) * 0.15);
}

type Germ = {
  id: number;
  // Position in screen coords (so the hit test matches crosshair px).
  x: number;
  y: number;
  // Lateral speed (px/sec).
  vx: number;
  // Which crib tier (0..CRIB_TIERS-1); L1 germs live on tier 0.
  tier: number;
  kind: "dust-mite" | "drool-blob" | "lint-minion";
  // 1-click germs die at hp 0; boss minions / armoured mold take
  // more taps.
  hp: number;
  maxHp: number;
};

type BossState = {
  hp: number;
  // Elapsed in current phase (sec).
  phase: "roaming" | "inhaling";
  phaseElapsed: number;
  // Boss position (screen px) — bounces across the top of the room.
  x: number;
  vx: number;
};

type Props = { state: MGCControlState | null };

export default function BBGCanvas({ state }: Props) {
  const mgc = useMGC();
  const mgcRef = useRef(mgc);
  mgcRef.current = mgc;
  const beeps = useBeeps();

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
        });
      }
    },
    [beeps],
  );

  // --- Advance level --------------------------------------------- //
  const advanceLevel = useCallback(() => {
    const prev = levelRef.current;
    if (prev >= BBG_LEVELS.length) {
      void endRun("You cleaned the whole house. Rattle on.");
      return;
    }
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
  }, [endRun]);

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
  }, [box.w, box.h]);

  const runTick = (dt: number) => {
    const s = stateRef.current;
    if (!s) return;
    const n = levelRef.current;
    const spec = bbgLevel(n);
    levelElapsedRef.current += dt;
    comboTimerRef.current += dt;
    if (comboTimerRef.current > COMBO_DECAY_SEC && comboRef.current > 1) {
      comboRef.current = 1;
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
        g.x += g.vx * dt;
        if (g.x < -30) g.x = box.w + 20;
        if (g.x > box.w + 30) g.x = -20;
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
    const kind =
      spec.zone === "nursery"
        ? (level === 2 ? "drool-blob" : "dust-mite")
        : "dust-mite"; // zone-specific germs fold in later passes
    const speed =
      kind === "drool-blob" ? DROOL_BLOB_SPEED : DUST_MITE_SPEED;
    const vx = speed * w * (fromLeft ? 1 : -1);
    germsRef.current.push({
      id: nextGermIdRef.current++,
      x: fromLeft ? -20 : w + 20,
      y,
      vx,
      tier,
      kind,
      hp: 1,
      maxHp: 1,
    });
  };

  const doBash = (s: MGCControlState, spec: ReturnType<typeof bbgLevel>) => {
    // Crosshair is driven by BANK: -1 left, +1 right, mapped to screen.
    const cx = box.w * ((s.bank + 1) / 2);
    const cy = box.h * 0.82; // bash hits at floor height
    beeps.play("blip");

    if (spec.boss && bossRef.current) {
      // Boss hit logic
      const boss = bossRef.current;
      // Try minions first (visually they orbit near boss height).
      let hitSomething = false;
      for (const g of germsRef.current) {
        const dx = g.x - cx;
        const dy = g.y - cy;
        if (dx * dx + dy * dy < BASH_RADIUS * BASH_RADIUS) {
          g.hp -= 1;
          if (g.hp <= 0) {
            germsBashedRef.current += 1;
            germsThisLevelRef.current += 1;
            awardGerm(spec.n, 1);
            hitSomething = true;
          }
        }
      }
      // Clean up dead minions.
      germsRef.current = germsRef.current.filter((g) => g.hp > 0);
      // Then — if boss is inhaling and crosshair is near its nose, hit.
      if (boss.phase === "inhaling") {
        const dx = boss.x - cx;
        const bossY = box.h * 0.32;
        const dy = bossY - cy;
        if (dx * dx + dy * dy < (BASH_RADIUS + 20) * (BASH_RADIUS + 20)) {
          boss.hp -= 1;
          scoreRef.current += 120 * comboRef.current;
          touchStat(spec.n, (st) => (st.score += 120 * comboRef.current));
          beeps.play("chime");
          if (boss.hp <= 0) {
            scoreRef.current += spec.clearBonus;
            touchStat(spec.n, (st) => (st.score += spec.clearBonus));
            setBrief(`BOSS DOWN · +${spec.clearBonus}`);
            setTimeout(() => setBrief(null), 2000);
            advanceLevel();
          }
          hitSomething = true;
        }
      }
      if (hitSomething) {
        comboRef.current = Math.min(10, comboRef.current + 1);
        maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
        comboTimerRef.current = 0;
      } else {
        // whiff: combo drops a notch after a clear miss
        comboRef.current = 1;
      }
      return;
    }

    // Standard level — look for a germ under the crosshair.
    let hit: Germ | null = null;
    let bestDist = BASH_RADIUS * BASH_RADIUS;
    for (const g of germsRef.current) {
      const dx = g.x - cx;
      const dy = g.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist) {
        bestDist = d2;
        hit = g;
      }
    }
    if (hit) {
      hit.hp -= 1;
      if (hit.hp <= 0) {
        germsRef.current = germsRef.current.filter((g) => g !== hit);
        germsBashedRef.current += 1;
        germsThisLevelRef.current += 1;
        awardGerm(spec.n, 1);
      }
      comboRef.current = Math.min(10, comboRef.current + 1);
      maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
      comboTimerRef.current = 0;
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

  const runBossTick = (dt: number, kind: NonNullable<ReturnType<typeof bbgLevel>["boss"]>) => {
    if (!bossRef.current) {
      bossRef.current = {
        hp: kind === "dust-bunny-king" ? BOSS_HP_L3 : 10,
        phase: "roaming",
        phaseElapsed: 0,
        x: box.w * 0.5,
        vx: box.w * 0.18,
      };
    }
    const boss = bossRef.current;
    boss.phaseElapsed += dt;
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
      // Spawn minions
      germSpawnTimerRef.current -= dt;
      if (germSpawnTimerRef.current <= 0) {
        germSpawnTimerRef.current = BOSS_MINION_EVERY;
        // Lint minions orbit near floor
        germsRef.current.push({
          id: nextGermIdRef.current++,
          x: boss.x,
          y: box.h * 0.6,
          vx: (Math.random() < 0.5 ? -1 : 1) * box.w * 0.22,
          tier: 0,
          kind: "lint-minion",
          hp: 1,
          maxHp: 1,
        });
      }
      // Advance minions
      for (const g of germsRef.current) {
        g.x += g.vx * dt;
      }
      germsRef.current = germsRef.current.filter(
        (g) => g.x > -30 && g.x < box.w + 30,
      );
      // After ~3.5s roaming, boss pauses to inhale (nose vulnerable).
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

          {/* Germs */}
          {germsRef.current.map((g) => (
            <GermGlyph key={`g-${g.id}`} g={g} />
          ))}

          {/* Boss (L3+) */}
          {spec.boss && bossSpec ? (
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
          <Text style={styles.hudLabel}>L{level}/9</Text>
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
});
