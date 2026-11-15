// Baby Basha Germ — game-over debrief card.
// -----------------------------------------------------------------
// Shown at the end of every run. Mirrors the other SALIHUB games'
// debrief shape: score, run stats, local-rank badge, zone/level
// breakdown, and REPLAY / EXIT actions.

import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BBG_LEVELS } from "./levels";
import { MILESTONES, type MilestoneKey } from "./milestones";

export type BBGLocalRank = {
  slot: number | null;
  isNewRecord: boolean;
  previousBest: number | null;
};

export type BBGLevelStat = {
  level: number;
  score: number;
  germsBashed: number;
  reached: string;           // level name
};

export type BBGRecap = {
  stats: BBGLevelStat[];
  finalScore: number;
  maxLevel: number;
  germsBashed: number;
  maxCombo: number;
  totalRunMs: number;
  rank: BBGLocalRank | null;
  milestones: MilestoneKey[];        // which trophy badges were earned
};

type Props = {
  reason: string | null;
  recap: BBGRecap | null;
  fallbackLevel: number;
  fallbackLevelName: string;
  fallbackScore: number;
  viewportH: number;
  onReplay: () => void;
  onExit?: () => void;
};

function fmtRun(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const m = Math.floor(ms / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export default function BBGGameOverCard({
  reason,
  recap,
  fallbackLevel,
  fallbackLevelName,
  fallbackScore,
  viewportH,
  onReplay,
  onExit,
}: Props) {
  if (!reason) return null;
  const maxCardH = Math.min(viewportH * 0.86, 540);
  return (
    <View style={styles.backdrop} pointerEvents="auto" testID="bbg-gameover">
      <View style={[styles.card, { maxHeight: maxCardH }]}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollInner}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>Bath Time</Text>
          <Text style={styles.reason}>{reason}</Text>

          <View style={styles.topRow}>
            <Stat label="SCORE" value={String(recap?.finalScore ?? fallbackScore)} />
            <Stat
              label="LEVEL"
              value={`L${recap?.maxLevel ?? fallbackLevel}`}
              sub={recap ? BBG_LEVELS[recap.maxLevel - 1]?.name : fallbackLevelName}
            />
            <Stat
              label="GERMS"
              value={String(recap?.germsBashed ?? 0)}
            />
          </View>

          <View style={styles.topRow}>
            <Stat label="PEAK COMBO" value={`x${recap?.maxCombo ?? 1}`} />
            <Stat label="RUN TIME" value={fmtRun(recap?.totalRunMs ?? 0)} />
          </View>

          {/* Trophy row — Bronze / Gold / Platinum badges earned */}
          <Text style={styles.section}>Trophies</Text>
          <View style={styles.trophyRow}>
            {MILESTONES.map((m) => {
              const earned = recap?.milestones?.includes(m.key) ?? false;
              return (
                <View
                  key={m.key}
                  style={[
                    styles.trophyPill,
                    earned
                      ? { borderColor: m.color, backgroundColor: m.color }
                      : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.trophyEmoji,
                      earned ? null : styles.trophyEmojiOff,
                    ]}
                  >
                    {m.emoji}
                  </Text>
                  <Text
                    style={[
                      styles.trophyLabel,
                      earned ? { color: "#0F172A" } : null,
                    ]}
                    numberOfLines={1}
                  >
                    {m.label}
                  </Text>
                  <Text
                    style={[
                      styles.trophyBonus,
                      earned ? { color: "#0F172A" } : null,
                    ]}
                  >
                    x{m.threshold} · +{m.bonus}
                  </Text>
                </View>
              );
            })}
          </View>

          {recap?.rank?.isNewRecord ? (
            <View style={styles.record}>
              <Text style={styles.recordText}>🍼 NEW LOCAL #1 — SIPPY CUP</Text>
              {recap.rank.previousBest != null && recap.rank.previousBest > 0 ? (
                <Text style={styles.recordPrev}>
                  Previous best: {recap.rank.previousBest.toLocaleString()}
                </Text>
              ) : (
                <Text style={styles.recordPrev}>First time on the podium.</Text>
              )}
            </View>
          ) : recap?.rank?.slot ? (
            <Text style={styles.rank}>Local slot #{recap.rank.slot}</Text>
          ) : null}

          {(recap?.stats.length ?? 0) > 0 ? (
            <>
              <Text style={styles.section}>Per-level breakdown</Text>
              {recap!.stats.map((s) => (
                <View key={`lv-${s.level}`} style={styles.statRow}>
                  <Text style={styles.statRowLevel}>L{s.level}</Text>
                  <Text style={styles.statRowName}>{s.reached}</Text>
                  <Text style={styles.statRowScore}>
                    {s.score > 0 ? `+${s.score}` : s.score}
                  </Text>
                </View>
              ))}
            </>
          ) : null}

          {/* Locked tier teaser — the Backyard zone is on the ladder
              but not yet playable. Show the three rows dimmed so
              writers can see exactly what's coming next. */}
          {BBG_LEVELS.some((lv) => lv.locked) ? (
            <>
              <Text style={styles.section}>Upgrade tier · locked</Text>
              {BBG_LEVELS.filter((lv) => lv.locked).map((lv) => (
                <View key={`locked-${lv.n}`} style={[styles.statRow, styles.lockedRow]}>
                  <Text style={[styles.statRowLevel, styles.lockedText]}>
                    L{lv.n}
                  </Text>
                  <Text style={[styles.statRowName, styles.lockedText]}>
                    {lv.name}
                  </Text>
                  <Text style={styles.lockedBadge}>🔒</Text>
                </View>
              ))}
              <Text style={styles.lockedFoot}>
                Backyard zone — Mutant Fleas, Sneeze Clouds, and Lord
                Influenza unlock in a future release.
              </Text>
            </>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.btn, styles.btnPrimary]}
            onPress={onReplay}
            testID="bbg-replay"
          >
            <Text style={styles.btnPrimaryText}>REPLAY</Text>
          </TouchableOpacity>
          {onExit ? (
            <TouchableOpacity
              style={[styles.btn, styles.btnGhost]}
              onPress={onExit}
              testID="bbg-exit"
            >
              <Text style={styles.btnGhostText}>EXIT</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(2,6,23,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    zIndex: 90,
  },
  card: {
    width: "100%",
    maxWidth: 520,
    borderRadius: 16,
    backgroundColor: "#F8FAFC",
    borderWidth: 2,
    borderColor: "#7C3AED",
    overflow: "hidden",
  },
  scroll: { flexShrink: 1 },
  scrollInner: { padding: 18, gap: 10 },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: -0.4,
  },
  reason: {
    fontSize: 12,
    color: "#334155",
    lineHeight: 16,
    marginBottom: 6,
  },
  topRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  statBox: {
    flex: 1,
    minWidth: 92,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#EDE9FE",
    borderWidth: 1,
    borderColor: "#7C3AED",
  },
  statLabel: {
    fontSize: 9,
    letterSpacing: 1.4,
    color: "#5B21B6",
    fontWeight: "900",
  },
  statValue: {
    color: "#0F172A",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.3,
    marginTop: 2,
  },
  statSub: {
    color: "#64748B",
    fontSize: 10,
    marginTop: 2,
  },
  record: {
    marginTop: 4,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#FDE68A",
    borderWidth: 1,
    borderColor: "#F59E0B",
    alignItems: "center",
  },
  recordText: {
    color: "#78350F",
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  recordPrev: {
    color: "#78350F",
    fontSize: 11,
    fontStyle: "italic",
    marginTop: 2,
  },
  rank: {
    color: "#475569",
    fontSize: 11,
    fontStyle: "italic",
  },
  section: {
    marginTop: 6,
    color: "#5B21B6",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  statRowLevel: {
    color: "#7C3AED",
    fontWeight: "900",
    fontSize: 11,
    minWidth: 24,
  },
  statRowName: {
    flex: 1,
    color: "#0F172A",
    fontSize: 12,
  },
  statRowScore: {
    color: "#0F172A",
    fontSize: 12,
    fontWeight: "900",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    backgroundColor: "#F1F5F9",
    borderTopWidth: 1,
    borderTopColor: "#CBD5E1",
  },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 44,
    justifyContent: "center",
  },
  btnPrimary: {
    backgroundColor: "#7C3AED",
  },
  btnPrimaryText: {
    color: "#F5F3FF",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  btnGhost: {
    borderWidth: 1,
    borderColor: "#7C3AED",
    backgroundColor: "transparent",
  },
  btnGhostText: {
    color: "#7C3AED",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  trophyRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
  },
  trophyPill: {
    flex: 1,
    minWidth: 92,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "rgba(124,58,237,0.35)",
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    gap: 2,
  },
  trophyEmoji: {
    fontSize: 20,
  },
  trophyEmojiOff: {
    opacity: 0.3,
  },
  trophyLabel: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.3,
    textAlign: "center",
  },
  trophyBonus: {
    color: "#64748B",
    fontSize: 9,
    letterSpacing: 0.4,
  },
  lockedRow: {
    opacity: 0.55,
    // React Native uses `borderStyle` (applies to all sides);
    // `borderBottomStyle` is a web-only shorthand and errors in
    // Metro's TS checker. The visual read of "locked" is already
    // carried by the 0.55 opacity + lockedText grey, so leaving a
    // dashed border off is fine.
    borderStyle: "dashed",
  },
  lockedText: {
    color: "#64748B",
  },
  lockedBadge: {
    fontSize: 12,
  },
  lockedFoot: {
    marginTop: 6,
    color: "#64748B",
    fontSize: 10,
    fontStyle: "italic",
    letterSpacing: 0.2,
  },
});
