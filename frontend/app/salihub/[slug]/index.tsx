// SALIHUB game start screen.
// -----------------------------------------------------------------
// Every doodle has its own hero page with the story, controls copy,
// and a Play button. Right now `status: "reserved"` for every slot,
// so Play renders disabled with a "Coming soon" affordance. When the
// game surface lands we flip the game's status in the registry and
// the Play button activates automatically.

import Feather from "@react-native-vector-icons/feather";
import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { gameBySlug, SaliGame } from "@/src/games/registry";
import ShipHero from "@/src/games/space/ship-hero";
import { useEntitlements } from "@/src/lib/entitlements";
import type { Tier } from "@/src/lib/tier";
import { tierMeets } from "@/src/lib/tier";
import { colors } from "@/src/theme";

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

export default function SalihubGameScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const ent = useEntitlements();
  const game = gameBySlug(String(slug ?? ""));

  if (!game) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <Stack.Screen options={{ title: "Not found" }} />
        <View style={styles.missing}>
          <Feather name="help-circle" size={28} color={colors.muted} />
          <Text style={styles.missingTitle}>Unknown slot</Text>
          <Text style={styles.missingCopy}>
            That letter isn&apos;t on the SALIHUB roster yet.
          </Text>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.replace("/salihub" as any)}
          >
            <Feather name="chevron-left" size={14} color={colors.brandPrimary} />
            <Text style={styles.backBtnText}>Back to SALIHUB</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const unlocked =
    SHIPPING_TIERS.has(game.tier) &&
    tierMeets(ent.effectiveTier, game.tier as Tier);
  const playable = unlocked && game.status === "ready";

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: `${game.letter} · ${game.title}`,
          headerStyle: { backgroundColor: game.accentSoft },
          headerTitleStyle: { color: game.accent, fontWeight: "800" },
          headerTintColor: game.accent,
        }}
      />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={[styles.hero, { backgroundColor: game.accentSoft }]}>
          <View style={[styles.letterBadge, { backgroundColor: game.accent }]}>
            <Text style={styles.letterBadgeText}>{game.letter}</Text>
          </View>
          {game.slug === "space" ? (
            <View style={styles.shipHero}>
              <ShipHero width={260} height={150} glow />
            </View>
          ) : (
            <Text style={[styles.glyph, { color: game.accent }]}>{game.glyph}</Text>
          )}
          <Text style={[styles.title, { color: game.accent }]}>
            {game.title}
          </Text>
          <Text style={styles.tagline}>{game.tagline}</Text>
          <View style={styles.tierChip}>
            <Feather
              name={unlocked ? "unlock" : "lock"}
              size={11}
              color={unlocked ? game.accent : colors.muted}
            />
            <Text
              style={[
                styles.tierChipText,
                { color: unlocked ? game.accent : colors.muted },
              ]}
            >
              {tierLabel(game.tier)}
            </Text>
          </View>
        </View>

        {/* Hero copy */}
        <View style={styles.copyBlock}>
          <Text style={styles.copyEyebrow}>HOW IT PLAYS</Text>
          <Text style={styles.copyBody}>{game.hero}</Text>
        </View>

        {/* Play / status row */}
        <View style={styles.actionBlock}>
          {playable ? (
            <TouchableOpacity
              style={[styles.playBtn, { backgroundColor: game.accent }]}
              onPress={() => {
                // Future: route into the actual game surface under
                // /salihub/<slug>/play. For scaffold, Play is only
                // reachable when status === "ready".
                router.push(`/salihub/${game.slug}/play` as any);
              }}
              testID={`salihub-play-${game.slug}`}
            >
              <Feather name="play" size={16} color="#fff" />
              <Text style={styles.playBtnText}>Play</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.comingBlock}>
              <View style={styles.comingPill}>
                <Feather name="clock" size={12} color={colors.muted} />
                <Text style={styles.comingPillText}>
                  {unlocked ? "Coming soon" : "Locked for now"}
                </Text>
              </View>
              <Text style={styles.comingCopy}>
                {unlocked
                  ? "The hub is ready; this doodle itself is still on the designer's workbench. We'll flip the switch in a future update."
                  : `You'll find this one when you upgrade to ${tierLabel(game.tier)}.`}
              </Text>
              {/* When the slot is unlocked by tier but the game
                  surface isn't shipped yet, let the writer open the
                  MGC skeleton with a debug play area so they can
                  still play with the controls. */}
              {unlocked ? (
                <TouchableOpacity
                  onPress={() =>
                    router.push(`/salihub/${game.slug}/play` as any)
                  }
                  style={[styles.previewBtn, { borderColor: game.accent }]}
                  testID={`salihub-preview-${game.slug}`}
                >
                  <Feather name="tool" size={13} color={game.accent} />
                  <Text style={[styles.previewBtnText, { color: game.accent }]}>
                    Preview the Multi-Game Console
                  </Text>
                </TouchableOpacity>
              ) : null}
              {!unlocked ? (
                <TouchableOpacity
                  onPress={() => router.push("/versions" as any)}
                  style={[styles.upgradeBtn, { borderColor: game.accent }]}
                  testID={`salihub-upgrade-${game.slug}`}
                >
                  <Feather name="arrow-right" size={13} color={game.accent} />
                  <Text style={[styles.upgradeBtnText, { color: game.accent }]}>
                    See what {tierLabel(game.tier)} unlocks
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </View>

        {/* Back to hub */}
        <TouchableOpacity
          style={styles.backHub}
          onPress={() => router.replace("/salihub" as any)}
        >
          <Feather name="chevron-left" size={14} color={colors.brandPrimary} />
          <Text style={styles.backHubText}>Back to SALIHUB</Text>
        </TouchableOpacity>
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
    padding: 22,
    alignItems: "center",
    gap: 6,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  letterBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  letterBadgeText: {
    color: "#fff",
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  glyph: {
    fontSize: 54,
    fontWeight: "700",
    marginTop: 6,
  },
  shipHero: {
    marginTop: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginTop: 4,
  },
  tagline: {
    color: colors.muted,
    fontSize: 13,
  },
  tierChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.surface,
    marginTop: 8,
  },
  tierChipText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  copyBlock: {
    paddingHorizontal: 22,
    paddingTop: 22,
    gap: 6,
  },
  copyEyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 1.6,
    fontWeight: "800",
  },
  copyBody: {
    color: colors.onSurface,
    fontSize: 15,
    lineHeight: 22,
  },
  actionBlock: {
    paddingHorizontal: 22,
    paddingTop: 22,
  },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
  },
  playBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  comingBlock: {
    gap: 10,
  },
  comingPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  comingPillText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  comingCopy: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  upgradeBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  upgradeBtnText: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  previewBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderStyle: "dashed",
    marginTop: 4,
  },
  previewBtnText: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  backHub: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 26,
  },
  backHubText: {
    color: colors.brandPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  missing: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 30,
  },
  missingTitle: {
    color: colors.onSurface,
    fontSize: 18,
    fontWeight: "800",
  },
  missingCopy: {
    color: colors.muted,
    fontSize: 13,
    textAlign: "center",
  },
  backBtn: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
  },
  backBtnText: {
    color: colors.brandPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
});
