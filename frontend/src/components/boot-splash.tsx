// Boot splash. Shown once per app launch — displays the large MEE
// wordmark, the app name and the version pulled from expo-constants.
// Fades out after a beat so the writer sees the wizard fresh.
//
// Rendered at the ROOT layout level so it sits above the (tabs)
// navigator and hides tabs/status until the writer is ready.

import Constants from "expo-constants";
import { useEffect, useRef, useState } from "react";
import { Animated, Image, Platform, StyleSheet, Text, View } from "react-native";

import { colors } from "@/src/theme";

const MEE_LOGO = require("@/assets/images/mee-logo.jpg");

// Total time the splash is visible, including the fade. Feels punchy
// without being annoying (~1.6 s content + 0.4 s fade).
const HOLD_MS = 1600;
const FADE_MS = 400;

interface Props {
  onDone: () => void;
}

export function BootSplash({ onDone }: Props) {
  const opacity = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.92)).current;
  const [done, setDone] = useState(false);

  const version =
    (Constants.expoConfig?.version ??
      // @ts-expect-error Constants.manifest is loose typed
      Constants.manifest?.version ??
      "1.0.0") as string;

  useEffect(() => {
    // Punch the logo in immediately for a snappy feel.
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 6,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();

    // Then fade the whole overlay out after HOLD_MS, and let the parent
    // unmount us once the fade completes.
    const t = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_MS,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setDone(true);
          onDone();
        }
      });
    }, HOLD_MS);
    return () => clearTimeout(t);
  }, [onDone, opacity, logoOpacity, logoScale]);

  if (done) return null;

  return (
    <Animated.View style={[styles.wrap, { opacity }]} pointerEvents="none">
      <View style={styles.content}>
        <Animated.View
          style={[
            styles.logoBox,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <Image source={MEE_LOGO} style={styles.logo} resizeMode="contain" />
        </Animated.View>
        <Text style={styles.name}>My Ebantic Editor</Text>
        <Text style={styles.tagline}>Free · Open-source fonts · Offline</Text>
        <View style={styles.rule} />
        <Text style={styles.version} testID="boot-splash-version">
          Version {version}
        </Text>
        <Text style={styles.credit}>Brought to you by GCA</Text>
        <Text style={styles.website}>www.gcazone.com</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#FBF6E9",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
    ...(Platform.OS === "web" ? { position: "fixed" as any } : null),
  },
  content: {
    alignItems: "center",
    paddingHorizontal: 32,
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
  logo: {
    width: 220,
    height: 130,
  },
  name: {
    color: colors.onSurface,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  tagline: {
    color: colors.muted,
    fontSize: 12,
    letterSpacing: 2.2,
    marginTop: 8,
    textTransform: "uppercase",
    fontWeight: "600",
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
    fontSize: 11,
    letterSpacing: 1.6,
    fontWeight: "700",
  },
  credit: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 8,
    letterSpacing: 0.4,
  },
  website: {
    color: colors.brandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    marginTop: 3,
  },
});
