// Paywall screen — presented as a modal from any feature lock or from
// Settings "Upgrade" row. Shows all three paid tiers with feature
// bullets, one-time price, and a "Buy" button per tier plus a single
// "Start 10-day free trial" CTA that unlocks the next tier above the
// user's current one.

import Feather from "@react-native-vector-icons/feather";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { iap, TIER_INFO, type Tier } from "@/src/lib/iap";
import { useEntitlements, FEATURE_LABEL, type FeatureKey } from "@/src/lib/entitlements";
import { TIER_ORDER, tierRank, tierVersion } from "@/src/lib/tier";
import { makeStyles, spacing, useTheme } from "@/src/theme";

// ─────────────────────────────────────────────────────────────────────
// PAYWALL COPY MAPS
// ─────────────────────────────────────────────────────────────────────
// Each map below is Partial<Record<Tier, …>> so adding a new tier to
// TIER_ORDER doesn't break the paywall — missing entries fall back to
// safe defaults. Fill these in when v5 lands to give the new card its
// real personality (bullets + tagline + templates).

const TIER_FEATURES: Partial<Record<Tier, FeatureKey[]>> = {
  // Blueprint is the entry paid tier ($9.99) — the "starter" step
  // on the ladder. It has no gated feature keys of its own because
  // every FEATURE_TIER entry belongs to a higher tier, but we list
  // the app baseline (English spellcheck, offline, 30 fonts, paper
  // theme, custom sizing) in the paywall through TIER_BASELINE below.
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
    "cloud_sync",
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
    "docx_export",
    "templates_carpet",
    "advanced_snippets",
    "handwriting",
    "version_history_carpet",
  ],
  // extant: [ ...v5 keys... ],
};

const TIER_TAGLINE: Partial<Record<Tier, string>> = {
  blueprint: "English writer's kit. Paper theme, custom sizing, offline.",
  author: "Adds French/Spanish/Portuguese, app lock, tables & user templates.",
  studio: "Adds Russian/Hindi, cloud sync, print-ready PDF, 3 more themes.",
  carpet: "Adds German/Chinese, auto-lock, handwriting, custom fonts.",
  // extant: "…v5 tagline…",
};

// Plain-text bullet points for tiers whose "features" aren't in
// FEATURE_LABEL (i.e. Blueprint, whose bullets ARE the app baseline).
// Rendered above the FEATURE_LABEL bullets when present.
const TIER_BASELINE_BULLETS: Partial<Record<Tier, string[]>> = {
  blueprint: [
    "English spellcheck (offline)",
    "30 open-source fonts",
    "Paper theme + custom page sizing",
    "8 free Cover Options (portrait & landscape)",
    "7 starter templates included",
  ],
};

// Version tag per tier is sourced from `tier.ts` (tierVersion) so
// adding a new tier auto-versions across every screen.

