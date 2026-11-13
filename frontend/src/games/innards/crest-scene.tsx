// Innards L8 — Tsunami Crest scene.
// -----------------------------------------------------------------
// A wall of mixed bile and water builds on the horizon. Writer must
// RUN THE THROTTLE HIGH as the wave peaks to breach cleanly. The
// canvas records the average throttle in the final crest window —
// a high average routes to L9a (Immune Siege / loss), a low average
// routes to L9b (Stomach-Worm Rescue / win).
//
// Visual beats:
//   • Darkening purple horizon.
//   • A huge building wave on the right that grows as `crestPct`
//     approaches 1.
//   • Spray + mist that intensifies with crest.
//   • Horizon-line silhouettes (jagged gut rim).
//   • A countdown band at the top of the scene letting the writer
//     see how close the wave is to breaking.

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
  // 0..1 — how close the wave is to cresting.
  crestPct: number;
};

export default function CrestScene({
  width,
  height,
  elapsed,
  bank,
  paperTop,
  paperBottom,
  crestPct,
}: Props) {
  const cx = width / 2 + bank * 12;
  const stroke = "#581C87";

  // Wave crest geometry — the wave sits on the right side and rises
  // to meet the top of the frame as crestPct → 1.
  const waveBaseY = height * (0.88 - crestPct * 0.3); // where it meets the ground
  const waveApexY = height * (0.55 - crestPct * 0.4); // top of the curl
  const waveLeftX = width * (0.32 - crestPct * 0.1);

  // Wave outline — a rising crescent
  const wavePath = `
    M${waveLeftX} ${waveBaseY}
    C${width * 0.35} ${waveApexY + 20}
     ${width * 0.5} ${waveApexY}
     ${width * 0.62} ${waveApexY + Math.sin(elapsed * 3) * 4}
    C${width * 0.76} ${waveApexY + 30}
     ${width * 0.9} ${waveApexY + 80}
     ${width} ${waveBaseY - 10}
    L${width} ${height}
    L${waveLeftX} ${height} Z`;

  // Spray droplets flying off the crest
  const SPRAY = 18;
  const sprays = Array.from({ length: SPRAY }).map((_, i) => {
    const t = ((elapsed * 0.9 + i * 0.13) % 1);
    const originX = width * (0.5 + (i % 5) * 0.08);
    const originY = waveApexY + 10;
    const sx = originX - 20 - t * 60 - Math.sin(i) * 15;
    const sy = originY - t * 60 + (i % 3) * 6;
    const r = 2 + (i % 3) * 0.8;
    const opacity = (1 - t) * 0.75 * (0.3 + crestPct * 0.7);
    return { sx, sy, r, opacity, i };
  });

  // Mist bank behind the wave
  const MIST = 10;
  const mist = Array.from({ length: MIST }).map((_, i) => {
    const t = ((elapsed * 0.4 + i * 0.18) % 1);
    const mx = width * 0.35 + (i * 40 + Math.sin(elapsed + i) * 20) % (width * 0.65);
    const my = waveApexY - 40 + (i % 3) * 30;
    const r = 18 + (i % 4) * 8;
    const opacity = (1 - t) * 0.35 * crestPct;
    return { mx, my, r, opacity, i };
  });

  // Border rumble as crest nears
  const strobeHz = 0.6 + crestPct * 5;
  const strobe = (Math.sin(elapsed * strobeHz * Math.PI * 2) + 1) / 2;
  const strobeOpacity = crestPct * 0.4 * (0.5 + strobe * 0.5);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="crestSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="crestWave" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F0ABFC" stopOpacity={0.95} />
          <Stop offset="0.4" stopColor="#C084FC" stopOpacity={0.95} />
          <Stop offset="1" stopColor="#581C87" stopOpacity={1} />
        </LinearGradient>
        <RadialGradient id="crestAura" cx="60%" cy="50%" r="60%">
          <Stop offset="0" stopColor="#F0ABFC" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#F0ABFC" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Sky */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#crestSky)" />

      {/* Aura around crest */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#crestAura)" opacity={0.5 + crestPct * 0.3} />

      {/* Jagged horizon rim (gut wall edge) */}
      <Path
        d={`M0 ${height * 0.7}
            L${width * 0.12} ${height * 0.62}
            L${width * 0.22} ${height * 0.68}
            L${width * 0.3} ${height * 0.58}
            L${width * 0.38} ${height * 0.66}
            L${width * 0.42} ${height * 0.6}
            L${waveLeftX} ${waveBaseY}
            L${waveLeftX} ${height}
            L0 ${height} Z`}
        fill="#4C1D95"
        opacity={0.6}
      />

      {/* The wave itself */}
      <Path d={wavePath} fill="url(#crestWave)" />

      {/* Wave highlight crest line */}
      <Path
        d={`M${waveLeftX} ${waveBaseY}
            C${width * 0.35} ${waveApexY + 20}
             ${width * 0.5} ${waveApexY}
             ${width * 0.62} ${waveApexY + Math.sin(elapsed * 3) * 4}
            C${width * 0.76} ${waveApexY + 30}
             ${width * 0.9} ${waveApexY + 80}
             ${width} ${waveBaseY - 10}`}
        stroke="#F5D0FE"
        strokeWidth={2.4}
        fill="none"
        opacity={0.9}
      />

      {/* Mist bank */}
      {mist.map((m) => (
        <Circle key={`cm-${m.i}`} cx={m.mx} cy={m.my} r={m.r} fill="#F5D0FE" opacity={m.opacity} />
      ))}

      {/* Spray droplets */}
      {sprays.map((s) => (
        <Circle key={`cs-${s.i}`} cx={s.sx} cy={s.sy} r={s.r} fill="#FFFFFF" opacity={s.opacity} />
      ))}

      {/* Pill shadow on the ground to the left */}
      <Circle cx={cx} cy={height * 0.75} r={16} fill="#1E1B4B" opacity={0.55} />

      {/* Rumble border strobe */}
      {strobeOpacity > 0.03 ? (
        <>
          <Rect x={0} y={0} width={width} height={6} fill="#A855F7" opacity={strobeOpacity} />
          <Rect x={0} y={height - 6} width={width} height={6} fill="#A855F7" opacity={strobeOpacity} />
          <Rect x={0} y={0} width={6} height={height} fill="#A855F7" opacity={strobeOpacity} />
          <Rect x={width - 6} y={0} width={6} height={height} fill="#A855F7" opacity={strobeOpacity} />
        </>
      ) : null}

      {/* Graph-paper */}
      <G opacity={0.07}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`crh-${i}`}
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
