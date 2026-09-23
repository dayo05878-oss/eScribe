// App header — top of every tab. Shows the brand name on the left,
// the MEE logo in the middle, and the current version chip on the
// right. On tier upgrade the version chip briefly pulses so the bump
// feels rewarding.

import Feather from "@react-native-vector-icons/feather";
import { useNavigation, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useEntitlements } from "@/src/lib/entitlements";
import { type Tier } from "@/src/lib/iap";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const TIER_VERSION: Record<Tier, string> = {
  free: "1.00",
  studio: "2.00",
  plus: "3.00",
  premium: "4.00",
};

const TIER_RANK: Record<Tier, number> = { free: 0, studio: 1, plus: 2, premium: 3 };

const MEE_LOGO = require("@/assets/images/mee-logo.jpg");

export function AppHeader() {
  const styles = useStyles();
  const { colors } = useTheme();
  const ent = useEntitlements();
  const router = useRouter();
  const nav = useNavigation();
  const canGoBack = typeof (nav as any)?.canGoBack === "function" ? (nav as any).canGoBack() : false;
  const version = TIER_VERSION[ent.effectiveTier];

  // Bump animation on tier upgrade: scale up + colour flash for ~1.6s.
  const scale = useRef(new Animated.Value(1)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const prevRank = useRef<number>(TIER_RANK[ent.effectiveTier]);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    const nextRank = TIER_RANK[ent.effectiveTier];
    if (nextRank > prevRank.current) {
      setShowConfetti(true);
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 1.35,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.timing(flash, {
            toValue: 1,
            duration: 220,
            useNativeDriver: false,
          }),
        ]),
        Animated.delay(600),
        Animated.parallel([
          Animated.spring(scale, {
            toValue: 1,
            damping: 6,
            useNativeDriver: true,
          }),
          Animated.timing(flash, {
            toValue: 0,
            duration: 500,
            useNativeDriver: false,
          }),
        ]),
      ]).start(() => setShowConfetti(false));
    }
    prevRank.current = nextRank;
  }, [ent.effectiveTier, scale, flash]);

  const flashBg = flash.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(0,0,0,0)", colors.brandPrimary],
  });
  const flashText = flash.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.muted, colors.onBrandPrimary],
  });

  return (
    <View style={styles.wrap} testID="app-header">
      <TouchableOpacity
        onPress={() => {
          if (canGoBack) router.back();
          else router.push("/" as any);
        }}
        hitSlop={10}
        style={styles.backBtn}
        accessibilityLabel="Go back"
        testID="app-header-back"
      >
        <Feather name={canGoBack ? "arrow-left" : "home"} size={18} color={colors.onSurface} />
      </TouchableOpacity>
      <Text style={styles.brand} numberOfLines={1}>
        My Ebantic Editor
      </Text>

      <Image
        source={MEE_LOGO}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="MEE logo"
      />

      <View style={styles.versionWrap}>
        <Animated.View
          style={[
            styles.versionChip,
            { transform: [{ scale }], backgroundColor: flashBg },
          ]}
          testID="app-header-version-chip"
        >
          <Animated.Text
            style={[styles.versionText, { color: flashText }]}
            numberOfLines={1}
            testID="app-header-version"
          >
            Ver. {version}
          </Animated.Text>
        </Animated.View>
        {showConfetti ? (
          <View style={[styles.confetti, styles.confettiNoTouch]}>
            <Text style={styles.confettiText}>🎉</Text>
          </View>
        ) : null}
      </View>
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
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
    marginRight: 4,
  },
  logo: {
    width: 110,
    height: 28,
  },
  versionWrap: {
    flex: 1,
    alignItems: "flex-end",
    justifyContent: "center",
    position: "relative",
  },
  versionChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  versionText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  confetti: {
    position: "absolute",
    top: -12,
    right: -4,
  },
  confettiNoTouch: {
    pointerEvents: "none" as any,
  },
  confettiText: {
    fontSize: 18,
  },
}));
