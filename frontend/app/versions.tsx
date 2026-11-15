// Versions — full-page tier picker. Replaces the old bottom-sheet
// paywall. Two arrival modes:
//   • firstRun=1  → part of first-launch flow: no back arrow, chosen
//                    tier proceeds to /eula?mode=gate on success.
//   • firstRun=0  → opened from Home / Settings: back arrow returns,
//                    successful purchase just pops back to caller.
//
// Layout: four tier cards (Blueprint · Author · Studio · Carpet). Tap
// one to select. The NEXT pill at the footer morphs into either
//   "Buy <Tier> · $x.xx"  (if not owned)
//   "Continue with <Tier>" (if already owned, e.g. first-run w/ Blueprint)
// and is disabled until a tier is selected.

import Feather from "@react-native-vector-icons/feather";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useT } from "@/src/i18n";

import { iap, TIER_INFO, type Tier } from "@/src/lib/iap";
import {
  FEATURE_LABEL,
  useEntitlements,
  type FeatureKey,
} from "@/src/lib/entitlements";
import { TIER_ORDER, tierRank, tierVersion } from "@/src/lib/tier";
import { colors, TIER_PALETTES } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

// ─────────────────────────────────────────────────────────────────────
// COPY MAPS (mirrored from the retired bottom-sheet paywall so the
// tier bullets and templates line up with what was already shipped).
// ─────────────────────────────────────────────────────────────────────

const TIER_FEATURES: Partial<Record<Tier, FeatureKey[]>> = {
  author: [
    "spellcheck_author",
    "themes_author",
    "app_lock",
    "sepia_theme",
    "tables",
    "rtf",
    "expanded_fonts",
    "templates_author",
    "multilingual_ui",
    "user_templates",
  ],
  studio: [
    "spellcheck_studio",
    "themes_studio",
    "focus_theme",
    "distraction_timer",
    "snippet_presets",
    "recovery_code",
    "cover_presets_device",
    "docx_import",
    "templates_studio",
    "print_ready_pdf",
    "version_history_studio",
  ],
  carpet: [
    "spellcheck_carpet",
    "themes_carpet",
    "auto_lock",
    "locked_recents_mask",
    "cover_preset_backup",
    "custom_font_upload",
    "templates_carpet",
    "advanced_snippets",
    "handwriting",
    "version_history_carpet",
  ],
};

const TIER_TAGLINE: Record<Tier, string> = {
  blueprint: "English writer's kit. Paper theme, custom sizing, offline.",
  author: "Adds French/Spanish/Portuguese, app lock, tables & user templates.",
  studio: "Adds Russian/Hindi, .docx import, print-ready PDF, 3 more themes.",
  carpet: "Adds German/Chinese, auto-lock, handwriting, custom fonts.",
};

// Plain-text bullets for every tier — the Blueprint card spells out
// the baseline, and the paid tiers describe what each version *adds*
// on top (same "+N" style used by the templates library bullets).
const TIER_BASELINE_BULLETS: Partial<Record<Tier, string[]>> = {
  blueprint: [
    "English spellcheck (offline)",
    "30 open-source fonts",
    "Paper theme + custom page sizing",
    "10 free Cover Options (portrait & landscape)",
    "5 Monogram Paper Motifs included",
    "7 starter templates included",
    "Full catalog previews available in Settings → Preview Gallery",
  ],
  author: [
    "+8 Covers (18 total) — a signature cover for every theme",
    "+5 Monogram Paper Motifs (10 total)",
  ],
  studio: [
    "+8 Covers (26 total) — the Studio palette drop",
    "+5 Monogram Paper Motifs (15 total)",
  ],
  carpet: [
    "+8 Covers (34 total) — unlocks every shipping cover",
    "+5 Monogram Paper Motifs (20 total) — complete motif set",
  ],
};

