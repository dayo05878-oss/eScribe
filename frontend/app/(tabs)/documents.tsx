// Documents — the browse view (tab 1). Filter chips at top:
// * All — every document you own
// * Recent — last 7 days
// * Saved — every non-deleted document (same as All for now — reserved for
//   future starred/pinned)
// * Parked — templates available in higher tiers than you own; tap opens
//   the paywall.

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
import { Paywall } from "@/src/components/paywall";
import { api, DocumentListItem } from "@/src/lib/api";
import { useAuth } from "@/src/lib/auth";
import { useBackground } from "@/src/lib/background";
import { tierRank, useEntitlements } from "@/src/lib/entitlements";
import { TIER_INFO, type Tier } from "@/src/lib/iap";
import { usesNativeTabs } from "@/src/navigation";
import { makeStyles, spacing, useTheme } from "@/src/theme";

type Filter = "all" | "recent" | "saved" | "parked";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "recent", label: "Recent" },
  { key: "saved", label: "Saved" },
  { key: "parked", label: "Parked" },
];

const RECENT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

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
  const [filter, setFilter] = useState<Filter>("all");
  const [showPaywall, setShowPaywall] = useState(false);

  const { data, isRefetching, refetch } = useQuery({
    queryKey: ["documents", auth.user?.user_id ?? null],
    queryFn: () => api.listDocuments(),
  });

  const { data: templates } = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
  });

  const parkedTemplates = useMemo(
    () =>
      (templates ?? []).filter(
        (t) => tierRank(t.min_tier as Tier) > tierRank(ent.effectiveTier),
      ),
    [templates, ent.effectiveTier],
  );

  const shownDocs = useMemo(() => {
    const all = data ?? [];
    if (filter === "recent") {
      const cutoff = Date.now() - RECENT_WINDOW_MS;
      return all.filter((d) => new Date(d.updated_at).getTime() >= cutoff);
    }
    return all;
  }, [data, filter]);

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

  const renderParkedRow = ({ item }: { item: any }) => {
    const tier = item.min_tier as Tier;
    return (
      <TouchableOpacity
        style={[styles.row, styles.rowParked]}
        onPress={() => setShowPaywall(true)}
        testID={`parked-template-${item.id}`}
      >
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
          const active = filter === f.key;
          const count =
            f.key === "parked"
              ? parkedTemplates.length
              : f.key === "recent"
                ? (data ?? []).filter(
                    (d) =>
                      new Date(d.updated_at).getTime() >=
                      Date.now() - RECENT_WINDOW_MS,
                  ).length
                : (data ?? []).length;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, active && styles.chipActive]}
              testID={`docs-filter-${f.key}`}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label} · {count}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {filter === "parked" ? (
        <FlatList
          data={parkedTemplates}
          keyExtractor={(t: any) => t.id}
          renderItem={renderParkedRow}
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
              <View style={styles.parkedBanner}>
                <Feather name="info" size={13} color={colors.brandPrimary} />
                <Text style={styles.parkedBannerText}>
                  Higher-tier templates waiting for an upgrade. Tap any to see the plan
                  that unlocks it.
                </Text>
              </View>
            ) : null
          }
          testID="documents-parked-list"
        />
      ) : (
        <FlatList
          data={shownDocs}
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
                {filter === "recent"
                  ? "No documents touched in the last 7 days."
                  : "No documents yet — head to Home (H) to start one."}
              </Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => router.push("/(tabs)" as any)}
                testID="documents-go-home"
              >
                <Feather name="home" size={12} color={colors.onBrandPrimary} />
                <Text style={styles.emptyBtnText}>Go to Home</Text>
              </TouchableOpacity>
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
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 4,
    backgroundColor: colors.brandPrimary,
  },
  emptyBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
}));
