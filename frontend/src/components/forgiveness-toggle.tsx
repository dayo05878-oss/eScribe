// Forgiveness toggle — shared UI for both the SALIHUB hub (global
// mode) and each game's own start screen (per-game override).
// -----------------------------------------------------------------
// Visual: a two-cell pill. Left cell = "High (3 lives)", right =
// "Low (1 life)". The active cell carries the accent colour; the
// inactive one is muted. When the global view is "mixed" neither
// cell reads as selected — a tiny inline chip explains why.
//
// Props:
//   • mode       — "high" | "low" | "mixed"
//   • onChange   — called with the chosen mode when tapped
//   • accent     — accent colour (game accent or the brand primary
//                  for the global hub variant)
//   • compact    — slims padding for the per-game row where space
//                  is tight next to the Play button
//
// Kept framework-light on purpose so it slots into any screen
// without needing extra context providers.

import Feather from "@react-native-vector-icons/feather";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useT } from "@/src/i18n";
import type { ForgivenessMode } from "@/src/lib/forgiveness";
import { colors } from "@/src/theme";

type Props = {
  mode: ForgivenessMode | "mixed";
  onChange: (m: ForgivenessMode) => void;
  accent?: string;
  compact?: boolean;
  // Optional hint line rendered under the pill; keeps copy local
  // to the surface that uses the toggle (hub vs per-game screen).
  hint?: string;
  testID?: string;
};

export default function ForgivenessToggle({
  mode,
  onChange,
  accent = colors.brandPrimary,
  compact = false,
  hint,
  testID = "forgiveness-toggle",
}: Props) {
  const t = useT();
  const isHigh = mode === "high";
  const isLow = mode === "low";
  const isMixed = mode === "mixed";

  return (
    <View style={styles.wrap} testID={testID}>
      <View
        style={[
          styles.pill,
          compact && styles.pillCompact,
          { borderColor: accent },
        ]}
      >
        <Pressable
          onPress={() => onChange("high")}
          style={({ pressed }) => [
            styles.cell,
            compact && styles.cellCompact,
            isHigh && { backgroundColor: accent },
            { opacity: pressed ? 0.8 : 1 },
          ]}
          testID={`${testID}-high`}
          accessibilityRole="button"
          accessibilityState={{ selected: isHigh }}
          accessibilityLabel={t("forgiveness.a11yHigh")}
        >
          <Feather
            name="heart"
            size={compact ? 11 : 12}
            color={isHigh ? "#fff" : accent}
          />
          <Text
            style={[
              styles.cellLabel,
              compact && styles.cellLabelCompact,
              { color: isHigh ? "#fff" : accent },
            ]}
          >
            {t("forgiveness.high")}
          </Text>
        </Pressable>
        <View style={[styles.sep, { backgroundColor: accent }]} />
        <Pressable
          onPress={() => onChange("low")}
          style={({ pressed }) => [
            styles.cell,
            compact && styles.cellCompact,
            isLow && { backgroundColor: accent },
            { opacity: pressed ? 0.8 : 1 },
          ]}
          testID={`${testID}-low`}
          accessibilityRole="button"
          accessibilityState={{ selected: isLow }}
          accessibilityLabel={t("forgiveness.a11yLow")}
        >
          <Feather
            name="zap"
            size={compact ? 11 : 12}
            color={isLow ? "#fff" : accent}
          />
          <Text
            style={[
              styles.cellLabel,
              compact && styles.cellLabelCompact,
              { color: isLow ? "#fff" : accent },
            ]}
          >
            {t("forgiveness.low")}
          </Text>
        </Pressable>
      </View>

      {isMixed ? (
        <View style={styles.mixedChip} testID={`${testID}-mixed-chip`}>
          <Feather name="shuffle" size={10} color={colors.muted} />
          <Text style={styles.mixedChipText}>
            {t("forgiveness.mixed")}
          </Text>
        </View>
      ) : null}

      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  pill: {
    flexDirection: "row",
    borderWidth: 1.5,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  pillCompact: {
    borderWidth: 1,
  },
  cell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  cellCompact: {
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  sep: {
    width: 1,
    opacity: 0.35,
  },
  cellLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  cellLabelCompact: {
    fontSize: 11,
  },
  mixedChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mixedChipText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  hint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 15,
    fontStyle: "italic",
  },
});
