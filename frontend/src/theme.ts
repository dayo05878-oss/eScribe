// FreeType Document Editor — light-only editorial theme.
// Values are filled from /app/design_guidelines.json ("3 Editorial Mobile LIGHT").
// Every key from the design guidelines lives here; components never write hex.

import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";

export type ColorScheme = "light" | "dark";

const light = {
  // Surfaces
  surface: "#FDFCF8",
  onSurface: "#1C1C1A",
  surfaceSecondary: "#F5F4EE",
  onSurfaceSecondary: "#3A3935",
  surfaceTertiary: "#EBE9E2",
  onSurfaceTertiary: "#4D4B46",
  surfaceInverse: "#1C1C1A",
  onSurfaceInverse: "#FDFCF8",
  muted: "#827F76",

  // Brand
  brand: "#A44D33",
  onBrand: "#FFFFFF",
  brandPrimary: "#A44D33",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#C26347",
  onBrandSecondary: "#FFFFFF",
  brandTertiary: "#EFE0D9",
  onBrandTertiary: "#863C26",

  // Status
  success: "#3E6649",
  onSuccess: "#FFFFFF",
  warning: "#B8823A",
  onWarning: "#FFFFFF",
  error: "#963B34",
  onError: "#FFFFFF",
  info: "#466073",
  onInfo: "#FFFFFF",

  // Lines
  border: "#E5E3DB",
  borderStrong: "#C9C7BE",
  divider: "#E5E3DB",
};

export type ThemeColors = typeof light;

export const defaultScheme = "light" satisfies ColorScheme;

export const themes: { light: ThemeColors; dark?: ThemeColors } = { light };

export function setColorScheme(scheme: ColorScheme | null) {
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

setColorScheme?.(themes.dark ? null : defaultScheme);

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const scheme: ColorScheme = system && themes[system] ? system : defaultScheme;
  return { scheme, colors: themes[scheme] ?? themes.light };
}

export function makeStyles<T extends StyleSheet.NamedStyles<T> | StyleSheet.NamedStyles<any>>(
  factory: (colors: ThemeColors) => T & StyleSheet.NamedStyles<any>,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}

export const colors = light;

// Design spacing scale (from design_guidelines.json).
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 0,
  md: 4,
  lg: 8,
  pill: 999,
} as const;
