// Start — the branded landing screen. Layout mirrors the boot splash
// with the following interactive layer:
//   • If the writer has set a Start-page lock (5-digit PIN or
//     alphanumeric passcode), we HIDE the "Pick up where you left
//     off" recents block by default and surface a small "Enter PIN /
//     Passcode" pill just above the Home / Close pill row.
//   • Tapping the pill opens an unlock sheet with a hint reminder, a
//     5-tries counter, a 15-minute lockout, and a "Use device PIN"
//     recovery pathway powered by expo-local-authentication.
//   • On success (this session only) the recents block reveals so the
//     writer can jump straight into a doc.
//   • The Close pill is renamed to "Minimise" on iOS (Apple forbids
//     programmatic exit) and always asks "Really close?" first to
//     avoid an accidental exit mid-document.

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
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { api, type DocumentListItem } from "@/src/lib/api";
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
const CLOSE_CONFIRM_LABEL = Platform.OS === "ios" ? "Really minimise?" : "Really close?";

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
  const [confirmClose, setConfirmClose] = useState(false);
  const [sec, setSec] = useState<SecurityConfig>({
    mode: "none",
    hint: "",
    attempts: 0,
    lockUntil: 0,
  });
  // Session unlock — resets every time we mount / navigate here.
  const [unlocked, setUnlocked] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);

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

  const lic = useLicense();

  // Trial-momentum stats. Only computed while the Basic trial is
  // ticking — after purchase or expiry we hide the widget so the
  // writer doesn't feel like they're still being nagged.
  const trialStats = useMemo(() => {
    if (!lic.basicTrial || !lic.basicTrial.active) return null;
    const ms = lic.basicTrial.remainingMs;
    const days = Math.floor(ms / (24 * 60 * 60 * 1000));
    const hours = Math.floor(
      (ms % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000),
    );
    const daysLabel =
      days >= 1
        ? `${days} day${days === 1 ? "" : "s"}`
        : `${hours} hour${hours === 1 ? "" : "s"}`;
    const docsCount = docs?.length ?? 0;
    const wordsCount = (docs ?? []).reduce(
      (sum, d) => sum + (d.word_count || 0),
      0,
    );
    return { daysLabel, docsCount, wordsCount };
  }, [lic.basicTrial, docs]);

  // Refresh the security config every time this screen gains focus so
  // toggling the lock from Settings takes effect immediately.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const cfg = await readSecurity();
        if (alive) setSec(cfg);
      })();
      return () => {
        alive = false;
      };
    }, []),
  );

  const locked = sec.mode !== "none" && !unlocked;
  const showRecents = !locked && recents.length > 0;

  const goHome = () => {
    router.replace("/(tabs)");
  };

  const openDoc = (id: string) => {
    router.push(`/editor/${id}` as any);
  };

  const openGca = () => {
    Linking.openURL(GCA_URL).catch(() => {});
  };

  const armClose = () => setConfirmClose(true);
  const cancelClose = () => setConfirmClose(false);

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
    // iOS: Apple forbids programmatic exit. The Close pill has been
    // renamed to Minimise but there is no way to programmatically send
    // the app to the background from JS. Reset the arm-state so the
    // pill looks correct.
    setConfirmClose(false);
  };

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 24) },
      ]}
      testID="start-screen"
    >
      <View style={styles.content}>
        <View style={styles.logoBox}>
          <LogoWithTm width={240} height={50} scale="md" />
        </View>
        <Text style={styles.name}>My Ebantic Editor</Text>
        <Text style={styles.tagline}>Free · Open-source fonts · Offline</Text>

        {/* Trial dashboard — small momentum widget so writers see their
            countdown alongside how much they've already made. Only
            shown while the Basic trial is active. */}
        {trialStats ? (
          <View style={styles.trialCard} testID="start-trial-dashboard">
            <View style={styles.trialCardHead}>
              <Feather name="clock" size={12} color={colors.brandPrimary} />
              <Text style={styles.trialCardEyebrow}>10-DAY BASIC TRIAL</Text>
            </View>
            <View style={styles.trialStatsRow}>
              <View style={styles.trialStat}>
                <Text style={styles.trialStatValue}>{trialStats.daysLabel}</Text>
                <Text style={styles.trialStatLabel}>remaining</Text>
              </View>
              <View style={styles.trialStatDivider} />
              <View style={styles.trialStat}>
                <Text style={styles.trialStatValue}>{trialStats.docsCount}</Text>
                <Text style={styles.trialStatLabel}>
                  doc{trialStats.docsCount === 1 ? "" : "s"}
                </Text>
              </View>
              <View style={styles.trialStatDivider} />
              <View style={styles.trialStat}>
                <Text style={styles.trialStatValue}>
                  {trialStats.wordsCount.toLocaleString()}
                </Text>
                <Text style={styles.trialStatLabel}>
                  word{trialStats.wordsCount === 1 ? "" : "s"}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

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
                  <Feather name="file-text" size={13} color={colors.brandPrimary} />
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
      </View>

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

        <View style={styles.pillRow}>
          <TouchableOpacity
            style={[styles.pill, styles.pillPrimary]}
            onPress={goHome}
            testID="start-pill-home"
          >
            <Text style={styles.pillPrimaryText}>Home</Text>
          </TouchableOpacity>
          {confirmClose ? (
            <View style={styles.confirmGroup}>
              <TouchableOpacity
                style={[styles.pill, styles.pillDanger]}
                onPress={commitClose}
                testID="start-pill-close-confirm"
              >
                <Text style={styles.pillPrimaryText}>{CLOSE_CONFIRM_LABEL}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={cancelClose}
                style={styles.cancelClose}
                hitSlop={8}
                testID="start-pill-close-cancel"
              >
                <Feather name="x" size={13} color={colors.muted} />
                <Text style={styles.cancelCloseText}>Never mind</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.pill, styles.pillSecondary]}
              onPress={armClose}
              testID="start-pill-close"
            >
              <Text style={styles.pillSecondaryText}>{CLOSE_LABEL}</Text>
            </TouchableOpacity>
          )}
        </View>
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
// Unlock sheet — writes attempts + lockout back to storage so a bad
// actor can't just relaunch the app to reset the counter.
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

  // 1-second heartbeat to keep the lockout countdown ticking.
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
      setErrorMsg("That recovery code doesn’t match. Double-check every character.");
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

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: "#FBF6E9",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 360,
  },
  logoBox: {
    width: 240,
    height: 50,
    marginBottom: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    color: colors.onSurface,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  tagline: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2.2,
    marginTop: 8,
    textTransform: "uppercase",
    fontWeight: "600",
    textAlign: "center",
  },
  recentsBlock: {
    width: "100%",
    marginTop: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.5)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  trialCard: {
    width: "100%",
    marginTop: 18,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: "rgba(255,255,255,0.75)",
  },
  trialCardHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  trialCardEyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 1.4,
    fontWeight: "800",
  },
  trialStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  trialStat: {
    flex: 1,
    alignItems: "center",
  },
  trialStatValue: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  trialStatLabel: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    fontWeight: "600",
  },
  trialStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border,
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
  rule: {
    width: 40,
    height: 2,
    backgroundColor: colors.brandPrimary,
    marginTop: 20,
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
    marginTop: 8,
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
  recentsMask: {
    width: "100%",
    marginTop: 20,
    marginBottom: 10,
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.35)",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(0,0,0,0.14)",
    alignItems: "center",
    gap: 4,
    opacity: 0.85,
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
  footer: {
    width: "100%",
    maxWidth: 340,
    alignItems: "stretch",
    gap: 10,
  },
  unlockPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  unlockPillText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  pillRow: {
    flexDirection: "row",
    gap: 12,
  },
  pill: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  pillPrimary: { backgroundColor: colors.brandPrimary },
  pillPrimaryText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  pillSecondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "transparent",
  },
  pillSecondaryText: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  pillDanger: { backgroundColor: colors.danger },
  confirmGroup: { flex: 1, alignItems: "stretch" },
  cancelClose: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 6,
    paddingVertical: 6,
  },
  cancelCloseText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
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
