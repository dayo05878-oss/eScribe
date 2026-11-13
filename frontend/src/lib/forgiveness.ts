// SALIHUB — per-game "Forgiveness" setting.
// -----------------------------------------------------------------
// A global difficulty dial that every SALIHUB game reads at the
// start of a run:
//
//   • "high" — 3 lives with crash forgiveness (brief invulnerable
//              window on respawn, reset to safe spawn point).
//   • "low"  — 1 life / instant reset to the game-over card.
//
// The user asked for this toggle to live BOTH in the SALIHUB hub
// (one global switch that fans out to all 7 games) AND on each
// game's own start screen (per-game override, in case a writer
// wants Space to be cruel but Innards to be gentle). Both surfaces
// stay in sync because they read from the same AsyncStorage blob
// and fire the same subscription store.
//
// Shape on disk (STORAGE_KEY):
//   {
//     "v": 1,
//     "modes": {
//        "space":     "high",
//        "air":       "low",
//        "land":      "high",
//        ...
//     }
//   }
//
// A missing slug falls back to DEFAULT_MODE so writers who never
// touch the toggle get the gentle "three lives" experience.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState } from "react";

export type ForgivenessMode = "high" | "low";

export const DEFAULT_MODE: ForgivenessMode = "high";

const STORAGE_KEY = "salihub.forgiveness.v1";

type Snapshot = Readonly<Record<string, ForgivenessMode>>;

type DiskShape = {
  v: 1;
  modes: Record<string, ForgivenessMode>;
};

// ------------------------------------------------------------------
// Module-level store (tiny pub/sub) — lets every mounted toggle
// stay in sync without plumbing context through every game screen.
// ------------------------------------------------------------------

let current: Snapshot = {};
let hydrated = false;
const subscribers = new Set<(s: Snapshot) => void>();

function emit() {
  for (const fn of subscribers) fn(current);
}

async function hydrate(): Promise<void> {
  if (hydrated) return;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DiskShape> | null;
      if (parsed && parsed.modes && typeof parsed.modes === "object") {
        const clean: Record<string, ForgivenessMode> = {};
        for (const [k, v] of Object.entries(parsed.modes)) {
          if (v === "high" || v === "low") clean[k] = v;
        }
        current = clean;
      }
    }
  } catch {
    // Non-fatal — fresh install or corrupted blob. Defaults apply.
  }
  hydrated = true;
  emit();
}

async function persist(next: Snapshot): Promise<void> {
  const payload: DiskShape = { v: 1, modes: { ...next } };
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Non-fatal. UI still holds the in-memory copy.
  }
}

// Fire-and-forget read for games that need the current mode at the
// start of a run without re-rendering on changes. Hydrates on first
// call so a cold-launched game still gets the writer's last choice.
export async function readForgivenessFor(
  slug: string,
): Promise<ForgivenessMode> {
  if (!hydrated) await hydrate();
  return current[slug] ?? DEFAULT_MODE;
}

export async function setForgivenessFor(
  slug: string,
  mode: ForgivenessMode,
): Promise<void> {
  if (!hydrated) await hydrate();
  current = { ...current, [slug]: mode };
  emit();
  await persist(current);
}

// Writes the same mode across every slug the caller cares about.
// Called from the hub's global toggle — passes in all 7 SALIHUB
// slugs so the switch really flips everything at once.
export async function setForgivenessForAll(
  slugs: readonly string[],
  mode: ForgivenessMode,
): Promise<void> {
  if (!hydrated) await hydrate();
  const next = { ...current };
  for (const s of slugs) next[s] = mode;
  current = next;
  emit();
  await persist(current);
}

// ------------------------------------------------------------------
// Hooks — one for a single slug, one for the global / mixed view.
// ------------------------------------------------------------------

export function useForgiveness(slug: string): {
  mode: ForgivenessMode;
  setMode: (m: ForgivenessMode) => Promise<void>;
  loaded: boolean;
} {
  const [snap, setSnap] = useState<Snapshot>(current);
  const [loaded, setLoaded] = useState(hydrated);

  useEffect(() => {
    const sub = (s: Snapshot) => {
      setSnap(s);
      setLoaded(true);
    };
    subscribers.add(sub);
    void hydrate();
    return () => {
      subscribers.delete(sub);
    };
  }, []);

  const mode = snap[slug] ?? DEFAULT_MODE;
  const setMode = useCallback(
    (m: ForgivenessMode) => setForgivenessFor(slug, m),
    [slug],
  );

  return { mode, setMode, loaded };
}

// Returns the mode shared across every requested slug, or "mixed"
// when the writer has set different modes for different games.
// Used by the global toggle in the SALIHUB hub.
export function useGlobalForgiveness(slugs: readonly string[]): {
  mode: ForgivenessMode | "mixed";
  setAll: (m: ForgivenessMode) => Promise<void>;
  loaded: boolean;
} {
  const [snap, setSnap] = useState<Snapshot>(current);
  const [loaded, setLoaded] = useState(hydrated);

  useEffect(() => {
    const sub = (s: Snapshot) => {
      setSnap(s);
      setLoaded(true);
    };
    subscribers.add(sub);
    void hydrate();
    return () => {
      subscribers.delete(sub);
    };
  }, []);

  // Stable identity of the slug list — avoid re-running the
  // comparison just because the parent re-renders.
  const key = useMemo(() => slugs.join("|"), [slugs]);
  const mode = useMemo<ForgivenessMode | "mixed">(() => {
    let seen: ForgivenessMode | null = null;
    for (const s of slugs) {
      const v = snap[s] ?? DEFAULT_MODE;
      if (seen === null) {
        seen = v;
      } else if (seen !== v) {
        return "mixed";
      }
    }
    return seen ?? DEFAULT_MODE;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, key]);

  const setAll = useCallback(
    (m: ForgivenessMode) => setForgivenessForAll(slugs, m),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return { mode, setAll, loaded };
}

// ------------------------------------------------------------------
// Helpers consumed by the games themselves.
// ------------------------------------------------------------------

// Returns the number of lives the player should get for a given
// forgiveness mode. Centralised here so if we ever shift to a
// different lives-count the games don't need individual edits.
export function livesForMode(mode: ForgivenessMode): number {
  return mode === "high" ? 3 : 1;
}

// Short human-readable label used by the toggle UI.
export function labelForMode(mode: ForgivenessMode | "mixed"): string {
  switch (mode) {
    case "high":
      return "High forgiveness · 3 lives";
    case "low":
      return "Low forgiveness · 1 life";
    case "mixed":
      return "Mixed · per-game";
  }
}
