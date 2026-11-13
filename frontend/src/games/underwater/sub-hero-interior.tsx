// Underwater — interior cockpit hero.
// -----------------------------------------------------------------
// Alternate hero used on the game's start screen when the writer
// taps the exterior view. Shows the first-person interior of the
// single-seat submersible: panoramic bubble canopy looking out on
// deep water, a modern dashboard with personal touches (photo clip,
// coffee mug ring), and the signature **affixed model of a giant
// squid cradling a submarine aloft on two tentacles** — the
// Underwater counterpart to High Seas' ship-in-a-bottle.
//
// Static SVG. Motion arrives once gameplay starts.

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

type SubHeroInteriorProps = {
  width?: number;
  height?: number;
  accent?: string;
};

export default function SubHeroInterior({
  width = 280,
  height = 160,
  accent = "#1D4ED8",
}: SubHeroInteriorProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 280 160">
      <Defs>
        <LinearGradient id="uwi-water" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1E3A8A" />
          <Stop offset="1" stopColor="#0B1220" />
        </LinearGradient>
        <LinearGradient id="uwi-dash" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#334155" />
          <Stop offset="1" stopColor="#0B1220" />
        </LinearGradient>
        <RadialGradient id="uwi-glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FEF3C7" stopOpacity="0.6" />
          <Stop offset="1" stopColor="#FEF3C7" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="uwi-canopy" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1E3A8A" stopOpacity="0.2" />
          <Stop offset="1" stopColor="#0B1220" stopOpacity="0.4" />
        </LinearGradient>
      </Defs>

      {/* The water outside — seen through the canopy */}
      <Rect x="0" y="0" width="280" height="110" fill="url(#uwi-water)" />

      {/* Distant specks drifting past */}
      <G opacity="0.6">
        <Circle cx="34" cy="26" r="0.8" fill="#F0F9FF" />
        <Circle cx="70" cy="50" r="1" fill="#F0F9FF" />
        <Circle cx="120" cy="18" r="0.8" fill="#F0F9FF" />
        <Circle cx="178" cy="40" r="1" fill="#F0F9FF" />
        <Circle cx="220" cy="22" r="0.8" fill="#F0F9FF" />
        <Circle cx="254" cy="60" r="1.2" fill="#F0F9FF" />
      </G>

      {/* Headlight beams spilling from the nose */}
      <Path
        d="M 60 100 Q 10 70 0 50 L 0 94 L 60 110 Z"
        fill="url(#uwi-glow)"
        opacity="0.45"
      />
      <Path
        d="M 220 100 Q 270 70 280 50 L 280 94 L 220 110 Z"
        fill="url(#uwi-glow)"
        opacity="0.45"
      />

      {/* Canopy mullion frames (looking from inside) */}
      <G stroke="#0F172A" strokeWidth="2" fill="none" opacity="0.9">
        <Path d="M 0 0 Q 140 20 280 0" />
        <Path d="M 0 108 L 280 108" />
      </G>
      <Path d="M 0 0 L 0 108" stroke="#0F172A" strokeWidth="3" fill="none" />
      <Path d="M 280 0 L 280 108" stroke="#0F172A" strokeWidth="3" fill="none" />

      {/* Vertical mullions */}
      <Path d="M 70 6 L 70 108" stroke="#0F172A" strokeWidth="1" opacity="0.6" />
      <Path d="M 140 10 L 140 108" stroke="#0F172A" strokeWidth="1" opacity="0.6" />
      <Path d="M 210 6 L 210 108" stroke="#0F172A" strokeWidth="1" opacity="0.6" />

      {/* Subtle canopy tint */}
      <Path
        d="M 0 0 Q 140 20 280 0 L 280 108 L 0 108 Z"
        fill="url(#uwi-canopy)"
        opacity="0.5"
      />

      {/* --- Dashboard --- */}
      <Path
        d="M 0 108 L 280 108 L 280 160 L 0 160 Z"
        fill="url(#uwi-dash)"
      />
      <Path d="M 0 108 L 280 108" stroke={accent} strokeWidth="1.5" opacity="0.6" />

      {/* Speed / depth gauges */}
      <G>
        <Circle cx="30" cy="135" r="12" fill="#0B1220" stroke={accent} strokeWidth="1.2" />
        <Circle cx="30" cy="135" r="2" fill={accent} />
        <Path d="M 30 135 L 23 130" stroke={accent} strokeWidth="1.2" />
        <SvgText x="30" y="152" fill="#94A3B8" fontSize="5" fontWeight="800" textAnchor="middle">
          DEPTH
        </SvgText>

        <Circle cx="60" cy="135" r="9" fill="#0B1220" stroke="#F97316" strokeWidth="1" />
        <Circle cx="60" cy="135" r="1.5" fill="#F97316" />
        <Path d="M 60 135 L 65 131" stroke="#F97316" strokeWidth="1" />
        <SvgText x="60" y="149" fill="#94A3B8" fontSize="4.5" fontWeight="800" textAnchor="middle">
          O2
        </SvgText>
      </G>

      {/* Personal touch — taped photo clip (upper-left of dashboard) */}
      <G>
        <Rect x="90" y="115" width="18" height="14" fill="#FDE68A" stroke="#78350F" strokeWidth="0.6" transform="rotate(-6 99 122)" />
        <Rect x="92" y="117" width="14" height="8" fill="#60A5FA" transform="rotate(-6 99 122)" />
        <Rect x="97" y="114" width="4" height="2" fill="#E5E7EB" transform="rotate(-6 99 122)" />
      </G>

      {/* Personal touch — coffee mug ring stain */}
      <Circle cx="130" cy="130" r="5" fill="none" stroke="#78350F" strokeWidth="0.6" opacity="0.7" />
      <Circle cx="130" cy="130" r="3" fill="none" stroke="#78350F" strokeWidth="0.4" opacity="0.5" />

      {/* --- Dashboard squid model: giant squid holding sub aloft --- */}
      <G transform="translate(195 118)">
        {/* Base plinth */}
        <Rect x="-18" y="30" width="36" height="4" fill="#78350F" stroke="#431407" strokeWidth="0.5" />
        <Rect x="-20" y="34" width="40" height="2" fill="#431407" />

        {/* Squid body — purple ovoid */}
        <Ellipse cx="0" cy="18" rx="12" ry="9" fill="#7C3AED" stroke="#4C1D95" strokeWidth="0.8" />
        {/* Mantle highlight */}
        <Ellipse cx="-2" cy="14" rx="7" ry="3" fill="#A78BFA" opacity="0.65" />
        {/* Squid eyes */}
        <Circle cx="-5" cy="18" r="1.4" fill="#FEF3C7" />
        <Circle cx="-5" cy="18" r="0.6" fill="#0B1220" />
        <Circle cx="5" cy="18" r="1.4" fill="#FEF3C7" />
        <Circle cx="5" cy="18" r="0.6" fill="#0B1220" />

        {/* Base tentacles curling on plinth */}
        <Path
          d="M -10 26 Q -16 30 -14 32 Q -10 34 -6 32"
          stroke="#7C3AED"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M -4 28 Q -4 32 0 34 Q 4 32 4 28"
          stroke="#7C3AED"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M 10 26 Q 16 30 14 32 Q 10 34 6 32"
          stroke="#7C3AED"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />

        {/* Two tentacles reaching up holding the sub aloft */}
        <Path
          d="M -6 14 Q -14 2 -18 -8 Q -16 -14 -10 -14"
          stroke="#7C3AED"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M 6 14 Q 14 2 18 -8 Q 16 -14 10 -14"
          stroke="#7C3AED"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
        {/* Suckers on the uplifted tentacles */}
        <Circle cx="-14" cy="0" r="0.8" fill="#4C1D95" />
        <Circle cx="-17" cy="-6" r="0.8" fill="#4C1D95" />
        <Circle cx="14" cy="0" r="0.8" fill="#4C1D95" />
        <Circle cx="17" cy="-6" r="0.8" fill="#4C1D95" />

        {/* The submarine held aloft */}
        <G transform="translate(0 -20)">
          <Path
            d="M -14 0 Q -10 -4 0 -4 L 10 -4 Q 14 -4 15 0 L 14 3 Q 10 5 0 5 L -10 5 Q -14 5 -14 0 Z"
            fill="#E5E7EB"
            stroke="#111827"
            strokeWidth="0.6"
          />
          {/* Conning tower */}
          <Rect x="-3" y="-7" width="6" height="4" rx="1" fill="#9CA3AF" stroke="#111827" strokeWidth="0.4" />
          <Rect x="-1.5" y="-9" width="3" height="2" fill="#111827" />
          {/* Red accent stripe */}
          <Path d="M -12 2 L 12 2" stroke="#DC2626" strokeWidth="0.7" />
          {/* Rear fin */}
          <Path d="M 13 -2 L 17 -4 L 17 4 L 13 2 Z" fill="#9CA3AF" stroke="#111827" strokeWidth="0.4" />
          {/* Porthole */}
          <Circle cx="-6" cy="0" r="1" fill="#38BDF8" />
          <Circle cx="-3" cy="0" r="1" fill="#38BDF8" />
          <Circle cx="0" cy="0" r="1" fill="#38BDF8" />
          <Circle cx="3" cy="0" r="1" fill="#38BDF8" />
          <Circle cx="6" cy="0" r="1" fill="#38BDF8" />
        </G>

        {/* Nameplate */}
        <Rect x="-14" y="37" width="28" height="4" fill="#111827" stroke="#431407" strokeWidth="0.4" />
        <SvgText x="0" y="40" fill="#FBBF24" fontSize="2.4" fontWeight="900" textAnchor="middle">
          FIELD TRIP · 1962
        </SvgText>
      </G>

      {/* Dashboard letter chip */}
      <Circle cx="260" cy="135" r="9" fill="#FFFFFF" />
      <SvgText x="260" y="139" fill={accent} fontSize="12" fontWeight="900" textAnchor="middle">
        U
      </SvgText>
    </Svg>
  );
}
