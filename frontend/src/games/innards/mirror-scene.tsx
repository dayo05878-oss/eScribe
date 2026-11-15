// Innards L12 — "The Plate, From the Other Side" — mirror finale.
// -----------------------------------------------------------------
// The pill-cam has returned. The scene flips: we now watch the OTHER
// man from across the dining table — the one who swallowed the grey
// pill. He speaks the writer's own ending back to them.
//
// Visuals (pure SVG, no runtime assets):
//   • Candlelit dining room backdrop, mirror frame in soft gold.
//   • Second man silhouetted on the far side of the plate.
//   • The plate shows which pill came back (green = survived, grey
//     cracked = escort lost, both intact = ideal ending).
//   • Lines from `captions` fade in sequentially based on elapsed.
//
// Pure presentational — the parent game loop owns the captions
// list, computed from run flags.
//
// Timing: captions is a list of { at: seconds, text: string }.
// A caption is visible from `at` → until the next caption's `at` or
// the end of the level.

import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
  TSpan,
} from "react-native-svg";

export type MirrorCaption = {
  at: number;     // seconds into L12
  text: string;
};

type Props = {
  width: number;
  height: number;
  elapsed: number;
  captions: MirrorCaption[];
  // Visual-only flags that tweak the plate.
  greenPillReturned: boolean;    // always true if the player got here
  greyPillSurvived: boolean;     // L11 escort delivered
  beaconDropped: boolean;
  paperTop: string;
  paperBottom: string;
};

