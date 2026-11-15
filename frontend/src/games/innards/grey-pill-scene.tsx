// Innards L11 — "The Grey Pill" escort scene.
// -----------------------------------------------------------------
// The player's craft is now in a wide capillary junction with the
// OTHER submersible (the grey-pill craft piloted by the mirror's
// second man). Visual language:
//   • Smoky-navy backdrop with pulsing capillary walls.
//   • Grey pill drifts to the right of the player, tracking the
//     player's bank with ~0.4s of lag (handled in the parent game
//     loop via escortLane prop).
//   • Approaching hazards render as red/orange chevrons scrolling
//     in from the right — one per scheduled event.
//   • When BRACE is active, a cyan shield halo wraps the grey pill.
//
// Pure presentational — all state lives in the parent refs.
//
// Props mirror the other scene components so the scene-router can
// drive this one off the same per-frame ref snapshot.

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
} from "react-native-svg";

type Hazard = {
  at: number;   // seconds into L11 when it hits
  lane: number; // -1..1 horizontal lane (-1 = left, +1 = right)
  survived?: boolean; // true if the player braced in time
  hit?: boolean;      // true if it landed on the escort
};

type Props = {
  width: number;
  height: number;
  elapsed: number;      // seconds into L11
  bank: number;         // -1..1 player bank
  escortLane: number;   // -1..1 escort lane (lagged)
  escortHp: number;     // 0..1 escort hull integrity
  braceActive: boolean; // true during BRACE window
  hazards: Hazard[];
  paperTop: string;
  paperBottom: string;
};

export default function GreyPillScene({
  width,
  height,
  elapsed,
  bank,
  escortLane,
  escortHp,
  braceActive,
  hazards,
  paperTop,
  paperBottom,
}: Props) {
  if (width <= 0 || height <= 0) return null;

  const centerY = height / 2;
  const playerX = width * (0.42 + bank * 0.15);
  const escortX = width * (0.62 + escortLane * 0.12);
  const escortY = centerY + Math.sin(elapsed * 1.3) * 6;

  // Capillary wall pulse — breathes with the elapsed time.
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 1.8);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="greyBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} />
          <Stop offset="1" stopColor={paperBottom} />
        </LinearGradient>
        <LinearGradient id="greyPillBody" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#6B7280" />
          <Stop offset="0.5" stopColor="#9CA3AF" />
          <Stop offset="1" stopColor="#4B5563" />
        </LinearGradient>
      </Defs>

      {/* Background wash */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#greyBg)" />

      {/* Pulsing capillary walls — top + bottom bands */}
      <Path
        d={`M 0 ${30 + pulse * 10} Q ${width / 2} ${10 + pulse * 6} ${width} ${30 + pulse * 10} L ${width} 0 L 0 0 Z`}
        fill="#7F1D1D"
        opacity={0.35}
      />
      <Path
        d={`M 0 ${height - 30 - pulse * 10} Q ${width / 2} ${height - 10 - pulse * 6} ${width} ${height - 30 - pulse * 10} L ${width} ${height} L 0 ${height} Z`}
        fill="#7F1D1D"
        opacity={0.35}
      />

      {/* Drifting blood cells — purely cosmetic */}
      {Array.from({ length: 10 }).map((_, i) => {
        const cx = ((i * 97 + elapsed * 22) % (width + 40)) - 20;
        const cy = 60 + ((i * 31) % (height - 120));
        return (
          <Circle
            key={`bc-${i}`}
            cx={cx}
            cy={cy}
            r={5}
            fill="#B91C1C"
            opacity={0.45}
          />
        );
      })}

      {/* Scheduled hazards — chevron scrolling in from the right.
          Each hazard renders in the ~2s window around its `at`. */}
      {hazards.map((h, idx) => {
        const dt = h.at - elapsed;
        if (dt > 2.5 || dt < -0.6) return null;
        // x scrolls from the right edge to the escort position as
        // dt goes from 2.5 → 0.
        const progress = Math.max(0, Math.min(1, (2.5 - dt) / 2.5));
        const hx = width - progress * (width - escortX + 30);
        const hy = centerY + h.lane * (height * 0.22);
        const warned = dt <= 1.5 && dt > 0;
        const hitPhase = dt <= 0 && dt > -0.4;
        const colour = h.survived
          ? "#10B981"
          : h.hit
          ? "#DC2626"
          : warned
          ? "#F59E0B"
          : "#F87171";
        return (
          <G key={`hz-${idx}`} opacity={h.hit || h.survived ? 0.55 : 0.95}>
            <Path
              d={`M ${hx} ${hy - 14} L ${hx - 18} ${hy} L ${hx} ${hy + 14} L ${hx + 8} ${hy} Z`}
              fill={colour}
              stroke="#111827"
              strokeWidth={2}
            />
            {warned ? (
              <SvgText
                x={hx - 20}
                y={hy - 20}
                fill="#FDE68A"
                fontSize={10}
                fontWeight="900"
              >
                INCOMING
              </SvgText>
            ) : null}
            {hitPhase && !h.survived ? (
              <Circle
                cx={escortX}
                cy={escortY}
                r={30 + (1 - Math.max(0, dt + 0.4) / 0.4) * 10}
                fill="none"
                stroke="#DC2626"
                strokeWidth={3}
                opacity={0.7}
              />
            ) : null}
          </G>
        );
      })}

      {/* Grey-pill escort submersible — simplified pill shape */}
      <G>
        {braceActive ? (
          <Circle
            cx={escortX}
            cy={escortY}
            r={30}
            fill="none"
            stroke="#22D3EE"
            strokeWidth={3}
            opacity={0.85}
          />
        ) : null}
        <Ellipse
          cx={escortX}
          cy={escortY}
          rx={26}
          ry={11}
          fill="url(#greyPillBody)"
          stroke="#1F2937"
          strokeWidth={2}
        />
        {/* Porthole */}
        <Circle
          cx={escortX + 6}
          cy={escortY}
          r={5}
          fill="#BFDBFE"
          stroke="#1E3A8A"
          strokeWidth={1.5}
        />
        {/* Escort HP strip under the pill */}
        <Rect
          x={escortX - 24}
          y={escortY + 16}
          width={48}
          height={4}
          fill="#1F2937"
          rx={2}
        />
        <Rect
          x={escortX - 24}
          y={escortY + 16}
          width={Math.max(0, 48 * escortHp)}
          height={4}
          fill={escortHp < 0.3 ? "#DC2626" : escortHp < 0.6 ? "#F59E0B" : "#10B981"}
          rx={2}
        />
      </G>

      {/* Player craft indicator — ghost silhouette on the left */}
      <G opacity={0.9}>
        <Ellipse
          cx={playerX}
          cy={centerY}
          rx={22}
          ry={9}
          fill="#78350F"
          stroke="#1F2937"
          strokeWidth={2}
        />
      </G>

      {/* Caption strip at top */}
      <SvgText
        x={12}
        y={20}
        fill="#F9FAFB"
        fontSize={11}
        fontWeight="900"
        letterSpacing={1.4}
      >
        ESCORT · GREY PILL · T {Math.floor(elapsed)}s
      </SvgText>
    </Svg>
  );
}
