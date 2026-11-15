// SALIHUB Elite Debrief — the single purchase surface where writers
// can unlock the Elite level tier (L10-L12) across any or all games,
// and — for writers still on Blueprint or any tier under 7 slots —
// buy the remaining SALIHUB slot picks à la carte via the All Seven
// Games (ASG) add-on instead of climbing the tier ladder.
//
// Four CTAs render in order:
//   1. Elite Bundle         $12.25   — unlocks L10-L12 on all 7 games
//   2. Elite Single (×N)    $2.50    — per-game unlock, one tap each
//   3. ASG Top-Up           $21.25   — unlocks every remaining pick slot
//                                      (only when slotCount < 7)
//   4. ASG Single (×N)      $4.25    — per-game slot unlock
//
// The modal reads unlock state from `useElu` / `useSlotUnlock` so it
// stays in sync when the writer completes a purchase inside the sheet
// — rows flip to a ✓ "Unlocked" chip without a reload.

import Feather from "@react-native-vector-icons/feather";
import { useCallback, useEffect, useMemo, useState } from "react";
import * as Haptics from "expo-haptics";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import ConfettiBurst from "@/src/components/confetti-burst";
import { SALIHUB_GAMES } from "@/src/games/registry";
import { ELITE_GAMES, eliteFor } from "@/src/games/elite-levels";
import {
  ELU_BUNDLE_PER_GAME_USD,
  ELU_PRICE_BUNDLE_USD,
  ELU_PRICE_SINGLE_USD,
  useElu,
} from "@/src/lib/elu";
import {
  ASG_PRICE_SINGLE_USD,
  asgTopUpCostUsd,
  useSlotUnlock,
} from "@/src/lib/slot-unlock";
import {
  purchaseAsgBundle,
  purchaseAsgSingle,
  purchaseEluBundle,
  purchaseEluSingle,
  restoreUnlocks,
} from "@/src/lib/iap";
import { colors } from "@/src/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Current slot count from the picks API — gates the ASG Top-Up CTA. */
  slotCount: number;
  /** Slugs the writer has locked in — excluded from ASG Top-Up pool. */
  pickedSlugs: readonly string[];
};

function fmtUsd(n: number): string {
  return `$${n.toFixed(2)}`;
}

