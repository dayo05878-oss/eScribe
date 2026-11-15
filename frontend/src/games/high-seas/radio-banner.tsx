// High Seas — Radio chatter banner.
// -----------------------------------------------------------------
// Shows a single-line radio transmission from one of the named
// rivals (Ming, Singh, King) when they get passed or passing
// happens, blind-spot warnings on L10, and taunts on L11. The
// banner auto-dismisses after ~2s and is pure presentation — the
// parent decides WHO is speaking and WHAT line.

import { StyleSheet, Text, View } from "react-native";

export type RadioFromColor = string;

type Props = {
  from: string;          // "MING", "SINGH", "KING"
  line: string;          // short radio line
  color: RadioFromColor; // accent colour tied to the rival
};

export default function RadioBanner({ from, line, color }: Props) {
  return (
    <View
      style={[styles.wrap, { borderLeftColor: color }]}
      pointerEvents="none"
      testID="hs-radio"
    >
      <View style={styles.row}>
        <View style={[styles.chip, { backgroundColor: color }]}>
          <Text style={styles.chipText}>{from}</Text>
        </View>
        <Text style={styles.line} numberOfLines={2}>
          {line}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 96,
    left: 14,
    maxWidth: 320,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: "rgba(2,6,23,0.92)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#0F766E",
    borderLeftWidth: 4,
    zIndex: 26,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    minWidth: 48,
    alignItems: "center",
  },
  chipText: {
    color: "#0F172A",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  line: {
    flex: 1,
    color: "#F0FDFA",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
    lineHeight: 15,
  },
});
