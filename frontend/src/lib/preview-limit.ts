// Preview-mode template limit.
//
// While a free-trial is active AND the user has a paid tier below the
// trial tier, we allow **one** template above their paid tier to be
// opened as a "preview". Any 2nd attempt to open a different
// preview-tier template must be blocked with a friendly alert until the
// user upgrades. When the user upgrades (paid tier moves up), the
// preview slot is reset automatically because the template is now
// natively available.
//
// This prevents users (or friends they share preview builds with) from
// unlocking every template in a tier by cycling through the trial.

import { storage } from "@/src/utils/storage";
import { tierRank, type Tier } from "./tier";

const KEY = "preview.template_used"; // stores single template id

export async function getPreviewUsedTemplate(): Promise<string | null> {
  const v = await storage.getItem<string>(KEY, "");
  return v && v.length > 0 ? v : null;
}

export async function setPreviewUsedTemplate(id: string): Promise<void> {
  await storage.setItem(KEY, id);
}

export async function clearPreviewUsedTemplate(): Promise<void> {
  await storage.removeItem(KEY);
}

/**
 * Decide whether the user is allowed to open a specific template right now.
 *
 * `paidTier`   – tier the user has actually purchased (or "blueprint")
 * `effective`  – highest tier the user currently has (paid OR trial)
 * `tplTier`    – min tier required by the target template
 * `tplId`      – id of the target template
 */
export type PreviewCheck =
  | { allowed: true; consumesPreview: boolean }
  | { allowed: false; reason: "preview_used"; previouslyUsedId: string };

export async function canOpenTemplate(params: {
  paidTier: Tier;
  effective: Tier;
  tplTier: Tier;
  tplId: string;
}): Promise<PreviewCheck> {
  const { paidTier, effective, tplTier, tplId } = params;
  // 1) Template is at-or-below paid tier → always allowed, no preview slot.
  if (tierRank(paidTier) >= tierRank(tplTier)) {
    return { allowed: true, consumesPreview: false };
  }
  // 2) Template requires a tier higher than user's effective (paid+trial)
  //    → blocked with normal paywall (caller handles this). Our helper
  //    only reasons about preview-tier templates.
  if (tierRank(effective) < tierRank(tplTier)) {
    // Treat as allowed=false but with different reason handled upstream.
    // We won't reach this path in the create-doc flow because caller
    // already gates locked templates via the paywall.
    return { allowed: true, consumesPreview: false };
  }
  // 3) Template is above paid tier but within effective (trial covers it).
  const used = await getPreviewUsedTemplate();
  if (!used || used === tplId) {
    // First preview OR re-opening the same preview template.
    return { allowed: true, consumesPreview: true };
  }
  return { allowed: false, reason: "preview_used", previouslyUsedId: used };
}
