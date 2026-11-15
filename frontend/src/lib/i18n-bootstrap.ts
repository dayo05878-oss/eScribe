// Boot-time i18n hydrator.
// -----------------------------------------------------------------
// Reads the active language-profile id from AsyncStorage on cold
// launch and (a) flips the app-wide locale and (b) kicks off the
// Devanagari / CJK font loader for specialized scripts, BEFORE
// the first screen renders text.
//
// Called once from app/_layout.tsx so it fires regardless of
// which route the writer deep-links to on launch.

import AsyncStorage from "@react-native-async-storage/async-storage";

import { Locale, setAppLocale, SUPPORTED_LOCALES } from "../i18n";
import { ensureScriptFontForLocale } from "./script-fonts";

const STORAGE_KEY = "mee.language.v1";

type DiskShape = { v: 1; id: string };

export async function hydrateActiveLocale(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<DiskShape> | null;
    if (!parsed || typeof parsed.id !== "string") return;
    const id = parsed.id;
    if (SUPPORTED_LOCALES.includes(id as Locale)) {
      setAppLocale(id as Locale);
      ensureScriptFontForLocale(id);
    }
  } catch {
    // Best-effort — any failure leaves English as the fallback.
  }
}
