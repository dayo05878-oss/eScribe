// Tiny external store for the "OTA update ready" flag.
//
// Both the cold-launch poller (`app/_layout.tsx`) and the manual
// "Check for updates" row (`app/(tabs)/settings.tsx`) publish to
// this store when `expo-updates` fetches a new bundle. The Settings
// tab icon subscribes so it can render a subtle red dot the moment
// the write-in-progress bundle is queued for the next reload.
//
// Persisted to AsyncStorage so the badge survives an app kill — the
// bundle itself is already sitting on disk waiting for reloadAsync,
// so it'd be misleading to lose the badge just because the writer
// swiped up.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "mee.updateReady.v1";

type Listener = () => void;

let ready = false;
let hydrated = false;
const listeners = new Set<Listener>();

// Snapshot cache. useSyncExternalStore requires the same reference
// for equal snapshots — a plain boolean is fine because primitives
// are compared by value.
const getSnapshot = () => ready;
const subscribe = (fn: Listener) => {
  listeners.add(fn);
  // Kick off hydration lazily on first subscribe. Cheap either way.
  if (!hydrated) {
    hydrated = true;
    void AsyncStorage.getItem(STORAGE_KEY).then((v) => {
      if (v === "1" && !ready) {
        ready = true;
        for (const l of listeners) l();
      }
    });
  }
  return () => {
    listeners.delete(fn);
  };
};

function emit() {
  for (const l of listeners) l();
}

export const UpdatesStore = {
  isReady() {
    return ready;
  },
  setReady(v: boolean) {
    if (ready === v) return;
    ready = v;
    // Fire-and-forget persistence.
    void AsyncStorage.setItem(STORAGE_KEY, v ? "1" : "0");
    emit();
  },
  clear() {
    UpdatesStore.setReady(false);
  },
};

export function useUpdateReady(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
