// Innards L10 — The Colony (Flashback).
// -----------------------------------------------------------------
// Two divergent paths, chosen by how L9 ended:
//   • Path A — Foresight run  (previous L9 = Worm Rescue / win)
//       A re-entry through a stylised composite tunnel (mouth →
//       stomach → bloodstream) with GHOSTED hazard markers placed
//       exactly where they were encountered on the previous run.
//       The writer banks to avoid them. Halfway through the level,
//       the immune system "remembers" and shifts the remaining
//       hazards sideways (mirror flip of bank offset).
//   • Path B — Forensic replay (previous L9 = Immune Siege / loss)
//       A static scrollable crime scene: dark bloodstream with
//       evidence pins corresponding to each telemetry event from
//       the prior run. The quiz UI (rendered on top) lets the
//       writer pick the correct cause of death across 3 cards.
//       Halfway (after Q2), the immune system "shifts" the evidence
//       and the remaining card uses a swapped data set.
//
// The scene is deliberately purely visual — the quiz logic for
// Path B lives on top in innards-canvas (ColonyPuzzleOverlay).

import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Rect,
  Stop,
  Text as SvgText,
  G,
} from "react-native-svg";
import type { TelemetryEvent } from "./telemetry";

export type ColonyMode = "foresight" | "forensic";

type Props = {
  width: number;
  height: number;
  elapsed: number;
  bank: number;
  mode: ColonyMode;
  // Ghost markers from the previous run; each item is an abstract
  // "hazard dot" with a relative lane (-1..1) and a seconds-into-L10
  // appearance time. For Path B the same list drives the evidence
  // pins (static positions).
  ghosts: ColonyGhost[];
  // Immune shift happens at this proportion of elapsed/duration.
  shiftAt: number; // 0..1
  // Scroll offset accumulated by the game loop.
  scroll: number;
  // Collision indices — ghosts the writer has clipped. Used for
  // visual feedback (fade/skull mark).
  clippedIdx: number[];
  paperTop: string;
  paperBottom: string;
};

export type ColonyGhost = {
  lane: number;        // -1 (left wall) .. +1 (right wall)
  at: number;          // seconds into L10 when it reaches the porthole
  kind: TelemetryEvent["kind"];
  note?: string;
};

