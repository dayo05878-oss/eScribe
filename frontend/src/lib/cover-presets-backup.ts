// Cover preset backup / restore.
//
// Writers can snapshot their entire local preset store to a plain
// JSON file (shareable via the OS share sheet or saved to Drive /
// iCloud / email), and later restore it on a new device. This lives
// alongside the Backup Recovery Code flow on the Security screen —
// same "one tap safety net" mental model.
//
// The wire format is deliberately human-readable so a writer can
// eyeball it in a text editor and edit / prune before restore.

import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import {
  listCoverPresets,
  saveCoverPreset,
  type CoverPreset,
} from "@/src/lib/cover-presets";

const BACKUP_VERSION = 1;

interface CoverPresetsBackup {
  kind: "mee.cover_presets.backup";
  version: number;
  exportedAt: string;
  count: number;
  presets: CoverPreset[];
}

export interface RestoreResult {
  ok: true;
  imported: number;
  skipped: number;
  total: number;
}

export interface RestoreError {
  ok: false;
  reason: string;
}

function looksLikePreset(p: any): p is CoverPreset {
  return (
    p &&
    typeof p === "object" &&
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    typeof p.coverId === "string" &&
    typeof p.createdAt === "number" &&
    p.config &&
    typeof p.config === "object"
  );
}

// Serialise + hand off to the share sheet. Returns `false` if the
// writer cancelled or if there's nothing to back up.
export async function exportCoverPresets(): Promise<{
  ok: boolean;
  count: number;
  reason?: string;
}> {
  const presets = await listCoverPresets();
  if (presets.length === 0) {
    return { ok: false, count: 0, reason: "no-presets" };
  }
  const payload: CoverPresetsBackup = {
    kind: "mee.cover_presets.backup",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    count: presets.length,
    presets,
  };
  const body = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `mee-cover-presets-${stamp}.json`;

  if (Platform.OS === "web") {
    try {
      const blob = new Blob([body], { type: "application/json" });
      const w: any = globalThis as any;
      const url = w.URL.createObjectURL(blob);
      const a = w.document.createElement("a");
      a.href = url;
      a.download = filename;
      w.document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        w.document.body.removeChild(a);
        w.URL.revokeObjectURL(url);
      }, 500);
      return { ok: true, count: presets.length };
    } catch (e: any) {
      return { ok: false, count: 0, reason: e?.message ?? "web-download-failed" };
    }
  }

  const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!dir) return { ok: false, count: 0, reason: "no-cache-dir" };
  const uri = `${dir}${filename}`;
  await FileSystem.writeAsStringAsync(uri, body, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) return { ok: false, count: 0, reason: "share-unavailable" };
  await Sharing.shareAsync(uri, {
    dialogTitle: "Backup cover presets",
    mimeType: "application/json",
    UTI: "public.json",
  });
  return { ok: true, count: presets.length };
}

// Pull the file the writer picked, validate, then merge every
// preset in via `saveCoverPreset`. Existing presets are kept — we
// never delete on restore; only skip entries whose id already
// exists locally so a re-import isn't a duplicator.
export async function importCoverPresets(): Promise<
  RestoreResult | RestoreError
> {
  const pick = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/plain", "text/*", "*/*"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (pick.canceled) return { ok: false, reason: "cancelled" };
  const asset = pick.assets?.[0];
  if (!asset?.uri) return { ok: false, reason: "no-file" };

  let raw: string;
  try {
    if (Platform.OS === "web") {
      // On web the picker returns a blob URL — fetch it.
      const res = await fetch(asset.uri);
      raw = await res.text();
    } else {
      raw = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.UTF8,
      });
    }
  } catch (e: any) {
    return { ok: false, reason: `read-failed: ${e?.message ?? e}` };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid-json" };
  }
  if (
    !parsed ||
    parsed.kind !== "mee.cover_presets.backup" ||
    !Array.isArray(parsed.presets)
  ) {
    return { ok: false, reason: "wrong-shape" };
  }

  const existing = await listCoverPresets();
  const existingIds = new Set(existing.map((p) => p.id));
  let imported = 0;
  let skipped = 0;
  for (const p of parsed.presets as any[]) {
    if (!looksLikePreset(p)) {
      skipped += 1;
      continue;
    }
    if (existingIds.has(p.id)) {
      skipped += 1;
      continue;
    }
    // saveCoverPreset generates a fresh id — that's fine, we just
    // want the config to live on the device. Prefix the name so the
    // writer can spot which entries came from restore.
    await saveCoverPreset(
      p.name.startsWith("Restored · ") ? p.name : `Restored · ${p.name}`,
      p.coverId,
      p.config,
    );
    imported += 1;
  }
  return {
    ok: true,
    imported,
    skipped,
    total: parsed.presets.length,
  };
}
