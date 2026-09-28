// JS surface for the local `expo-digital-ink` Expo module.
// The concrete `NativeModule` implementation lives in ./ios and ./android.
// Consumers should NOT import this file directly — go through
// `src/lib/digital-ink.ts` which adds graceful fallback for web / Expo Go.

import { requireNativeModule } from "expo-modules-core";

type InkPoint = { x: number; y: number; t: number };
type InkStroke = { points: InkPoint[] };

export type DigitalInkModule = {
  isModelDownloaded(languageTag: string): Promise<boolean>;
  downloadModel(languageTag: string): Promise<void>;
  recognize(
    strokes: InkStroke[],
    languageTag: string,
  ): Promise<{ text: string; score?: number }[]>;
};

// Throws when the native module isn't linked (Expo Go, web).
// `src/lib/digital-ink.ts` catches that and returns `available === false`.
const DigitalInk = requireNativeModule<DigitalInkModule>("DigitalInk");

export default DigitalInk;