export function EliteDebriefModal({ visible, onClose, slotCount, pickedSlugs }: Props) {
  const elu = useElu();
  const asg = useSlotUnlock();
  const [busy, setBusy] = useState<string | null>(null);
  // Receipt banner shown at the top of the modal after a successful
  // purchase. { label, accent }. Auto-clears in ~2.4s.
  const [receipt, setReceipt] = useState<{ label: string; accent: string } | null>(null);
  // Nonce bumped on each new confetti burst so remounting the
  // component replays the animation even when the previous burst
  // used the same colour. Null = no burst in flight. `variant`
  // controls density: "single" for per-game unlocks, "bundle" for
  // the longer / denser cascade on ELU-bundle and ASG-bundle buys.
  const [burst, setBurst] = useState<
    { accent: string; nonce: number; variant: "single" | "bundle" } | null
  >(null);

  const allElu = useMemo(
    () => SALIHUB_GAMES.every((g) => elu.has(g.slug)),
    [elu],
  );

  // Remaining Elite slots = games where ELU is not yet owned.
  const remainingElu = useMemo(
    () => SALIHUB_GAMES.filter((g) => !elu.has(g.slug)),
    [elu],
  );

  // ASG Top-Up applies only when the tier + any prior ASG still
  // leaves the writer below 7 slots. Excludes slugs that are
  // already picked (so the writer doesn't double-pay for a slot
  // they already hold via their tier).
  const canTopUpSlots = slotCount < 7;
  const topUpCost = asgTopUpCostUsd(slotCount);
  const remainingSlugs = useMemo(() => {
    const picked = new Set(pickedSlugs);
    const extra = new Set(asg.extraSlugs);
    return SALIHUB_GAMES.filter((g) => !picked.has(g.slug) && !extra.has(g.slug));
  }, [pickedSlugs, asg.extraSlugs]);

  // Fire the receipt toast + a confetti burst in one call, tinted
  // with whichever accent fits the purchase (ELU → warm gold;
  // ASG → the specific game's registry accent; bundle → brand).
  // `variant` defaults to "single"; pass "bundle" on full-bundle
  // unlocks for the longer, denser cascade.
  const celebrate = useCallback(
    (label: string, accent: string, variant: "single" | "bundle" = "single") => {
      setReceipt({ label, accent });
      setBurst({ accent, nonce: Date.now(), variant });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {},
        );
      }
    },
    [],
  );

  // Clear the receipt pill after a short display window. The
  // confetti burst clears itself via its `onComplete` callback.
  useEffect(() => {
    if (!receipt) return;
    const t = setTimeout(() => setReceipt(null), 2600);
    return () => clearTimeout(t);
  }, [receipt]);

  const runPurchase = useCallback(
    async (
      key: string,
      action: () => Promise<boolean>,
      onOk: () => Promise<void>,
      success?: { label: string; accent: string; variant?: "single" | "bundle" },
    ) => {
      if (busy) return;
      setBusy(key);
      try {
        const ok = await action();
        if (ok) {
          await onOk();
          if (success) celebrate(success.label, success.accent, success.variant ?? "single");
        } else {
          Alert.alert(
            "Purchase cancelled",
            "The purchase was not completed. Nothing was charged.",
          );
        }
      } catch (e) {
        Alert.alert(
          "Purchase failed",
          e instanceof Error ? e.message : "Something went wrong — please try again.",
        );
      } finally {
        setBusy(null);
      }
    },
    [busy, celebrate],
  );

  const onBuyBundle = useCallback(
    () =>
      runPurchase(
        "elu-bundle",
        purchaseEluBundle,
        async () => {
          await elu.grantAll();
        },
        {
          label: "Elite unlocked across all 7 games",
          accent: "#D4A24A",
          variant: "bundle",
        },
      ),
    [runPurchase, elu],
  );

  const onBuySingle = useCallback(
    (slug: string) => {
      const game = SALIHUB_GAMES.find((g) => g.slug === slug);
      return runPurchase(
        `elu-${slug}`,
        () => purchaseEluSingle(slug),
        async () => {
          await elu.grant(slug);
        },
        {
          label: `Elite unlocked · ${game?.title ?? slug}`,
          accent: game?.accent ?? colors.brandPrimary,
        },
      );
    },
    [runPurchase, elu],
  );

  const onBuySlotBundle = useCallback(
    () =>
      runPurchase(
        "asg-bundle",
        purchaseAsgBundle,
        async () => {
          await asg.grantRemaining([...pickedSlugs, ...asg.extraSlugs]);
        },
        {
          label: "All remaining slots unlocked",
          accent: colors.brandPrimary,
          variant: "bundle",
        },
      ),
    [runPurchase, asg, pickedSlugs],
  );

  const onBuySlotSingle = useCallback(
    (slug: string) => {
      const game = SALIHUB_GAMES.find((g) => g.slug === slug);
      return runPurchase(
        `asg-${slug}`,
        () => purchaseAsgSingle(slug),
        async () => {
          await asg.grant(slug);
        },
        {
          label: `Slot unlocked · ${game?.title ?? slug}`,
          accent: game?.accent ?? colors.brandPrimary,
        },
      );
    },
    [runPurchase, asg],
  );

  // Pull back ELU / ASG non-consumables after a reinstall or on a
  // new device. On native builds this hits RevenueCat; on web /
  // Expo Go / mock it rereads the local AsyncStorage so any hook
  // that mounted before the cache finished loading refreshes.
  // Always shows a receipt toast — either "Restored X unlocks" or
  // "Nothing to restore" so the writer always gets feedback.
  const onRestore = useCallback(async () => {
    if (busy) return;
    setBusy("restore");
    try {
      const { elu: eluCount, asg: asgCount } = await restoreUnlocks();
      const total = eluCount + asgCount;
      let label: string;
      if (total === 0) {
        label = "Nothing to restore yet";
      } else {
        const parts: string[] = [];
        if (eluCount > 0) {
          parts.push(`${eluCount} Elite`);
        }
        if (asgCount > 0) {
          parts.push(`${asgCount} Slot`);
        }
        label = `Restored · ${parts.join(" + ")} unlock${total === 1 ? "" : "s"}`;
      }
      // Use the warm-gold ELU accent when Elite was restored,
      // otherwise the brand blue, otherwise a neutral muted dot.
      const accent =
        eluCount > 0
          ? "#D4A24A"
          : asgCount > 0
            ? colors.brandPrimary
            : colors.textMuted;
      setReceipt({ label, accent });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(
          total > 0
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning,
        ).catch(() => {});
      }
    } catch (e) {
      Alert.alert(
        "Couldn't restore",
        e instanceof Error ? e.message : "Something went wrong — please try again.",
      );
    } finally {
      setBusy(null);
    }
  }, [busy]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        setReceipt(null);
        setBurst(null);
        onClose();
      }}
    >
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              setReceipt(null);
              setBurst(null);
              onClose();
            }}
            style={({ pressed }) => [styles.close, { opacity: pressed ? 0.6 : 1 }]}
            hitSlop={12}
            testID="elite-debrief-close"
          >
            <Feather name="x" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.title}>SALIHUB Debrief</Text>
          <View style={{ width: 22 }} />
        </View>

        {receipt ? (
          <View
            style={[styles.receipt, { borderColor: receipt.accent }]}
            testID="elite-debrief-receipt"
          >
            <View style={[styles.receiptDot, { backgroundColor: receipt.accent }]}>
              <Feather name="check" size={12} color="#fff" />
            </View>
            <Text style={styles.receiptLabel} numberOfLines={2}>
              {receipt.label}
            </Text>
          </View>
        ) : null}

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* ---------- Elite Bundle ---------- */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>ELITE LEVELS</Text>
            <Text style={styles.sectionBlurb}>
              Unlock the top three rooms (L10 · L11 · L12) across every
              game. L1-L9 stay open for everyone.
            </Text>

            <View style={[styles.card, allElu && styles.cardOwned]}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Elite Bundle</Text>
                {allElu ? (
                  <View style={styles.ownedPill}>
                    <Feather name="check" size={12} color={colors.success} />
                    <Text style={styles.ownedPillLabel}>Unlocked</Text>
                  </View>
                ) : (
                  <Text style={styles.cardPrice}>{fmtUsd(ELU_PRICE_BUNDLE_USD)}</Text>
                )}
              </View>
              <Text style={styles.cardBody}>
                All 7 games · {fmtUsd(ELU_BUNDLE_PER_GAME_USD)} per game
                {" "}· {fmtUsd(ELU_PRICE_SINGLE_USD * 7 - ELU_PRICE_BUNDLE_USD)} saved
              </Text>
              {!allElu && (
                <Pressable
                  onPress={onBuyBundle}
                  disabled={!!busy}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { opacity: busy ? 0.55 : pressed ? 0.85 : 1 },
                  ]}
                  testID="elite-bundle-buy"
                >
                  {busy === "elu-bundle" ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnLabel}>
                      Unlock Elite everywhere · {fmtUsd(ELU_PRICE_BUNDLE_USD)}
                    </Text>
                  )}
                </Pressable>
              )}
            </View>

            {/* Per-game list */}
            {remainingElu.length > 0 && (
              <View style={styles.list}>
                <Text style={styles.listHeader}>Or unlock one game at a time</Text>
                {remainingElu.map((g) => {
                  const meta = eliteFor(g.slug);
                  const key = `elu-${g.slug}`;
                  return (
                    <Pressable
                      key={g.slug}
                      onPress={() => onBuySingle(g.slug)}
                      disabled={!!busy}
                      style={({ pressed }) => [
                        styles.row,
                        { opacity: busy ? 0.6 : pressed ? 0.85 : 1 },
                      ]}
                      testID={`elu-single-${g.slug}`}
                    >
                      <View style={[styles.rowSwatch, { backgroundColor: g.accent }]}>
                        <Text style={styles.rowLetter}>{g.letter}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{meta?.title ?? g.title}</Text>
                        <Text style={styles.rowSub} numberOfLines={1}>
                          {meta?.tagline ?? "Elite tier"}
                        </Text>
                      </View>
                      {busy === key ? (
                        <ActivityIndicator color={colors.brandPrimary} />
                      ) : (
                        <Text style={styles.rowPrice}>{fmtUsd(ELU_PRICE_SINGLE_USD)}</Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            )}
            {allElu && (
              <View style={styles.doneBanner}>
                <Feather name="award" size={16} color={colors.success} />
                <Text style={styles.doneBannerText}>
                  Every Elite room is yours. Go crown the bosses.
                </Text>
              </View>
            )}
          </View>

          {/* ---------- ASG Top-Up (only when < 7) ---------- */}
          {canTopUpSlots && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>ALL SEVEN GAMES</Text>
              <Text style={styles.sectionBlurb}>
                You can pick {slotCount} of 7 games at your current tier.
                Unlock the rest here instead of upgrading — same games,
                no tier climb.
              </Text>

              <View style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle}>Unlock remaining slots</Text>
                  <Text style={styles.cardPrice}>{fmtUsd(topUpCost)}</Text>
                </View>
                <Text style={styles.cardBody}>
                  {7 - slotCount} slot{7 - slotCount === 1 ? "" : "s"} · {fmtUsd(ASG_PRICE_SINGLE_USD)} each
                </Text>
                <Pressable
                  onPress={onBuySlotBundle}
                  disabled={!!busy}
                  style={({ pressed }) => [
                    styles.primaryBtnSecondary,
                    { opacity: busy ? 0.55 : pressed ? 0.85 : 1 },
                  ]}
                  testID="asg-bundle-buy"
                >
                  {busy === "asg-bundle" ? (
                    <ActivityIndicator color={colors.textPrimary} />
                  ) : (
                    <Text style={styles.primaryBtnSecondaryLabel}>
                      Unlock all remaining · {fmtUsd(topUpCost)}
                    </Text>
                  )}
                </Pressable>
              </View>

              {remainingSlugs.length > 0 && (
                <View style={styles.list}>
                  <Text style={styles.listHeader}>Or unlock one slot at a time</Text>
                  {remainingSlugs.map((g) => {
                    const key = `asg-${g.slug}`;
                    return (
                      <Pressable
                        key={g.slug}
                        onPress={() => onBuySlotSingle(g.slug)}
                        disabled={!!busy}
                        style={({ pressed }) => [
                          styles.row,
                          { opacity: busy ? 0.6 : pressed ? 0.85 : 1 },
                        ]}
                        testID={`asg-single-${g.slug}`}
                      >
                        <View style={[styles.rowSwatch, { backgroundColor: g.accent }]}>
                          <Text style={styles.rowLetter}>{g.letter}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rowTitle}>{g.title}</Text>
                          <Text style={styles.rowSub}>Unlock a slot for this game</Text>
                        </View>
                        {busy === key ? (
                          <ActivityIndicator color={colors.brandPrimary} />
                        ) : (
                          <Text style={styles.rowPrice}>{fmtUsd(ASG_PRICE_SINGLE_USD)}</Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          <View style={styles.restoreWrap}>
            <Pressable
              onPress={onRestore}
              disabled={!!busy}
              style={({ pressed }) => [
                styles.restoreRow,
                { opacity: busy ? 0.55 : pressed ? 0.75 : 1 },
              ]}
              testID="elite-debrief-restore"
              accessibilityRole="button"
              accessibilityLabel="Restore purchases"
            >
              {busy === "restore" ? (
                <ActivityIndicator color={colors.brandPrimary} size="small" />
              ) : (
                <Feather
                  name="refresh-ccw"
                  size={15}
                  color={colors.brandPrimary}
                />
              )}
              <Text style={styles.restoreLabel}>Restore purchases</Text>
              <Text style={styles.restoreHint} numberOfLines={1}>
                Reinstalled or new device? Pull your unlocks back.
              </Text>
            </Pressable>
          </View>

          <View style={styles.footerNote}>
            <Feather name="info" size={13} color={colors.textMuted} />
            <Text style={styles.footerNoteText}>
              One-time purchases. Restored on reinstall through your App Store
              / Play account. {Platform.OS === "web" ? "Mock checkout on web preview." : ""}
            </Text>
          </View>
        </ScrollView>

        {burst ? (
          <ConfettiBurst
            key={burst.nonce}
            colors={[burst.accent, "#FFFFFF", "#F8D35A", colors.success]}
            variant={burst.variant}
            onComplete={() => setBurst(null)}
            testID="elite-debrief-confetti"
          />
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceSecondary },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  close: { padding: 4 },
  title: { fontSize: 17, fontWeight: "800", color: colors.onSurface, letterSpacing: 0.3 },
  receipt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  receiptDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  receiptLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: colors.onSurface,
  },
  scroll: { padding: 16, paddingBottom: 48, gap: 24 },
  section: { gap: 10 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.4,
    color: colors.brandPrimary,
  },
  sectionBlurb: { fontSize: 13, color: colors.onSurfaceSecondary, lineHeight: 18 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardOwned: { borderColor: colors.success, backgroundColor: colors.surfaceSecondary },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 16, fontWeight: "800", color: colors.onSurface },
  cardPrice: { fontSize: 18, fontWeight: "900", color: colors.brandPrimary },
  cardBody: { fontSize: 13, color: colors.onSurfaceSecondary, lineHeight: 18 },
  primaryBtn: {
    marginTop: 4,
    backgroundColor: colors.brandPrimary,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  primaryBtnLabel: { color: colors.onBrandPrimary, fontSize: 14, fontWeight: "800" },
  primaryBtnSecondary: {
    marginTop: 4,
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.brandPrimary,
  },
  primaryBtnSecondaryLabel: { color: colors.brandPrimary, fontSize: 14, fontWeight: "800" },
  list: { gap: 6, marginTop: 8 },
  listHeader: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.muted,
    letterSpacing: 1,
    marginBottom: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowSwatch: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLetter: { color: "#fff", fontWeight: "900", fontSize: 14 },
  rowTitle: { fontSize: 14, fontWeight: "700", color: colors.onSurface },
  rowSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  rowPrice: { fontSize: 14, fontWeight: "800", color: colors.brandPrimary },
  doneBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    backgroundColor: colors.surface,
    borderRadius: 10,
    marginTop: 4,
  },
  doneBannerText: { color: colors.onSurface, fontSize: 13, fontWeight: "600", flex: 1 },
  ownedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.success,
  },
  ownedPillLabel: { fontSize: 11, color: colors.success, fontWeight: "800" },
  restoreWrap: {
    paddingTop: 8,
  },
  restoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  restoreLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.brandPrimary,
  },
  restoreHint: {
    flex: 1,
    textAlign: "right",
    fontSize: 11,
    color: colors.muted,
  },
  footerNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingTop: 4,
  },
  footerNoteText: { flex: 1, fontSize: 11, color: colors.muted, lineHeight: 15 },
});
