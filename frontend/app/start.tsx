// Start — the "big brand" landing screen. Same layout as the boot
// splash (large MEE wordmark, app name, tagline, version) with two
// action pills at the bottom:
//   • Home  → hops the writer to the Home wizard step (index tab)
//   • Close → tries to exit the app cleanly on native; on web falls
//             back to the previous history entry.
//
// Reachable from the Home-tab "Start or Home?" popup as well as
// directly at /start.

import Constants from "expo-constants";
import { router } from "expo-router";
import { BackHandler, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "@/src/theme";

const MEE_LOGO = require("@/assets/images/mee-logo.jpg");

export default function StartScreen() {
  const insets = useSafeAreaInsets();
  const version =
    (Constants.expoConfig?.version ??
      // @ts-expect-error Constants.manifest is loose typed on older SDKs
      Constants.manifest?.version ??
      "1.0.0") as string;

  const goHome = () => {
    router.replace("/(tabs)");
  };

  const closeApp = () => {
    if (Platform.OS === "web") {
      // The tab was opened via a link — closing programmatically is
      // blocked in most browsers, so fall back to going back one entry.
      const w: any = globalThis as any;
      if (w?.window?.close) w.window.close();
      if (w?.history?.length > 1) w.history.back();
      return;
    }
    if (Platform.OS === "android") {
      BackHandler.exitApp();
      return;
    }
    // iOS: Apple doesn't allow programmatic exit; the closest we can
    // do is push the app to the background via a Home button gesture,
    // which isn't available from JS. Best we can do here is stay put.
  };

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 24) },
      ]}
      testID="start-screen"
    >
      <View style={styles.content}>
        <View style={styles.logoBox}>
          <Image source={MEE_LOGO} style={styles.logo} resizeMode="contain" />
        </View>
        <Text style={styles.name}>My Ebantic Editor</Text>
        <Text style={styles.tagline}>Free · Open-source fonts · Offline</Text>
        <View style={styles.rule} />
        <Text style={styles.version} testID="start-version">
          Version {version}
        </Text>
      </View>

      <View style={styles.pillRow}>
        <TouchableOpacity
          style={[styles.pill, styles.pillPrimary]}
          onPress={goHome}
          testID="start-pill-home"
        >
          <Text style={styles.pillPrimaryText}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.pill, styles.pillSecondary]}
          onPress={closeApp}
          testID="start-pill-close"
        >
          <Text style={styles.pillSecondaryText}>Close</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: "#FBF6E9",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 32,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logoBox: {
    width: 220,
    height: 130,
    marginBottom: 26,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FBF6E9",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: 220, height: 130 },
  name: {
    color: colors.onSurface,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  tagline: {
    color: colors.muted,
    fontSize: 12,
    letterSpacing: 2.2,
    marginTop: 8,
    textTransform: "uppercase",
    fontWeight: "600",
    textAlign: "center",
  },
  rule: {
    width: 40,
    height: 2,
    backgroundColor: colors.brandPrimary,
    marginTop: 22,
    marginBottom: 12,
  },
  version: {
    color: colors.muted,
    fontSize: 12,
    letterSpacing: 1.6,
    fontWeight: "700",
  },
  pillRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
    maxWidth: 320,
  },
  pill: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  pillPrimary: {
    backgroundColor: colors.brandPrimary,
  },
  pillPrimaryText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  pillSecondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "transparent",
  },
  pillSecondaryText: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
