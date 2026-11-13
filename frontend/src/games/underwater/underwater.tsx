// Underwater — public entry wrapper.
// Mirrors Space/Air/Land/Innards/High Seas shape so
// /salihub/[slug]/play can switch on game.slug and mount us
// uniformly through the MGC console.

import UnderwaterCanvas from "./underwater-canvas";
import type { MGCControlState } from "@/src/games/mgc/console";

type UnderwaterGameProps = {
  state: MGCControlState | null;
};

export default function UnderwaterGame({ state }: UnderwaterGameProps) {
  return <UnderwaterCanvas state={state} />;
}
