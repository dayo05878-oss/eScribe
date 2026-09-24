// Onboarding-tour storage. One flag per version — bump the version
// string when the tour content changes materially so returning
// writers see the new steps once.

import { storage } from "@/src/utils/storage";

const KEY = "mee.onboarding_completed_version";

// Bump when the tour steps or copy change enough to warrant showing
// them again to writers who've already been through the flow.
export const ONBOARDING_VERSION = "2026.06.tour1";

export async function isOnboardingComplete(): Promise<boolean> {
  const v = await storage.getItem<string>(KEY, "");
  return v === ONBOARDING_VERSION;
}

export async function markOnboardingComplete(): Promise<void> {
  await storage.setItem(KEY, ONBOARDING_VERSION);
}

export async function resetOnboarding(): Promise<void> {
  await storage.removeItem(KEY);
}
