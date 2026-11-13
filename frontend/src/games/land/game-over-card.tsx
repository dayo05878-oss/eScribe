// Land — Race Debrief card.
// -----------------------------------------------------------------
// Mirror of the Air mission-debrief card, tuned for the Land race:
// shows total laps completed, best lap, total race time, final
// score, per-level breakdown, and the writer's local rank. "Replay"
// resets the race from Lap 0 (prep lane).

import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { LAND_LEVELS } from "./levels";

export type LandLevelStat = {
  level: number;
  score: number;
  lapsInLevel: number;
  bestLapMs: number | null;
  reached: string;
};

export type LandBestMoment = {
  label: string;
  detail: string;
};

export type LandLocalRank = {
  slot: number | null;
  isNewRecord: boolean;
  previousBest: number | null;
};

export type LandRecap = {
  stats: LandLevelStat[];
  moments: LandBestMoment[];
  finalScore: number;
  maxLevel: number;
  lapsCompleted: number;
  totalRaceMs: number;
  bestLapMs: number | null;
  rank: LandLocalRank | null;
};

type Props = {
  reason: string | null;
  recap: LandRecap | null;
  fallbackLevel: number;
  fallbackLevelName: string;
  fallbackScore: number;
  viewportH: number;
  onReplay: () => void;
  onInstantRematch?: () => void;
  onExit?: () => void;
};

