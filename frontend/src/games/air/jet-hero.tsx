// Air — exterior "jet hero" art.
// -----------------------------------------------------------------
// Pure react-native-svg composition of a funky modern single-seat
// light jet. Used in two places:
//   • SALIHUB start screen hero (static, no motion).
//   • Mid-flight view toggle — writer can flip cockpit ↔ exterior
//     and we overlay a chase-cam render of this hero in the play
//     surface instead of the dashboard.
//
// Design notes:
//   • Clean, non-military silhouette. Rounded canopy bubble over a
//     teardrop fuselage, delta-ish wings with winglets, twin tail
//     V. Palette is neutral graphite + a thin accent so it works
//     on any sky.
//   • Width / height props so callers can scale it in place
//     without wrapping in a container.

import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from "react-native-svg";
import { View, StyleSheet } from "react-native";

export type JetHeroProps = {
  width?: number;
  height?: number;
  // Faint ground shadow — off for chase-cam mid-flight.
  showShadow?: boolean;
  // Accent stripe colour, defaults to game accent.
  accent?: string;
};

const VB_W = 320;
const VB_H = 200;

export default function JetHero({
  width = 280,
  height = 180,
  showShadow = true,
  accent = "#0369A1",
}: JetHeroProps) {
  return (
    <View style={[styles.wrap, { width, height }]}>
      <Svg width={width} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
        <Defs>
          <LinearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E5E7EB" />
            <Stop offset="0.45" stopColor="#CBD5E1" />
            <Stop offset="1" stopColor="#64748B" />
          </LinearGradient>
          <LinearGradient id="canopyGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0EA5E9" stopOpacity="0.85" />
            <Stop offset="1" stopColor="#0C4A6E" stopOpacity="0.95" />
          </LinearGradient>
          <LinearGradient id="wingGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#CBD5E1" />
            <Stop offset="1" stopColor="#475569" />
          </LinearGradient>
        </Defs>

        {/* Ground shadow */}
        {showShadow ? (
          <Ellipse
            cx={VB_W / 2}
            cy={VB_H - 14}
            rx={120}
            ry={6}
            fill="#0F172A"
            opacity={0.12}
          />
        ) : null}

        {/* Wings — swept delta with winglets */}
        <G>
          <Path
            d={`
              M ${VB_W / 2 - 110} ${VB_H / 2 + 6}
              L ${VB_W / 2 - 20}  ${VB_H / 2 - 10}
              L ${VB_W / 2 + 20}  ${VB_H / 2 - 10}
              L ${VB_W / 2 + 110} ${VB_H / 2 + 6}
              L ${VB_W / 2 + 90}  ${VB_H / 2 + 20}
              L ${VB_W / 2 - 90}  ${VB_H / 2 + 20}
              Z
            `}
            fill="url(#wingGrad)"
            stroke="#1E293B"
            strokeWidth={0.8}
          />
          {/* winglets */}
          <Path
            d={`M ${VB_W / 2 - 110} ${VB_H / 2 + 6} L ${VB_W / 2 - 120} ${VB_H / 2 - 4} L ${VB_W / 2 - 100} ${VB_H / 2 + 4} Z`}
            fill={accent}
          />
          <Path
            d={`M ${VB_W / 2 + 110} ${VB_H / 2 + 6} L ${VB_W / 2 + 120} ${VB_H / 2 - 4} L ${VB_W / 2 + 100} ${VB_H / 2 + 4} Z`}
            fill={accent}
          />
        </G>

        {/* Fuselage — teardrop */}
        <Path
          d={`
            M ${VB_W / 2 - 22} ${VB_H / 2 - 4}
            Q ${VB_W / 2 - 16} ${VB_H / 2 - 36} ${VB_W / 2} ${VB_H / 2 - 42}
            Q ${VB_W / 2 + 16} ${VB_H / 2 - 36} ${VB_W / 2 + 22} ${VB_H / 2 - 4}
            Q ${VB_W / 2 + 34} ${VB_H / 2 + 22} ${VB_W / 2} ${VB_H / 2 + 36}
            Q ${VB_W / 2 - 34} ${VB_H / 2 + 22} ${VB_W / 2 - 22} ${VB_H / 2 - 4}
            Z
          `}
          fill="url(#bodyGrad)"
          stroke="#1E293B"
          strokeWidth={1}
        />

        {/* Canopy bubble — forward-biased */}
        <Path
          d={`
            M ${VB_W / 2 - 12} ${VB_H / 2 - 10}
            Q ${VB_W / 2 - 12} ${VB_H / 2 - 34} ${VB_W / 2} ${VB_H / 2 - 38}
            Q ${VB_W / 2 + 12} ${VB_H / 2 - 34} ${VB_W / 2 + 12} ${VB_H / 2 - 10}
            Z
          `}
          fill="url(#canopyGrad)"
          stroke="#0C4A6E"
          strokeWidth={0.8}
        />
        {/* Canopy highlight */}
        <Path
          d={`M ${VB_W / 2 - 8} ${VB_H / 2 - 30} Q ${VB_W / 2 - 5} ${VB_H / 2 - 34} ${VB_W / 2 - 2} ${VB_H / 2 - 32}`}
          stroke="#E0F2FE"
          strokeWidth={1.4}
          fill="none"
          opacity={0.75}
        />

        {/* Nose intake trim */}
        <Path
          d={`M ${VB_W / 2 - 8} ${VB_H / 2 - 38} Q ${VB_W / 2} ${VB_H / 2 - 44} ${VB_W / 2 + 8} ${VB_H / 2 - 38}`}
          stroke={accent}
          strokeWidth={1.6}
          fill="none"
        />

        {/* Accent stripe along the body */}
        <Path
          d={`M ${VB_W / 2 - 20} ${VB_H / 2 + 8} Q ${VB_W / 2} ${VB_H / 2 + 14} ${VB_W / 2 + 20} ${VB_H / 2 + 8}`}
          stroke={accent}
          strokeWidth={2.2}
          fill="none"
          strokeLinecap="round"
        />

        {/* Twin V-tail */}
        <Polygon
          points={`
            ${VB_W / 2 - 8},${VB_H / 2 + 28}
            ${VB_W / 2 - 22},${VB_H / 2 + 14}
            ${VB_W / 2 - 4},${VB_H / 2 + 14}
          `}
          fill="#64748B"
          stroke="#1E293B"
          strokeWidth={0.6}
        />
        <Polygon
          points={`
            ${VB_W / 2 + 8},${VB_H / 2 + 28}
            ${VB_W / 2 + 22},${VB_H / 2 + 14}
            ${VB_W / 2 + 4},${VB_H / 2 + 14}
          `}
          fill="#64748B"
          stroke="#1E293B"
          strokeWidth={0.6}
        />

        {/* Engine exhaust glow */}
        <Circle cx={VB_W / 2} cy={VB_H / 2 + 34} r={5} fill="#FBBF24" opacity={0.7} />
        <Circle cx={VB_W / 2} cy={VB_H / 2 + 34} r={9} fill="#FBBF24" opacity={0.25} />

        {/* Tail number — subtle brand nod */}
        <Rect
          x={VB_W / 2 - 14}
          y={VB_H / 2 + 20}
          width={28}
          height={8}
          rx={2}
          fill="#0F172A"
          opacity={0.1}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
});
