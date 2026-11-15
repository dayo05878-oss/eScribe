// High Seas — Sonar / proximity radar.
// -----------------------------------------------------------------
// Small corner element on the cockpit chrome. Shows named rivals
// as pulses around a compass ring — direction only, never exact
// distance. The design goal is the same on L1–L9 (quick glance to
// know "who's where") and on L10 Blind Water (it REPLACES the lost
// mirrors as the only read on the pack).
//
// Pulse ring sizing: 0 = right next to the player, 1 = at the far
// edge of the ring. We draw rivals that are "near" (closer than
// the full ring radius) as a filled pulse; anyone further out is
// a soft ring segment at the right bearing.

import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  G,
  Line,
  Path,
  Text as SvgText,
} from "react-native-svg";

export type SonarBoat = {
  id: string | number;
  // Heading from the player: radians, 0 = dead ahead, +π/2 = right,
  // ±π = dead astern, −π/2 = left.
  bearing: number;
  // 0 = right on top of you, 1 = at the edge of radar range.
  range: number;
  // Short label that paints inside the pulse. Keep it two chars.
  tag?: string;
  // Lead rival? Lead rivals pulse brighter.
  lead?: boolean;
};

type Props = {
  size?: number;
  // The five or so nearest contacts.
  contacts: readonly SonarBoat[];
  // If true, we hide the exact tag chips (Level 10 "Blind Water"
  // reduces the sonar to compass-arc segments only).
  blind?: boolean;
};

export default function Sonar({ size = 86, contacts, blind = false }: Props) {
  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Outer frame */}
        <Circle
          cx={cx}
          cy={cy}
          r={r + 3}
          fill="rgba(2,6,23,0.72)"
          stroke="#38BDF8"
          strokeWidth={1}
        />
        {/* Range rings */}
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#38BDF8"
          strokeOpacity={0.35}
          strokeWidth={1}
        />
        <Circle
          cx={cx}
          cy={cy}
          r={r * 0.66}
          fill="none"
          stroke="#38BDF8"
          strokeOpacity={0.22}
          strokeWidth={0.8}
          strokeDasharray="2 3"
        />
        <Circle
          cx={cx}
          cy={cy}
          r={r * 0.33}
          fill="none"
          stroke="#38BDF8"
          strokeOpacity={0.18}
          strokeWidth={0.8}
          strokeDasharray="2 3"
        />
        {/* Cross hairs */}
        <Line
          x1={cx}
          y1={cy - r}
          x2={cx}
          y2={cy + r}
          stroke="#38BDF8"
          strokeOpacity={0.25}
        />
        <Line
          x1={cx - r}
          y1={cy}
          x2={cx + r}
          y2={cy}
          stroke="#38BDF8"
          strokeOpacity={0.25}
        />

        {/* Bow marker (triangle pointing up) */}
        <Path
          d={`M ${cx} ${cy - r - 1} L ${cx - 4} ${cy - r + 6} L ${cx + 4} ${cy - r + 6} Z`}
          fill="#CCFBF1"
        />

        {/* Contact pulses */}
        {contacts.map((c) => {
          const clamped = Math.max(0, Math.min(1, c.range));
          const rad = r * (0.1 + clamped * 0.85);
          // 0 rad = dead ahead → up. +π/2 = right. SVG y is down.
          const x = cx + Math.sin(c.bearing) * rad;
          const y = cy - Math.cos(c.bearing) * rad;
          const pulseR = c.lead ? 6 : 4.5;
          const fill = c.lead ? "#FBBF24" : "#67E8F9";
          if (blind) {
            // Arc segment at the bearing — no distance encoded,
            // no tag.
            const arcStart = c.bearing - 0.18;
            const arcEnd = c.bearing + 0.18;
            const ax1 = cx + Math.sin(arcStart) * r;
            const ay1 = cy - Math.cos(arcStart) * r;
            const ax2 = cx + Math.sin(arcEnd) * r;
            const ay2 = cy - Math.cos(arcEnd) * r;
            return (
              <G key={`c-${c.id}`}>
                <Path
                  d={`M ${ax1} ${ay1} A ${r} ${r} 0 0 1 ${ax2} ${ay2}`}
                  fill="none"
                  stroke={fill}
                  strokeWidth={3}
                  strokeLinecap="round"
                  opacity={0.9}
                />
              </G>
            );
          }
          return (
            <G key={`c-${c.id}`}>
              <Circle cx={x} cy={y} r={pulseR + 2} fill={fill} opacity={0.2} />
              <Circle cx={x} cy={y} r={pulseR} fill={fill} opacity={0.95} />
              {c.tag ? (
                <SvgText
                  x={x}
                  y={y + 2.2}
                  fill="#0F172A"
                  fontSize={6}
                  fontWeight="900"
                  textAnchor="middle"
                >
                  {c.tag}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </Svg>
      <Text style={styles.label}>{blind ? "SONAR · BLIND" : "SONAR"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    position: "absolute",
    bottom: -2,
    fontSize: 7,
    letterSpacing: 1.2,
    fontWeight: "900",
    color: "#67E8F9",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
});
