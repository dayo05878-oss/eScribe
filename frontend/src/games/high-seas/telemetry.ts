// High Seas — Telemetry recorder.
// -----------------------------------------------------------------
// Persists cross-run flags that later levels (L10 "Blind Water",
// L11 "The Grudge", L12 "The Long Way Back") need to read back.
// Stored under `mee.highseas.telemetry.v1` in AsyncStorage. Writes
// are defensive — AsyncStorage failures NEVER crash the loop.
//
// Vocabulary
//   • coordLocked — was the L2 five-second coord-lock prompt
//     answered in time? Drives L12's "guided crossing" vs the
//     "manual search" branch. Missing it is NOT a fail state —
//     just a harsher L12.
//   • overtakes  — small ring of entry side / throttle-off point /
//     throttle-on point tags from the player's last few passes.
//     Fed into L11's rival defensive AI so the grudge rematch
//     mirrors the player's habits.
//   • buoyHits   — running count across the race (surfaces on the
//     debrief card so the -25 penalty is legible).

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.highseas.telemetry.v1";
const MAX_OVERTAKES = 8;

export type OvertakeSide = "inside" | "outside";

export type OvertakeTag = {
  // Lap at which the pass happened.
  lap: number;
  // Which side the player went around on.
  side: OvertakeSide;
  // Throttle at the moment the player committed to the pass.
  throttleOn: number;
  // Throttle at the moment the player let off after clearing.
  throttleOff: number;
};

export type HighSeasTelemetry = {
  // Set true the first time the L2 prompt is answered in time.
  // Once true it stays true across runs (reset only by replaying
  // the full race from the top and missing it).
  coordLocked: boolean;
  // Chronological, newest last. Ring-capped at MAX_OVERTAKES.
  overtakes: OvertakeTag[];
  // Last run's buoy hit count — used for the debrief card.
  lastRunBuoyHits: number;
};

const EMPTY: HighSeasTelemetry = {
  coordLocked: false,
  overtakes: [],
  lastRunBuoyHits: 0,
};

export async function loadTelemetry(): Promise<HighSeasTelemetry> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ...EMPTY };
    return {
      coordLocked: !!parsed.coordLocked,
      overtakes: Array.isArray(parsed.overtakes)
        ? (parsed.overtakes as OvertakeTag[]).slice(-MAX_OVERTAKES)
        : [],
      lastRunBuoyHits:
        typeof parsed.lastRunBuoyHits === "number"
          ? parsed.lastRunBuoyHits
          : 0,
    };
  } catch {
    return { ...EMPTY };
  }
}

async function saveTelemetry(next: HighSeasTelemetry): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal.
  }
}

// ---------------------------------------------------------------- //
// Mutators — each one loads, patches, writes.                      //
// ---------------------------------------------------------------- //

export async function setCoordLocked(locked: boolean): Promise<void> {
  const cur = await loadTelemetry();
  // Sticky: once you've ever locked, it stays locked unless this
  // call explicitly clears it (the race reset passes `false`).
  await saveTelemetry({ ...cur, coordLocked: locked });
}

export async function pushOvertake(tag: OvertakeTag): Promise<void> {
  const cur = await loadTelemetry();
  const next = [...cur.overtakes, tag].slice(-MAX_OVERTAKES);
  await saveTelemetry({ ...cur, overtakes: next });
}

export async function setLastRunBuoyHits(n: number): Promise<void> {
  const cur = await loadTelemetry();
  await saveTelemetry({ ...cur, lastRunBuoyHits: Math.max(0, n) });
}

export async function clearTelemetry(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignored
  }
}
