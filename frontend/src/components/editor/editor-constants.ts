// Shared constants for the Rich Text Editor screen. Extracted from
// app/editor/[id].tsx to keep the main screen file focused on
// composition and event handling.

import type { Tier } from "@/src/lib/iap";

export const AUTOSAVE_DELAY = 800;
export const READING_THEME_KEY = "editor.reading_theme";

// Reading themes ship in 4 tier tranches that mirror the pricing story:
//   Blueprint (v1) — paper (default)
//   Author    (v2) — +sepia, blue, dark
//   Studio    (v3) — +focus, yellow, green, red
//   Carpet    (v4) — +indigo, violet, mono (black-and-white)
export type ReadingTheme =
  | "paper"
  | "sepia"
  | "focus"
  | "blue"
  | "dark"
  | "yellow"
  | "green"
  | "red"
  | "indigo"
  | "violet"
  | "mono";

// Tier the theme unlocks at. Consumers turn this into a `locked`
// boolean by comparing against the writer's effective tier.

export const READING_THEME_TIER: Record<ReadingTheme, Tier> = {
  paper: "blueprint",
  sepia: "author",
  blue: "author",
  dark: "author",
  focus: "studio",
  yellow: "studio",
  green: "studio",
  red: "studio",
  indigo: "carpet",
  violet: "carpet",
  mono: "carpet",
};

export const READING_THEMES: Record<
  ReadingTheme,
  {
    label: string;
    bg: string;
    text: string;
    muted: string;
    icon: string;
    scale: number;
    hideChrome: boolean;
  }
> = {
  paper: {
    label: "Paper",
    bg: "#FDFCF8",
    text: "#1C1C1A",
    muted: "#827F76",
    icon: "sun",
    scale: 1,
    hideChrome: false,
  },
  sepia: {
    label: "Sepia",
    bg: "#F5EBD9",
    text: "#3D2817",
    muted: "#7A6448",
    icon: "coffee",
    scale: 1,
    hideChrome: false,
  },
  focus: {
    label: "Focus",
    bg: "#FDFCF8",
    text: "#1C1C1A",
    muted: "#827F76",
    icon: "target",
    scale: 1.12,
    hideChrome: true,
  },
  // Author additions — cool, low-glare backgrounds for long sessions.
  blue: {
    label: "Blue",
    bg: "#E7EEF5",
    text: "#152238",
    muted: "#556A85",
    icon: "cloud",
    scale: 1,
    hideChrome: false,
  },
  dark: {
    label: "Dark",
    bg: "#1B1D22",
    text: "#F1EEE7",
    muted: "#9B978E",
    icon: "moon",
    scale: 1,
    hideChrome: false,
  },
  // Studio additions — brighter accents, still comfortable to read on.
  yellow: {
    label: "Yellow",
    bg: "#FDF7DC",
    text: "#3A2E00",
    muted: "#7A6A2C",
    icon: "sun",
    scale: 1,
    hideChrome: false,
  },
  green: {
    label: "Green",
    bg: "#E4EDDF",
    text: "#1B2F1A",
    muted: "#4F6E4A",
    icon: "feather",
    scale: 1,
    hideChrome: false,
  },
  red: {
    label: "Red",
    bg: "#F6E4DF",
    text: "#3A1912",
    muted: "#7F5049",
    icon: "heart",
    scale: 1,
    hideChrome: false,
  },
  // Carpet additions — rich, expressive; useful for headline writers.
  indigo: {
    label: "Indigo",
    bg: "#E2E1F1",
    text: "#1A1636",
    muted: "#4F4B78",
    icon: "aperture",
    scale: 1,
    hideChrome: false,
  },
  violet: {
    label: "Violet",
    bg: "#EDE0F1",
    text: "#2C1338",
    muted: "#6A4F79",
    icon: "hexagon",
    scale: 1,
    hideChrome: false,
  },
  mono: {
    label: "Black & White",
    bg: "#FFFFFF",
    text: "#000000",
    muted: "#555555",
    icon: "circle",
    scale: 1,
    hideChrome: false,
  },
};

// Fonts we routinely show in the in-editor font picker. Each entry maps
// the display family to the Google Fonts URL spec used to load it inside
// the RichEditor WebView.
export const FONT_CATALOG = [
  { family: "Fraunces", googleName: "Fraunces:ital,wght@0,400;0,700;1,400" },
  { family: "Merriweather", googleName: "Merriweather:ital,wght@0,400;0,700;1,400" },
  { family: "Playfair Display", googleName: "Playfair+Display:ital,wght@0,400;0,700;1,400" },
  { family: "Libre Baskerville", googleName: "Libre+Baskerville:ital,wght@0,400;0,700;1,400" },
  { family: "EB Garamond", googleName: "EB+Garamond:ital,wght@0,400;0,700;1,400" },
  { family: "Crimson Text", googleName: "Crimson+Text:ital,wght@0,400;0,700;1,400" },
  { family: "Inter", googleName: "Inter:wght@400;700" },
  { family: "Roboto", googleName: "Roboto:ital,wght@0,400;0,700;1,400" },
  { family: "Open Sans", googleName: "Open+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Lato", googleName: "Lato:ital,wght@0,400;0,700;1,400" },
  { family: "Montserrat", googleName: "Montserrat:ital,wght@0,400;0,700;1,400" },
  { family: "Nunito", googleName: "Nunito:ital,wght@0,400;0,700;1,400" },
  { family: "Poppins", googleName: "Poppins:ital,wght@0,400;0,700;1,400" },
  { family: "Work Sans", googleName: "Work+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Ubuntu", googleName: "Ubuntu:ital,wght@0,400;0,700;1,400" },
  { family: "IBM Plex Sans", googleName: "IBM+Plex+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Fira Sans", googleName: "Fira+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Raleway", googleName: "Raleway:ital,wght@0,400;0,700;1,400" },
  { family: "Karla", googleName: "Karla:ital,wght@0,400;0,700;1,400" },
  { family: "JetBrains Mono", googleName: "JetBrains+Mono:wght@400;700" },
  { family: "Fira Code", googleName: "Fira+Code:wght@400;700" },
  { family: "Space Mono", googleName: "Space+Mono:ital,wght@0,400;0,700;1,400" },
  { family: "Bitter", googleName: "Bitter:ital,wght@0,400;0,700;1,400" },
  { family: "Oswald", googleName: "Oswald:wght@400;700" },
  { family: "Bebas Neue", googleName: "Bebas+Neue" },
  { family: "Abril Fatface", googleName: "Abril+Fatface" },
  { family: "Cormorant Garamond", googleName: "Cormorant+Garamond:ital,wght@0,400;0,700;1,400" },
  { family: "Caveat", googleName: "Caveat:wght@400;700" },
  { family: "Dancing Script", googleName: "Dancing+Script:wght@400;700" },
];

export function googleFontCssUrl(family: string): string {
  const found = FONT_CATALOG.find((f) => f.family === family);
  const spec = found?.googleName ?? family.replace(/\s+/g, "+");
  return `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
}
