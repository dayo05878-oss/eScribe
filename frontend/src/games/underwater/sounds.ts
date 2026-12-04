// Underwater — submersible soundscape.
// -----------------------------------------------------------------
// Fully-offline procedural SFX bundled as WAVs. Four looping
// thruster layers (idle + low + mid + high) cross-fade with the
// writer's effective speed so the single big thruster feels alive.
// One-shots cover chime (system overlay), sonar ping, impact
// (creature slam), groan (hull stress), bubble burst, bubble
// rush (emergency ascent), torch (L9 looping burn), implosion
// (game over), victory (surface), and a two-tone warning pulse.
//
// Source WAVs were synthesized procedurally by
// `/app/scripts/generate_underwater_sfx.py` — no network at build
// or runtime, matching the local-first mandate.

import { useAudioPlayer } from "expo-audio";
import { useCallback, useEffect, useMemo, useRef } from "react";

const idleSrc = require("../../../assets/sounds/underwater/idle.wav");
const lowSrc = require("../../../assets/sounds/underwater/thruster-low.wav");
const midSrc = require("../../../assets/sounds/underwater/thruster-mid.wav");
const highSrc = require("../../../assets/sounds/underwater/thruster-high.wav");
const chimeSrc = require("../../../assets/sounds/underwater/chime.wav");
const sonarSrc = require("../../../assets/sounds/underwater/sonar.wav");
const bubbleSrc = require("../../../assets/sounds/underwater/bubble.wav");
const bubbleRushSrc = require("../../../assets/sounds/underwater/bubble-rush.wav");
const impactSrc = require("../../../assets/sounds/underwater/impact.wav");
const groanSrc = require("../../../assets/sounds/underwater/groan.wav");
const torchSrc = require("../../../assets/sounds/underwater/torch.wav");
const implosionSrc = require("../../../assets/sounds/underwater/implosion.wav");
const victorySrc = require("../../../assets/sounds/underwater/victory.wav");
const warningSrc = require("../../../assets/sounds/underwater/warning.wav");

export type UWOneShot =
  | "chime"
  | "sonar"
  | "bubble"
  | "bubble-rush"
  | "impact"
  | "groan"
  | "implosion"
  | "victory"
  | "warning";

export function useSubSounds() {
  // Looping thruster layers — allocate once, start muted.
  const idle = useAudioPlayer(idleSrc);
  const low = useAudioPlayer(lowSrc);
  const mid = useAudioPlayer(midSrc);
  const high = useAudioPlayer(highSrc);

  // Looping torch (L9 only)
  const torch = useAudioPlayer(torchSrc);

  // One-shots
  const chime = useAudioPlayer(chimeSrc);
  const sonar = useAudioPlayer(sonarSrc);
  const bubble = useAudioPlayer(bubbleSrc);
  const bubbleRush = useAudioPlayer(bubbleRushSrc);
  const impact = useAudioPlayer(impactSrc);
  const groan = useAudioPlayer(groanSrc);
  const implosion = useAudioPlayer(implosionSrc);
  const victory = useAudioPlayer(victorySrc);
  const warning = useAudioPlayer(warningSrc);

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
      torch.loop = true;
    });
    safe(() => (idle.volume = 0.0));
    safe(() => (low.volume = 0.0));
    safe(() => (mid.volume = 0.0));
    safe(() => (high.volume = 0.0));
    safe(() => (torch.volume = 0.0));
    safe(() => idle.play());
    safe(() => low.play());
    safe(() => mid.play());
    safe(() => high.play());
    safe(() => torch.play());
    return () => {
      safe(() => idle.pause());
      safe(() => low.pause());
      safe(() => mid.pause());
      safe(() => high.pause());
      safe(() => torch.pause());
    };
  }, [idle, low, mid, high, torch]);

  // Smooth throttle → layer volume cross-fade. Called every frame
  // from the game loop. `speed` is 0..1 (smoothed internal speed,
  // not raw throttle, so the audio tracks the actual momentum).
  const setThrottleMix = useCallback(
    (speed: number) => {
      const clamp = (v: number) => Math.max(0, Math.min(1, v));
      // Overall bubble idle sits under everything.
      const idleV = clamp(0.4 + (1 - speed) * 0.4) * 0.55;
      const lowV = clamp(1 - Math.abs(speed - 0.25) * 3) * 0.6;
      const midV = clamp(1 - Math.abs(speed - 0.55) * 3) * 0.7;
      const highV = clamp(1 - Math.abs(speed - 0.9) * 3) * 0.75;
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

  // Torch volume is toggled on at L9 only.
  const setTorch = useCallback(
    (on: boolean) => {
      try {
        torch.volume = on ? 0.5 : 0;
      } catch {
        // ignore
      }
    },
    [torch],
  );

  // One-shot play — rewinds + plays so rapid repeats re-fire.
  const oneShotRef = useRef<Record<UWOneShot, ReturnType<typeof useAudioPlayer>>>({
    chime,
    sonar,
    bubble,
    "bubble-rush": bubbleRush,
    impact,
    groan,
    implosion,
    victory,
    warning,
  });
  oneShotRef.current = {
    chime,
    sonar,
    bubble,
    "bubble-rush": bubbleRush,
    impact,
    groan,
    implosion,
    victory,
    warning,
  };

  const play = useCallback((name: UWOneShot) => {
    try {
      const p = oneShotRef.current[name];
      p.seekTo(0).catch(() => {});
      p.play();
    } catch {
      // audio must never block gameplay
    }
  }, []);

  // Fully silence looping layers — called from the game-over handler
  // so the debrief card isn't droning behind it.
  const silence = useCallback(() => {
    try {
      idle.volume = 0;
      low.volume = 0;
      mid.volume = 0;
      high.volume = 0;
      torch.volume = 0;
    } catch {
      // ignore
    }
  }, [idle, low, mid, high, torch]);

  return useMemo(
    () => ({ setThrottleMix, setTorch, play, silence }),
    [setThrottleMix, setTorch, play, silence],
  );
}
