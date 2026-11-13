// App header — top of every tab. Shows the brand name on the left,
// the MEE logo in the middle, and the current version chip on the
// right. On tier upgrade the version chip briefly pulses so the bump
// feels rewarding.

import Feather from "@react-native-vector-icons/feather";
import { useNavigation, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { useEntitlements } from "@/src/lib/entitlements";
import { goForward, markBack, useCanGoForward } from "@/src/lib/nav-history";
import { readSecurity } from "@/src/lib/security";
import { tierRank, tierVersion } from "@/src/lib/tier";
import { makeStyles, spacing, useTheme } from "@/src/theme";

export function AppHeader() {
  const styles = useStyles();
  const { colors } = useTheme();
  const ent = useEntitlements();
  const router = useRouter();
  const nav = useNavigation();
  const canGoBack = typeof (nav as any)?.canGoBack === "function" ? (nav as any).canGoBack() : false;
  const canGoForward = useCanGoForward();
  // Strip the leading "v" — the header renders "Ver. 1.00" not "Ver. v1.00".
  const version = tierVersion(ent.effectiveTier).replace(/^v/, "");

  // Bump animation on tier upgrade: scale up + colour flash for ~1.6s.
  const scale = useRef(new Animated.Value(1)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const prevRank = useRef<number>(tierRank(ent.effectiveTier));
  const [showConfetti, setShowConfetti] = useState(false);
  const [lockArmed, setLockArmed] = useState(false);

  // Refresh the security state whenever the header remounts (each tab
  // switch triggers a fresh AppHeader). Cheap SecureStore reads.
  useEffect(() => {
    let alive = true;
    (async () => {
      const cfg = await readSecurity();
      if (alive) setLockArmed(cfg.mode !== "none");
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const nextRank = tierRank(ent.effectiveTier);
    if (nextRank > prevRank.current) {
      // JS driver on web — RN-Web has no RCTAnimation so the native
      // driver falls back with a warning.
      const useNative = Platform.OS !== "web";
      setShowConfetti(true);
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scale, {
            toValue: 1.35,
            duration: 220,
            useNativeDriver: useNative,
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
            useNativeDriver: useNative,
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
          if (canGoBack) {
            markBack();
            router.back();
          } else {
            router.push("/start" as any);
          }
        }}
        hitSlop={10}
        style={styles.backBtn}
        accessibilityLabel="Go back"
        testID="app-header-back"
      >
        <Feather name={canGoBack ? "arrow-left" : "home"} size={18} color={colors.onSurface} />
      </TouchableOpacity>
      <Text style={styles.brand} numberOfLines={1}>
        My eScribe Engine™
      </Text>

      {/* Tapping the MEE logo returns to /start from anywhere in
          the tabs — a persistent affordance for writers who don't
          want to open Settings just to reach the branded landing.
          Long-press is reserved for the Environment tab's icon
          rotate action; a normal tap is safe. */}
      <TouchableOpacity
        onPress={() => router.push("/start" as any)}
        hitSlop={8}
        accessibilityLabel="Return to Start"
        testID="app-header-logo"
      >
        <LogoWithTm
          width={110}
          height={28}
          scale="sm"
          style={styles.logo}
        />
      </TouchableOpacity>

      <View style={styles.versionWrap}>
        {lockArmed ? (
          <View style={styles.lockChip} testID="app-header-lock-chip">
            <Feather name="lock" size={10} color={colors.brandPrimary} />
          </View>
        ) : null}
        {/* Nest the two animated layers to avoid Android's
            "JS animation on a node already moved to native" crash.
            The outer view runs the scale on the native driver
            (transforms are natively supported); the inner view runs
            the colour flash on the JS driver (colours can't be
            natively interpolated). Keeping the drivers on separate
            Animated nodes lets both run simultaneously. */}
        <Animated.View
          style={{ transform: [{ scale }] }}
          testID="app-header-version-chip"
        >
          <Animated.View
            style={[styles.versionChip, { backgroundColor: flashBg }]}
          >
            <Animated.Text
              style={[styles.versionText, { color: flashText }]}
              numberOfLines={1}
              testID="app-header-version"
            >
              Ver. {version}
            </Animated.Text>
          </Animated.View>
        </Animated.View>
        {showConfetti ? (
          <View style={[styles.confetti, styles.confettiNoTouch]}>
            <Text style={styles.confettiText}>🎉</Text>
          </View>
        ) : null}
        {/* Forward arrow — only takes a tap when the writer has just
            pressed Back (so there is somewhere to send them). Rendered
            disabled otherwise so the slot is predictable visually. */}
        <TouchableOpacity
          onPress={() => {
            if (canGoForward) goForward();
          }}
          disabled={!canGoForward}
          hitSlop={10}
          style={[styles.fwdBtn, !canGoForward && styles.fwdBtnDisabled]}
          accessibilityLabel="Go forward"
          accessibilityState={{ disabled: !canGoForward }}
          testID="app-header-forward"
        >
          <Feather
            name="arrow-right"
            size={18}
            color={canGoForward ? colors.onSurface : colors.muted}
          />
        </TouchableOpacity>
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
  fwdBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
    marginLeft: 6,
  },
  fwdBtnDisabled: {
    opacity: 0.35,
  },
  logo: {
    width: 110,
    height: 28,
  },
  versionWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    position: "relative",
  },
  lockChip: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.brandTertiary,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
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