const TIER_TEMPLATES: Record<Tier, string[]> = {
  blueprint: [
    "Freestyle Document",
    "Meeting Agenda",
    "Memo",
    // The Order Form / Purchase Order and Time Sheet entries are
    // hand-offs to GCA's sister apps; the "(*alternate*)" marker
    // matches the label on the Home template list.
    "Order Form / Purchase Order (*alternate*)",
    "Time Sheet (*alternate*)",
    "Resume",
    "Grant or Funding Application",
  ],
  author: [
    "Daily & Weekly Task Planner",
    "Meeting Minutes",
    "Cover Letter",
    "Project Risk Register",
  ],
  studio: [
    "Daily/Weekly Meal Planner",
    "Business Case with Executive Summary",
    "Behavioural Interview Questions",
    "Online Community Code of Conduct",
  ],
  carpet: [
    "Corporate Crisis Management: A Checklist",
    "Board Resolution",
    "Employee Onboarding Checklist",
    "Project Organization, Provisioning, and Sequencing Checklist",
  ],
};

export default function VersionsScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const ent = useEntitlements();
  const params = useLocalSearchParams<{ firstRun?: string }>();
  const isFirstRun = params?.firstRun === "1";

  // Default selection = the tier the user would most likely want:
  //   • First run  → Blueprint (starter)
  //   • Otherwise  → the tier they already own, so "Continue" is one tap.
  const initialSelection: Tier = isFirstRun ? "blueprint" : ent.tier;
  const [selected, setSelected] = useState<Tier | null>(initialSelection);
  const [busy, setBusy] = useState(false);
  // "What does Restore Purchases do?" — small explainer popover
  // written for non-technical writers. Apple/Google require the
  // Restore button on every IAP app but almost no writer knows why
  // it's there, so this info tap sets expectations before they
  // trigger a real receipt refresh.
  const [restoreInfoOpen, setRestoreInfoOpen] = useState(false);

  const ownedTier = ent.tier;
  const selectionOwned = useMemo(
    () => (selected ? tierRank(ownedTier) >= tierRank(selected) : false),
    [selected, ownedTier],
  );

  const proceed = useCallback(async () => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      if (selectionOwned) {
        // Already own it — no purchase needed. First-run flow moves
        // on to the EULA gate; returning users just close.
        if (isFirstRun) {
          router.replace({ pathname: "/eula", params: { mode: "gate" } });
        } else {
          router.back();
        }
        return;
      }
      const r = await iap.purchaseTier(selected);
      if (!r.ok) {
        Alert.alert("Purchase failed", r.reason ?? "Please try again.");
        return;
      }
      Alert.alert("Unlocked", `${TIER_INFO[selected].name} is now active.`);
      if (isFirstRun) {
        router.replace({ pathname: "/eula", params: { mode: "gate" } });
      } else {
        router.back();
      }
    } finally {
      setBusy(false);
    }
  }, [selected, selectionOwned, isFirstRun, busy]);

  const restore = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await iap.restorePurchases();
      Alert.alert(
        "Restored",
        r.tier === "blueprint"
          ? "No previous purchases were found on this account."
          : `Restored ${TIER_INFO[r.tier].name}.`,
      );
      if (r.tier !== "blueprint" && isFirstRun) {
        // Restored a real purchase during first run — carry on to EULA.
        router.replace({ pathname: "/eula", params: { mode: "gate" } });
      }
    } finally {
      setBusy(false);
    }
  }, [busy, isFirstRun]);

  const back = () => {
    if (isFirstRun) {
      // In first-run, back returns to /start (writer chose to look
      // through again). Never let them slip into /(tabs) without
      // picking a version.
      router.replace("/start");
    } else {
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)");
    }
  };

  const ctaLabel = (() => {
    if (!selected) return "Pick a version to continue";
    const tierName = TIER_INFO[selected].name;
    if (selectionOwned) return `Continue with ${tierName}`;
    const price = TIER_INFO[selected].priceUSD?.toFixed(2) ?? "";
    return `Buy ${tierName} · $${price}`;
  })();

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
      testID="versions-screen"
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={back}
          hitSlop={12}
          style={styles.headerBtn}
          testID="versions-back"
        >
          <Feather
            name={isFirstRun ? "arrow-left" : "x"}
            size={22}
            color={colors.onSurface}
          />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
      </View>

      <View style={styles.introBlock}>
        <Text style={styles.eyebrow}>
          {isFirstRun
            ? t("versions.eyebrowFirstRun")
            : t("versions.eyebrow")}
        </Text>
        <Text style={styles.title}>
          {isFirstRun ? t("versions.titleFirstRun") : t("versions.title")}
        </Text>
        <Text style={styles.subtitle}>
          {isFirstRun
            ? "Each version is a one-time payment — no subscriptions, ever. You can upgrade later from Home › Versions."
            : `You're on ${TIER_INFO[ent.tier].name} (${tierVersion(ent.tier)}). Tap a card to compare or upgrade.`}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
      >
        {TIER_ORDER.map((tier) => {
          const owned = tierRank(ownedTier) >= tierRank(tier);
          const isSelected = selected === tier;
          const bullets = TIER_FEATURES[tier] ?? [];
          const baseline = TIER_BASELINE_BULLETS[tier] ?? [];
          const templates = TIER_TEMPLATES[tier] ?? [];
          const version = tierVersion(tier);
          const price = TIER_INFO[tier].priceUSD?.toFixed(2) ?? "";
          // Per-tier palette drives every accent on this card — the
          // version chip fill, the selection border, the bullet ticks,
          // the price colour, and the "templates included" eyebrow.
          // Match to the tinting the writer sees inside the tabs once
          // they've bought this version.
          const palette = TIER_PALETTES[tier];
          return (
            <TouchableOpacity
              key={tier}
              activeOpacity={0.85}
              onPress={() => setSelected(tier)}
              style={[
                styles.card,
                isSelected && styles.cardSelected,
                isSelected && { borderColor: palette.brandPrimary },
                { backgroundColor: isSelected ? palette.brandTertiary : "rgba(255,255,255,0.55)" },
              ]}
              testID={`versions-card-${tier}`}
            >
              <View style={styles.cardHead}>
                <View style={{ flex: 1 }}>
                  <View style={styles.cardNameRow}>
                    <Text style={styles.cardName}>{TIER_INFO[tier].name}</Text>
                    <View
                      style={[
                        styles.versionChip,
                        { backgroundColor: palette.brandTertiary },
                      ]}
                    >
                      <Text
                        style={[
                          styles.versionChipText,
                          { color: palette.onBrandTertiary },
                        ]}
                      >
                        {version}
                      </Text>
                    </View>
                    {tier === "blueprint" ? (
                      <View style={styles.starterChip}>
                        <Text style={styles.starterChipText}>STARTER</Text>
                      </View>
                    ) : null}
                    {owned ? (
                      <View style={styles.ownedChip}>
                        <Feather name="check" size={9} color={colors.onSuccess} />
                        <Text style={styles.ownedChipText}>OWNED</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.tagline}>{TIER_TAGLINE[tier]}</Text>
                </View>
                <View style={styles.priceBox}>
                  <Text
                    style={[styles.priceMain, { color: palette.brandPrimary }]}
                  >
                    ${price}
                  </Text>
                  <Text style={styles.priceHint}>one-time</Text>
                </View>
              </View>

              {baseline.length > 0 ? (
                <View style={styles.bulletBox}>
                  {baseline.map((b) => {
                    // Special-case the Preview Gallery bullet: tap the
                    // "Preview Gallery" words to jump straight into the
                    // version-grouped gallery (opens with Blueprint
                    // highlighted because this bullet lives on the
                    // Blueprint card).
                    const previewLink = b.includes("Preview Gallery");
                    if (previewLink) {
                      const [prefix] = b.split("Preview Gallery");
                      return (
                        <View key={b} style={styles.bulletRow}>
                          <Feather
                            name="check"
                            size={13}
                            color={palette.brandPrimary}
                          />
                          <Text style={styles.bulletText}>
                            {prefix}
                            <Text
                              style={[
                                styles.bulletLink,
                                { color: palette.brandPrimary },
                              ]}
                              onPress={() =>
                                router.push(
                                  `/preview-gallery?from=versions` as any,
                                )
                              }
                              testID={`versions-${tier}-open-gallery`}
                            >
                              Preview Gallery
                            </Text>
                          </Text>
                        </View>
                      );
                    }
                    return (
                      <View key={b} style={styles.bulletRow}>
                        <Feather
                          name="check"
                          size={13}
                          color={palette.brandPrimary}
                        />
                        <Text style={styles.bulletText}>{b}</Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {bullets.length > 0 ? (
                <View style={styles.bulletBox}>
                  {bullets.map((f) => (
                    <View key={f} style={styles.bulletRow}>
                      <Feather
                        name="check"
                        size={13}
                        color={palette.brandPrimary}
                      />
                      <Text style={styles.bulletText}>{FEATURE_LABEL[f]}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {templates.length > 0 ? (
                <View style={styles.templatesBox}>
                  <Text
                    style={[
                      styles.templatesLabel,
                      { color: palette.brandPrimary },
                    ]}
                  >
                    {tier === "blueprint"
                      ? `TEMPLATES INCLUDED IN ${version.toUpperCase()}`
                      : `NEW TEMPLATES IN ${version.toUpperCase()}`}
                  </Text>
                  {templates.map((name) => (
                    <View key={name} style={styles.templateRow}>
                      <Feather
                        name={owned ? "check-circle" : "lock"}
                        size={11}
                        color={owned ? palette.brandPrimary : colors.muted}
                      />
                      <Text style={styles.templateText}>{name}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}

        <View style={styles.restoreRow}>
          <TouchableOpacity
            onPress={restore}
            style={styles.restoreBtn}
            disabled={busy}
            testID="versions-restore"
          >
            <Feather name="refresh-cw" size={12} color={colors.brandPrimary} />
            <Text style={styles.restoreBtnText}>{t("versions.restoreCta")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setRestoreInfoOpen(true)}
            style={styles.restoreInfoBtn}
            hitSlop={10}
            accessibilityLabel="What does Restore Purchases do?"
            testID="versions-restore-info"
          >
            <Feather
              name="help-circle"
              size={16}
              color={colors.brandPrimary}
            />
          </TouchableOpacity>
        </View>
        <Text style={styles.footNote}>
          One-time payments · No subscriptions · No refunds
        </Text>
      </ScrollView>

      <View style={styles.footerBar}>
        <TouchableOpacity
          style={[
            styles.ctaPill,
            (!selected || busy) && styles.ctaPillDisabled,
            // Tint the CTA to match the selected tier — reinforces
            // "you're about to buy THIS version" visually.
            selected && !busy
              ? { backgroundColor: TIER_PALETTES[selected].brandPrimary }
              : null,
          ]}
          disabled={!selected || busy}
          onPress={proceed}
          testID="versions-cta"
        >
          {busy ? (
            <ActivityIndicator color={colors.onBrandPrimary} />
          ) : (
            <>
              <Feather
                name={
                  !selected
                    ? "chevrons-right"
                    : selectionOwned
                      ? "arrow-right"
                      : "shopping-cart"
                }
                size={15}
                color={
                  !selected ? colors.muted : colors.onBrandPrimary
                }
              />
              <Text
                style={[
                  styles.ctaPillText,
                  !selected && styles.ctaPillTextDisabled,
                ]}
              >
                {ctaLabel}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Info popover — explains Restore Purchases in plain English.
          Kept as a centered card (not a bottom sheet) so it feels
          like a tooltip rather than another buy step. */}
      <Modal
        visible={restoreInfoOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRestoreInfoOpen(false)}
      >
        <Pressable
          style={infoStyles.backdrop}
          onPress={() => setRestoreInfoOpen(false)}
          testID="restore-info-backdrop"
        >
          <Pressable style={infoStyles.card} onPress={() => {}}>
            <View style={infoStyles.iconWrap}>
              <Feather
                name="help-circle"
                size={22}
                color={colors.brandPrimary}
              />
            </View>
            <Text style={infoStyles.title}>{t("versions.restoreExplainerTitle")}</Text>
            <Text style={infoStyles.body}>
              Restore Purchases asks the App Store or Google Play
              whether your Apple ID or Google Account has already paid
              for MEE somewhere before — on an old phone, a
              factory-reset device, or a re-install. If it finds a
              receipt, your version unlocks again at no extra cost.
            </Text>
            <View style={infoStyles.bulletRow}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={infoStyles.bulletText}>
                Free to tap — never charges you again
              </Text>
            </View>
            <View style={infoStyles.bulletRow}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={infoStyles.bulletText}>
                Signed in with the same store account? You’re covered.
              </Text>
            </View>
            <View style={infoStyles.bulletRow}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={infoStyles.bulletText}>
                Nothing to restore? You’ll just see a &ldquo;no
                purchases found&rdquo; note — safe to try.
              </Text>
            </View>
            <TouchableOpacity
              style={infoStyles.gotIt}
              onPress={() => setRestoreInfoOpen(false)}
              testID="restore-info-close"
            >
              <Text style={infoStyles.gotItText}>{t("versions.restoreExplainerOk")}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: "#FBF6E9",
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 4,
  },
  headerBtn: {
    padding: 6,
    marginLeft: -6,
  },
  introBlock: {
    marginBottom: 12,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "800",
    marginBottom: 4,
  },
  title: {
    color: colors.onSurface,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 4,
    paddingBottom: 20,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  cardSelected: {
    borderColor: colors.brandPrimary,
    borderWidth: 2,
    backgroundColor: "rgba(255,255,255,0.85)",
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  cardNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  cardName: {
    color: colors.onSurface,
    fontSize: 18,
    fontWeight: "700",
  },
  versionChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
  },
  versionChipText: {
    color: colors.onBrandTertiary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  starterChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  starterChipText: {
    color: colors.onSuccess,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  ownedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  ownedChipText: {
    color: colors.onSuccess,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  tagline: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  priceBox: {
    alignItems: "flex-end",
  },
  priceMain: {
    color: colors.onSurface,
    fontSize: 22,
    fontWeight: "700",
  },
  priceHint: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 1,
  },
  bulletBox: {
    marginTop: 10,
    gap: 6,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bulletText: {
    color: colors.onSurfaceSecondary,
    fontSize: 13,
    flex: 1,
    flexWrap: "wrap",
  },
  bulletLink: {
    fontSize: 13,
    fontWeight: "900",
    textDecorationLine: "underline",
  },
  templatesBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
    gap: 4,
  },
  templatesLabel: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "700",
    marginBottom: 4,
  },
  templateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  templateText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    flex: 1,
    flexWrap: "wrap",
  },
  restoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    marginTop: 8,
  },
  restoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  restoreBtnText: {
    color: colors.brandPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  restoreInfoBtn: {
    padding: 6,
  },
  footNote: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 4,
  },
  footerBar: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  ctaPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  ctaPillDisabled: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ctaPillText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  ctaPillTextDisabled: {
    color: colors.muted,
  },
});


const infoStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 22,
    alignItems: "stretch",
    gap: 8,
  },
  iconWrap: {
    alignSelf: "center",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  title: {
    color: colors.onSurface,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  body: {
    color: colors.onSurface,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 6,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingVertical: 3,
  },
  bulletText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
    flexWrap: "wrap",
  },
  gotIt: {
    marginTop: 14,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
  },
  gotItText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
});
