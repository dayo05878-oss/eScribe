// Land — public entry wrapper.
// Mirrors Space/Air's shape so /salihub/[slug]/play can switch on
// game.slug and mount us uniformly.

import LandCanvas from "./land-canvas";
import type { MGCControlState } from "@/src/games/mgc/console";

type LandGameProps = {
  state: MGCControlState | null;
};

export default function LandGame({ state }: LandGameProps) {
  return <LandCanvas state={state} />;
}
