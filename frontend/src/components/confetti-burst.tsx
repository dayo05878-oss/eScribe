// ConfettiBurst — brief, SVG-free, one-shot confetti shower.
// -----------------------------------------------------------------
// Rendered as an absolute overlay above the screen content. On
// mount it spawns `count` rectangular "paper" particles, each with
// randomized horizontal drift, fall distance, rotation, scale, and
// color drawn from the `colors` prop. Everything is driven by a
// single Animated.Value (0 → 1) so the whole burst runs on one
// timer and `useNativeDriver: true` works on native.
//
// Usage:
//   {showConfetti ? (
//     <ConfettiBurst
//       colors={[game.accent, "#fff", "#f8d35a"]}
//       onComplete={() => setShowConfetti(false)}
//     />
//   ) : null}
//
// Design notes:
//   • No native-module dependency (pure Animated + View). Works
//     identically on web and Expo Go.
//   • Particles live inside a `pointerEvents="none"` wrapper so
//     the burst never steals taps from the result card below.
//   • One-shot: pass `onComplete` to clear your parent state when
//     the animation ends.

import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, useWindowDimensions } from "react-native";

export type ConfettiBurstProps = {
  // Hex colors cycled across the particles. 2-4 colors reads best.
  colors: string[];
  // Default 40. Keep <= 60 for smooth web animation.
  count?: number;
  // Total burst duration in ms. Default 1600.
  duration?: number;
  // Called once the burst animation resolves.
  onComplete?: () => void;
  // Optional testID for test harnesses.
  testID?: string;
};

type Particle = {
  color: string;
  startX: number;    // 0..1 fraction of viewport width
  endX: number;      // 0..1 fraction of viewport width
  startY: number;    // px from top (usually negative — above screen)
  endY: number;      // px from top (bottom of fall)
  size: number;      // square side in px
  rotStart: number;  // deg
  rotTurns: number;  // how many full turns during the fall
  shape: "square" | "rect";
  delay: number;     // 0..1 fraction of total duration
};

export default function ConfettiBurst({
  colors,
  count = 40,
  duration = 1600,
  onComplete,
  testID,
}: ConfettiBurstProps) {
  const { width, height } = useWindowDimensions();
  const t = useRef(new Animated.Value(0)).current;

  // Spawn particles once per mount. Deterministic within a render
  // via useMemo so we don't re-roll on every frame.
  const particles = useMemo<Particle[]>(() => {
    const out: Particle[] = [];
    for (let i = 0; i < count; i += 1) {
      const color = colors[i % Math.max(1, colors.length)] ?? "#f0a";
      const startX = 0.35 + Math.random() * 0.3; // emit from upper centre
      const endX = Math.random(); // land anywhere across the width
      const startY = -30 - Math.random() * 60;
      const endY = height * (0.55 + Math.random() * 0.35);
      const size = 6 + Math.random() * 8;
      const rotStart = Math.random() * 360;
      const rotTurns = 1 + Math.random() * 3;
      const shape: "square" | "rect" = Math.random() > 0.5 ? "square" : "rect";
      const delay = Math.random() * 0.15;
      out.push({
        color,
        startX,
        endX,
        startY,
        endY,
        size,
        rotStart,
        rotTurns,
        shape,
        delay,
      });
    }
    return out;
  }, [colors, count, height]);

  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && onComplete) onComplete();
    });
  }, [t, duration, onComplete]);

  return (
    <Animated.View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      testID={testID}
    >
      {particles.map((p, i) => {
        // Each particle's local progress accounts for its stagger:
        // p.delay in 0..0.15, so its effective t is (t - delay) /
        // (1 - delay), clamped to [0, 1].
        const localProgress = t.interpolate({
          inputRange: [p.delay, 1],
          outputRange: [0, 1],
          extrapolate: "clamp",
        });
        const translateX = localProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [p.startX * width, p.endX * width],
        });
        const translateY = localProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [p.startY, p.endY],
        });
        const rotate = localProgress.interpolate({
          inputRange: [0, 1],
          outputRange: [`${p.rotStart}deg`, `${p.rotStart + p.rotTurns * 360}deg`],
        });
        // Fade in fast, hold, fade out in the last 20%.
        const opacity = localProgress.interpolate({
          inputRange: [0, 0.08, 0.8, 1],
          outputRange: [0, 1, 1, 0],
        });
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: p.shape === "square" ? p.size : p.size * 1.6,
              height: p.size,
              backgroundColor: p.color,
              borderRadius: p.shape === "square" ? 1 : 2,
              opacity,
              transform: [{ translateX }, { translateY }, { rotate }],
            }}
          />
        );
      })}
    </Animated.View>
  );
}
