// The MEE wordmark with a "TM" superscript pinned to the top-right of
// the logo. Kept as one component so every surface renders the mark
// identically (Boot splash, Start screen, App header). Scales with the
// `size` prop — pick "sm" / "md" / "lg" or pass explicit dimensions.

import { Image, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from "react-native";

const MEE_LOGO = require("@/assets/images/mee-logo.jpg");

interface Props {
  width: number;
  height: number;
  // Optional style overrides for the wrap (positioning etc).
  style?: StyleProp<ViewStyle>;
  // Optional style overrides for the underlying <Image> — mostly used
  // to swap the border radius or explicit width/height on odd surfaces.
  imageStyle?: StyleProp<ImageStyle>;
  // "sm" is the app header (14px logo height → tiny superscript);
  // "md" is the Start / boot splash (110px+ → ~11px superscript).
  scale?: "sm" | "md";
}

export function LogoWithTm({ width, height, style, imageStyle, scale = "md" }: Props) {
  const tmFontSize = scale === "sm" ? 9 : 13;
  // Negative right / top pushes the mark OUTSIDE the logo bounds so it
  // reads as a real superscript instead of overlapping the wordmark.
  // The parent needs enough room around it — we pad the wrap below.
  const offsetX = scale === "sm" ? -6 : -14;
  const offsetY = scale === "sm" ? -6 : -10;

  return (
    <View style={[styles.wrap, { width, height }, style]}>
      <Image
        source={MEE_LOGO}
        style={[{ width, height }, imageStyle]}
        resizeMode="contain"
        accessibilityLabel="My eScribe Engine logo"
      />
      <Text
        style={[
          styles.tm,
          { fontSize: tmFontSize, right: offsetX, top: offsetY },
        ]}
        accessibilityLabel="Trademark"
      >
        TM
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  tm: {
    position: "absolute",
    color: "#1B0F02",
    fontWeight: "800",
    letterSpacing: 0.4,
    // A crisp cream halo so the superscript stays legible over any
    // background it flies past.
    textShadowColor: "rgba(251,246,233,0.95)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
});
