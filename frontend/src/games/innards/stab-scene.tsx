// Innards L7 — Boundary Stab scene.
// -----------------------------------------------------------------
// The pill-cam is wedged against the gut wall. Revving the throttle
// drives the nose deeper, building fracture lines around the impact
// point. If the writer sustains enough throttle for enough seconds,
// the wall cracks and the vessel breaches into the bloodstream.
//
// Visual beats:
//   • Close-up pinkish gut-wall tissue filling the frame.
//   • A central "impact bruise" circle that darkens / reddens with
//     stabPct (0..1).
//   • Spider-web cracks radiating from the impact point, drawing
//     progressively with stabPct.
//   • Micro-cells (tissue cells) around the bruise.
//   • Chromatic rumble at high stabPct (border flash).

import Svg, {
  Circle,
  Defs,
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
  // 0..1 — stab charge. Governs bruise darkness, crack visibility,
  // and border rumble.
  stabPct: number;
};

export default function StabScene({
  width,
  height,
  elapsed,
  bank,
  paperTop,
  paperBottom,
  stabPct,
}: Props) {
  const cx = width / 2 + bank * 10;
  const cy = height * 0.5;
  const stroke = "#831843";
  const impactR = Math.min(width, height) * 0.18;

  // Cells scattered around the wall surface
  const CELLS = 24;
  const cells = Array.from({ length: CELLS }).map((_, i) => {
    const ang = (i * 2.399) % (Math.PI * 2);
    const r = Math.min(width, height) * (0.25 + ((i * 17) % 10) * 0.04);
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r * 0.78;
    const rad = 5 + (i % 5) * 1.2;
    const wobble = Math.sin(elapsed * 1.6 + i) * 2;
    return { x: x + wobble, y, rad, i };
  });

  // Radiating cracks — draw more as stabPct climbs
  const CRACK_COUNT = 8;
  const cracks = Array.from({ length: CRACK_COUNT }).map((_, i) => {
    const ang = (i / CRACK_COUNT) * Math.PI * 2 + 0.3;
    const reach = impactR + (Math.min(width, height) * 0.38) * stabPct;
    // Jagged polyline in 3 segments
    const pts: string[] = [`${cx},${cy}`];
    for (let s = 1; s <= 4; s += 1) {
      const t = s / 4;
      const jitter = (Math.sin(i * 7 + s * 11) * 12) * stabPct;
      const px = cx + Math.cos(ang) * reach * t + jitter;
      const py = cy + Math.sin(ang) * reach * t + jitter * 0.6;
      pts.push(`${px},${py}`);
    }
    return { i, path: `M${pts.join(" L")}`, opacity: Math.min(1, stabPct * 1.4) };
  });

  const strobeHz = 0.6 + stabPct * 4.5;
  const strobe = (Math.sin(elapsed * strobeHz * Math.PI * 2) + 1) / 2;
  const strobeOpacity = stabPct * 0.45 * (0.5 + strobe * 0.5);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="stabBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <RadialGradient id="bruiseGrad" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#7F1D1D" stopOpacity={0.95} />
          <Stop offset="0.6" stopColor="#9F1239" stopOpacity={0.7} />
          <Stop offset="1" stopColor="#DB2777" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Tissue base */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#stabBg)" />

      {/* Cells dusted across the surface */}
      {cells.map((c) => (
        <G key={`cl-${c.i}`}>
          <Circle cx={c.x} cy={c.y} r={c.rad} fill="#F9A8D4" opacity={0.55} />
          <Circle cx={c.x} cy={c.y} r={c.rad * 0.55} fill="#BE185D" opacity={0.6} />
        </G>
      ))}

      {/* Impact bruise */}
      <Circle cx={cx} cy={cy} r={impactR * (1 + stabPct * 0.4)} fill="url(#bruiseGrad)" />
      <Circle
        cx={cx}
        cy={cy}
        r={impactR * 0.55}
        fill="#450A0A"
        opacity={0.55 + stabPct * 0.35}
      />

      {/* Radiating cracks */}
      {stabPct > 0.03
        ? cracks.map((c) => (
            <Path
              key={`crk-${c.i}`}
              d={c.path}
              stroke="#450A0A"
              strokeWidth={1.4 + stabPct * 1.2}
              fill="none"
              opacity={c.opacity}
            />
          ))
        : null}

      {/* Secondary hairline cracks after 60% */}
      {stabPct > 0.6
        ? cracks.map((c) => (
            <Path
              key={`crkh-${c.i}`}
              d={c.path}
              stroke="#F472B6"
              strokeWidth={0.6}
              fill="none"
              opacity={(stabPct - 0.5) * 1.4}
              transform={`rotate(${c.i * 7} ${cx} ${cy})`}
            />
          ))
        : null}

      {/* Rumble border strobe */}
      {strobeOpacity > 0.03 ? (
        <>
          <Rect x={0} y={0} width={width} height={6} fill="#F472B6" opacity={strobeOpacity} />
          <Rect x={0} y={height - 6} width={width} height={6} fill="#F472B6" opacity={strobeOpacity} />
          <Rect x={0} y={0} width={6} height={height} fill="#F472B6" opacity={strobeOpacity} />
          <Rect x={width - 6} y={0} width={6} height={height} fill="#F472B6" opacity={strobeOpacity} />
        </>
      ) : null}

      {/* Graph-paper hint */}
      <G opacity={0.07}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`sth-${i}`}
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
