// Single source of truth for tier gating.
// A feature key resolves to the MINIMUM tier that unlocks it. `hasFeature`
// takes the user's current effective tier (paid or trial) and returns
// true if it's greater-or-equal to the required one.

import { useEffect, useRef, useState, useCallback } from "react";

import { iap, type Tier } from "./iap";
import { nextTier, tierMeets, tierRank } from "./tier";
import { clearPreviewUsedTemplate } from "./preview-limit";

export type FeatureKey =
  | "sepia_theme"
  | "focus_theme"
  | "distraction_timer"
  | "snippet_presets"
  | "tables"
  | "rtf"
  | "expanded_fonts"
  | "custom_font_sizing"
  | "templates_studio"
  | "cloud_sync"
  | "version_history_30"
  | "multilingual_ui"
  | "docx_import"
  | "templates_plus"
  | "print_ready_pdf"
  | "custom_font_upload"
  | "version_history_90"
  | "docx_export"
  | "templates_premium"
  | "advanced_snippets"
  | "handwriting";

// Feature → minimum tier that unlocks it.
export const FEATURE_TIER: Record<FeatureKey, Tier> = {
  // Studio
  sepia_theme: "studio",
  distraction_timer: "studio",
  snippet_presets: "studio",
  tables: "studio",
  rtf: "studio",
  expanded_fonts: "studio",
  custom_font_sizing: "studio",
  templates_studio: "studio",
  // Advanced
  focus_theme: "plus",
  cloud_sync: "plus",
  version_history_30: "plus",
  multilingual_ui: "plus",
  docx_import: "plus",
  templates_plus: "plus",
  print_ready_pdf: "plus",
  // Premium
  custom_font_upload: "premium",
  version_history_90: "premium",
  docx_export: "premium",
  templates_premium: "premium",
  advanced_snippets: "premium",
  handwriting: "premium",
};

export const FEATURE_LABEL: Record<FeatureKey, string> = {
  sepia_theme: "Sepia reading theme",
  focus_theme: "Focus reading theme",
  distraction_timer: "Distraction timer + streaks",
  snippet_presets: "Snippet presets",
  tables: "Tables in the editor",
  rtf: "RTF import & export",
  expanded_fonts: "Expanded fonts (44 total)",
  custom_font_sizing: "Custom font size & spacing",
  templates_studio: "Studio templates library",
  cloud_sync: "Cloud sync across devices",
  version_history_30: "30-day version history",
  multilingual_ui: "Multilingual UI (7 languages)",
  docx_import: ".docx import",
  templates_plus: "Advanced templates library",
  print_ready_pdf: "300 dpi print-ready PDF",
  custom_font_upload: "Custom-font upload",
  version_history_90: "90-day version history",
  docx_export: ".docx / .odt export",
  templates_premium: "Premium templates library",
  advanced_snippets: "Advanced snippet exports",
  handwriting: "Handwriting-to-text (native OS)",
};

// tierRank, nextTier, tierMeets, TIER_ORDER re-exported for backwards
// compat (they moved to `./tier` to break a require cycle).
export { TIER_ORDER, tierRank, nextTier, tierMeets } from "./tier";

export function hasFeature(current: Tier, feature: FeatureKey): boolean {
  return tierMeets(current, FEATURE_TIER[feature]);
}

// React hook — subscribes to IAP state and exposes the effective tier
// (paid tier OR active trial tier, whichever is higher).
export function useEntitlements() {
  const [tier, setTier] = useState<Tier>("free");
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
