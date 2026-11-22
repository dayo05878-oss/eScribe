// SALIHUB game start screen.
// -----------------------------------------------------------------
// Every doodle has its own hero page with the story, controls copy,
// and a Play button. Right now `status: "reserved"` for every slot,
// so Play renders disabled with a "Coming soon" affordance. When the
// game surface lands we flip the game's status in the registry and
// the Play button activates automatically.

import Feather from "@react-native-vector-icons/feather";
import { Stack, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { gameBySlug, SaliGame } from "@/src/games/registry";
import ShipLaunchpad from "@/src/games/space/ship-launchpad";
import JetHero from "@/src/games/air/jet-hero";
import RacecarHero from "@/src/games/land/racecar-hero";
import SubmersibleHero from "@/src/games/innards/submersible-hero";
import BoatHero from "@/src/games/high-seas/boat-hero";
import SubHeroExterior from "@/src/games/underwater/sub-hero-exterior";
import BabyHero from "@/src/games/bonus/baby-hero";
import { getRuns, type SpaceRun } from "@/src/games/space/highscores";
import { getRuns as getAirRuns, type AirRun } from "@/src/games/air/highscores";
import { getRuns as getLandRuns, type LandRun } from "@/src/games/land/highscores";
import {
  getRuns as getInnardsRuns,
  type InnardsRun,
} from "@/src/games/innards/highscores";
import {
  getRuns as getHighSeasRuns,
  type SeaRun as HighSeasRun,
} from "@/src/games/high-seas/highscores";
import {
  getRuns as getUnderwaterRuns,
  type UWRun,
} from "@/src/games/underwater/highscores";
import {
  getRuns as getBonusRuns,
  type BBGRun,
} from "@/src/games/bonus/highscores";
import ForgivenessToggle from "@/src/components/forgiveness-toggle";
import { useT } from "@/src/i18n";
import { useEntitlements } from "@/src/lib/entitlements";
import { useForgiveness } from "@/src/lib/forgiveness";
import type { Tier } from "@/src/lib/tier";
import { tierMeets } from "@/src/lib/tier";
import { colors } from "@/src/theme";

const SHIPPING_TIERS: ReadonlySet<string> = new Set([
  "blueprint",
  "author",
  "studio",
  "carpet",
  // v5 "extant" — see note in /app/salihub/[slug]/play.tsx.
  "extant",
  // v6 "terra" — preview-mode allow-through.
  "terra",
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

// Short "4h ago" / "2d ago" formatter for the best-run chip. Falls
// back to an absolute date if the run is older than a week.
function relativeDate(iso: string): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(1, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(then).toLocaleDateString();
}

export default function SalihubGameScreen() {
  const t = useT();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const ent = useEntitlements();
  const game = gameBySlug(String(slug ?? ""));

  // Per-game forgiveness setting. Writers can nudge an individual
  // game harder than the global default (or softer). Always safe
  // to call before `game` is resolved — the hook is slug-indexed.
  const forgiveness = useForgiveness(String(slug ?? ""));

  // Space + Air persist runs. We fetch the right list so the hero
  // can show a tiny Top-3 leaderboard above the Play button (and an
  // empty state before the first run). Refreshed on every screen
  // focus so a REPLAY → back navigation picks up the newly recorded
  // best without a full reload.
  type Run = { score: number; maxLevel: number; endedAt: string; reason: string };
  const [runs, setRuns] = useState<Run[] | null>(null);
  const bestRun = runs && runs.length > 0 ? runs[0] : null;
  const showScores =
    game?.slug === "space" ||
    game?.slug === "air" ||
    game?.slug === "land" ||
    game?.slug === "innards" ||
    game?.slug === "high-seas" ||
    game?.slug === "underwater" ||
    game?.slug === "bonus";
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (game?.slug === "space") {
        getRuns().then((r) => {
          if (!cancelled) setRuns(r);
        });
      } else if (game?.slug === "air") {
        getAirRuns().then((r) => {
          if (!cancelled) setRuns(r);
        });
      } else if (game?.slug === "land") {
        getLandRuns().then((r) => {
          if (!cancelled) setRuns(r);
        });
      } else if (game?.slug === "innards") {
        getInnardsRuns().then((r) => {
          if (!cancelled) setRuns(r);
        });
      } else if (game?.slug === "high-seas") {
        getHighSeasRuns().then((r) => {
          if (!cancelled) setRuns(r);
        });
      } else if (game?.slug === "underwater") {
        getUnderwaterRuns().then((r) => {
          if (!cancelled) setRuns(r);
        });
      } else if (game?.slug === "bonus") {
        getBonusRuns().then((r) => {
          if (!cancelled) setRuns(r);
        });
      } else {
        setRuns(null);
      }
      return () => {
        cancelled = true;
      };
    }, [game?.slug]),
  );

  if (!game) {
    return (
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <Stack.Screen options={{ title: t("salihubGame.unknownTitle") }} />
        <View style={styles.missing}>
          <Feather name="help-circle" size={28} color={colors.muted} />
          <Text style={styles.missingTitle}>{t("salihubGame.unknownTitle")}</Text>
          <Text style={styles.missingCopy}>
            {t("salihubGame.unknownCopy")}
          </Text>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.replace("/salihub" as any)}
          >
            <Feather name="chevron-left" size={14} color={colors.brandPrimary} />
            <Text style={styles.backBtnText}>{t("salihubGame.backToHub")}</Text>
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
              <ShipLaunchpad width={280} height={200} igniting />
            </View>
          ) : game.slug === "air" ? (
            <View style={styles.shipHero}>
              <JetHero width={280} height={180} accent={game.accent} />
            </View>
          ) : game.slug === "land" ? (
            <View style={styles.shipHero}>
              <RacecarHero width={280} height={160} accent={game.accent} />
            </View>
          ) : game.slug === "innards" ? (
            <View style={styles.shipHero}>
              <SubmersibleHero width={280} height={160} accent={game.accent} />
            </View>
          ) : game.slug === "high-seas" ? (
            <View style={styles.shipHero}>
              <BoatHero width={280} height={160} accent={game.accent} />
            </View>
          ) : game.slug === "underwater" ? (
            <View style={styles.shipHero}>
              <SubHeroExterior width={280} height={160} accent={game.accent} />
            </View>
          ) : game.slug === "bonus" ? (
            <View style={styles.shipHero}>
              <BabyHero width={280} height={160} accent={game.accent} />
            </View>
          ) : (
            <Text style={[styles.glyph, { color: game.accent }]}>{game.glyph}</Text>
          )}
          <Text style={[styles.title, { color: game.accent }]}>
            {game.title}
          </Text>
          <Text style={styles.tagline}>{t(`saliGame.${game.slug}.tagline`)}</Text>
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
          <Text style={styles.copyEyebrow}>{t("salihubGame.howItPlays")}</Text>
          <Text style={styles.copyBody}>{t(`saliGame.${game.slug}.hero`)}</Text>
        </View>

        {/* Local high scores — Space + Air both persist runs. Shows
            the writer's top three runs as a compact leaderboard, with
            an empty state so the slot never just vanishes. */}
        {showScores ? (
          <View style={styles.bestBlock}>
            <View style={styles.bestHeaderRow}>
              <Feather name="award" size={13} color={game.accent} />
              <Text style={[styles.bestLabel, { color: game.accent }]}>
                {t("salihubGame.highScores")}
              </Text>
              {bestRun ? (
                <Text style={styles.bestHeaderMeta}>
                  {t("salihubGame.bestLevel", { level: bestRun.maxLevel })}
                </Text>
              ) : null}
            </View>
            {runs && runs.length > 0 ? (
              <View style={styles.hsList}>
                {runs.slice(0, 3).map((r, i) => {
                  // User-supplied run name only exists on High Seas
                  // runs today; other games' Run types don't carry
                  // a `name` field. Narrow via a safe property read
                  // so adding names to other games later is a
                  // one-line change.
                  const runName =
                    typeof (r as { name?: unknown }).name === "string"
                      ? ((r as { name?: string }).name as string).trim()
                      : "";
                  return (
                    <View
                      key={`${r.endedAt}-${i}`}
                      style={[
                        styles.hsRow,
                        { borderColor: i === 0 ? game.accent : colors.border },
                      ]}
                    >
                      <Text
                        style={[
                          styles.hsRank,
                          i === 0 ? { color: game.accent } : null,
                        ]}
                      >
                        {i === 0 ? "★" : `#${i + 1}`}
                      </Text>
                      <View style={styles.hsMain}>
                        {runName.length > 0 ? (
                          <Text style={styles.hsName} numberOfLines={1}>
                            “{runName}”
                          </Text>
                        ) : null}
                        <Text style={styles.hsScore}>
                          {r.score.toLocaleString()}
                        </Text>
                      </View>
                      <Text style={styles.hsMeta} numberOfLines={1}>
                        L{r.maxLevel} · {relativeDate(r.endedAt)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={styles.hsEmpty}>
                {t("salihubGame.noRunsYet")}
              </Text>
            )}
          </View>
        ) : null}

        {/* Play / status row */}
        <View style={styles.actionBlock}>
          {/* Per-game forgiveness toggle — mirrors the hub-level
              dial but lets the writer tune this one game harder
              or softer. Always visible (even on "Coming soon" so
              writers can pre-set a preference). */}
          <View style={styles.forgivenessRow} testID="game-forgiveness-row">
            <View style={styles.forgivenessHeaderInline}>
              <Feather name="heart" size={11} color={game.accent} />
              <Text style={[styles.forgivenessInlineLabel, { color: game.accent }]}>
                {t("salihubGame.forgivenessFor", { title: game.title })}
              </Text>
            </View>
            <ForgivenessToggle
              mode={forgiveness.mode}
              onChange={(m) => {
                void forgiveness.setMode(m);
              }}
              accent={game.accent}
              compact
              testID={`game-forgiveness-${game.slug}`}
            />
          </View>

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
              <Text style={styles.playBtnText}>{t("salihubGame.play")}</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.comingBlock}>
              <View style={styles.comingPill}>
                <Feather name="clock" size={12} color={colors.muted} />
                <Text style={styles.comingPillText}>
                  {unlocked ? t("salihubGame.comingSoon") : t("salihubGame.lockedForNow")}
                </Text>
              </View>
              <Text style={styles.comingCopy}>
                {unlocked
                  ? t("salihubGame.unlockedNotShipped")
                  : t("salihubGame.lockedUpgradeLine", { tier: tierLabel(game.tier) })}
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
                    {t("salihubGame.previewMgc")}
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
                    {t("salihubGame.seeTierUnlocks", { tier: tierLabel(game.tier) })}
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
          <Text style={styles.backHubText}>{t("salihubGame.backToHub")}</Text>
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
  bestBlock: {
    paddingHorizontal: 22,
    paddingTop: 14,
  },
  bestHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  bestLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  bestHeaderMeta: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginLeft: "auto",
  },
  hsList: {
    gap: 6,
  },
  hsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  hsRank: {
    width: 28,
    color: colors.muted,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  hsScore: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  // Wraps a user-supplied run name over its score so the leaderboard
  // row reads as "foggy morning draft / 1,284" instead of just a
  // bare number. Flex so the meta column still right-aligns.
  hsMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: "column",
    gap: 2,
  },
  hsName: {
    color: colors.onSurface,
    fontSize: 11,
    fontWeight: "700",
    fontStyle: "italic",
    opacity: 0.85,
  },
  hsMeta: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
  },
  hsEmpty: {
    color: colors.muted,
    fontSize: 12,
    fontStyle: "italic",
    paddingVertical: 10,
  },
  actionBlock: {
    paddingHorizontal: 22,
    paddingTop: 22,
    gap: 14,
  },
  forgivenessRow: {
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  forgivenessHeaderInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  forgivenessInlineLabel: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
    textTransform: "uppercase",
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
