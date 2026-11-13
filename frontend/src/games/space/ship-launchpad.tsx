// Space — exterior ship on the launchpad, ready for blastoff.
// -----------------------------------------------------------------
// Companion to `ship-hero.tsx`. Where ShipHero draws the MEE-1 in a
// horizontal "cruising" pose for in-flight tiles, this one shows
// the ship vertical on its service gantry, nose to the sky, with
// the engine bells glowing and a wash of exhaust haze pooling at
// the pad apron. Purpose-built for the /salihub/space start screen
// so the writer sees the mission they're about to board.
//
// All pure react-native-svg — scales crisp at any size, zero
// bitmap assets. Stars twinkle softly via opacity drift tied to a
// RAF-free sin curve of a cached time-from-mount value so the
// render is cheap and does not pull in Reanimated.

import { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

export type ShipLaunchpadProps = {
  width?: number;
  height?: number;
  // When false, the engines are cold (dark bells, no glow). Default
  // is true: ignition in ~T-5, engines are hot and smoke is drifting.
  igniting?: boolean;
};

const STAR_POSITIONS: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: 24, y: 18, r: 1.0 },
  { x: 58, y: 42, r: 1.4 },
  { x: 92, y: 10, r: 0.9 },
  { x: 150, y: 26, r: 1.1 },
  { x: 198, y: 48, r: 0.8 },
  { x: 234, y: 18, r: 1.3 },
  { x: 270, y: 36, r: 0.9 },
  { x: 40, y: 92, r: 0.9 },
  { x: 232, y: 110, r: 1.1 },
  { x: 258, y: 68, r: 0.8 },
];

