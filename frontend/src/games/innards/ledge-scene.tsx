// Innards L5 — Bile Ledge scene.
// -----------------------------------------------------------------
// After the hull-integrity sprint through the acid pool the pill-cam
// finally beaches itself on a shelf of bile — safe from the burn,
// but stranded. There's nothing the engine can do here; the writer
// has to WAIT for the next water glass to flush the vessel free.
//
// Visual beats:
//   • Shallow green/olive bile puddle at the bottom.
//   • A rocky "shelf" silhouette the pill rests on (shown via a
//     stationary ovoid shadow — the cockpit view renders the pill).
//   • Mild steam/mist rising off the bile surface.
//   • A faint "flush incoming" shimmer that intensifies as the
//     flush meter fills (the canvas owns `flushPct`).
//   • Soft graph-paper hint, same aesthetic as the rest of Innards.

import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

type Props = {
  width: number;
  height: number;
  elapsed: number;
  bank: number;
  paperTop: string;
  paperBottom: string;
  // 0..1 — how much the flush meter has charged. We dial up the
  // "incoming water" shimmer as this approaches 1.
  flushPct: number;
};

export default function LedgeScene({
  width,
  height,
  elapsed,
  bank,
  paperTop,
  paperBottom,
  flushPct,
}: Props) {
  const cx = width / 2 + bank * 8;
  const stroke = "#3F6212";

  // Bile puddle surface
  const bileY = height * 0.72;
  const waveAmp = 6;
  const points: string[] = [];
  const STEPS = 24;
  for (let i = 0; i <= STEPS; i += 1) {
    const x = (i / STEPS) * width;
    const y = bileY + Math.sin((i / STEPS) * Math.PI * 3 + elapsed * 1.6) * waveAmp;
    points.push(`${x},${y}`);
  }
  const bilePath = `M${points[0]} L${points.slice(1).join(" L")} L${width},${height} L0,${height} Z`;

  // Rising mist bubbles — slow
  const MIST = 8;
  const mists = Array.from({ length: MIST }).map((_, i) => {
    const colX = ((i * (width / MIST)) + Math.sin(elapsed * 0.5 + i) * 12 + width) % width;
    const cycle = 3 + (i % 3) * 0.4;
    const t = ((elapsed + i * 0.45) % cycle) / cycle;
    const yPos = bileY - t * bileY * 0.55;
    const r = 3 + (i % 4) + t * 3;
    const opacity = (1 - t) * 0.35;
    return { x: colX, y: yPos, r, opacity, i };
  });

  // Incoming flush shimmer — grows as flushPct approaches 1
  const flushBand = flushPct > 0.1 ? flushPct : 0;
  const flushStrobe = (Math.sin(elapsed * (2 + flushPct * 6) * Math.PI) + 1) / 2;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="ledgeSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="bileBody" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#65A30D" stopOpacity={0.95} />
          <Stop offset="1" stopColor="#365314" stopOpacity={1} />
        </LinearGradient>
        <RadialGradient id="ledgeFlushGlow" cx="50%" cy="20%" r="70%">
          <Stop offset="0" stopColor="#38BDF8" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#38BDF8" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Base cavern */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#ledgeSky)" />

      {/* Distant shelf silhouette */}
      <Path
        d={`M0 ${bileY - 20}
            L${width * 0.2} ${bileY - 60}
            L${width * 0.35} ${bileY - 44}
            L${width * 0.5} ${bileY - 72}
            L${width * 0.68} ${bileY - 50}
            L${width * 0.85} ${bileY - 64}
            L${width} ${bileY - 36}
            L${width} ${bileY}
            L0 ${bileY} Z`}
        fill="#4D7C0F"
        opacity={0.55}
      />

      {/* Bile puddle */}
      <Path d={bilePath} fill="url(#bileBody)" />
      {/* Specular glints */}
      {points
        .filter((_, i) => i % 3 === 0)
        .map((pt, i) => {
          const [xs, ys] = pt.split(",").map(Number);
          return (
            <Circle key={`glint-${i}`} cx={xs} cy={ys} r={1.4} fill="#F7FEE7" opacity={0.75} />
          );
        })}

      {/* Mist bubbles */}
      {mists.map((m) => (
        <G key={`ms-${m.i}`}>
          <Circle cx={m.x} cy={m.y} r={m.r} fill="#F7FEE7" opacity={m.opacity * 0.8} />
          <Circle
            cx={m.x - m.r * 0.3}
            cy={m.y - m.r * 0.3}
            r={m.r * 0.4}
            fill="#FFFFFF"
            opacity={m.opacity * 0.5}
          />
        </G>
      ))}

      {/* Shadow of beached pill under the cockpit */}
      <Ellipse
        cx={cx}
        cy={bileY + 4}
        rx={44}
        ry={6}
        fill="#1A2E05"
        opacity={0.55}
      />

      {/* Incoming-flush shimmer band (top of frame) — grows with flushPct */}
      {flushBand > 0 ? (
        <>
          <Rect
            x={0}
            y={0}
            width={width}
            height={height * 0.35}
            fill="url(#ledgeFlushGlow)"
            opacity={flushBand * (0.5 + flushStrobe * 0.5)}
          />
          {/* Drizzle streaks */}
          {Array.from({ length: 8 }).map((_, i) => {
            const sx = (width * i) / 8 + Math.sin(elapsed * 2 + i) * 6;
            return (
              <Line
                key={`drz-${i}`}
                x1={sx}
                y1={-4}
                x2={sx + 2}
                y2={height * 0.25 * flushBand}
                stroke="#BAE6FD"
                strokeWidth={1.4}
                opacity={0.6 * flushBand}
              />
            );
          })}
        </>
      ) : null}

      {/* Faint graph-paper */}
      <G opacity={0.07}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`lh-${i}`}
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
