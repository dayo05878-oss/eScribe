// Single source of truth for tier gating.
// A feature key resolves to the MINIMUM tier that unlocks it. `hasFeature`
// takes the user's current effective tier (paid or trial) and returns
// true if it's greater-or-equal to the required one.
//
// Tier layout (v2 rename, June 2026):
//   Blueprint ($9.99)— English writer, current Paper theme, no lock
//   Author  ($19.99) — +French/Spanish/Portuguese, +Blue/Dark theme,
//                      PIN/Passcode + Biometric, Tables, RTF, Sepia,
//                      Multilingual UI, User Templates library
//   Studio  ($29.99) — +Russian/Hindi, +Yellow/Green/Red theme,
//                      Distraction Timer, Backup Recovery Code,
//                      Device Cover Presets, Cloud Sync + Google Sign-in,
//                      .docx import, print-ready PDF, Focus theme
//   Carpet  ($39.99) — +German/Chinese (Mandarin), +Indigo/Violet/B&W theme,
//                      Auto-lock + Locked Recents mask, Cover Preset
//                      backup/restore, Handwriting-to-text,
//                      Custom-font upload, .docx export

import { useEffect, useRef, useState, useCallback } from "react";

import { iap, type Tier } from "./iap";
import { nextTier, tierMeets, tierRank } from "./tier";
import { clearPreviewUsedTemplate } from "./preview-limit";

export type FeatureKey =
  // Studio
  | "sepia_theme"
  | "themes_author" // Blue + Dark mode
  | "tables"
  | "rtf"
  | "expanded_fonts"
  | "templates_author"
  | "multilingual_ui"
  | "user_templates" // Save-as-template / Import-as-template
  | "app_lock" // PIN / Passcode / Biometric
  | "spellcheck_author" // adds FR/ES/PT
  // Plus
  | "focus_theme"
  | "themes_studio" // Yellow, Green, Red
  | "distraction_timer"
  | "snippet_presets"
  | "recovery_code"
  | "cover_presets_device"
  | "cloud_sync"
  | "version_history_studio"
  | "docx_import"
  | "templates_studio"
  | "print_ready_pdf"
  | "spellcheck_studio" // adds RU/HI
  | "handwriting_raw" // Studio: rough handwriting → text, no cleanup
  // Premium
  | "themes_carpet" // Indigo, Violet, B&W
  | "custom_font_upload"
  | "version_history_carpet"
  | "docx_export"
  | "templates_carpet"
  | "advanced_snippets"
  | "handwriting"
  | "auto_lock"
  | "locked_recents_mask"
  | "cover_preset_backup"
  | "spellcheck_carpet"; // adds DE/ZH

// Feature → minimum tier that unlocks it.
export const FEATURE_TIER: Record<FeatureKey, Tier> = {
  // Author (v2.00) — old "Studio"
  sepia_theme: "author",
  themes_author: "author",
  tables: "author",
  rtf: "author",
  expanded_fonts: "author",
  templates_author: "author",
  multilingual_ui: "author",
  user_templates: "author",
  app_lock: "author",
  spellcheck_author: "author",
  // Studio (v3.00) — old "Plus"
  focus_theme: "studio",
  themes_studio: "studio",
  distraction_timer: "studio",
  snippet_presets: "studio",
  recovery_code: "studio",
  cover_presets_device: "studio",
  cloud_sync: "studio",
  version_history_studio: "studio",
  docx_import: "studio",
  templates_studio: "studio",
  print_ready_pdf: "studio",
  spellcheck_studio: "studio",
  handwriting_raw: "studio",
  // Carpet (v4.00) — old "Premium"
  themes_carpet: "carpet",
  custom_font_upload: "carpet",
  version_history_carpet: "carpet",
  docx_export: "carpet",
  templates_carpet: "carpet",
  advanced_snippets: "carpet",
  handwriting: "carpet",
  auto_lock: "carpet",
  locked_recents_mask: "carpet",
  cover_preset_backup: "carpet",
  spellcheck_carpet: "carpet",
};

