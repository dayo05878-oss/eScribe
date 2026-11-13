// Innards — local high scores.
// -----------------------------------------------------------------
// Offline leaderboard for the Innards doodle. Mirrors Air/Space/
// Land store shape so the SALIHUB start screen can show a uniform
// top-3 list.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.innards.scores.v1";
const MAX_RUNS = 10;

export type InnardsRun = {
  score: number;
  maxLevel: number;        // highest level reached (1..9)
  beaconDropped: boolean;  // did L2 beacon land in-window
  photosTaken: number;     // L3 auto-snaps captured
  totalMs: number;         // total expedition time
  endedAt: string;
  reason: string;
};

export async function getRuns(): Promise<InnardsRun[]> {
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

export async function getBestScore(): Promise<InnardsRun | null> {
  const runs = await getRuns();
  return runs.length > 0 ? runs[0] : null;
}

export async function recordRun(
  run: Omit<InnardsRun, "endedAt">,
): Promise<{
  slot: number | null;
  isNewRecord: boolean;
  previousBest: InnardsRun | null;
}> {
  const now = new Date().toISOString();
  const next: InnardsRun = { ...run, endedAt: now };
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

function isRun(v: unknown): v is InnardsRun {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.score === "number" &&
    typeof r.maxLevel === "number" &&
    typeof r.beaconDropped === "boolean" &&
    typeof r.photosTaken === "number" &&
    typeof r.totalMs === "number" &&
    typeof r.endedAt === "string" &&
    typeof r.reason === "string"
  );
}
