// Innards — exterior submersible hero sketch.
// -----------------------------------------------------------------
// A pen-sketch rendering of the pill-cam mini-submersible: tiny
// bubble cockpit, 4-point harness hinted, dorsal fin, twin pulse-
// engines. Used on the SALIHUB start screen (large centred hero)
// and anywhere else we need to show the vessel.
//
// Rendered with pure `react-native-svg` so it draws identically on
// native + web. Matches the pencil / graph-paper aesthetic of the
// rest of SALIHUB.

import Svg, {
  Circle,
  G,
  Line,
  Path,
  Polygon,
  Rect,
} from "react-native-svg";

type Props = {
  width?: number;
  height?: number;
  accent?: string;
  showShadow?: boolean;
};

export default function SubmersibleHero({
  width = 280,
  height = 160,
  accent = "#B45309",
  showShadow = true,
}: Props) {
  const stroke = "#1F2937";
  return (
    <Svg width={width} height={height} viewBox="0 0 280 160">
      {/* Soft shadow */}
      {showShadow ? (
        <Path
          d="M70 132 Q140 148 210 132 Q210 142 140 146 Q70 142 70 132 Z"
          fill="#A16207"
          opacity={0.22}
        />
      ) : null}

      {/* Pill-shaped hull */}
      <G>
        <Path
          d="M70 92
             Q70 60 110 58
             L180 58
             Q220 60 220 92
             Q220 124 180 126
             L110 126
             Q70 124 70 92 Z"
          fill={accent}
          stroke={stroke}
          strokeWidth={2.2}
        />
        {/* Panel shading cross-hatch */}
        <G opacity={0.3} stroke={stroke} strokeWidth={0.6}>
          <Line x1={90} y1={98} x2={200} y2={98} />
          <Line x1={94} y1={104} x2={198} y2={104} />
        </G>
      </G>

      {/* Front porthole / cockpit bubble */}
      <G>
        <Circle cx={190} cy={92} r={20} fill="#F8FAFC" stroke={stroke} strokeWidth={2.2} />
        <Circle cx={190} cy={92} r={16} fill="#BAE6FD" stroke="none" />
        {/* Hint of pilot: hardhat silhouette + goggles glint */}
        <Path
          d="M178 94 Q190 80 202 94"
          fill="#334155"
          stroke={stroke}
          strokeWidth={1.3}
        />
        <Circle cx={185} cy={96} r={2.2} fill="#0F172A" />
        <Circle cx={195} cy={96} r={2.2} fill="#0F172A" />
        <Line x1={186} y1={96} x2={194} y2={96} stroke="#0F172A" strokeWidth={1.4} />
        {/* Bubble highlight */}
        <Path d="M180 84 Q184 80 188 84" stroke="#fff" strokeWidth={1.4} fill="none" />
      </G>

      {/* Rear fin */}
      <Polygon
        points="80,74 68,54 92,74"
        fill={accent}
        stroke={stroke}
        strokeWidth={2}
      />
      {/* Bottom keel fin */}
      <Polygon
        points="110,126 118,142 150,126"
        fill={accent}
        stroke={stroke}
        strokeWidth={2}
      />

      {/* Twin pulse-engines at the tail */}
      <G>
        <Rect x={58} y={82} width={14} height={10} rx={2} fill="#1F2937" stroke={stroke} strokeWidth={1.5} />
        <Rect x={58} y={96} width={14} height={10} rx={2} fill="#1F2937" stroke={stroke} strokeWidth={1.5} />
        {/* Thruster glow */}
        <Circle cx={54} cy={87} r={3.2} fill="#F59E0B" opacity={0.85} />
        <Circle cx={54} cy={101} r={3.2} fill="#F59E0B" opacity={0.85} />
      </G>

      {/* Hull plate seams */}
      <G stroke={stroke} strokeWidth={1.4}>
        <Line x1={130} y1={60} x2={130} y2={124} />
        <Line x1={160} y1={60} x2={160} y2={124} />
      </G>

      {/* Little rising bubbles */}
      <G opacity={0.75}>
        <Circle cx={60} cy={44} r={3} fill="none" stroke={stroke} strokeWidth={1.2} />
        <Circle cx={70} cy={32} r={2.2} fill="none" stroke={stroke} strokeWidth={1.2} />
        <Circle cx={54} cy={28} r={1.8} fill="none" stroke={stroke} strokeWidth={1.2} />
      </G>
    </Svg>
  );
}
