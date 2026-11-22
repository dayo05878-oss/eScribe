// Space — CreatureSprite: the L5/L6 canopy tagon drawn in SVG.
// Pure presentational: given a side ("top" | "left" | "right"),
// elapsed seconds (drives the subtle wobble), and the canvas
// dimensions, positions the sprite along the canopy frame.

import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

type Side = "top" | "left" | "right";

export default function CreatureSprite({
  side,
  elapsed,
  W,
  H,
}: {
  side: Side;
  elapsed: number;
  W: number;
  H: number;
}) {
  // Position clings to the canopy frame.
  const wobble = Math.sin(elapsed * 10) * 2;
  const pos =
    side === "top"
      ? { left: W / 2 - 24, top: 16 + wobble, rot: 180 }
      : side === "left"
      ? { left: 10 + wobble, top: H * 0.35, rot: 90 }
      : { left: W - 58 + wobble, top: H * 0.35, rot: -90 };
  return (
    <View
      style={{
        position: "absolute",
        left: pos.left,
        top: pos.top,
        width: 48,
        height: 44,
        transform: [{ rotate: `${pos.rot}deg` }],
      }}
    >
      <Svg width={48} height={44} viewBox="0 0 48 44">
        {/* Body */}
        <Path
          d="M 24 4 Q 44 10, 38 28 Q 32 42, 24 40 Q 16 42, 10 28 Q 4 10, 24 4 Z"
          fill="#4C1D95"
          stroke="#1A0944"
          strokeWidth={1.2}
        />
        {/* Drilling arms */}
        <Path d="M 12 20 L 4 30" stroke="#1A0944" strokeWidth={2} />
        <Path d="M 36 20 L 44 30" stroke="#1A0944" strokeWidth={2} />
        <Circle cx={4} cy={30} r={2.5} fill="#F97316" />
        <Circle cx={44} cy={30} r={2.5} fill="#F97316" />
        {/* Eyes */}
        <Circle cx={18} cy={18} r={3} fill="#FDE68A" />
        <Circle cx={30} cy={18} r={3} fill="#FDE68A" />
        <Circle cx={18} cy={18} r={1.2} fill="#1A0944" />
        <Circle cx={30} cy={18} r={1.2} fill="#1A0944" />
        {/* Suckers */}
        <Circle cx={14} cy={30} r={2} fill="#7C3AED" />
        <Circle cx={24} cy={34} r={2} fill="#7C3AED" />
        <Circle cx={34} cy={30} r={2} fill="#7C3AED" />
      </Svg>
    </View>
  );
}