export function fmtLap(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "—";
  const m = Math.floor(ms / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const t = Math.floor((ms % 1000) / 100);
  return `${m}:${String(s).padStart(2, "0")}.${t}`;
}

export default function LandGameOverCard({
  reason,
  recap,
  fallbackLevel,
  fallbackLevelName,
  fallbackScore,
  viewportH,
  onReplay,
  onInstantRematch,
  onExit,
}: Props) {
  if (!reason) return null;
  // Cap the card height so the sticky footer (INSTANT REMATCH / REPLAY /
  // EXIT) is always visible in landscape (844x390) without scrolling.
  const maxH = Math.max(220, Math.floor(viewportH * 0.92));
  // Short-screen mode: on landscape phones (viewport height ~390) the
  // full level-breakdown table + rank badge + moments won't fit even
  // after scrolling without pushing the sticky footer out. Below 440
  // px of viewport, trim to the hero stats and top moments and let
  // the per-level breakdown collapse (iter 42).
  const compact = viewportH < 440;
  const rank = recap?.rank ?? null;
  const rematch = onInstantRematch ?? onReplay;
  const trimmedMoments = compact
    ? (recap?.moments ?? []).slice(0, 2)
    : (recap?.moments ?? []);

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={[styles.card, { maxHeight: maxH }]} testID="land-gameover-card">
        <ScrollView
          contentContainerStyle={[
            styles.cardBody,
            compact ? styles.cardBodyCompact : null,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {compact ? null : (
            <Text style={styles.cardKicker}>RACE DEBRIEF</Text>
          )}
          <Text style={[styles.cardTitle, compact ? styles.cardTitleCompact : null]}>
            {reason}
          </Text>

          <View style={styles.statRow}>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>FINAL SCORE</Text>
              <Text style={styles.statValue}>
                {(recap?.finalScore ?? fallbackScore).toLocaleString()}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>REACHED</Text>
              <Text style={styles.statValue}>
                L{recap?.maxLevel ?? fallbackLevel} ·{" "}
                {recap
                  ? LAND_LEVELS[Math.min(LAND_LEVELS.length, recap.maxLevel) - 1]?.name ?? ""
                  : fallbackLevelName}
              </Text>
            </View>
          </View>

          <View style={styles.statRow}>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>LAPS</Text>
              <Text style={styles.statValue}>{recap?.lapsCompleted ?? 0} / 21</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>BEST LAP</Text>
              <Text style={styles.statValue}>{fmtLap(recap?.bestLapMs ?? null)}</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>TOTAL</Text>
              <Text style={styles.statValue}>{fmtLap(recap?.totalRaceMs ?? 0)}</Text>
            </View>
          </View>

          {rank && rank.slot !== null ? (
            <View style={[styles.rankBadge, rank.isNewRecord ? styles.rankBest : null]}>
              <Text style={styles.rankText}>
                {rank.isNewRecord
                  ? "★ NEW PERSONAL BEST"
                  : `#${rank.slot} on your leaderboard`}
              </Text>
              {rank.previousBest !== null && !rank.isNewRecord ? (
                <Text style={styles.rankMeta}>
                  Best: {rank.previousBest.toLocaleString()}
                </Text>
              ) : null}
            </View>
          ) : null}

          {recap && trimmedMoments.length > 0 && !compact ? (
            <View style={styles.momentsBlock}>
              <Text style={styles.sectionLabel}>BEST MOMENTS</Text>
              {trimmedMoments.map((m, i) => (
                <View key={`m-${i}`} style={styles.momentRow}>
                  <Text style={styles.momentLabel}>{m.label}</Text>
                  <Text style={styles.momentDetail}>{m.detail}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Compact mode: inline a one-line summary of the top moment
              so the writer still sees a highlight without pushing
              the rank badge or footer out of view (iter 42). */}
          {recap && trimmedMoments.length > 0 && compact ? (
            <View style={styles.momentStrip}>
              <Text style={styles.momentStripLabel}>★</Text>
              <Text style={styles.momentStripText} numberOfLines={1}>
                {trimmedMoments[0].label} · {trimmedMoments[0].detail}
              </Text>
            </View>
          ) : null}

          {recap && recap.stats.length > 0 && !compact ? (
            <View style={styles.tableBlock}>
              <Text style={styles.sectionLabel}>LEVEL BREAKDOWN</Text>
              <View style={styles.tableHeadRow}>
                <Text style={[styles.th, { flex: 1 }]}>LEVEL</Text>
                <Text style={styles.th}>SCORE</Text>
                <Text style={styles.th}>LAPS</Text>
                <Text style={styles.th}>BEST</Text>
              </View>
              {recap.stats.map((s) => (
                <View key={`lvl-${s.level}`} style={styles.tableRow}>
                  <Text style={[styles.td, { flex: 1 }]} numberOfLines={1}>
                    L{s.level} · {s.reached}
                  </Text>
                  <Text style={styles.td}>{s.score.toLocaleString()}</Text>
                  <Text style={styles.td}>{s.lapsInLevel}</Text>
                  <Text style={styles.td}>{fmtLap(s.bestLapMs)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>

        {/* Sticky footer — always visible, no scroll required.
            A single row keeps vertical real estate for stats + moments
            on short landscape viewports (iter 42). */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.rematchBtn}
            onPress={rematch}
            testID="land-gameover-rematch"
            accessibilityLabel="Instant rematch"
          >
            <Text style={styles.rematchBtnText}>⟳ REMATCH</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={onReplay}
            testID="land-gameover-replay"
            accessibilityLabel="Replay"
          >
            <Text style={styles.secondaryBtnText}>REPLAY</Text>
          </TouchableOpacity>
          {onExit ? (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={onExit}
              testID="land-gameover-exit"
              accessibilityLabel="Exit race"
            >
              <Text style={styles.secondaryBtnText}>EXIT</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(2,6,23,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 20,
  },
  card: {
    width: "100%",
    maxWidth: 560,
    backgroundColor: "#0F172A",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1E293B",
    overflow: "hidden",
    flexShrink: 1,
  },
  cardBody: { padding: 16, paddingBottom: 12, gap: 8 },
  cardBodyCompact: { padding: 12, paddingBottom: 8, gap: 6 },
  cardKicker: {
    color: "#15803D",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2,
  },
  cardTitle: {
    color: "#F9FAFB",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.4,
  },
  cardTitleCompact: {
    fontSize: 15,
    letterSpacing: -0.3,
  },
  momentStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: "#1E293B",
    borderRadius: 8,
    marginTop: 2,
  },
  momentStripLabel: {
    color: "#FDE68A",
    fontSize: 11,
    fontWeight: "900",
  },
  momentStripText: {
    color: "#F9FAFB",
    fontSize: 11,
    fontWeight: "700",
    flexShrink: 1,
  },
  statRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  statCell: {
    flex: 1,
    backgroundColor: "#1E293B",
    padding: 10,
    borderRadius: 10,
  },
  statLabel: {
    color: "#94A3B8",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  statValue: {
    color: "#F9FAFB",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.2,
    marginTop: 2,
  },
  rankBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#1E293B",
    marginTop: 4,
  },
  rankBest: { backgroundColor: "#166534" },
  rankText: {
    color: "#BBF7D0",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  rankMeta: { color: "#CBD5E1", fontSize: 10, fontWeight: "700" },
  momentsBlock: { marginTop: 4, gap: 6 },
  sectionLabel: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.6,
  },
  momentRow: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#1E293B",
  },
  momentLabel: { color: "#F9FAFB", fontSize: 12, fontWeight: "800" },
  momentDetail: { color: "#94A3B8", fontSize: 11, marginTop: 2 },
  tableBlock: { marginTop: 4 },
  tableHeadRow: {
    flexDirection: "row",
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderColor: "#1E293B",
  },
  th: {
    width: 56,
    textAlign: "right",
    color: "#94A3B8",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "#1E293B",
  },
  td: {
    width: 56,
    textAlign: "right",
    color: "#F9FAFB",
    fontSize: 10,
    fontWeight: "700",
  },
  footer: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#1E293B",
    backgroundColor: "#0B1220",
    alignItems: "stretch",
  },
  rematchBtn: {
    flex: 1.4,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "#15803D",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  rematchBtnText: {
    color: "#F0FDF4",
    fontWeight: "900",
    letterSpacing: 1.1,
    fontSize: 13,
  },
  footerRow: { flexDirection: "row", gap: 8 },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  secondaryBtnText: {
    color: "#CBD5E1",
    fontWeight: "900",
    letterSpacing: 1.2,
    fontSize: 12,
  },
});
