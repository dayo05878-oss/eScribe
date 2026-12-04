// Space — tiny beep bank.
// -----------------------------------------------------------------
// Four short WAV beeps bundled as assets, triggered through
// `expo-audio`. We pre-create the players once and reuse them so
// the alerts fire with near-zero latency.
//
// Call sites:
//   • `alert`  — throttle floor stuck
//   • `warn`   — oxygen leak / collision warning
//   • `chime`  — score blip / coord locked
//   • `launch` — L1 countdown tick + lift-off
//
// On web + native, `expo-audio` handles playback. We silently
// swallow any errors — missing sound should never block gameplay.
// Each beep also triggers a haptic pulse on native devices so the
// cockpit feels tactile; haptics are a no-op on web.

import { useAudioPlayer } from "expo-audio";
import { useCallback, useMemo } from "react";

import { haptic } from "./haptics";

const alertSrc = require("../../../assets/sounds/beep-alert.wav");
const warnSrc = require("../../../assets/sounds/beep-warn.wav");
const chimeSrc = require("../../../assets/sounds/beep-chime.wav");
const launchSrc = require("../../../assets/sounds/beep-launch.wav");

export type BeepName = "alert" | "warn" | "chime" | "launch";

export function useBeeps() {
  const alert = useAudioPlayer(alertSrc);
  const warn = useAudioPlayer(warnSrc);
  const chime = useAudioPlayer(chimeSrc);
  const launch = useAudioPlayer(launchSrc);

  const play = useCallback(
    (name: BeepName) => {
      const p = name === "alert" ? alert : name === "warn" ? warn : name === "chime" ? chime : launch;
      try {
        // Reset to 0 so rapid repeats re-fire instead of silently
        // being ignored.
        p.seekTo(0).catch(() => {});
        p.play();
      } catch {
        // audio failures are never fatal
      }
      // Pair every beep with an appropriate haptic pulse.
      switch (name) {
        case "alert":
          haptic("medium");
          break;
        case "warn":
          haptic("warn");
          break;
        case "chime":
          haptic("light");
          break;
        case "launch":
          haptic("heavy");
          break;
      }
    },
    [alert, warn, chime, launch],
  );

  return useMemo(() => ({ play }), [play]);
}
