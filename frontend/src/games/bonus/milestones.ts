// Baby Basha Germ — Combo milestone definitions.
// -----------------------------------------------------------------
// Shared between the canvas (which awards bonuses when the writer
// crosses a threshold) and the game-over debrief card (which shows
// a permanent per-run badge for every milestone the run earned).
//
// The reward ladder deliberately mirrors the owner spec: Bronze
// Pacifier at x5, Gold Rattle at x8, Platinum Sippy Cup at x10.

export type MilestoneKey = "bronze" | "gold" | "platinum";

export type Milestone = {
  key: MilestoneKey;
  threshold: number;
  label: string;
  emoji: string;
  bonus: number;
  color: string;
};

export const MILESTONES: readonly Milestone[] = [
  {
    key: "bronze",
    threshold: 5,
    label: "Bronze Pacifier",
    emoji: "🏅",
    bonus: 200,
    color: "#CA8A04",
  },
  {
    key: "gold",
    threshold: 8,
    label: "Gold Rattle",
    emoji: "🥇",
    bonus: 500,
    color: "#F59E0B",
  },
  {
    key: "platinum",
    threshold: 10,
    label: "Platinum Sippy Cup",
    emoji: "🏆",
    bonus: 1200,
    color: "#E0E7FF",
  },
] as const;

export function milestoneByKey(key: MilestoneKey): Milestone {
  // Safe: the MilestoneKey union mirrors the MILESTONES list.
  return MILESTONES.find((m) => m.key === key)!;
}
