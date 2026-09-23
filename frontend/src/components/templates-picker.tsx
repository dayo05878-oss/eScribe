// Templates picker bottom sheet — grouped by category, locks templates
// above the user's effective tier.

import Feather from "@react-native-vector-icons/feather";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { api } from "@/src/lib/api";
import { tierRank, useEntitlements } from "@/src/lib/entitlements";
import { TIER_INFO, type Tier } from "@/src/lib/iap";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const CATEGORY_ORDER = [
  "Agility & Plans",
  "Business & Office",
  "Career & HR",
  "Data & Forms",
];

export function TemplatesPicker({
  visible,
  onClose,
  onPick,
  onUpgrade,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (templateId: string) => void;
  onUpgrade: () => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const ent = useEntitlements();
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
    enabled: visible,
  });

  const grouped = useMemo(() => {
    const map = new Map<string, typeof data>();
    (data ?? []).forEach((t) => {
      const arr = map.get(t.category) ?? [];
      (arr as any).push(t);
      map.set(t.category, arr as any);
    });
    return map;
  }, [data]);

  if (!visible) return null;

  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={() => {}} testID="templates-picker">
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>NEW FROM TEMPLATE</Text>
            <Text style={styles.title}>Ready-to-open</Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={12} testID="templates-close">
            <Feather name="x" size={20} color={colors.onSurface} />
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={{ padding: spacing.xl, alignItems: "center" }}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxl }}>
            {CATEGORY_ORDER.map((cat) => {
              const items = (grouped.get(cat) as any) ?? [];
              if (items.length === 0) return null;
              return (
                <View key={cat} style={styles.categoryBlock}>
                  <Text style={styles.categoryTitle}>{cat}</Text>
                  {items.map((t: any) => {
                    const locked = tierRank(ent.effectiveTier) < tierRank(t.min_tier as Tier);
                    const tierName = TIER_INFO[t.min_tier as Tier].name;
                    return (
                      <TouchableOpacity
                        key={t.id}
                        style={[styles.row, locked && styles.rowLocked]}
                        onPress={async () => {
                          if (locked) {
                            onUpgrade();
                            return;
                          }
                          setBusyId(t.id);
                          try {
                            await onPick(t.id);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        testID={`template-${t.id}`}
                      >
                        <View style={styles.rowIcon}>
                          <Feather
                            name={t.icon as any}
                            size={18}
                            color={locked ? colors.muted : colors.brandPrimary}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.rowName, locked && { opacity: 0.6 }]}>
                            {t.name}
                          </Text>
                          <Text style={styles.rowHint} numberOfLines={2}>
                            {t.description}
                          </Text>
                        </View>
                        {busyId === t.id ? (
                          <ActivityIndicator color={colors.brandPrimary} />
                        ) : locked ? (
                          <View style={styles.tierChip}>
                            <Feather
                              name="lock"
                              size={10}
                              color={colors.onBrandTertiary}
                            />
                            <Text style={styles.tierChipText}>{tierName.toUpperCase()}</Text>
                          </View>
                        ) : (
                          <Feather name="chevron-right" size={16} color={colors.muted} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        )}
      </Pressable>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    padding: spacing.lg,
    maxHeight: "92%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
  },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: "700", marginTop: 2 },

  categoryBlock: { marginTop: spacing.md },
  categoryTitle: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 6,
    backgroundColor: colors.surfaceSecondary,
    marginBottom: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowLocked: {
    backgroundColor: colors.surface,
    borderStyle: "dashed",
    borderColor: colors.borderStrong,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  rowName: { color: colors.onSurface, fontSize: 14, fontWeight: "600" },
  rowHint: { color: colors.muted, fontSize: 11, marginTop: 2, lineHeight: 15 },
  tierChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.brandTertiary,
  },
  tierChipText: {
    color: colors.onBrandTertiary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
}));
