// Start — the branded landing screen shown on EVERY app launch.
//
// Flow (June 2026 rebuild — no more split-screen paywall overlay):
//   • New writer   → Full page: logo · marketing spiel · version.
//                    Single "Next" pill  →  /versions?firstRun=1
//                                     →  /eula?mode=gate
//                                     →  /(tabs)
//   • Returning    → Full page: logo · welcome-back spiel · version.
//                    Three pills: Home / Versions / Close.
//     "Close" is short-tap = arm confirmation, long-press = exit app
//     immediately (Android) or minimise-hint (iOS).
//
// A configured Start-page lock (5-digit PIN or alphanumeric passcode)
// still hides the "Pick up where you left off" recents block until
// the writer unlocks the current session.

import Feather from "@react-native-vector-icons/feather";
import Constants from "expo-constants";
import { router, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { api, type DocumentListItem } from "@/src/lib/api";
import { EULA_VERSION } from "@/src/lib/eula";
import { isEulaCurrent } from "@/src/lib/eula-storage";
import { useLicense } from "@/src/lib/license";
import {
  attemptRecovery,
  attemptUnlock,
  hasRecoveryCode,
  MAX_ATTEMPTS,
  readSecurity,
  unlockWithDevice,
  type SecurityConfig,
} from "@/src/lib/security";
import { colors } from "@/src/theme";

const GCA_URL = "https://www.gcazone.com";
const CLOSE_LABEL = Platform.OS === "ios" ? "Minimise" : "Close";

function timeAgo(iso: string): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 45) return "just now";
  if (s < 60 * 60) return `${Math.max(1, Math.round(s / 60))}m`;
  if (s < 60 * 60 * 24) return `${Math.round(s / 3600)}h`;
  if (s < 60 * 60 * 24 * 30) return `${Math.round(s / 86400)}d`;
  return `${Math.round(s / (86400 * 30))}mo`;
}

