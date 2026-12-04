// Engine-start chime — the audio half of the retro-car Start pill
// ritual. Plays a 320 ms synthesized engine-rev clip alongside the
// `hapticHorn()` double-tap so tapping the car both feels AND
// sounds like turning the key on a 70s coupé.
//
// Design notes:
//   * Uses `expo-audio`, matching the Space-game beeps bank.
//   * Pre-created player at hook mount keeps latency near zero.
//   * `seekTo(0)` before every play so repeat taps always fire
//     from the start, not from wherever the last tap left off.
//   * Errors are swallowed — audio should never block navigation.
//   * Silent no-op on web if the audio session isn't ready yet.

import { useAudioPlayer } from "expo-audio";
import { useCallback } from "react";

const chimeSrc = require("../../assets/sounds/engine-chime.wav");

export function useEngineChime() {
  const player = useAudioPlayer(chimeSrc);

  return useCallback(() => {
    try {
      // Reset first so rapid repeat taps don't silently fail
      // (the player ignores play() while already at the tail).
      // seekTo returns a Promise and can reject async while the
      // player is still loading — swallow so a cold tap of Start
      // never red-screens the app.
      player.seekTo(0).catch(() => {});
      player.play();
    } catch {
      // never fatal — audio is decorative here, not required.
    }
  }, [player]);
}
