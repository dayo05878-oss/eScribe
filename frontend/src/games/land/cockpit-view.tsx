// Land — cockpit interior view.
// -----------------------------------------------------------------
// The driver's POV from inside the F1 landspeed car. Sketched on
// graph paper: gloved hands on the wheel, two gauges (speed + RPM),
// a central lap/warning panel, and three mirrors (left, rear,
// right). Mirrors can be hidden by the game as the race damages
// them (L7: lose one side; L8: lose the other; the rear mirror is
// always kept so the writer can still track aggressors on L9).
//
// Rendered as an absolute-positioned overlay so the game-field
// SVG stays behind (sky/track paper), and the cockpit frames it.

import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  G,
  Line,
  Path,
  Rect,
} from "react-native-svg";

import type { MGCControlState } from "@/src/games/mgc/console";

type Props = {
  width: number;
  height: number;
  state: MGCControlState | null;
  speed: number;        // 0..1 (0..top speed)
  rpm: number;          // 0..1
  lap: number;          // current lap (0..21)
  totalLaps: number;
  bestLapText: string | null;    // "01:14.3" or null
  warning: string | null;
  leftMirror: boolean;
  rightMirror: boolean;
};

export default function CockpitView({
  width,
  height,
  state,
  speed,
  rpm,
  lap,
  totalLaps,
  bestLapText,
  warning,
  leftMirror,
  rightMirror,
}: Props) {
  // Needle angles: 0 = 7 o'clock (-135°), 1 = 5 o'clock (+135°).
  const speedAngle = -135 + Math.max(0, Math.min(1, speed)) * 270;
  const rpmAngle = -135 + Math.max(0, Math.min(1, rpm)) * 270;
  const bank = state?.bank ?? 0;
  // Steering wheel visibly rotates with the bank bars.
  const wheelRotate = bank * 55;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFillObject}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* ---- Dashboard cowl (bottom third) ---- */}
        <Path
          d={`M 0 ${height * 0.55} Q ${width * 0.5} ${height * 0.42} ${width} ${height * 0.55} L ${width} ${height} L 0 ${height} Z`}
          fill="#0F172A"
          stroke="#334155"
          strokeWidth={2}
        />
        {/* Graph-paper hint on dash */}
        <G opacity={0.08} stroke="#F8FAFC" strokeWidth={0.5}>
          {Array.from({ length: 10 }).map((_, i) => (
            <Line
              key={`dh-${i}`}
              x1={0}
              y1={height * (0.6 + i * 0.04)}
              x2={width}
              y2={height * (0.6 + i * 0.04)}
            />
          ))}
        </G>

        {/* ---- Left mirror ---- */}
        {leftMirror ? (
          <G transform={`translate(${width * 0.06} ${height * 0.08})`}>
            <Rect x={0} y={0} width={60} height={34} rx={6} fill="#1E293B" stroke="#F3F4F6" strokeWidth={2} />
            {/* Tiny rival dot inside the mirror */}
            <Circle cx={20} cy={18} r={3} fill="#EF4444" />
            <Circle cx={38} cy={14} r={2} fill="#F59E0B" />
          </G>
        ) : (
          <G transform={`translate(${width * 0.06} ${height * 0.08})`}>
            {/* Broken mirror stub */}
            <Line x1={0} y1={17} x2={28} y2={17} stroke="#F3F4F6" strokeWidth={2} strokeDasharray="4 3" />
          </G>
        )}

        {/* ---- Right mirror ---- */}
        {rightMirror ? (
          <G transform={`translate(${width - width * 0.06 - 60} ${height * 0.08})`}>
            <Rect x={0} y={0} width={60} height={34} rx={6} fill="#1E293B" stroke="#F3F4F6" strokeWidth={2} />
            <Circle cx={40} cy={20} r={3} fill="#EF4444" />
          </G>
        ) : (
          <G transform={`translate(${width - width * 0.06 - 60} ${height * 0.08})`}>
            <Line x1={0} y1={17} x2={28} y2={17} stroke="#F3F4F6" strokeWidth={2} strokeDasharray="4 3" />
          </G>
        )}

        {/* ---- Central rear-view mirror ---- */}
        <G transform={`translate(${width * 0.5 - 50} ${height * 0.05})`}>
          <Rect x={0} y={0} width={100} height={26} rx={4} fill="#1E293B" stroke="#F3F4F6" strokeWidth={2} />
          <Circle cx={40} cy={13} r={3} fill="#EF4444" />
          <Circle cx={70} cy={13} r={3} fill="#F59E0B" />
        </G>

        {/* ---- Speed gauge (left) ---- */}
        <G transform={`translate(${width * 0.18} ${height * 0.72})`}>
          <Circle r={38} fill="#1F2937" stroke="#F3F4F6" strokeWidth={2} />
          <Circle r={32} fill="none" stroke="#38BDF8" strokeWidth={1} strokeDasharray="3 3" />
          {/* needle */}
          <G transform={`rotate(${speedAngle})`}>
            <Line x1={0} y1={0} x2={0} y2={-30} stroke="#EF4444" strokeWidth={3} />
          </G>
          <Circle r={4} fill="#F3F4F6" />
        </G>

        {/* ---- RPM gauge (right) ---- */}
        <G transform={`translate(${width * 0.82} ${height * 0.72})`}>
          <Circle r={38} fill="#1F2937" stroke="#F3F4F6" strokeWidth={2} />
          <Circle r={32} fill="none" stroke="#FBBF24" strokeWidth={1} strokeDasharray="3 3" />
          <G transform={`rotate(${rpmAngle})`}>
            <Line x1={0} y1={0} x2={0} y2={-30} stroke="#FBBF24" strokeWidth={3} />
          </G>
          <Circle r={4} fill="#F3F4F6" />
        </G>

        {/* ---- Steering wheel (centre, rotates with bank) ---- */}
        <G
          transform={`translate(${width * 0.5} ${height * 0.82}) rotate(${wheelRotate})`}
        >
          <Circle r={54} fill="#0F172A" stroke="#F3F4F6" strokeWidth={3} />
          <Circle r={40} fill="#1F2937" stroke="#F3F4F6" strokeWidth={2} />
          {/* Top flattening (F1 style) */}
          <Rect x={-30} y={-54} width={60} height={14} fill="#0F172A" stroke="#F3F4F6" strokeWidth={2} />
          {/* Spokes */}
          <Line x1={-40} y1={0} x2={40} y2={0} stroke="#F3F4F6" strokeWidth={2} />
          <Line x1={0} y1={0} x2={0} y2={40} stroke="#F3F4F6" strokeWidth={2} />
          {/* Centre boss */}
          <Circle r={10} fill="#DC2626" stroke="#F3F4F6" strokeWidth={2} />

          {/* ---- Gloved driver hands at 9 + 3 o'clock ---- */}
          {/* Left hand */}
          <G transform="translate(-40 0)">
            <Rect x={-16} y={-12} width={22} height={24} rx={6} fill="#52525B" stroke="#0F172A" strokeWidth={2} />
            <Line x1={-12} y1={-4} x2={2} y2={-4} stroke="#F8FAFC" strokeWidth={1.5} />
          </G>
          {/* Right hand */}
          <G transform="translate(40 0)">
            <Rect x={-6} y={-12} width={22} height={24} rx={6} fill="#52525B" stroke="#0F172A" strokeWidth={2} />
            <Line x1={-2} y1={-4} x2={12} y2={-4} stroke="#F8FAFC" strokeWidth={1.5} />
          </G>
        </G>

        {/* ---- Goggles / helmet brow at top edge of windshield ---- */}
        <G transform={`translate(${width * 0.5 - 90} ${height * 0.42})`}>
          <Path
            d="M 0 10 Q 90 -8 180 10 L 180 20 Q 90 2 0 20 Z"
            fill="#0F172A"
            opacity={0.65}
          />
          {/* Goggle lenses */}
          <Circle cx={50} cy={16} r={9} fill="#1E293B" stroke="#F8FAFC" strokeWidth={1.5} />
          <Circle cx={130} cy={16} r={9} fill="#1E293B" stroke="#F8FAFC" strokeWidth={1.5} />
          {/* Strap */}
          <Line x1={0} y1={16} x2={-10} y2={16} stroke="#0F172A" strokeWidth={2} />
          <Line x1={180} y1={16} x2={190} y2={16} stroke="#0F172A" strokeWidth={2} />
        </G>
      </Svg>

      {/* ---- Lap / warning read-outs overlaid as RN text ---- */}
      <View style={styles.lapChip}>
        <Text style={styles.lapLabel}>LAP</Text>
        <Text style={styles.lapValue}>
          {lap}
          <Text style={styles.lapTotal}>/{totalLaps}</Text>
        </Text>
      </View>
      {bestLapText ? (
        <View style={styles.bestLap}>
          <Text style={styles.bestLapLabel}>BEST LAP</Text>
          <Text style={styles.bestLapValue}>{bestLapText}</Text>
        </View>
      ) : null}
      {warning ? (
        <View style={styles.warn} testID="land-hud-warning">
          <Text style={styles.warnText}>{warning}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lapChip: {
    position: "absolute",
    top: "6%",
    alignSelf: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "rgba(15,23,42,0.8)",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#F8FAFC",
  },
  lapLabel: {
    color: "#CBD5E1",
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: "900",
    textAlign: "center",
  },
  lapValue: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.4,
    textAlign: "center",
    marginTop: -2,
  },
  lapTotal: {
    color: "#CBD5E1",
    fontSize: 11,
    fontWeight: "800",
  },
  bestLap: {
    position: "absolute",
    top: "6%",
    right: 14,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: "rgba(15,23,42,0.8)",
    borderRadius: 6,
    borderLeftWidth: 2,
    borderLeftColor: "#FBBF24",
  },
  bestLapLabel: {
    color: "#FBBF24",
    fontSize: 8,
    letterSpacing: 1,
    fontWeight: "900",
  },
  bestLapValue: {
    color: "#FEF3C7",
    fontSize: 11,
    fontWeight: "900",
  },
  warn: {
    position: "absolute",
    top: "45%",
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "rgba(127,29,29,0.9)",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#FBBF24",
    maxWidth: "75%",
  },
  warnText: {
    color: "#FEF3C7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    textAlign: "center",
  },
});
