// Innards — Esophagus / tunnel background scene (L2).
// -----------------------------------------------------------------
// Extracted from innards-canvas.tsx to keep the main game file
// under ~1100 lines. Stateless SVG scene — redrawn on every
// requestAnimationFrame tick with fresh `scroll`, `bank`, `elapsed`
// values from the game loop.
//
// Visual language:
//   • Fleshy wall base + concentric peristaltic rings scroll toward
//     the viewer (sine modulation of radius mimics muscle waves).
//   • Mucus droplet stream: 14 small highlighted circles flowing
//     outward along stable angular rays.
//   • Uvula fades out over the first ~2s (we've just passed it).
//   • Water-surge cascade fills the top of the frame during the 2.4s
//     surge window that mid-L2 triggers.
//   • Faint graph-paper grid overlay keeps visual continuity with
//     the other SALIHUB doodles.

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

// L2 timing constants (kept in sync with the tunables at the top of
// innards-canvas.tsx — duplicated here so the scene stays
// self-contained and testable on its own).
const SCENE_SURGE_AT = 5;
const SCENE_SURGE_LEN = 2.4;

type Props = {
  width: number;
  height: number;
  scroll: number;
  bank: number;
  elapsed: number;
  paperTop: string;
  paperBottom: string;
};

export default function EsophagusScene({
  width,
  height,
  scroll,
  bank,
  elapsed,
  paperTop,
  paperBottom,
}: Props) {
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
