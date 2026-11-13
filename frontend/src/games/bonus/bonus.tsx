// Baby Basha Germ — public entry wrapper.
// Mirrors Space/Air/Land/Innards/High Seas/Underwater shape so
// /salihub/[slug]/play can switch on game.slug and mount us
// uniformly through the MGC console.

import BBGCanvas from "./bonus-canvas";
import type { MGCControlState } from "@/src/games/mgc/console";

type BonusGameProps = {
  state: MGCControlState | null;
};

export default function BonusGame({ state }: BonusGameProps) {
  return <BBGCanvas state={state} />;
}
