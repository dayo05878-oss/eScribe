// Live championship standings overlay — L12 only.
// -----------------------------------------------------------------
// Top-right widget showing the current points table across the
// 3-race elite tier (L10 Blind + L11 Grudge + L12 Championship).
// Rendered only while the player is in L12.

import { StyleSheet, Text, View } from "react-native";
import { ChampionshipEntrant, standings } from "./championship";

type Props = {
  entrants: ChampionshipEntrant[];
  currentRacePositions?: Record<ChampionshipEntrant["id"], number>;
};

export default function StandingsOverlay({ entrants, currentRacePositions }: Props) {
  const sorted = standings(entrants);
  return (
    <View style={styles.wrap} pointerEvents="none" testID="land-standings-overlay">
      <Text style={styles.header}>CHAMPIONSHIP</Text>
      {sorted.map((e, i) => {
        const livePos = currentRacePositions?.[e.id];
        const isPlayer = e.id === "PLAYER";
        return (
          <View
            key={e.id}
            style={[styles.row, isPlayer ? styles.rowPlayer : null]}
          >
            <Text style={[styles.pos, isPlayer ? styles.textPlayer : null]}>
              {i + 1}
            </Text>
            <Text
              style={[styles.name, isPlayer ? styles.textPlayer : null]}
              numberOfLines={1}
            >
              {e.name}
            </Text>
            {livePos ? (
              <Text style={[styles.live, isPlayer ? styles.textPlayer : null]}>
                P{livePos}
              </Text>
            ) : null}
            <Text style={[styles.pts, isPlayer ? styles.textPlayer : null]}>
              {e.points}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 44,
    right: 12,
    minWidth: 150,
    maxWidth: 190,
    backgroundColor: "rgba(15,23,42,0.88)",
    borderWidth: 1,
    borderColor: "#F59E0B",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    zIndex: 8,
  },
  header: {
    color: "#F59E0B",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
    textAlign: "center",
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 2,
    gap: 4,
  },
  rowPlayer: {
    backgroundColor: "rgba(245,158,11,0.18)",
    borderRadius: 4,
    paddingHorizontal: 2,
  },
  pos: {
    color: "#CBD5E1",
    fontSize: 10,
    fontWeight: "900",
    width: 12,
  },
  name: {
    flex: 1,
    color: "#F8FAFC",
    fontSize: 10,
    fontWeight: "700",
  },
  live: {
    color: "#94A3B8",
    fontSize: 9,
    fontWeight: "700",
  },
  pts: {
    color: "#F59E0B",
    fontSize: 11,
    fontWeight: "900",
    width: 24,
    textAlign: "right",
  },
  textPlayer: {
    color: "#FDE68A",
  },
});
