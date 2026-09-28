// In-App Purchase wrapper — dispatches to real RevenueCat on native
// production/development builds, or to the local mock in Expo Go / web
// preview / when RevenueCat keys aren't configured.
//
// Consumers keep using `iap.getPaidTier()`, `iap.purchaseTier()`, etc.
// The dispatch is transparent.
//
// Configuration (production builds only):
//   1. Add products in App Store Connect + Google Play Console with IDs
//      my_escribe_engine_blueprint / my_escribe_engine_author /
//      my_escribe_engine_studio / my_escribe_engine_carpet
//   2. In RevenueCat, create matching entitlements (blueprint_access,
//      author_access, studio_access, carpet_access) and add all four
//      products to the "default" offering.
//   3. Set EXPO_PUBLIC_RC_IOS_KEY + EXPO_PUBLIC_RC_ANDROID_KEY (public
//      SDK keys) in frontend/.env, then rebuild via EAS.

import Constants from "expo-constants";
import { Platform } from "react-native";

import { iap as mockIap, TIER_ORDER, type Tier } from "./iap.mock";

export { TIER_INFO, TIER_ORDER } from "./iap.mock";
export type { Tier } from "./iap.mock";

const ENTITLEMENTS: Record<Tier, string> = {
  blueprint: "blueprint_access",
  author: "author_access",
  studio: "studio_access",
  carpet: "carpet_access",
};

const PRODUCT_TO_TIER: Record<string, Tier> = {
  my_escribe_engine_blueprint: "blueprint",
  my_escribe_engine_author: "author",
  my_escribe_engine_studio: "studio",
  my_escribe_engine_carpet: "carpet",
};

// Runtime state ---------------------------------------------------------------

type Listener = () => void;
const listeners = new Set<Listener>();
function emit() {
  for (const l of listeners) l();
}

let rcEnabled = false;
let rcInitialized = false;
let rcInitPromise: Promise<boolean> | undefined;
// Lazily-imported SDK — never imported on web to keep bundler happy.
let Purchases: any = null;

function isExpoGo(): boolean {
  return Constants.appOwnership === "expo";
}

function shouldTryRC(): boolean {
  if (Platform.OS === "web") return false;
  if (isExpoGo()) return false;
  const key =
    Platform.OS === "ios"
      ? process.env.EXPO_PUBLIC_RC_IOS_KEY
      : process.env.EXPO_PUBLIC_RC_ANDROID_KEY;
  return !!key && key.length > 0;
}

/**
 * Initialise RevenueCat if this is a native build with valid keys.
 * Safe to call multiple times; resolves to `true` when RC is active.
 * Call once from the root layout.
 */
export async function initIAP(): Promise<boolean> {
  if (rcInitialized) return rcEnabled;
  if (rcInitPromise) return rcInitPromise;

  rcInitPromise = (async () => {
    rcInitialized = true;
    if (!shouldTryRC()) return false;

    try {
      // Dynamic import so the web bundle never touches the native module.
      const mod = await import("react-native-purchases");
      Purchases = mod.default ?? mod;
      const key =
        Platform.OS === "ios"
          ? process.env.EXPO_PUBLIC_RC_IOS_KEY
          : process.env.EXPO_PUBLIC_RC_ANDROID_KEY;
      if (!key) return false;

      Purchases.setLogLevel(
        __DEV__ ? mod.LOG_LEVEL.DEBUG : mod.LOG_LEVEL.ERROR,
      );
      Purchases.configure({ apiKey: key });
      rcEnabled = true;

      // Push entitlement changes into our listeners so React re-renders.
      Purchases.addCustomerInfoUpdateListener(() => emit());
      return true;
    } catch (err) {
      // Bundled without the native module (Expo Go, web fallback path).
      // Fall back to the mock silently.
      console.warn("[iap] RevenueCat unavailable — using mock IAP.", err);
      rcEnabled = false;
      return false;
    }
  })();
  return rcInitPromise;
}

async function rcActive(): Promise<boolean> {
  return (await initIAP()) && rcEnabled;
}

function tierFromCustomerInfo(info: any): Tier {
  const active = info?.entitlements?.active ?? {};
  if (active[ENTITLEMENTS.carpet]?.isActive) return "carpet";
  if (active[ENTITLEMENTS.studio]?.isActive) return "studio";
  if (active[ENTITLEMENTS.author]?.isActive) return "author";
  // Blueprint is the entry paid tier. If nothing else is active but the
  // blueprint entitlement is, that's Blueprint; otherwise the caller decides
  // whether to treat "no license" as trial-in-progress or paywall.
  if (active[ENTITLEMENTS.blueprint]?.isActive) return "blueprint";
  return "blueprint";
}

// ---------- Public API (matches iap.mock.ts exactly) ----------

export const iap = {
  onChange(listener: Listener): () => void {
    listeners.add(listener);
    const off = mockIap.onChange(listener);
    return () => {
      listeners.delete(listener);
      off();
    };
  },

  async getPaidTier(): Promise<Tier> {
    if (!(await rcActive())) return mockIap.getPaidTier();
    try {
      const info = await Purchases.getCustomerInfo();
      return tierFromCustomerInfo(info);
    } catch {
      return mockIap.getPaidTier();
    }
  },

  async getActiveTrial(): ReturnType<typeof mockIap.getActiveTrial> {
    // Trials are server-side (see backend /api/trials/*), so the mock
    // handles this even when RC is live.
    return mockIap.getActiveTrial();
  },

  async startTrial(tier: Tier) {
    return mockIap.startTrial(tier);
  },

  async isTrialAvailable(): Promise<boolean> {
    return mockIap.isTrialAvailable();
  },

  async purchaseTier(tier: Tier): Promise<{ ok: boolean; reason?: string }> {
    if (!TIER_ORDER.includes(tier)) return { ok: false, reason: "invalid_tier" };
    if (!(await rcActive())) return mockIap.purchaseTier(tier);

    try {
      const offerings = await Purchases.getOfferings();
      const offering = offerings.current;
      if (!offering) return { ok: false, reason: "no_offering" };
      const pkg = offering.availablePackages.find(
        (p: any) => PRODUCT_TO_TIER[p.product.identifier] === tier,
      );
      if (!pkg) return { ok: false, reason: "product_unavailable" };

      const { customerInfo } = await Purchases.purchasePackage(pkg);
      const gotTier = tierFromCustomerInfo(customerInfo);
      const gotRank = TIER_ORDER.indexOf(gotTier);
      const wantRank = TIER_ORDER.indexOf(tier);
      emit();
      if (gotRank < wantRank) return { ok: false, reason: "entitlement_missing" };
      return { ok: true };
    } catch (err: any) {
      if (err?.userCancelled) return { ok: false, reason: "user_cancelled" };
      return { ok: false, reason: err?.message ?? "unknown_error" };
    }
  },

  async restorePurchases(): Promise<{ ok: boolean; tier: Tier }> {
    if (!(await rcActive())) return mockIap.restorePurchases();
    try {
      const info = await Purchases.restorePurchases();
      emit();
      return { ok: true, tier: tierFromCustomerInfo(info) };
    } catch {
      return { ok: false, tier: "blueprint" };
    }
  },

  async _devReset(): Promise<void> {
    return mockIap._devReset();
  },
};
