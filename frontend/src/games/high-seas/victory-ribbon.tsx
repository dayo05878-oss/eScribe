// High Seas — Victory Ribbon.
// -----------------------------------------------------------------
// Celebratory cradle animation shown in the Race Debrief when the
// just-finished run beats the writer's previous local #1. A gentle
// side-to-side rock (hence "cradle"), a pulsing gold glow, and a
// row of sparkles that fade in a beat after the ribbon settles.
// Pure RN Animated — no reanimated dependency, no SVG, so it stays
// cheap on low-end devices and keeps the debrief card lightweight.

import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Props = {
  // When present, shown as "Previous best: 1,234" on a second line
  // so the writer sees exactly what they just beat.
  previousBest?: number | null;
};

export default function VictoryRibbon({ previousBest }: Props) {
  const rock = useRef(new Animated.Value(0)).current;      // -1..1, cradle sway
  const glow = useRef(new Animated.Value(0)).current;      // 0..1, pulse
  const sparkle = useRef(new Animated.Value(0)).current;   // 0..1, delayed fade-in

  useEffect(() => {
    // Cradle rock — slow sine-ish ping-pong, ±3deg.
    const rockLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(rock, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(rock, {
          toValue: -1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    // Gold glow pulse — faster, breathes under the ribbon.
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );

    // Sparkles join the party ~450ms late so the ribbon lands first.
    const sparkleIn = Animated.timing(sparkle, {
      toValue: 1,
      duration: 650,
      delay: 450,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });

    rockLoop.start();
    glowLoop.start();
    sparkleIn.start();
    return () => {
      rockLoop.stop();
      glowLoop.stop();
      sparkleIn.stop();
    };
  }, [rock, glow, sparkle]);

  const rotate = rock.interpolate({
    inputRange: [-1, 1],
    outputRange: ["-3deg", "3deg"],
  });
  const glowOpacity = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.85],
  });
  const sparkleOpacity = sparkle;
  const sparkleTranslate = sparkle.interpolate({
    inputRange: [0, 1],
    outputRange: [6, 0],
  });

  return (
    <View style={styles.wrap} testID="hs-victory-ribbon">
      <Animated.View
        pointerEvents="none"
        style={[styles.glow, { opacity: glowOpacity }]}
      />
      <Animated.View style={[styles.ribbon, { transform: [{ rotate }] }]}>
        <Text style={styles.trophy}>🏆</Text>
        <View style={styles.center}>
          <Text style={styles.kicker}>NEW LOCAL</Text>
          <Text style={styles.title}>#1</Text>
        </View>
        <Text style={styles.trophy}>🏆</Text>
      </Animated.View>
      <Animated.View
        style={[
          styles.sparkleRow,
          {
            opacity: sparkleOpacity,
            transform: [{ translateY: sparkleTranslate }],
          },
        ]}
      >
        <Text style={styles.sparkle}>✦</Text>
        <Text style={styles.sparkleBig}>✧</Text>
        <Text style={styles.sparkle}>✦</Text>
        <Text style={styles.sparkleBig}>✧</Text>
        <Text style={styles.sparkle}>✦</Text>
      </Animated.View>
      {previousBest != null && previousBest > 0 ? (
        <Text style={styles.prev}>
          Previous best: {previousBest.toLocaleString()}
        </Text>
      ) : (
        <Text style={styles.prev}>First time on the podium.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 4,
    marginBottom: 2,
    alignItems: "center",
    gap: 4,
  },
  glow: {
    position: "absolute",
    top: 6,
    width: "92%",
    height: 56,
    borderRadius: 999,
    backgroundColor: "#FBBF24",
    // soft shadow sits beneath the ribbon
    shadowColor: "#F59E0B",
    shadowOpacity: 0.9,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
    // Android fallback — slight bleed to simulate glow
    elevation: 6,
  },
  ribbon: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#0F172A",
    borderWidth: 2,
    borderColor: "#FBBF24",
  },
  trophy: {
    fontSize: 20,
  },
  center: {
    alignItems: "center",
  },
  kicker: {
    color: "#FDE68A",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 2.4,
  },
  title: {
    color: "#FEF3C7",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 0.4,
    lineHeight: 22,
  },
  sparkleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 2,
  },
  sparkle: {
    color: "#FBBF24",
    fontSize: 10,
  },
  sparkleBig: {
    color: "#FDE68A",
    fontSize: 14,
  },
  prev: {
    color: "#475569",
    fontSize: 11,
    fontStyle: "italic",
    marginTop: 2,
  },
});
