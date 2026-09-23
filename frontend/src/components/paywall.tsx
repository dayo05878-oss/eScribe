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
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { iap, TIER_INFO, type Tier } from "@/src/lib/iap";
import { useEntitlements, FEATURE_LABEL, type FeatureKey } from "@/src/lib/entitlements";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const TIER_FEATURES: Record<Exclude<Tier, "free">, FeatureKey[]> = {
  studio: ["sepia_theme", "distraction_timer", "snippet_presets", "tables", "rtf", "expanded_fonts", "custom_font_sizing", "templates_studio"],
  plus: ["focus_theme", "cloud_sync", "version_history_30", "multilingual_ui", "docx_import", "templates_plus", "print_ready_pdf"],
  premium: ["custom_font_upload", "version_history_90", "docx_export", "templates_premium", "advanced_snippets", "handwriting"],
};

const TIER_TAGLINE: Record<Exclude<Tier, "free">, string> = {
  studio: "44 fonts, tables, timer, snippet presets — the writer's kit.",
  plus: "Cloud sync, multilingual UI, templates, 59 fonts total.",
  premium: "Custom fonts, .docx export, 74 fonts, Premium templates.",
};

export function Paywall({
  visible,
  onClose,
  highlightTier,
}: {
  visible: boolean;
  onClose: () => void;
  highlightTier?: Tier;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const ent = useEntitlements();
  const [busyTier, setBusyTier] = useState<Tier | null>(null);

  const highlight = highlightTier ?? ent.nextTier ?? "studio";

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
    setBusyTier("free");
    try {
      const r = await iap.restorePurchases();
      Alert.alert(
        "Restored",
        r.tier === "free"
          ? "No previous purchases were found on this account."
          : `Restored ${TIER_INFO[r.tier].name}.`,
      );
    } finally {
      setBusyTier(null);
    }
  }, []);

  if (!visible) return null;

  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.xxl) }]}
        onPress={() => {}}
        testID="paywall"
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>UNLOCK</Text>
            <Text style={styles.title}>Upgrade your editor</Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={12} testID="paywall-close">
            <Feather name="x" size={20} color={colors.onSurface} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: spacing.lg }}>
          <Text style={styles.currentBanner}>
            You&apos;re on <Text style={styles.currentBannerBold}>{TIER_INFO[ent.tier].name}</Text>.
            {ent.isTrialActive ? " Trial active." : ""}
          </Text>

          {(["studio", "plus", "premium"] as const).map((tier) => {
            const owned = ent.tier === tier || (ent.tier === "plus" && tier === "studio") ||
              (ent.tier === "premium" && (tier === "studio" || tier === "plus"));
            const isHighlight = tier === highlight && !owned;
            return (
              <View
                key={tier}
                style={[styles.tierCard, isHighlight && styles.tierCardHighlight]}
                testID={`paywall-tier-${tier}`}
              >
                <View style={styles.tierHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tierName}>{TIER_INFO[tier].name}</Text>
                    <Text style={styles.tierTagline}>{TIER_TAGLINE[tier]}</Text>
                  </View>
                  <View style={styles.priceBox}>
                    <Text style={styles.priceMain}>${TIER_INFO[tier].priceUSD?.toFixed(2)}</Text>
                    <Text style={styles.priceHint}>one-time</Text>
                  </View>
                </View>

                <View style={styles.featuresBox}>
                  {TIER_FEATURES[tier].map((f) => (
                    <View key={f} style={styles.featureRow}>
                      <Feather name="check" size={13} color={colors.brandPrimary} />
                      <Text style={styles.featureText}>{FEATURE_LABEL[f]}</Text>
                    </View>
                  ))}
                </View>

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
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    padding: spacing.lg,
    maxHeight: "92%",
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
  tierName: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  tierTagline: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  priceBox: { alignItems: "flex-end" },
  priceMain: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  priceHint: { color: colors.muted, fontSize: 10, letterSpacing: 1 },
  featuresBox: { marginTop: spacing.md, gap: 6 },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  featureText: { color: colors.onSurfaceSecondary, fontSize: 13 },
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
