// Space — SALIHUB's first doodle (SVG tech-demo surface).
// -----------------------------------------------------------------
// Pure react-native-svg + JS RAF loop. Keeps the surface identical
// on web and native (no WASM, no CanvasKit) which was the point of
// replacing the Skia implementation.
//
// What's playable here (tech-demo scope):
//   • The MGC console feeds pitch / bank / throttle / direction.
//     - PITCH   → vertical position of the ship (climb / dive)
//     - BANK    → horizontal drift of the ship + a visual rotation
//     - THROTTLE→ world scroll speed (how fast stars + sprites fly)
//     - DIR     → forward (default), neutral (crawl), reverse (flip)
//   • Inkwell stars (cyan dots) scroll past from the right and
//     count toward SCORE when the ship intersects them.
//   • Rocky asteroids (dusty circles) scroll the same way and cost
//     one LIFE on contact. Short post-hit invulnerability so a
//     single asteroid doesn't drain multiple lives.
//   • On 0 lives → a soft "Game Over" card with a Replay button.
//     The MGC's own Pause button freezes the loop automatically.
//   • SCORE + LIVES publish to the MGC top strip via `useMGC()`.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Polygon, Rect, Stop } from "react-native-svg";

import { useMGC, type MGCControlState } from "@/src/games/mgc/console";

// ----------------------------------------------------------------- //
// Tunables                                                          //
// ----------------------------------------------------------------- //

const STAR_LAYERS = [
  { count: 28, speed: 0.08, size: 0.8, color: "#9D86E8" },
  { count: 20, speed: 0.18, size: 1.3, color: "#E7D9FF" },
  { count: 12, speed: 0.32, size: 2.0, color: "#FFFFFF" },
] as const;

// How often to spawn an inkwell star / asteroid (seconds).
// Asteroids are rarer than stars so the first minute stays
// forgiving while the writer learns the controls.
const COLLECTIBLE_SPAWN = 0.85;
const ASTEROID_SPAWN = 2.2;

// Lifetimes in seconds — if a sprite isn't caught it just drifts
// off screen and we clean it up.
const MAX_SPRITE_LIFE = 8;

// Short grace period after a hit so one asteroid can't eat the
// whole life bar.
const INVULN_SECONDS = 1.1;

// Base world scroll speed (world-widths per second at full throttle).
const WORLD_SPEED = 0.6;

const SHIP_RADIUS = 16; // visual + collision radius in px
const COLLECT_RADIUS = 14;
const ASTEROID_RADIUS = 16;

// ----------------------------------------------------------------- //
// Entities                                                          //
// ----------------------------------------------------------------- //

type Star = { x: number; y: number; layer: number };
type Sprite = {
  id: number;
  // World-x is in "world widths" so ships scroll a continuous axis
  // regardless of viewport resizes.
  wx: number;
  y: number; // 0..1 normalized within play area
  born: number; // seconds since game start
  kind: "ink" | "rock";
};

// ----------------------------------------------------------------- //
// Component                                                         //
// ----------------------------------------------------------------- //

export type SpaceCanvasProps = {
  state: MGCControlState | null;
};

