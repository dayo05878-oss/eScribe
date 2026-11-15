// SALIHUB All Seven Games (ASG) — tier-agnostic add-on that buys the
// writer access to extra SALIHUB game slots without climbing the
// paid-tier ladder. Each SALIHUB tier grants a base number of slots
// (`slotCountForTier`); a Blueprint writer who just wants the games
// can top up to all 7 slugs by purchasing the remaining slots as
// one-shot unlocks instead of paying for Author/Studio/Carpet.
//
// Pricing:
//   • Per-slot ASG   $4.25   (unlocks one slug for picking)
//   • Full top-up    $21.25  (5 × $4.25 — no discount, simple math)
//
// The slot cap used by `useSalihubPicks` becomes:
//     baseSlotsForTier(tier) + extraSlots.length
// where `extraSlots` is the number of distinct slugs the writer has
// ASG-unlocked. ASG-unlocked slugs don't auto-lock-in; they only
// widen the pickable pool so the writer can still choose who fills
// each slot.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

import { SALIHUB_GAMES } from "@/src/games/registry";

const STORAGE_KEY = "salihub.asg.v1";

export const ASG_PRICE_SINGLE_USD = 4.25;
export const ASG_PRODUCT_SINGLE_PREFIX = "my_escribe_engine_asg_";
export const ASG_PRODUCT_BUNDLE = "my_escribe_engine_asg_bundle";

/** Total slot cost to top up from `currentSlots` → 7 at $4.25 a slot. */
export function asgTopUpCostUsd(currentSlots: number): number {
  const remaining = Math.max(0, 7 - currentSlots);
  return Math.round(remaining * ASG_PRICE_SINGLE_USD * 100) / 100;
}

type AsgDisk = { v: 1; slugs: string[] };

async function loadFromDisk(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as Partial<AsgDisk> | null;
    if (!parsed || !Array.isArray(parsed.slugs)) return new Set();
    const known = new Set(SALIHUB_GAMES.map((g) => g.slug));
    return new Set(parsed.slugs.filter((s) => typeof s === "string" && known.has(s)));
  } catch {
    return new Set();
  }
}

async function saveToDisk(slugs: Set<string>): Promise<void> {
  const payload: AsgDisk = { v: 1, slugs: Array.from(slugs) };
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {}
}

let cache: Set<string> | null = null;
let cacheLoaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

async function ensureLoaded(): Promise<void> {
  if (cacheLoaded) return;
  cache = await loadFromDisk();
  cacheLoaded = true;
  emit();
}

async function grantInternal(slugs: readonly string[]): Promise<void> {
  if (!cache) cache = new Set();
  for (const s of slugs) cache.add(s);
  await saveToDisk(cache);
  emit();
}

export type SlotUnlockApi = {
  loaded: boolean;
  extraSlugs: readonly string[];
  /** Number of extra slots purchased (above the tier baseline). */
  extraCount: number;
  grant: (slug: string) => Promise<void>;
  grantRemaining: (currentSlugsToExclude: readonly string[]) => Promise<void>;
  reset: () => Promise<void>;
};

export function useSlotUnlock(): SlotUnlockApi {
  const [, bump] = useState(0);
  const [loaded, setLoaded] = useState(cacheLoaded);

  useEffect(() => {
    const listener = () => {
      bump((n) => n + 1);
      setLoaded(cacheLoaded);
    };
    listeners.add(listener);
    ensureLoaded();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // Snapshot of the live cache on every render — see note in
  // `useElu`. `cache` is mutated in-place by `grantInternal`, and
  // the `bump()` listener re-renders whenever it changes. Memoising
  // with `[]` would freeze this array empty before async load lands.
  const extraSlugs = cache ? Array.from(cache) : [];
  const extraCount = extraSlugs.length;

  const grant = useCallback(async (slug: string) => {
    await grantInternal([slug]);
  }, []);

  const grantRemaining = useCallback(
    async (exclude: readonly string[]) => {
      const set = new Set(exclude);
      const toGrant = SALIHUB_GAMES.map((g) => g.slug).filter((s) => !set.has(s));
      await grantInternal(toGrant);
    },
    [],
  );

  const reset = useCallback(async () => {
    cache = new Set();
    await saveToDisk(cache);
    emit();
  }, []);

  return { loaded, extraSlugs, extraCount, grant, grantRemaining, reset };
}


/** Non-hook accessor for places outside React. */
export async function readAsgUnlocks(): Promise<readonly string[]> {
  await ensureLoaded();
  return cache ? Array.from(cache) : [];
}

/**
 * Non-hook granter — see `grantEluSlugs` for rationale. Used by
 * `iap.restoreUnlocks()` to replay ASG entitlements after a
 * reinstall. Idempotent. Emits the listener bus.
 */
export async function grantAsgSlugs(slugs: readonly string[]): Promise<void> {
  await ensureLoaded();
  if (slugs.length === 0) return;
  await grantInternal(slugs);
}
