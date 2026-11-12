// SALIHUB — pie-wheel landing screen.
// -----------------------------------------------------------------
// Seven doodles arranged as a seven-slice pie, each slice owning one
// of the SALIHUB letters (S · A · L · I · H · U · B). The whole
// wheel is visible without scrolling — writers see every game at a
// glance and tap a slice to drill into its start screen.
//
// The pie is drawn with react-native-svg:
//   • each slice is a <Path> cut from the centre outward
//   • unlocked slices paint in their signature accent; locked slices
//     desaturate to the shared `locked` fill with a dashed stroke
//   • the slice's letter + glyph sits near the outer rim so it
//     reads cleanly even at small sizes
//   • the centre disc shows "N of 7 unlocked at your tier" to
//     remind writers the wheel expands as they upgrade
//
// Tap handling is per-slice via `<Path onPress>` (react-native-svg
// supports it directly), so the native hit area matches the visible
// wedge exactly — no weird triangles-of-dead-space you'd get with
// absolutely-positioned TouchableOpacity segments.

import Feather from "@react-native-vector-icons/feather";
import { Stack, router } from "expo-router";
import { useMemo } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, G, Path, Text as SvgText } from "react-native-svg";

import { SALIHUB_GAMES, SaliGame } from "@/src/games/registry";
import { useEntitlements } from "@/src/lib/entitlements";
import type { Tier } from "@/src/lib/tier";
import { tierMeets } from "@/src/lib/tier";
import { colors } from "@/src/theme";

// Only the four currently-shipping tiers are gateable at runtime.
// Games reserved for V5 Extant / V6 Terra are always locked until
// those tiers ship.
const SHIPPING_TIERS: ReadonlySet<string> = new Set([
  "blueprint",
  "author",
  "studio",
  "carpet",
]);

function tierLabel(t: SaliGame["tier"]): string {
  switch (t) {
    case "blueprint": return "V.1 Blueprint";
    case "author":    return "V.2 Author";
    case "studio":    return "V.3 Studio";
    case "carpet":    return "V.4 Carpet";
    case "extant":    return "V.5 Extant";
    case "terra":     return "V.6 Terra";
    default:          return String(t);
  }
}
// Keep the `tierLabel` helper reachable in case future legend
// chips need the long name — lint otherwise flags it as unused.
void tierLabel;

