// Space — the SALIHUB cockpit game.
// -----------------------------------------------------------------
// First-person SVG surface:
//   • A parallax starfield / earth / asteroids / debris / etc.
//     scrolls BEHIND the cockpit.
//   • A reticle sits in the centre of the window to show pitch/
//     bank/throttle intent (there's no visible exterior ship while
//     the player is "sitting inside" — the cockpit frame IS the
//     ship).
//   • The cockpit frame + dashboard renders on top (pointerEvents
//     none so MGC controls still catch gestures).
//
// Round-1 goals:
//   • Nine level specs drive what streams past.
//   • Each level starts with the level's `startThrottle`, which is
//     ALSO the floor for every later level — tries below floor
//     stick the throttle and fire an audible alert.
//   • Level 1 plays a 5-second countdown + launch sequence.
//   • Hidden debug jump: long-press the HUD letter chip to step
//     between levels while iterating on art / spawn balance.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Platform,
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
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";
import Cockpit from "./cockpit";
import { LEVELS, level as levelSpec, throttleFloor } from "./levels";
import { useBeeps } from "./beeps";

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

const STAR_LAYERS = [
  { count: 30, speed: 0.08, size: 0.8 },
  { count: 22, speed: 0.18, size: 1.3 },
  { count: 12, speed: 0.32, size: 2.0 },
] as const;

// Per-level score = scoreRate * throttle * dt. We also award LEVEL
// completion bonuses every ~22s of in-level time.
const LEVEL_DURATION = 22; // seconds per level to auto-advance

const SHIP_RADIUS = 14; // central reticle (collision origin)
const INVULN_SECONDS = 1.2;

