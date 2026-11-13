// Innards — L1 intro scene.
// -----------------------------------------------------------------
// The opening frame is the camera's POV from the plate, reflected
// in a full-length mirror. We see: a round plate (with green pill +
// grey pill), a tall glass of water, and two male figures standing
// at the dining table (faces unseen). The jumpsuit guy is our hero
// — his polka-dot yellow fabric matches the SALIHUB accent.
//
// The scene progresses over ~8 seconds, driven by `progress`
// (0..1):
//   0.00..0.30 — static plate shot
//   0.30..0.55 — hero reaches for the green pill
//   0.55..0.80 — hero reaches for the water glass
//   0.80..1.00 — both hands paused at chest; pre-swallow
//
// Everything is hand-drawn SVG so the scene is instant on boot and
// has no network dependency.

import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

type Props = {
  width: number;
  height: number;
  progress: number;  // 0..1
};

// Three-act storytelling captions keyed to progress.
function captionFor(t: number): string {
  if (t < 0.22) return "The night before the expedition.";
  if (t < 0.45) return "Grey placebo. Green pill-cam. Full glass.";
  if (t < 0.7) return "Reaching for the vessel…";
  if (t < 0.88) return "Chasing it down with water.";
  return "Entering the hatch. Hold on.";
}

export default function IntroScene({ width, height, progress }: Props) {
  const stroke = "#1F2937";
  const t = Math.max(0, Math.min(1, progress));

  // Hero hand positions over time. Green pill is at ~(0.42, 0.72),
  // water glass is at ~(0.58, 0.68). Hands start at "waist" (y=0.9)
  // and animate up toward each prop.
  const greenHandT = clampRange(t, 0.3, 0.55);
  const waterHandT = clampRange(t, 0.55, 0.8);
  // hero hands moving upward and slightly inward
  const leftHand = {
    x: lerp(0.3, 0.42, greenHandT),
    y: lerp(0.9, 0.72, greenHandT),
  };
  const rightHand = {
    x: lerp(0.7, 0.58, waterHandT),
    y: lerp(0.9, 0.68, waterHandT),
  };

  // At 0.85+ the pill lifts a little off the plate
  const greenLift = clampRange(t, 0.85, 1.0);
  const greenY = lerp(0.72, 0.6, greenLift);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="mirrorGlass" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F8FAFC" stopOpacity={1} />
          <Stop offset="1" stopColor="#CBD5E1" stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#D6D3D1" stopOpacity={1} />
          <Stop offset="1" stopColor="#A8A29E" stopOpacity={1} />
        </LinearGradient>
      </Defs>

      {/* Room: back wall warm wallpaper, floor plank */}
      <Rect x={0} y={0} width={width} height={height * 0.78} fill="#FDE68A" />
      {/* Vertical wallpaper stripes for a drawing-room feel */}
      {Array.from({ length: 14 }).map((_, i) => (
        <Line
          key={`ws-${i}`}
          x1={(width * i) / 14}
          y1={0}
          x2={(width * i) / 14}
          y2={height * 0.78}
          stroke="#F59E0B"
          strokeWidth={0.6}
          opacity={0.35}
        />
      ))}
      {/* Wallpaper diamond motif at every other stripe */}
      {Array.from({ length: 7 }).map((_, i) => (
        <G key={`wd-${i}`} opacity={0.3}>
          <Path
            d={`M${(width * (i * 2 + 1)) / 14} ${height * 0.18}
                L${(width * (i * 2 + 1)) / 14 + 4} ${height * 0.22}
                L${(width * (i * 2 + 1)) / 14} ${height * 0.26}
                L${(width * (i * 2 + 1)) / 14 - 4} ${height * 0.22} Z`}
            fill="#B45309"
          />
        </G>
      ))}
      <Rect x={0} y={height * 0.78} width={width} height={height * 0.22} fill="url(#floorGrad)" />
      {/* floor planks */}
      {Array.from({ length: 6 }).map((_, i) => (
        <Line
          key={`p-${i}`}
          x1={0}
          y1={height * 0.78 + ((i + 1) * height * 0.22) / 7}
          x2={width}
          y2={height * 0.78 + ((i + 1) * height * 0.22) / 7}
          stroke="#78716C"
          strokeWidth={0.8}
          opacity={0.6}
        />
      ))}

      {/* Mirror frame (tall, full length, standing against back wall) */}
      <G>
        <Rect
          x={width * 0.22}
          y={height * 0.05}
          width={width * 0.56}
          height={height * 0.82}
          rx={10}
          fill="#92400E"
          stroke={stroke}
          strokeWidth={3}
        />
        <Rect
          x={width * 0.24}
          y={height * 0.07}
          width={width * 0.52}
          height={height * 0.78}
          rx={6}
          fill="url(#mirrorGlass)"
          stroke="#334155"
          strokeWidth={1.5}
        />
        {/* Glass reflection lines */}
        <Path
          d={`M${width * 0.28} ${height * 0.1} L${width * 0.72} ${height * 0.82}`}
          stroke="#fff"
          strokeWidth={2}
          opacity={0.5}
        />
      </G>

      {/* Reflection content — centred inside the mirror glass */}
      <G>
        {/* Dining table top (a stripe inside the mirror) */}
        <Rect
          x={width * 0.26}
          y={height * 0.64}
          width={width * 0.48}
          height={height * 0.1}
          fill="#B45309"
          stroke={stroke}
          strokeWidth={1.8}
        />
        <Line
          x1={width * 0.26}
          y1={height * 0.64}
          x2={width * 0.74}
          y2={height * 0.64}
          stroke="#78350F"
          strokeWidth={1}
        />

        {/* Plate (round, white with grey rim) */}
        <G>
          <Circle
            cx={width * 0.5}
            cy={height * 0.63}
            r={width * 0.11}
            fill="#F8FAFC"
            stroke={stroke}
            strokeWidth={1.8}
          />
          <Circle
            cx={width * 0.5}
            cy={height * 0.63}
            r={width * 0.085}
            fill="none"
            stroke="#CBD5E1"
            strokeWidth={1.5}
          />
        </G>

        {/* Grey pill (capsule shape, left on plate) */}
        <G>
          <Rect
            x={width * 0.46}
            y={height * 0.625}
            width={width * 0.035}
            height={height * 0.02}
            rx={height * 0.01}
            fill="#CBD5E1"
            stroke={stroke}
            strokeWidth={1.4}
          />
        </G>

        {/* Green pill — lifts a little when hero grabs it */}
        <G>
          <Rect
            x={width * 0.5}
            y={height * greenY}
            width={width * 0.035}
            height={height * 0.02}
            rx={height * 0.01}
            fill="#15803D"
            stroke={stroke}
            strokeWidth={1.4}
          />
        </G>

        {/* Glass of water (tall, right of plate) */}
        <G>
          <Rect
            x={width * 0.62}
            y={height * 0.5}
            width={width * 0.07}
            height={height * 0.17}
            rx={3}
            fill="#DBEAFE"
            stroke={stroke}
            strokeWidth={1.8}
            opacity={0.95}
          />
          {/* water meniscus */}
          <Line
            x1={width * 0.62}
            y1={height * 0.56}
            x2={width * 0.69}
            y2={height * 0.56}
            stroke="#3B82F6"
            strokeWidth={1.2}
          />
          {/* highlight on glass */}
          <Rect
            x={width * 0.635}
            y={height * 0.52}
            width={width * 0.008}
            height={height * 0.14}
            fill="#F0F9FF"
            opacity={0.75}
          />
        </G>

        {/* Two male figures — faces unseen, drawn chest-down.
            Figure A (left): suited silhouette.
            Figure B (right): jumpsuit yellow with black polka dots (hero). */}
        <G>
          {/* Suited figure — upper body with curved shoulders, no visible face */}
          <Path
            d={`M${width * 0.33} ${height * 0.88}
                L${width * 0.33} ${height * 0.78}
                Q${width * 0.34} ${height * 0.73} ${width * 0.38} ${height * 0.72}
                Q${width * 0.42} ${height * 0.73} ${width * 0.43} ${height * 0.78}
                L${width * 0.43} ${height * 0.88} Z`}
            fill="#1F2937"
            stroke={stroke}
            strokeWidth={1.6}
          />
          {/* collar notch (back of neck only — face still hidden) */}
          <Rect
            x={width * 0.374}
            y={height * 0.71}
            width={width * 0.012}
            height={height * 0.02}
            fill="#F5DEB3"
          />
          {/* lapel + tie */}
          <Path
            d={`M${width * 0.38} ${height * 0.74}
                L${width * 0.365} ${height * 0.82}
                L${width * 0.4} ${height * 0.82}
                Z`}
            fill="#F8FAFC"
          />
          <Rect
            x={width * 0.378}
            y={height * 0.74}
            width={width * 0.005}
            height={height * 0.08}
            fill="#B91C1C"
          />
        </G>

        <G>
          {/* Jumpsuit hero — torso with rounded shoulders */}
          <Path
            d={`M${width * 0.57} ${height * 0.88}
                L${width * 0.57} ${height * 0.78}
                Q${width * 0.58} ${height * 0.73} ${width * 0.62} ${height * 0.72}
                Q${width * 0.66} ${height * 0.73} ${width * 0.67} ${height * 0.78}
                L${width * 0.67} ${height * 0.88} Z`}
            fill="#FACC15"
            stroke={stroke}
            strokeWidth={1.6}
          />
          {/* back-of-neck skin tone (face still unseen) */}
          <Rect
            x={width * 0.614}
            y={height * 0.71}
            width={width * 0.012}
            height={height * 0.02}
            fill="#F5DEB3"
          />
          {/* polka dots sprinkled on the jumpsuit */}
          {[
            [0.59, 0.77],
            [0.62, 0.79],
            [0.6, 0.83],
            [0.65, 0.85],
            [0.63, 0.87],
            [0.585, 0.81],
          ].map(([px, py], i) => (
            <Circle
              key={`pd-${i}`}
              cx={width * px}
              cy={height * py}
              r={width * 0.006}
              fill="#1F2937"
            />
          ))}
          {/* collar hint */}
          <Path
            d={`M${width * 0.6} ${height * 0.74}
                L${width * 0.62} ${height * 0.755}
                L${width * 0.64} ${height * 0.74}
                Z`}
            fill="#78350F"
          />
          {/* Chest pocket zip detail */}
          <Line
            x1={width * 0.62}
            y1={height * 0.76}
            x2={width * 0.62}
            y2={height * 0.86}
            stroke="#78350F"
            strokeWidth={1}
          />
        </G>

        {/* Hero's hands animating toward the pill + glass */}
        <G>
          <Circle
            cx={width * leftHand.x}
            cy={height * leftHand.y}
            r={width * 0.014}
            fill="#F5DEB3"
            stroke={stroke}
            strokeWidth={1.3}
          />
          <Circle
            cx={width * rightHand.x}
            cy={height * rightHand.y}
            r={width * 0.014}
            fill="#F5DEB3"
            stroke={stroke}
            strokeWidth={1.3}
          />
        </G>
      </G>

      {/* Our in-world camera perspective marker — tiny "YOU ARE
          HERE" dot at the pill origin on the plate, so the writer
          understands this is the pill-cam's POV. */}
      <G>
        <Circle
          cx={width * 0.5}
          cy={height * (greenY + 0.01)}
          r={3}
          fill="#15803D"
          stroke="#F8FAFC"
          strokeWidth={1.2}
        />
      </G>

      {/* Caption strip at the very bottom — explains the shot. */}
      <Rect
        x={width * 0.08}
        y={height * 0.9}
        width={width * 0.84}
        height={height * 0.08}
        rx={6}
        fill="#0F172A"
        opacity={0.86}
      />
      <SvgText
        x={width * 0.5}
        y={height * 0.955}
        fill="#F9FAFB"
        fontSize={Math.max(10, Math.min(16, width * 0.028))}
        fontWeight="900"
        textAnchor="middle"
        letterSpacing={0.6}
      >
        {captionFor(t)}
      </SvgText>

      {/* Final-second POV close-up: a growing green pill rushes
          toward the camera, simulating the swallow moment. This
          cross-dissolves into the L2 esophagus scene. */}
      {t > 0.85 ? (
        <G opacity={clampRange(t, 0.85, 1.0)}>
          {/* Darkening vignette (we're entering the mouth) */}
          <Rect x={0} y={0} width={width} height={height} fill="#0F172A" opacity={0.5} />
          {/* Pill up-close, growing from center */}
          <G
            transform={`translate(${width / 2} ${height * 0.5}) scale(${
              1 + clampRange(t, 0.85, 1.0) * 2.5
            })`}
          >
            <Rect
              x={-width * 0.04}
              y={-height * 0.015}
              width={width * 0.08}
              height={height * 0.03}
              rx={height * 0.015}
              fill="#15803D"
              stroke={stroke}
              strokeWidth={1.4}
            />
            {/* pill seam */}
            <Line
              x1={0}
              y1={-height * 0.015}
              x2={0}
              y2={height * 0.015}
              stroke="#064E3B"
              strokeWidth={1.2}
            />
            {/* highlight */}
            <Rect
              x={-width * 0.035}
              y={-height * 0.012}
              width={width * 0.015}
              height={height * 0.006}
              fill="#86EFAC"
              opacity={0.7}
            />
          </G>
        </G>
      ) : null}
    </Svg>
  );
}

// ---- helpers ----

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function clampRange(v: number, lo: number, hi: number): number {
  return clamp((v - lo) / (hi - lo), 0, 1);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
