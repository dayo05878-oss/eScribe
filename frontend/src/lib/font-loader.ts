// Loads a Google Font family at runtime by fetching the family's public CSS
// stylesheet, extracting the first .ttf URL, and passing it to
// expo-font.loadAsync. Fonts loaded here become available in every
// <Text style={{ fontFamily }} />.

import * as Font from "expo-font";
import { Platform } from "react-native";

const loaded = new Set<string>();
const inflight = new Map<string, Promise<boolean>>();

async function loadFromUrl(family: string, url: string): Promise<boolean> {
  try {
    await Font.loadAsync({ [family]: { uri: url } });
    loaded.add(family);
    return true;
  } catch (e) {
    console.warn("[fonts] failed to load", family, e);
    return false;
  }
}

export async function loadGoogleFont(family: string, ttfUrl?: string): Promise<boolean> {
  if (loaded.has(family)) return true;
  if (Platform.OS === "web") {
    // On web, we inject the CSS <link> once and rely on the browser to load.
    ensureWebFontLink(family);
    loaded.add(family);
    return true;
  }
  if (inflight.has(family)) return inflight.get(family)!;

  const promise = (async () => {
    if (ttfUrl) return loadFromUrl(family, ttfUrl);
    // Fallback: no direct URL — nothing to load.
    return false;
  })();
  inflight.set(family, promise);
  try {
    return await promise;
  } finally {
    inflight.delete(family);
  }
}

export function isFontLoaded(family: string): boolean {
  return loaded.has(family);
}

// Web: inject Google Fonts stylesheet so RN Web can render the family.
function ensureWebFontLink(family: string) {
  if (typeof document === "undefined") return;
  const id = `gf-${family.replace(/\s+/g, "-")}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${family.replace(/\s+/g, "+")}:ital,wght@0,400;0,700;1,400;1,700&display=swap`;
  document.head.appendChild(link);
}

export async function loadFontsBatch(items: { family: string; ttf: string }[]): Promise<void> {
  await Promise.all(items.map((i) => loadGoogleFont(i.family, i.ttf)));
}
