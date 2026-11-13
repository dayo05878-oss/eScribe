// Innards L6 — Flushed Onward scene.
// -----------------------------------------------------------------
// The second glass of water cascades down and lifts the pill-cam
// off the bile ledge. The writer rides the current through the gut,
// banking to dodge villi tufts streaking past the porthole.
//
// Visual beats:
//   • Deep-blue water column scrolling past very fast.
//   • Horizontal motion streaks (lots of them) to sell speed.
//   • Villi silhouettes (tiny finger-like tufts) streaking by on
//     both sides.
//   • Occasional air bubble trails streaming off the pill.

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

type Props = {
  width: number;
  height: number;
  elapsed: number;
  scroll: number;
  bank: number;
  paperTop: string;
  paperBottom: string;
};

export default function FlushScene({
  width,
  height,
  elapsed,
  scroll,
  bank,
  paperTop,
  paperBottom,
}: Props) {
  const cx = width / 2 + bank * 24;
  const cy = height * 0.48;
  const stroke = "#1D4ED8";

  // Fast-moving streaks
  const STREAKS = 22;
  const streaks = Array.from({ length: STREAKS }).map((_, i) => {
    const phase = ((i / STREAKS) + (scroll * 0.4)) % 1;
    const y = height * phase;
    const len = 60 + (i % 4) * 30;
    const opacity = 0.3 + (1 - phase) * 0.5;
    return { y, len, opacity, i };
  });

  // Villi tufts scrolling across top + bottom edges
  const VILLI = 14;
  const villi = Array.from({ length: VILLI }).map((_, i) => {
    const phase = ((i / VILLI) + (scroll * 0.6)) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const x = width * phase;
    const baseY = side === -1 ? 0 : height;
    const h = 22 + (i % 4) * 8;
    return { x, baseY, h, side, i };
  });

  // Bubble trails streaming from the pill
  const BUBBLES = 10;
  const bubbles = Array.from({ length: BUBBLES }).map((_, i) => {
    const t = ((elapsed * 2 + i * 0.25) % 1);
    const by = cy + 8 + t * 60;
    const bx = cx - 30 + Math.sin(t * 6 + i) * 4;
    const r = 2 + (i % 3) * 1.1 + t * 1.6;
    const opacity = (1 - t) * 0.75;
    return { bx, by, r, opacity, i };
  });

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="flushBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="flushTube" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#1E3A8A" stopOpacity={0.7} />
          <Stop offset="0.5" stopColor="#1E3A8A" stopOpacity={0} />
          <Stop offset="1" stopColor="#1E3A8A" stopOpacity={0.7} />
        </LinearGradient>
      </Defs>

      {/* Base water column */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#flushBg)" />

      {/* Darker side sheathing (the gut tube walls) */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#flushTube)" opacity={0.6} />

      {/* Vertical speed streaks */}
      {streaks.map((s) => (
        <Line
          key={`str-${s.i}`}
          x1={(s.i * width) / STREAKS + (s.i % 2 === 0 ? 4 : -4)}
          y1={s.y}
          x2={(s.i * width) / STREAKS + (s.i % 2 === 0 ? 4 : -4)}
          y2={s.y + s.len}
          stroke="#DBEAFE"
          strokeWidth={1.4}
          opacity={s.opacity}
        />
      ))}

      {/* Villi tufts on top / bottom edges */}
      {villi.map((v) => (
        <Path
          key={`vl-${v.i}`}
          d={`M${v.x - 4} ${v.baseY}
              Q${v.x} ${v.baseY - v.side * v.h * 1.1}
               ${v.x + 4} ${v.baseY}
              L${v.x + 4} ${v.baseY - v.side * v.h * 0.5}
              L${v.x - 4} ${v.baseY - v.side * v.h * 0.5} Z`}
          fill="#F472B6"
          opacity={0.65}
        />
      ))}

      {/* Bubble trail from pill */}
      {bubbles.map((b) => (
        <G key={`bb-${b.i}`}>
          <Circle cx={b.bx} cy={b.by} r={b.r} fill="none" stroke="#F0F9FF" strokeWidth={1} opacity={b.opacity} />
          <Circle cx={b.bx - b.r * 0.3} cy={b.by - b.r * 0.3} r={b.r * 0.3} fill="#F0F9FF" opacity={b.opacity * 0.7} />
        </G>
      ))}

      {/* Foam crest leading edge at the top */}
      <G opacity={0.75}>
        {Array.from({ length: 10 }).map((_, i) => {
          const fx = (width * (i + 0.5 + Math.sin(elapsed * 3 + i) * 0.08)) / 10;
          const fy = 6 + (i % 2) * 6;
          return (
            <Circle key={`fm-${i}`} cx={fx} cy={fy} r={4 + (i % 2) * 2} fill="#F0F9FF" />
          );
        })}
      </G>

      {/* Faint graph-paper */}
      <G opacity={0.07}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`fh-${i}`}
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
