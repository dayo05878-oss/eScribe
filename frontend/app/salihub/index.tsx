// SALIHUB — pie-wheel landing screen.
// -----------------------------------------------------------------
// Seven doodles arranged as a seven-slice pie, each slice owning one
// of the SALIHUB letters (S · A · L · I · H · U · B). The whole
// wheel is visible without scrolling — writers see every game at a
// glance and tap a slice to drill into its start screen.
//
// Interaction model (refreshed):
//   1. Tap a pie slice — a small descriptor card pops up in the
//      top-right corner over the wheel with the game's tagline,
//      hero line, tier badge, and a hint about what to do next
//      (lock-in, open, or upgrade). Tapping the same slice again,
//      the backdrop, or the ✕ dismisses the card.
//   2. Below the wheel sits a row of "pick slot" tabs — 2 at V.1
//      Blueprint, +1 for each paid tier (author → studio → carpet).
//      With a slice selected, tapping an empty slot asks the writer
//      to confirm, then locks that doodle into that slot for good.
//   3. Picks are truly permanent — once locked, the slot shows the
//      doodle's letter chip and title and taps on it OPEN the game.
//      No re-assign API is exposed.
//   4. Play from this screen is gated to picked games only. Tapping
//      a locked tier slice routes to /versions; tapping an unlocked
//      but unpicked slice only reveals its descriptor.

