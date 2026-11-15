// Confetti burst — tiny celebration overlay for L12 championship win.
// -----------------------------------------------------------------
// Pure React Native Animated API — no deps. Renders ~32 colored
// squares that fall from the top of the card with a slight horizontal
// drift and a rotating wobble. The burst runs on mount for ~3.5s
// and then stays idle (final rest positions remain on screen so the
// moment lingers while the player reads the standings).

import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

const COLORS = [
  "#F59E0B", // championship gold
  "#DC2626", // soft tire red
  "#60A5FA", // wet blue
  "#22C55E", // podium green
  "#F8FAFC", // hard tire white
  "#FBBF24", // medium tire amber
  "#A855F7", // elite violet
];

const COUNT = 32;

type Piece = {
  left: number;        // 0..1 of parent width
  size: number;        // px
  color: string;
  delay: number;       // ms
  duration: number;    // ms
  drift: number;       // -1..1, horizontal drift factor
  spin: number;        // total rotation turns during fall
};

export default function ConfettiBurst({ width, height }: { width: number; height: number }) {
  const pieces = useMemo<Piece[]>(() => {
    return Array.from({ length: COUNT }, (_, i) => {
      // Deterministic-ish spread so the burst looks even.
      const r1 = Math.random();
      const r2 = Math.random();
      const r3 = Math.random();
      return {
        left: r1,
        size: 5 + Math.floor(r2 * 6),
        color: COLORS[i % COLORS.length],
        delay: Math.floor(r1 * 600),
        duration: 1800 + Math.floor(r2 * 1400),
        drift: (r3 - 0.5) * 2,
        spin: 1 + r2 * 3,
      };
    });
  }, []);

  return (
    <View
      style={[styles.wrap, { width, height }]}
      pointerEvents="none"
      testID="land-confetti"
    >
      {pieces.map((p, idx) => (
        <ConfettiPiece key={`c-${idx}`} piece={p} width={width} height={height} />
      ))}
    </View>
  );
}

function ConfettiPiece({
  piece,
  width,
  height,
}: {
  piece: Piece;
  width: number;
  height: number;
}) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(piece.delay),
      Animated.timing(t, {
        toValue: 1,
        duration: piece.duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [piece.delay, piece.duration, t]);

  const translateY = t.interpolate({
    inputRange: [0, 1],
    outputRange: [-20, height + 10],
  });
  const translateX = t.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, piece.drift * 36, piece.drift * 18],
  });
  const rotate = t.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", `${piece.spin * 360}deg`],
  });
  const opacity = t.interpolate({
    inputRange: [0, 0.08, 0.9, 1],
    outputRange: [0, 1, 1, 0.9],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        left: piece.left * (width - piece.size),
        top: 0,
        width: piece.size,
        height: piece.size,
        backgroundColor: piece.color,
        borderRadius: 1,
        transform: [{ translateY }, { translateX }, { rotate }],
        opacity,
      }}
    />
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    overflow: "hidden",
    zIndex: 30,
  },
});