export const FEATURE_LABEL: Record<FeatureKey, string> = {
  // Studio
  sepia_theme: "Sepia reading theme",
  themes_author: "Blue + Dark mode themes",
  tables: "Tables in the editor",
  rtf: "RTF import & export",
  expanded_fonts: "Expanded fonts (44 total)",
  templates_author: "Studio templates library",
  multilingual_ui: "Multilingual UI (7 locales)",
  user_templates: "Save & import your own templates",
  app_lock: "App lock (PIN, Passcode, Biometric)",
  spellcheck_author: "Spellcheck +French, Spanish, Portuguese",
  // Plus
  focus_theme: "Focus reading theme",
  themes_studio: "Yellow, Green, Red themes",
  distraction_timer: "Distraction timer + streaks",
  snippet_presets: "Snippet presets",
  recovery_code: "Backup Recovery Code",
  cover_presets_device: "Device-local Cover Presets",
  cloud_sync: "Cloud sync + Google Sign-in",
  version_history_studio: "90-day version history",
  docx_import: ".docx import",
  templates_studio: "Advanced templates library",
  print_ready_pdf: "300 dpi print-ready PDF",
  spellcheck_studio: "Spellcheck +Russian, Hindi",
  handwriting_raw: "Handwriting → text (raw)",
  // Premium
  themes_carpet: "Indigo, Violet, Black-and-White themes",
  custom_font_upload: "Custom-font upload (BYO licensed)",
  version_history_carpet: "120-day version history",
  docx_export: ".docx / .odt export",
  templates_carpet: "Carpet templates library",
  advanced_snippets: "Advanced snippet exports",
  handwriting: "Handwriting → text (polished, candidate picker)",
  auto_lock: "Auto-lock on inactivity",
  locked_recents_mask: "Locked Recents preview mask",
  cover_preset_backup: "Cover Preset backup / restore",
  spellcheck_carpet: "Spellcheck +German, Chinese",
};

// tierRank, nextTier, tierMeets, TIER_ORDER re-exported for backwards
// compat (they moved to `./tier` to break a require cycle).
export {
  TIER_ORDER,
  tierRank,
  nextTier,
  tierMeets,
  tierVersion,
  BASELINE_TIER,
  PAID_TIERS,
} from "./tier";

export function hasFeature(current: Tier, feature: FeatureKey): boolean {
  return tierMeets(current, FEATURE_TIER[feature]);
}

// React hook — subscribes to IAP state and exposes the effective tier
// (paid tier OR active trial tier, whichever is higher).
export function useEntitlements() {
  const [tier, setTier] = useState<Tier>("blueprint");
  const [trialTier, setTrialTier] = useState<Tier | null>(null);
  const [trialEndsAt, setTrialEndsAt] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const prevPaidRef = useRef<Tier | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const paid = await iap.getPaidTier();
      const trial = await iap.getActiveTrial();
      // Reset preview slot when paid tier upgrades (so the newly-paid
      // tier's templates aren't gated by the old preview slot and the
      // slot is refreshed for future trial-tier previews).
      const prevPaid = prevPaidRef.current;
      if (prevPaid !== null && tierRank(paid) > tierRank(prevPaid)) {
        clearPreviewUsedTemplate().catch(() => {});
      }
      prevPaidRef.current = paid;
      setTier(paid);
      setTrialTier(trial?.tier ?? null);
      setTrialEndsAt(trial?.endsAt ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const unsub = iap.onChange(() => refresh());
    return unsub;
  }, [refresh]);

  const effectiveTier: Tier = (() => {
    if (!trialTier || !trialEndsAt) return tier;
    if (Date.now() > trialEndsAt) return tier;
    return tierRank(trialTier) > tierRank(tier) ? trialTier : tier;
  })();

  return {
    tier,
    trialTier,
    trialEndsAt,
    effectiveTier,
    loading,
    refresh,
    has: (feature: FeatureKey) => hasFeature(effectiveTier, feature),
    // Handy computed values
    nextTier: nextTier(tier),
    isTrialActive: !!trialTier && !!trialEndsAt && Date.now() < trialEndsAt,
  };
}
