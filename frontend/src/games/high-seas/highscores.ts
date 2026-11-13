// High Seas — local high scores.
// -----------------------------------------------------------------
// Offline leaderboard for the High Seas doodle. Mirrors Land/Air/
// Space store shape so the SALIHUB start screen can show a
// uniform top-3 list.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.high-seas.scores.v1";
const MAX_RUNS = 10;

export type SeaRun = {
  score: number;
  maxLevel: number;       // highest level reached
  lapsCompleted: number;  // 0..21
  bestLapMs: number | null;
  totalRaceMs: number;
  endedAt: string;
  reason: string;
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
  run: Omit<SeaRun, "endedAt">,
): Promise<{
  slot: number | null;
  isNewRecord: boolean;
  previousBest: SeaRun | null;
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
  };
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
    typeof r.reason === "string"
  );
}
