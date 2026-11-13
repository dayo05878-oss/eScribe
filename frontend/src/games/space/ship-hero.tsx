// Space — exterior ship hero art.
// -----------------------------------------------------------------
// The MEE-1 "Pelerin" — a single-seat recon vessel. Rendered as
// pure react-native-svg so it scales crisply on every tile size
// and never needs a bitmap. Shown on the SALIHUB start screen,
// the Space game tile, and whenever we need a hero preview.
//
// Components intentionally tidy so the art is readable:
//   • fuselage       — the hull
//   • canopy         — the pilot's glass bubble (hint of interior)
//   • wings          — short swept delta wings
//   • engines        — twin nacelles with glow
//   • decals         — "MEE-1" numeral and a tiny earth sigil
//
// Pass `glow={false}` for a neutral preview card, `{true}` for the
// start-screen hero where the engines should be lit.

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
import { View } from "react-native";

export type ShipHeroProps = {
  width?: number;
  height?: number;
  glow?: boolean;
};

export default function ShipHero({
  width = 280,
  height = 180,
  glow = true,
}: ShipHeroProps) {
  const cx = width / 2;
  const cy = height / 2 + 6;
  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height} viewBox="0 0 280 180">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#F97316" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#F97316" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="hull" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F5F1E8" />
            <Stop offset="0.5" stopColor="#D8CFB8" />
            <Stop offset="1" stopColor="#8E8575" />
          </LinearGradient>
          <LinearGradient id="canopy" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#67E8F9" />
            <Stop offset="1" stopColor="#1E3A8A" />
          </LinearGradient>
          <LinearGradient id="wing" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#B5A77B" />
            <Stop offset="1" stopColor="#5B5340" />
          </LinearGradient>
        </Defs>

        {/* Engine glow halo */}
        {glow ? <Circle cx={60} cy={cy + 2} r={46} fill="url(#glow)" /> : null}

        {/* Wings — bottom + top sweep */}
        <Polygon
          points={`${cx - 10},${cy - 6} ${cx - 54},${cy + 40} ${cx + 18},${cy + 18}`}
          fill="url(#wing)"
          stroke="#2B261A"
          strokeWidth={1}
        />
        <Polygon
          points={`${cx - 10},${cy + 6} ${cx - 54},${cy - 40} ${cx + 18},${cy - 18}`}
          fill="url(#wing)"
          stroke="#2B261A"
          strokeWidth={1}
        />

        {/* Fuselage — a long teardrop-ish body */}
        <Ellipse
          cx={cx + 10}
          cy={cy}
          rx={92}
          ry={20}
          fill="url(#hull)"
          stroke="#2B261A"
          strokeWidth={1.3}
        />
        {/* Nose cone */}
        <Polygon
          points={`${cx + 100},${cy - 6} ${cx + 132},${cy} ${cx + 100},${cy + 6}`}
          fill="#D8CFB8"
          stroke="#2B261A"
          strokeWidth={1}
        />

        {/* Canopy bubble — hint of the interior you climb into */}
        <Ellipse
          cx={cx + 40}
          cy={cy - 10}
          rx={28}
          ry={10}
          fill="url(#canopy)"
          stroke="#1E3A8A"
          strokeWidth={1.2}
        />
        {/* Little specular glint on the canopy */}
        <Ellipse cx={cx + 32} cy={cy - 14} rx={6} ry={2} fill="#F0F9FF" opacity={0.8} />

        {/* Hull panel seam */}
        <Rect x={cx - 60} y={cy - 1} width={140} height={1.2} fill="#5B5340" opacity={0.6} />

        {/* Decal — MEE-1 */}
        <SvgText
          x={cx + 8}
          y={cy + 6}
          fontFamily="System"
          fontSize={9}
          fontWeight="900"
          fill="#2B261A"
          opacity={0.75}
        >
          MEE-1
        </SvgText>
        {/* Earth sigil — tiny blue dot with a ring */}
        <Circle cx={cx + 70} cy={cy} r={3.2} fill="#1E3A8A" />
        <Circle cx={cx + 70} cy={cy} r={3.2} fill="none" stroke="#67E8F9" strokeWidth={0.6} />

        {/* Engines — twin nacelles at the back */}
        <Rect x={cx - 92} y={cy - 12} width={14} height={9} rx={2} fill="#3B3327" />
        <Rect x={cx - 92} y={cy + 3} width={14} height={9} rx={2} fill="#3B3327" />
        {/* Exhaust cones */}
        <Polygon
          points={`${cx - 92},${cy - 10} ${cx - 108},${cy - 4} ${cx - 92},${cy - 4}`}
          fill={glow ? "#F97316" : "#44403C"}
        />
        <Polygon
          points={`${cx - 92},${cy + 5} ${cx - 108},${cy + 10} ${cx - 92},${cy + 10}`}
          fill={glow ? "#F97316" : "#44403C"}
        />
        {/* Hot core dots */}
        {glow ? (
          <G>
            <Circle cx={cx - 98} cy={cy - 7} r={1.8} fill="#FDE68A" />
            <Circle cx={cx - 98} cy={cy + 8} r={1.8} fill="#FDE68A" />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}
