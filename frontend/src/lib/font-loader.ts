// Loads a Google Font family at runtime.
//
// IMPORTANT: Google Fonts rotates the version-pinned .ttf URLs on their
// gstatic CDN. Any URL we hard-code (`.../v39/....ttf`) can 404 months
// later and silently break the font picker (every row then falls back
// to the system font — see Nov 2026 bug). So instead of trusting a
// stored URL, we resolve the CURRENT font URL at runtime by calling
// the Google Fonts CSS API with an old User-Agent that forces a plain
// TTF response, parsing the `url(...)` out of the stylesheet, and
// downloading that fresh URL into the app sandbox. This is self-
// healing: it keeps working as Google rotates versions.
//
// On web, we just inject a `<link>` tag to the standard CSS2 endpoint
// and let the browser do the rest.

import * as FileSystem from "expo-file-system/legacy";
import * as Font from "expo-font";
import { Platform } from "react-native";

const loaded = new Set<string>();
const inflight = new Map<string, Promise<boolean>>();

// Ancient IE User-Agent coaxes Google Fonts into serving plain TTF
// URLs rather than woff2 (which Android expo-font cannot parse).
const LEGACY_UA =
  "Mozilla/4.0 (compatible; MSIE 8.0; Windows NT 6.1; Trident/4.0)";

function safeFilename(family: string): string {
  return family.replace(/[^A-Za-z0-9_-]/g, "_");
}

function localPathFor(family: string): string {
  // Always save as .ttf — Google's legacy-UA endpoint returns TrueType
  // and expo-font recognises it on both platforms.
  return `${FileSystem.documentDirectory ?? ""}fonts/${safeFilename(family)}.ttf`;
}

async function ensureFontDir() {
  const dir = `${FileSystem.documentDirectory ?? ""}fonts`;
  try {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
  } catch {
    // Non-fatal — the Font.loadAsync step will surface any real error.
  }
}

// Asks Google Fonts for the current TTF URL for `family`. Returns null
// if the family isn't on Google Fonts (e.g. custom-bundled family) or
// the request fails.
async function resolveCurrentTtfUrl(family: string): Promise<string | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css?family=${encodeURIComponent(
      family,
    )}`;
    const res = await fetch(cssUrl, {
      headers: { "User-Agent": LEGACY_UA },
    });
    if (!res.ok) return null;
    const css = await res.text();
    // Grab the first `url(...)` inside the stylesheet.
    const match = css.match(/url\(([^)]+)\)/);
    if (!match) return null;
    return match[1].trim().replace(/^['"]|['"]$/g, "");
  } catch {
    return null;
  }
}

async function downloadThenLoad(
  family: string,
  fallbackUrl?: string,
): Promise<boolean> {
  try {
    await ensureFontDir();
    const dest = localPathFor(family);
    const info = await FileSystem.getInfoAsync(dest);
    // Treat obviously-corrupt cached files (0-byte or tiny) as missing.
    // The old loader silently wrote these when gstatic URLs started 404ing.
    const existsAndSane =
      info.exists &&
      typeof (info as { size?: number }).size === "number" &&
      ((info as { size?: number }).size ?? 0) > 2048;
    if (!existsAndSane) {
      if (info.exists) {
        try {
          await FileSystem.deleteAsync(dest, { idempotent: true });
        } catch { /* ignore */ }
      }
      // Prefer the CURRENT URL from Google — the baked-in `fallbackUrl`
      // from our backend may well be 404 by now.
      const resolved = await resolveCurrentTtfUrl(family);
      const url = resolved ?? fallbackUrl;
      if (!url) {
        if (__DEV__) {
          console.warn("[fonts] no URL could be resolved for", family);
        }
        return false;
      }
      const dl = await FileSystem.downloadAsync(url, dest);
      if (dl.status < 200 || dl.status >= 300) {
        if (__DEV__) {
          console.warn("[fonts] download failed", family, dl.status, url);
        }
        // If a resolved URL failed, try the backend fallback as a
        // last-ditch attempt before giving up.
        if (resolved && fallbackUrl && fallbackUrl !== url) {
          const dl2 = await FileSystem.downloadAsync(fallbackUrl, dest);
          if (dl2.status < 200 || dl2.status >= 300) return false;
        } else {
          return false;
        }
      }
    }
    // Use the `{ uri }` object form — most reliable on Expo Go Android.
    await Font.loadAsync({ [family]: { uri: dest } });
    loaded.add(family);
    return true;
  } catch (e) {
    if (__DEV__) {
      console.warn("[fonts] failed to load", family, e);
    }
    // Last-chance: try loading from the remote URI directly (expo-font
    // can sometimes stream a font when the download step hiccups).
    try {
      const url = (await resolveCurrentTtfUrl(family)) ?? fallbackUrl;
      if (!url) return false;
      await Font.loadAsync({ [family]: { uri: url } });
      loaded.add(family);
      return true;
    } catch (e2) {
      if (__DEV__) {
        console.warn("[fonts] direct-uri fallback also failed", family, e2);
      }
      return false;
    }
  }
}

export async function loadGoogleFont(
  family: string,
  ttfUrl?: string,
): Promise<boolean> {
  if (loaded.has(family)) return true;
  if (Platform.OS === "web") {
    ensureWebFontLink(family);
    loaded.add(family);
    return true;
  }
  if (inflight.has(family)) return inflight.get(family)!;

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
  link.href = `https://fonts.googleapis.com/css2?family=${family.replace(
    /\s+/g,
    "+",
  )}:ital,wght@0,400;0,700;1,400;1,700&display=swap`;
  document.head.appendChild(link);
}

export async function loadFontsBatch(
  items: { family: string; ttf: string }[],
): Promise<void> {
  await Promise.all(items.map((i) => loadGoogleFont(i.family, i.ttf)));
}
