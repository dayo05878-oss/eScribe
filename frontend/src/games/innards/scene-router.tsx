// Innards — Background Scene Router.
// -----------------------------------------------------------------
// Extracted from innards-canvas.tsx so the main file doesn't ship
// a 100-line switch per frame. Pure dispatch: given the current
// level and the live refs/snapshots fed from the game loop, pick
// the right per-level scene component. Every per-scene file stays
// unchanged — this is purely about keeping innards-canvas readable.

import IntroScene from "./intro-scene";
import EsophagusScene from "./esophagus-scene";
import StomachScene from "./stomach-scene";
import AcidScene from "./acid-scene";
import LedgeScene from "./ledge-scene";
import FlushScene from "./flush-scene";
import StabScene from "./stab-scene";
import CrestScene from "./crest-scene";
import EndgameScene, { type EndgameMode } from "./endgame-scene";
import ColonyScene, {
  type ColonyMode,
  type ColonyGhost,
} from "./colony-scene";
import GreyPillScene from "./grey-pill-scene";
import MirrorScene, { type MirrorCaption } from "./mirror-scene";
import type { InnardsLevelSpec } from "./levels";

// L11 hazard schedule entry — exposed so innards-canvas can own the
// ref list of upcoming hazards and this router just feeds snapshots
// into the scene.
export type EscortHazard = {
  at: number;
  lane: number;
  survived?: boolean;
  hit?: boolean;
};

export type SceneRouterProps = {
  level: number;
  width: number;
  height: number;
  spec: InnardsLevelSpec;

  // L1 — intro progress 0..1
  introProgress: number;

  // Shared scrolling / steering snapshots pulled off the game loop
  // refs on every frame.
  scroll: number;
  bank: number;
  elapsed: number;

  // L3 — camera flash 0..1 decay
  photoFlash: number;

  // L4 — hull integrity 0..1 + splash 0..1 decay
  hullIntegrity: number;
  splash: number;

  // L5/L7/L8 — per-level progress bars
  flushPct: number;
  stabPct: number;
  crestPct: number;

  // L9 — branch mode + cosmetic progress snapshot
  endgameMode: EndgameMode;
  endgameProgress: number;

  // L10 — flashback / colony
  colonyMode: ColonyMode;
  colonyGhosts: ColonyGhost[];
  colonyShiftAt: number;
  colonyClipped: number[];

  // L11 — grey-pill escort
  escortLane: number;
  escortHp: number;
  braceActive: boolean;
  escortHazards: EscortHazard[];

  // L12 — mirror finale
  mirrorCaptions: MirrorCaption[];
  mirrorGreyPillSurvived: boolean;
  mirrorBeaconDropped: boolean;
};

export default function InnardsSceneRouter(props: SceneRouterProps) {
  const {
    level,
    width,
    height,
    spec,
    introProgress,
    scroll,
    bank,
    elapsed,
    photoFlash,
    hullIntegrity,
    splash,
    flushPct,
    stabPct,
    crestPct,
    endgameMode,
    endgameProgress,
    colonyMode,
    colonyGhosts,
    colonyShiftAt,
    colonyClipped,
    escortLane,
    escortHp,
    braceActive,
    escortHazards,
    mirrorCaptions,
    mirrorGreyPillSurvived,
    mirrorBeaconDropped,
  } = props;

  if (level === 1) {
    return <IntroScene width={width} height={height} progress={introProgress} />;
  }
  if (level === 2) {
    return (
      <EsophagusScene
        width={width}
        height={height}
        scroll={scroll}
        bank={bank}
        elapsed={elapsed}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
      />
    );
  }
  if (level === 3) {
    return (
      <StomachScene
        width={width}
        height={height}
        scroll={scroll}
        bank={bank}
        elapsed={elapsed}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
        flash={photoFlash}
      />
    );
  }
  if (level === 4) {
    return (
      <AcidScene
        width={width}
        height={height}
        elapsed={elapsed}
        bank={bank}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
        integrity={hullIntegrity}
        splash={splash}
      />
    );
  }
  if (level === 5) {
    return (
      <LedgeScene
        width={width}
        height={height}
        elapsed={elapsed}
        bank={bank}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
        flushPct={flushPct}
      />
    );
  }
  if (level === 6) {
    return (
      <FlushScene
        width={width}
        height={height}
        elapsed={elapsed}
        scroll={scroll}
        bank={bank}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
      />
    );
  }
  if (level === 7) {
    return (
      <StabScene
        width={width}
        height={height}
        elapsed={elapsed}
        bank={bank}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
        stabPct={stabPct}
      />
    );
  }
  if (level === 8) {
    return (
      <CrestScene
        width={width}
        height={height}
        elapsed={elapsed}
        bank={bank}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
        crestPct={crestPct}
      />
    );
  }
  if (level === 9) {
    // L9 branches on siege/rescue mode decided at the end of L8.
    return (
      <EndgameScene
        width={width}
        height={height}
        elapsed={elapsed}
        bank={bank}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
        mode={endgameMode}
        progress={endgameProgress}
      />
    );
  }
  // L10 — flashback / colony. Mode is decided by L9 branch:
  // win  → foresight,  fail → forensic.
  if (level === 10) {
    return (
      <ColonyScene
        width={width}
        height={height}
        elapsed={elapsed}
        bank={bank}
        mode={colonyMode}
        ghosts={colonyGhosts}
        shiftAt={colonyShiftAt}
        scroll={scroll}
        clippedIdx={colonyClipped}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
      />
    );
  }

  // L11 — grey-pill escort.
  if (level === 11) {
    return (
      <GreyPillScene
        width={width}
        height={height}
        elapsed={elapsed}
        bank={bank}
        escortLane={escortLane}
        escortHp={escortHp}
        braceActive={braceActive}
        hazards={escortHazards}
        paperTop={spec.paperTop}
        paperBottom={spec.paperBottom}
      />
    );
  }

  // L12 — mirror finale.
  return (
    <MirrorScene
      width={width}
      height={height}
      elapsed={elapsed}
      captions={mirrorCaptions}
      greenPillReturned
      greyPillSurvived={mirrorGreyPillSurvived}
      beaconDropped={mirrorBeaconDropped}
      paperTop={spec.paperTop}
      paperBottom={spec.paperBottom}
    />
  );
}
