// Dead-simple in-app toast. We don't pull in a dependency because
// our needs are tiny: one line of text, auto-dismiss, optional "tap
// to copy / share" affordance. Rendered as an absolute-positioned
// pill near the top of the editor so it floats above the toolbar
// without covering the current paragraph.
//
// Visibility is driven by a `message` prop that resets a fade+slide
// animation whenever it changes. Pass `null` or an empty string to
// hide. The pill auto-fades after `durationMs` (default 3200 ms).
//
// A `trailing` node lets callers tack on a small action — the file
// path toast uses it for a "Copy" button.

import { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";

import { makeStyles, useTheme } from "@/src/theme";

type Props = {
  message: string | null;
  onDismiss?: () => void;
  durationMs?: number;
  topInset?: number;
  trailing?: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
};

export function Toast({
  message,
  onDismiss,
  durationMs = 3200,
  topInset = 0,
  trailing,
  style,
  testID,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;

  useEffect(() => {
    if (!message) return;
    // On web the native animated module isn't wired in RN-Web, so
    // forcing useNativeDriver=true just logs a warning and silently
    // falls back. We opt in only on iOS/Android.
    const useNative = Platform.OS !== "web";
    opacity.setValue(0);
    translateY.setValue(-12);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
    ]).start();

    const t = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(translateY, {
          toValue: -12,
          duration: 240,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]).start(() => onDismiss?.());
    }, durationMs);
    return () => clearTimeout(t);
  }, [message, durationMs, onDismiss, opacity, translateY]);

  if (!message) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { top: topInset + 56, opacity, transform: [{ translateY }] },
        style,
      ]}
      testID={testID ?? "app-toast"}
    >
      <View style={styles.pill}>
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
        <TouchableOpacity
          onPress={onDismiss}
          hitSlop={8}
          style={styles.closeBtn}
          testID="app-toast-close"
        >
          <Text style={{ color: colors.onSurface, fontSize: 16 }}>×</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
    zIndex: 1000,
  },
  pill: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: {
    color: colors.onSurface,
    fontSize: 13,
    flexShrink: 1,
    fontWeight: "600",
  },
  trailing: {
    flexDirection: "row",
    alignItems: "center",
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
}));

// Keep StyleSheet import happy for tooling that scans this file.
export const _toastStyles = StyleSheet.create({ _: {} });
