// Noto script fonts — lazy loader.
// -----------------------------------------------------------------
// Bundles Noto Sans Devanagari and Noto Sans SC (Simplified Chinese)
// with the app so Hindi and Chinese profiles render crisply on every
// device. These are 215KB + ~10MB respectively so we LAZY-load them:
//
//   • Devanagari — loaded on first activation of the Hindi profile.
//   • CJK (SC)   — loaded on first activation of the Chinese profile.
//   • Latin / Cyrillic languages don't need either and never touch
//     the font loader at all.
//
// Once loaded a font stays in memory until the app is killed. The
// language-profile hook calls `ensureScriptFontForLocale(code)` on
// hydration + on `setActive(id)` so the font is ready before the
// next render that uses it.
//
// Platform notes:
//   • Native: `Font.loadAsync` resolves asset numbers via Metro's
//     require() pipeline (zero network).
//   • Web: `expo-font` synthesizes @font-face rules so react-native-
//     web can apply the family via styles.

import * as Font from "expo-font";

// Font family names that components should set in `fontFamily:`
// after the corresponding profile is active. We expose both the
// canonical family (used by default) and an array-style fallback
// chain so a line of mixed scripts still renders cleanly.
export const SCRIPT_FONT_FAMILY = {
  devanagari: "NotoSansDevanagari",
  han: "NotoSansSC",
} as const;

// Lazy require() — Metro resolves these at bundle time, but the
// JSON/binary payload is only loaded when the require is executed.
const assetFor = {
  devanagari: () =>
    require("../../assets/fonts/NotoSansDevanagari-Regular.ttf"),
  han: () => require("../../assets/fonts/NotoSansSC-Regular.ttf"),
} as const;

type ScriptKind = keyof typeof SCRIPT_FONT_FAMILY;

const loaded = new Set<ScriptKind>();
const inflight = new Map<ScriptKind, Promise<boolean>>();

async function loadScriptFont(kind: ScriptKind): Promise<boolean> {
  if (loaded.has(kind)) return true;
  const existing = inflight.get(kind);
  if (existing) return existing;

  const task = (async () => {
    try {
      const family = SCRIPT_FONT_FAMILY[kind];
      await Font.loadAsync({ [family]: assetFor[kind]() });
      loaded.add(kind);
      return true;
    } catch {
      // Non-fatal — the OS fallback font chain will still render
      // the script (just not as crisply).
      return false;
    } finally {
      inflight.delete(kind);
    }
  })();
  inflight.set(kind, task);
  return task;
}

// Map a two-letter language code to the script that needs a font.
// Returns null for Latin / Cyrillic (nothing to load).
function scriptForLocale(code: string): ScriptKind | null {
  switch (code) {
    case "hi":
      return "devanagari";
    case "zh":
      return "han";
    default:
      return null;
  }
}

// Public — called by useActiveLanguageProfile on hydrate and
// every `setActive`. Fire-and-forget; callers don't need to await.
export function ensureScriptFontForLocale(code: string): void {
  const kind = scriptForLocale(code);
  if (!kind) return;
  void loadScriptFont(kind);
}

// Public — ask whether a font is loaded (synchronous). Useful if a
// Text component wants to only apply the family after it's in.
export function isScriptFontLoaded(code: string): boolean {
  const kind = scriptForLocale(code);
  if (!kind) return true;
  return loaded.has(kind);
}
