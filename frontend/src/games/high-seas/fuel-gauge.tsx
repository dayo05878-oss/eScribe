// High Seas — Fuel gauge pill.
// -----------------------------------------------------------------
// Shown only during L12 "The Long Way Back" where fuel acts as the
// clock. The fill drops with throttle use. Below 25% the pill turns
// amber; below 10% it goes red and pulses. Pure presentation — the
// parent holds the actual fuel number.

import { StyleSheet, Text, View } from "react-native";

type Props = {
  // 0..1 remaining fuel.
  fuel: number;
};

export default function FuelGauge({ fuel }: Props) {
  const pct = Math.max(0, Math.min(1, fuel));
  const critical = pct < 0.1;
  const low = pct < 0.25;
  const color = critical ? "#EF4444" : low ? "#F59E0B" : "#0F766E";
  return (
    <View style={styles.wrap} testID="hs-fuel">
      <Text style={styles.label}>FUEL</Text>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.round(pct * 100)}%`, backgroundColor: color },
          ]}
        />
      </View>
      <Text style={[styles.pct, { color }]}>{Math.round(pct * 100)}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    // Sits just below the LIVES pip chip on the top-left. This keeps
    // the FUEL pill clear of the sonar ring (top-right), the BEST LAP
    // chip (top-right), and the LAP counter (top-center). On L12 the
    // writer scans fuel ↔ sonar ↔ horizon from left to right.
    position: "absolute",
    top: 44,
    left: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(15,23,42,0.88)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CCFBF1",
    zIndex: 24,
  },
  label: {
    color: "#CCFBF1",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  track: {
    width: 70,
    height: 8,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 4,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 4,
  },
  pct: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.4,
    minWidth: 30,
    textAlign: "right",
  },
});
