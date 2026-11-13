// Baby Basha Germ — local high scores.
// -----------------------------------------------------------------
// Offline leaderboard mirroring Space / Air / Innards / High Seas /
// Underwater shape so the SALIHUB start screen can show a uniform
// Top-3 list for every doodle.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.bonus.scores.v1";
const MAX_RUNS = 10;

export type BBGRun = {
  score: number;
  maxLevel: number;          // highest level reached (1..9)
  germsBashed: number;       // lifetime of this run
  maxCombo: number;          // peak cleanliness multiplier
  totalRunMs: number;        // total elapsed
  endedAt: string;           // ISO timestamp
  reason: string;            // one-line summary
};

export async function getRuns(): Promise<BBGRun[]> {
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

export async function getBestScore(): Promise<BBGRun | null> {
  const runs = await getRuns();
  return runs.length > 0 ? runs[0] : null;
}

export async function recordRun(
  run: Omit<BBGRun, "endedAt">,
): Promise<{
  slot: number | null;
  isNewRecord: boolean;
  previousBest: BBGRun | null;
}> {
  const now = new Date().toISOString();
  const next: BBGRun = { ...run, endedAt: now };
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

function isRun(v: unknown): v is BBGRun {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.score === "number" &&
    typeof r.maxLevel === "number" &&
    typeof r.germsBashed === "number" &&
    typeof r.maxCombo === "number" &&
    typeof r.totalRunMs === "number" &&
    typeof r.endedAt === "string" &&
    typeof r.reason === "string"
  );
}