export default function ShipLaunchpad({
  width = 280,
  height = 220,
  igniting = true,
}: ShipLaunchpadProps) {
  // Tick a tiny counter ~3× per second so the stars twinkle and the
  // exhaust puffs breathe. Much cheaper than an Animated loop and
  // never fires during paused/background states.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const h = setInterval(() => setTick((t) => (t + 1) % 10000), 320);
    return () => clearInterval(h);
  }, []);
  const breathe = 0.55 + 0.45 * Math.sin(tick * 0.6);
  const twinkle = (seed: number) =>
    0.4 + 0.6 * ((Math.sin(tick * 0.5 + seed) + 1) * 0.5);

  // Ship is laid out in the top 2/3 of the canvas, pad in the
  // bottom 1/3 — canvas is 280 × 220 in viewBox units.
  const padY = 168;      // pad surface y
  const shipCX = 140;    // ship center x (also gantry anchor)
  const noseY = 32;      // tip of the nose cone
  const bellsY = padY - 10;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox="0 0 280 220">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#05010F" />
            <Stop offset="0.5" stopColor="#1A0944" />
            <Stop offset="1" stopColor="#4C1D95" />
          </LinearGradient>
          <RadialGradient id="horizon" cx="50%" cy="100%" rx="90%" ry="60%">
            <Stop offset="0" stopColor="#F97316" stopOpacity="0.55" />
            <Stop offset="0.6" stopColor="#7C3AED" stopOpacity="0.25" />
            <Stop offset="1" stopColor="#1A0944" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="hull" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#8E8575" />
            <Stop offset="0.45" stopColor="#F5F1E8" />
            <Stop offset="1" stopColor="#8E8575" />
          </LinearGradient>
          <LinearGradient id="canopyG" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#67E8F9" />
            <Stop offset="1" stopColor="#1E3A8A" />
          </LinearGradient>
          <RadialGradient id="engineGlow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FDE68A" stopOpacity="0.95" />
            <Stop offset="0.4" stopColor="#F97316" stopOpacity="0.6" />
            <Stop offset="1" stopColor="#F97316" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="padMetal" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#52525B" />
            <Stop offset="1" stopColor="#1C1917" />
          </LinearGradient>
          <RadialGradient id="smoke" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#F5F1E8" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#F5F1E8" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Night sky backdrop */}
        <Rect x={0} y={0} width={280} height={220} fill="url(#sky)" />
        {/* Soft horizon aurora behind the pad */}
        <Rect x={0} y={120} width={280} height={100} fill="url(#horizon)" />

        {/* Twinkling stars */}
        {STAR_POSITIONS.map((s, i) => (
          <Circle
            key={`st-${i}`}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill="#FDE68A"
            opacity={twinkle(i)}
          />
        ))}

        {/* Service gantry — a pair of lattice towers hugging the ship */}
        <GantryTower x={shipCX - 44} fromY={60} toY={padY} />
        <GantryTower x={shipCX + 44} fromY={60} toY={padY} />

        {/* Umbilical arms to the ship (two short bridges) */}
        <Rect x={shipCX - 44} y={88} width={28} height={2.5} fill="#71717A" />
        <Rect x={shipCX + 16} y={88} width={28} height={2.5} fill="#71717A" />
        <Rect x={shipCX - 44} y={124} width={28} height={2.5} fill="#71717A" />
        <Rect x={shipCX + 16} y={124} width={28} height={2.5} fill="#71717A" />

        {/* Gantry status lights — alternating red/green that pulse
            on the breathe timer so writers feel the countdown. */}
        <Circle cx={shipCX - 44} cy={74} r={2.2} fill="#EF4444" opacity={breathe} />
        <Circle cx={shipCX + 44} cy={74} r={2.2} fill="#22C55E" opacity={1 - breathe} />
        <Circle cx={shipCX - 44} cy={108} r={2.2} fill="#22C55E" opacity={1 - breathe} />
        <Circle cx={shipCX + 44} cy={108} r={2.2} fill="#EF4444" opacity={breathe} />

        {/* ------- Ship (vertical) ------- */}
        {/* Nose cone */}
        <Polygon
          points={`${shipCX},${noseY} ${shipCX - 10},${noseY + 22} ${shipCX + 10},${noseY + 22}`}
          fill="#D8CFB8"
          stroke="#2B261A"
          strokeWidth={1}
        />
        {/* Body */}
        <Rect
          x={shipCX - 14}
          y={noseY + 22}
          width={28}
          height={92}
          fill="url(#hull)"
          stroke="#2B261A"
          strokeWidth={1.1}
        />
        {/* Panel seam */}
        <Rect x={shipCX - 14} y={noseY + 60} width={28} height={1.2} fill="#5B5340" opacity={0.6} />
        {/* Canopy — pointing forward (up). Hint of the cockpit
            you climb into on the game screen. */}
        <Ellipse
          cx={shipCX}
          cy={noseY + 46}
          rx={10}
          ry={14}
          fill="url(#canopyG)"
          stroke="#1E3A8A"
          strokeWidth={1}
        />
        {/* Canopy specular */}
        <Ellipse cx={shipCX - 3} cy={noseY + 40} rx={3} ry={5} fill="#F0F9FF" opacity={0.75} />

        {/* Decal */}
        <SvgText
          x={shipCX}
          y={noseY + 86}
          fontFamily="System"
          fontSize={8}
          fontWeight="900"
          fill="#2B261A"
          textAnchor="middle"
          opacity={0.75}
        >
          MEE-1
        </SvgText>
        {/* Earth sigil (tiny blue + ring) */}
        <Circle cx={shipCX} cy={noseY + 100} r={3.2} fill="#1E3A8A" />
        <Circle cx={shipCX} cy={noseY + 100} r={3.2} fill="none" stroke="#67E8F9" strokeWidth={0.6} />

        {/* Fins — short triangular stabilisers at the base */}
        <Polygon
          points={`${shipCX - 14},${noseY + 100} ${shipCX - 26},${noseY + 120} ${shipCX - 14},${noseY + 120}`}
          fill="#B5A77B"
          stroke="#2B261A"
          strokeWidth={0.9}
        />
        <Polygon
          points={`${shipCX + 14},${noseY + 100} ${shipCX + 26},${noseY + 120} ${shipCX + 14},${noseY + 120}`}
          fill="#B5A77B"
          stroke="#2B261A"
          strokeWidth={0.9}
        />

        {/* Engine bells */}
        <Rect x={shipCX - 12} y={bellsY - 10} width={24} height={10} fill="#3B3327" />
        <Polygon
          points={`${shipCX - 12},${bellsY - 10} ${shipCX - 16},${bellsY} ${shipCX + 16},${bellsY} ${shipCX + 12},${bellsY - 10}`}
          fill="#1C1A14"
          stroke="#2B261A"
          strokeWidth={0.8}
        />

        {/* Engine glow + exhaust — only when igniting */}
        {igniting ? (
          <G>
            <Circle
              cx={shipCX}
              cy={bellsY + 10}
              r={26 + breathe * 6}
              fill="url(#engineGlow)"
            />
            <Circle cx={shipCX} cy={bellsY + 2} r={3} fill="#FDE68A" />
            {/* Little flame tongues flickering */}
            {Array.from({ length: 4 }).map((_, i) => (
              <Polygon
                key={`fl-${i}`}
                points={`${shipCX - 8 + i * 5},${bellsY} ${shipCX - 6 + i * 5},${bellsY + 10 + ((tick + i) % 3) * 2} ${shipCX - 4 + i * 5},${bellsY}`}
                fill={i % 2 === 0 ? "#F97316" : "#FDE68A"}
                opacity={0.75}
              />
            ))}
          </G>
        ) : null}

        {/* ------- Pad ------- */}
        {/* Flame trench shadow */}
        <Ellipse cx={shipCX} cy={padY} rx={70} ry={8} fill="#000000" opacity={0.5} />
        {/* Pad deck */}
        <Rect x={10} y={padY} width={260} height={16} fill="url(#padMetal)" />
        {/* Deck seam */}
        <Rect x={10} y={padY + 15} width={260} height={1} fill="#000" opacity={0.5} />
        {/* Hold-down clamps */}
        <Rect x={shipCX - 22} y={padY - 4} width={6} height={6} fill="#52525B" />
        <Rect x={shipCX + 16} y={padY - 4} width={6} height={6} fill="#52525B" />

        {/* Smoke puffs drifting out of the flame trench */}
        {igniting ? (
          <G>
            <Ellipse
              cx={shipCX - 44}
              cy={padY + 12 - breathe * 4}
              rx={30 + breathe * 10}
              ry={10 + breathe * 3}
              fill="url(#smoke)"
            />
            <Ellipse
              cx={shipCX + 48}
              cy={padY + 10 + breathe * 2}
              rx={28 + (1 - breathe) * 10}
              ry={10 + (1 - breathe) * 3}
              fill="url(#smoke)"
            />
            <Ellipse
              cx={shipCX}
              cy={padY + 16}
              rx={60}
              ry={6}
              fill="url(#smoke)"
              opacity={0.8}
            />
          </G>
        ) : null}

        {/* Ground line */}
        <Rect x={0} y={padY + 16} width={280} height={4} fill="#0B0617" />
      </Svg>
    </View>
  );
}

