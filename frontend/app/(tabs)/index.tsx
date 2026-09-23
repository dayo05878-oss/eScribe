// Documents Library — step 1 of the quickstart.
// * Wizard banner at the top
// * "Recent" strip: top 3 documents as quick-open cards
// * "Start from a template" strip: Freestyle + your tier's templates
// * Big Go/Launch (4) button in the bottom-right — creates a doc from
//   the currently-selected template using the writer-prefs font, size
//   and page size, then opens the editor.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useBottomTabBarHeight } from "expo-router/build/react-navigation/bottom-tabs";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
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

import { Paywall } from "@/src/components/paywall";
import { WizardBanner } from "@/src/components/wizard-banner";
import { api, DocumentListItem } from "@/src/lib/api";
import { useAuth } from "@/src/lib/auth";
import { useBackground } from "@/src/lib/background";
import { tierRank, useEntitlements } from "@/src/lib/entitlements";
import { TIER_INFO, type Tier } from "@/src/lib/iap";
import { useWriterPrefs } from "@/src/lib/writer-prefs";
import { usesNativeTabs } from "@/src/navigation";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const TIER_VERSION: Record<Tier, string> = {
  free: "v1.00",
  studio: "v2.00",
  plus: "v3.00",
  premium: "v4.00",
};

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const same = d.toDateString() === now.toDateString();
    if (same) {
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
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
  const prefs = useWriterPrefs();
  const { bg } = useBackground();
  const { width } = useWindowDimensions();
  const twoCol = width >= 720;
  const [showPaywall, setShowPaywall] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data, isRefetching, refetch } = useQuery({
    queryKey: ["documents", auth.user?.user_id ?? null],
    queryFn: () => api.listDocuments(),
  });

  const { data: templates } = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
  });

  // Split templates into "available at your tier" and "locked / upgrade".
  const { availableTemplates, lockedTemplates } = useMemo(() => {
    const items = templates ?? [];
    const available = items.filter(
      (t) => tierRank(t.min_tier as Tier) <= tierRank(ent.effectiveTier),
    );
    const locked = items.filter(
      (t) => tierRank(t.min_tier as Tier) > tierRank(ent.effectiveTier),
    );
    return { availableTemplates: available, lockedTemplates: locked };
  }, [templates, ent.effectiveTier]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDocument(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });

  const launchGo = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let html = "";
      let title = "Untitled document";
      if (prefs.templateId && prefs.templateId !== "blank") {
        try {
          const tpl = await api.getTemplate(prefs.templateId);
          html = tpl.html;
          title = tpl.name;
        } catch {
          // Ignore — fall back to a blank doc.
        }
      }
      const contentText = html
        ? html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        : "";
      const doc = await api.createDocument({
        title,
        content_html: html,
        content_text: contentText,
        font_family: prefs.fontFamily,
        font_size: prefs.fontSize,
      });
      qc.invalidateQueries({ queryKey: ["documents"] });
      router.push(`/editor/${doc.id}`);
    } catch (e) {
      Alert.alert("Could not launch", e instanceof Error ? e.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = (item: DocumentListItem) => {
    Alert.alert(
      "Delete document",
      `Move "${item.title}" to trash?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate(item.id) },
      ],
      { cancelable: true },
    );
  };

  const recentDocs = useMemo(() => (data ?? []).slice(0, 3), [data]);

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

  const renderTemplateCard = (
    t: {
      id: string;
      name: string;
      min_tier: string;
      icon: string;
      description: string;
      category: string;
    },
    locked: boolean,
  ) => {
    const tier = t.min_tier as Tier;
    const selected = prefs.templateId === t.id;
    return (
      <TouchableOpacity
        key={t.id}
        style={[
          styles.tplCard,
          selected && styles.tplCardSelected,
          locked && styles.tplCardLocked,
        ]}
        onPress={() => {
          if (locked) {
            setShowPaywall(true);
            return;
          }
          prefs.setTemplateId(t.id);
        }}
        testID={`home-template-${t.id}`}
      >
        <View style={[styles.tplIcon, locked && { opacity: 0.55 }]}>
          <Feather
            name={t.icon as any}
            size={16}
            color={locked ? colors.muted : colors.brandPrimary}
          />
        </View>
        <Text
          style={[styles.tplName, locked && { opacity: 0.55 }]}
          numberOfLines={2}
        >
          {t.name}
        </Text>
        <View style={styles.tplBottom}>
          <View
            style={[
              styles.tplVersion,
              tier === "free" && { backgroundColor: colors.success },
            ]}
          >
            <Text
              style={[
                styles.tplVersionText,
                tier === "free" && { color: colors.onSuccess },
              ]}
            >
              {TIER_VERSION[tier]}
            </Text>
          </View>
          {locked ? (
            <View style={styles.tplLockChip}>
              <Feather name="lock" size={9} color={colors.onBrandTertiary} />
              <Text style={styles.tplLockText}>{TIER_INFO[tier].name.toUpperCase()}</Text>
            </View>
          ) : selected ? (
            <View style={styles.tplCheckChip}>
              <Feather name="check" size={11} color={colors.onBrandPrimary} />
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const listBottomPad = Math.max(tabBarHeight, bottomChrome) + 160;
  const selectedTpl = (templates ?? []).find((t) => t.id === prefs.templateId);

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
      <WizardBanner current={1} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: listBottomPad }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.brandPrimary} />
        }
        testID="documents-scroll"
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>STEP 1 · DOCUMENTS</Text>
          <Text style={styles.title}>Start something</Text>
          <Text style={styles.subtitle}>
            Pick a template, tweak font in step 3, then hit Go.
          </Text>
        </View>

        {/* Recent */}
        {recentDocs.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>RECENT</Text>
            <View>
              {recentDocs.map((d) => (
                <View key={d.id}>{renderDocRow({ item: d })}</View>
              ))}
            </View>
          </>
        ) : null}

        {/* Templates strip */}
        <Text style={styles.sectionTitle}>
          START FROM A TEMPLATE ·{" "}
          <Text style={{ color: colors.brandPrimary }}>
            {TIER_INFO[ent.effectiveTier].name.toUpperCase()} EDITION
          </Text>
        </Text>
        <View style={styles.tplGrid}>
          {/* Freestyle always available on all tiers */}
          {availableTemplates.map((t) => renderTemplateCard(t, false))}
          {lockedTemplates.length > 0 ? (
            <View style={styles.upsellCard} testID="home-upsell-card">
              <Feather name="unlock" size={16} color={colors.brandPrimary} />
              <Text style={styles.upsellTitle}>
                {lockedTemplates.length} more template{lockedTemplates.length === 1 ? "" : "s"}
              </Text>
              <Text style={styles.upsellHint}>Unlock with an upgrade.</Text>
              <TouchableOpacity
                style={styles.upsellBtn}
                onPress={() => setShowPaywall(true)}
                testID="home-upsell-btn"
              >
                <Text style={styles.upsellBtnText}>See plans</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* All documents (older than recent) */}
        {(data?.length ?? 0) > 3 ? (
          <>
            <Text style={styles.sectionTitle}>ALL DOCUMENTS</Text>
            <FlatList
              data={(data ?? []).slice(3)}
              keyExtractor={(d) => d.id}
              renderItem={renderDocRow}
              key={twoCol ? "grid-all" : "list-all"}
              numColumns={twoCol ? 2 : 1}
              columnWrapperStyle={twoCol ? styles.gridRow : undefined}
              ItemSeparatorComponent={twoCol ? undefined : () => <View style={styles.divider} />}
              scrollEnabled={false}
              testID="documents-list"
            />
          </>
        ) : (data?.length ?? 0) === 0 ? (
          <Text style={styles.emptyHint}>
            No documents yet — pick a template above and tap Go.
          </Text>
        ) : null}
      </ScrollView>

      {/* Go / Launch (4) button — replaces the old + and templates FABs */}
      <TouchableOpacity
        style={[styles.goFab, { bottom: bottomChrome + spacing.lg }]}
        onPress={launchGo}
        disabled={busy}
        testID="documents-go-fab"
        accessibilityLabel="Launch editor with current template and font"
      >
        {busy ? (
          <ActivityIndicator color={colors.onBrandPrimary} />
        ) : (
          <>
            <View style={styles.goStepBadge}>
              <Text style={styles.goStepText}>4</Text>
            </View>
            <Feather name="play" size={16} color={colors.onBrandPrimary} />
            <Text style={styles.goFabText}>
              Go{selectedTpl && selectedTpl.id !== "freestyle" ? ` · ${selectedTpl.name}` : ""}
            </Text>
          </>
        )}
      </TouchableOpacity>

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
    paddingBottom: spacing.md,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
    marginBottom: 6,
  },
  title: { color: colors.onSurface, fontSize: 30, fontWeight: "700", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 4, lineHeight: 18 },

  sectionTitle: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    paddingHorizontal: spacing.xl,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },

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
  rowTitle: { color: colors.onSurface, fontSize: 15, fontWeight: "600", marginBottom: 2 },
  rowMeta: { color: colors.muted, fontSize: 12 },
  deleteBtn: { padding: 6 },
  divider: {
    height: 0.5,
    backgroundColor: colors.divider,
    marginLeft: spacing.xl + 36 + spacing.md,
  },

  tplGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  tplCard: {
    width: "31%",
    minWidth: 100,
    padding: spacing.sm + 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    gap: 6,
  },
  tplCardSelected: {
    borderColor: colors.brandPrimary,
    borderWidth: 2,
    backgroundColor: colors.brandTertiary,
  },
  tplCardLocked: { borderStyle: "dashed" },
  tplIcon: {
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  tplName: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 15,
  },
  tplBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    gap: 4,
    flexWrap: "wrap",
  },
  tplVersion: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    backgroundColor: colors.brandTertiary,
  },
  tplVersionText: {
    color: colors.onBrandTertiary,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  tplLockChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    backgroundColor: colors.brandTertiary,
  },
  tplLockText: {
    color: colors.onBrandTertiary,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  tplCheckChip: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },

  upsellCard: {
    width: "31%",
    minWidth: 100,
    padding: spacing.sm + 2,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.brandPrimary,
    backgroundColor: colors.surface,
    gap: 4,
    alignItems: "flex-start",
  },
  upsellTitle: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "700",
  },
  upsellHint: { color: colors.muted, fontSize: 10, lineHeight: 14 },
  upsellBtn: {
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 3,
    backgroundColor: colors.brandPrimary,
  },
  upsellBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
  },

  emptyHint: {
    color: colors.muted,
    fontSize: 12,
    fontStyle: "italic",
    paddingHorizontal: spacing.xl,
    marginTop: spacing.md,
  },

  goFab: {
    position: "absolute",
    right: spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 2,
    borderRadius: 28,
    backgroundColor: colors.brandPrimary,
    boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
    elevation: 6,
  },
  goStepBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  goStepText: {
    color: colors.onBrandPrimary,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
  },
  goFabText: { color: colors.onBrandPrimary, fontWeight: "700", fontSize: 14 },
}));
