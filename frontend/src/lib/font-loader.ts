// Loads a Google Font family at runtime. On native, we first download the
// .ttf to the document directory via expo-file-system (Expo Go has been
// unreliable when loading fonts directly from a remote URI). On web, we
// inject a Google Fonts <link> stylesheet.

import * as FileSystem from "expo-file-system/legacy";
import * as Font from "expo-font";
import { Platform } from "react-native";

const loaded = new Set<string>();
const inflight = new Map<string, Promise<boolean>>();

function localPathFor(family: string, url: string): string {
  const safe = family.replace(/[^A-Za-z0-9_-]/g, "_");
  const ext = url.toLowerCase().includes(".otf") ? "otf" : "ttf";
  return `${FileSystem.documentDirectory ?? ""}fonts/${safe}.${ext}`;
}

async function ensureFontDir() {
  const dir = `${FileSystem.documentDirectory ?? ""}fonts`;
  try {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
  } catch {
    // Ignore — Font.loadAsync will surface a real error if the path is bad.
  }
}

async function downloadThenLoad(family: string, url: string): Promise<boolean> {
  try {
    await ensureFontDir();
    const dest = localPathFor(family, url);
    const info = await FileSystem.getInfoAsync(dest);
    if (!info.exists) {
      const dl = await FileSystem.downloadAsync(url, dest);
      if (dl.status < 200 || dl.status >= 300) {
        console.warn("[fonts] download failed", family, dl.status);
        return false;
      }
    }
    await Font.loadAsync({ [family]: dest });
    loaded.add(family);
    return true;
  } catch (e) {
    console.warn("[fonts] failed to load", family, e);
    // Second-chance: try the direct URI method as a last resort.
    try {
      await Font.loadAsync({ [family]: { uri: url } });
      loaded.add(family);
      return true;
    } catch (e2) {
      console.warn("[fonts] direct-uri fallback also failed", family, e2);
      return false;
    }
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
  if (!ttfUrl) return false;

  const promise = downloadThenLoad(family, ttfUrl);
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
