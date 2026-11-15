// Settings — plan / upgrade, restore purchases, security, about &
// licenses. Cloud sync was retired in the Sep 2026 offline-first
// cleanup; appearance moved to the Environment tab. Defaults (font,
// size, page, theme, background) moved to Fonts / Writer Prefs.

import Feather from "@react-native-vector-icons/feather";
import { useRouter } from "expo-router";
import * as Updates from "expo-updates";
import { useState } from "react";
import { ActivityIndicator, Alert, Linking, Modal, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/src/components/app-header";
import { Paywall } from "@/src/components/paywall";
import { useT } from "@/src/i18n";
import { useBackground } from "@/src/lib/background";
import { useEntitlements } from "@/src/lib/entitlements";
import { iap, TIER_INFO } from "@/src/lib/iap";
import { tierVersion } from "@/src/lib/tier";
import { useLicense } from "@/src/lib/license";
import { UpdatesStore, useUpdateReady } from "@/src/lib/updates-store";
import { makeStyles, spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const ent = useEntitlements();
  const { bg } = useBackground();
  const t = useT();
  const [showPaywall, setShowPaywall] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const updateReady = useUpdateReady();
  const _lic = useLicense();
  void _lic;

  // Trial banner retired (June 2026) — the docs/words counter felt like
  // surveillance on writers' own devices. An upgrade-trial pill that
  // shows only "N days left" can slot back in here when we wire the
  // upgrade-trial UX. `trialCountdown` intentionally kept `null` for now
  // so the settings row simply doesn't render.
  const trialCountdown: string | null = null;

  const currentPrice = ent.nextTier
    ? `$${TIER_INFO[ent.nextTier].priceUSD?.toFixed(2)}`
    : "";

  const checkForUpdates = async () => {
    if (checkingUpdate) return;

    // If we've already fetched a bundle earlier this session, skip
    // the network round-trip and go straight to the reload prompt.
    if (updateReady) {
      Alert.alert(
        "Update ready",
        "A new version is downloaded and waiting. Reload now to apply it, or continue and it'll apply on next launch.",
        [
          { text: "Later", style: "cancel" },
          {
            text: "Reload now",
            style: "default",
            onPress: async () => {
              try {
                UpdatesStore.clear();
                await Updates.reloadAsync();
              } catch {
                // reload can fail on some sim/dev environments — swallow.
              }
            },
          },
        ],
      );
      return;
    }

    setCheckingUpdate(true);
    try {
      // In dev / Expo Go / web, expo-updates isn't wired to a channel.
      // Give the writer a truthful, non-scary message rather than throwing.
      if (!Updates.isEnabled) {
        Alert.alert(
          "Updates unavailable here",
          "Over-the-air updates apply to published builds. You're running a development build, so there's nothing to fetch.",
        );
        return;
      }
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        Alert.alert(
          "You're up to date",
          `My eScribe Engine™ v${Updates.runtimeVersion ?? "1.0.0"} — no new update available.`,
        );
        return;
      }
      await Updates.fetchUpdateAsync();
      // Flip the shared store so the Settings tab dot lights up, in
      // case the writer taps away before reloading.
      UpdatesStore.setReady(true);
      Alert.alert(
        "Update ready",
        "A new version has been downloaded. Reload now to apply it, or continue and it'll apply on next launch.",
        [
          { text: "Later", style: "cancel" },
          {
            text: "Reload now",
            style: "default",
            onPress: async () => {
              try {
                UpdatesStore.clear();
                await Updates.reloadAsync();
              } catch {
                // reload can fail on some sim/dev environments — swallow.
              }
            },
          },
        ],
      );
    } catch (e: any) {
      Alert.alert(
        "Couldn't check for updates",
        e?.message
          ? String(e.message)
          : "Something went wrong reaching the update server. Please try again later.",
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>SETTINGS</Text>
          <Text style={styles.title}>Preferences</Text>
          <Text style={styles.subtitle}>
            Upgrade, restore purchases and read the fine print.
          </Text>
        </View>

        {/* --- Basic trial countdown (shown only while the 10-day
             onboarding trial is still ticking). --- */}
        {trialCountdown ? (
          <View style={styles.trialBanner} testID="settings-trial-banner">
            <Feather name="clock" size={13} color={colors.brandPrimary} />
            <Text style={styles.trialBannerText}>
              10-day Blueprint trial · <Text style={styles.trialBannerBold}>{trialCountdown}</Text>. Buy Blueprint ($9.99) anytime to keep writing.
            </Text>
          </View>
        ) : null}

        {/* --- Upgrade Your Editor hero card --- */}
        {ent.tier !== "carpet" ? (
          <TouchableOpacity
            style={styles.upgradeCard}
            onPress={() => setShowPaywall(true)}
            testID="setting-upgrade"
          >
            <View style={styles.upgradeIcon}>
              <Feather name="award" size={22} color={colors.onBrandPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.upgradeTitle}>Upgrade Your Editor</Text>
              <Text style={styles.upgradeHint}>
                You&apos;re on {TIER_INFO[ent.tier].name}
                {ent.isTrialActive && ent.trialTier
                  ? ` · ${TIER_INFO[ent.trialTier].name} trial`
                  : ""}
                . {ent.nextTier ? `Next: ${TIER_INFO[ent.nextTier].name} · ${currentPrice}` : ""}
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.onBrandPrimary} />
          </TouchableOpacity>
        ) : (
          <View style={styles.upgradeCard}>
            <View style={styles.upgradeIcon}>
              <Feather name="award" size={22} color={colors.onBrandPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.upgradeTitle}>Carpet unlocked</Text>
              <Text style={styles.upgradeHint}>
                Top tier — every feature is on. Thanks for supporting the project.
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.sectionTitle}>PLAN</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={async () => {
              const r = await iap.restorePurchases();
              Alert.alert(
                r.tier === "blueprint"
                  ? "No previous purchases found."
                  : `Restored ${TIER_INFO[r.tier].name}.`,
              );
            }}
            testID="setting-restore"
          >
            <Feather name="refresh-ccw" size={16} color={colors.onSurface} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Restore purchases</Text>
              <Text style={styles.rowSubtitle}>
                Re-sync a previous MEE receipt from the App Store or
                Google Play — free to tap, safe on any device.
              </Text>
            </View>
            <Feather name="chevron-right" size={16} color={colors.muted} />
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>SECURITY</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/security" as any)}
            testID="setting-security"
          >
            <Feather name="lock" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Start-page lock</Text>
              <Text style={styles.rowValue}>
                PIN / passcode with hint · auto-lock · device recovery
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/languages" as any)}
            testID="setting-languages"
          >
            <Feather name="globe" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>
                {t("settings.languagesRow.label")}
              </Text>
              <Text style={styles.rowValue}>
                {t("settings.languagesRow.subtitle")}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>ABOUT</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/preview-gallery" as any)}
            testID="setting-preview-gallery"
          >
            <Feather name="grid" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Preview Gallery</Text>
              <Text style={styles.rowValue}>
                Covers · Monograms — full roadmap grid (shipped + planned)
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/feature-card?mode=6" as any)}
            testID="setting-feature-card-6"
          >
            <Feather name="columns" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Feature card · V1-V6</Text>
              <Text style={styles.rowValue}>
                In-app roadmap · tilt sideways to read full grid
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/feature-card?mode=4" as any)}
            testID="setting-feature-card-4"
          >
            <Feather name="columns" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Feature card · V1-V4</Text>
              <Text style={styles.rowValue}>
                App Store / Play Store / website hero
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/licenses")}
            testID="setting-licenses"
          >
            <Feather name="file-text" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>License, Credits, Sources</Text>
              <Text style={styles.rowValue}>Template, Font, & Software attributions</Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <TouchableOpacity
            style={styles.row}
            onPress={checkForUpdates}
            disabled={checkingUpdate}
            testID="setting-check-updates"
          >
            <Feather name="download-cloud" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={styles.rowLabel}>Check for updates</Text>
                {updateReady ? (
                  <View style={styles.updatePill} testID="setting-update-pill">
                    <Text style={styles.updatePillText}>UPDATE READY</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.rowValue}>
                {checkingUpdate
                  ? "Checking the update server…"
                  : updateReady
                    ? "Tap to reload and apply the new bundle"
                    : "Fetch the latest over-the-air bundle"}
              </Text>
            </View>
            {checkingUpdate ? (
              <ActivityIndicator size="small" color={colors.brandPrimary} />
            ) : (
              <Feather name="chevron-right" size={18} color={colors.muted} />
            )}
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>App</Text>
              <Text style={styles.rowValue}>My eScribe Engine™</Text>
            </View>
          </View>
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>App build</Text>
              <Text style={styles.rowValue}>
                1.0.0 (semantic build; separate from the tier version)
              </Text>
            </View>
          </View>
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Tier version</Text>
              <Text style={styles.rowValue}>
                {TIER_INFO[ent.tier].name} · {tierVersion(ent.tier)}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>NAVIGATE</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/start" as any)}
            testID="settings-return-start"
          >
            <Feather name="log-in" size={16} color={colors.onSurface} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Return to Start</Text>
              <Text style={styles.rowSubtitle}>
                Jump back to the branded landing (About · Versions · Exit).
              </Text>
            </View>
            <Feather name="chevron-right" size={16} color={colors.muted} />
          </TouchableOpacity>
        </View>

        <View style={styles.aboutBox}>
          <Feather name="info" size={16} color={colors.brandPrimary} />
          <Text style={styles.aboutText}>
            Free to circulate — documents can be exported as{" "}
            <Text style={styles.aboutBold}>.txt, .html, .rtf, or .pdf</Text> and opened directly in
            Word, Pages, Google Docs, LibreOffice or WordPerfect with no intermediary app.
          </Text>
        </View>

        <View style={styles.copyrightBox}>
          <Text style={styles.copyrightText}>© 2026 GCA</Text>
          <TouchableOpacity
            onPress={() => Linking.openURL("https://www.gcazone.com")}
            hitSlop={8}
            testID="setting-gca-link"
          >
            <Text style={styles.copyrightLink}>www.gcazone.com</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push("/eula" as any)}
            hitSlop={8}
            testID="setting-eula-link"
          >
            <Text style={styles.copyrightEulaLink}>
              End-User License Agreement
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={showPaywall}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaywall(false)}
      >
        <Paywall visible={showPaywall} onClose={() => setShowPaywall(false)} />
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
    marginBottom: 6,
  },
  title: { color: colors.onSurface, fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 4, lineHeight: 18 },

  upgradeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.xl,
    padding: spacing.lg,
    borderRadius: 6,
    backgroundColor: colors.brandPrimary,
  },
  upgradeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  upgradeTitle: { color: colors.onBrandPrimary, fontSize: 17, fontWeight: "700" },
  upgradeHint: { color: colors.onBrandPrimary, opacity: 0.85, fontSize: 12, marginTop: 3 },

  trialBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: spacing.xl,
    marginBottom: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  trialBannerText: {
    color: colors.onBrandTertiary,
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  trialBannerBold: {
    fontWeight: "700",
    color: colors.brandPrimary,
  },

  sectionTitle: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
    paddingHorizontal: spacing.xl,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surfaceSecondary,
    marginHorizontal: spacing.xl,
    borderRadius: 4,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    gap: spacing.md,
  },
  rowDivider: { height: 0.5, backgroundColor: colors.divider, marginLeft: spacing.lg },
  rowLabel: { color: colors.onSurface, fontSize: 15, fontWeight: "500" },
  rowSubtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  rowValue: { color: colors.muted, fontSize: 13, marginTop: 2 },
  updatePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "#E53935",
  },
  updatePillText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  aboutBox: {
    flexDirection: "row",
    gap: spacing.sm,
    marginHorizontal: spacing.xl,
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  aboutText: { flex: 1, color: colors.onBrandTertiary, fontSize: 13, lineHeight: 19 },
  aboutBold: { fontWeight: "700" },
  copyrightBox: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xl,
    paddingBottom: spacing.lg,
    gap: 4,
  },
  copyrightText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "500",
    letterSpacing: 0.5,
  },
  copyrightLink: {
    color: colors.brandPrimary,
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  copyrightEulaLink: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textDecorationLine: "underline",
    marginTop: 2,
  },
}));
