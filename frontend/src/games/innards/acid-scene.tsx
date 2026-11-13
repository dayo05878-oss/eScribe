// Innards L4 — Pressure Hull / Acid Breach scene.
// -----------------------------------------------------------------
// After the calm stomach pool the acidic bath of the gastric lining
// rises and begins eating the pill-cam's pressure hull. The brief
// is "hull compromised, under 5 minutes to breach", so the scene
// renders:
//   • A darker, high-saturation crimson base with a glowing acid
//     pool at the lower third.
//   • Sloshing acid wave fronts (two layered sine waves).
//   • Rising steam/vapor bubbles that pop when they hit the surface.
//   • Occasional corrosive splashes against the "camera" — a red
//     flash overlay around the frame edge.
//   • Drifting hull flake debris that peel off the pill as the acid
//     bites — visually tied to the hull-integrity state.
//   • Warning strobe pulses around the border that intensify as
//     hull integrity drops.
//
// Hull-integrity comes in as a 0..1 prop; the canvas owns the
// gameplay logic and just tells us how close to breach we are.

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
  // 0..1 — 1 = pristine hull, 0 = breach. Drives alarm intensity
  // and the amount of hull-flake debris in the water.
  integrity: number;
  // 0..1 — non-zero means a corrosive splash hit the porthole and
  // is currently washing down the frame edge.
  splash: number;
};