type Sprite = {
  id: number;
  wx: number;    // world-x (in "widths", same axis as scroll)
  y: number;     // normalized 0..1
  born: number;
  kind: "ink" | "rock-l" | "rock-s" | "sat" | "debris";
  size: number;  // base radius
  // Per-kind extras captured at spawn to keep render cheap.
  rot: number;
  satVy: number; // satellite vertical drift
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
  const [gameOver, setGameOver] = useState(false);
  const [levelN, setLevelN] = useState(1);
  const [phase, setPhase] = useState<"launch" | "play">("launch");
  const [countdown, setCountdown] = useState(5);
  const [, setFrame] = useState(0);

  // --- Latest control snapshot --------------------------------------
  const ctrlRef = useRef<MGCControlState | null>(state);
  ctrlRef.current = state;

  // --- World state refs ---------------------------------------------
  const shipYRef = useRef(0.5);
  const shipRotRef = useRef(0);
  const shipXRef = useRef(0.5);
  const scrollRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const invulnRef = useRef(0);
  const spritesRef = useRef<Sprite[]>([]);
  const nextSpriteIdRef = useRef(1);
  const spawnTimersRef = useRef<Record<string, number>>({});
  const elapsedRef = useRef(0);
  const levelTimerRef = useRef(0);
  const gameOverRef = useRef(false);
  const launchProgressRef = useRef(0); // 0..1 across 5 seconds
  // Throttle-floor feedback — we flash the cockpit + beep once per
  // "down-attempt" so repeated moves don't spam.
  const stuckRef = useRef({ last: 0, count: 0 });
  const [stuckFlash, setStuckFlash] = useState(0);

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

  // --- Lifecycle: launch sequence ------------------------------------
  useEffect(() => {
    // Push current level to MGC HUD so the top strip matches the
    // game's own progression story.
    mgc.setLevel(levelN);
  }, [levelN, mgc]);

  useEffect(() => {
    if (phase !== "launch") return;
    let raf: number | null = null;
    let t0: number | null = null;
    // Beep every integer countdown step, long beep at 0.
    let lastCount = 6;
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

  // --- Reset + level step -------------------------------------------
  const reset = useCallback(() => {
    shipXRef.current = 0.5;
    shipYRef.current = 0.5;
    shipRotRef.current = 0;
    scrollRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    invulnRef.current = 0;
    spritesRef.current = [];
    nextSpriteIdRef.current = 1;
    spawnTimersRef.current = {};
    elapsedRef.current = 0;
    levelTimerRef.current = 0;
    gameOverRef.current = false;
    launchProgressRef.current = 0;
    setGameOver(false);
    setLevelN(1);
    setPhase("launch");
    setCountdown(5);
    mgc.setHud({ score: 0, lives: 3 });
  }, [mgc]);

  const jumpToLevel = useCallback(
    (n: number) => {
      const next = Math.max(1, Math.min(LEVELS.length, n));
      spritesRef.current = [];
      spawnTimersRef.current = {};
      levelTimerRef.current = 0;
      invulnRef.current = 0;
      setLevelN(next);
      setPhase("play");
      beeps.play("chime");
    },
    [beeps],
  );

  // --- Game loop -----------------------------------------------------
  useEffect(() => {
    let raf: number | null = null;
    let last = nowSeconds();
    const tick = () => {
      const t = nowSeconds();
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      if (!gameOverRef.current && phase === "play") step(dt);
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
    elapsedRef.current += dt;
    levelTimerRef.current += dt;
    const spec = levelSpec(levelN);

    // --- Throttle floor enforcement -------------------------------
    // The MGC doesn't know about the floor; it just publishes raw
    // throttle values. We *read* the raw value, clamp it for scoring
    // + world speed, and flash a visible/audible alert when the
    // player tries to go lower than the floor.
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

    // Resolve the effective speed from throttle + direction.
    let worldDir = 1;
    if (c.direction === "neutral") worldDir = 0.3;
    if (c.direction === "reverse") worldDir = -1;
    const worldSpeed = effectiveThrottle * 0.65 * worldDir;
    scrollRef.current += worldSpeed * dt;

    // Pitch drives Y (climb/dive).
    const targetY = 0.5 - c.pitch * 0.38;
    shipYRef.current += (targetY - shipYRef.current) * clamp01(dt * 4);

    // Bank drifts X and rotates reticle.
    const bankDrift = c.bank * 0.45;
    shipXRef.current = clamp(0.1, shipXRef.current + bankDrift * dt, 0.9);
    const targetRot = c.bank * 28;
    shipRotRef.current += (targetRot - shipRotRef.current) * clamp01(dt * 8);

    // Invuln cooldown.
    if (invulnRef.current > 0) {
      invulnRef.current = Math.max(0, invulnRef.current - dt);
    }

    // Score accrual per level.
    scoreRef.current += spec.scoreRate * effectiveThrottle * dt;
    // Only publish rounded scores to avoid HUD jitter.
    mgc.setHud({ score: Math.floor(scoreRef.current) });

    // --- Spawn new sprites ----------------------------------------
    if (worldDir > 0 && effectiveThrottle > 0.05 && spec.sprites) {
      maybeSpawn("inkwell", spec.sprites.inkwell, 4, "ink", 7);
      maybeSpawn("asteroidLarge", spec.sprites.asteroidLarge, 16, "rock-l", 22);
      maybeSpawn("asteroidSmall", spec.sprites.asteroidSmall, 8, "rock-s", 11);
      maybeSpawn("satellite", spec.sprites.satellite, 10, "sat", 14);
      maybeSpawn("debris", spec.sprites.debris, 6, "debris", 9);
    }

    // --- Update + cull + collide -----------------------------------
    const safe = size ?? { w: 1, h: 1 };
    const shipPxX = shipXRef.current * safe.w;
    const shipPxY = shipYRef.current * safe.h;
    const nextSprites: Sprite[] = [];
    let hudScoreDelta = 0;
    let hudLivesDelta = 0;

    for (const sp of spritesRef.current) {
      // Satellites drift vertically; others hold their y.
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
      mgc.setHud({ score: Math.floor(scoreRef.current), lives: livesRef.current });
      if (livesRef.current <= 0) {
        gameOverRef.current = true;
        setGameOver(true);
      }
    }

    // Auto-advance to the next level after LEVEL_DURATION.
    if (levelTimerRef.current >= LEVEL_DURATION && levelN < LEVELS.length) {
      levelTimerRef.current = 0;
      spritesRef.current = [];
      spawnTimersRef.current = {};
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

  // --- Render --------------------------------------------------------
  if (!size) {
    return <View style={styles.root} onLayout={onLayout} testID="space-game-surface" />;
  }

  const W = size.w;
  const H = size.h;
  const spec = levelSpec(levelN);
  const ctrl = ctrlRef.current;
  const effectiveThrottle = ctrl ? Math.max(throttleFloor(levelN), ctrl.throttle) : 0;
  const shipX = shipXRef.current * W;
  const shipY = shipYRef.current * H;
  const scrollX = scrollRef.current;
  const invuln = invulnRef.current > 0;
  const launchZoom = phase === "launch" ? 1 + launchProgressRef.current * 1.1 : 1;
  const launchShake =
    phase === "launch"
      ? Math.sin(elapsedRef.current * 60) * (1 - launchProgressRef.current) * 3
      : 0;
  const shipOpacity = invuln ? (Math.floor(elapsedRef.current * 10) % 2 === 0 ? 0.4 : 1) : 1;

  return (
    <View style={styles.root} onLayout={onLayout} testID="space-game-surface">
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
        </Defs>

        <G transform={`translate(${launchShake}, 0) scale(${launchZoom})`}>
          <Rect x={0} y={0} width={W} height={H} fill="url(#sky)" />

          {/* L1: ascending flame plumes streaking downward */}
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

          {/* Earth crescent — visible on L1 (climbing), L2 (orbit) */}
          {spec.theme === "launch" || spec.theme === "earth-orbit" ? (
            <G>
              <Rect
                x={0}
                y={H * 0.55}
                width={W}
                height={H * 0.6}
                fill="url(#earth)"
              />
              <Circle cx={W * 0.3} cy={H * 0.9} r={14} fill="#15803D" opacity={0.6} />
              <Circle cx={W * 0.7} cy={H * 0.95} r={22} fill="#15803D" opacity={0.55} />
            </G>
          ) : null}

          {/* Quasar burst for L7 */}
          {spec.theme === "quasar" ? <Rect x={0} y={0} width={W} height={H} fill="url(#quasar)" /> : null}

          {/* Black hole for L9 */}
          {spec.theme === "black-hole" ? (
            <G>
              <Rect x={0} y={0} width={W} height={H} fill="url(#bh)" />
              <Circle cx={W * 0.7} cy={H * 0.5} r={Math.min(W, H) * 0.14} fill="#000" />
              <Circle
                cx={W * 0.7}
                cy={H * 0.5}
                r={Math.min(W, H) * 0.14}
                fill="none"
                stroke="#F97316"
                strokeWidth={2}
                opacity={0.6}
              />
            </G>
          ) : null}

          {/* Parallax starfield (no stars during launch tail) */}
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

          {/* Sprites */}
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
            // debris — a shard polygon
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

          {/* Centre reticle — soft HUD cross showing where the ship is */}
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

      {/* Cockpit frame + dashboard overlay */}
      <Cockpit
        width={W}
        height={H}
        throttle={effectiveThrottle}
        oxygenAlarm={spec.theme === "creature-1" || spec.theme === "creature-2" ? 0.7 : 0}
        throttleStuck={stuckFlash > 0}
      />

      {/* Level banner */}
      <View style={styles.levelBanner} pointerEvents="none">
        <Text style={styles.levelBannerTitle}>
          LVL {levelN} · {spec.name.toUpperCase()}
        </Text>
        <Text style={styles.levelBannerBody}>{spec.intro}</Text>
      </View>

      {/* Launch countdown overlay */}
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

      {/* Debug — long-press to step levels */}
      <View style={styles.debug} pointerEvents="box-none">
        <Pressable
          onLongPress={() => jumpToLevel(levelN + 1)}
          delayLongPress={500}
          style={styles.debugBtn}
          testID="space-debug-next"
        >
          <Text style={styles.debugText}>DBG ▸ L{Math.min(LEVELS.length, levelN + 1)}</Text>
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
          <View style={styles.gameOverCard}>
            <Text style={styles.gameOverTitle}>Mission End</Text>
            <Text style={styles.gameOverSub}>
              Level {levelN} · {spec.name}
            </Text>
            <Text style={styles.gameOverScore}>SCORE {Math.floor(scoreRef.current)}</Text>
            <TouchableOpacity
              onPress={reset}
              style={styles.replayBtn}
              testID="space-replay"
            >
              <Text style={styles.replayText}>REPLAY</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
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
    backgroundColor: "rgba(5,0,23,0.55)",
  },
  gameOverCard: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    backgroundColor: "#1A0944",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#7C3AED",
    alignItems: "center",
    gap: 6,
    minWidth: 220,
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
  gameOverScore: {
    color: "#FDE68A",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.4,
    marginVertical: 8,
  },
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
// Keep Platform import side-effect free for RN tree-shaking; not
// used directly here now that the help banner moved into the level
// banner, but we may still need it for future platform forks.
void Platform;