export default function ColonyScene({
  width,
  height,
  elapsed,
  bank,
  mode,
  ghosts,
  shiftAt,
  scroll,
  clippedIdx,
  paperTop,
  paperBottom,
}: Props) {
  const cx = width / 2;
  const cy = height / 2;
  const shifted = elapsed >= shiftAt;

  // ------------------------------------------------------------ //
  // Background — deep "flashback" bloodstream gradient            //
  // ------------------------------------------------------------ //
  const bg = (
    <>
      <Defs>
        <LinearGradient id="colonyBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} />
          <Stop offset="1" stopColor={paperBottom} />
        </LinearGradient>
        <LinearGradient id="colonyGlow" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F472B6" stopOpacity={0.12} />
          <Stop offset="1" stopColor="#8B5CF6" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#colonyBg)" />
      <Rect x={0} y={0} width={width} height={height} fill="url(#colonyGlow)" />
    </>
  );

  // ------------------------------------------------------------ //
  // Scrolling vein "ribs" — give parallax to the flashback        //
  // ------------------------------------------------------------ //
  const RIB_COUNT = 10;
  const spacing = height / (RIB_COUNT - 1);
  const offs = (scroll * 60) % spacing;
  const ribs = Array.from({ length: RIB_COUNT + 1 }).map((_, i) => {
    const y = i * spacing - offs;
    const curve = Math.sin((i + elapsed * 0.6) * 0.7) * 10;
    return (
      <Line
        key={`rib-${i}`}
        x1={0}
        y1={y + curve}
        x2={width}
        y2={y - curve}
        stroke="#F472B6"
        strokeOpacity={0.08}
        strokeWidth={1}
      />
    );
  });

  // ------------------------------------------------------------ //
  // Ghost markers / evidence pins                                 //
  // ------------------------------------------------------------ //
  const renderGhosts = ghosts.map((g, i) => {
    const clipped = clippedIdx.includes(i);
    // For Path A (foresight), ghosts only materialise as they near
    // the porthole: visible window = at-1.5 .. at+0.5 seconds
    const reveal =
      mode === "foresight"
        ? Math.max(0, Math.min(1, 1.5 - Math.abs(g.at - elapsed) * 0.9))
        : 1;
    if (reveal <= 0.01) return null;

    // Apply immune-shift: mirror lane after shiftAt.
    const effectiveLane = shifted ? -g.lane : g.lane;
    const x = cx + effectiveLane * (width * 0.35) + (mode === "foresight" ? bank * 14 : 0);
    // For Path A, animate from top → cy as it approaches. For Path
    // B, pin by index.
    let y: number;
    if (mode === "foresight") {
      const dt = g.at - elapsed; // s until reach (positive = above, neg = past)
      y = cy - dt * 90;
    } else {
      // Forensic pins — lay them in a two-column list on the right
      // side to leave the quiz overlay room on the left.
      const row = Math.floor(i / 2);
      y = 50 + row * 42;
      // Static positions for the forensic mode; immune shift only
      // flips tint, not placement (the quiz overlay handles the
      // swap).
    }
    const colour = kindColor(g.kind);
    return (
      <G key={`ghost-${i}`} opacity={clipped ? 0.25 : 0.85 * reveal}>
        <Circle
          cx={mode === "forensic" ? width - 60 - (i % 2) * 42 : x}
          cy={y}
          r={clipped ? 8 : 12}
          fill={colour}
          fillOpacity={0.45}
          stroke={colour}
          strokeWidth={2}
        />
        <SvgText
          x={mode === "forensic" ? width - 60 - (i % 2) * 42 : x}
          y={y + 4}
          fontSize={9}
          fontWeight="900"
          fill="#F9FAFB"
          textAnchor="middle"
        >
          {clipped ? "✕" : labelFor(g.kind)}
        </SvgText>
      </G>
    );
  });

  // ------------------------------------------------------------ //
  // Immune-shift banner (one-shot visual flare)                   //
  // ------------------------------------------------------------ //
  const shiftFlare =
    shifted && elapsed < shiftAt + 1.4 ? (
      <Rect
        x={0}
        y={cy - 20}
        width={width}
        height={40}
        fill="#F472B6"
        fillOpacity={0.15 * (1 - (elapsed - shiftAt) / 1.4)}
      />
    ) : null;

  // ------------------------------------------------------------ //
  // Porthole hairline (Path A only)                               //
  // ------------------------------------------------------------ //
  const hairline =
    mode === "foresight" ? (
      <Line
        x1={cx + bank * 14}
        y1={cy - 40}
        x2={cx + bank * 14}
        y2={cy + 40}
        stroke="#F9FAFB"
        strokeOpacity={0.25}
        strokeWidth={1}
      />
    ) : null;

  return (
    <Svg width={width} height={height}>
      {bg}
      {ribs}
      {shiftFlare}
      {renderGhosts}
      {hairline}
    </Svg>
  );
}

function kindColor(kind: TelemetryEvent["kind"]): string {
  switch (kind) {
    case "acidSplash":
    case "hullBreach":
      return "#DC2626";
    case "waterSurge":
    case "flushCarried":
      return "#3B82F6";
    case "beaconMissed":
      return "#F59E0B";
    case "beaconDropped":
      return "#10B981";
    case "wallStuck":
    case "wallBreached":
      return "#EC4899";
    case "crestHot":
    case "crestCool":
      return "#A855F7";
    case "siegeFail":
      return "#B91C1C";
    case "wormWin":
      return "#22C55E";
    default:
      return "#94A3B8";
  }
}

function labelFor(kind: TelemetryEvent["kind"]): string {
  switch (kind) {
    case "acidSplash":
      return "A";
    case "hullBreach":
      return "B";
    case "waterSurge":
      return "W";
    case "flushCarried":
      return "F";
    case "beaconMissed":
      return "!";
    case "beaconDropped":
      return "✓";
    case "wallStuck":
      return "X";
    case "wallBreached":
      return "▸";
    case "crestHot":
      return "H";
    case "crestCool":
      return "C";
    case "siegeFail":
      return "S";
    case "wormWin":
      return "W";
    default:
      return "·";
  }
}