export default function AcidScene({
  width,
  height,
  elapsed,
  bank,
  paperTop,
  paperBottom,
  integrity,
  splash,
}: Props) {
  const cx = width / 2 + bank * 18;
  const stroke = "#4C0519";
  const danger = 1 - integrity; // 0..1 — how worried we should look

  // Acid pool surface line (y coordinate). The surface sloshes with
  // two overlapping sine waves so it feels alive.
  const surfaceY = height * 0.62;
  const waveAmp = 10 + danger * 14;

  const pointsA: string[] = [];
  const pointsB: string[] = [];
  const STEPS = 28;
  for (let i = 0; i <= STEPS; i += 1) {
    const x = (i / STEPS) * width;
    const yA =
      surfaceY +
      Math.sin((i / STEPS) * Math.PI * 3 + elapsed * 2.2) * waveAmp;
    const yB =
      surfaceY +
      8 +
      Math.sin((i / STEPS) * Math.PI * 4 - elapsed * 1.6) * (waveAmp * 0.7);
    pointsA.push(`${x},${yA}`);
    pointsB.push(`${x},${yB}`);
  }
  const wavePathA = `M${pointsA[0]} L${pointsA.slice(1).join(" L")} L${width},${height} L0,${height} Z`;
  const wavePathB = `M${pointsB[0]} L${pointsB.slice(1).join(" L")} L${width},${height} L0,${height} Z`;

  // Rising steam bubbles from the acid surface — more frequent as
  // integrity drops (hull melting = more reaction).
  const BUBBLE_COUNT = 10 + Math.round(danger * 6);
  const bubbles = Array.from({ length: BUBBLE_COUNT }).map((_, i) => {
    const colX = ((i * (width / BUBBLE_COUNT)) + Math.sin(elapsed + i) * 10 + width) % width;
    const cycle = 1.4 + (i % 3) * 0.3;
    const t = ((elapsed + i * 0.22) % cycle) / cycle;
    const yPos = surfaceY - t * surfaceY * 0.9;
    const r = 1.6 + i * 0.25 + t * 2.2;
    const opacity = (1 - t) * 0.7;
    return { x: colX, y: yPos, r, opacity, i };
  });

  // Hull-flake debris — flakes of ablated hull drift in the acid.
  // More visible once integrity drops below ~70%.
  const FLAKES = Math.round(4 + danger * 14);
  const flakes = Array.from({ length: FLAKES }).map((_, i) => {
    const phase = ((i * 0.37 + elapsed * 0.4) % 1);
    const fx = (i * 73 + Math.sin(elapsed + i) * 20) % width;
    const fy = surfaceY + phase * (height - surfaceY) * 0.9;
    const w = 6 + (i % 4) * 2;
    const h = 2 + (i % 3);
    const rot = (i * 13 + elapsed * 20) % 360;
    return { fx, fy, w, h, rot, i };
  });

  // Overall border strobe alpha — pulses faster as danger grows.
  const strobeHz = 0.8 + danger * 3.5;
  const strobe = (Math.sin(elapsed * strobeHz * Math.PI * 2) + 1) / 2;
  const strobeOpacity = danger * 0.45 * (0.5 + strobe * 0.5);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="acidSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="acidBody" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FACC15" stopOpacity={0.95} />
          <Stop offset="0.5" stopColor="#EAB308" stopOpacity={0.95} />
          <Stop offset="1" stopColor="#713F12" stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="acidBody2" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FDE68A" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#EAB308" stopOpacity={0} />
        </LinearGradient>
        <RadialGradient id="acidGlow" cx="50%" cy="80%" r="60%">
          <Stop offset="0" stopColor="#FDE047" stopOpacity={0.7} />
          <Stop offset="1" stopColor="#FDE047" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Base crimson chamber */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#acidSky)" />

      {/* Deep pool glow — acid luminesces from below */}
      <Rect x={0} y={surfaceY - 20} width={width} height={height - surfaceY + 20} fill="url(#acidGlow)" />

      {/* Lower acid body */}
      <Path d={wavePathA} fill="url(#acidBody)" />
      <Path d={wavePathB} fill="url(#acidBody2)" opacity={0.6} />

      {/* Specular crest highlights along the wave A surface */}
      {pointsA
        .filter((_, i) => i % 3 === 0)
        .map((pt, i) => {
          const [xs, ys] = pt.split(",").map(Number);
          return (
            <Circle
              key={`crest-${i}`}
              cx={xs}
              cy={ys}
              r={1.6}
              fill="#FEF9C3"
              opacity={0.8}
            />
          );
        })}

      {/* Bubbles rising off the acid surface */}
      {bubbles.map((b) => (
        <G key={`bb-${b.i}`}>
          <Circle
            cx={b.x}
            cy={b.y}
            r={b.r}
            fill="#FEF9C3"
            opacity={b.opacity * 0.7}
          />
          <Circle
            cx={b.x - b.r * 0.4}
            cy={b.y - b.r * 0.4}
            r={b.r * 0.3}
            fill="#FFFBEB"
            opacity={b.opacity * 0.9}
          />
        </G>
      ))}

      {/* Floating hull flakes in the acid */}
      {flakes.map((f) => (
        <Rect
          key={`fl-${f.i}`}
          x={f.fx - f.w / 2}
          y={f.fy - f.h / 2}
          width={f.w}
          height={f.h}
          fill="#1F2937"
          stroke="#F8FAFC"
          strokeWidth={0.6}
          opacity={0.7}
          transform={`rotate(${f.rot} ${f.fx} ${f.fy})`}
        />
      ))}

      {/* Shadow of the pill-cam hovering above the acid pool */}
      <Ellipse
        cx={cx}
        cy={surfaceY + 6}
        rx={38 + Math.sin(elapsed * 2) * 3}
        ry={5}
        fill="#450A0A"
        opacity={0.55}
      />

      {/* Corrosive splash wash on the porthole rim — fades after the
          canvas tells us a splash just hit */}
      {splash > 0.02 ? (
        <G opacity={Math.min(1, splash)}>
          <Rect x={0} y={0} width={width} height={28} fill="#EAB308" opacity={0.7} />
          {/* Dribbles down the glass */}
          {Array.from({ length: 10 }).map((_, i) => {
            const dx = (i / 10) * width + Math.sin(i) * 6;
            const len = 36 + (i % 5) * 20;
            return (
              <Line
                key={`drip-${i}`}
                x1={dx}
                y1={0}
                x2={dx + 2}
                y2={len}
                stroke="#FDE047"
                strokeWidth={2.2}
                opacity={0.85}
              />
            );
          })}
        </G>
      ) : null}

      {/* Danger strobe around the border — grows with corrosion */}
      {strobeOpacity > 0.03 ? (
        <>
          <Rect x={0} y={0} width={width} height={8} fill="#DC2626" opacity={strobeOpacity} />
          <Rect x={0} y={height - 8} width={width} height={8} fill="#DC2626" opacity={strobeOpacity} />
          <Rect x={0} y={0} width={8} height={height} fill="#DC2626" opacity={strobeOpacity} />
          <Rect x={width - 8} y={0} width={8} height={height} fill="#DC2626" opacity={strobeOpacity} />
        </>
      ) : null}

      {/* Faint graph-paper hint */}
      <G opacity={0.07}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`ah-${i}`}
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
