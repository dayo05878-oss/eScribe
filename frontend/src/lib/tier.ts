// Tier ranking primitives shared between IAP, entitlements, and preview
// helpers. Kept in its own tiny file so nothing else has to import
// entitlements.ts or iap.ts just to compute ordering (this used to
// cause a require-cycle between entitlements ⇄ preview-limit).
//
// Note: "blueprint" is the entry paid tier ($9.99). Every install starts
// with basic (either purchased or during the 10-day trial). "blueprint"
// is not the free tier — the app was rebranded away from a $0 baseline
// in June 2026.
//
// ─────────────────────────────────────────────────────────────────────
// ADDING A NEW TIER (v5+)
// ─────────────────────────────────────────────────────────────────────
// The whole app is TIER_ORDER-driven, so shipping a new tier is a
// three-line change plus the actual features:
//   1. Extend the `Tier` union below with the new key (e.g. "extant").
//   2. Append that key to `TIER_ORDER` (must stay in ascending price
//      order — rank is derived from array position).
//   3. Add matching entries in these three maps:
//        • iap.mock.ts       → TIER_INFO           (name + price + productId)
//        • iap.ts            → ENTITLEMENTS + PRODUCT_TO_TIER
//        • paywall.tsx       → optional TIER_TAGLINE / TIER_TEMPLATES
//                              (the paywall falls back to empty strings
//                              if you don't, so it never crashes)
//   4. Register the new SKU in App Store Connect + Google Play Console,
//      then wire the entitlement in RevenueCat.
// That's it. Feature-key gating in `entitlements.ts` picks up the new
// tier automatically because it also reads TIER_ORDER for rank checks.
//
// Reserved v5 name (confirmed by product): "Extant" · $59.99.

export type Tier = "blueprint" | "author" | "studio" | "carpet";

// v5 reservation — leave here as a comment so the next agent (or future
// you) sees the exact ADD-ONE-LINE step. Do NOT uncomment until the
// paid product + RC entitlement are actually live, otherwise the
// paywall will render a card you can't purchase.
// export type Tier = "blueprint" | "author" | "studio" | "carpet" | "extant";

export const TIER_ORDER: readonly Tier[] = [
  "blueprint",
  "author",
  "studio",
  "carpet",
  // "extant",  // ← v5 lands here (Extant · $59.99). See block comment above.
] as const;

// The tier every user starts on (also the free-baseline label on the
// paywall). Nothing hard-codes "blueprint" outside this constant.
export const BASELINE_TIER: Tier = "blueprint";

// Purchasable tiers = everything above the baseline. Paywall iterates
// this to render cards; adding "publisher" to TIER_ORDER automatically
// grows the paywall by one card.
export const PAID_TIERS: readonly Tier[] = TIER_ORDER.slice(1) as Tier[];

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

// Version tag shown next to a tier in UI (Blueprint = v1.00, Author =
// v2.00, …). Derived from position in TIER_ORDER so a new tier
// automatically becomes vN.00 across every screen that uses it.
export function tierVersion(t: Tier): string {
  const rank = tierRank(t);
  if (rank < 0) return "";
  return `v${rank + 1}.00`;
}

// Highest-rank tier the user currently owns given a set of active
// entitlement flags — used by both the mock IAP and RevenueCat's
// customerInfo parser so both paths stay in sync as tiers are added.
export function highestActiveTier(
  isActive: (tier: Tier) => boolean,
): Tier {
  for (let i = TIER_ORDER.length - 1; i >= 0; i--) {
    const t = TIER_ORDER[i];
    if (isActive(t)) return t;
  }
  return BASELINE_TIER;
}
