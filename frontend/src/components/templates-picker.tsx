// Templates picker bottom sheet — grouped by category, with version tags,
// info dialog per template, and 2-column tablet layout. Locked templates
// above the user's effective tier show a "Requires upgrade" chip and
// route to the paywall on tap.

import Feather from "@react-native-vector-icons/feather";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

import { api } from "@/src/lib/api";
import { tierRank, tierVersion, useEntitlements } from "@/src/lib/entitlements";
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
  const { width } = useWindowDimensions();
  const twoCol = width >= 720; // tablet / landscape
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");

  const { data, isLoading } = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
    enabled: visible,
  });

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const items = (data ?? []).filter((t: any) => {
      if (category !== "All" && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (tierVersion(t.min_tier as Tier) ?? "").toLowerCase().includes(q) ||
        (TIER_INFO[t.min_tier as Tier]?.name ?? "").toLowerCase().includes(q)
      );
    });
    const map = new Map<string, typeof data>();
    items.forEach((t) => {
      const arr = map.get(t.category) ?? [];
      (arr as any).push(t);
      map.set(t.category, arr as any);
    });
    return map;
  }, [data, search, category]);

  const resultCount = useMemo(() => {
    let n = 0;
    grouped.forEach((arr) => (n += (arr as any).length));
    return n;
  }, [grouped]);

  const showInfo = (t: any) => {
    const tier = t.min_tier as Tier;
    const version = tierVersion(tier);
    const tierName = TIER_INFO[tier].name;
    const locked = tierRank(ent.effectiveTier) < tierRank(tier);
    const tierLine =
      tier === "blueprint"
        ? `Available in ${version} — included with Blueprint.`
        : `Available in ${version} — ${tierName} tier.`;
    const upgradeLine = locked
      ? `\n\nRequires upgrade to ${tierName} to use this template.`
      : "";
    const attributionLine = t.attribution
      ? `\n\nSource:\n${t.attribution}`
      : "";

    Alert.alert(
      t.name,
      `${tierLine}\n\n${t.description}${attributionLine}${upgradeLine}`,
      locked
        ? [
            { text: "Close", style: "cancel" },
            { text: "See upgrade options", onPress: () => onUpgrade() },
          ]
        : [{ text: "OK" }],
    );
  };

  if (!visible) return null;

  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={() => {}} testID="templates-picker">
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>NEW FROM TEMPLATE</Text>
            <Text style={styles.title}>Ready-to-open</Text>
            <Text style={styles.subtitle}>
              Tap a template to open it, or tap the info icon to see which version it lives in.
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={12} testID="templates-close">
            <Feather name="x" size={20} color={colors.onSurface} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrap}>
          <Feather name="search" size={16} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search templates by name, category, tier…"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            testID="templates-search-input"
          />
          {search.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearch("")}
              hitSlop={10}
              testID="templates-search-clear"
            >
              <Feather name="x" size={16} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catChipRow}
          testID="templates-category-chips"
        >
          {(["All", ...CATEGORY_ORDER] as const).map((c) => {
            const active = category === c;
            return (
              <TouchableOpacity
                key={c}
                onPress={() => setCategory(c)}
                style={[styles.catChip, active && styles.catChipActive]}
                testID={`templates-cat-${c.replace(/[^A-Za-z0-9]/g, "_")}`}
              >
                <Text
                  style={[
                    styles.catChipText,
                    active && styles.catChipTextActive,
                  ]}
                >
                  {c}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {isLoading ? (
          <View style={{ padding: spacing.xl, alignItems: "center" }}>
            <ActivityIndicator color={colors.brandPrimary} />
          </View>
        ) : resultCount === 0 ? (
          <View style={styles.emptyBox} testID="templates-empty">
            <Feather name="search" size={22} color={colors.muted} />
            <Text style={styles.emptyText}>
              No templates match &ldquo;{search}&rdquo;.
            </Text>
          </View>
        ) : (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: spacing.xxl }}
            showsVerticalScrollIndicator
            nestedScrollEnabled
          >
            {CATEGORY_ORDER.map((cat) => {
              const items = (grouped.get(cat) as any) ?? [];
              if (items.length === 0) return null;
              return (
                <View key={cat} style={styles.categoryBlock}>
                  <Text style={styles.categoryTitle}>{cat}</Text>
                  <View style={twoCol ? styles.grid : undefined}>
                    {items.map((t: any) => {
                      const tier = t.min_tier as Tier;
                      const version = tierVersion(tier);
                      const locked =
                        tierRank(ent.effectiveTier) < tierRank(tier);
                      const tierName = TIER_INFO[tier].name;
                      return (
                        <View
                          key={t.id}
                          style={twoCol ? styles.gridItem : undefined}
                        >
                          <TouchableOpacity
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
                                color={
                                  locked ? colors.muted : colors.brandPrimary
                                }
                              />
                            </View>
                            <View style={styles.rowMain}>
                              <Text
                                style={[
                                  styles.rowName,
                                  locked && { opacity: 0.6 },
                                ]}
                              >
                                {t.name}
                              </Text>
                              <View style={styles.versionRow}>
                                <View
                                  style={[
                                    styles.versionChip,
                                    tier === "blueprint" && styles.versionChipFree,
                                  ]}
                                >
                                  <Text style={styles.versionChipText}>
                                    {version}
                                  </Text>
                                </View>
                                {t.orientation === "landscape" ? (
                                  <View style={styles.landscapeChip}>
                                    <View style={styles.landscapeMini} />
                                    <Text style={styles.landscapeChipText}>
                                      LANDSCAPE
                                    </Text>
                                  </View>
                                ) : null}
                                <Text
                                  style={styles.versionHint}
                                  numberOfLines={1}
                                >
                                  {tier === "blueprint"
                                    ? "Blueprint tier"
                                    : `${tierName} tier`}
                                </Text>
                              </View>
                              <Text style={styles.rowHint}>
                                {t.description}
                              </Text>
                            </View>
                            <View style={styles.rowSide}>
                              <TouchableOpacity
                                onPress={() => showInfo(t)}
                                hitSlop={10}
                                style={styles.infoBtn}
                                testID={`template-info-${t.id}`}
                              >
                                <Feather
                                  name="info"
                                  size={16}
                                  color={colors.muted}
                                />
                              </TouchableOpacity>
                              {busyId === t.id ? (
                                <ActivityIndicator
                                  color={colors.brandPrimary}
                                />
                              ) : locked ? (
                                <View style={styles.tierChip}>
                                  <Feather
                                    name="lock"
                                    size={10}
                                    color={colors.onBrandTertiary}
                                  />
                                  <Text style={styles.tierChipText}>
                                    UPGRADE
                                  </Text>
                                </View>
                              ) : (
                                <Feather
                                  name="chevron-right"
                                  size={16}
                                  color={colors.muted}
                                />
                              )}
                            </View>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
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
    // Bottom-sheet flex trap: without minHeight:0 / flexShrink:1 the
    // sheet grows to content-size on Android and the inner ScrollView
    // spills past the visible bounds, freezing scroll in the lower half.
    minHeight: 0,
    flexShrink: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
  },
  title: { color: colors.onSurface, fontSize: 22, fontWeight: "700", marginTop: 2 },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 14,
    paddingVertical: 0,
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxl,
    gap: spacing.sm,
  },
  emptyText: { color: colors.muted, fontSize: 13 },

  catChipRow: {
    flexDirection: "row",
    gap: 6,
    paddingBottom: spacing.sm,
    paddingRight: spacing.md,
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  catChipActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  catChipText: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  catChipTextActive: {
    color: colors.onBrandPrimary,
  },

  categoryBlock: { marginTop: spacing.md },
  categoryTitle: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -6,
  },
  gridItem: {
    width: "50%",
    paddingHorizontal: 6,
  },

  row: {
    flexDirection: "row",
    alignItems: "flex-start",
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
  rowMain: { flex: 1, minWidth: 0 },
  rowSide: {
    alignItems: "flex-end",
    gap: 6,
  },
  rowName: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "600",
    flexWrap: "wrap",
  },
  versionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    flexWrap: "wrap",
  },
  versionChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
  },
  versionChipFree: {
    backgroundColor: colors.success,
  },
  versionChipText: {
    color: colors.onBrandTertiary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  landscapeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: colors.surface,
  },
  landscapeMini: {
    width: 12,
    height: 8,
    borderRadius: 1,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: "transparent",
  },
  landscapeChipText: {
    color: colors.brandPrimary,
    fontSize: 9,
    letterSpacing: 0.8,
    fontWeight: "800",
  },
  versionHint: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "500",
    letterSpacing: 0.4,
  },
  rowHint: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15,
    flexWrap: "wrap",
  },
  infoBtn: {
    padding: 4,
  },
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
