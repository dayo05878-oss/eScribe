// Land — L10 "Blind" stereo engine audio.
// -----------------------------------------------------------------
// Lightweight pseudo-stereo panning via two `expo-audio` instances
// playing the same looping engine drone. The game loop pushes a
// (angle, nearness) tuple each frame; this hook translates it into
// (leftVolume, rightVolume) and drives both players live.
//
// Why two instances? `expo-audio`'s `AudioPlayer` exposes `volume`
// but not `pan`, so to get a left/right ear split we run one looped
// player per channel and ride their volumes asymmetrically. On
// Expo Go / web preview this behaves consistently.
//
// Usage from land-canvas:
//   const engine = useEngineAudio();
//   useEffect(() => {
//     if (blindMode) engine.start();
//     else engine.stop();
//     return () => engine.stop();
//   }, [blindMode]);
//   // each frame:
//   engine.update(nearestAngle, nearestNearness);
//
// `nearestAngle`  : driver-centric bearing in radians (-pi..pi,
//                   0 = ahead, +pi/2 = right, -pi/2 = left).
// `nearestNearness`: 0..1 (0 = far, 1 = right on the player's tail).

import { useAudioPlayer } from "expo-audio";
import { useCallback, useEffect, useMemo, useRef } from "react";

// Reuse an existing drone-like sound. `outboards-mid.wav` is already
// shipped (used by high-seas) and reads as a low-rev engine note.
const droneSrc = require("../../../assets/sounds/high-seas/outboards-mid.wav");

export function useEngineAudio() {
  const left = useAudioPlayer(droneSrc);
  const right = useAudioPlayer(droneSrc);
  const activeRef = useRef(false);

  const start = useCallback(() => {
    if (activeRef.current) return;
    activeRef.current = true;
    try {
      left.loop = true;
      right.loop = true;
      left.volume = 0;
      right.volume = 0;
      left.play();
      right.play();
    } catch {
      // audio failures are never fatal
    }
  }, [left, right]);

  const stop = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    try {
      left.volume = 0;
      right.volume = 0;
      left.pause();
      right.pause();
      left.seekTo(0).catch(() => {});
      right.seekTo(0).catch(() => {});
    } catch {
      // ignore
    }
  }, [left, right]);

  // Compute a (leftVol, rightVol) pair from a driver-centric angle
  // and a 0..1 nearness. Core idea:
  //   • pan via a cosine curve across the stereo field — angle = 0
  //     (ahead) = equal split, +pi/2 (right) = all right, -pi/2
  //     = all left, ±pi (behind) = equal split but quieter.
  //   • volume scales with nearness² so faint drones sit behind
  //     the engine note of the player's own car.
  const update = useCallback(
    (angle: number, nearness: number) => {
      if (!activeRef.current) return;
      const n = Math.max(0, Math.min(1, nearness));
      // Map |angle| → front/back attenuation (front = 1, directly
      // behind = 0.55 so the player still hears a chaser).
      const facing = (Math.cos(angle) + 1) * 0.5; // 0..1, 1 = ahead
      const backAtten = 0.55 + facing * 0.45;
      // Left/right pan via sin of a half-angle, mapped to [0,1].
      const panRight = (Math.sin(angle) + 1) * 0.5;
      const panLeft = 1 - panRight;
      const gain = n * n * backAtten;
      try {
        left.volume = Math.max(0, Math.min(1, panLeft * gain));
        right.volume = Math.max(0, Math.min(1, panRight * gain));
      } catch {
        // ignore volume failures
      }
    },
    [left, right],
  );

  // Make sure we stop on unmount so audio doesn't survive a route
  // change back to the SALIHUB tiles.
  useEffect(() => {
    return () => {
      try {
        left.pause();
        right.pause();
      } catch {
        // ignore
      }
      activeRef.current = false;
    };
  }, [left, right]);

  // Memoize so consumers (resetRun / triggerGameOver deps) get a
  // stable identity; a fresh object each render re-ran resetRun
  // every frame and froze the game at L1.
  return useMemo(() => ({ start, stop, update }), [start, stop, update]);
}