// ----------------------------------------------------------------- //
// GantryTower — a thin lattice column with angled cross-braces.     //
// ----------------------------------------------------------------- //

function GantryTower({ x, fromY, toY }: { x: number; fromY: number; toY: number }) {
  const w = 8;
  const rows = 6;
  const step = (toY - fromY) / rows;
  const braces: React.ReactNode[] = [];
  for (let i = 0; i < rows; i++) {
    const y0 = fromY + i * step;
    const y1 = y0 + step;
    // Diagonal × on each cell — no <Line>, we use thin rects rotated
    // via `transform` for crispness at small sizes.
    braces.push(
      <Polygon
        key={`b-${i}-a`}
        points={`${x - w / 2},${y0} ${x + w / 2},${y1} ${x + w / 2 - 0.8},${y1 + 0.8} ${x - w / 2 - 0.8},${y0 + 0.8}`}
        fill="#52525B"
      />,
      <Polygon
        key={`b-${i}-b`}
        points={`${x + w / 2},${y0} ${x - w / 2},${y1} ${x - w / 2 + 0.8},${y1 + 0.8} ${x + w / 2 + 0.8},${y0 + 0.8}`}
        fill="#52525B"
      />,
    );
  }
  return (
    <G>
      {/* Verticals */}
      <Rect x={x - w / 2 - 1} y={fromY} width={1.5} height={toY - fromY} fill="#71717A" />
      <Rect x={x + w / 2 - 0.5} y={fromY} width={1.5} height={toY - fromY} fill="#71717A" />
      {braces}
      {/* Base */}
      <Rect x={x - w} y={toY} width={w * 2} height={4} fill="#3F3F46" />
    </G>
  );
}
