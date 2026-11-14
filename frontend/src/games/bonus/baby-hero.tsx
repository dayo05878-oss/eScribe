// Baby Basha Germ — toddler + plush rattle hero.
// -----------------------------------------------------------------
// Matches the other six SALIHUB heroes in style: flat vector on a
// soft "doodle on paper" background, scaled from a fixed 280×160
// viewBox so proportions never distort. Features the determined
// toddler on a playmat, wielding an oversized plush rattle, with
// a wide-eyed germ fleeing to the right and scattered toy blocks
// setting the Nursery scene. Static SVG (motion lives on the
// canvas once you tap Play).

import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

type BabyHeroProps = {
  width?: number;
  height?: number;
  // SALIHUB accent threads through the diaper + rattle head so the
  // hero sits in the carousel palette.
  accent?: string;
};

export default function BabyHero({
  width = 280,
  height = 160,
  accent = "#7C3AED",
}: BabyHeroProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 280 160">
      <Defs>
        <LinearGradient id="bbg-wall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FEF3C7" />
          <Stop offset="1" stopColor="#FDE68A" />
        </LinearGradient>
        <LinearGradient id="bbg-floor" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FBCFE8" />
          <Stop offset="1" stopColor="#F9A8D4" />
        </LinearGradient>
        <LinearGradient id="bbg-diaper" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F8FAFC" />
          <Stop offset="1" stopColor="#E2E8F0" />
        </LinearGradient>
      </Defs>

      {/* Playmat room background */}
      <Rect x={0} y={0} width={280} height={160} fill="url(#bbg-wall)" />
      <Rect x={0} y={108} width={280} height={52} fill="url(#bbg-floor)" />
      {/* Floor tile stitching */}
      {[42, 100, 158, 216, 274].map((x) => (
        <Path
          key={`stitch-${x}`}
          d={`M${x} 108 L${x} 160`}
          stroke="#9D174D"
          strokeOpacity={0.18}
          strokeWidth={1}
        />
      ))}

      {/* Scattered toy blocks on the floor */}
      <G>
        <Rect x={20} y={128} width={14} height={14} rx={2} fill="#A5F3FC" stroke="#0E7490" strokeWidth={1.5} />
        <Rect x={38} y={132} width={10} height={10} rx={2} fill="#FDBA74" stroke="#9A3412" strokeWidth={1.5} />
        <Rect x={238} y={128} width={14} height={14} rx={2} fill="#A7F3D0" stroke="#065F46" strokeWidth={1.5} />
        <Rect x={256} y={132} width={10} height={10} rx={2} fill="#FCA5A5" stroke="#991B1B" strokeWidth={1.5} />
      </G>

      {/* Dust mote decorations on the wall */}
      <G opacity={0.55}>
        <Circle cx={54} cy={28} r={2} fill="#92400E" />
        <Circle cx={226} cy={22} r={2.4} fill="#92400E" />
        <Circle cx={158} cy={18} r={1.6} fill="#92400E" />
      </G>

      {/* Scared germ fleeing to the right */}
      <G transform="translate(220,98)">
        <Ellipse cx={0} cy={0} rx={13} ry={11} fill="#86EFAC" stroke="#166534" strokeWidth={1.6} />
        <Circle cx={-4} cy={-2} r={2} fill="#0F172A" />
        <Circle cx={4} cy={-2} r={2} fill="#0F172A" />
        {/* worried mouth */}
        <Path d="M-5 5 Q0 2 5 5" stroke="#0F172A" strokeWidth={1.4} fill="none" />
        {/* speed trails */}
        <Path d="M-20 -4 L-14 -4" stroke="#166534" strokeWidth={1.4} opacity={0.6} />
        <Path d="M-22 2 L-16 2" stroke="#166534" strokeWidth={1.4} opacity={0.6} />
      </G>

      {/* Toddler — standing centre-left with the rattle raised */}
      <G transform="translate(118,100)">
        {/* Legs */}
        <Rect x={-10} y={10} width={8} height={18} rx={3} fill="#FDE68A" stroke="#92400E" strokeWidth={1.8} />
        <Rect x={2} y={10} width={8} height={18} rx={3} fill="#FDE68A" stroke="#92400E" strokeWidth={1.8} />
        {/* Shoes */}
        <Rect x={-12} y={26} width={12} height={5} rx={2} fill="#E11D48" />
        <Rect x={0} y={26} width={12} height={5} rx={2} fill="#E11D48" />
        {/* Diaper bulk */}
        <Path
          d="M-14 -4 Q-16 12 -6 14 L8 14 Q18 12 14 -4 Z"
          fill="url(#bbg-diaper)"
          stroke="#475569"
          strokeWidth={1.6}
        />
        {/* Diaper accent stripe */}
        <Path
          d="M-12 2 Q0 4 12 2"
          stroke={accent}
          strokeWidth={2}
          fill="none"
        />
        {/* Torso (onesie) */}
        <Path
          d="M-11 -14 Q-12 -4 0 -4 Q12 -4 11 -14 Q10 -22 0 -22 Q-10 -22 -11 -14 Z"
          fill="#FCA5A5"
          stroke="#9F1239"
          strokeWidth={1.6}
        />
        {/* Head */}
        <Circle cx={0} cy={-30} r={14} fill="#FDE68A" stroke="#92400E" strokeWidth={2} />
        {/* Hair tuft */}
        <Path d="M-4 -40 Q0 -46 4 -40" stroke="#92400E" strokeWidth={2.5} fill="none" strokeLinecap="round" />
        {/* Eyes — determined scowl */}
        <Circle cx={-5} cy={-31} r={1.8} fill="#0F172A" />
        <Circle cx={5} cy={-31} r={1.8} fill="#0F172A" />
        <Path d="M-7 -35 L-3 -34" stroke="#92400E" strokeWidth={1.4} />
        <Path d="M3 -34 L7 -35" stroke="#92400E" strokeWidth={1.4} />
        {/* Mouth — battle cry "O" bitten around the pacifier */}
        <Ellipse cx={0} cy={-25} rx={2} ry={2.5} fill="#9F1239" />
        {/* Pacifier — teat sits at the mouth, shield + ring hang below */}
        <Ellipse
          cx={0}
          cy={-22}
          rx={3}
          ry={4}
          fill="#FDE68A"
          stroke="#92400E"
          strokeWidth={1.4}
        />
        {/* Pacifier shield (round plastic disc) */}
        <Circle
          cx={0}
          cy={-16}
          r={5.5}
          fill="#F0ABFC"
          stroke="#86198F"
          strokeWidth={1.4}
        />
        {/* Shield vents */}
        <Circle cx={-2.2} cy={-16} r={0.9} fill="#86198F" />
        <Circle cx={2.2} cy={-16} r={0.9} fill="#86198F" />
        {/* Pacifier handle ring */}
        <Circle
          cx={0}
          cy={-10}
          r={2.6}
          fill="none"
          stroke="#86198F"
          strokeWidth={1.4}
        />
        {/* Cheek blush */}
        <Circle cx={-9} cy={-26} r={2} fill="#F472B6" opacity={0.6} />
        <Circle cx={9} cy={-26} r={2} fill="#F472B6" opacity={0.6} />

        {/* Arm holding rattle — raised to upper-right */}
        <Path
          d="M10 -14 Q22 -22 32 -34"
          stroke="#FDE68A"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <Path
          d="M10 -14 Q22 -22 32 -34"
          stroke="#92400E"
          strokeWidth={1.8}
          fill="none"
        />
        {/* Hand */}
        <Circle cx={32} cy={-34} r={4} fill="#FDE68A" stroke="#92400E" strokeWidth={1.6} />

        {/* Plush rattle — stick + bulb */}
        <Path
          d="M34 -38 L50 -58"
          stroke="#92400E"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <Circle cx={54} cy={-62} r={14} fill={accent} stroke="#1E1B4B" strokeWidth={2} />
        {/* Rattle highlight */}
        <Circle cx={50} cy={-66} r={3} fill="#F0F9FF" opacity={0.85} />
        {/* Rattle star */}
        <Path
          d="M54 -70 L55 -64 L61 -62 L55 -60 L54 -54 L53 -60 L47 -62 L53 -64 Z"
          fill="#FEF3C7"
          stroke="#B45309"
          strokeWidth={1.2}
        />

        {/* Left arm — hanging to balance */}
        <Path
          d="M-11 -12 Q-16 -4 -14 6"
          stroke="#FDE68A"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <Path
          d="M-11 -12 Q-16 -4 -14 6"
          stroke="#92400E"
          strokeWidth={1.8}
          fill="none"
        />
        <Circle cx={-14} cy={7} r={3.5} fill="#FDE68A" stroke="#92400E" strokeWidth={1.5} />
      </G>

      {/* Motion sparkles around the rattle (hints at the bash) */}
      <G opacity={0.9}>
        <Path d="M180 36 L186 28" stroke={accent} strokeWidth={2.2} strokeLinecap="round" />
        <Path d="M190 44 L198 40" stroke={accent} strokeWidth={2.2} strokeLinecap="round" />
        <Circle cx={204} cy={32} r={2} fill={accent} />
        <Path d="M176 48 L172 52" stroke={accent} strokeWidth={2} strokeLinecap="round" />
      </G>
    </Svg>
  );
}