export default function SpaceCanvas({ state }: SpaceCanvasProps) {
  const mgc = useMGC();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [gameOver, setGameOver] = useState(false);
  // Monotonically-increasing tick purely to force re-renders from
  // the ref-driven game loop.
  const [, setFrame] = useState(0);

  // --- Latest control snapshot -------------------------------------
  // The MGC publishes a fresh snapshot on every move; we keep it in a
  // ref so the RAF loop reads the latest value without re-mounting.
  const ctrlRef = useRef<MGCControlState | null>(state);
  ctrlRef.current = state;

  // --- World state (lives in refs so the loop doesn't thrash state) -
  const shipXRef = useRef(0.25); // normalized 0..1
  const shipYRef = useRef(0.5);
  const shipRotRef = useRef(0); // degrees
  const scrollRef = useRef(0); // world-x offset
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const invulnRef = useRef(0); // seconds remaining
  const spritesRef = useRef<Sprite[]>([]);
  const nextSpriteIdRef = useRef(1);
  const lastInkRef = useRef(0);
  const lastRockRef = useRef(0);
  const elapsedRef = useRef(0);
  const gameOverRef = useRef(false);

  // --- Starfield (one-time) ----------------------------------------
  const stars = useMemo<Star[]>(() => {
    const out: Star[] = [];
    STAR_LAYERS.forEach((layer, li) => {
      for (let i = 0; i < layer.count; i++) {
        const r1 = pseudo(li * 1000 + i * 2);
        const r2 = pseudo(li * 1000 + i * 2 + 1);
        out.push({ x: r1, y: r2, layer: li });
      }
    });
    return out;
  }, []);

  // --- Layout ------------------------------------------------------
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: Math.max(1, width), h: Math.max(1, height) });
  };

  // --- Reset (replay) ---------------------------------------------
  const reset = () => {
    shipXRef.current = 0.25;
    shipYRef.current = 0.5;
    shipRotRef.current = 0;
    scrollRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    invulnRef.current = 0;
    spritesRef.current = [];
    nextSpriteIdRef.current = 1;
    lastInkRef.current = 0;
    lastRockRef.current = 0;
    elapsedRef.current = 0;
    gameOverRef.current = false;
    setGameOver(false);
    mgc.setHud({ score: 0, lives: 3 });
  };

  // --- Game loop ---------------------------------------------------
  useEffect(() => {
    let raf: number | null = null;
    let last = nowSeconds();
    const tick = () => {
      const t = nowSeconds();
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      if (!gameOverRef.current) step(dt);
      setFrame((f) => (f + 1) & 0xffff);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      if (raf != null) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function step(dt: number) {
    const c = ctrlRef.current;
    if (!c) return;
    elapsedRef.current += dt;

    // Resolve the effective speed from throttle + direction.
    let worldDir = 1;
    if (c.direction === "neutral") worldDir = 0.2;
    if (c.direction === "reverse") worldDir = -1;
    const worldSpeed = c.throttle * WORLD_SPEED * worldDir;
    scrollRef.current += worldSpeed * dt;

    // Pitch drives Y (climb/dive). Smooth-follow for feel.
    const targetY = 0.5 - c.pitch * 0.38;
    shipYRef.current += (targetY - shipYRef.current) * clamp01(dt * 4);

    // Bank drifts X and visually rotates.
    const bankDrift = c.bank * 0.45;
    shipXRef.current = clamp(
      0.1,
      shipXRef.current + bankDrift * dt,
      0.9,
    );
    const targetRot = c.bank * 28;
    shipRotRef.current += (targetRot - shipRotRef.current) * clamp01(dt * 8);

    // Invulnerability timer winds down regardless of direction.
    if (invulnRef.current > 0) {
      invulnRef.current = Math.max(0, invulnRef.current - dt);
    }

    // --- Spawn new sprites ----------------------------------------
    // Only spawn when going forward — reverse / neutral shouldn't
    // flood the field.
    if (worldDir > 0 && c.throttle > 0.05) {
      if (elapsedRef.current - lastInkRef.current > COLLECTIBLE_SPAWN) {
        lastInkRef.current = elapsedRef.current;
        spritesRef.current.push({
          id: nextSpriteIdRef.current++,
          wx: scrollRef.current + 1.1, // appear just off the right edge
          y: 0.15 + pseudo(nextSpriteIdRef.current * 31) * 0.7,
          born: elapsedRef.current,
          kind: "ink",
        });
      }
      if (elapsedRef.current - lastRockRef.current > ASTEROID_SPAWN) {
        lastRockRef.current = elapsedRef.current;
        spritesRef.current.push({
          id: nextSpriteIdRef.current++,
          wx: scrollRef.current + 1.1,
          y: 0.15 + pseudo(nextSpriteIdRef.current * 53 + 7) * 0.7,
          born: elapsedRef.current,
          kind: "rock",
        });
      }
    }

    // --- Collide + cull -------------------------------------------
    const nextSprites: Sprite[] = [];
    const safe = size ?? { w: 1, h: 1 };
    const shipPxX = shipXRef.current * safe.w;
    const shipPxY = shipYRef.current * safe.h;
    let hudScoreDelta = 0;
    let hudLivesDelta = 0;

    for (const sp of spritesRef.current) {
      // Screen-x in px: relative to current scroll, using viewport
      // width as the "one world width".
      const screenNx = sp.wx - scrollRef.current;
      const sx = screenNx * safe.w;
      const sy = sp.y * safe.h;

      // Cull if off-screen or too old.
      if (sx < -40 || sx > safe.w + 40 || elapsedRef.current - sp.born > MAX_SPRITE_LIFE) {
        continue;
      }

      const dx = sx - shipPxX;
      const dy = sy - shipPxY;
      const d2 = dx * dx + dy * dy;
      const hitR =
        sp.kind === "ink"
          ? SHIP_RADIUS + COLLECT_RADIUS - 6
          : SHIP_RADIUS + ASTEROID_RADIUS - 8;

      if (d2 < hitR * hitR) {
        if (sp.kind === "ink") {
          hudScoreDelta += 1;
          continue; // consumed
        }
        if (sp.kind === "rock" && invulnRef.current <= 0) {
          hudLivesDelta -= 1;
          invulnRef.current = INVULN_SECONDS;
          continue; // asteroid is destroyed on impact
        }
      }
      nextSprites.push(sp);
    }
    spritesRef.current = nextSprites;

    if (hudScoreDelta !== 0 || hudLivesDelta !== 0) {
      scoreRef.current += hudScoreDelta;
      livesRef.current = Math.max(0, livesRef.current + hudLivesDelta);
      mgc.setHud({ score: scoreRef.current, lives: livesRef.current });
      if (livesRef.current <= 0) {
        gameOverRef.current = true;
        setGameOver(true);
      }
    }
  }

  // --- Render ------------------------------------------------------
  if (!size) {
    return <View style={styles.root} onLayout={onLayout} testID="space-game-surface" />;
  }

  const W = size.w;
  const H = size.h;
  const shipX = shipXRef.current * W;
  const shipY = shipYRef.current * H;
  const shipRot = shipRotRef.current;
  const scrollX = scrollRef.current;
  const invuln = invulnRef.current > 0;

  // Blinking during invulnerability — a cheap alpha pulse.
  const shipOpacity = invuln ? (Math.floor(elapsedRef.current * 10) % 2 === 0 ? 0.4 : 1) : 1;

  return (
    <View style={styles.root} onLayout={onLayout} testID="space-game-surface">
      <Svg width={W} height={H}>
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#050017" />
            <Stop offset="0.5" stopColor="#0B0236" />
            <Stop offset="1" stopColor="#1A0944" />
          </LinearGradient>
          <LinearGradient id="trail" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#F97316" stopOpacity="0" />
            <Stop offset="1" stopColor="#F97316" stopOpacity="0.6" />
          </LinearGradient>
        </Defs>

        <Rect x={0} y={0} width={W} height={H} fill="url(#sky)" />

        {/* Parallax starfield */}
        {stars.map((st, i) => {
          const layer = STAR_LAYERS[st.layer];
          const shift = scrollX * layer.speed;
          let fx = st.x - shift;
          fx = fx - Math.floor(fx);
          const cx = fx * W;
          const cy = st.y * H;
          return (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={layer.size}
              fill={layer.color}
              opacity={0.3 + st.layer * 0.25}
            />
          );
        })}

        {/* Sprites — inkwell stars + asteroids */}
        {spritesRef.current.map((sp) => {
          const sx = (sp.wx - scrollX) * W;
          const sy = sp.y * H;
          if (sx < -30 || sx > W + 30) return null;
          if (sp.kind === "ink") {
            return (
              <G key={sp.id}>
                <Circle cx={sx} cy={sy} r={COLLECT_RADIUS} fill="#22D3EE" opacity={0.15} />
                <Circle cx={sx} cy={sy} r={5} fill="#67E8F9" />
                <Circle cx={sx - 1.5} cy={sy - 1.5} r={1.5} fill="#F0F9FF" />
              </G>
            );
          }
          return (
            <G key={sp.id}>
              <Circle cx={sx} cy={sy} r={ASTEROID_RADIUS} fill="#78716C" />
              <Circle cx={sx - 4} cy={sy - 3} r={3} fill="#A8A29E" />
              <Circle cx={sx + 5} cy={sy + 2} r={2} fill="#57534E" />
            </G>
          );
        })}

        {/* Ship — triangle with a soft engine glow + cockpit dot.
            Base rotation of +90° points the nose toward incoming
            sprites (world scrolls right-to-left). */}
        <G
          transform={`translate(${shipX}, ${shipY}) rotate(${90 + shipRot})`}
          opacity={shipOpacity}
        >
          <Circle cx={0} cy={18} r={10} fill="#F97316" opacity={0.55} />
          <Polygon
            points="0,-16 14,14 0,8 -14,14"
            fill="#FDE68A"
            stroke="#F59E0B"
            strokeWidth={1.5}
          />
          <Circle cx={0} cy={-3} r={3} fill="#1E3A8A" />
        </G>

        {/* Thin crosshair for orientation */}
        <Rect x={W / 2 - 0.5} y={0} width={1} height={H} fill="#FFFFFF" opacity={0.08} />
        <Rect x={0} y={H / 2 - 0.5} width={W} height={1} fill="#FFFFFF" opacity={0.08} />
      </Svg>

      <View style={styles.helpBadge} pointerEvents="none">
        <Text style={styles.helpText}>
          {Platform.OS === "web"
            ? "Collect cyan stars · dodge asteroids · throttle = speed"
            : "PITCH to climb · BANK to drift · THROTTLE to scroll"}
        </Text>
      </View>

      {gameOver ? (
        <View style={styles.gameOver} pointerEvents="box-none">
          <View style={styles.gameOverCard}>
            <Text style={styles.gameOverTitle}>Game Over</Text>
            <Text style={styles.gameOverScore}>SCORE {scoreRef.current}</Text>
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

// Deterministic pseudo-random in 0..1 so the starfield is stable
// across reloads (easier to eyeball regressions).
function pseudo(seed: number) {
  const s = Math.sin(seed * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

function nowSeconds() {
  if (typeof performance !== "undefined" && performance.now) {
    return performance.now() / 1000;
  }
  return Date.now() / 1000;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: "#050017",
  },
  helpBadge: {
    position: "absolute",
    left: 12,
    bottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(10,2,40,0.55)",
    borderRadius: 999,
  },
  helpText: {
    color: "#F5E9FF",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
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
    gap: 8,
    minWidth: 220,
  },
  gameOverTitle: {
    color: "#F5E9FF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  gameOverScore: {
    color: "#C4B5FD",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginBottom: 6,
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
