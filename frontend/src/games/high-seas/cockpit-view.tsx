// High Seas — interior cockpit view.
// -----------------------------------------------------------------
// Driver's POV from behind the wheel of the cigar boat. The view is
// a frosted cockpit frame (chrome rim + brushed dash), two offshore
// gauges (speed + RPM/throttle), four-engine tell-tales across the
// top edge for the quad outboards, the horizon strip visible
// through the windshield opening, and — the signature touch —
// a lightly animated 4-mast ship-in-a-bottle sitting dead-centre
// of the dashboard.
//
// Animation model:
//   • The glass bottle rocks slowly with the boat's bank (left/right
//     tilt) and the tiny masts inside bob with the pitch value, so
//     it reads as a "souvenir that sloshes with the hull".
//   • Nothing in this view runs its own RAF loop — all motion is
//     driven by the MGCControlState values the parent passes in,
//     so the cockpit is pure (no state, no timers). Phase B wires
//     the game loop + collision events on top of this.
//
// This component is the direct sibling of
// `src/games/land/cockpit-view.tsx` and follows the same contract.

import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import type { MGCControlState } from "@/src/games/mgc/console";
import Sonar, { type SonarBoat } from "./sonar";

type Props = {
  width: number;
  height: number;
  state: MGCControlState | null;
  // Normalised 0..1 — 0 = at the stuck-throttle floor, 1 = top
  // speed for the current level.
  speed: number;
  // Normalised 0..1 — the RPM/throttle tell-tale sits right of the
  // speed gauge.
  rpm: number;
  // Progress through the current race (lap number out of total).
  lap: number;
  totalLaps: number;
  // Optional best-lap readout; nullable so first lap shows blank.
  bestLapText: string | null;
  // One-line warning the game can push into the dashboard LEDs
  // (e.g. "BUOY AHEAD!" or "ENGINE 3 OUT").
  warning: string | null;
  // Which of the four outboards are still running. An out-engine
  // shows a red tell-tale and dims its propeller blurb.
  engines: readonly [boolean, boolean, boolean, boolean];
  // Lives left (3 → 1 for High forgiveness; 1 fixed for Low). The
  // cockpit paints that count as heart pips above the wheel.
  lives: number;
  maxLives: number;
  // 0..1 — how fully unfurled the ship-in-a-bottle's sails are.
  // 0 = furled bundles (resting state), 1 = full canvas billowing.
  // The game-loop raises this when the writer holds top speed on a
  // clear stretch and lowers it when they drop off.
  sailFurl?: number;
  // Live knots readout painted under the speed gauge needle. The
  // speed gauge itself is the normalized 0..1 `speed` prop — this
  // is just the number we want written on the glass.
  knotsNumeric?: number;
  // Live world-scroll phase used to animate swells + foam flecks
  // across the windshield. Updated 60fps by the parent game loop.
  scroll?: number;
  // Contacts to paint on the sonar ring (top-right of the dash).
  sonarContacts?: readonly SonarBoat[];
  // Hide sonar range entirely — L10 "Blind Water" sets this true
  // so the ring only shows compass-arc segments, no exact bearings.
  sonarBlind?: boolean;
};

