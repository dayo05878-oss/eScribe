// Settings — configure default font & size for new documents and PDF
// export page size. Simple key-value list backed by AsyncStorage via
// @/src/utils/storage.

import Feather from "@react-native-vector-icons/feather";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Paywall } from "@/src/components/paywall";
import { useAuth } from "@/src/lib/auth";
import { useBackground, BACKGROUNDS, type BackgroundKey } from "@/src/lib/background";
import { useEntitlements } from "@/src/lib/entitlements";
import { iap, TIER_INFO } from "@/src/lib/iap";
import { storage } from "@/src/utils/storage";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const DEFAULT_FONT_KEY = "settings.default_font";
const DEFAULT_SIZE_KEY = "settings.default_size";
const PAGE_SIZE_KEY = "settings.page_size";

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28] as const;
const PAGE_SIZES = ["A4", "Letter", "Legal", "A5"] as const;

type Choice = { label: string; value: string | number };

function SettingRow({
  label,
  value,
  onPress,
  testID,
}: {
  label: string;
  value: string;
  onPress: () => void;
  testID?: string;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
      testID={testID}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const router = useRouter();
  const ent = useEntitlements();
  const [showPaywall, setShowPaywall] = useState(false);
  const cloudSyncUnlocked = ent.has("cloud_sync");
  const background = useBackground();

  const [defaultFont, setDefaultFont] = useState<string>("Fraunces");
  const [defaultSize, setDefaultSize] = useState<number>(16);
  const [pageSize, setPageSize] = useState<string>("A4");

  const [picker, setPicker] = useState<{
    title: string;
    choices: Choice[];
    onSelect: (value: string | number) => void;
    current: string | number;
  } | null>(null);

  useEffect(() => {
    (async () => {
      const f = await storage.getItem<string>(DEFAULT_FONT_KEY, "Fraunces");
      const s = await storage.getItem<number>(DEFAULT_SIZE_KEY, 16);
      const p = await storage.getItem<string>(PAGE_SIZE_KEY, "A4");
      if (f) setDefaultFont(f);
      if (s) setDefaultSize(s);
      if (p) setPageSize(p);
    })();
  }, []);

  const openSizePicker = () => {
    setPicker({
      title: "Default font size",
      choices: FONT_SIZES.map((n) => ({ label: `${n} pt`, value: n })),
      current: defaultSize,
      onSelect: async (v) => {
        const n = Number(v);
        setDefaultSize(n);
        await storage.setItem(DEFAULT_SIZE_KEY, n);
        setPicker(null);
      },
    });
  };

  const openPagePicker = () => {
    setPicker({
      title: "PDF page size",
      choices: PAGE_SIZES.map((p) => ({ label: p, value: p })),
      current: pageSize,
      onSelect: async (v) => {
        const s = String(v);
        setPageSize(s);
        await storage.setItem(PAGE_SIZE_KEY, s);
        setPicker(null);
      },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: background.bg, paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>SETTINGS</Text>
          <Text style={styles.title}>Preferences</Text>
        </View>

        <Text style={styles.sectionTitle}>PLAN</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.planBadge}>
              <Feather
                name={ent.tier === "free" ? "package" : "award"}
                size={16}
                color={colors.onBrandPrimary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>
                {TIER_INFO[ent.tier].name}
                {ent.isTrialActive && ent.trialTier ? (
                  <Text style={styles.trialInline}>  ·  {TIER_INFO[ent.trialTier].name} trial</Text>
                ) : null}
              </Text>
              <Text style={styles.rowValue}>
                {ent.tier === "premium"
                  ? "Top tier — everything unlocked."
                  : ent.nextTier
                  ? `Next: ${TIER_INFO[ent.nextTier].name} · $${TIER_INFO[ent.nextTier].priceUSD?.toFixed(2)}`
                  : ""}
              </Text>
            </View>
            {ent.tier !== "premium" ? (
              <TouchableOpacity
                onPress={() => setShowPaywall(true)}
                style={styles.upgradeBtn}
                testID="setting-upgrade"
              >
                <Text style={styles.upgradeBtnText}>Upgrade</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={styles.rowDivider} />
          <TouchableOpacity
            style={styles.row}
            onPress={async () => {
              const r = await iap.restorePurchases();
              alert(
                r.tier === "free"
                  ? "No previous purchases found."
                  : `Restored ${TIER_INFO[r.tier].name}.`,
              );
            }}
            testID="setting-restore"
          >
            <Feather name="refresh-ccw" size={16} color={colors.onSurface} />
            <Text style={styles.rowLabel}>Restore purchases</Text>
          </TouchableOpacity>
          {__DEV__ ? (
            <>
              <View style={styles.rowDivider} />
              <TouchableOpacity
                style={styles.row}
                onPress={async () => {
                  await iap._devReset();
                  alert("Local plan reset. Reload the app to see effect.");
                }}
                testID="setting-dev-reset"
              >
                <Feather name="alert-triangle" size={16} color={colors.warning} />
                <Text style={[styles.rowLabel, { color: colors.warning }]}>
                  Dev · Reset plan
                </Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>CLOUD SYNC · BETA</Text>
        <View style={styles.card}>
          {!cloudSyncUnlocked ? (
            <TouchableOpacity
              style={styles.row}
              onPress={() => setShowPaywall(true)}
              testID="setting-cloud-locked"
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
                testID="setting-sign-out"
              >
                <Feather name="log-out" size={16} color={colors.error} />
                <Text style={[styles.rowLabel, { color: colors.error }]}>Sign out</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={styles.googleBtn}
              onPress={auth.signIn}
              testID="setting-sign-in"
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
                        { backgroundColor: info.bg, borderColor: active ? colors.brandPrimary : colors.borderStrong },
                        active && styles.swatchActive,
                      ]}
                      testID={`bg-swatch-${k}`}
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

        <Text style={styles.sectionTitle}>DEFAULTS</Text>
        <View style={styles.card}>
          <SettingRow
            label="Default font"
            value={defaultFont}
            onPress={() => {}}
            testID="setting-default-font"
          />
          <View style={styles.rowDivider} />
          <SettingRow
            label="Default font size"
            value={`${defaultSize} pt`}
            onPress={openSizePicker}
            testID="setting-default-size"
          />
          <View style={styles.rowDivider} />
          <SettingRow
            label="PDF page size"
            value={pageSize}
            onPress={openPagePicker}
            testID="setting-page-size"
          />
        </View>
        <Text style={styles.helperText}>
          Pick your default font from the Fonts tab. It applies to new documents.
        </Text>

        <Text style={styles.sectionTitle}>ABOUT</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.row}
            onPress={() => router.push("/licenses")}
            testID="setting-licenses"
          >
            <Feather name="file-text" size={16} color={colors.brandPrimary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Licenses & Credits</Text>
              <Text style={styles.rowValue}>Font & software attribution</Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>App</Text>
              <Text style={styles.rowValue}>My Easy Editor</Text>
            </View>
          </View>
          <View style={styles.rowDivider} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Version</Text>
              <Text style={styles.rowValue}>1.0.0</Text>
            </View>
          </View>
        </View>

        <View style={styles.aboutBox}>
          <Feather name="info" size={16} color={colors.brandPrimary} />
          <Text style={styles.aboutText}>
            Free to circulate — documents can be exported as{" "}
            <Text style={styles.aboutBold}>.txt, .html, .rtf, or .pdf</Text> and opened directly in
            Word, Pages, Google Docs, LibreOffice or WordPerfect with no intermediary app.
          </Text>
        </View>
      </ScrollView>

      {/* Picker Modal */}
      <Modal
        visible={!!picker}
        transparent
        animationType="fade"
        onRequestClose={() => setPicker(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPicker(null)}>
          <Pressable style={styles.pickerCard} onPress={() => {}} testID="setting-picker">
            <Text style={styles.pickerTitle}>{picker?.title}</Text>
            {picker?.choices.map((c) => {
              const selected = c.value === picker.current;
              return (
                <TouchableOpacity
                  key={String(c.value)}
                  style={styles.pickerRow}
                  onPress={() => picker.onSelect(c.value)}
                  testID={`picker-choice-${c.value}`}
                >
                  <Text style={[styles.pickerRowText, selected && styles.pickerRowTextSelected]}>
                    {c.label}
                  </Text>
                  {selected ? (
                    <Feather name="check" size={16} color={colors.brandPrimary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Paywall */}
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
  title: {
    color: colors.onSurface,
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.5,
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
  rowPressed: { backgroundColor: colors.surfaceTertiary },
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

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  pickerCard: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.lg,
    width: "100%",
    maxWidth: 340,
    gap: 2,
  },
  pickerTitle: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  pickerRowText: { color: colors.onSurface, fontSize: 15 },
  pickerRowTextSelected: { color: colors.brandPrimary, fontWeight: "600" },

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

  planBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  trialInline: {
    color: colors.brandPrimary,
    fontSize: 11,
    fontWeight: "700",
  },
  upgradeBtn: {
    backgroundColor: colors.brandPrimary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 4,
  },
  upgradeBtnText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 12 },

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
  swatchActive: {
    borderWidth: 2,
  },
  swatchLabel: {
    color: colors.onSurface,
    fontSize: 10,
    fontWeight: "600",
  },
}));
