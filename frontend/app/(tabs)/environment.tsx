// Environment tab — step 2 of the quickstart. Configure cloud sync
// and appearance (background swatch, reading theme, app icon).

import Feather from "@react-native-vector-icons/feather";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/src/components/app-header";
import { Paywall } from "@/src/components/paywall";
import { useAuth } from "@/src/lib/auth";
import { useBackground, BACKGROUNDS, type BackgroundKey } from "@/src/lib/background";
import { useEntitlements } from "@/src/lib/entitlements";
import {
  LINE_SPACINGS,
  PAGE_NUM_LOCATIONS,
  PAGE_NUM_LOCATION_LABEL,
  useWriterPrefs,
  type LineSpacing,
  type PageNumLocation,
} from "@/src/lib/writer-prefs";
import { makeStyles, spacing, useTheme } from "@/src/theme";

export default function EnvironmentScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const ent = useEntitlements();
  const background = useBackground();
  const prefs = useWriterPrefs();
  const [showPaywall, setShowPaywall] = useState(false);
  const cloudSyncUnlocked = ent.has("cloud_sync");

  return (
    <View style={[styles.container, { backgroundColor: background.bg, paddingTop: insets.top }]}>
      <AppHeader />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>STEP 2 · ENVIRONMENT</Text>
          <Text style={styles.title}>Where you write</Text>
          <Text style={styles.subtitle}>
            Pick your cloud, tone and colour before you jump into a document.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>CLOUD SYNC · BETA</Text>
        <View style={styles.card}>
          {!cloudSyncUnlocked ? (
            <TouchableOpacity
              style={styles.row}
              onPress={() => setShowPaywall(true)}
              testID="env-cloud-locked"
            >
              <Feather name="lock" size={16} color={colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>Requires Advanced or higher</Text>
                <Text style={styles.rowValue}>Sign in with Google to sync across devices</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.muted} />
            </TouchableOpacity>
          ) : auth.loading ? (
            <View style={styles.row}>
              <ActivityIndicator color={colors.brandPrimary} />
              <Text style={styles.rowLabel}>Checking session…</Text>
            </View>
          ) : auth.user ? (
            <>
              <View style={styles.row}>
                <View style={styles.avatarBadge}>
                  <Text style={styles.avatarInitial}>
                    {(auth.user.name || auth.user.email).charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{auth.user.name || auth.user.email}</Text>
                  <Text style={styles.rowValue}>{auth.user.email}</Text>
                </View>
                <View style={styles.syncBadge}>
                  <Feather name="cloud" size={11} color={colors.onSuccess} />
                  <Text style={styles.syncBadgeText}>Synced</Text>
                </View>
              </View>
              <View style={styles.rowDivider} />
              <TouchableOpacity
                style={styles.row}
                onPress={auth.signOut}
                testID="env-sign-out"
              >
                <Feather name="log-out" size={16} color={colors.error} />
                <Text style={[styles.rowLabel, { color: colors.error }]}>Sign out</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={styles.googleBtn}
              onPress={auth.signIn}
              testID="env-sign-in"
            >
              <View style={styles.googleG}>
                <Text style={styles.googleGText}>G</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>Sign in with Google</Text>
                <Text style={styles.rowValue}>Pick up your writing on another device</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.helperText}>
          Cloud sync scopes your documents to your Google account so they follow you across
          devices. Existing anonymous documents stay on this device.
        </Text>

        <Text style={styles.sectionTitle}>APPEARANCE</Text>
        <View style={styles.card}>
          <View style={[styles.row, { alignItems: "flex-start" }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Background</Text>
              <Text style={styles.rowValue}>
                {BACKGROUNDS[background.key].label} · {BACKGROUNDS[background.key].description}
              </Text>
              <View style={styles.swatchRow}>
                {(Object.keys(BACKGROUNDS) as BackgroundKey[]).map((k) => {
                  const info = BACKGROUNDS[k];
                  const active = background.key === k;
                  return (
                    <TouchableOpacity
                      key={k}
                      onPress={() => background.setKey(k)}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: info.bg,
                          borderColor: active ? colors.brandPrimary : colors.borderStrong,
                        },
                      ]}
                      testID={`env-bg-${k}`}
                      accessibilityLabel={`Set background to ${info.label}`}
                    >
                      {active ? (
                        <Feather name="check" size={16} color={colors.brandPrimary} />
                      ) : null}
                      <Text style={styles.swatchLabel}>{info.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
        <Text style={styles.helperText}>
          Applies to every screen across all editions.
        </Text>

        <Text style={styles.sectionTitle}>LINE SPACING</Text>
        <View style={styles.card}>
          <View style={[styles.row, { alignItems: "flex-start", flexDirection: "column", gap: spacing.sm }]}>
            <Text style={styles.rowLabel}>
              Default line spacing · <Text style={{ color: colors.brandPrimary }}>{prefs.lineSpacing.toFixed(1)}×</Text>
            </Text>
            <Text style={styles.rowValue}>
              Applies to new documents. Chippier for drafts, roomier for reading and editing.
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingRight: spacing.md }}
              testID="env-line-spacing-chips"
              style={{ alignSelf: "stretch" }}
            >
              {LINE_SPACINGS.map((n) => {
                const active = prefs.lineSpacing === n;
                return (
                  <TouchableOpacity
                    key={n}
                    onPress={() => prefs.setLineSpacing(n as LineSpacing)}
                    style={[styles.spacingChip, active && styles.spacingChipActive]}
                    testID={`spacing-chip-${n}`}
                  >
                    <Text style={[styles.spacingChipText, active && styles.spacingChipTextActive]}>
                      {n.toFixed(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>

        <Text style={styles.sectionTitle}>PAGE BEHAVIOUR</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Repeat title on every page</Text>
              <Text style={styles.rowValue}>
                When printing or exporting a multi-page document, put the document title in the header of each page.
              </Text>
            </View>
            <Switch
              value={prefs.repeatTitle}
              onValueChange={prefs.setRepeatTitle}
              trackColor={{ true: colors.brandPrimary, false: colors.borderStrong }}
              testID="env-repeat-title-toggle"
            />
          </View>
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Enable page numbers</Text>
              <Text style={styles.rowValue}>
                Adds a page number to every printed or PDF-exported page. Pick a location below.
              </Text>
            </View>
            <Switch
              value={prefs.pageNumbers}
              onValueChange={prefs.setPageNumbers}
              trackColor={{ true: colors.brandPrimary, false: colors.borderStrong }}
              testID="env-page-numbers-toggle"
            />
          </View>
          {prefs.pageNumbers ? (
            <View style={styles.locationGrid} testID="env-page-num-location-grid">
              {(["topLeft", "topCenter", "topRight"] as PageNumLocation[]).map(
                (loc) => {
                  const active = prefs.pageNumLocation === loc;
                  return (
                    <TouchableOpacity
                      key={loc}
                      onPress={() => prefs.setPageNumLocation(loc)}
                      style={[styles.locationCell, active && styles.locationCellActive]}
                      testID={`env-page-loc-${loc}`}
                    >
                      <Text
                        style={[
                          styles.locationCellText,
                          active && styles.locationCellTextActive,
                        ]}
                      >
                        {PAGE_NUM_LOCATION_LABEL[loc]}
                      </Text>
                    </TouchableOpacity>
                  );
                },
              )}
              {(["bottomLeft", "bottomCenter", "bottomRight"] as PageNumLocation[]).map(
                (loc) => {
                  const active = prefs.pageNumLocation === loc;
                  return (
                    <TouchableOpacity
                      key={loc}
                      onPress={() => prefs.setPageNumLocation(loc)}
                      style={[styles.locationCell, active && styles.locationCellActive]}
                      testID={`env-page-loc-${loc}`}
                    >
                      <Text
                        style={[
                          styles.locationCellText,
                          active && styles.locationCellTextActive,
                        ]}
                      >
                        {PAGE_NUM_LOCATION_LABEL[loc]}
                      </Text>
                    </TouchableOpacity>
                  );
                },
              )}
            </View>
          ) : null}
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Enable page rotation</Text>
              <Text style={styles.rowValue}>
                Let the writer flip pages between portrait &amp; landscape mid-document
                using inline commands (rotate &amp; lock, rotate &amp; unlock).
              </Text>
            </View>
            <Switch
              value={prefs.pageRotation}
              onValueChange={prefs.setPageRotation}
              trackColor={{ true: colors.brandPrimary, false: colors.borderStrong }}
              testID="env-page-rotation-toggle"
            />
          </View>
        </View>
        <Text style={styles.helperText}>
          Off = title only appears once, on page one.
        </Text>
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
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
    marginBottom: 6,
  },
  title: { color: colors.onSurface, fontSize: 26, fontWeight: "700", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 4, lineHeight: 18 },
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
  rowValue: { color: colors.muted, fontSize: 13, marginTop: 2 },
  helperText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
  },

  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  googleG: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#4285F4",
    alignItems: "center",
    justifyContent: "center",
  },
  googleGText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  avatarBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: { color: colors.onBrandTertiary, fontSize: 15, fontWeight: "700" },
  syncBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.success,
  },
  syncBadgeText: { color: colors.onSuccess, fontSize: 10, fontWeight: "700" },

  swatchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  swatch: {
    width: 72,
    height: 72,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "flex-end",
    padding: 6,
    gap: 2,
  },
  swatchLabel: {
    color: colors.onSurface,
    fontSize: 10,
    fontWeight: "600",
  },

  spacingChip: {
    minWidth: 44,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  spacingChipActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  spacingChipText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  spacingChipTextActive: { color: colors.onBrandPrimary },

  locationGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    gap: 4,
  },
  locationCell: {
    width: "32%",
    paddingVertical: spacing.md,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  locationCellActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  locationCellText: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  locationCellTextActive: { color: colors.onBrandPrimary },
}));
