// SALIHUB — carousel landing screen.
// -----------------------------------------------------------------
// Horizontal gallery of the seven letter-themed doodles. Writers
// tap an unlocked tile to open its start screen; locked tiles show
// the tier chip and route to the versions / upgrade screen on tap.
//
// We keep this screen deliberately thin — it reads from
// `/src/games/registry.ts` for all copy + gating, so adding a new
// game is a registry edit, not a UI change.

import Feather from "@react-native-vector-icons/feather";
import { Stack, router } from "expo-router";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SALIHUB_GAMES, SaliGame } from "@/src/games/registry";
import { useEntitlements } from "@/src/lib/entitlements";
import type { Tier } from "@/src/lib/tier";
import { tierMeets } from "@/src/lib/tier";
import { colors } from "@/src/theme";

// Only the four currently-shipping tiers are gateable at runtime.
// Games reserved for V5 Extant / V6 Terra are *always* locked from
// the carousel's perspective until those tiers ship.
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

export default function SalihubScreen() {
  const ent = useEntitlements();

  const isUnlocked = (g: SaliGame): boolean => {
    if (!SHIPPING_TIERS.has(g.tier)) return false;
    return tierMeets(ent.effectiveTier, g.tier as Tier);
  };

  const unlockedCount = SALIHUB_GAMES.filter(isUnlocked).length;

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

      <View style={styles.hero}>
        <Text style={styles.eyebrow}>DOWNTIME · DOODLES</Text>
        <Text style={styles.title}>Seven games, one per letter</Text>
        <Text style={styles.subtitle}>
          A pocket of low-stakes play for the gaps between paragraphs.
          Two doodles open at V.1 Blueprint; each tier adds one more
          until all seven light up at V.6 Terra.
        </Text>
        <View style={styles.statusRow}>
          <Feather name="unlock" size={13} color={colors.brandPrimary} />
          <Text style={styles.statusText}>
            {unlockedCount} of {SALIHUB_GAMES.length} unlocked at your tier
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carousel}
        snapToAlignment="start"
        decelerationRate="fast"
        testID="salihub-carousel"
      >
        {SALIHUB_GAMES.map((g) => {
          const unlocked = isUnlocked(g);
          return (
            <TouchableOpacity
              key={g.slug}
              style={[
                styles.tile,
                { backgroundColor: g.accentSoft, borderColor: g.accent },
                !unlocked && styles.tileLocked,
              ]}
              activeOpacity={0.85}
              onPress={() => {
                if (unlocked) {
                  router.push(`/salihub/${g.slug}` as any);
                } else {
                  // Locked tile — route to the versions screen so the
                  // writer can see what the upgrade unlocks.
                  router.push("/versions" as any);
                }
              }}
              testID={`salihub-tile-${g.slug}`}
              accessibilityLabel={`${g.title} ${unlocked ? "— tap to open" : `— locked, unlocks at ${tierLabel(g.tier)}`}`}
            >
              <View style={[styles.letterBadge, { backgroundColor: g.accent }]}>
                <Text style={styles.letterBadgeText}>{g.letter}</Text>
              </View>
              <Text style={[styles.glyph, { color: g.accent }]}>{g.glyph}</Text>
              <Text style={[styles.tileTitle, { color: g.accent }]} numberOfLines={1}>
                {g.title}
              </Text>
              <Text style={styles.tileTagline} numberOfLines={2}>
                {g.tagline}
              </Text>
              <View style={styles.tileFooter}>
                {unlocked ? (
                  <View style={[styles.statusPill, { backgroundColor: g.accent }]}>
                    <Feather name="play" size={10} color="#fff" />
                    <Text style={styles.statusPillText}>Open</Text>
                  </View>
                ) : (
                  <View style={styles.lockedPill}>
                    <Feather name="lock" size={10} color={colors.muted} />
                    <Text style={styles.lockedPillText}>
                      {tierLabel(g.tier)}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.footerCopy}>
        <Text style={styles.footerText}>
          Each tile opens the game&apos;s own start page with its
          story and controls before you play. The hub lives here so
          you always know how many more are waiting.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const TILE_W = 220;
const TILE_H = 260;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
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
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  statusText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  carousel: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  tile: {
    width: TILE_W,
    height: TILE_H,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    justifyContent: "flex-start",
    overflow: "hidden",
  },
  tileLocked: {
    opacity: 0.55,
  },
  letterBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  letterBadgeText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  glyph: {
    marginTop: 18,
    fontSize: 42,
    fontWeight: "700",
    textAlign: "center",
  },
  tileTitle: {
    marginTop: 10,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  tileTagline: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  tileFooter: {
    marginTop: "auto",
    flexDirection: "row",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  lockedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  lockedPillText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  footerCopy: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  footerText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
});
