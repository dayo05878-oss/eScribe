// Innards — public entry wrapper.
// -----------------------------------------------------------------
// Mirrors Space/Air/Land shape so `/salihub/[slug]/play` can switch
// on `game.slug` and mount us uniformly. The real game surface
// lives in `./innards-canvas`; this file is intentionally tiny so
// routing stays consistent across every SALIHUB doodle.

import InnardsCanvas from "./innards-canvas";
import type { MGCControlState } from "@/src/games/mgc/console";

type InnardsGameProps = {
  state: MGCControlState | null;
};

export default function InnardsGame({ state }: InnardsGameProps) {
  return <InnardsCanvas state={state} />;
}