// SVG path for a single pie slice drawn from the centre.
// Angles are in degrees, 0° = top (12 o'clock), sweeping clockwise.
// We inset the slice tip slightly from the exact centre so the
// hub disc sits on top of clean edges, not visually-jagged points.
function slicePath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number,
): string {
  const toRad = (d: number) => ((d - 90) * Math.PI) / 180;
  const sx1 = cx + rOuter * Math.cos(toRad(startDeg));
  const sy1 = cy + rOuter * Math.sin(toRad(startDeg));
  const ex1 = cx + rOuter * Math.cos(toRad(endDeg));
  const ey1 = cy + rOuter * Math.sin(toRad(endDeg));
  const sx2 = cx + rInner * Math.cos(toRad(endDeg));
  const sy2 = cy + rInner * Math.sin(toRad(endDeg));
  const ex2 = cx + rInner * Math.cos(toRad(startDeg));
  const ey2 = cy + rInner * Math.sin(toRad(startDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${sx1} ${sy1}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${ex1} ${ey1}`,
    `L ${sx2} ${sy2}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${ex2} ${ey2}`,
    "Z",
  ].join(" ");
}

// Cartesian coordinate of a point at `rad` radius, `angDeg` angle.
function polar(
  cx: number,
  cy: number,
  rad: number,
  angDeg: number,
): { x: number; y: number } {
  const t = ((angDeg - 90) * Math.PI) / 180;
  return { x: cx + rad * Math.cos(t), y: cy + rad * Math.sin(t) };
}

export default function SalihubScreen() {
  const ent = useEntitlements();
  const { width } = useWindowDimensions();

  const isUnlocked = (g: SaliGame): boolean => {
    if (!SHIPPING_TIERS.has(g.tier)) return false;
    return tierMeets(ent.effectiveTier, g.tier as Tier);
  };

  const unlockedCount = SALIHUB_GAMES.filter(isUnlocked).length;

  // Size the pie so it never exceeds the shorter viewport edge and
  // always leaves comfortable breathing room for the hero copy +
  // footer. Phones get a ~340-pt wheel; tablets scale up.
  const pieSize = useMemo(() => {
    return Math.max(260, Math.min(420, width - 48));
  }, [width]);

  const cx = pieSize / 2;
  const cy = pieSize / 2;
  const rOuter = pieSize * 0.47;
  const rInner = pieSize * 0.18; // leaves a hub disc in the middle
  const rLabel = (rOuter + rInner) / 2 + rOuter * 0.05;
  const rGlyph = (rOuter + rInner) / 2 - rOuter * 0.06;

  const perSlice = 360 / SALIHUB_GAMES.length;
  // Offset the first slice so S lands top-centre (12 o'clock).
  const sliceOffset = -perSlice / 2;

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "SALIHUB",
          headerStyle: { backgroundColor: colors.surface },
          headerTitleStyle: { color: colors.onSurface, fontWeight: "800" },
          headerTintColor: colors.brandPrimary,
        }}
      />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero copy */}
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>DOWNTIME · DOODLES</Text>
          <Text style={styles.title}>Seven games, one per letter</Text>
          <Text style={styles.subtitle}>
            A pocket of low-stakes play for the gaps between
            paragraphs. Two doodles open at V.1 Blueprint; each tier
            adds one more until all seven light up at V.6 Terra.
          </Text>
        </View>

        {/* Pie wheel */}
        <View style={styles.wheelWrap} testID="salihub-wheel">
          <View style={{ width: pieSize, height: pieSize }}>
            <Svg
              width={pieSize}
              height={pieSize}
              viewBox={`0 0 ${pieSize} ${pieSize}`}
              style={StyleSheet.absoluteFill}
            >
              <Defs>{/* no gradients — keep it flat & print-like */}</Defs>

            {SALIHUB_GAMES.map((g, i) => {
              const unlocked = isUnlocked(g);
              const start = sliceOffset + i * perSlice;
              const end = start + perSlice;
              const mid = start + perSlice / 2;
              const d = slicePath(cx, cy, rOuter, rInner, start, end);
              const labelP = polar(cx, cy, rLabel, mid);
              const glyphP = polar(cx, cy, rGlyph, mid);
              const letterP = polar(cx, cy, rOuter * 0.88, mid);
              // react-native-svg supports `onPress` on <Path> on
              // native (iOS/Android) via a native tap handler, but on
              // web it would forward the prop to the DOM `<path>`
              // element and emit "Unknown event handler property"
              // warnings. Native platforms get the direct per-slice
              // hit area; web gets a transparent overlay (rendered
              // outside the SVG) sized to approximate the wedge.
              const onSlicePress = () => {
                if (unlocked) {
                  router.push(`/salihub/${g.slug}` as any);
                } else {
                  router.push("/versions" as any);
                }
              };
              return (
                <G key={g.slug}>
                  <Path
                    d={d}
                    fill={unlocked ? g.accent : colors.border}
                    fillOpacity={unlocked ? 0.95 : 0.4}
                    stroke={colors.surface}
                    strokeWidth={2}
                    {...(Platform.OS !== "web"
                      ? { onPress: onSlicePress }
                      : {})}
                    testID={`salihub-slice-${g.slug}`}
                  />
                  {/* Letter badge near rim */}
                  <SvgText
                    x={letterP.x}
                    y={letterP.y + 7}
                    fill={unlocked ? "#fff" : colors.muted}
                    fontSize={pieSize * 0.08}
                    fontWeight="900"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {g.letter}
                  </SvgText>
                  {/* Theme glyph mid-radius, slightly dimmer */}
                  <SvgText
                    x={glyphP.x}
                    y={glyphP.y + pieSize * 0.045 / 2}
                    fill={unlocked ? "#fff" : colors.muted}
                    fillOpacity={unlocked ? 0.75 : 0.6}
                    fontSize={pieSize * 0.045}
                    fontWeight="700"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {g.glyph}
                  </SvgText>
                  {/* Title label between glyph and rim */}
                  <SvgText
                    x={labelP.x}
                    y={labelP.y + pieSize * 0.028 / 2}
                    fill={unlocked ? "#fff" : colors.muted}
                    fillOpacity={unlocked ? 0.95 : 0.7}
                    fontSize={pieSize * 0.028}
                    fontWeight="700"
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {g.title.toUpperCase()}
                  </SvgText>
                </G>
              );
            })}

            {/* Hub disc */}
            <Circle
              cx={cx}
              cy={cy}
              r={rInner * 0.95}
              fill={colors.surface}
              stroke={colors.border}
              strokeWidth={1}
            />
            <SvgText
              x={cx}
              y={cy - pieSize * 0.005}
              fill={colors.brandPrimary}
              fontSize={pieSize * 0.11}
              fontWeight="900"
              textAnchor="middle"
              pointerEvents="none"
            >
              {unlockedCount}
            </SvgText>
            <SvgText
              x={cx}
              y={cy + pieSize * 0.05}
              fill={colors.muted}
              fontSize={pieSize * 0.028}
              fontWeight="800"
              letterSpacing="1"
              textAnchor="middle"
              pointerEvents="none"
            >
              {`OF ${SALIHUB_GAMES.length} UNLOCKED`}
            </SvgText>
          </Svg>

          {/* Web tap overlay — react-native-svg's Path onPress isn't
              wired to DOM events on web, so we overlay transparent
              TouchableOpacity rectangles at each slice's rough
              centroid. On native this layer is skipped entirely. */}
          {Platform.OS === "web"
            ? SALIHUB_GAMES.map((g, i) => {
                const start = sliceOffset + i * perSlice;
                const mid = start + perSlice / 2;
                // Hit area roughly covers mid-slice; enough to tap
                // without perfect polygon accuracy.
                const hitP = polar(cx, cy, (rOuter + rInner) / 2, mid);
                const hitSize = Math.min(72, pieSize * 0.22);
                const unlocked = isUnlocked(g);
                return (
                  <TouchableOpacity
                    key={`tap-${g.slug}`}
                    accessibilityLabel={`${g.title} — ${
                      unlocked ? "open" : "locked"
                    }`}
                    testID={`salihub-slice-tap-${g.slug}`}
                    onPress={() => {
                      if (unlocked) {
                        router.push(`/salihub/${g.slug}` as any);
                      } else {
                        router.push("/versions" as any);
                      }
                    }}
                    style={{
                      position: "absolute",
                      left: hitP.x - hitSize / 2,
                      top: hitP.y - hitSize / 2,
                      width: hitSize,
                      height: hitSize,
                      borderRadius: hitSize / 2,
                    }}
                  />
                );
              })
            : null}
          </View>
        </View>

        {/* Legend / tier chips row */}
        <View style={styles.legend} testID="salihub-legend">
          {SALIHUB_GAMES.map((g) => {
            const unlocked = isUnlocked(g);
            return (
              <View
                key={g.slug}
                style={[
                  styles.legendChip,
                  { borderColor: unlocked ? g.accent : colors.border },
                ]}
              >
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor: unlocked ? g.accent : colors.border,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.legendLetter,
                    { color: unlocked ? g.accent : colors.muted },
                  ]}
                >
                  {g.letter}
                </Text>
                <Text
                  style={[
                    styles.legendTitle,
                    { color: unlocked ? colors.onSurface : colors.muted },
                  ]}
                  numberOfLines={1}
                >
                  {g.title}
                </Text>
                <Feather
                  name={unlocked ? "unlock" : "lock"}
                  size={10}
                  color={unlocked ? g.accent : colors.muted}
                />
              </View>
            );
          })}
        </View>

        <View style={styles.footerCopy}>
          <Text style={styles.footerText}>
            Tap any slice to open that doodle&apos;s own start page —
            each one has its story, its controls, and a Play button
            that lights up when the game surface lands. Locked slices
            route to the version ladder so you can see what the next
            upgrade unlocks.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  body: {
    paddingBottom: 32,
  },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 6,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 1.6,
    fontWeight: "800",
  },
  title: {
    color: colors.onSurface,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  wheelWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 4,
    justifyContent: "center",
  },
  legendChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: colors.surface,
    maxWidth: 160,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLetter: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  legendTitle: {
    fontSize: 11,
    fontWeight: "700",
    maxWidth: 70,
  },
  footerCopy: {
    paddingHorizontal: 22,
    paddingVertical: 20,
  },
  footerText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
});
