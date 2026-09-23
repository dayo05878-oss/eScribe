// Floating distraction timer for Focus mode. Tap to start / pause; a
// completed 25-minute pomodoro logs +1 session and updates the streak
// (consecutive days with at least one completed session). State is
// persisted via @/src/utils/storage.

import Feather from "@react-native-vector-icons/feather";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";

import { storage } from "@/src/utils/storage";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const DEFAULT_TARGET_SEC = 25 * 60; // Pomodoro
const STATS_TOTAL_KEY = "focus.total_minutes";
const STATS_STREAK_KEY = "focus.streak_days";
const STATS_LAST_DAY_KEY = "focus.last_day";
const STATS_SESSIONS_KEY = "focus.total_sessions";

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function DistractionTimer({ visible, textColor }: { visible: boolean; textColor: string }) {
  const styles = useStyles();
  const { colors } = useTheme();

  const [remaining, setRemaining] = useState(DEFAULT_TARGET_SEC);
  const [running, setRunning] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showCelebrate, setShowCelebrate] = useState(false);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);
  const [sessions, setSessions] = useState(0);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load stats on mount.
  useEffect(() => {
    (async () => {
      const t = (await storage.getItem<number>(STATS_TOTAL_KEY, 0)) ?? 0;
      const s = (await storage.getItem<number>(STATS_STREAK_KEY, 0)) ?? 0;
      const c = (await storage.getItem<number>(STATS_SESSIONS_KEY, 0)) ?? 0;
      setTotal(t);
      setStreak(s);
      setSessions(c);
    })();
  }, []);

  const finish = useCallback(async () => {
    setRunning(false);
    if (tick.current) clearInterval(tick.current);
    tick.current = null;

    // Log completion
    const minutes = Math.round(DEFAULT_TARGET_SEC / 60);
    const nextTotal = total + minutes;
    const nextSessions = sessions + 1;
    const today = todayKey();
    const lastDay = await storage.getItem<string>(STATS_LAST_DAY_KEY, "");
    let nextStreak = streak;
    if (lastDay !== today) {
      // If yesterday had a session, extend the streak; otherwise reset to 1.
      const yesterday = (() => {
        const d = new Date();
        d.setDate(d.getDate() - 1);
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      })();
      nextStreak = lastDay === yesterday ? streak + 1 : 1;
      await storage.setItem(STATS_LAST_DAY_KEY, today);
    }
    setTotal(nextTotal);
    setSessions(nextSessions);
    setStreak(nextStreak);
    await storage.setItem(STATS_TOTAL_KEY, nextTotal);
    await storage.setItem(STATS_SESSIONS_KEY, nextSessions);
    await storage.setItem(STATS_STREAK_KEY, nextStreak);
    setRemaining(DEFAULT_TARGET_SEC);
    setShowCelebrate(true);
  }, [total, sessions, streak]);

  useEffect(() => {
    if (!running) {
      if (tick.current) clearInterval(tick.current);
      tick.current = null;
      return;
    }
    tick.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          // schedule finish outside setState
          setTimeout(() => finish(), 0);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, [running, finish]);

  const mm = Math.floor(remaining / 60);
  const ss = remaining % 60;
  const label = `${pad(mm)}:${pad(ss)}`;

  const progress = useMemo(() => 1 - remaining / DEFAULT_TARGET_SEC, [remaining]);
  const filledDots = Math.round(progress * 12);

  const reset = () => {
    setRunning(false);
    setRemaining(DEFAULT_TARGET_SEC);
  };

  if (!visible) return null;

  return (
    <>
      <View style={styles.wrap} testID="distraction-timer">
        <TouchableOpacity
          onPress={() => setRunning((r) => !r)}
          style={styles.button}
          testID={running ? "timer-pause" : "timer-start"}
          accessibilityLabel={running ? "Pause timer" : "Start timer"}
        >
          <Feather
            name={running ? "pause" : "play"}
            size={12}
            color={textColor}
          />
          <Text style={[styles.timerText, { color: textColor }]}>{label}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowStats(true)}
          hitSlop={10}
          style={styles.smallButton}
          testID="timer-stats"
        >
          <Feather name="award" size={12} color={textColor} />
        </TouchableOpacity>
        {running || remaining !== DEFAULT_TARGET_SEC ? (
          <TouchableOpacity onPress={reset} hitSlop={10} style={styles.smallButton} testID="timer-reset">
            <Feather name="rotate-ccw" size={12} color={textColor} />
          </TouchableOpacity>
        ) : null}
        <View style={styles.dots}>
          {Array.from({ length: 12 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i < filledDots ? textColor : `${textColor}33` },
              ]}
            />
          ))}
        </View>
      </View>

      {/* Stats modal */}
      <Modal
        visible={showStats}
        transparent
        animationType="fade"
        onRequestClose={() => setShowStats(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setShowStats(false)}>
          <Pressable style={styles.statsCard} onPress={() => {}} testID="timer-stats-modal">
            <Text style={styles.statsEyebrow}>FOCUS STATS</Text>
            <Text style={styles.statsTitle}>Your writing streak</Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{streak}</Text>
                <Text style={styles.statLabel}>day streak</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{sessions}</Text>
                <Text style={styles.statLabel}>sessions</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{total}</Text>
                <Text style={styles.statLabel}>minutes</Text>
              </View>
            </View>
            <Text style={styles.statsHint}>
              Complete a 25-minute session today to keep the streak alive.
            </Text>
            <TouchableOpacity
              style={styles.doneBtn}
              onPress={() => setShowStats(false)}
              testID="timer-stats-close"
            >
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Celebrate modal */}
      <Modal
        visible={showCelebrate}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCelebrate(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setShowCelebrate(false)}>
          <Pressable style={styles.statsCard} onPress={() => {}} testID="timer-celebrate">
            <Feather name="star" size={28} color={colors.brandPrimary} />
            <Text style={styles.statsTitle}>Session complete!</Text>
            <Text style={styles.statsHint}>
              {`You wrote for 25 minutes. ${streak} day streak, ${sessions} sessions total.`}
            </Text>
            <TouchableOpacity
              style={styles.doneBtn}
              onPress={() => setShowCelebrate(false)}
              testID="timer-celebrate-close"
            >
              <Text style={styles.doneBtnText}>Keep going</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.md,
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  button: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 4 },
  smallButton: { paddingHorizontal: 4 },
  timerText: { fontSize: 12, fontWeight: "600", fontVariant: ["tabular-nums"] },
  dots: { flexDirection: "row", gap: 2, paddingLeft: 4 },
  dot: { width: 4, height: 4, borderRadius: 2 },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  statsCard: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.xl,
    width: "100%",
    maxWidth: 360,
    gap: spacing.sm,
    alignItems: "flex-start",
  },
  statsEyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
  },
  statsTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "700" },
  statsRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.sm, width: "100%" },
  statBox: {
    flex: 1,
    padding: spacing.md,
    borderRadius: 4,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
  },
  statNumber: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  statLabel: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 1,
    marginTop: 4,
    textTransform: "uppercase",
  },
  statsHint: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: spacing.sm },
  doneBtn: {
    marginTop: spacing.md,
    alignSelf: "flex-end",
    backgroundColor: colors.brandPrimary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm + 2,
    borderRadius: 4,
  },
  doneBtnText: { color: colors.onBrandPrimary, fontWeight: "600" },
}));
