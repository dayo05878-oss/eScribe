// Land — Ghost lap / race replay storage.
// -----------------------------------------------------------------
// Local-only AsyncStorage. Two tiers:
//   1. bestLap   — the single fastest lap the writer has ever
//      driven, replayed as a translucent silhouette every lap of
//      a new run.
//   2. bestRace  — the full 21-lap chequered-flag path for a
//      future "race-long ghost" toggle.
// Samples are intentionally small (max ~400 per record) so the
// store never grows past ~40KB.

import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "mee.land.ghost.v1";

export type GhostSample = { t: number; x: number };
export type BestLapGhost = { timeMs: number; samples: GhostSample[] };
export type BestRaceGhost = {
  totalMs: number;
  samples: GhostSample[];
  lapTimes: number[];
};
export type GhostData = {
  bestLap: BestLapGhost | null;
  bestRace: BestRaceGhost | null;
};

const EMPTY: GhostData = { bestLap: null, bestRace: null };

// Serialise writes so concurrent save calls (e.g. final lap of the
// race saves BOTH best-lap and best-race) don't clobber each other's
// load-modify-save round-trip (iter 42).
let saveQueue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const next = saveQueue.then(task, task);
  saveQueue = next.catch(() => undefined);
  return next;
}

export async function loadGhost(): Promise<GhostData> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const data = JSON.parse(raw);
    return {
      bestLap: sanitiseLap(data?.bestLap),
      bestRace: sanitiseRace(data?.bestRace),
    };
  } catch {
    return EMPTY;
  }
}

async function save(data: GhostData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* non-fatal; ghost is a nice-to-have */
  }
}

export async function maybeSaveBestLap(
  samples: GhostSample[],
  timeMs: number,
): Promise<BestLapGhost | null> {
  if (samples.length < 2 || !Number.isFinite(timeMs) || timeMs <= 0) return null;
  return enqueue(async () => {
    const current = await loadGhost();
    if (!current.bestLap || timeMs < current.bestLap.timeMs) {
      const next: BestLapGhost = { timeMs, samples: downsample(samples) };
      await save({ ...current, bestLap: next });
      return next;
    }
    return current.bestLap;
  });
}

export async function maybeSaveBestRace(
  samples: GhostSample[],
  totalMs: number,
  lapTimes: number[],
): Promise<BestRaceGhost | null> {
  if (samples.length < 2 || !Number.isFinite(totalMs) || totalMs <= 0) return null;
  return enqueue(async () => {
    const current = await loadGhost();
    if (!current.bestRace || totalMs < current.bestRace.totalMs) {
      const next: BestRaceGhost = {
        totalMs,
        samples: downsample(samples),
        lapTimes: [...lapTimes],
      };
      await save({ ...current, bestRace: next });
      return next;
    }
    return current.bestRace;
  });
}

export async function clearGhost(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

// Linear-interpolate the ghost's x-position at time t (ms into the
// lap or race). Clamped at the endpoints so playback never flickers
// off-screen when the current run is faster or slower than the
// recorded ghost.
export function ghostXAt(samples: GhostSample[], tMs: number): number {
  const n = samples.length;
  if (n === 0) return 0.5;
  if (tMs <= samples[0].t) return samples[0].x;
  if (tMs >= samples[n - 1].t) return samples[n - 1].x;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].t <= tMs) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const f = (tMs - a.t) / Math.max(1, b.t - a.t);
  return a.x + (b.x - a.x) * f;
}

// ----------------------------------------------------------------- //
// Helpers
// ----------------------------------------------------------------- //

function sanitiseLap(v: unknown): BestLapGhost | null {
  if (!v || typeof v !== "object") return null;
  const timeMs = (v as { timeMs?: number }).timeMs;
  const samples = (v as { samples?: unknown }).samples;
  if (!Number.isFinite(timeMs) || !Array.isArray(samples)) return null;
  const clean = samples
    .filter(
      (s): s is GhostSample =>
        !!s &&
        typeof s === "object" &&
        Number.isFinite((s as GhostSample).t) &&
        Number.isFinite((s as GhostSample).x),
    )
    .map((s) => ({ t: s.t, x: clamp(s.x, 0, 1) }));
  if (clean.length < 2) return null;
  return { timeMs: timeMs as number, samples: clean };
}

function sanitiseRace(v: unknown): BestRaceGhost | null {
  if (!v || typeof v !== "object") return null;
  const totalMs = (v as { totalMs?: number }).totalMs;
  const samples = (v as { samples?: unknown }).samples;
  const lapTimes = (v as { lapTimes?: unknown }).lapTimes;
  if (!Number.isFinite(totalMs) || !Array.isArray(samples)) return null;
  const cleanS = samples
    .filter(
      (s): s is GhostSample =>
        !!s &&
        typeof s === "object" &&
        Number.isFinite((s as GhostSample).t) &&
        Number.isFinite((s as GhostSample).x),
    )
    .map((s) => ({ t: s.t, x: clamp(s.x, 0, 1) }));
  if (cleanS.length < 2) return null;
  const cleanL = Array.isArray(lapTimes)
    ? (lapTimes as unknown[]).filter((n): n is number => Number.isFinite(n))
    : [];
  return { totalMs: totalMs as number, samples: cleanS, lapTimes: cleanL };
}

function downsample<T extends { t: number }>(samples: T[]): T[] {
  const MAX = 400;
  if (samples.length <= MAX) return samples;
  const step = samples.length / MAX;
  const out: T[] = [];
  for (let i = 0; i < samples.length; i += step) {
    out.push(samples[Math.floor(i)]);
  }
  return out;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