// Template names bundled in each version. Blueprint (v1.00) ships with every
// install; every paid tier adds four more templates on top.
const TIER_TEMPLATES: Partial<Record<Tier, string[]>> = {
  blueprint: [
    "Freestyle Document",
    "Meeting Agenda",
    "Memo",
    "Order Form / Purchase Order Template",
    "Time Sheet Template",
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
  // extant: [ …v5 templates… ],
};

export function Paywall({
  visible,
  onClose,
  highlightTier,
  dismissible = true,
  gateHeader,
}: {
  visible: boolean;
  onClose: () => void;
  highlightTier?: Tier;
  // When `false`, the backdrop tap and X button both disappear — used
  // by the TrialGate to force a purchase / restore before continuing.
  dismissible?: boolean;
  // Optional replacement header content (eyebrow + title) for the
  // gate variant so the copy can be "Trial ended" instead of the
  // marketing "Upgrade your editor".
  gateHeader?: { eyebrow: string; title: string; hint?: string };
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const ent = useEntitlements();
  const [busyTier, setBusyTier] = useState<Tier | null>(null);

  const highlight = highlightTier ?? ent.nextTier ?? TIER_ORDER[0];

  const buy = useCallback(
    async (tier: Tier) => {
      setBusyTier(tier);
      try {
        const r = await iap.purchaseTier(tier);
        if (r.ok) {
          Alert.alert("Unlocked", `${TIER_INFO[tier].name} is now active.`);
          onClose();
        } else {
          Alert.alert("Purchase failed", r.reason ?? "Please try again.");
        }
      } finally {
        setBusyTier(null);
      }
    },
    [onClose],
  );

  const startTrial = useCallback(async () => {
    const target = ent.nextTier;
    if (!target) return;
    setBusyTier(target);
    try {
      const r = await iap.startTrial(target);
      if (r.ok) {
        Alert.alert(
          "Trial started",
          `You have 10 days of ${TIER_INFO[target].name} on the house. Enjoy!`,
        );
        onClose();
      } else if (r.reason === "already_used") {
        Alert.alert(
          "Trial already used",
          "You've already used your free trial. Purchase a tier to keep going.",
        );
      }
    } finally {
      setBusyTier(null);
    }
  }, [ent.nextTier, onClose]);

  const restore = useCallback(async () => {
    setBusyTier("blueprint");
    try {
      const r = await iap.restorePurchases();
      Alert.alert(
        "Restored",
        r.tier === "blueprint"
          ? "No previous purchases were found on this account."
          : `Restored ${TIER_INFO[r.tier].name}.`,
      );
    } finally {
      setBusyTier(null);
    }
  }, []);

  if (!visible) return null;

  return (
    <Pressable
      style={styles.backdrop}
      onPress={dismissible ? onClose : undefined}
    >
      <Pressable
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.xxl) }]}
        onPress={() => {}}
        testID="paywall"
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>
              {gateHeader?.eyebrow ?? "UNLOCK"}
            </Text>
            <Text style={styles.title}>
              {gateHeader?.title ?? "Upgrade your editor"}
            </Text>
            {gateHeader?.hint ? (
              <Text style={styles.currentBanner}>{gateHeader.hint}</Text>
            ) : null}
          </View>
          {dismissible ? (
            <TouchableOpacity onPress={onClose} hitSlop={12} testID="paywall-close">
              <Feather name="x" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: spacing.lg }}
          showsVerticalScrollIndicator
          nestedScrollEnabled
        >
          <Text style={styles.currentBanner}>
            You&apos;re on <Text style={styles.currentBannerBold}>{TIER_INFO[ent.tier].name}</Text>
            {" "}({tierVersion(ent.tier)}).
            {ent.isTrialActive ? " Trial active." : ""}
          </Text>

          {/* Ladder — iterates over ALL tiers (Blueprint through Carpet)
              so writers see the full ladder including the starter tier
              in one place, without a separate "baseline" card. Blueprint
              shows plain-text baseline bullets above its templates. */}
          {TIER_ORDER.map((tier) => {
            const owned = tierRank(ent.tier) >= tierRank(tier);
            const isHighlight = tier === highlight && !owned;
            const bullets = TIER_FEATURES[tier] ?? [];
            const baseline = TIER_BASELINE_BULLETS[tier] ?? [];
            const templates = TIER_TEMPLATES[tier] ?? [];
            const tagline = TIER_TAGLINE[tier] ?? "";
            const version = tierVersion(tier);
            return (
              <View
                key={tier}
                style={[styles.tierCard, isHighlight && styles.tierCardHighlight]}
                testID={`paywall-tier-${tier}`}
              >
                <View style={styles.tierHead}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.tierNameRow}>
                      <Text style={styles.tierName}>{TIER_INFO[tier].name}</Text>
                      <View style={styles.tierVersionChip}>
                        <Text style={styles.tierVersionChipText}>{version}</Text>
                      </View>
                      {tier === "blueprint" ? (
                        <View style={styles.starterChip}>
                          <Text style={styles.starterChipText}>STARTER</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.tierTagline}>{tagline}</Text>
                  </View>
                  <View style={styles.priceBox}>
                    <Text style={styles.priceMain}>${TIER_INFO[tier].priceUSD?.toFixed(2)}</Text>
                    <Text style={styles.priceHint}>one-time</Text>
                  </View>
                </View>

                {baseline.length > 0 ? (
                  <View style={styles.featuresBox}>
                    {baseline.map((b) => (
                      <View key={b} style={styles.featureRow}>
                        <Feather name="check" size={13} color={colors.brandPrimary} />
                        <Text style={styles.featureText}>{b}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {bullets.length > 0 ? (
                  <View style={styles.featuresBox}>
                    {bullets.map((f) => (
                      <View key={f} style={styles.featureRow}>
                        <Feather name="check" size={13} color={colors.brandPrimary} />
                        <Text style={styles.featureText}>{FEATURE_LABEL[f]}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Templates included in this version */}
                {templates.length > 0 ? (
                  <View style={styles.templatesBox}>
                    <Text style={styles.templatesLabel}>
                      {tier === "blueprint"
                        ? `TEMPLATES INCLUDED IN ${version.toUpperCase()}`
                        : `NEW TEMPLATES IN ${version.toUpperCase()}`}
                    </Text>
                    <View style={styles.templatesList}>
                      {templates.map((name) => (
                        <View key={name} style={styles.templateRow}>
                          <Feather
                            name={owned ? "check-circle" : "lock"}
                            size={11}
                            color={owned ? colors.brandPrimary : colors.muted}
                          />
                          <Text style={styles.templateText}>{name}</Text>
                        </View>
                      ))}
                    </View>
                    {!owned ? (
                      <Text style={styles.upgradeHint}>
                        Requires upgrade to {TIER_INFO[tier].name}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {owned ? (
                  <View style={[styles.buyBtn, styles.buyBtnOwned]}>
                    <Feather name="check" size={14} color={colors.onSuccess} />
                    <Text style={styles.buyBtnOwnedText}>Owned</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.buyBtn, isHighlight && styles.buyBtnHighlight]}
                    onPress={() => buy(tier)}
                    disabled={!!busyTier}
                    testID={`paywall-buy-${tier}`}
                  >
                    {busyTier === tier ? (
                      <ActivityIndicator color={colors.onBrandPrimary} />
                    ) : (
                      <Text style={[styles.buyBtnText, isHighlight && styles.buyBtnTextHighlight]}>
                        Buy {TIER_INFO[tier].name} · ${TIER_INFO[tier].priceUSD?.toFixed(2)}
                      </Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            );
          })}

          {ent.nextTier ? (
            <TouchableOpacity
              style={styles.trialBtn}
              onPress={startTrial}
              disabled={!!busyTier || ent.isTrialActive}
              testID="paywall-trial"
            >
              <Feather name="gift" size={14} color={colors.brandPrimary} />
              <Text style={styles.trialBtnText}>
                {ent.isTrialActive
                  ? "Trial in progress"
                  : `Start 10-day free trial of ${TIER_INFO[ent.nextTier].name}`}
              </Text>
            </TouchableOpacity>
          ) : null}

          <View style={styles.footerRow}>
            <TouchableOpacity onPress={restore} hitSlop={8} testID="paywall-restore">
              <Text style={styles.footerLink}>Restore purchases</Text>
            </TouchableOpacity>
            <Text style={styles.footerDot}>·</Text>
            <Text style={styles.footerNote}>One-time payments · No subscriptions</Text>
          </View>
        </ScrollView>
      </Pressable>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    // Use absolute fill (not flex: 1) so the paywall overlays every
    // sibling in its parent — this matters when TrialGate mounts the
    // Paywall as a sibling to the tabs layout (a plain flex: 1 there
    // would slot the sheet BELOW the tab bar, leaving a grey band
    // between the tabs and the sheet). Absolute + high z-index and
    // elevation keeps the sheet above native tab bars on Android too.
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
    zIndex: 1000,
    elevation: 1000,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    padding: spacing.lg,
    // Use a fixed 92% height (not maxHeight) so the child ScrollView's
    // `flex: 1` has a determinate parent to fill. `maxHeight` alone
    // gives the sheet no intrinsic height, which collapses the sheet
    // down to just its header and dumps a huge grey backdrop in the
    // middle of the screen.
    height: "92%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
  },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: "700", marginTop: 2 },

  currentBanner: {
    color: colors.muted,
    fontSize: 12,
    marginBottom: spacing.md,
  },
  currentBannerBold: { color: colors.onSurface, fontWeight: "700" },

  tierCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    padding: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceSecondary,
  },
  tierCardHighlight: {
    borderColor: colors.brandPrimary,
    borderWidth: 2,
    backgroundColor: colors.surface,
  },
  tierHead: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  tierNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  tierName: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  tierVersionChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
  },
  tierVersionChipText: {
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
  tierTagline: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  priceBox: { alignItems: "flex-end" },
  priceMain: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  priceHint: { color: colors.muted, fontSize: 10, letterSpacing: 1 },
  featuresBox: { marginTop: spacing.md, gap: 6 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  featureText: { color: colors.onSurfaceSecondary, fontSize: 13, flex: 1, flexWrap: "wrap" },

  templatesBox: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  templatesLabel: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "700",
    marginBottom: 6,
  },
  templatesList: { gap: 4 },
  templateRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  templateText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    flex: 1,
    flexWrap: "wrap",
  },
  upgradeHint: {
    marginTop: 6,
    color: colors.muted,
    fontSize: 11,
    fontStyle: "italic",
  },

  baselineBox: {
    // Deprecated — baseline is now the Blueprint tier card itself.
    // Left here so any external re-use keeps compiling; renderer no
    // longer references it.
    display: "none",
  },
  baselineHead: { display: "none" },
  baselineTitle: { display: "none" },
  baselineChip: { display: "none" },
  baselineChipText: { display: "none" },
  baselineHint: { display: "none" },
  buyBtn: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  buyBtnHighlight: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  buyBtnOwned: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  buyBtnOwnedText: { color: colors.onSuccess, fontWeight: "700", fontSize: 13 },
  buyBtnText: { color: colors.onSurface, fontWeight: "600", fontSize: 13 },
  buyBtnTextHighlight: { color: colors.onBrandPrimary, fontWeight: "700" },

  trialBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    borderStyle: "dashed",
    marginTop: spacing.sm,
  },
  trialBtnText: { color: colors.brandPrimary, fontWeight: "700", fontSize: 13 },

  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: spacing.lg,
  },
  footerLink: { color: colors.brandPrimary, fontSize: 12, fontWeight: "600" },
  footerDot: { color: colors.muted },
  footerNote: { color: colors.muted, fontSize: 11 },
}));
