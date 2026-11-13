// Land — exterior F1 landspeed-record car hero.
// -----------------------------------------------------------------
// A pen-sketch rendering of the player's vehicle: a seriously
// souped-up F1 styled like a land-speed record maker, with extra
// exhausts, aero trims, and scaled fairings.
//
// Rendered with pure `react-native-svg` so it draws identically on
// native + web. Used two ways:
//   1. On the start-screen hero (large, centred).
//   2. Inside the game canvas when the player flips to the chase
//      exterior view, following behind the "car" through the SVG
//      field.
//
// Design notes:
//   • Pencil-stroke aesthetic — thin dark strokes, hint of cross-
//     hatching, no heavy fills. Matches the "graph paper" theme.
//   • `accent` colourises the body panels so the carousel accent
//     bleeds into the hero without breaking the sketch feel.

import Svg, {
  Circle,
  G,
  Line,
  Path,
  Polygon,
  Rect,
} from "react-native-svg";

type Props = {
  width?: number;
  height?: number;
  accent?: string;
  // Side mirrors are explicit so the game engine can hide them as
  // the race wears on (L7 → one lost, L8 → both lost).
  leftMirror?: boolean;
  rightMirror?: boolean;
  showShadow?: boolean;
};

export default function RacecarHero({
  width = 280,
  height = 160,
  accent = "#15803D",
  leftMirror = true,
  rightMirror = true,
  showShadow = true,
}: Props) {
  // viewBox 0..1000 wide, 0..560 tall — generous so the extra
  // exhausts + trims don't clip when the parent downsizes.
  return (
    <Svg width={width} height={height} viewBox="0 0 1000 560">
      {/* Soft ground shadow */}
      {showShadow ? (
        <G opacity={0.3}>
          <Path
            d="M 150 470 Q 500 510 850 470 Q 500 500 150 470 Z"
            fill="#0F172A"
          />
        </G>
      ) : null}

      {/* ---- Main hull: long, streamlined "coke-bottle" fuselage ---- */}
      <G>
        {/* Rear wing */}
        <Rect x={100} y={280} width={120} height={14} fill={accent} stroke="#0F172A" strokeWidth={3} />
        <Line x1={110} y1={280} x2={110} y2={360} stroke="#0F172A" strokeWidth={3} />
        <Line x1={210} y1={280} x2={210} y2={360} stroke="#0F172A" strokeWidth={3} />

        {/* Main body */}
        <Path
          d="
            M 220 350
            L 340 300
            Q 440 270 560 270
            Q 700 272 790 310
            L 870 340
            L 900 370
            L 900 390
            L 850 400
            L 220 400
            Z
          "
          fill={accent}
          stroke="#0F172A"
          strokeWidth={4}
          strokeLinejoin="round"
        />

        {/* Front wing / nose */}
        <Path
          d="M 870 390 L 970 430 L 920 440 L 860 420 Z"
          fill="#F3F4F6"
          stroke="#0F172A"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Rect x={860} y={420} width={110} height={10} fill={accent} stroke="#0F172A" strokeWidth={3} />

        {/* Cockpit hump */}
        <Path
          d="M 440 300 Q 490 240 580 240 Q 640 240 660 290 Z"
          fill="#1E293B"
          stroke="#0F172A"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {/* Visor glint */}
        <Path
          d="M 480 290 Q 530 265 600 275"
          fill="none"
          stroke="#38BDF8"
          strokeWidth={4}
          strokeLinecap="round"
        />

        {/* Side pod — extra scaled aero trim */}
        <Path
          d="M 310 345 L 340 400 L 500 400 L 500 345 Z"
          fill="#CBD5E1"
          stroke="#0F172A"
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Path
          d="M 570 345 L 570 400 L 760 400 L 740 345 Z"
          fill="#CBD5E1"
          stroke="#0F172A"
          strokeWidth={3}
          strokeLinejoin="round"
        />

        {/* ---- Extra exhausts (the "landspeed" signature) ---- */}
        {/* Three stacked tailpipes behind the rear wing */}
        <G stroke="#0F172A" strokeWidth={3}>
          <Rect x={150} y={330} width={70} height={14} fill="#52525B" />
          <Rect x={140} y={350} width={80} height={14} fill="#52525B" />
          <Rect x={160} y={370} width={60} height={14} fill="#52525B" />
          <Circle cx={150} cy={337} r={5} fill="#F97316" />
          <Circle cx={140} cy={357} r={6} fill="#F97316" />
          <Circle cx={160} cy={377} r={5} fill="#F97316" />
        </G>

        {/* ---- Side exhaust stacks (two per side) ---- */}
        <G stroke="#0F172A" strokeWidth={3}>
          <Rect x={360} y={320} width={12} height={34} fill="#52525B" />
          <Rect x={380} y={320} width={12} height={34} fill="#52525B" />
          <Rect x={660} y={320} width={12} height={34} fill="#52525B" />
          <Rect x={680} y={320} width={12} height={34} fill="#52525B" />
        </G>

        {/* ---- Aero trims — small shark fins on the body ---- */}
        <Path d="M 310 300 L 320 270 L 340 300 Z" fill="#CBD5E1" stroke="#0F172A" strokeWidth={2} />
        <Path d="M 700 280 L 715 250 L 740 280 Z" fill="#CBD5E1" stroke="#0F172A" strokeWidth={2} />

        {/* ---- Wheels (big rear, smaller front) ---- */}
        <G stroke="#0F172A" strokeWidth={4}>
          <Circle cx={280} cy={420} r={70} fill="#0F172A" />
          <Circle cx={280} cy={420} r={34} fill="#9CA3AF" />
          <Circle cx={820} cy={430} r={55} fill="#0F172A" />
          <Circle cx={820} cy={430} r={26} fill="#9CA3AF" />
        </G>
        {/* Spokes */}
        <G stroke="#0F172A" strokeWidth={2}>
          <Line x1={280} y1={386} x2={280} y2={454} />
          <Line x1={246} y1={420} x2={314} y2={420} />
          <Line x1={820} y1={404} x2={820} y2={456} />
          <Line x1={794} y1={430} x2={846} y2={430} />
        </G>

        {/* ---- Side mirrors (removable in-game) ---- */}
        {leftMirror ? (
          <G>
            <Line x1={520} y1={275} x2={500} y2={240} stroke="#0F172A" strokeWidth={3} />
            <Circle cx={500} cy={235} r={10} fill="#1E293B" stroke="#0F172A" strokeWidth={3} />
          </G>
        ) : null}
        {rightMirror ? (
          <G>
            <Line x1={580} y1={275} x2={610} y2={240} stroke="#0F172A" strokeWidth={3} />
            <Circle cx={615} cy={235} r={10} fill="#1E293B" stroke="#0F172A" strokeWidth={3} />
          </G>
        ) : null}

        {/* Number on the nose */}
        <Rect x={820} y={360} width={46} height={30} fill="#F8FAFC" stroke="#0F172A" strokeWidth={2} />
        <Polygon
          points="825,363 833,363 836,370 835,386 823,386 823,370"
          fill="#DC2626"
        />
      </G>
    </Svg>
  );
}
