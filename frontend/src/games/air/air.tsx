// Air — public entry wrapper.
// Mirrors Space's shape so /salihub/[slug]/play can switch on
// game.slug and mount us uniformly.

import AirCanvas from "./air-canvas";
import type { MGCControlState } from "@/src/games/mgc/console";

type AirGameProps = {
  state: MGCControlState | null;
};

export default function AirGame({ state }: AirGameProps) {
  return <AirCanvas state={state} />;
}
