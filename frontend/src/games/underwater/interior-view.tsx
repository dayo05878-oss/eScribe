// Underwater — in-game interior cockpit overlay.
// -----------------------------------------------------------------
// The canopy / dashboard / instruments that sit on top of the game
// canvas. The *canvas* beneath renders the moving water, hazards,
// creatures, and the submersible's own nose silhouette. This
// overlay renders the canopy frame (mullions), the dashboard with
// the signature squid-holding-sub model, depth + oxygen + integrity
// instruments, headlight glow, and the L6 rearview mirror inset
// showing the squid pursuer.
//
// Pure presentational component — gets everything it needs via
// props from the canvas's refs each frame.

import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  RadialGradient,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import type { MGCControlState } from "@/src/games/mgc/console";

type Props = {
  width: number;
  height: number;
  state: MGCControlState | null;
  speed: number;        // 0..1 smoothed speed
  depth: number;        // 0..1 normalized dive depth (visual gauge)
  oxygen: number;       // 0..1 oxygen remaining (always full right now)
  integrity: number;    // 0..1 hull integrity remaining
  beat: number;
  totalBeats: number;
  lives: number;
  maxLives: number;
  beaconLocked: boolean;
  // When provided (L6), render the rearview mirror inset with the
  // squid's distance 0..1 (0 = right behind us, 1 = gave up).
  mirrorSquidDist: number | null;
  // When the canopy is cracked (L7+ damage), render spider cracks.
  canopyCracks: number;
  // L8 emergency ascent — swap to bubble-rush treatment.
  emergencyAscent: boolean;
};