function formatLockTimeLeft(untilMs: number): string {
  const s = Math.max(0, Math.round((untilMs - Date.now()) / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export default function StartScreen() {
  const insets = useSafeAreaInsets();
  const lic = useLicense();
  const [eulaOk, setEulaOk] = useState<boolean | null>(null);
  const [sec, setSec] = useState<SecurityConfig>({
    mode: "none",
    hint: "",
    attempts: 0,
    lockUntil: 0,
  });
  const [unlocked, setUnlocked] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [closeArmed, setCloseArmed] = useState(false);

  const version =
    (Constants.expoConfig?.version ??
      // @ts-expect-error Constants.manifest is loose typed on older SDKs
      Constants.manifest?.version ??
      "1.0.0") as string;

  const { data: docs = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: () => api.listDocuments(),
    staleTime: 60_000,
  });

  const recents: DocumentListItem[] = useMemo(
    () =>
      (docs ?? [])
        .slice()
        .sort(
          (a, b) =>
            Date.parse(b.updated_at || b.created_at) -
            Date.parse(a.updated_at || a.created_at),
        )
        .slice(0, 3),
    [docs],
  );

  // Refresh security config + EULA state every time this screen gains focus.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const [cfg, eula] = await Promise.all([
          readSecurity(),
          isEulaCurrent(EULA_VERSION),
        ]);
        if (alive) {
          setSec(cfg);
          setEulaOk(eula);
        }
      })();
      return () => {
        alive = false;
      };
    }, []),
  );

  const locked = sec.mode !== "none" && !unlocked;
  const showRecents = !locked && recents.length > 0;

  // A returning writer is anyone who has (a) accepted the current
  // EULA AND (b) purchased at least one tier. Anything else = new
  // writer path (marketing spiel → pick version → EULA → tabs).
  const isReturning = !lic.loading && lic.hasLicense && eulaOk === true;
  const stateSettled = !lic.loading && eulaOk !== null;

  // ─── Actions ───────────────────────────────────────────────────

  const goVersions = () => {
    router.push("/versions?firstRun=0" as any);
  };

  const goFirstRunVersions = () => {
    router.push("/versions?firstRun=1" as any);
  };

  const goHome = () => {
    router.replace("/(tabs)");
  };

  const openDoc = (id: string) => {
    router.push(`/editor/${id}` as any);
  };

  const openGca = () => {
    Linking.openURL(GCA_URL).catch(() => {});
  };

  // Close pill — short tap arms, long-press exits immediately.
  // The armed state auto-disarms after 3s so an accidental tap
  // doesn't leave the app in a "one tap to quit" state.
  useEffect(() => {
    if (!closeArmed) return;
    const t = setTimeout(() => setCloseArmed(false), 3000);
    return () => clearTimeout(t);
  }, [closeArmed]);

  const commitClose = () => {
    if (Platform.OS === "web") {
      const w: any = globalThis as any;
      if (w?.window?.close) w.window.close();
      if (w?.history?.length > 1) w.history.back();
      return;
    }
    if (Platform.OS === "android") {
      BackHandler.exitApp();
      return;
    }
    // iOS: Apple forbids programmatic exit. Nothing to do.
  };

  const onClosePress = () => {
    if (closeArmed) {
      commitClose();
      setCloseArmed(false);
    } else {
      setCloseArmed(true);
    }
  };

  const onCloseLongPress = () => {
    commitClose();
  };

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: insets.top + 10,
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
      testID="start-screen"
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoBox}>
          <LogoWithTm width={260} height={54} scale="md" />
        </View>
        <Text style={styles.name}>My eScribe Engine</Text>
        <Text style={styles.tagline}>Local-first · Offline · Open-source fonts</Text>

        {/* Marketing spiel — always shown, replaces the previous
            "share the app between EULA & tabs" onboarding tour so the
            writer's first page in the app is a single, unified brand
            moment instead of a modal-under-modal. */}
        <View style={styles.spielCard}>
          <Text style={styles.spielLead}>
            My eScribe Engine&trade; is a mobile-first, distraction-free
            word processor with real teeth — offline, no subscription
            required, and packed with open-source fonts.
          </Text>
          <Text style={styles.spielBody}>
            Pick a version that fits and every core writing tool opens
            up: no watermarks, no capped word counts, no third-party
            ads. Built by serious workers for serious work — anywhere,
            everywhere, anytime.
          </Text>
          <View style={styles.spielBullets}>
            <View style={styles.spielBullet}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={styles.spielBulletText}>
                Open-source fonts only — safe for commercial use
              </Text>
            </View>
            <View style={styles.spielBullet}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={styles.spielBulletText}>
                Full offline writing on this device
              </Text>
            </View>
            <View style={styles.spielBullet}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={styles.spielBulletText}>
                Export to DOCX-compatible formats any time
              </Text>
            </View>
            <View style={styles.spielBullet}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={styles.spielBulletText}>
                One-time payments · never a subscription
              </Text>
            </View>
          </View>
        </View>

        {showRecents ? (
          <View style={styles.recentsBlock} testID="start-recents">
            <Text style={styles.recentsLabel}>PICK UP WHERE YOU LEFT OFF</Text>
            {recents.map((d) => (
              <TouchableOpacity
                key={d.id}
                style={styles.recentRow}
                onPress={() => openDoc(d.id)}
                testID={`start-recent-${d.id}`}
              >
                <View style={styles.recentIcon}>
                  <Feather
                    name="file-text"
                    size={13}
                    color={colors.brandPrimary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.recentTitle} numberOfLines={1}>
                    {d.title || "Untitled document"}
                  </Text>
                  <Text style={styles.recentMeta} numberOfLines={1}>
                    {timeAgo(d.updated_at || d.created_at)}
                    {d.word_count ? ` · ${d.word_count} words` : ""}
                  </Text>
                </View>
                <Feather name="chevron-right" size={14} color={colors.muted} />
              </TouchableOpacity>
            ))}
          </View>
        ) : locked && recents.length > 0 ? (
          <View style={styles.recentsMask} testID="start-recents-mask">
            <Feather name="lock" size={13} color={colors.muted} />
            <Text style={styles.recentsMaskText}>Recents hidden</Text>
            <Text style={styles.recentsMaskHint}>
              Unlock below to reveal {recents.length} recent doc
              {recents.length === 1 ? "" : "s"}.
            </Text>
          </View>
        ) : null}

        <View style={styles.rule} />
        <Text style={styles.version} testID="start-version">
          Version {version}
        </Text>
        <Text style={styles.credit}>Brought to you by GCA</Text>
        <Pressable onPress={openGca} hitSlop={8} testID="start-website">
          <Text style={styles.website}>www.gcazone.com</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/eula" as any)}
          hitSlop={8}
          testID="start-eula-link"
        >
          <Text style={styles.eulaLink}>End-User License Agreement</Text>
        </Pressable>
      </ScrollView>

      <View style={styles.footer}>
        {/* Unlock pill — only when a lock is configured AND this session
            hasn't unlocked yet. Sits above the main action row. */}
        {locked ? (
          <TouchableOpacity
            style={styles.unlockPill}
            onPress={() => setUnlockOpen(true)}
            testID="start-pill-unlock"
          >
            <Feather name="lock" size={14} color={colors.onBrandPrimary} />
            <Text style={styles.unlockPillText}>
              Enter {sec.mode === "pin" ? "PIN" : "Passcode"}
            </Text>
          </TouchableOpacity>
        ) : null}

        {!stateSettled ? (
          <View style={styles.settlingRow}>
            <ActivityIndicator color={colors.brandPrimary} />
            <Text style={styles.settlingText}>Loading your writing kit…</Text>
          </View>
        ) : isReturning ? (
          <View style={styles.pillRow}>
            <TouchableOpacity
              style={[styles.pill, styles.pillPrimary]}
              onPress={goHome}
              testID="start-pill-home"
            >
              <Feather name="home" size={13} color={colors.onBrandPrimary} />
              <Text style={styles.pillPrimaryText}>Home</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pill, styles.pillSecondary]}
              onPress={goVersions}
              testID="start-pill-versions"
            >
              <Feather name="layers" size={13} color={colors.onSurface} />
              <Text style={styles.pillSecondaryText}>Versions</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.pill,
                closeArmed ? styles.pillDanger : styles.pillSecondary,
              ]}
              onPress={onClosePress}
              onLongPress={onCloseLongPress}
              delayLongPress={450}
              testID="start-pill-close"
            >
              <Feather
                name={closeArmed ? "power" : "x"}
                size={13}
                color={
                  closeArmed ? colors.onBrandPrimary : colors.onSurface
                }
              />
              <Text
                style={
                  closeArmed
                    ? styles.pillPrimaryText
                    : styles.pillSecondaryText
                }
              >
                {closeArmed ? "Tap again" : CLOSE_LABEL}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.pill, styles.pillPrimary, styles.pillFull]}
            onPress={goFirstRunVersions}
            testID="start-pill-next"
          >
            <Feather name="arrow-right" size={15} color={colors.onBrandPrimary} />
            <Text style={styles.pillPrimaryText}>
              Next · Pick your version
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <UnlockSheet
        visible={unlockOpen}
        config={sec}
        onClose={() => setUnlockOpen(false)}
        onUnlocked={async () => {
          setUnlocked(true);
          setUnlockOpen(false);
          setSec(await readSecurity());
        }}
        onConfigChange={async () => setSec(await readSecurity())}
      />
    </View>
  );
}

