// Space — the first SALIHUB doodle (public entry).
// -----------------------------------------------------------------
// Thin pass-through to `./space-canvas`. We used to lazy-load Skia's
// WASM runtime here via `WithSkiaWeb`, but the Space surface now
// renders with plain `react-native-svg` + a JS RAF loop. That means:
//   • Zero WASM boot step on web (no CanvasKit download).
//   • Identical code path on native and web.
//   • The Skia dependency stays installed but unused for this game
//     so later SALIHUB doodles can still opt into it if they want.

import SpaceCanvas from "./space-canvas";
import type { MGCControlState } from "@/src/games/mgc/console";

type SpaceGameProps = {
  state: MGCControlState | null;
  onExit?: () => void;
};

export default function SpaceGame({ state, onExit }: SpaceGameProps) {
  return <SpaceCanvas state={state} onExit={onExit} />;
}