export default function MirrorScene({
  width,
  height,
  elapsed,
  captions,
  greenPillReturned,
  greyPillSurvived,
  beaconDropped,
  paperTop,
  paperBottom,
}: Props) {
  if (width <= 0 || height <= 0) return null;

  // Candle flicker — a mild pulse that drives the glow + silhouette.
  const flicker = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
  // Wake-up: silhouette eases upright over the first ~2s.
  const wake = Math.min(1, elapsed / 2.0);

  // Pick the visible caption — the latest one whose `at` has passed.
  // Each caption fades in over 0.5s and holds until the next.
  let visibleIdx = -1;
  for (let i = captions.length - 1; i >= 0; i--) {
    if (elapsed >= captions[i].at) {
      visibleIdx = i;
      break;
    }
  }
  const visible = visibleIdx >= 0 ? captions[visibleIdx] : null;
  const captionAge = visible ? Math.max(0, elapsed - visible.at) : 0;
  const captionAlpha = Math.min(1, captionAge / 0.5);

  // Plate layout — centred below midline.
  const plateCx = width * 0.5;
  const plateCy = height * 0.68;
  const plateR = Math.min(width, height) * 0.14;

  // Mirror frame — occupies the upper 60%.
  const frameX = width * 0.1;
  const frameY = height * 0.05;
  const frameW = width * 0.8;
  const frameH = height * 0.5;

  // Second man silhouette — behind the plate, upright.
  const manX = width * 0.5;
  const manBaseY = height * 0.55;
  const manHeadY = manBaseY - height * 0.28 * wake;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="mirrorBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} />
          <Stop offset="1" stopColor={paperBottom} />
        </LinearGradient>
        <LinearGradient id="candleGlow" x1="0.5" y1="0" x2="0.5" y2="1">
          <Stop offset="0" stopColor="#FEF3C7" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#FEF3C7" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="mirrorFrame" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#B45309" />
          <Stop offset="0.5" stopColor="#F59E0B" />
          <Stop offset="1" stopColor="#78350F" />
        </LinearGradient>
      </Defs>

      {/* Deep-room background */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#mirrorBg)" />

      {/* Candle glow — soft halo behind the plate */}
      <Ellipse
        cx={plateCx}
        cy={plateCy - plateR * 0.5}
        rx={plateR * (3.2 + flicker * 0.4)}
        ry={plateR * (1.4 + flicker * 0.2)}
        fill="url(#candleGlow)"
        opacity={0.55 + flicker * 0.25}
      />

      {/* Mirror frame (gold-bronze, catching candle) */}
      <Rect
        x={frameX - 6}
        y={frameY - 6}
        width={frameW + 12}
        height={frameH + 12}
        rx={14}
        fill="url(#mirrorFrame)"
        opacity={0.85}
      />
      {/* Mirror inner reflection — dim, slightly wavy */}
      <Rect
        x={frameX}
        y={frameY}
        width={frameW}
        height={frameH}
        rx={8}
        fill="#0B1220"
        opacity={0.9}
      />
      {/* Second-man silhouette inside mirror */}
      <G opacity={0.92}>
        {/* Head */}
        <Circle
          cx={manX}
          cy={manHeadY}
          r={width * 0.055}
          fill="#1F2937"
          stroke="#111827"
          strokeWidth={2}
        />
        {/* Eyes — open after the wake animation */}
        {wake > 0.75 ? (
          <>
            <Circle
              cx={manX - width * 0.02}
              cy={manHeadY - height * 0.005}
              r={2.4}
              fill="#FDE68A"
            />
            <Circle
              cx={manX + width * 0.02}
              cy={manHeadY - height * 0.005}
              r={2.4}
              fill="#FDE68A"
            />
          </>
        ) : null}
        {/* Shoulders */}
        <Path
          d={`M ${manX - width * 0.17} ${manBaseY}
             Q ${manX} ${manHeadY + width * 0.055 + 8} ${manX + width * 0.17} ${manBaseY}
             L ${manX + width * 0.2} ${manBaseY + height * 0.08}
             L ${manX - width * 0.2} ${manBaseY + height * 0.08} Z`}
          fill="#111827"
        />
      </G>

      {/* Candle (short, right of plate) */}
      <G>
        <Rect
          x={plateCx + plateR * 1.2}
          y={plateCy - 18}
          width={6}
          height={22}
          fill="#FEF3C7"
        />
        <Ellipse
          cx={plateCx + plateR * 1.2 + 3}
          cy={plateCy - 22}
          rx={3 + flicker * 1.2}
          ry={6 + flicker * 2}
          fill="#F97316"
          opacity={0.95}
        />
        <Ellipse
          cx={plateCx + plateR * 1.2 + 3}
          cy={plateCy - 20}
          rx={1.5}
          ry={3}
          fill="#FEF3C7"
        />
      </G>

      {/* Plate — on the writer's side of the table */}
      <G>
        <Ellipse
          cx={plateCx}
          cy={plateCy + 2}
          rx={plateR}
          ry={plateR * 0.28}
          fill="#1F2937"
          opacity={0.45}
        />
        <Ellipse
          cx={plateCx}
          cy={plateCy}
          rx={plateR}
          ry={plateR * 0.28}
          fill="#F3F4F6"
          stroke="#9CA3AF"
          strokeWidth={2}
        />
        <Ellipse
          cx={plateCx}
          cy={plateCy}
          rx={plateR * 0.72}
          ry={plateR * 0.2}
          fill="none"
          stroke="#D1D5DB"
          strokeWidth={1.4}
        />

        {/* Green pill — only if the writer actually got here (always) */}
        {greenPillReturned ? (
          <G>
            <Ellipse
              cx={plateCx - plateR * 0.35}
              cy={plateCy - 2}
              rx={plateR * 0.22}
              ry={plateR * 0.09}
              fill="#16A34A"
              stroke="#064E3B"
              strokeWidth={1.5}
            />
            {beaconDropped ? (
              <Circle
                cx={plateCx - plateR * 0.35}
                cy={plateCy - 2}
                r={2}
                fill="#FDE68A"
              />
            ) : null}
          </G>
        ) : null}

        {/* Grey pill — intact if escort survived, cracked if lost */}
        <G>
          <Ellipse
            cx={plateCx + plateR * 0.35}
            cy={plateCy - 2}
            rx={plateR * 0.22}
            ry={plateR * 0.09}
            fill={greyPillSurvived ? "#9CA3AF" : "#4B5563"}
            stroke="#1F2937"
            strokeWidth={1.5}
          />
          {!greyPillSurvived ? (
            <Path
              d={`M ${plateCx + plateR * 0.2} ${plateCy - 4}
                 L ${plateCx + plateR * 0.5} ${plateCy}`}
              stroke="#111827"
              strokeWidth={1.5}
              fill="none"
            />
          ) : null}
        </G>
      </G>

      {/* Caption band — lower third, over a soft dim strip */}
      {visible ? (
        <G opacity={captionAlpha}>
          <Rect
            x={width * 0.08}
            y={height * 0.84}
            width={width * 0.84}
            height={height * 0.1}
            rx={10}
            fill="#0F172A"
            opacity={0.78}
          />
          <SvgText
            x={width * 0.5}
            y={height * 0.9}
            fill="#F9FAFB"
            fontSize={Math.min(16, Math.max(11, width * 0.038))}
            fontWeight="900"
            textAnchor="middle"
            letterSpacing={0.6}
          >
            {visible.text}
          </SvgText>
        </G>
      ) : null}

      {/* Kicker label up top-right so the HUD strip (top-left) doesn't
          cover it. */}
      <SvgText
        x={width - 12}
        y={20}
        fill="#F9FAFB"
        fontSize={11}
        fontWeight="900"
        letterSpacing={1.6}
        opacity={0.8}
        textAnchor="end"
      >
        <TSpan>MIRROR · T {Math.floor(elapsed)}s</TSpan>
      </SvgText>
    </Svg>
  );
}
