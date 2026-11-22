// i18n — app-wide translation runtime.
// -----------------------------------------------------------------
// Minimal wrapper over `i18n-js` that:
//   • Loads the 8 live locale JSON catalogs at bundle time (Metro
//     resolves every require, so the catalogs ride offline inside
//     the app — no network reads at runtime).
//   • Exposes a `useT()` hook that re-renders consumers whenever
//     the active language profile changes.
//   • Falls back to English for any missing key so a half-
//     translated catalog still renders usable copy.
//
// Catalog shape:
//   /app/frontend/src/i18n/locales/<code>.json   (nested keyed JSON)
//
// Writing a new string:
//   1. Add the key under `en.json` with the English copy.
//   2. Reference it in the UI as `t("ns.key")` via `useT()`.
//   3. Re-run `/app/scripts/translate_strings.py` to populate the
//      other 7 catalogs via the Emergent LLM key.

import { I18n } from "i18n-js";
import { useEffect, useMemo, useState } from "react";

import de from "./locales/de.json";
import en from "./locales/en.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";
import hi from "./locales/hi.json";
import pt from "./locales/pt.json";
import ru from "./locales/ru.json";
import zh from "./locales/zh.json";

// Supported locale codes. The two reserved slots do not have
// catalogs — they fall back to English until a dictionary + a
// translation pass lands.
export const SUPPORTED_LOCALES = [
  "en",
  "es",
  "fr",
  "de",
  "pt",
  "ru",
  "hi",
  "zh",
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const i18n = new I18n({
  en,
  es,
  fr,
  de,
  pt,
  ru,
  hi,
  zh,
});

i18n.defaultLocale = "en";
i18n.enableFallback = true; // missing keys fall back to English
i18n.locale = "en";

// -----------------------------------------------------------
// Subscription — single source of truth so every consumer of
// useT() re-renders in lock-step when the locale flips.
// -----------------------------------------------------------
type Listener = () => void;
const listeners = new Set<Listener>();

export function setAppLocale(code: Locale) {
  if (i18n.locale === code) return;
  i18n.locale = code;
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // isolated per-listener failures don't bring down the rest
    }
  }
}

export function getAppLocale(): Locale {
  return (i18n.locale as Locale) ?? "en";
}

// ---------- Hook ----------

export function useT() {
  const [, bump] = useState(0);
  useEffect(() => {
    const fn = () => bump((n) => n + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return useMemo(() => {
    // Bind so callers can do `const t = useT(); t("home.title")`.
    const t = (key: string, options?: object) =>
      i18n.t(key, options as any);
    return t;
  }, []);
}

// Subscribes to locale changes and returns the active locale code.
// Use this when a screen needs to pick between fully-translated bodies
// (e.g. the EULA screen's English vs translated prose) — a plain
// `useT()` call rebuilds strings via i18n keys but doesn't expose the
// current locale value itself.
export function useLocale(): Locale {
  const [locale, setLocale] = useState<Locale>(getAppLocale());
  useEffect(() => {
    const fn = () => setLocale(getAppLocale());
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return locale;
}
