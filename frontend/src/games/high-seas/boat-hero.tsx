// High Seas — exterior cigar-boat hero.
// -----------------------------------------------------------------
// A long, aggressive cigar-hulled offshore racer sitting on a calm
// painted swell. Four outboard motors are racked across the transom
// like an organ pipe. A tiny goggled driver silhouette sits deep in
// the cockpit opening. Racing stripes, sponsor numerals, bow spray,
// and a trailing wake complete the SALIHUB "doodle on paper" look.
//
// The hero is static SVG (no animation loop here) because the
// start-screen hero already carries the attention — motion happens
// once the writer taps Play (Phase B). The interior cockpit view
// (`cockpit-view.tsx`) has the animated personal touches.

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

type BoatHeroProps = {
  width?: number;
  height?: number;
  // Each game's accent drives the signature stripe on the hull so
  // the hero reads as part of the SALIHUB palette.
  accent?: string;
};

export default function BoatHero({
  width = 280,
  height = 160,
  accent = "#0F766E",
}: BoatHeroProps) {
  // Viewbox is a fixed 280x160 so the painted proportions never
  // distort — scaling is uniform.
  return (
    <Svg width={width} height={height} viewBox="0 0 280 160">
      <Defs>
        <LinearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E0F2FE" />
          <Stop offset="1" stopColor="#BAE6FD" />
        </LinearGradient>
        <LinearGradient id="hs-sea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0E7490" />
          <Stop offset="1" stopColor="#164E63" />
        </LinearGradient>
        <LinearGradient id="hs-hull" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1F2937" />
          <Stop offset="1" stopColor="#0B1220" />
        </LinearGradient>
        <LinearGradient id="hs-motor" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#111827" />
          <Stop offset="1" stopColor="#030712" />
        </LinearGradient>
      </Defs>

      {/* Sky + sea */}
      <Rect x="0" y="0" width="280" height="90" fill="url(#hs-sky)" />
      <Rect x="0" y="90" width="280" height="70" fill="url(#hs-sea)" />

      {/* Horizon line with distant coastal dots */}
      <Path
        d="M 0 90 L 280 90"
        stroke="#94A3B8"
        strokeWidth="0.8"
        strokeOpacity="0.6"
      />
      <Circle cx="38" cy="86" r="2" fill="#475569" opacity="0.55" />
      <Circle cx="58" cy="87" r="1.6" fill="#475569" opacity="0.5" />
      <Circle cx="240" cy="86" r="2.4" fill="#475569" opacity="0.6" />
      <Circle cx="260" cy="87" r="1.5" fill="#475569" opacity="0.45" />

      {/* Gentle sun */}
      <Circle cx="222" cy="36" r="14" fill="#FDE68A" opacity="0.85" />
      <Circle cx="222" cy="36" r="9" fill="#FCD34D" />

      {/* Tiny clouds */}
      <G opacity="0.9">
        <Ellipse cx="60" cy="30" rx="18" ry="5" fill="#FFFFFF" />
        <Ellipse cx="74" cy="26" rx="10" ry="4" fill="#FFFFFF" />
        <Ellipse cx="160" cy="22" rx="22" ry="5.5" fill="#FFFFFF" />
        <Ellipse cx="176" cy="18" rx="12" ry="4" fill="#FFFFFF" />
      </G>

      {/* Painted swells behind the boat */}
      <Path
        d="M 0 118 Q 40 112 80 118 T 160 118 T 280 118 L 280 125 L 0 125 Z"
        fill="#FFFFFF"
        opacity="0.25"
      />
      <Path
        d="M 0 132 Q 50 127 100 132 T 200 132 T 280 132 L 280 140 L 0 140 Z"
        fill="#FFFFFF"
        opacity="0.18"
      />

      {/* Trailing wake behind the boat */}
      <Path
        d="M 230 118 Q 250 120 272 126 L 272 134 Q 250 130 230 126 Z"
        fill="#FFFFFF"
        opacity="0.75"
      />
      <Path
        d="M 230 125 Q 254 130 274 138"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        fill="none"
        opacity="0.55"
      />

      {/* --- The boat --- */}
      {/* Hull: long cigar silhouette */}
      <Path
        d="M 40 118
           Q 60 108 120 106
           L 198 106
           Q 218 106 230 112
           L 234 118
           L 230 124
           Q 210 128 150 128
           L 90 128
           Q 55 128 40 122 Z"
        fill="url(#hs-hull)"
        stroke="#0B1220"
        strokeWidth="0.8"
      />

      {/* Signature accent stripe along the hull */}
      <Path
        d="M 52 116 Q 100 110 198 110 L 222 114 L 222 117 Q 180 112 100 116 L 52 119 Z"
        fill={accent}
        opacity="0.95"
      />
      {/* Secondary thin stripe */}
      <Path
        d="M 60 121 Q 110 117 198 117 L 220 120"
        stroke="#FFFFFF"
        strokeWidth="1"
        opacity="0.9"
        fill="none"
      />

      {/* Sponsor numerals on the bow — subtle, big '7' because this
          is the seventh SALIHUB letter (H). */}
      <SvgText
        x="70"
        y="122"
        fill="#FFFFFF"
        fontSize="10"
        fontWeight="900"
        opacity="0.9"
      >
        07
      </SvgText>

      {/* Cockpit opening (dark windscreen) */}
      <Path
        d="M 128 102
           L 180 102
           Q 192 102 194 108
           L 128 108 Z"
        fill="#0B1220"
      />
      <Path
        d="M 132 103
           L 180 103
           Q 188 103 190 107
           L 132 107 Z"
        fill="#1E293B"
      />

      {/* Tiny goggled driver silhouette in the cockpit */}
      <G>
        {/* Helmet */}
        <Path
          d="M 150 99
             Q 150 92 157 92
             Q 164 92 164 99
             L 164 103
             L 150 103 Z"
          fill="#FACC15"
          stroke="#78350F"
          strokeWidth="0.5"
        />
        {/* Goggles strap */}
        <Rect x="150" y="97" width="14" height="2" fill="#0B1220" />
        {/* Goggle lenses */}
        <Circle cx="153" cy="98" r="1.4" fill="#38BDF8" />
        <Circle cx="161" cy="98" r="1.4" fill="#38BDF8" />
        {/* Life-jacket collar hint */}
        <Path
          d="M 148 103 L 166 103 L 164 107 L 150 107 Z"
          fill="#F97316"
          stroke="#7C2D12"
          strokeWidth="0.4"
        />
      </G>

      {/* Windshield reflective highlight */}
      <Path
        d="M 136 104 L 175 104"
        stroke="#38BDF8"
        strokeWidth="0.8"
        opacity="0.8"
      />

      {/* Antenna + flag at the bow for personality */}
      <Path d="M 48 108 L 48 92" stroke="#0B1220" strokeWidth="1" />
      <Path
        d="M 48 92 L 58 94 L 48 96 Z"
        fill={accent}
        stroke="#0B1220"
        strokeWidth="0.4"
      />

      {/* --- Four outboard motors on the transom --- */}
      <G>
        {[0, 1, 2, 3].map((i) => {
          const x = 198 + i * 8.5;
          return (
            <G key={`m-${i}`}>
              {/* Cowling */}
              <Rect
                x={x}
                y="104"
                width="6.5"
                height="12"
                rx="1.5"
                fill="url(#hs-motor)"
                stroke="#000"
                strokeWidth="0.3"
              />
              {/* Brand stripe */}
              <Rect
                x={x + 0.8}
                y="107"
                width="4.8"
                height="1.2"
                fill={accent}
                opacity="0.85"
              />
              {/* Shaft */}
              <Rect x={x + 2.5} y="116" width="1.5" height="8" fill="#0B1220" />
              {/* Cavitation plate + skeg */}
              <Rect x={x + 1} y="123" width="4.5" height="1.2" fill="#0B1220" />
              <Path
                d={`M ${x + 3.3} 124 L ${x + 3.3} 128 L ${x + 2.5} 128 Z`}
                fill="#0B1220"
              />
              {/* Prop wash splashes */}
              <Ellipse
                cx={x + 3.2}
                cy="129"
                rx="2.6"
                ry="0.9"
                fill="#FFFFFF"
                opacity="0.9"
              />
            </G>
          );
        })}
      </G>

      {/* Bow spray */}
      <G opacity="0.9">
        <Ellipse cx="42" cy="122" rx="6" ry="2" fill="#FFFFFF" />
        <Ellipse cx="36" cy="124" rx="3.5" ry="1.4" fill="#FFFFFF" />
        <Circle cx="31" cy="121" r="1.1" fill="#FFFFFF" />
      </G>

      {/* Subtle ground shadow under the hull (underwater) */}
      <Ellipse
        cx="140"
        cy="140"
        rx="80"
        ry="4"
        fill="#000000"
        opacity="0.25"
      />

      {/* Tiny tier-agnostic 'H' badge on the bow — matches SALIHUB
          letter conventions. */}
      <Circle cx="205" cy="98" r="7" fill="#FFFFFF" />
      <SvgText
        x="205"
        y="101"
        fill={accent}
        fontSize="9"
        fontWeight="900"
        textAnchor="middle"
      >
        H
      </SvgText>
    </Svg>
  );
}
