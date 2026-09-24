// Global auto-lock enforcer.
//
// Watches AppState transitions — when the app goes background → active
// AND a PIN/passcode lock is configured AND auto-lock is toggled on
// AND the elapsed background time exceeds the configured threshold,
// we bounce the writer to /start so the unlock flow gates access to
// their recents.
//
// This matches how banking apps / password managers behave: they
// re-lock when you switch to another app and come back after N
// minutes, not while you're actively using the app.

import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { readSecurity } from "@/src/lib/security";

export function useAutoLock() {
  const lastBackgroundedAtRef = useRef<number>(0);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const sub = AppState.addEventListener("change", async (next) => {
      const prev = appStateRef.current;
      appStateRef.current = next;

      // Went to background/inactive — record the timestamp so we can
      // measure how long we were gone when we come back.
      if (prev === "active" && next !== "active") {
        lastBackgroundedAtRef.current = Date.now();
        return;
      }

      // Back to active — check whether we crossed the threshold.
      if (next === "active" && lastBackgroundedAtRef.current > 0) {
        const cfg = await readSecurity();
        const enabled =
          cfg.mode !== "none" && cfg.autoLockOn && cfg.autoLockMin > 0;
        if (enabled) {
          const elapsed = Date.now() - lastBackgroundedAtRef.current;
          const thresholdMs = cfg.autoLockMin * 60_000;
          if (elapsed >= thresholdMs) {
            router.replace("/start" as any);
          }
        }
        lastBackgroundedAtRef.current = 0;
      }
    });

    return () => sub.remove();
  }, []);
}
