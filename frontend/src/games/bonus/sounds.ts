// Baby Basha Germ — procedural sound effects hook.
// -----------------------------------------------------------------
// Three short WAVs synth'd offline (see /app/scripts/generate_bonus_sfx.py).
//
//   • squeak  — plays on every bash swing (rubber-ducky-ish)
//   • giggle  — "hee hee hee" chain played during Naptime Rush
//   • cleanse — soft xylophone gliss for milestone + Rush trigger
//
// Mirrors the Space `useBeeps` shape so calling code can swap in
// without ceremony. Haptics pair with each cue on native.

import { useAudioPlayer } from "expo-audio";
import { useCallback } from "react";

import { haptic } from "@/src/games/space/haptics";

const squeakSrc = require("../../../assets/sounds/bonus/rattle-squeak.wav");
const giggleSrc = require("../../../assets/sounds/bonus/giggle.wav");
const cleanseSrc = require("../../../assets/sounds/bonus/cleanse-chime.wav");

export type BBGSoundName = "squeak" | "giggle" | "cleanse";

export function useBBGSounds() {
  const squeak = useAudioPlayer(squeakSrc);
  const giggle = useAudioPlayer(giggleSrc);
  const cleanse = useAudioPlayer(cleanseSrc);

  const play = useCallback(
    (name: BBGSoundName) => {
      const p =
        name === "squeak" ? squeak : name === "giggle" ? giggle : cleanse;
      try {
        p.seekTo(0).catch(() => {});
        p.play();
      } catch {
        // swallow — audio failures are never fatal
      }
      switch (name) {
        case "squeak":
          haptic("light");
          break;
        case "giggle":
          haptic("light");
          break;
        case "cleanse":
          haptic("medium");
          break;
      }
    },
    [squeak, giggle, cleanse],
  );

  return { play };
}