export default function CockpitView({
  width,
  height,
  state,
  speed,
  rpm,
  lap,
  totalLaps,
  bestLapText,
  warning,
  engines,
  lives,
  maxLives,
  sailFurl = 0,
  knotsNumeric,
  scroll = 0,
  sonarContacts,
  sonarBlind = false,
}: Props) {
  const speedAngle = -135 + Math.max(0, Math.min(1, speed)) * 270;
  const rpmAngle = -135 + Math.max(0, Math.min(1, rpm)) * 270;
  const bank = state?.bank ?? 0;
  const pitch = state?.pitch ?? 0;
  // Steering wheel visibly rotates with the bank bars. Boat wheels
  // feel a touch more responsive than F1 wheels, so we lift the
  // rotation gain compared to the land cockpit.
  const wheelRotate = bank * 65;

  // Ship-in-a-bottle: slow pendulum-style rock. The bottle itself
  // tilts half as much as the boat so it feels "weighted". The
  // masts inside bob with pitch to sell the swell.
  const bottleTilt = bank * 10;             // deg
  const mastBob = -pitch * 3;               // px
  const bottleCx = width * 0.5;
  const bottleCy = height * 0.58;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFillObject}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="hs-dash" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0B1220" />
            <Stop offset="1" stopColor="#1F2937" />
          </LinearGradient>
          <LinearGradient id="hs-glass" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F8FAFC" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#CBD5E1" stopOpacity="0.15" />
          </LinearGradient>
          <LinearGradient id="hs-water" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0E7490" />
            <Stop offset="0.55" stopColor="#115E6F" />
            <Stop offset="1" stopColor="#0C3B4A" />
          </LinearGradient>
          <LinearGradient id="hs-water-sheen" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F8FAFC" stopOpacity="0.28" />
            <Stop offset="1" stopColor="#F8FAFC" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* ---- Dashboard cowl (bottom 45%) ---- */}
        <Path
          d={`M 0 ${height * 0.5}
              Q ${width * 0.5} ${height * 0.36} ${width} ${height * 0.5}
              L ${width} ${height} L 0 ${height} Z`}
          fill="url(#hs-dash)"
          stroke="#334155"
          strokeWidth={2}
        />

        {/* Brushed-metal striations for texture */}
        <G opacity={0.08} stroke="#F8FAFC" strokeWidth={0.5}>
          {Array.from({ length: 12 }).map((_, i) => (
            <Line
              key={`st-${i}`}
              x1={0}
              y1={height * (0.55 + i * 0.035)}
              x2={width}
              y2={height * (0.55 + i * 0.035)}
            />
          ))}
        </G>

        {/* ---- Engine tell-tales — four across the top of the dash
             mirroring the four outboards on the transom. ---- */}
        <G>
          {engines.map((on, i) => {
            const spacing = width * 0.09;
            const cx = width * 0.5 + (i - 1.5) * spacing;
            const cy = height * 0.48;
            return (
              <G key={`eng-${i}`}>
                <Rect
                  x={cx - 18}
                  y={cy - 12}
                  width={36}
                  height={24}
                  rx={6}
                  fill="#0B1220"
                  stroke="#334155"
                  strokeWidth={1.2}
                />
                <Circle
                  cx={cx - 6}
                  cy={cy}
                  r={4}
                  fill={on ? "#34D399" : "#EF4444"}
                  opacity={on ? 1 : 0.9}
                />
                <SvgText
                  x={cx + 6}
                  y={cy + 3}
                  fill="#F8FAFC"
                  fontSize={9}
                  fontWeight="900"
                  textAnchor="middle"
                >
                  M{i + 1}
                </SvgText>
              </G>
            );
          })}
        </G>

        {/* ---- Speed gauge (left) ---- */}
        <G transform={`translate(${width * 0.18} ${height * 0.78})`}>
          <Circle r={38} fill="#1F2937" stroke="#F3F4F6" strokeWidth={2} />
          <Circle r={32} fill="none" stroke="#38BDF8" strokeWidth={1} strokeDasharray="3 3" />
          <SvgText x={0} y={-16} fill="#94A3B8" fontSize={7} fontWeight="900" textAnchor="middle" letterSpacing="1">
            KNOTS
          </SvgText>
          <G transform={`rotate(${speedAngle})`}>
            <Line x1={0} y1={0} x2={0} y2={-30} stroke="#EF4444" strokeWidth={3} />
          </G>
          <Circle r={4} fill="#F3F4F6" />
          {/* Numeric readout below the pivot */}
          {typeof knotsNumeric === "number" ? (
            <SvgText
              x={0}
              y={20}
              fill="#F8FAFC"
              fontSize={13}
              fontWeight="900"
              textAnchor="middle"
              letterSpacing="1"
            >
              {Math.max(0, Math.min(99, Math.round(knotsNumeric)))}
            </SvgText>
          ) : null}
        </G>

        {/* ---- Throttle / RPM gauge (right) ---- */}
        <G transform={`translate(${width * 0.82} ${height * 0.78})`}>
          <Circle r={38} fill="#1F2937" stroke="#F3F4F6" strokeWidth={2} />
          <Circle r={32} fill="none" stroke="#FBBF24" strokeWidth={1} strokeDasharray="3 3" />
          <SvgText x={0} y={-16} fill="#94A3B8" fontSize={7} fontWeight="900" textAnchor="middle" letterSpacing="1">
            THR
          </SvgText>
          <G transform={`rotate(${rpmAngle})`}>
            <Line x1={0} y1={0} x2={0} y2={-30} stroke="#FBBF24" strokeWidth={3} />
          </G>
          <Circle r={4} fill="#F3F4F6" />
        </G>

        {/* ---- Steering wheel (centre, rotates with bank) ---- */}
        <G
          transform={`translate(${width * 0.5} ${height * 0.86}) rotate(${wheelRotate})`}
        >
          {/* Chrome outer ring */}
          <Circle r={52} fill="#0F172A" stroke="#F3F4F6" strokeWidth={3} />
          <Circle r={40} fill="#1F2937" stroke="#F3F4F6" strokeWidth={2} />
          {/* Three spokes — offshore wheels tend to have a classic
              three-spoke silhouette. */}
          <Line x1={-40} y1={0} x2={40} y2={0} stroke="#F3F4F6" strokeWidth={2} />
          <Line x1={-20} y1={34} x2={20} y2={-34} stroke="#F3F4F6" strokeWidth={2} />
          <Line x1={-20} y1={-34} x2={20} y2={34} stroke="#F3F4F6" strokeWidth={2} />
          {/* Centre boss with throttle lever hint */}
          <Circle r={12} fill="#0E7490" stroke="#F3F4F6" strokeWidth={2} />
          <SvgText x={0} y={4} fill="#F8FAFC" fontSize={9} fontWeight="900" textAnchor="middle">
            H
          </SvgText>

          {/* Gloved hands at 10 + 2 (offshore grip) */}
          <G transform="translate(-37 -18)">
            <Rect x={-10} y={-10} width={22} height={22} rx={6} fill="#334155" stroke="#0F172A" strokeWidth={2} />
          </G>
          <G transform="translate(37 -18)">
            <Rect x={-12} y={-10} width={22} height={22} rx={6} fill="#334155" stroke="#0F172A" strokeWidth={2} />
          </G>
        </G>

        {/* ---- Horizon through the windshield (top half) ---- */}
        <Rect x={0} y={0} width={width} height={height * 0.5} fill="#BAE6FD" />
        <Rect x={0} y={height * 0.33} width={width} height={height * 0.17} fill="url(#hs-water)" />
        {/* Sheen on the top of the sea strip (sun catching the water) */}
        <Rect
          x={0}
          y={height * 0.33}
          width={width}
          height={height * 0.09}
          fill="url(#hs-water-sheen)"
        />
        {/* Horizon line */}
        <Line
          x1={0}
          y1={height * 0.33 + bank * 6}
          x2={width}
          y2={height * 0.33 - bank * 6}
          stroke="#1E3A5F"
          strokeWidth={1}
        />
        {/* Distant whitecaps — gently bob on their own phase */}
        <G opacity={0.75}>
          {Array.from({ length: 5 }).map((_, i) => {
            const ph = scroll * 0.005 + i * 1.3;
            const cx = ((i + 0.5) / 5 + Math.sin(ph) * 0.02) * width;
            const cy = height * 0.355 + Math.sin(ph * 1.4) * 1.6;
            return (
              <Ellipse
                key={`dc-${i}`}
                cx={cx}
                cy={cy}
                rx={9 + (i % 2) * 4}
                ry={1.3}
                fill="#FFFFFF"
              />
            );
          })}
        </G>
        {/* Animated swells — wavy sine paths that crawl down with
             the scroll. Amplitude grows closer to the camera so the
             sea reads as receding into the distance. */}
        {(() => {
          const seaTop = height * 0.33;
          const seaBottom = height * 0.5;
          const seaH = seaBottom - seaTop;
          const BANDS = 5;
          const nodes = [] as React.ReactNode[];
          for (let i = 0; i < BANDS; i++) {
            const t = (i + 0.5) / BANDS;
            const bandSpacing = seaH / BANDS;
            const crawl = (scroll * (0.3 + t * 1.6)) % bandSpacing;
            const baseY = seaTop + i * bandSpacing + crawl;
            if (baseY < seaTop + 2 || baseY > seaBottom - 1) continue;
            const depth = t;
            const amp = 0.8 + depth * 2.4;
            const wl = Math.max(28, width * 0.17 - depth * 40);
            const phase = scroll * 0.02 + i * 0.75;
            const SAMPLES = 20;
            let d = "";
            for (let s = 0; s <= SAMPLES; s++) {
              const x = (s / SAMPLES) * width;
              const y = baseY + Math.sin(x / wl + phase) * amp;
              d += s === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
            }
            nodes.push(
              <Path
                key={`sw-${i}`}
                d={d}
                fill="none"
                stroke="#F8FAFC"
                strokeOpacity={0.22 + depth * 0.55}
                strokeWidth={0.7 + depth * 1.2}
                strokeLinecap="round"
              />,
            );
          }
          return nodes;
        })()}
        {/* Foam flecks — drift down with the scroll */}
        {Array.from({ length: 14 }).map((_, i) => {
          const seaTop = height * 0.33;
          const seaBottom = height * 0.5;
          const seaH = seaBottom - seaTop;
          const seedX = ((i * 73) % 100) / 100;
          const seedY = (i * 137) % 200;
          const speedMul = 0.9 + (i % 4) * 0.35;
          const yRaw = (scroll * speedMul + seedY * 5) % (seaH + 20);
          const y = seaTop + yRaw;
          if (y < seaTop + 4 || y > seaBottom - 1) return null;
          const depth = (y - seaTop) / seaH;
          const wobble = Math.sin(scroll * 0.012 + i * 1.7) * 3;
          const x = seedX * width + wobble;
          const rx = 1.4 + depth * 3.2;
          const ry = 0.5 + depth * 1.0;
          return (
            <Ellipse
              key={`fm-${i}`}
              cx={x}
              cy={y}
              rx={rx}
              ry={ry}
              fill="#F8FAFC"
              opacity={0.35 + depth * 0.5}
            />
          );
        })}

        {/* ---- Ship in a bottle — the signature dashboard trinket.
             Tilts with the bank, masts bob with the pitch. ---- */}
        <G transform={`translate(${bottleCx} ${bottleCy}) rotate(${bottleTilt})`}>
          {/* Felt base */}
          <Rect x={-54} y={14} width={108} height={8} rx={2} fill="#7C2D12" />
          <Rect x={-50} y={16} width={100} height={2} fill="#B45309" opacity={0.8} />

          {/* Bottle silhouette (sideways) */}
          {/* Neck */}
          <Rect x={46} y={-6} width={10} height={12} rx={2} fill="#78350F" />
          <Rect x={54} y={-4} width={4} height={8} rx={1} fill="#111827" />
          {/* Body */}
          <Path
            d="M -50 -14
               Q -56 0 -50 14
               L 46 14
               L 46 -14 Z"
            fill="url(#hs-glass)"
            stroke="#F8FAFC"
            strokeOpacity={0.9}
            strokeWidth={1.2}
          />
          {/* Glass highlight sheen */}
          <Path
            d="M -42 -10 Q -46 0 -42 10"
            stroke="#FFFFFF"
            strokeOpacity={0.9}
            strokeWidth={1.2}
            fill="none"
          />

          {/* Mini sea inside the bottle */}
          <Path
            d="M -46 6 Q -20 2 0 6 T 42 6 L 42 14 L -46 14 Z"
            fill="#0E7490"
            opacity={0.9}
          />
          <Path
            d="M -42 8 Q -20 6 0 8 T 40 8"
            stroke="#FFFFFF"
            strokeOpacity={0.7}
            strokeWidth={0.8}
            fill="none"
          />

          {/* 4-mast ship */}
          <G transform={`translate(0 ${mastBob})`}>
            {/* Hull */}
            <Path
              d="M -22 4
                 Q -18 -2 -14 -2
                 L 18 -2
                 Q 22 -2 24 4
                 L 22 7
                 L -20 7 Z"
              fill="#78350F"
              stroke="#431407"
              strokeWidth={0.6}
            />
            {/* Hull stripe */}
            <Line x1={-20} y1={2} x2={22} y2={2} stroke="#FBBF24" strokeWidth={0.6} />

            {/* Bowsprit */}
            <Line x1={22} y1={-1} x2={30} y2={-5} stroke="#431407" strokeWidth={0.8} />

            {/* Four masts — sails furl → full canvas as `sailFurl`
                rises. At 0 each mast shows a tight bundle. At 1 a
                billowing white sail inflates above the yard. */}
            {[-14, -4, 6, 16].map((mx, i) => {
              // Sail height grows with furl; width swells a little
              // to read as "filled with wind".
              const sailH = 10 + sailFurl * 4;
              const sailW = 6 + sailFurl * 2;
              // Billow offset — each mast's sail curves slightly in
              // a staggered phase so the quartet reads as moving.
              const billow = sailFurl * 1.2 * (i % 2 === 0 ? 1 : -1);
              const yardY = -16;
              // Furled bundle (fades out as sails inflate)
              const bundleOpacity = Math.max(0, 1 - sailFurl * 1.5);
              return (
                <G key={`mast-${i}`}>
                  <Line x1={mx} y1={-2} x2={mx} y2={-18} stroke="#431407" strokeWidth={1} />
                  {/* Yard — stays visible under the sail */}
                  <Line
                    x1={mx - 4}
                    y1={yardY}
                    x2={mx + 4}
                    y2={yardY}
                    stroke="#431407"
                    strokeWidth={0.6}
                  />
                  {/* Furled bundle */}
                  {bundleOpacity > 0.01 ? (
                    <Rect
                      x={mx - 3}
                      y={yardY}
                      width={6}
                      height={10}
                      rx={1}
                      fill="#F8FAFC"
                      stroke="#334155"
                      strokeWidth={0.3}
                      opacity={bundleOpacity}
                    />
                  ) : null}
                  {/* Full canvas sail — curved square sail billowing
                      with the wind. Rendered proportionally to
                      `sailFurl`. */}
                  {sailFurl > 0.02 ? (
                    <Path
                      d={`M ${mx - sailW / 2} ${yardY}
                         Q ${mx + billow} ${yardY + sailH / 2} ${mx - sailW / 2} ${yardY + sailH}
                         L ${mx + sailW / 2} ${yardY + sailH}
                         Q ${mx + sailW / 2 + billow} ${yardY + sailH / 2} ${mx + sailW / 2} ${yardY}
                         Z`}
                      fill="#F8FAFC"
                      stroke="#334155"
                      strokeWidth={0.3}
                      opacity={Math.min(1, sailFurl * 1.3)}
                    />
                  ) : null}
                  {/* Crow's-nest ring on the tallest (mast 2) */}
                  {i === 1 ? (
                    <Circle cx={mx} cy={-18} r={1.2} fill="#431407" />
                  ) : null}
                  {/* Pennant on tip */}
                  <Path
                    d={`M ${mx} -19 L ${mx + 3} -19.5 L ${mx} -20 Z`}
                    fill="#DC2626"
                  />
                </G>
              );
            })}

            {/* Rigging — a few diagonal lines so the ship reads as
                "rigged" even at this scale */}
            <G stroke="#431407" strokeOpacity={0.6} strokeWidth={0.4}>
              <Line x1={-14} y1={-18} x2={-4} y2={-16} />
              <Line x1={-4} y1={-18} x2={6} y2={-16} />
              <Line x1={6} y1={-18} x2={16} y2={-16} />
              {/* Fore+aft stay */}
              <Line x1={-14} y1={-18} x2={-22} y2={0} />
              <Line x1={16} y1={-18} x2={24} y2={0} />
            </G>
          </G>

          {/* Little "SALIHUB" placard */}
          <SvgText x={0} y={22} fill="#FBBF24" fontSize={5} fontWeight="900" textAnchor="middle" letterSpacing="2">
            SALIHUB
          </SvgText>
        </G>
      </Svg>

      {/* ---- Lap / warning / lives read-outs overlaid as RN text ---- */}
      <View style={styles.lapChip}>
        <Text style={styles.lapLabel}>LAP</Text>
        <Text style={styles.lapValue}>
          {lap}
          <Text style={styles.lapTotal}>/{totalLaps}</Text>
        </Text>
      </View>

      {bestLapText ? (
        <View style={styles.bestLap}>
          <Text style={styles.bestLapLabel}>BEST LAP</Text>
          <Text style={styles.bestLapValue}>{bestLapText}</Text>
        </View>
      ) : null}

      {/* Sonar / proximity radar — top-right of the dashboard.
          Replaces the mirrors entirely on L10 "Blind Water". */}
      {sonarContacts ? (
        <View style={styles.sonarWrap} pointerEvents="none" testID="hs-sonar">
          <Sonar contacts={sonarContacts} blind={sonarBlind} />
        </View>
      ) : null}

      {/* Lives — heart pips sit above the wheel so the writer sees
          their remaining buffer without taking their eyes off the
          horizon. Only visible when maxLives > 1 (High forgiveness);
          Low forgiveness keeps the HUD clean. */}
      {maxLives > 1 ? (
        <View style={styles.livesRow} testID="hs-lives-row">
          {Array.from({ length: maxLives }).map((_, i) => (
            <View
              key={`life-${i}`}
              style={[
                styles.lifePip,
                { opacity: i < lives ? 1 : 0.25 },
              ]}
            />
          ))}
        </View>
      ) : null}

      {warning ? (
        <View style={styles.warn} testID="hs-hud-warning">
          <Text style={styles.warnText}>{warning}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lapChip: {
    position: "absolute",
    top: "6%",
    alignSelf: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: "rgba(15,23,42,0.8)",
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#F8FAFC",
  },
  lapLabel: {
    color: "#CBD5E1",
    fontSize: 9,
    letterSpacing: 1.2,
    fontWeight: "900",
    textAlign: "center",
  },
  lapValue: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.4,
    textAlign: "center",
    marginTop: -2,
  },
  lapTotal: {
    color: "#CBD5E1",
    fontSize: 11,
    fontWeight: "800",
  },
  bestLap: {
    position: "absolute",
    top: "6%",
    right: 14,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: "rgba(15,23,42,0.8)",
    borderRadius: 6,
    borderLeftWidth: 2,
    borderLeftColor: "#FBBF24",
  },
  bestLapLabel: {
    color: "#FBBF24",
    fontSize: 8,
    letterSpacing: 1,
    fontWeight: "900",
  },
  bestLapValue: {
    color: "#FEF3C7",
    fontSize: 11,
    fontWeight: "900",
  },
  livesRow: {
    position: "absolute",
    top: "6%",
    left: 14,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "rgba(15,23,42,0.8)",
    borderRadius: 999,
  },
  lifePip: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#F87171",
    borderWidth: 1,
    borderColor: "#FEE2E2",
  },
  warn: {
    position: "absolute",
    top: "40%",
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "rgba(127,29,29,0.9)",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#FBBF24",
    maxWidth: "75%",
  },
  warnText: {
    color: "#FEF3C7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    textAlign: "center",
  },
  sonarWrap: {
    position: "absolute",
    top: "13%",
    right: 10,
  },
});