// ---------------------------------------------------------------------
// Unlock sheet — unchanged from the previous Start build.
// ---------------------------------------------------------------------

function UnlockSheet({
  visible,
  config,
  onClose,
  onUnlocked,
  onConfigChange,
}: {
  visible: boolean;
  config: SecurityConfig;
  onClose: () => void;
  onUnlocked: () => void;
  onConfigChange: () => void;
}) {
  const [secret, setSecret] = useState("");
  const [attempts, setAttempts] = useState(config.attempts);
  const [lockUntil, setLockUntil] = useState(config.lockUntil);
  const [showHint, setShowHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [nowTick, setNowTick] = useState(Date.now());
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState("");
  const [hasRecovery, setHasRecovery] = useState(false);

  useEffect(() => {
    if (visible) {
      setSecret("");
      setAttempts(config.attempts);
      setLockUntil(config.lockUntil);
      setShowHint(false);
      setErrorMsg("");
      setRecoveryOpen(false);
      setRecoveryInput("");
      hasRecoveryCode().then(setHasRecovery);
    }
  }, [visible, config]);

  useEffect(() => {
    if (!visible) return;
    if (lockUntil <= Date.now()) return;
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [visible, lockUntil]);

  const locked = lockUntil > nowTick;
  const remaining = Math.max(0, MAX_ATTEMPTS - attempts);

  const submit = async () => {
    if (!secret || busy || locked) return;
    setBusy(true);
    setErrorMsg("");
    try {
      const res = await attemptUnlock(secret);
      if (res.ok) {
        onUnlocked();
        return;
      }
      setAttempts(res.attempts);
      setLockUntil(res.lockUntil);
      setSecret("");
      setErrorMsg(
        res.lockUntil > Date.now()
          ? "Too many tries. Locked for 15 minutes."
          : `Wrong ${config.mode === "pin" ? "PIN" : "passcode"}. ${MAX_ATTEMPTS - res.attempts} tries left.`,
      );
      onConfigChange();
    } finally {
      setBusy(false);
    }
  };

  const recoverWithDevice = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg("");
    try {
      const ok = await unlockWithDevice();
      if (ok) {
        onUnlocked();
        return;
      }
      setErrorMsg(
        "Device unlock cancelled or unavailable. Try your PIN or passcode.",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitRecovery = async () => {
    if (busy || !recoveryInput.trim()) return;
    setBusy(true);
    setErrorMsg("");
    try {
      const ok = await attemptRecovery(recoveryInput.trim());
      if (ok) {
        onUnlocked();
        return;
      }
      setErrorMsg(
        "That recovery code doesn’t match. Double-check every character.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={sheetStyles.backdrop} onPress={onClose}>
        <Pressable style={sheetStyles.sheet} onPress={() => {}}>
          <View style={sheetStyles.handle} />
          <Text style={sheetStyles.title}>
            Enter your {config.mode === "pin" ? "5-digit PIN" : "passcode"}
          </Text>
          <Text style={sheetStyles.subtitle}>
            Only {remaining} tr{remaining === 1 ? "y" : "ies"} left before a
            15-minute lockout.
          </Text>

          <TextInput
            style={sheetStyles.field}
            value={secret}
            onChangeText={(v) => {
              if (config.mode === "pin") {
                setSecret(v.replace(/\D/g, "").slice(0, 5));
              } else {
                setSecret(v.replace(/[^A-Za-z0-9]/g, "").slice(0, 12));
              }
            }}
            placeholder={config.mode === "pin" ? "•••••" : "••••••"}
            placeholderTextColor={colors.muted}
            keyboardType={config.mode === "pin" ? "number-pad" : "default"}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!locked && !busy}
            onSubmitEditing={submit}
            testID="unlock-secret-input"
          />

          {config.hint ? (
            <TouchableOpacity
              style={sheetStyles.hintBtn}
              onPress={() => setShowHint((v) => !v)}
              testID="unlock-hint-toggle"
            >
              <Feather
                name={showHint ? "eye-off" : "eye"}
                size={12}
                color={colors.brandPrimary}
              />
              <Text style={sheetStyles.hintBtnText}>
                {showHint ? "Hide hint" : "Show hint"}
              </Text>
            </TouchableOpacity>
          ) : null}
          {showHint ? (
            <Text style={sheetStyles.hintText} testID="unlock-hint-text">
              {config.hint}
            </Text>
          ) : null}

          {locked ? (
            <View style={sheetStyles.lockBox}>
              <Feather name="alert-triangle" size={14} color={colors.danger} />
              <Text style={sheetStyles.lockText}>
                Locked. Try again in {formatLockTimeLeft(lockUntil)} or unlock
                with your device PIN.
              </Text>
            </View>
          ) : errorMsg ? (
            <Text style={sheetStyles.errorText}>{errorMsg}</Text>
          ) : null}

          <TouchableOpacity
            style={[
              sheetStyles.submit,
              (!secret || locked || busy) && { opacity: 0.5 },
            ]}
            disabled={!secret || locked || busy}
            onPress={submit}
            testID="unlock-submit"
          >
            {busy ? (
              <ActivityIndicator color={colors.onBrandPrimary} size="small" />
            ) : (
              <>
                <Feather name="unlock" size={14} color={colors.onBrandPrimary} />
                <Text style={sheetStyles.submitText}>Unlock</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={sheetStyles.deviceBtn}
            onPress={recoverWithDevice}
            disabled={busy}
            testID="unlock-device"
          >
            <Feather name="smartphone" size={13} color={colors.onSurface} />
            <Text style={sheetStyles.deviceBtnText}>
              Recover with device PIN / biometrics
            </Text>
          </TouchableOpacity>

          {hasRecovery ? (
            recoveryOpen ? (
              <View style={sheetStyles.recoveryOpen}>
                <TextInput
                  style={sheetStyles.recoveryInput}
                  value={recoveryInput}
                  onChangeText={setRecoveryInput}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  editable={!busy}
                  onSubmitEditing={submitRecovery}
                  testID="unlock-recovery-input"
                />
                <TouchableOpacity
                  style={sheetStyles.recoverySubmit}
                  onPress={submitRecovery}
                  disabled={busy || !recoveryInput.trim()}
                  testID="unlock-recovery-submit"
                >
                  <Feather name="check" size={13} color={colors.onBrandPrimary} />
                  <Text style={sheetStyles.recoverySubmitText}>
                    Use recovery code
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={sheetStyles.deviceBtn}
                onPress={() => setRecoveryOpen(true)}
                disabled={busy}
                testID="unlock-recovery-open"
              >
                <Feather name="key" size={13} color={colors.onSurface} />
                <Text style={sheetStyles.deviceBtnText}>
                  I have a backup recovery code
                </Text>
              </TouchableOpacity>
            )
          ) : null}

          <TouchableOpacity
            style={sheetStyles.cancel}
            onPress={onClose}
            testID="unlock-cancel"
          >
            <Text style={sheetStyles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: "#FBF6E9",
    paddingHorizontal: 20,
  },
  scrollContent: {
    alignItems: "center",
    paddingBottom: 24,
    paddingTop: 8,
  },
  logoBox: {
    width: 260,
    height: 54,
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    color: colors.onSurface,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    textAlign: "center",
  },
  tagline: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2.2,
    marginTop: 6,
    textTransform: "uppercase",
    fontWeight: "700",
    textAlign: "center",
  },
  spielCard: {
    width: "100%",
    maxWidth: 380,
    marginTop: 22,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    backgroundColor: "rgba(255,255,255,0.6)",
  },
  spielLead: {
    color: colors.onSurface,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  spielBody: {
    color: colors.onSurfaceSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  spielBullets: {
    marginTop: 12,
    gap: 6,
  },
  spielBullet: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  spielBulletText: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "500",
    flex: 1,
    flexWrap: "wrap",
  },
  recentsBlock: {
    width: "100%",
    maxWidth: 380,
    marginTop: 16,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.5)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  recentsLabel: {
    color: colors.brandPrimary,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 6,
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  recentIcon: {
    width: 24,
    height: 24,
    borderRadius: 4,
    backgroundColor: "rgba(139, 61, 47, 0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  recentTitle: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "600",
  },
  recentMeta: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 1,
  },
  recentsMask: {
    width: "100%",
    maxWidth: 380,
    marginTop: 16,
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.35)",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(0,0,0,0.14)",
    alignItems: "center",
    gap: 4,
  },
  recentsMaskText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  recentsMaskHint: {
    color: colors.muted,
    fontSize: 11,
    fontStyle: "italic",
  },
  rule: {
    width: 40,
    height: 2,
    backgroundColor: colors.brandPrimary,
    marginTop: 22,
    marginBottom: 10,
  },
  version: {
    color: colors.muted,
    fontSize: 12,
    letterSpacing: 1.6,
    fontWeight: "700",
  },
  credit: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
    letterSpacing: 0.4,
  },
  website: {
    color: colors.brandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    marginTop: 4,
    textDecorationLine: "underline",
  },
  eulaLink: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    marginTop: 6,
    textDecorationLine: "underline",
  },
  footer: {
    width: "100%",
    alignItems: "center",
    gap: 10,
    paddingTop: 8,
  },
  unlockPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
    width: "100%",
    maxWidth: 380,
  },
  unlockPillText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  settlingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
  },
  settlingText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  pillRow: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 380,
    gap: 8,
  },
  pill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 13,
    borderRadius: 999,
  },
  pillFull: {
    width: "100%",
    maxWidth: 380,
    paddingVertical: 15,
  },
  pillPrimary: {
    backgroundColor: colors.brandPrimary,
  },
  pillPrimaryText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  pillSecondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  pillSecondaryText: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  pillDanger: {
    backgroundColor: colors.danger,
  },
});

const sheetStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    padding: 20,
    paddingBottom: 34,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.divider,
    marginBottom: 12,
  },
  title: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
    marginBottom: 14,
  },
  field: {
    height: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
    fontSize: 20,
    letterSpacing: 4,
    textAlign: "center",
  },
  hintBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
  },
  hintBtnText: {
    color: colors.brandPrimary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  hintText: {
    color: colors.onSurface,
    fontSize: 13,
    fontStyle: "italic",
    marginTop: 6,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12,
    marginTop: 10,
  },
  lockBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: "rgba(200,60,60,0.06)",
  },
  lockText: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  submit: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 6,
    backgroundColor: colors.brandPrimary,
    marginTop: 14,
  },
  submitText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  deviceBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    marginTop: 8,
  },
  deviceBtnText: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  recoveryOpen: {
    marginTop: 8,
    gap: 6,
  },
  recoveryInput: {
    height: 44,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    borderRadius: 6,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
    fontSize: 15,
    letterSpacing: 2,
    textAlign: "center",
  },
  recoverySubmit: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  recoverySubmitText: {
    color: colors.onBrandPrimary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  cancel: {
    marginTop: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  cancelText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
});
