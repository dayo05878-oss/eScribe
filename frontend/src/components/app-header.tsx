// App header — top of every tab. Shows the brand name on the left,
// a small MEE logo in the middle, and the current version chip on
// the right (the version tracks the user's paid tier).

import { StyleSheet, Text, View } from "react-native";

import { useEntitlements } from "@/src/lib/entitlements";
import { type Tier } from "@/src/lib/iap";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const TIER_VERSION: Record<Tier, string> = {
  free: "1.00",
  studio: "2.00",
  plus: "3.00",
  premium: "4.00",
};

export function AppHeader() {
  const styles = useStyles();
  const { colors } = useTheme();
  const ent = useEntitlements();
  const version = TIER_VERSION[ent.effectiveTier];

  return (
    <View style={styles.wrap} testID="app-header">
      <Text style={styles.brand} numberOfLines={1}>
        My Ebantic Editor
      </Text>

      {/* MEE zebra mark — three vertical stripes emblem */}
      <View style={styles.logo} accessibilityLabel="MEE logo">
        <View style={styles.stripesRow}>
          <View style={[styles.stripe, { backgroundColor: colors.onSurface }]} />
          <View style={[styles.stripe, { backgroundColor: colors.surface, opacity: 0.6 }]} />
          <View style={[styles.stripe, { backgroundColor: colors.onSurface }]} />
          <View style={[styles.stripe, { backgroundColor: colors.surface, opacity: 0.6 }]} />
          <View style={[styles.stripe, { backgroundColor: colors.onSurface }]} />
          <View style={[styles.stripe, { backgroundColor: colors.surface, opacity: 0.6 }]} />
        </View>
        <View style={styles.logoOverlay}>
          <Text style={styles.logoText}>MEE</Text>
        </View>
      </View>

      <Text style={styles.version} numberOfLines={1} testID="app-header-version">
        Ver. {version}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  brand: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  logo: {
    height: 26,
    minWidth: 56,
    paddingHorizontal: 6,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    position: "relative",
    overflow: "hidden",
  },
  stripe: {
    position: "absolute",
    top: 3,
    bottom: 3,
    width: 3,
    borderRadius: 1,
    opacity: 0.18,
  },
  logoText: {
    color: colors.onBrandTertiary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    zIndex: 2,
  },
  version: {
    flex: 1,
    textAlign: "right",
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
  },
}));
