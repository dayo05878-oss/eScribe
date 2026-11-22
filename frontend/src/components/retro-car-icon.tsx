// Retro-sports-car icon — a compact side-profile silhouette
// styled after a 1960s coupé (think long bonnet, short overhang,
// sweeping roofline). Drop-in replacement for a Feather icon:
// accepts `size` and `color` with the same prop names.
//
// Used on the Home (`/start`) gateway's primary "Start" pill
// and on the Drive tab's bottom-bar icon, to carry the engine
// metaphor visually (turn the key → Drive).

import Svg, { Path, Circle } from "react-native-svg";

type Props = {
  size?: number;
  color?: string;
  /**
   * Optional wheel-hub color. Defaults to the body color at ~30%
   * opacity when not provided, which reads well on both brand-
   * primary pills and tinted tab bars.
   */
  hubColor?: string;
};

export default function RetroCarIcon({
  size = 20,
  color = "currentColor",
  hubColor,
}: Props) {
  // viewBox: 24 × 14 keeps the car low and wide (aspect ~1.7:1),
  // characteristic of 60s–70s Italian grand tourers.
  return (
    <Svg width={size} height={(size * 14) / 24} viewBox="0 0 24 14">
      {/* Body + cabin — single swept path:
          · low rising bonnet on the left
          · fast-angled windscreen
          · teardrop greenhouse peaking around x=12
          · gentle fastback down to rear deck
          · short rear overhang, kicked up with a tiny ducktail */}
      <Path
        d="M 1.2 10 L 2.4 10 C 2.9 7.6, 4.6 6.2, 7.2 6.0 L 9.6 3.4 C 10.4 2.6, 11.4 2.4, 12.4 2.4 L 14.4 2.4 C 15.6 2.4, 16.5 2.8, 17.0 3.6 L 18.4 6.2 C 20.4 6.6, 21.6 7.8, 22.0 10 L 22.8 10 C 23.0 10, 23.0 10.6, 22.7 10.6 L 21.0 10.6 C 20.7 12.2, 19.6 13, 18.2 13 C 16.8 13, 15.8 12.2, 15.5 10.6 L 8.5 10.6 C 8.2 12.2, 7.2 13, 5.8 13 C 4.4 13, 3.3 12.2, 3.0 10.6 L 1.3 10.6 C 1.0 10.6, 1.0 10, 1.2 10 Z"
        fill={color}
      />
      {/* Window band — a single dark cut-out to suggest glass.
          Small, centred, matches the bonnet's upward sweep. */}
      <Path
        d="M 10.4 5.0 L 14.0 5.0 L 15.4 6.2 L 10.0 6.2 Z"
        fill={hubColor ?? color}
        opacity={hubColor ? 1 : 0.0}
      />
      {/* Wheels — two filled circles, same color as the body so
          the icon reads as one-tone at small sizes. A small hub
          dot gives a bit of mechanical detail at >=24px. */}
      <Circle cx={5.8} cy={11.0} r={1.8} fill={color} />
      <Circle cx={18.2} cy={11.0} r={1.8} fill={color} />
      <Circle cx={5.8} cy={11.0} r={0.55} fill={hubColor ?? color} opacity={hubColor ? 1 : 0.35} />
      <Circle cx={18.2} cy={11.0} r={0.55} fill={hubColor ?? color} opacity={hubColor ? 1 : 0.35} />
    </Svg>
  );
}
