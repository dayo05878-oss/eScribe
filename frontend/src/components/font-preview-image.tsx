// Font preview rendered as a PNG by the backend.
//
// WHY A SERVER-RENDERED IMAGE?
// On Expo Go Android, `Font.loadAsync({ uri })` is unreliable — the
// font registers but React Native's text layout engine keeps using
// the system fallback. Rather than depend on that quirk resolving
// itself in a dev/production build, we hand the typography job to
// Pillow on the backend and the device just downloads a PNG.
//
// The image is cached by the HTTP layer for 30 days so repeat views
// are instant.

import { Image, StyleSheet, View, type ImageStyle, type StyleProp } from "react-native";
import { useMemo } from "react";

import { useTheme } from "@/src/theme";

interface Props {
  family: string;
  /** Text to render. Default is the family name plus a glyph showcase. */
  text?: string;
  /** Point height of the component. Width is derived unless given. */
  height?: number;
  width?: number;
  /** On-glyph text size in points, defaults to ~height * 0.72. */
  fontSize?: number;
  /** Override foreground / background hex colors. */
  fg?: string;
  bg?: string;
  style?: StyleProp<ImageStyle>;
  testID?: string;
}

export function FontPreviewImage({
  family,
  text,
  height = 56,
  width,
  fontSize,
  fg,
  bg,
  style,
  testID,
}: Props) {
  const { colors } = useTheme();

  const displayText = text ?? `${family} — Aa Gg Qq Rr &`;
  const resolvedHeight = Math.max(32, Math.round(height));
  const resolvedWidth = Math.max(80, Math.round(width ?? 640));
  const resolvedFontSize = Math.round(fontSize ?? resolvedHeight * 0.72);
  const resolvedFg = fg ?? colors.onSurface;
  // Backend renders RGB only, so "transparent" isn't possible. We
  // default to the row's surface color so the image blends in.
  const resolvedBg = bg ?? colors.surface;

  const uri = useMemo(() => {
    const base = process.env.EXPO_PUBLIC_BACKEND_URL ?? "";
    const params = new URLSearchParams({
      family,
      text: displayText,
      size: String(resolvedFontSize),
      width: String(resolvedWidth),
      height: String(resolvedHeight),
      fg: resolvedFg,
      bg: resolvedBg,
    });
    return `${base}/api/fonts/preview.png?${params.toString()}`;
  }, [family, displayText, resolvedFontSize, resolvedWidth, resolvedHeight, resolvedFg, resolvedBg]);

  return (
    <View
      style={[{ width: resolvedWidth, height: resolvedHeight }]}
      testID={testID ?? `font-preview-${family}`}
    >
      <Image
        source={{ uri }}
        resizeMode="contain"
        style={[styles.img, { width: resolvedWidth, height: resolvedHeight }, style]}
        // Image defaults to a cached fetch — once the PNG arrives it
        // stays in the device image cache across sessions.
      />
    </View>
  );
}

const styles = StyleSheet.create({
  img: {
    backgroundColor: "transparent",
  },
});
