// Preview-mode template limit — retired in the June 2026 flow rebuild.
//
// The old "one preview template per active trial" gate is gone. Every
// writer who reaches /(tabs) has bought at least Blueprint via the
// full-page /versions picker, so there is no such thing as a
// "preview" tier open to them anymore. Higher-tier templates simply
// show a lock icon on the Home list and tapping them routes to
// /versions instead of opening.
//
// This shim keeps the old imports resolving (canOpenTemplate always
// returns allowed) so we can migrate call sites gradually without
// breaking the build.

import type { Tier } from "./tier";

export async function getPreviewUsedTemplate(): Promise<string | null> {
  return null;
}

export async function setPreviewUsedTemplate(_id: string): Promise<void> {
  // no-op
}

export async function clearPreviewUsedTemplate(): Promise<void> {
  // no-op
}

export type PreviewCheck = { allowed: true; consumesPreview: boolean };

export async function canOpenTemplate(_params: {
  paidTier: Tier;
  effective: Tier;
  tplTier: Tier;
  tplId: string;
}): Promise<PreviewCheck> {
  return { allowed: true, consumesPreview: false };
}
