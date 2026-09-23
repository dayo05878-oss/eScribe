// Tier ranking primitives shared between IAP, entitlements, and preview
// helpers. Kept in its own tiny file so nothing else has to import
// entitlements.ts or iap.ts just to compute ordering (this used to
// cause a require-cycle between entitlements ⇄ preview-limit).

export type Tier = "free" | "studio" | "plus" | "premium";

export const TIER_ORDER: Tier[] = ["free", "studio", "plus", "premium"];

export function tierRank(t: Tier): number {
  return TIER_ORDER.indexOf(t);
}

export function nextTier(t: Tier): Tier | null {
  const i = tierRank(t);
  if (i < 0 || i === TIER_ORDER.length - 1) return null;
  return TIER_ORDER[i + 1];
}

export function tierMeets(current: Tier, required: Tier): boolean {
  return tierRank(current) >= tierRank(required);
}
