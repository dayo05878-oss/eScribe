// Air — local high scores.
// -----------------------------------------------------------------
// Offline-first leaderboard for the Air doodle. Mirrors the Space
// store shape so the SALIHUB start screen can render a uniform
// top-3 leaderboard per game.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.air.scores.v1";
const MAX_RUNS = 10;

export type AirRun = {
  score: number;
  maxLevel: number;
  endedAt: string;
  reason: string;
};

export async function getRuns(): Promise<AirRun[]> {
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

export async function getBestScore(): Promise<AirRun | null> {
  const runs = await getRuns();
  return runs.length > 0 ? runs[0] : null;
}

export async function recordRun(
  run: Omit<AirRun, "endedAt">,
): Promise<{ slot: number | null; isNewRecord: boolean; previousBest: AirRun | null }> {
  const now = new Date().toISOString();
  const next: AirRun = { ...run, endedAt: now };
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
  };
}

export async function clearRuns(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignored
  }
}

function isRun(v: unknown): v is AirRun {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.score === "number" &&
    typeof r.maxLevel === "number" &&
    typeof r.endedAt === "string" &&
    typeof r.reason === "string"
  );
}