import Feather from "@react-native-vector-icons/feather";
import { Stack, router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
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
import { useSalihubPicks } from "@/src/lib/salihub-picks";
import type { Tier } from "@/src/lib/tier";
import { colors } from "@/src/theme";

// SALIHUB is tier-agnostic: any writer can pick any of the seven
// doodles. Tier only controls *how many* picks a writer gets
// (2 at Blueprint, +1 per paid tier). The per-game "unlock" idea
// was removed in Jun 2026 at the user's direction — the marketing
// copy on this screen is the source of truth.
//
// We still render each game's tier chip on the descriptor so
// writers know which of their paid tiers "earned" the slot that
// pick fills, but it's informational, not a gate.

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

// SVG path for a single pie slice drawn from the centre.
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
  const picksApi = useSalihubPicks(ent.effectiveTier);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const isUnlocked = useCallback(
    (g: SaliGame): boolean => {
      if (!SHIPPING_TIERS.has(g.tier)) return false;
      return tierMeets(ent.effectiveTier, g.tier as Tier);
    },
    [ent.effectiveTier],
  );

  const unlockedCount = SALIHUB_GAMES.filter(isUnlocked).length;

  const pieSize = useMemo(() => {
    return Math.max(260, Math.min(420, width - 48));
  }, [width]);

  const cx = pieSize / 2;
  const cy = pieSize / 2;
  const rOuter = pieSize * 0.47;
  const rInner = pieSize * 0.18;
  const rLabel = (rOuter + rInner) / 2 + rOuter * 0.05;
  const rGlyph = (rOuter + rInner) / 2 - rOuter * 0.06;

  const perSlice = 360 / SALIHUB_GAMES.length;
  const sliceOffset = -perSlice / 2;

  const selectedGame = useMemo(
    () => SALIHUB_GAMES.find((g) => g.slug === selectedSlug) ?? null,
    [selectedSlug],
  );

  // Tapping a slice ALWAYS surfaces its descriptor. Routing /
  // opening is handled by the picks row + the descriptor CTA so a
  // writer can read before committing.
  const handleSlicePress = useCallback((g: SaliGame) => {
    setSelectedSlug((prev) => (prev === g.slug ? null : g.slug));
  }, []);

  const handleCloseDescriptor = useCallback(() => {
    setSelectedSlug(null);
  }, []);

  // Open an already-picked game. Picked = permanent, so this is
  // the only Play entry from this screen.
  const openPickedGame = useCallback((slug: string) => {
    router.push(`/salihub/${slug}` as any);
  }, []);

  // Locking a pick is permanent. Confirm with the writer before
  // committing, then write to AsyncStorage via the picks hook.
  const confirmLockIn = useCallback(
    (g: SaliGame) => {
      Alert.alert(
        "Lock in this pick?",
        `Add "${g.title}" as pick #${picksApi.picks.length + 1} of ${picksApi.slotCount}. Once locked, this choice is permanent — you can't swap it later.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Lock in",
            style: "default",
            onPress: () => {
              picksApi.lockIn(g.slug);
              setSelectedSlug(null);
            },
          },
        ],
      );
    },
    [picksApi],
  );

  // When a writer taps an empty slot while a slice is selected,
  // route through the confirm flow. Taps on filled slots just open
  // that game.
  const handleSlotPress = useCallback(
    (slotIndex: number) => {
      const filledSlug = picksApi.picks[slotIndex];
      if (filledSlug) {
        openPickedGame(filledSlug);
        return;
      }
      if (!selectedGame) {
        Alert.alert(
          "Pick a slice first",
          "Tap any slice on the wheel to see its description, then come back here to lock it into this slot.",
        );
        return;
      }
      if (!isUnlocked(selectedGame)) {
        Alert.alert(
          "Locked tier",
          `"${selectedGame.title}" opens at ${tierLabel(selectedGame.tier)}. Upgrade to unlock, then come back to pick it.`,
        );
        return;
      }
      if (picksApi.isPicked(selectedGame.slug)) {
        Alert.alert(
          "Already picked",
          `"${selectedGame.title}" is already locked into one of your slots.`,
        );
        return;
      }
      confirmLockIn(selectedGame);
    },
    [picksApi, selectedGame, isUnlocked, openPickedGame, confirmLockIn],
  );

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
        {/* Hero copy — fresh marketing line the user authored. */}
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>DOWNTIME · DOODLES</Text>
          <Text style={styles.title}>Seven games, one per letter</Text>
          <Text style={styles.subtitle}>
            A pocket of low-stakes play for the gaps between
            paragraphs. Click on a pie slice for a description, then
            select the 2 actual tabs below it for the doodles that
            you want to permanently choose as your first 2 games
            (Blueprint), or the next level games (opening at 1 more
            for each current level of Author, Studio, and Carpet),
            depending on your level or tier.
          </Text>
        </View>

        {/* Pie wheel + top-right descriptor popup */}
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
                const picked = picksApi.isPicked(g.slug);
                const isSelected = selectedSlug === g.slug;
                const start = sliceOffset + i * perSlice;
                const end = start + perSlice;
                const mid = start + perSlice / 2;
                const d = slicePath(cx, cy, rOuter, rInner, start, end);
                const labelP = polar(cx, cy, rLabel, mid);
                const glyphP = polar(cx, cy, rGlyph, mid);
                const letterP = polar(cx, cy, rOuter * 0.88, mid);
                return (
                  <G key={g.slug}>
                    <Path
                      d={d}
                      fill={unlocked ? g.accent : colors.border}
                      fillOpacity={
                        isSelected
                          ? 1
                          : picked
                            ? 1
                            : unlocked
                              ? 0.95
                              : 0.4
                      }
                      stroke={isSelected ? colors.brandPrimary : colors.surface}
                      strokeWidth={isSelected ? 4 : 2}
                      {...(Platform.OS !== "web"
                        ? { onPress: () => handleSlicePress(g) }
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
                    {/* Theme glyph mid-radius */}
                    <SvgText
                      x={glyphP.x}
                      y={glyphP.y + (pieSize * 0.045) / 2}
                      fill={unlocked ? "#fff" : colors.muted}
                      fillOpacity={unlocked ? 0.75 : 0.6}
                      fontSize={pieSize * 0.045}
                      fontWeight="700"
                      textAnchor="middle"
                      pointerEvents="none"
                    >
                      {g.glyph}
                    </SvgText>
                    {/* Title label */}
                    <SvgText
                      x={labelP.x}
                      y={labelP.y + (pieSize * 0.028) / 2}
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

            {/* Web tap overlay — react-native-svg Path onPress isn't
                wired to DOM events on web. */}
            {Platform.OS === "web"
              ? SALIHUB_GAMES.map((g, i) => {
                  const start = sliceOffset + i * perSlice;
                  const mid = start + perSlice / 2;
                  const hitP = polar(cx, cy, (rOuter + rInner) / 2, mid);
                  const hitSize = Math.min(72, pieSize * 0.22);
                  const unlocked = isUnlocked(g);
                  return (
                    <TouchableOpacity
                      key={`tap-${g.slug}`}
                      accessibilityLabel={`${g.title} — ${
                        unlocked ? "open descriptor" : "locked descriptor"
                      }`}
                      testID={`salihub-slice-tap-${g.slug}`}
                      onPress={() => handleSlicePress(g)}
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

            {/* Top-right descriptor popup — anchored inside the
                wheel bounds so it visually rides the pie's corner.
                We cap its width so it never overflows the wheel. */}
            {selectedGame ? (
              <DescriptorCard
                game={selectedGame}
                unlocked={isUnlocked(selectedGame)}
                picked={picksApi.isPicked(selectedGame.slug)}
                canPick={picksApi.canPick(selectedGame.slug)}
                pieSize={pieSize}
                onClose={handleCloseDescriptor}
                onOpen={() => openPickedGame(selectedGame.slug)}
                onLockIn={() => confirmLockIn(selectedGame)}
                onViewVersions={() => router.push("/versions" as any)}
              />
            ) : null}
          </View>
        </View>

        {/* Pick slots row — N slots = 2 + tierRank. Filled slots
            open the game on tap; empty slots complete the pick
            flow when a slice is currently selected. */}
        <View style={styles.slotsWrap} testID="salihub-slots">
          <View style={styles.slotsHeaderRow}>
            <Text style={styles.slotsHeader}>
              Your picks · {picksApi.picks.length} / {picksApi.slotCount}
            </Text>
            <Text style={styles.slotsHint}>
              {picksApi.picks.length >= picksApi.slotCount
                ? "All slots locked in — tap a slot to play."
                : selectedGame
                  ? `Tap an empty slot to lock in "${selectedGame.title}".`
                  : "Tap a pie slice, then tap a slot."}
            </Text>
          </View>

          <View style={styles.slotsRow}>
            {Array.from({ length: picksApi.slotCount }).map((_, idx) => {
              const filledSlug = picksApi.picks[idx];
              const filledGame = filledSlug
                ? SALIHUB_GAMES.find((g) => g.slug === filledSlug) ?? null
                : null;
              return (
                <PickSlot
                  key={`slot-${idx}`}
                  index={idx}
                  game={filledGame}
                  armedForSlice={
                    !filledGame &&
                    selectedGame != null &&
                    isUnlocked(selectedGame) &&
                    !picksApi.isPicked(selectedGame.slug) &&
                    picksApi.picks.length < picksApi.slotCount
                  }
                  onPress={() => handleSlotPress(idx)}
                />
              );
            })}
          </View>

          {/* Future tier preview — if more slots will open at higher
              tiers, show a tiny row of ghost chips so the writer
              knows how far this wheel can grow. */}
          {picksApi.slotCount < SALIHUB_GAMES.length ? (
            <View style={styles.futureRow}>
              {Array.from({
                length: SALIHUB_GAMES.length - picksApi.slotCount,
              }).map((_, i) => (
                <View key={`ghost-${i}`} style={styles.futureGhost}>
                  <Feather name="lock" size={10} color={colors.muted} />
                </View>
              ))}
              <Text style={styles.futureHint}>
                +1 slot opens at each paid tier
              </Text>
            </View>
          ) : null}
        </View>

        {/* Legend / tier chips row */}
        <View style={styles.legend} testID="salihub-legend">
          {SALIHUB_GAMES.map((g) => {
            const unlocked = isUnlocked(g);
            const picked = picksApi.isPicked(g.slug);
            return (
              <View
                key={g.slug}
                style={[
                  styles.legendChip,
                  {
                    borderColor: unlocked ? g.accent : colors.border,
                    backgroundColor: picked ? g.accentSoft : colors.surface,
                  },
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
                    {
                      color: picked
                        ? g.accent
                        : unlocked
                          ? colors.onSurface
                          : colors.muted,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {g.title}
                </Text>
                <Feather
                  name={picked ? "check-circle" : unlocked ? "unlock" : "lock"}
                  size={10}
                  color={picked ? g.accent : unlocked ? g.accent : colors.muted}
                />
              </View>
            );
          })}
        </View>

        <View style={styles.footerCopy}>
          <Text style={styles.footerText}>
            Picks are permanent. Pick carefully — each locked slot
            stays yours for the life of the app. Upgrading your tier
            opens a brand-new slot on top of the ones you already own.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// -----------------------------------------------------------------
// Descriptor popup — anchors to the top-right of the wheel bounds.
// Two taps dismiss it: the ✕ or the slice that opened it.
// -----------------------------------------------------------------
type DescriptorCardProps = {
  game: SaliGame;
  unlocked: boolean;
  picked: boolean;
  canPick: boolean;
  pieSize: number;
  onClose: () => void;
  onOpen: () => void;
  onLockIn: () => void;
  onViewVersions: () => void;
};

function DescriptorCard({
  game,
  unlocked,
  picked,
  canPick,
  pieSize,
  onClose,
  onOpen,
  onLockIn,
  onViewVersions,
}: DescriptorCardProps) {
  // Card width tuned to feel attached to the wheel without
  // overflowing it horizontally. On small phones the pie itself
  // is ~260pt wide so we cap the card at 180pt.
  const cardWidth = Math.min(200, Math.max(160, pieSize * 0.55));

  // Pick the right CTA for the current state — one button only to
  // keep the compact card from looking crowded.
  let cta: { label: string; onPress: () => void; icon: string } | null = null;
  if (!unlocked) {
    cta = { label: `Unlock ${tierLabel(game.tier)}`, onPress: onViewVersions, icon: "lock" };
  } else if (picked) {
    cta = { label: "Play", onPress: onOpen, icon: "play" };
  } else if (canPick) {
    cta = { label: "Lock into a slot", onPress: onLockIn, icon: "bookmark" };
  }
  // If writer's slots are full but this unlocked slice isn't
  // picked, no CTA — card is informational only.

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.descriptorAnchor,
        { width: cardWidth },
      ]}
      testID={`salihub-descriptor-${game.slug}`}
    >
      <View style={[styles.descriptorCard, { borderColor: game.accent }]}>
        <View style={[styles.descriptorHeader, { backgroundColor: game.accent }]}>
          <Text style={styles.descriptorLetter}>{game.letter}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.descriptorTitle} numberOfLines={1}>
              {game.title}
            </Text>
            <Text style={styles.descriptorTagline} numberOfLines={1}>
              {game.tagline}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.descriptorClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Close descriptor"
            testID="salihub-descriptor-close"
          >
            <Feather name="x" size={14} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.descriptorBody}>
          <View style={styles.descriptorMetaRow}>
            <View style={[styles.descriptorTierChip, { borderColor: game.accent }]}>
              <Text style={[styles.descriptorTierText, { color: game.accent }]}>
                {tierLabel(game.tier)}
              </Text>
            </View>
            {picked ? (
              <View style={styles.descriptorPickedChip}>
                <Feather name="check-circle" size={10} color={colors.success} />
                <Text style={styles.descriptorPickedText}>Picked</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.descriptorHero} numberOfLines={5}>
            {game.hero}
          </Text>

          {cta ? (
            <Pressable
              onPress={cta.onPress}
              style={({ pressed }) => [
                styles.descriptorCta,
                { backgroundColor: game.accent, opacity: pressed ? 0.8 : 1 },
              ]}
              testID="salihub-descriptor-cta"
            >
              <Feather name={cta.icon as any} size={12} color="#fff" />
              <Text style={styles.descriptorCtaText}>{cta.label}</Text>
            </Pressable>
          ) : (
            <Text style={styles.descriptorInfoLine}>
              All your pick slots are full.
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

// -----------------------------------------------------------------
// Pick slot tab — filled slots play; empty slots lock-in on tap.
// -----------------------------------------------------------------
type PickSlotProps = {
  index: number;
  game: SaliGame | null;
  armedForSlice: boolean;
  onPress: () => void;
};

function PickSlot({ index, game, armedForSlice, onPress }: PickSlotProps) {
  if (game) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.slot,
          styles.slotFilled,
          {
            borderColor: game.accent,
            backgroundColor: game.accentSoft,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
        testID={`salihub-slot-${index}`}
        accessibilityLabel={`Slot ${index + 1}: ${game.title}, tap to play`}
      >
        <Text style={[styles.slotNumber, { color: game.accent }]}>
          #{index + 1}
        </Text>
        <Text style={[styles.slotLetter, { color: game.accent }]}>
          {game.letter}
        </Text>
        <Text
          style={[styles.slotTitle, { color: game.accent }]}
          numberOfLines={1}
        >
          {game.title}
        </Text>
        <View style={styles.slotPlayBadge}>
          <Feather name="play" size={10} color={game.accent} />
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.slot,
        styles.slotEmpty,
        armedForSlice && styles.slotArmed,
        { opacity: pressed ? 0.8 : 1 },
      ]}
      testID={`salihub-slot-${index}`}
      accessibilityLabel={`Slot ${index + 1}, empty`}
    >
      <Text style={styles.slotNumber}>#{index + 1}</Text>
      <Feather
        name={armedForSlice ? "plus-circle" : "circle"}
        size={18}
        color={armedForSlice ? colors.brandPrimary : colors.muted}
      />
      <Text
        style={[
          styles.slotTitle,
          { color: armedForSlice ? colors.brandPrimary : colors.muted },
        ]}
        numberOfLines={1}
      >
        {armedForSlice ? "Tap to lock" : "Empty"}
      </Text>
    </Pressable>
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

  // Descriptor popup — anchored at top-right of the wheel box.
  descriptorAnchor: {
    position: "absolute",
    top: -4,
    right: -4,
    zIndex: 10,
  },
  descriptorCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 2,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  descriptorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  descriptorLetter: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "900",
    width: 22,
    textAlign: "center",
  },
  descriptorTitle: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },
  descriptorTagline: {
    color: "#fff",
    opacity: 0.85,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1,
  },
  descriptorClose: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  descriptorBody: {
    padding: 10,
    gap: 8,
  },
  descriptorMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  descriptorTierChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  descriptorTierText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  descriptorPickedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
  },
  descriptorPickedText: {
    color: colors.success,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  descriptorHero: {
    color: colors.onSurface,
    fontSize: 11,
    lineHeight: 15,
  },
  descriptorCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  descriptorCtaText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  descriptorInfoLine: {
    color: colors.muted,
    fontSize: 10,
    fontStyle: "italic",
    textAlign: "center",
  },

  // Pick slots row.
  slotsWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
    gap: 8,
  },
  slotsHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingHorizontal: 4,
  },
  slotsHeader: {
    color: colors.onSurface,
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 0.2,
  },
  slotsHint: {
    color: colors.muted,
    fontSize: 11,
    maxWidth: 220,
    textAlign: "right",
  },
  slotsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slot: {
    flexGrow: 1,
    flexBasis: 90,
    minHeight: 76,
    borderRadius: 12,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  slotEmpty: {
    borderStyle: "dashed",
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  slotArmed: {
    borderStyle: "solid",
    borderColor: colors.brandPrimary,
    backgroundColor: colors.surface,
  },
  slotFilled: {
    borderStyle: "solid",
  },
  slotNumber: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    color: colors.muted,
  },
  slotLetter: {
    fontSize: 18,
    fontWeight: "900",
  },
  slotTitle: {
    fontSize: 11,
    fontWeight: "700",
    maxWidth: "100%",
  },
  slotPlayBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  futureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  futureGhost: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  futureHint: {
    marginLeft: 4,
    color: colors.muted,
    fontSize: 10,
    fontStyle: "italic",
  },

  // Legend.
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
