// Underwater — exterior submersible hero.
// -----------------------------------------------------------------
// The SALIHUB hero asset used on the game's start screen. A sleek,
// single-seat deep-sea submersible: titanium hull, panoramic bubble
// canopy, four small viewport lights, aft thruster, skids below,
// and a tiny stowed torch-arm folded under the nose (the L9 tool).
//
// Purely static SVG — we save motion for the real game canvas. Mirrors
// the painted-doodle style of the other SALIHUB heroes so the
// carousel feels consistent.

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

type SubHeroExteriorProps = {
  width?: number;
  height?: number;
  // Each game's accent drives the signature stripe on the hull.
  accent?: string;
};

export default function SubHeroExterior({
  width = 280,
  height = 160,
  accent = "#1D4ED8",
}: SubHeroExteriorProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 280 160">
      <Defs>
        <LinearGradient id="uw-water" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#60A5FA" />
          <Stop offset="1" stopColor="#1E3A8A" />
        </LinearGradient>
        <LinearGradient id="uw-hull" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E5E7EB" />
          <Stop offset="0.6" stopColor="#9CA3AF" />
          <Stop offset="1" stopColor="#374151" />
        </LinearGradient>
        <RadialGradient id="uw-bubble" cx="50%" cy="30%" r="60%">
          <Stop offset="0" stopColor="#F0F9FF" stopOpacity="0.85" />
          <Stop offset="0.6" stopColor="#38BDF8" stopOpacity="0.25" />
          <Stop offset="1" stopColor="#1E3A8A" stopOpacity="0.1" />
        </RadialGradient>
        <RadialGradient id="uw-light" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FEF3C7" stopOpacity="1" />
          <Stop offset="1" stopColor="#FEF3C7" stopOpacity="0" />
        </RadialGradient>
      </Defs>

      {/* Water column */}
      <Rect x="0" y="0" width="280" height="160" fill="url(#uw-water)" />

      {/* Shimmering caustics on the surface */}
      <G opacity="0.5">
        <Path
          d="M 0 12 Q 30 7 60 12 T 120 12 T 180 12 T 240 12 T 280 12"
          stroke="#F8FAFC"
          strokeWidth="1"
          fill="none"
        />
        <Path
          d="M 0 20 Q 35 16 70 20 T 140 20 T 210 20 T 280 20"
          stroke="#F8FAFC"
          strokeWidth="0.8"
          fill="none"
          opacity="0.6"
        />
      </G>

      {/* Distant particles / specks of plankton */}
      <G opacity="0.5">
        <Circle cx="40" cy="36" r="1" fill="#F8FAFC" />
        <Circle cx="78" cy="44" r="0.8" fill="#F8FAFC" />
        <Circle cx="220" cy="38" r="1" fill="#F8FAFC" />
        <Circle cx="252" cy="52" r="0.8" fill="#F8FAFC" />
        <Circle cx="30" cy="110" r="0.8" fill="#F8FAFC" />
        <Circle cx="258" cy="118" r="1" fill="#F8FAFC" />
      </G>

      {/* Soft sea-floor hint */}
      <Path
        d="M 0 140 Q 40 132 90 138 T 180 136 T 280 140 L 280 160 L 0 160 Z"
        fill="#1E1B4B"
        opacity="0.55"
      />

      {/* Two volumetric forward lights from the front of the sub */}
      <Ellipse cx="60" cy="88" rx="38" ry="12" fill="url(#uw-light)" opacity="0.8" />
      <Ellipse cx="60" cy="88" rx="22" ry="7" fill="#FEF3C7" opacity="0.5" />

      {/* --- The submersible --- */}
      <G>
        {/* Tail fairing (thruster housing) */}
        <Path
          d="M 210 78 L 240 80 L 244 90 L 240 100 L 210 100 Z"
          fill="url(#uw-hull)"
          stroke="#111827"
          strokeWidth="0.8"
        />
        {/* Thruster ring */}
        <Ellipse
          cx="244"
          cy="90"
          rx="4"
          ry="7"
          fill="#0B1220"
          stroke="#111827"
          strokeWidth="0.6"
        />
        <Ellipse cx="244" cy="90" rx="2.2" ry="4" fill="#1F2937" />
        {/* Wake bubbles behind thruster */}
        <Circle cx="252" cy="85" r="1.4" fill="#F0F9FF" opacity="0.85" />
        <Circle cx="258" cy="88" r="1.8" fill="#F0F9FF" opacity="0.75" />
        <Circle cx="264" cy="94" r="1.2" fill="#F0F9FF" opacity="0.7" />
        <Circle cx="270" cy="90" r="1" fill="#F0F9FF" opacity="0.55" />

        {/* Main hull — rounded capsule */}
        <Path
          d="M 90 74
             Q 100 66 140 66
             L 200 68
             Q 220 70 222 90
             Q 220 110 200 112
             L 140 114
             Q 100 114 90 106
             Q 82 90 90 74 Z"
          fill="url(#uw-hull)"
          stroke="#111827"
          strokeWidth="1"
        />

        {/* Accent stripe */}
        <Path
          d="M 100 96 Q 140 92 200 94 L 218 96 L 218 100 Q 160 98 100 100 Z"
          fill={accent}
          opacity="0.95"
        />
        {/* Thin highlight */}
        <Path
          d="M 100 78 Q 140 74 200 76 L 215 78"
          stroke="#F8FAFC"
          strokeWidth="0.9"
          fill="none"
          opacity="0.85"
        />

        {/* Panoramic bubble canopy */}
        <Path
          d="M 102 86
             Q 110 56 140 54
             Q 165 54 178 70
             L 180 90
             Q 180 94 176 94
             L 108 94
             Q 102 94 102 86 Z"
          fill="url(#uw-bubble)"
          stroke="#111827"
          strokeWidth="1.1"
        />
        {/* Canopy frame rings */}
        <Path
          d="M 102 78 L 180 80"
          stroke="#111827"
          strokeWidth="0.5"
          opacity="0.7"
        />
        <Path
          d="M 102 86 L 180 88"
          stroke="#111827"
          strokeWidth="0.5"
          opacity="0.7"
        />
        {/* Vertical mullions */}
        <Path d="M 128 56 L 128 94" stroke="#111827" strokeWidth="0.5" opacity="0.5" />
        <Path d="M 152 54 L 152 94" stroke="#111827" strokeWidth="0.5" opacity="0.5" />
        {/* Canopy specular highlight */}
        <Path
          d="M 110 62 Q 130 56 150 58"
          stroke="#F0F9FF"
          strokeWidth="1.2"
          fill="none"
          opacity="0.85"
        />

        {/* Pilot silhouette inside */}
        <G opacity="0.75">
          <Ellipse cx="150" cy="78" rx="5" ry="6" fill="#1E293B" />
          <Path
            d="M 144 86 Q 150 82 156 86 L 156 92 L 144 92 Z"
            fill="#1E293B"
          />
        </G>

        {/* Four forward light ports under the nose */}
        <G>
          <Circle cx="94" cy="98" r="3" fill="#FEF3C7" stroke="#111827" strokeWidth="0.5" />
          <Circle cx="94" cy="98" r="1.2" fill="#F8FAFC" />
          <Circle cx="100" cy="108" r="2.5" fill="#FEF3C7" stroke="#111827" strokeWidth="0.5" />
          <Circle cx="100" cy="108" r="1" fill="#F8FAFC" />
        </G>

        {/* Stowed torch-arm folded under the nose (L9 tool) */}
        <G>
          <Rect x="86" y="108" width="12" height="2.2" rx="1" fill="#374151" stroke="#111827" strokeWidth="0.4" />
          <Circle cx="86" cy="109" r="1.4" fill="#F97316" opacity="0.9" />
        </G>

        {/* Belly skids */}
        <Rect x="104" y="114" width="4" height="4" fill="#0B1220" />
        <Rect x="196" y="114" width="4" height="4" fill="#0B1220" />
        <Path d="M 104 118 L 108 118 L 106 122 Z" fill="#0B1220" />
        <Path d="M 196 118 L 200 118 L 198 122 Z" fill="#0B1220" />

        {/* 'U' letter badge on the tail */}
        <Circle cx="215" cy="78" r="6" fill="#FFFFFF" />
        <SvgText
          x="215"
          y="81"
          fill={accent}
          fontSize="8"
          fontWeight="900"
          textAnchor="middle"
        >
          U
        </SvgText>
      </G>

      {/* Subtle shadow on the floor */}
      <Ellipse
        cx="156"
        cy="132"
        rx="70"
        ry="4"
        fill="#000000"
        opacity="0.3"
      />

      {/* Rising bubbles for life */}
      <G opacity="0.8">
        <Circle cx="90" cy="68" r="1.4" fill="#F0F9FF" />
        <Circle cx="85" cy="56" r="1" fill="#F0F9FF" opacity="0.7" />
        <Circle cx="92" cy="46" r="1.2" fill="#F0F9FF" opacity="0.5" />
        <Circle cx="220" cy="64" r="1" fill="#F0F9FF" />
        <Circle cx="225" cy="50" r="0.8" fill="#F0F9FF" opacity="0.6" />
      </G>
    </Svg>
  );
}
