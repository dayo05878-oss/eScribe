// Space — cockpit interior frame.
// -----------------------------------------------------------------
// First-person canopy you look *through* while playing. The actual
// gameplay (stars, sprites, ship reticle) renders behind this SVG;
// here we only draw:
//   • the curved canopy frame + struts
//   • the lower dashboard (gauges + throttle lamp + bobblehead)
//   • personal touches (polaroid, mug ring, sticky note)
//
// Everything is pointerEvents-none so the sliders behind the
// console wrapper still catch gestures.

import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text as RNText, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

export type CockpitProps = {
  width: number;
  height: number;
  // 0..1 → drives the throttle-lamp brightness
  throttle: number;
  // 0..1 → pulses the oxygen lamp (used from L5 onward)
  oxygenAlarm?: number;
  // When the player hits the floor, we flash the lamp for a sec.
  throttleStuck?: boolean;
};

export default function Cockpit({
  width,
  height,
  throttle,
  oxygenAlarm = 0,
  throttleStuck = false,
}: CockpitProps) {
  // Gentle bobblehead sway — driven by a free-running Animated.
  const bobble = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobble, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: false,
        }),
        Animated.timing(bobble, {
          toValue: -1,
          duration: 2200,
          useNativeDriver: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bobble]);

  // Flash lamp for the stuck-throttle alert.
  const stuckAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!throttleStuck) return;
    Animated.sequence([
      Animated.timing(stuckAnim, {
        toValue: 1,
        duration: 80,
        useNativeDriver: false,
      }),
      Animated.timing(stuckAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: false,
      }),
    ]).start();
  }, [throttleStuck, stuckAnim]);

  const dashH = Math.min(84, height * 0.24);
  const dashY = height - dashH;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      testID="space-cockpit"
    >
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="dash" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2A2419" />
            <Stop offset="1" stopColor="#0F0C07" />
          </LinearGradient>
          <LinearGradient id="frame" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#D8CFB8" />
            <Stop offset="1" stopColor="#8E8575" />
          </LinearGradient>
          <LinearGradient id="throttle-lamp" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FDE68A" />
            <Stop offset="1" stopColor="#F97316" />
          </LinearGradient>
        </Defs>

        {/* Canopy frame — a soft arch across the top */}
        <Path
          d={`M 0 ${dashY}
              L 0 60
              Q ${width / 2} -18, ${width} 60
              L ${width} ${dashY}`}
          fill="none"
        />
        {/* Side pillars */}
        <Rect x={0} y={0} width={14} height={dashY} fill="url(#frame)" opacity={0.95} />
        <Rect x={width - 14} y={0} width={14} height={dashY} fill="url(#frame)" opacity={0.95} />
        {/* Top arch (double stroke so it reads curved) */}
        <Path
          d={`M 0 60 Q ${width / 2} -18, ${width} 60`}
          stroke="url(#frame)"
          strokeWidth={14}
          fill="none"
        />
        <Path
          d={`M 10 62 Q ${width / 2} -6, ${width - 10} 62`}
          stroke="#2B261A"
          strokeWidth={1.2}
          fill="none"
          opacity={0.7}
        />

        {/* Center strut */}
        <Rect x={width / 2 - 2} y={2} width={4} height={48} fill="url(#frame)" opacity={0.9} />

        {/* Dashboard base */}
        <Rect x={0} y={dashY} width={width} height={dashH} fill="url(#dash)" />
        {/* Dashboard upper rim */}
        <Rect x={0} y={dashY} width={width} height={2} fill="#D8CFB8" opacity={0.9} />
        <Rect x={0} y={dashY + 2} width={width} height={1} fill="#2B261A" opacity={0.9} />

        {/* --- Left cluster: gauges ---------------------------------- */}
        {/* Altitude gauge */}
        <Circle cx={36} cy={dashY + dashH / 2} r={16} fill="#121008" stroke="#8E8575" strokeWidth={1.2} />
        <Circle cx={36} cy={dashY + dashH / 2} r={2} fill="#F5F1E8" />
        <SvgText
          x={36}
          y={dashY + dashH / 2 + 24}
          fontSize={7}
          fill="#D8CFB8"
          fontWeight="900"
          textAnchor="middle"
        >
          ALT
        </SvgText>
        {/* Oxygen gauge — pulses with alarm */}
        <Circle
          cx={78}
          cy={dashY + dashH / 2}
          r={12}
          fill="#121008"
          stroke={oxygenAlarm > 0 ? "#DC2626" : "#8E8575"}
          strokeWidth={1.3}
        />
        <Circle
          cx={78}
          cy={dashY + dashH / 2}
          r={6}
          fill={oxygenAlarm > 0 ? "#DC2626" : "#22D3EE"}
          opacity={oxygenAlarm > 0 ? 0.3 + 0.5 * oxygenAlarm : 0.75}
        />
        <SvgText
          x={78}
          y={dashY + dashH / 2 + 22}
          fontSize={7}
          fill={oxygenAlarm > 0 ? "#FCA5A5" : "#D8CFB8"}
          fontWeight="900"
          textAnchor="middle"
        >
          O₂
        </SvgText>

        {/* --- Center cluster: throttle lamp + MEE-1 nameplate ------- */}
        <Rect
          x={width / 2 - 36}
          y={dashY + 10}
          width={72}
          height={16}
          rx={3}
          fill="#121008"
          stroke="#8E8575"
          strokeWidth={1}
        />
        {/* Throttle fill bar */}
        <Rect
          x={width / 2 - 34}
          y={dashY + 12}
          width={68 * Math.max(0, Math.min(1, throttle))}
          height={12}
          rx={2}
          fill="url(#throttle-lamp)"
          opacity={0.9}
        />
        <SvgText
          x={width / 2}
          y={dashY + 42}
          fontSize={8}
          fill="#D8CFB8"
          fontWeight="900"
          textAnchor="middle"
          letterSpacing={2}
        >
          THROTTLE
        </SvgText>
        <SvgText
          x={width / 2}
          y={dashY + dashH - 8}
          fontSize={8}
          fill="#8E8575"
          fontWeight="700"
          textAnchor="middle"
          letterSpacing={3}
        >
          MEE-1 PELERIN
        </SvgText>

        {/* --- Right cluster: personal touches ---------------------- */}
        {/* Polaroid of a dog / family — a tiny rectangle with a face */}
        <G transform={`translate(${width - 92}, ${dashY + 8})`}>
          <Rect x={0} y={0} width={24} height={30} fill="#F5F1E8" stroke="#2B261A" strokeWidth={0.6} />
          <Rect x={2} y={2} width={20} height={20} fill="#9CA3AF" />
          <Circle cx={12} cy={11} r={5} fill="#F97316" />
          <Circle cx={10} cy={10} r={1} fill="#1A0944" />
          <Circle cx={14} cy={10} r={1} fill="#1A0944" />
        </G>
        {/* Sticky note — "fly safe" */}
        <G transform={`translate(${width - 62}, ${dashY + 12}) rotate(6)`}>
          <Rect x={0} y={0} width={30} height={20} fill="#FDE68A" stroke="#D97706" strokeWidth={0.5} />
          <SvgText x={4} y={9} fontSize={6} fontWeight="900" fill="#B45309">
            FLY SAFE
          </SvgText>
          <SvgText x={4} y={16} fontSize={5} fill="#B45309">
            — Sal ♥
          </SvgText>
        </G>
        {/* Coffee mug ring stain */}
        <Circle
          cx={width - 22}
          cy={dashY + dashH - 20}
          r={9}
          fill="none"
          stroke="#8B5A2B"
          strokeWidth={1.4}
          opacity={0.55}
        />
        <SvgText
          x={width - 22}
          y={dashY + dashH - 8}
          fontSize={5}
          fill="#8B5A2B"
          fontWeight="700"
          textAnchor="middle"
          opacity={0.7}
        >
          ☕
        </SvgText>
      </Svg>

      {/* Bobblehead (earth-headed) — animated separately so its sway
          doesn't force the whole SVG to re-render. */}
      <Animated.View
        style={{
          position: "absolute",
          left: 118,
          top: dashY - 8,
          width: 32,
          height: 48,
          transform: [
            {
              rotate: bobble.interpolate({
                inputRange: [-1, 1],
                outputRange: ["-8deg", "8deg"],
              }),
            },
          ],
        }}
      >
        <Svg width={32} height={48} viewBox="0 0 32 48">
          {/* body */}
          <Rect x={10} y={30} width={12} height={16} rx={3} fill="#E5E7EB" stroke="#2B261A" strokeWidth={0.6} />
          {/* spring */}
          <Rect x={14.5} y={22} width={3} height={8} fill="#8E8575" />
          {/* earth head */}
          <Circle cx={16} cy={16} r={11} fill="#1D4ED8" stroke="#0F172A" strokeWidth={0.6} />
          {/* continents — abstract blobs */}
          <Path d="M 8 14 Q 11 12, 13 14 Q 15 16, 12 18 Z" fill="#15803D" />
          <Path d="M 18 11 Q 21 12, 22 15 Q 20 17, 17 15 Z" fill="#15803D" />
          <Path d="M 15 20 Q 18 21, 20 22 Q 18 24, 14 23 Z" fill="#15803D" />
          {/* cute face */}
          <Circle cx={13.5} cy={17} r={0.9} fill="#0F172A" />
          <Circle cx={18.5} cy={17} r={0.9} fill="#0F172A" />
          <Path d="M 14 20 Q 16 22, 18 20" stroke="#0F172A" strokeWidth={0.7} fill="none" />
        </Svg>
      </Animated.View>

      {/* Stuck-throttle warning lamp — overlaid so it fades out even
          as the SVG keeps rendering the dashboard. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: dashY + 6,
          alignSelf: "center",
          width: width,
          alignItems: "center",
          opacity: stuckAnim,
        }}
      >
        <View style={styles.throttleWarn}>
          <View style={styles.throttleWarnDot} />
          <RNText style={styles.throttleWarnText}>THROTTLE FLOOR</RNText>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  throttleWarn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(220,38,38,0.85)",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  throttleWarnDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FDE68A",
  },
  throttleWarnText: {
    color: "#FDE68A",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
});
