// Innards L3 — Stomach Arrival scene.
// -----------------------------------------------------------------
// After the esophageal plunge the pill-cam settles into a vast
// mucus-pink pool. The brief here is "calm pool + auto-photos",
// so the scene renders:
//   • A deep gastric cavern background (two-layer gradient).
//   • Soft rugae (stomach fold) silhouettes receding into the
//     distance so the player feels scale.
//   • Slow, drifting food debris + rising gas bubbles.
//   • Occasional ripple rings that pulse outward from the centre,
//     suggesting the gentle churn of the empty stomach.
//   • A camera-flash burst whenever the canvas signals a snap.
//
// Hand-drawn SVG only, same aesthetic as intro-scene / esophagus.

import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

type Props = {
  width: number;
  height: number;
  scroll: number;
  bank: number;
  elapsed: number;
  paperTop: string;
  paperBottom: string;
  // 0..1, non-zero means a camera-flash burst is active; the canvas
  // sets this briefly whenever an auto-photo has just been taken.
  flash: number;
};

export default function StomachScene({
  width,
  height,
  scroll,
  bank,
  elapsed,
  paperTop,
  paperBottom,
  flash,
}: Props) {
  const cx = width / 2 + bank * 18;
  const cy = height * 0.48;
  const maxR = Math.min(width, height) * 0.7;
  const stroke = "#7F1D1D";

  // Rugae ("stomach folds") — soft hand-drawn ridges floating across
  // the scene and gently drifting with scroll. Each ridge is a wide,
  // shallow arc rendered at a fixed y position.
  const RUGAE = 5;
  const rugae = Array.from({ length: RUGAE }).map((_, i) => {
    // Ridges drift top-to-bottom slowly as the pill bobs.
    const t = ((i / RUGAE) + (scroll * 0.03)) % 1;
    const y = height * (0.18 + t * 0.7);
    const amp = 18 + i * 3;
    const ph = elapsed * 0.4 + i;
    const opacity = 0.18 + (1 - t) * 0.35;
    return { y, amp, ph, opacity, i };
  });

  // Floating food particles + mucus flakes. Stable angular slots so
  // the scene feels continuous rather than randomly twitching.
  const PARTICLES = 16;
  const particles = Array.from({ length: PARTICLES }).map((_, i) => {
    const ang = (i * 2.399) % (Math.PI * 2);
    const phase = ((i * 0.31 + scroll * 0.5) % 1);
    const r = maxR * (0.15 + phase * 0.95);
    const dx = cx + Math.cos(ang) * r * (0.9 + Math.sin(elapsed + i) * 0.04);
    const dy = cy + Math.sin(ang) * r * 0.6 + Math.sin(elapsed * 0.8 + i) * 4;
    const radius = 1.8 + ((i * 7) % 5);
    const kind = i % 4; // 0=food brown, 1=mucus pink, 2=flake pale, 3=dark speck
    return { dx, dy, radius, phase, kind, i };
  });

  // Rising bubble column — a narrow stream of gas bubbles rising on
  // the left side of the pool. Each bubble loops from the bottom up.
  const BUBBLES = 8;
  const bubbles = Array.from({ length: BUBBLES }).map((_, i) => {
    const colX = width * 0.18 + ((i % 3) - 1) * 8;
    const cycle = 2.2;
    const t = ((elapsed + i * 0.35) % cycle) / cycle; // 0..1
    const yPos = height * (0.95 - t * 0.82);
    const r = 2 + i * 0.3 + t * 2;
    const opacity = 0.2 + (1 - t) * 0.6;
    return { x: colX + Math.sin(t * 6 + i) * 4, y: yPos, r, opacity, i };
  });

  // A couple of slow ripple rings pulsing from the centre — the
  // calm-pool "we're parked" feel.
  const RIPPLES = 3;
  const ripples = Array.from({ length: RIPPLES }).map((_, i) => {
    const cycle = 3.5;
    const t = ((elapsed + i * (cycle / RIPPLES)) % cycle) / cycle;
    const r = maxR * (0.1 + t * 0.9);
    const opacity = (1 - t) * 0.35;
    return { r, opacity, i };
  });

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id="stomachBg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paperTop} stopOpacity={1} />
          <Stop offset="1" stopColor={paperBottom} stopOpacity={1} />
        </LinearGradient>
        <RadialGradient id="stomachCore" cx="50%" cy="50%" r="60%">
          <Stop offset="0" stopColor="#450A0A" stopOpacity={0.9} />
          <Stop offset="0.7" stopColor="#7F1D1D" stopOpacity={0.3} />
          <Stop offset="1" stopColor="#7F1D1D" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="rugaeShade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7F1D1D" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#450A0A" stopOpacity={0.9} />
        </LinearGradient>
      </Defs>

      {/* Base cavern */}
      <Rect x={0} y={0} width={width} height={height} fill="url(#stomachBg)" />

      {/* Dark gastric core — hints at the chamber's depth */}
      <Ellipse cx={cx} cy={cy} rx={maxR * 0.9} ry={maxR * 0.55} fill="url(#stomachCore)" />

      {/* Ripple rings — slow concentric pulses */}
      {ripples.map((rp) => (
        <Ellipse
          key={`rp-${rp.i}`}
          cx={cx}
          cy={cy}
          rx={rp.r}
          ry={rp.r * 0.6}
          fill="none"
          stroke="#F9A8D4"
          strokeWidth={1.4}
          opacity={rp.opacity}
        />
      ))}

      {/* Rugae ridges — softly curved folds drifting down the scene */}
      {rugae.map((r) => (
        <G key={`rg-${r.i}`} opacity={Math.min(1, r.opacity + 0.25)}>
          <Path
            d={`M${-20} ${r.y}
                Q${width * 0.25} ${r.y - r.amp}
                 ${width * 0.5} ${r.y + Math.sin(r.ph) * 4}
                Q${width * 0.75} ${r.y - r.amp * 0.7}
                 ${width + 20} ${r.y}`}
            stroke="url(#rugaeShade)"
            strokeWidth={18 - r.i * 2}
            fill="none"
            strokeLinecap="round"
          />
          {/* Wet highlight along the top edge */}
          <Path
            d={`M${-20} ${r.y - 4}
                Q${width * 0.25} ${r.y - r.amp - 3}
                 ${width * 0.5} ${r.y - 2 + Math.sin(r.ph) * 4}
                Q${width * 0.75} ${r.y - r.amp * 0.7 - 2}
                 ${width + 20} ${r.y - 4}`}
            stroke="#FBCFE8"
            strokeWidth={1.8}
            fill="none"
            opacity={0.65}
          />
        </G>
      ))}

      {/* Drifting particles — food debris + mucus flakes */}
      {particles.map((p) => {
        const color =
          p.kind === 0
            ? "#92400E"
            : p.kind === 1
            ? "#FBCFE8"
            : p.kind === 2
            ? "#FEF3C7"
            : "#450A0A";
        return (
          <G key={`pt-${p.i}`}>
            <Circle
              cx={p.dx}
              cy={p.dy}
              r={p.radius}
              fill={color}
              opacity={0.35 + p.phase * 0.5}
            />
            {p.kind === 2 ? (
              <Circle
                cx={p.dx - p.radius * 0.3}
                cy={p.dy - p.radius * 0.3}
                r={p.radius * 0.35}
                fill="#F8FAFC"
                opacity={0.5}
              />
            ) : null}
          </G>
        );
      })}

      {/* Rising bubble column — gentle gastric gas */}
      {bubbles.map((b) => (
        <G key={`bb-${b.i}`}>
          <Circle
            cx={b.x}
            cy={b.y}
            r={b.r}
            fill="none"
            stroke="#F8FAFC"
            strokeWidth={1.2}
            opacity={b.opacity}
          />
          <Circle
            cx={b.x - b.r * 0.4}
            cy={b.y - b.r * 0.4}
            r={b.r * 0.25}
            fill="#F8FAFC"
            opacity={b.opacity * 0.8}
          />
        </G>
      ))}

      {/* A dark pit at the far side — a glimpse toward the pylorus.
          Rimmed with a bright sketch outline so it reads clearly
          against the pink stomach walls. */}
      <Ellipse
        cx={width * 0.78 + bank * 6}
        cy={height * 0.56}
        rx={maxR * 0.18}
        ry={maxR * 0.1}
        fill="none"
        stroke="#FBCFE8"
        strokeWidth={2.2}
        opacity={0.65}
      />
      <Ellipse
        cx={width * 0.78 + bank * 6}
        cy={height * 0.56}
        rx={maxR * 0.16}
        ry={maxR * 0.09}
        fill="#1F0404"
        opacity={0.95}
      />
      <Ellipse
        cx={width * 0.78 + bank * 6}
        cy={height * 0.56}
        rx={maxR * 0.09}
        ry={maxR * 0.05}
        fill="#000"
        opacity={0.95}
      />
      {/* "PYLORUS" label hint — hand-written margin note */}
      <Path
        d={`M${width * 0.78 + bank * 6 - 36} ${height * 0.56 + maxR * 0.14}
            L${width * 0.78 + bank * 6 - 10} ${height * 0.56 + maxR * 0.11}`}
        stroke="#FBCFE8"
        strokeWidth={1}
        fill="none"
        opacity={0.6}
      />

      {/* Camera-flash burst — covers the frame briefly after a snap */}
      {flash > 0.02 ? (
        <Rect
          x={0}
          y={0}
          width={width}
          height={height}
          fill="#FEF9C3"
          opacity={Math.min(0.85, flash)}
        />
      ) : null}

      {/* Faint graph-paper hint (consistency with the other games) */}
      <G opacity={0.07}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Line
            key={`sh-${i}`}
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
