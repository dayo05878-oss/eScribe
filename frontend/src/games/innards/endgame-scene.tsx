// Innards L9 — dual endgame scene (Immune Siege / Worm Rescue).
// -----------------------------------------------------------------
// The level 9 experience splits based on how L8 was played:
//   • "siege"  — the writer crushed L8's throttle and breached into
//     the bloodstream. White-blood-cells now swarm the hull and
//     devour the pill. This is the LOSS ending.
//   • "rescue" — the writer under-revved L8 and was carried further
//     along the gut. A giant stomach worm's maw opens ahead; the
//     worm swallows the pill and spits it out into daylight. This
//     is the WIN ending.
//
// Hand-drawn SVG only.

import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

export type EndgameMode = "siege" | "rescue";

type Props = {
  width: number;
  height: number;
  elapsed: number;
  bank: number;
  paperTop: string;
  paperBottom: string;
  mode: EndgameMode;
  // 0..1 — progress of the ending (how many swarmers have closed in,
  // or how deep into the worm's throat we are)
  progress: number;
};

export default function EndgameScene({
  width,
  height,
  elapsed,
  bank,
  paperTop,
  paperBottom,
  mode,
  progress,
}: Props) {
  const cx = width / 2 + bank * 12;
  const cy = height * 0.5;

  if (mode === "siege") {
    // ---- IMMUNE SIEGE (L9a — LOSS) ---- //
    // Dark bloodstream background + closing WBC spheres.
    const stroke = "#F472B6";
    const WBC = 10;
    const wbcs = Array.from({ length: WBC }).map((_, i) => {
      // Each WBC spawns off-frame and closes toward the centre as
      // progress climbs.
      const ang = (i / WBC) * Math.PI * 2 + 0.3;
      const startR = Math.max(width, height) * 0.65;
      const nowR = startR * (1 - progress * 0.78);
      const wobble = Math.sin(elapsed * 2 + i) * 6;
      const x = cx + Math.cos(ang) * (nowR + wobble);
      const y = cy + Math.sin(ang) * (nowR + wobble);
      const r = 20 + (i % 4) * 4 + progress * 10;
      return { x, y, r, i };
    });

    // Red blood cell debris flowing past (background flavor)
    const RBC = 20;
    const rbcs = Array.from({ length: RBC }).map((_, i) => {
      const t = ((elapsed * 0.4 + i * 0.13) % 1);
      const x = (i * 59 + Math.sin(elapsed + i) * 30) % width;
      const y = height * t;
      const r = 4 + (i % 3);
      return { x, y, r, i };
    });

    // Flare pulses as progress nears 1
    const strobe = (Math.sin(elapsed * (4 + progress * 8) * Math.PI) + 1) / 2;
    const strobeOpacity = progress * 0.55 * (0.5 + strobe * 0.5);

    return (
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="siegeSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
            <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
          </LinearGradient>
          <RadialGradient id="siegeCore" cx="50%" cy="50%" r="55%">
            <Stop offset="0" stopColor="#F472B6" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#F472B6" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        <Rect x={0} y={0} width={width} height={height} fill="url(#siegeSky)" />
        <Rect x={0} y={0} width={width} height={height} fill="url(#siegeCore)" opacity={0.6 + progress * 0.4} />

        {/* Red blood cells drifting */}
        {rbcs.map((r) => (
          <Ellipse
            key={`rb-${r.i}`}
            cx={r.x}
            cy={r.y}
            rx={r.r}
            ry={r.r * 0.55}
            fill="#BE123C"
            opacity={0.55}
          />
        ))}

        {/* White blood cells closing in */}
        {wbcs.map((w) => (
          <G key={`wb-${w.i}`}>
            <Circle cx={w.x} cy={w.y} r={w.r} fill="#F5F5F4" opacity={0.95} />
            {/* Nucleus blobs */}
            <Circle cx={w.x - w.r * 0.3} cy={w.y - w.r * 0.2} r={w.r * 0.28} fill="#9333EA" opacity={0.75} />
            <Circle cx={w.x + w.r * 0.25} cy={w.y + w.r * 0.1} r={w.r * 0.22} fill="#A855F7" opacity={0.75} />
            {/* Reaching pseudopod toward the centre */}
            <Line
              x1={w.x}
              y1={w.y}
              x2={cx}
              y2={cy}
              stroke="#F5F5F4"
              strokeWidth={2 + progress * 3}
              opacity={0.3 + progress * 0.4}
              strokeDasharray="4,4"
            />
          </G>
        ))}

        {/* Hull strain border strobe */}
        {strobeOpacity > 0.03 ? (
          <>
            <Rect x={0} y={0} width={width} height={6} fill="#F472B6" opacity={strobeOpacity} />
            <Rect x={0} y={height - 6} width={width} height={6} fill="#F472B6" opacity={strobeOpacity} />
            <Rect x={0} y={0} width={6} height={height} fill="#F472B6" opacity={strobeOpacity} />
            <Rect x={width - 6} y={0} width={6} height={height} fill="#F472B6" opacity={strobeOpacity} />
          </>
        ) : null}

        {/* Graph-paper */}
        <G opacity={0.07}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Line
              key={`egh-${i}`}
              x1={0}
              y1={(height * (i + 1)) / 9}
              x2={width}
              y2={(height * (i + 1)) / 9}
              stroke={stroke}
              strokeWidth={0.7}
            />
          ))}
        </G>
      </Svg>
    );
  }

  // ---- STOMACH-WORM RESCUE (L9b — WIN) ---- //
  // Giant worm maw ahead, teeth-less, friendly. As progress climbs,
  // the maw grows and we're pulled in.
  const stroke = "#047857";

  const mouthR = Math.min(width, height) * (0.22 + progress * 0.55);
  const mouthX = cx;
  const mouthY = cy;

  // Worm's body segments trailing off into the distance
  const SEG = 8;
  const segs = Array.from({ length: SEG }).map((_, i) => {
    const t = i / SEG;
    const r = mouthR * (1.2 + t * 0.8);
    const alpha = (1 - t) * 0.45;
    return { r, alpha, i };
  });

  // Daylight flare — after progress 0.65, a warm light appears
  // through the worm's throat (signalling escape).
  const daylight = Math.max(0, (progress - 0.55) / 0.45);

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="rescueSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <RadialGradient id="wormMouth" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FDE68A" stopOpacity={daylight * 0.85} />
          <Stop offset="0.3" stopColor="#F59E0B" stopOpacity={0.4} />
          <Stop offset="0.6" stopColor="#B45309" stopOpacity={0.9} />
          <Stop offset="1" stopColor="#450A0A" stopOpacity={1} />
        </RadialGradient>
      </Defs>

      <Rect x={0} y={0} width={width} height={height} fill="url(#rescueSky)" />

      {/* Worm body rings trailing off */}
      {segs
        .slice()
        .reverse()
        .map((s) => (
          <Ellipse
            key={`wseg-${s.i}`}
            cx={mouthX}
            cy={mouthY}
            rx={s.r}
            ry={s.r * 0.78}
            fill="none"
            stroke="#047857"
            strokeWidth={3}
            opacity={s.alpha}
          />
        ))}

      {/* Mouth itself */}
      <Ellipse cx={mouthX} cy={mouthY} rx={mouthR} ry={mouthR * 0.78} fill="url(#wormMouth)" />

      {/* Lip ring */}
      <Ellipse
        cx={mouthX}
        cy={mouthY}
        rx={mouthR}
        ry={mouthR * 0.78}
        fill="none"
        stroke="#064E3B"
        strokeWidth={4}
      />

      {/* Inner ring highlight */}
      <Ellipse
        cx={mouthX}
        cy={mouthY}
        rx={mouthR * 0.8}
        ry={mouthR * 0.62}
        fill="none"
        stroke="#10B981"
        strokeWidth={1.4}
        opacity={0.9}
      />

      {/* Papillae studding the lip */}
      {Array.from({ length: 16 }).map((_, i) => {
        const ang = (i / 16) * Math.PI * 2 + elapsed * 0.4;
        const rx = Math.cos(ang) * mouthR;
        const ry = Math.sin(ang) * mouthR * 0.78;
        return (
          <Circle
            key={`pap-${i}`}
            cx={mouthX + rx}
            cy={mouthY + ry}
            r={3.5}
            fill="#065F46"
            stroke="#A7F3D0"
            strokeWidth={0.8}
          />
        );
      })}

      {/* Daylight burst (grows with progress) */}
      {daylight > 0.02 ? (
        <Circle
          cx={mouthX}
          cy={mouthY}
          r={mouthR * 0.35 * daylight}
          fill="#FEF9C3"
          opacity={0.9}
        />
      ) : null}

      {/* Flickering saliva droplets at the rim */}
      {Array.from({ length: 10 }).map((_, i) => {
        const t = ((elapsed * 0.7 + i * 0.1) % 1);
        const ang = (i / 10) * Math.PI * 2;
        const sx = mouthX + Math.cos(ang) * mouthR * 1.15;
        const sy = mouthY + Math.sin(ang) * mouthR * 0.9 + t * 20;
        return (
          <Circle
            key={`sal-${i}`}
            cx={sx}
            cy={sy}
            r={2.2}
            fill="#A7F3D0"
            opacity={(1 - t) * 0.7}
          />
        );
      })}

      {/* Graph-paper */}
      <G opacity={0.07}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`rsh-${i}`}
            x1={0}
            y1={(height * (i + 1)) / 9}
            x2={width}
            y2={(height * (i + 1)) / 9}
            stroke={stroke}
            strokeWidth={0.7}
          />
        ))}
      </G>
    </Svg>
  );
}
