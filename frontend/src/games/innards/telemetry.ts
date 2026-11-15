// Innards — Telemetry Recorder.
// -----------------------------------------------------------------
// Persists a structured log of the player's most recent expedition
// so later levels (L10 "The Colony") can reach back into the last
// run and build either:
//   • Path A (Foresight run): pre-mark hazards on a re-entry.
//   • Path B (Forensic replay): quiz the writer on what went wrong.
//
// Stored in AsyncStorage under `mee.innards.telemetry.v1`. We keep a
// small ring (MAX_RUNS) so even a successful run doesn't wipe the
// prior one — handy for narrative continuity. All writes are
// defensive: AsyncStorage failures never crash the game loop.
//
// Shape is deliberately flat so the replay UIs can iterate without
// having to reconstruct world objects.

import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "mee.innards.telemetry.v1";
const MAX_RUNS = 5;

// ---------------------------------------------------------------- //
// Event vocabulary                                                 //
// ---------------------------------------------------------------- //

export type HazardKind =
  | "waterSurge"    // L2 water push
  | "beaconMissed"  // L2 — writer let the window close without dropping
  | "beaconDropped" // L2 — writer tapped in time
  | "acidSplash"    // L4 splash damage
  | "hullBreach"    // L4 or L9a — hull collapsed
  | "flushCarried"  // L6 — water took you through
  | "wallStuck"     // L7 — timed out at the wall
  | "wallBreached"  // L7 — stab met the wall
  | "crestHot"      // L8 — bloodstream route
  | "crestCool"     // L8 — gut-exit route
  | "siegeFail"     // L9a — swarm won
  | "wormWin"       // L9b — worm spat you out
  | "escortLost"    // L11 — grey pill hull failed
  | "escortDelivered"; // L11 — grey pill made it home

export type TelemetryEvent = {
  // Absolute ms into the run when this happened.
  at: number;
  // Level at which the event fired.
  level: number;
  kind: HazardKind;
  // Optional descriptor for forensic replay cards.
  note?: string;
};

export type SampleKind = "mucosa" | "chyme" | "bacteria";

export type TelemetryRun = {
  // ISO timestamp of when the run ended.
  endedAt: string;
  // Final run outcome — mirrors the game-over card.
  outcome: "paused" | "fail" | "win";
  // Human-readable failure/win reason (same string as the debrief).
  reason: string;
  // Deepest level the writer reached.
  maxLevel: number;
  // Total run time in ms.
  totalMs: number;
  // Final score (same number as the debrief).
  finalScore: number;
  // Which L9 branch played — null if the writer never reached L9.
  l9Branch: "siege" | "rescue" | null;
  // Stomach samples the writer collected in L3.
  samples: SampleKind[];
  // Beacon dropped in the L2 window?
  beaconDropped: boolean;
  // Event timeline — chronological.
  events: TelemetryEvent[];
};

// ---------------------------------------------------------------- //
// Live recorder — created once per run, flushed on endRun.         //
// ---------------------------------------------------------------- //

export type TelemetryRecorder = {
  // Record a hazard event. Idempotent across calls — same kind can
  // fire multiple times (e.g. acidSplash) and all instances are
  // kept.
  hazard: (
    kind: HazardKind,
    level: number,
    runStartMs: number,
    note?: string,
  ) => void;
  // Mark a stomach sample collection.
  addSample: (kind: SampleKind) => void;
  // Mark the beacon drop (or let the window close unflagged).
  markBeacon: (dropped: boolean) => void;
  // Snapshot the live buffer into a full TelemetryRun.
  snapshot: (meta: {
    endedAt: string;
    outcome: TelemetryRun["outcome"];
    reason: string;
    maxLevel: number;
    totalMs: number;
    finalScore: number;
    l9Branch: TelemetryRun["l9Branch"];
  }) => TelemetryRun;
};

export function createRecorder(): TelemetryRecorder {
  const events: TelemetryEvent[] = [];
  const samples: SampleKind[] = [];
  let beacon = false;

  return {
    hazard(kind, level, runStartMs, note) {
      const now =
        typeof performance !== "undefined" ? performance.now() : Date.now();
      events.push({
        at: Math.max(0, Math.round(now - runStartMs)),
        level,
        kind,
        note,
      });
    },
    addSample(kind) {
      // Dedup — same sample tapped twice shouldn't double-count.
      if (!samples.includes(kind)) samples.push(kind);
    },
    markBeacon(dropped) {
      beacon = dropped;
    },
    snapshot(meta) {
      return {
        endedAt: meta.endedAt,
        outcome: meta.outcome,
        reason: meta.reason,
        maxLevel: meta.maxLevel,
        totalMs: meta.totalMs,
        finalScore: meta.finalScore,
        l9Branch: meta.l9Branch,
        samples: [...samples],
        beaconDropped: beacon,
        events: [...events],
      };
    },
  };
}

// ---------------------------------------------------------------- //
// Persistence                                                      //
// ---------------------------------------------------------------- //

export async function getTelemetryRuns(): Promise<TelemetryRun[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRun) as TelemetryRun[];
  } catch {
    return [];
  }
}

export async function getLastTelemetry(): Promise<TelemetryRun | null> {
  const runs = await getTelemetryRuns();
  return runs.length > 0 ? runs[0] : null;
}

export async function saveTelemetry(run: TelemetryRun): Promise<void> {
  try {
    const current = await getTelemetryRuns();
    // Newest first — ring-capped at MAX_RUNS.
    const next = [run, ...current].slice(0, MAX_RUNS);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal.
  }
}

export async function clearTelemetry(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignored
  }
}

// ---------------------------------------------------------------- //
// Validation                                                       //
// ---------------------------------------------------------------- //

function isRun(v: unknown): v is TelemetryRun {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.endedAt === "string" &&
    typeof r.reason === "string" &&
    typeof r.maxLevel === "number" &&
    typeof r.totalMs === "number" &&
    typeof r.finalScore === "number" &&
    typeof r.beaconDropped === "boolean" &&
    Array.isArray(r.samples) &&
    Array.isArray(r.events)
  );
}
