// Underwater — local high scores.
// -----------------------------------------------------------------
// Offline leaderboard for the Underwater doodle. Mirrors High Seas
// store shape so the SALIHUB start screen can show a uniform top-3
// list. Adds beacon state so the debrief can celebrate / shame.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.underwater.scores.v1";
const MAX_RUNS = 10;

export type UWRun = {
  score: number;
  maxLevel: number;       // highest level reached
  beatsCompleted: number; // 0..21
  beaconLocked: boolean;  // was the L2 beacon prompt answered in time
  totalDiveMs: number;
  endedAt: string;
  reason: string;
};

export async function getRuns(): Promise<UWRun[]> {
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

export async function getBestScore(): Promise<UWRun | null> {
  const runs = await getRuns();
  return runs.length > 0 ? runs[0] : null;
}

export async function recordRun(
  run: Omit<UWRun, "endedAt">,
): Promise<{
  slot: number | null;
  isNewRecord: boolean;
  previousBest: UWRun | null;
}> {
  const now = new Date().toISOString();
  const next: UWRun = { ...run, endedAt: now };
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

function isRun(v: unknown): v is UWRun {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.score === "number" &&
    typeof r.maxLevel === "number" &&
    typeof r.beatsCompleted === "number" &&
    typeof r.beaconLocked === "boolean" &&
    typeof r.totalDiveMs === "number" &&
    typeof r.endedAt === "string" &&
    typeof r.reason === "string"
  );
}
