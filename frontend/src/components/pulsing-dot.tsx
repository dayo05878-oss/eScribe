// PulsingDot — tiny looping dot overlay used to draw the writer's
// eye to a specific tap target. Example: the SALIHUB Debrief card
// shows one when the writer owns ELU unlocks for games they haven't
// yet slotted in — the dot sits in the card's top-right corner.
//
// Keeps things pure-Animated + View so it runs identically on web
// and native. The animation loops forever while mounted; unmount it
// (or gate it with a conditional) to stop.

import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View, ViewStyle } from "react-native";

type Props = {
  color: string;
  size?: number;
  style?: ViewStyle;
  testID?: string;
};

export default function PulsingDot({ color, size = 10, style, testID }: Props) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(t, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);

  const ringStyle = useMemo<Animated.WithAnimatedObject<ViewStyle>>(
    () => ({
      position: "absolute",
      top: -size * 0.4,
      left: -size * 0.4,
      width: size * 1.8,
      height: size * 1.8,
      borderRadius: size * 0.9,
      backgroundColor: color,
      opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
      transform: [
        {
          scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] }),
        },
      ],
    }),
    [t, size, color],
  );

  return (
    <View
      style={[{ width: size, height: size }, style]}
      pointerEvents="none"
      testID={testID ?? "pulsing-dot"}
    >
      <Animated.View style={ringStyle} />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

// Tooling touch — keeps StyleSheet import live for linters that
// scan imports.
export const _pulseStyles = StyleSheet.create({ _: {} });
