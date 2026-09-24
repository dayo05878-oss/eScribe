// Persistent EULA acceptance flag. Stored under a versioned key so
// wording changes force a re-accept. Uses AsyncStorage (via the same
// helper writer-prefs uses) so acceptance survives across launches
// and app updates.

import { storage } from "@/src/utils/storage";

const KEY = "mee.eula.accepted_version";

export async function readAcceptedEulaVersion(): Promise<string> {
  const v = await storage.getItem<string>(KEY, "");
  return typeof v === "string" ? v : "";
}

export async function markEulaAccepted(version: string): Promise<void> {
  await storage.setItem(KEY, version);
}

export async function isEulaCurrent(current: string): Promise<boolean> {
  const accepted = await readAcceptedEulaVersion();
  return accepted === current;
}
