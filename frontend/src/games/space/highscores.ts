// Space — local high scores.
// -----------------------------------------------------------------
// Offline-first leaderboard for Space. Stores up to 10 best runs
// in AsyncStorage keyed by writer device (no cloud sync, no account
// required). Each run keeps its final score, the highest level
// reached, and an ISO timestamp so we can display "2d ago".
//
// Call sites:
//   • `recordRun(...)` on mission end — returns whether it's a new
//     personal best.
//   • `getBestScore()` / `getBestForLevel(n)` on the start screen
//     and the mission replay card.
//
// Storage schema (v1):
//   mee.space.scores = Run[]   (sorted desc by score, cap 10)
// If the schema ever changes, bump STORAGE_KEY so reads of an old
// shape silently reset to an empty list.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.space.scores.v1";
const MAX_RUNS = 10;

export type SpaceRun = {
  score: number;      // integer, final score at mission end
  maxLevel: number;   // highest level the writer reached (1-9)
  endedAt: string;    // ISO timestamp
  reason: string;     // why the mission ended, short label
};

// Read the raw list. Returns [] on any parse error or missing key.
export async function getRuns(): Promise<SpaceRun[]> {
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

export async function getBestScore(): Promise<SpaceRun | null> {
  const runs = await getRuns();
  return runs.length > 0 ? runs[0] : null;
}

export async function getBestForLevel(level: number): Promise<SpaceRun | null> {
  const runs = await getRuns();
  // Best run that *reached* this level is the highest score among
  // runs with maxLevel >= level.
  const eligible = runs.filter((r) => r.maxLevel >= level);
  return eligible.length > 0 ? eligible[0] : null;
}

// Record a finished run. Returns the new ranked slot (1 = top) if
// the run made it into the top 10, null otherwise. Also returns
// `isNewRecord` when it's now rank 1 overall.
export async function recordRun(
  run: Omit<SpaceRun, "endedAt">,
): Promise<{ slot: number | null; isNewRecord: boolean; previousBest: SpaceRun | null }> {
  const now = new Date().toISOString();
  const next: SpaceRun = { ...run, endedAt: now };
  const current = await getRuns();
  const previousBest = current.length > 0 ? current[0] : null;
  const combined = [...current, next]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RUNS);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(combined));
  } catch {
    // Storage failures are never fatal — we just return the
    // ranking we'd have given.
  }
  const slot = combined.findIndex((r) => r === next);
  return {
    slot: slot >= 0 ? slot + 1 : null,
    isNewRecord: slot === 0 && (!previousBest || next.score > previousBest.score),
    previousBest,
  };
}

// Erase all history — used by the start-screen reset action.
export async function clearRuns(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignored
  }
}

// Sync shim for screens that want a cached value without awaiting.
// Not all platforms support AsyncStorage sync access so we expose
// an async `getOverallBest()` the start screen can `useEffect` on.
export async function getOverallBest(): Promise<SpaceRun | null> {
  return getBestScore();
}

function isRun(v: unknown): v is SpaceRun {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.score === "number" &&
    typeof r.maxLevel === "number" &&
    typeof r.endedAt === "string" &&
    typeof r.reason === "string"
  );
}