function UWInteriorView({
  width,
  height,
  speed,
  depth,
  oxygen,
  integrity,
  beat,
  totalBeats,
  lives,
  maxLives,
  beaconLocked,
  mirrorSquidDist,
  canopyCracks,
  emergencyAscent,
}: Props) {
  const dashH = Math.max(90, Math.min(140, height * 0.3));
  const canopyBottom = height - dashH;

  // Clamp the depth needle to 0..270 degrees (left-sweep gauge).
  const depthAngle = -140 + depth * 230;
  const oxyAngle = -140 + oxygen * 230;
  const integrityPct = Math.max(0, Math.min(1, integrity));

  return (
    <View style={styles.wrap} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="uwv-dash" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1F2937" />
            <Stop offset="1" stopColor="#030712" />
          </LinearGradient>
          <RadialGradient id="uwv-vignette" cx="50%" cy="50%" r="70%">
            <Stop offset="0.6" stopColor="#000000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0.6" />
          </RadialGradient>
          <RadialGradient id="uwv-headlight" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FEF3C7" stopOpacity="0.4" />
            <Stop offset="1" stopColor="#FEF3C7" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Vignette makes the canopy feel enclosed */}
        <Rect x={0} y={0} width={width} height={height} fill="url(#uwv-vignette)" />

        {/* Headlight spill from the front of the sub (brightens with
            speed) */}
        {!emergencyAscent ? (
          <>
            <Ellipse
              cx={width * 0.3}
              cy={canopyBottom}
              rx={width * 0.35}
              ry={height * 0.4}
              fill="url(#uwv-headlight)"
              opacity={0.3 + speed * 0.4}
            />
            <Ellipse
              cx={width * 0.7}
              cy={canopyBottom}
              rx={width * 0.35}
              ry={height * 0.4}
              fill="url(#uwv-headlight)"
              opacity={0.3 + speed * 0.4}
            />
          </>
        ) : (
          // Emergency ascent — bright surface light from above
          <Ellipse
            cx={width * 0.5}
            cy={-20}
            rx={width}
            ry={height * 0.8}
            fill="url(#uwv-headlight)"
            opacity={0.5}
          />
        )}

        {/* Top canopy arc (frame) */}
        <Path
          d={`M 0 0 Q ${width / 2} ${18} ${width} 0 L ${width} ${canopyBottom} L 0 ${canopyBottom} Z`}
          fill="transparent"
          stroke="#0B1220"
          strokeWidth={3}
          opacity={0.9}
        />
        {/* Horizontal mullion */}
        <Path
          d={`M 0 ${canopyBottom * 0.55} Q ${width / 2} ${canopyBottom * 0.55 + 6} ${width} ${canopyBottom * 0.55}`}
          stroke="#0B1220"
          strokeWidth={1.2}
          fill="none"
          opacity={0.45}
        />
        {/* Vertical mullions */}
        <Path
          d={`M ${width * 0.25} 10 L ${width * 0.25} ${canopyBottom}`}
          stroke="#0B1220"
          strokeWidth={1.1}
          opacity={0.45}
        />
        <Path
          d={`M ${width * 0.5} 6 L ${width * 0.5} ${canopyBottom}`}
          stroke="#0B1220"
          strokeWidth={1.3}
          opacity={0.5}
        />
        <Path
          d={`M ${width * 0.75} 10 L ${width * 0.75} ${canopyBottom}`}
          stroke="#0B1220"
          strokeWidth={1.1}
          opacity={0.45}
        />

        {/* Canopy cracks (L7+ damage) */}
        {canopyCracks > 0 ? (
          <G opacity={0.85}>
            <Path
              d={`M ${width * 0.42} ${canopyBottom * 0.25} L ${width * 0.5} ${canopyBottom * 0.4} L ${width * 0.56} ${canopyBottom * 0.3}`}
              stroke="#F8FAFC"
              strokeWidth={0.8}
              fill="none"
            />
            <Path
              d={`M ${width * 0.5} ${canopyBottom * 0.4} L ${width * 0.48} ${canopyBottom * 0.55}`}
              stroke="#F8FAFC"
              strokeWidth={0.6}
              fill="none"
            />
            {canopyCracks >= 2 ? (
              <>
                <Path
                  d={`M ${width * 0.3} ${canopyBottom * 0.3} L ${width * 0.4} ${canopyBottom * 0.45} L ${width * 0.42} ${canopyBottom * 0.6}`}
                  stroke="#F8FAFC"
                  strokeWidth={0.7}
                  fill="none"
                />
                <Path
                  d={`M ${width * 0.6} ${canopyBottom * 0.35} L ${width * 0.68} ${canopyBottom * 0.5}`}
                  stroke="#F8FAFC"
                  strokeWidth={0.6}
                  fill="none"
                />
              </>
            ) : null}
            {canopyCracks >= 3 ? (
              <>
                <Path
                  d={`M ${width * 0.5} ${canopyBottom * 0.55} L ${width * 0.3} ${canopyBottom * 0.8}`}
                  stroke="#F8FAFC"
                  strokeWidth={0.6}
                  fill="none"
                />
                <Path
                  d={`M ${width * 0.5} ${canopyBottom * 0.55} L ${width * 0.72} ${canopyBottom * 0.82}`}
                  stroke="#F8FAFC"
                  strokeWidth={0.6}
                  fill="none"
                />
              </>
            ) : null}
          </G>
        ) : null}

        {/* --- Dashboard --- */}
        <Rect
          x={0}
          y={canopyBottom}
          width={width}
          height={dashH}
          fill="url(#uwv-dash)"
        />
        {/* Dashboard upper edge glow */}
        <Rect
          x={0}
          y={canopyBottom}
          width={width}
          height={2}
          fill="#1D4ED8"
          opacity={0.7}
        />

        {/* Instruments cluster on the left of the dashboard */}
        {/* Depth gauge */}
        <G transform={`translate(${Math.max(44, width * 0.1)} ${canopyBottom + dashH * 0.42})`}>
          <Circle r={22} fill="#0B1220" stroke="#1D4ED8" strokeWidth={1.4} />
          <Circle r={22} fill="none" stroke="#F8FAFC" strokeWidth={0.5} strokeOpacity={0.2} />
          <SvgText y={-8} fill="#60A5FA" fontSize={6} fontWeight="900" textAnchor="middle">
            DEPTH
          </SvgText>
          <G transform={`rotate(${depthAngle})`}>
            <Path d="M 0 0 L 0 -16" stroke="#60A5FA" strokeWidth={1.5} />
            <Circle r={2} fill="#60A5FA" />
          </G>
          <SvgText y={16} fill="#F8FAFC" fontSize={7} fontWeight="900" textAnchor="middle">
            {Math.round(depth * 1200)}m
          </SvgText>
        </G>

        {/* Oxygen gauge */}
        <G transform={`translate(${Math.max(44, width * 0.1) + 52} ${canopyBottom + dashH * 0.42})`}>
          <Circle r={16} fill="#0B1220" stroke="#F97316" strokeWidth={1.2} />
          <SvgText y={-6} fill="#F97316" fontSize={5.5} fontWeight="900" textAnchor="middle">
            O2
          </SvgText>
          <G transform={`rotate(${oxyAngle})`}>
            <Path d="M 0 0 L 0 -11" stroke="#F97316" strokeWidth={1.3} />
            <Circle r={1.5} fill="#F97316" />
          </G>
        </G>

        {/* Integrity bar in the middle of the dashboard */}
        <G transform={`translate(${width * 0.33} ${canopyBottom + dashH * 0.25})`}>
          <SvgText fill="#60A5FA" fontSize={6} fontWeight="900">
            HULL INTEGRITY
          </SvgText>
          <Rect x={0} y={6} width={120} height={8} rx={2} fill="#0B1220" stroke="#1D4ED8" strokeWidth={0.6} />
          <Rect
            x={1}
            y={7}
            width={Math.max(0, 118 * integrityPct)}
            height={6}
            rx={1}
            fill={
              integrityPct > 0.6
                ? "#22C55E"
                : integrityPct > 0.3
                  ? "#FBBF24"
                  : "#EF4444"
            }
          />
          <SvgText y={26} fill="#F8FAFC" fontSize={7} fontWeight="900">
            {Math.round(integrityPct * 100)}%
          </SvgText>
        </G>

        {/* Beacon state chip (middle) */}
        <G transform={`translate(${width * 0.33} ${canopyBottom + dashH * 0.6})`}>
          <Rect
            x={0}
            y={0}
            width={120}
            height={16}
            rx={8}
            fill={beaconLocked ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.25)"}
            stroke={beaconLocked ? "#22C55E" : "#EF4444"}
            strokeWidth={0.8}
          />
          <SvgText
            x={60}
            y={11}
            fill={beaconLocked ? "#86EFAC" : "#FCA5A5"}
            fontSize={7}
            fontWeight="900"
            textAnchor="middle"
          >
            {beaconLocked ? "BEACON · LOCKED" : "BEACON · NOT SET"}
          </SvgText>
        </G>

        {/* --- Dashboard squid-holding-sub model (right of dashboard) --- */}
        <G
          transform={`translate(${width - Math.max(60, width * 0.13)} ${canopyBottom + dashH * 0.55}) scale(0.9)`}
        >
          {/* Plinth */}
          <Rect x={-22} y={22} width={44} height={5} fill="#78350F" stroke="#431407" strokeWidth={0.5} />
          <Rect x={-24} y={27} width={48} height={2.5} fill="#431407" />
          {/* Squid body */}
          <Ellipse cx={0} cy={9} rx={13} ry={10} fill="#7C3AED" stroke="#4C1D95" strokeWidth={0.8} />
          <Ellipse cx={-2} cy={4} rx={7} ry={3} fill="#A78BFA" opacity={0.65} />
          <Circle cx={-5} cy={9} r={1.5} fill="#FEF3C7" />
          <Circle cx={-5} cy={9} r={0.7} fill="#0B1220" />
          <Circle cx={5} cy={9} r={1.5} fill="#FEF3C7" />
          <Circle cx={5} cy={9} r={0.7} fill="#0B1220" />
          {/* Base tentacles */}
          <Path d="M -11 18 Q -18 22 -16 24 Q -11 26 -7 24" stroke="#7C3AED" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <Path d="M -4 19 Q -4 24 0 26 Q 4 24 4 19" stroke="#7C3AED" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <Path d="M 11 18 Q 18 22 16 24 Q 11 26 7 24" stroke="#7C3AED" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          {/* Two uplifted tentacles */}
          <Path d="M -7 6 Q -15 -6 -19 -15 Q -17 -21 -11 -21" stroke="#7C3AED" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <Path d="M 7 6 Q 15 -6 19 -15 Q 17 -21 11 -21" stroke="#7C3AED" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <Circle cx={-15} cy={-6} r={0.8} fill="#4C1D95" />
          <Circle cx={-18} cy={-13} r={0.8} fill="#4C1D95" />
          <Circle cx={15} cy={-6} r={0.8} fill="#4C1D95" />
          <Circle cx={18} cy={-13} r={0.8} fill="#4C1D95" />
          {/* The submarine held aloft */}
          <G transform="translate(0 -26)">
            <Path
              d="M -14 0 Q -10 -4 0 -4 L 10 -4 Q 14 -4 15 0 L 14 3 Q 10 5 0 5 L -10 5 Q -14 5 -14 0 Z"
              fill="#E5E7EB"
              stroke="#111827"
              strokeWidth={0.6}
            />
            <Rect x={-3} y={-7} width={6} height={4} rx={1} fill="#9CA3AF" stroke="#111827" strokeWidth={0.4} />
            <Rect x={-1.5} y={-9} width={3} height={2} fill="#111827" />
            <Path d="M -12 2 L 12 2" stroke="#DC2626" strokeWidth={0.7} />
            <Path d="M 13 -2 L 17 -4 L 17 4 L 13 2 Z" fill="#9CA3AF" stroke="#111827" strokeWidth={0.4} />
            <Circle cx={-6} cy={0} r={1} fill="#38BDF8" />
            <Circle cx={-3} cy={0} r={1} fill="#38BDF8" />
            <Circle cx={0} cy={0} r={1} fill="#38BDF8" />
            <Circle cx={3} cy={0} r={1} fill="#38BDF8" />
            <Circle cx={6} cy={0} r={1} fill="#38BDF8" />
          </G>
        </G>

        {/* --- Rearview mirror inset (L6 only) --- */}
        {mirrorSquidDist !== null ? (
          <G transform={`translate(${width * 0.5 - 50} ${canopyBottom - 70})`}>
            {/* Mirror frame */}
            <Rect x={-2} y={-2} width={104} height={56} rx={6} fill="#0B1220" stroke="#78350F" strokeWidth={1.4} />
            <Rect x={0} y={0} width={100} height={52} rx={4} fill="#1E1B4B" />
            {/* Watery depths behind */}
            <Rect x={0} y={0} width={100} height={52} rx={4} fill="#020617" opacity={0.6} />
            {/* The squid in the mirror — closer/farther based on dist */}
            <G transform={`translate(50 ${20 + mirrorSquidDist * 24}) scale(${1 - mirrorSquidDist * 0.5})`}>
              <Ellipse cx={0} cy={0} rx={14} ry={10} fill="#7C3AED" stroke="#4C1D95" strokeWidth={0.6} />
              <Circle cx={-5} cy={0} r={1.5} fill="#FEF3C7" />
              <Circle cx={-5} cy={0} r={0.7} fill="#0B1220" />
              <Circle cx={5} cy={0} r={1.5} fill="#FEF3C7" />
              <Circle cx={5} cy={0} r={0.7} fill="#0B1220" />
              {/* Tentacles streaming */}
              <Path d="M -10 8 Q -18 16 -22 20" stroke="#7C3AED" strokeWidth={1.8} fill="none" strokeLinecap="round" />
              <Path d="M -4 9 Q -6 18 -8 22" stroke="#7C3AED" strokeWidth={1.8} fill="none" strokeLinecap="round" />
              <Path d="M 4 9 Q 6 18 8 22" stroke="#7C3AED" strokeWidth={1.8} fill="none" strokeLinecap="round" />
              <Path d="M 10 8 Q 18 16 22 20" stroke="#7C3AED" strokeWidth={1.8} fill="none" strokeLinecap="round" />
            </G>
            {/* Label */}
            <SvgText x={50} y={48} fill="#78350F" fontSize={5.5} fontWeight="900" textAnchor="middle">
              REAR · SQUID {Math.round((1 - mirrorSquidDist) * 100)}%
            </SvgText>
          </G>
        ) : null}

        {/* Personal touches on the right side of the dashboard — small
            taped photo + ring stain for warmth. */}
        <G opacity={0.9}>
          <Rect
            x={width - 60}
            y={canopyBottom + dashH * 0.22}
            width={14}
            height={11}
            rx={0.6}
            fill="#FDE68A"
            stroke="#78350F"
            strokeWidth={0.4}
            transform={`rotate(-6 ${width - 53} ${canopyBottom + dashH * 0.27})`}
          />
        </G>
      </Svg>

      {/* Lives chips row — mounted on top of the SVG so touches still
          pass through to the real controls */}
      <View style={styles.livesRow}>
        {Array.from({ length: maxLives }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.lifeDot,
              i < lives ? styles.lifeDotLive : styles.lifeDotDead,
            ]}
          />
        ))}
        <Text style={styles.beatText}>
          {beat} / {totalBeats}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  livesRow: {
    position: "absolute",
    top: 10,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  lifeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  lifeDotLive: {
    backgroundColor: "#BAE6FD",
  },
  lifeDotDead: {
    backgroundColor: "transparent",
    opacity: 0.4,
  },
  beatText: {
    marginLeft: 10,
    color: "#BAE6FD",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
});

export default memo(UWInteriorView);
