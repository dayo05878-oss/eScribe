// Wizard progress banner shown at the top of Documents / Environment /
// Fonts tabs. Visually communicates the 1 → 2 → 3 → Go flow.

import Feather from "@react-native-vector-icons/feather";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { makeStyles, spacing, useTheme } from "@/src/theme";

export type WizardStep = 1 | 2 | 3;

const STEPS: {
  step: WizardStep;
  label: string;
  route: "/(tabs)" | "/(tabs)/environment" | "/(tabs)/fonts";
}[] = [
  { step: 1, label: "Documents", route: "/(tabs)" },
  { step: 2, label: "Environment", route: "/(tabs)/environment" },
  { step: 3, label: "Fonts", route: "/(tabs)/fonts" },
];

export function WizardBanner({ current }: { current: WizardStep }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <View style={styles.wrap} testID={`wizard-banner-step-${current}`}>
      {STEPS.map((s, i) => {
        const done = s.step < current;
        const active = s.step === current;
        return (
          <View key={s.step} style={styles.stepGroup}>
            <TouchableOpacity
              onPress={() => router.push(s.route as any)}
              style={styles.stepBtn}
              hitSlop={4}
              testID={`wizard-step-${s.step}`}
            >
              <View
                style={[
                  styles.badge,
                  active && styles.badgeActive,
                  done && styles.badgeDone,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    (active || done) && styles.badgeTextActive,
                  ]}
                >
                  {s.step}
                </Text>
              </View>
              <Text
                style={[styles.label, active && styles.labelActive]}
                numberOfLines={1}
              >
                {s.label}
              </Text>
            </TouchableOpacity>
            {i < STEPS.length - 1 ? (
              <Feather name="chevron-right" size={13} color={colors.muted} />
            ) : null}
          </View>
        );
      })}
      <Feather name="chevron-right" size={13} color={colors.muted} />
      <View style={styles.goPill}>
        <Text style={styles.goPillText}>Go</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
    backgroundColor: colors.surfaceSecondary,
    flexWrap: "wrap",
  },
  stepGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  stepBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 2,
  },
  badge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  badgeActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  badgeDone: {
    backgroundColor: colors.brandTertiary,
    borderColor: colors.brandTertiary,
  },
  badgeText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
  },
  badgeTextActive: { color: colors.onBrandPrimary },
  label: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  labelActive: { color: colors.onSurface },
  goPill: {
    paddingHorizontal: 10,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  goPillText: {
    color: colors.onBrandPrimary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
}));
