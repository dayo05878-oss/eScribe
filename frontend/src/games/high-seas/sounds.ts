// High Seas — boat soundscape.
// -----------------------------------------------------------------
// Fully-offline procedural boat SFX bundled as WAVs. Three looping
// engine layers (idle + low + mid + high) cross-fade with the
// throttle so the quad outboards feel alive without a streaming
// audio engine. Plus one-shots for the start horn, buoy ding,
// splash, crash, and victory chime.
//
// All source WAVs were synthesized procedurally by
// `/app/scripts/generate_high_seas_sfx.py` — no network at build or
// at runtime, matching the local-first mandate.

import { useAudioPlayer } from "expo-audio";
import { useCallback, useEffect, useMemo, useRef } from "react";

const idleSrc = require("../../../assets/sounds/high-seas/idle.wav");
const lowSrc = require("../../../assets/sounds/high-seas/outboards-low.wav");
const midSrc = require("../../../assets/sounds/high-seas/outboards-mid.wav");
const highSrc = require("../../../assets/sounds/high-seas/outboards-high.wav");
const splashSrc = require("../../../assets/sounds/high-seas/splash.wav");
const crashSrc = require("../../../assets/sounds/high-seas/crash.wav");
const hornSrc = require("../../../assets/sounds/high-seas/horn.wav");
const buoySrc = require("../../../assets/sounds/high-seas/buoy-ding.wav");
const victorySrc = require("../../../assets/sounds/high-seas/victory.wav");

export type OneShotName = "splash" | "crash" | "horn" | "buoy" | "victory";

export function useBoatSounds() {
  // Looping engine layers — allocate once, start muted.
  const idle = useAudioPlayer(idleSrc);
  const low = useAudioPlayer(lowSrc);
  const mid = useAudioPlayer(midSrc);
  const high = useAudioPlayer(highSrc);

  // One-shots
  const splash = useAudioPlayer(splashSrc);
  const crash = useAudioPlayer(crashSrc);
  const horn = useAudioPlayer(hornSrc);
  const buoy = useAudioPlayer(buoySrc);
  const victory = useAudioPlayer(victorySrc);

  // Kick the looping layers alive on mount. Setting `loop=true` on
  // expo-audio means we can keep them playing and just modulate
  // volume with throttle; this avoids the click of restarting a
  // player every frame.
  useEffect(() => {
    const safe = (fn: () => void) => {
      try {
        fn();
      } catch {
        // audio must never block gameplay
      }
    };
    safe(() => {
      idle.loop = true;
      low.loop = true;
      mid.loop = true;
      high.loop = true;
    });
    safe(() => (idle.volume = 0.0));
    safe(() => (low.volume = 0.0));
    safe(() => (mid.volume = 0.0));
    safe(() => (high.volume = 0.0));
    safe(() => idle.play());
    safe(() => low.play());
    safe(() => mid.play());
    safe(() => high.play());
    return () => {
      safe(() => idle.pause());
      safe(() => low.pause());
      safe(() => mid.pause());
      safe(() => high.pause());
    };
  }, [idle, low, mid, high]);

  // Smooth throttle → layer volume cross-fade. Called every frame
  // from the game loop. `speed` is 0..1 (smoothed internal speed,
  // not raw throttle, so the audio tracks the actual momentum).
  const setThrottleMix = useCallback(
    (speed: number) => {
      // Overall engine presence rises with speed, so the harbor
      // idle recedes once we're moving.
      const clamp = (v: number) => Math.max(0, Math.min(1, v));
      const idleV = clamp(1 - speed * 1.6) * 0.5;
      const lowV = clamp(1 - Math.abs(speed - 0.3) * 3) * 0.65;
      const midV = clamp(1 - Math.abs(speed - 0.6) * 3) * 0.7;
      const highV = clamp(1 - Math.abs(speed - 0.95) * 3) * 0.75;
      try {
        idle.volume = idleV;
        low.volume = lowV;
        mid.volume = midV;
        high.volume = highV;
      } catch {
        // ignore
      }
    },
    [idle, low, mid, high],
  );

  // One-shot play — rewinds + plays so rapid repeats re-fire.
  const oneShotRef = useRef<Record<OneShotName, ReturnType<typeof useAudioPlayer>>>({
    splash,
    crash,
    horn,
    buoy,
    victory,
  });
  oneShotRef.current = { splash, crash, horn, buoy, victory };

  const play = useCallback((name: OneShotName) => {
    try {
      const p = oneShotRef.current[name];
      p.seekTo(0).catch(() => {});
      p.play();
    } catch {
      // audio must never block gameplay
    }
  }, []);

  // Fully silence engines — called from the game-over handler so
  // the debrief card isn't droning behind it.
  const silence = useCallback(() => {
    try {
      idle.volume = 0;
      low.volume = 0;
      mid.volume = 0;
      high.volume = 0;
    } catch {
      // ignore
    }
  }, [idle, low, mid, high]);

  return useMemo(
    () => ({ setThrottleMix, play, silence }),
    [setThrottleMix, play, silence],
  );
}
