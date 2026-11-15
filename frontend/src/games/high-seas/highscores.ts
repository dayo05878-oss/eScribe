// High Seas — local high scores.
// -----------------------------------------------------------------
// Offline leaderboard for the High Seas doodle. Mirrors Land/Air/
// Space store shape so the SALIHUB start screen can show a
// uniform top-3 list. Supports an optional user-supplied `name` so
// writers can label a run ("foggy morning draft") after it ends.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.high-seas.scores.v1";
const MAX_RUNS = 10;
const MAX_NAME_LEN = 24;

export type SeaRun = {
  score: number;
  maxLevel: number;       // highest level reached
  lapsCompleted: number;  // 0..21
  bestLapMs: number | null;
  totalRaceMs: number;
  endedAt: string;
  reason: string;
  // Optional writer-supplied name ("foggy morning draft"). Set
  // after the run via renameRun(). Capped at MAX_NAME_LEN chars
  // and trimmed so the SALIHUB leaderboard row stays single-line.
  name?: string;
};

export async function getRuns(): Promise<SeaRun[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRun);
  } catch {
    return [];
  }
}

export async function getBestScore(): Promise<SeaRun | null> {
  const runs = await getRuns();
  return runs.length > 0 ? runs[0] : null;
}

export async function recordRun(
  run: Omit<SeaRun, "endedAt" | "name"> & { name?: string },
): Promise<{
  slot: number | null;
  isNewRecord: boolean;
  previousBest: SeaRun | null;
  endedAt: string;
}> {
  const now = new Date().toISOString();
  const next: SeaRun = { ...run, endedAt: now };
  const current = await getRuns();
  const previousBest = current.length > 0 ? current[0] : null;
  const combined = [...current, next]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RUNS);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(combined));
  } catch {
    // storage failures never fatal
  }
  const slot = combined.findIndex((r) => r === next);
  return {
    slot: slot >= 0 ? slot + 1 : null,
    isNewRecord: slot === 0 && (!previousBest || next.score > previousBest.score),
    previousBest,
    endedAt: now,
  };
}

// Rename (or clear) a run identified by its endedAt timestamp. We
// use endedAt as the stable ID because it's generated inside
// recordRun and returned to the caller — no separate id column
// needed. Returns true if a matching run was found + updated.
export async function renameRun(
  endedAt: string,
  newName: string | null,
): Promise<boolean> {
  const current = await getRuns();
  const idx = current.findIndex((r) => r.endedAt === endedAt);
  if (idx < 0) return false;
  const trimmed =
    typeof newName === "string"
      ? newName.trim().slice(0, MAX_NAME_LEN)
      : "";
  const next: SeaRun = { ...current[idx] };
  if (trimmed.length > 0) {
    next.name = trimmed;
  } else {
    delete next.name;
  }
  const updated = [...current];
  updated[idx] = next;
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return true;
  } catch {
    return false;
  }
}

function isRun(v: unknown): v is SeaRun {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.score === "number" &&
    typeof r.maxLevel === "number" &&
    typeof r.lapsCompleted === "number" &&
    (r.bestLapMs === null || typeof r.bestLapMs === "number") &&
    typeof r.totalRaceMs === "number" &&
    typeof r.endedAt === "string" &&
    typeof r.reason === "string" &&
    // name is optional — any non-string value just gets dropped
    (r.name === undefined || typeof r.name === "string")
  );
}
