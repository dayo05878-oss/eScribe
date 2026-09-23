// Documents — the browse view (tab 1). Top chips now let the writer:
//   * New here → jump straight to the Home / template picker
//   * Saved   → your saved documents (default)
//   * Import  → open the import-source sheet (device / drive / email / whatsapp)
//   * View others → higher-tier templates parked behind an upgrade, each
//                   numbered a/b/c… to match the Home landing screen.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/build/react-navigation/bottom-tabs";
import { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/src/components/app-header";
import { ImportSheet } from "@/src/components/import-sheet";
import { Paywall } from "@/src/components/paywall";
import { api, DocumentListItem } from "@/src/lib/api";
import { useAuth } from "@/src/lib/auth";
import { useBackground } from "@/src/lib/background";
import { tierRank, useEntitlements } from "@/src/lib/entitlements";
import { TIER_INFO, type Tier } from "@/src/lib/iap";
import { usesNativeTabs } from "@/src/navigation";
import { makeStyles, spacing, useTheme } from "@/src/theme";

type Filter = "new-here" | "saved" | "import" | "view-others";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "new-here", label: "New here" },
  { key: "saved", label: "Saved" },
  { key: "import", label: "Import" },
  { key: "view-others", label: "View others" },
];

const NUMBERS = "abcdefghijklmnopqrstuvwxyz";

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const same = d.toDateString() === now.toDateString();
    if (same) {
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function DocumentsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight() ?? 0;
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const auth = useAuth();
  const ent = useEntitlements();
  const { bg } = useBackground();
  const { width } = useWindowDimensions();
  const twoCol = width >= 720;
  const [filter, setFilter] = useState<Filter>("saved");
  const [showPaywall, setShowPaywall] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [sortMode, setSortMode] = useState<"version" | "category">("version");

  const { data, isRefetching, refetch } = useQuery({
    queryKey: ["documents", auth.user?.user_id ?? null],
    queryFn: () => api.listDocuments(),
  });

  const { data: templates } = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
  });

  const parkedTemplates = useMemo(() => {
    const list = (templates ?? []).filter(
      (t) => tierRank(t.min_tier as Tier) > tierRank(ent.effectiveTier),
    );
    const sorted = [...list];
    if (sortMode === "version") {
      sorted.sort((a, b) => {
        const ra = tierRank(a.min_tier as Tier);
        const rb = tierRank(b.min_tier as Tier);
        if (ra !== rb) return ra - rb;
        return a.name.localeCompare(b.name);
      });
    } else {
      sorted.sort((a, b) => {
        const ca = (a as any).category ?? "";
        const cb = (b as any).category ?? "";
        if (ca !== cb) return ca.localeCompare(cb);
        return a.name.localeCompare(b.name);
      });
    }
    return sorted;
  }, [templates, ent.effectiveTier, sortMode]);

  // Build a flat list with group headers when sorted by category so we
  // don't need SectionList (keeps letter numbering + row rendering
  // simple).
  type ParkedRow =
    | { kind: "header"; label: string; key: string }
    | { kind: "template"; template: any; index: number };
  const parkedRows = useMemo<ParkedRow[]>(() => {
    if (sortMode !== "category") {
      return parkedTemplates.map((t, index) => ({
        kind: "template" as const,
        template: t,
        index,
      }));
    }
    const rows: ParkedRow[] = [];
    let lastCategory = "";
    let idx = 0;
    for (const t of parkedTemplates) {
      const cat = (t as any).category ?? "Uncategorised";
      if (cat !== lastCategory) {
        rows.push({ kind: "header", label: cat, key: `hdr-${cat}` });
        lastCategory = cat;
      }
      rows.push({ kind: "template", template: t, index: idx });
      idx += 1;
    }
    return rows;
  }, [parkedTemplates, sortMode]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDocument(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });

  const confirmDelete = (item: DocumentListItem) => {
    Alert.alert(
      "Delete document",
      `Move "${item.title}" to trash?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteMutation.mutate(item.id),
        },
      ],
      { cancelable: true },
    );
  };

  const onPickFilter = (key: Filter) => {
    if (key === "new-here") {
      router.push("/(tabs)" as any);
      return;
    }
    if (key === "import") {
      setShowImport(true);
      return;
    }
    setFilter(key);
  };

  const listBottomPad = Math.max(tabBarHeight, bottomChrome) + 80;

  const renderDocRow = ({ item }: { item: DocumentListItem }) => (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        twoCol && styles.rowGrid,
        pressed && styles.rowPressed,
      ]}
      onPress={() => router.push(`/editor/${item.id}`)}
      onLongPress={() => confirmDelete(item)}
      testID={`document-row-${item.id}`}
    >
      <View style={styles.rowIcon}>
        <Feather name="file-text" size={20} color={colors.brandPrimary} />
      </View>
      <View style={styles.rowContent}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {formatDate(item.updated_at)} · {item.word_count} words · {item.font_family}
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => confirmDelete(item)}
        hitSlop={12}
        style={styles.deleteBtn}
        testID={`document-delete-${item.id}`}
      >
        <Feather name="trash-2" size={16} color={colors.muted} />
      </TouchableOpacity>
    </Pressable>
  );

  const renderParkedRow = ({ item, index }: { item: any; index: number }) => {
    const tier = item.min_tier as Tier;
    // Home landing screen already labels the first 5 (Basic) templates a-e,
    // so the parked list picks up at "f" to keep the alphabet continuous.
    const letter = NUMBERS[index + 5] ?? `${index + 6}`;
    return (
      <TouchableOpacity
        style={[styles.row, styles.rowParked]}
        onPress={() => setShowPaywall(true)}
        testID={`parked-template-${item.id}`}
      >
        <View style={styles.letterBadge}>
          <Text style={styles.letterBadgeText}>{letter}</Text>
        </View>
        <View style={[styles.rowIcon, { opacity: 0.6 }]}>
          <Feather name={item.icon as any} size={18} color={colors.muted} />
        </View>
        <View style={styles.rowContent}>
          <Text style={[styles.rowTitle, { opacity: 0.75 }]} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.rowMeta} numberOfLines={2}>
            {item.description}
          </Text>
        </View>
        <View style={styles.parkedChip}>
          <Feather name="lock" size={10} color={colors.onBrandTertiary} />
          <Text style={styles.parkedChipText}>
            {TIER_INFO[tier].name.toUpperCase()}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
      <AppHeader />

      <View style={styles.header}>
        <Text style={styles.pageEyebrow}>DOCUMENTS · TAB 1</Text>
        <Text style={styles.pageTitle}>Your library</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        testID="documents-filter-chips"
      >
        {FILTERS.map((f) => {
          const active = filter === f.key && f.key !== "new-here" && f.key !== "import";
          const count =
            f.key === "view-others"
              ? parkedTemplates.length
              : f.key === "saved"
                ? (data ?? []).length
                : null;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => onPickFilter(f.key)}
              style={[styles.chip, active && styles.chipActive]}
              testID={`docs-filter-${f.key}`}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label}
                {count !== null ? ` · ${count}` : ""}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {filter === "view-others" ? (
        <FlatList
          data={parkedRows}
          keyExtractor={(r: ParkedRow) =>
            r.kind === "header" ? r.key : (r as any).template.id
          }
          renderItem={({ item }: { item: ParkedRow }) => {
            if (item.kind === "header") {
              return (
                <View style={styles.categoryHeader}>
                  <Text style={styles.categoryHeaderText}>{item.label}</Text>
                </View>
              );
            }
            return renderParkedRow({ item: item.template, index: item.index });
          }}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          contentContainerStyle={{ paddingBottom: listBottomPad }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="award" size={22} color={colors.muted} />
              <Text style={styles.emptyText}>
                Nothing parked — you already own every template.
              </Text>
            </View>
          }
          ListHeaderComponent={
            parkedTemplates.length > 0 ? (
              <View>
                <View style={styles.parkedBanner}>
                  <Feather name="info" size={13} color={colors.brandPrimary} />
                  <Text style={styles.parkedBannerText}>
                    Higher-tier templates waiting for an upgrade. Tap any to
                    see the plan that unlocks it.
                  </Text>
                </View>
                <View style={styles.sortRow} testID="view-others-sort-row">
                  <Text style={styles.sortLabel}>SORT BY</Text>
                  <TouchableOpacity
                    onPress={() => setSortMode("version")}
                    style={[
                      styles.sortChip,
                      sortMode === "version" && styles.sortChipActive,
                    ]}
                    testID="sort-by-version"
                  >
                    <Feather
                      name="layers"
                      size={11}
                      color={
                        sortMode === "version"
                          ? colors.onBrandPrimary
                          : colors.onSurfaceSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.sortChipText,
                        sortMode === "version" && styles.sortChipTextActive,
                      ]}
                    >
                      Version
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSortMode("category")}
                    style={[
                      styles.sortChip,
                      sortMode === "category" && styles.sortChipActive,
                    ]}
                    testID="sort-by-category"
                  >
                    <Feather
                      name="folder"
                      size={11}
                      color={
                        sortMode === "category"
                          ? colors.onBrandPrimary
                          : colors.onSurfaceSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.sortChipText,
                        sortMode === "category" && styles.sortChipTextActive,
                      ]}
                    >
                      Category
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null
          }
          testID="documents-parked-list"
        />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(d) => d.id}
          renderItem={renderDocRow}
          key={twoCol ? "grid" : "list"}
          numColumns={twoCol ? 2 : 1}
          columnWrapperStyle={twoCol ? styles.gridRow : undefined}
          ItemSeparatorComponent={
            twoCol ? undefined : () => <View style={styles.divider} />
          }
          contentContainerStyle={{ paddingBottom: listBottomPad }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.brandPrimary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="file-text" size={22} color={colors.muted} />
              <Text style={styles.emptyText}>
                No documents yet — tap &ldquo;New here&rdquo; to start one or &ldquo;Import&rdquo; to bring one in.
              </Text>
              <View style={styles.emptyBtnRow}>
                <TouchableOpacity
                  style={styles.emptyBtn}
                  onPress={() => router.push("/(tabs)" as any)}
                  testID="documents-go-home"
                >
                  <Feather name="home" size={12} color={colors.onBrandPrimary} />
                  <Text style={styles.emptyBtnText}>New here</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.emptyBtn, styles.emptyBtnSecondary]}
                  onPress={() => setShowImport(true)}
                  testID="documents-empty-import"
                >
                  <Feather name="upload" size={12} color={colors.brandPrimary} />
                  <Text
                    style={[
                      styles.emptyBtnText,
                      { color: colors.brandPrimary },
                    ]}
                  >
                    Import
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          }
          testID="documents-list"
        />
      )}

      <Modal
        visible={showPaywall}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaywall(false)}
      >
        <Paywall visible={showPaywall} onClose={() => setShowPaywall(false)} />
      </Modal>

      <ImportSheet visible={showImport} onClose={() => setShowImport(false)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  pageEyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 4,
  },
  pageTitle: {
    color: colors.onSurface,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
  },

  chipRow: {
    gap: 6,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    alignItems: "center",
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  chipText: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  chipTextActive: { color: colors.onBrandPrimary },

  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    gap: spacing.md,
  },
  rowGrid: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 6,
    marginVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  rowParked: { backgroundColor: colors.surfaceSecondary },
  gridRow: { justifyContent: "space-between", paddingHorizontal: 0 },
  rowPressed: { backgroundColor: colors.surfaceSecondary },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  letterBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  letterBadgeText: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  rowContent: { flex: 1 },
  rowTitle: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  rowMeta: { color: colors.muted, fontSize: 12 },
  deleteBtn: { padding: 6 },
  divider: {
    height: 0.5,
    backgroundColor: colors.divider,
    marginLeft: spacing.xl + 36 + spacing.md,
  },

  parkedBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginHorizontal: spacing.xl,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: 6,
    backgroundColor: colors.brandTertiary,
  },
  parkedBannerText: {
    color: colors.onBrandTertiary,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },

  sortRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
  },
  sortLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginRight: 4,
  },
  sortChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sortChipActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  sortChipText: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  sortChipTextActive: { color: colors.onBrandPrimary },
  categoryHeader: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  categoryHeaderText: {
    color: colors.brandPrimary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  parkedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.brandTertiary,
    alignSelf: "center",
  },
  parkedChipText: {
    color: colors.onBrandTertiary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    gap: spacing.sm,
  },
  emptyText: { color: colors.muted, fontSize: 13, textAlign: "center" },
  emptyBtnRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 4,
    backgroundColor: colors.brandPrimary,
  },
  emptyBtnSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
  },
  emptyBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
}));
