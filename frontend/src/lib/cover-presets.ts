// Device-local Cover Presets store.
//
// A "preset" is a named snapshot of a CoverConfig scoped to a specific
// Cover Option. Writers can save their favourite look-and-feel, then
// re-apply it in one tap. Stored on AsyncStorage — no cloud sync, no
// auth, works offline.

import { storage } from "@/src/utils/storage";
import type { CoverConfig } from "@/src/lib/writer-prefs";

const KEY = "writer.cover_presets";

export interface CoverPreset {
  id: string;
  name: string;
  coverId: string; // which Cover Option this preset targets
  config: CoverConfig;
  createdAt: number;
}

// Read all presets. Never rejects — returns [] on error.
export async function listCoverPresets(): Promise<CoverPreset[]> {
  const arr = await storage.getItem<CoverPreset[]>(KEY, []);
  return Array.isArray(arr) ? arr : [];
}

// List presets scoped to a specific Cover Option, newest first.
export async function presetsFor(coverId: string): Promise<CoverPreset[]> {
  const all = await listCoverPresets();
  return all
    .filter((p) => p.coverId === coverId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

// Save a new preset. Keeps the store bounded to 40 entries so the
// AsyncStorage payload never balloons.
export async function saveCoverPreset(
  name: string,
  coverId: string,
  config: CoverConfig,
): Promise<CoverPreset> {
  const trimmed = (name ?? "").trim().slice(0, 60) || "Untitled preset";
  const preset: CoverPreset = {
    id: `cp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    name: trimmed,
    coverId,
    config: { ...config, overrides: { ...(config.overrides ?? {}) } },
    createdAt: Date.now(),
  };
  const existing = await listCoverPresets();
  const next = [preset, ...existing].slice(0, 40);
  await storage.setItem(KEY, next);
  return preset;
}

export async function deleteCoverPreset(id: string): Promise<void> {
  const existing = await listCoverPresets();
  await storage.setItem(
    KEY,
    existing.filter((p) => p.id !== id),
  );
}
