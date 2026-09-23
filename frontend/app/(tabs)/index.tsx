// Documents Library — the app's home screen.
// Left-aligned list of the user's documents. FAB in bottom-right creates a
// new document and immediately opens the editor.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, FlatList, Image, Modal, Pressable, RefreshControl, Text, TouchableOpacity, useWindowDimensions, View, ActivityIndicator } from "react-native";
import { useBottomTabBarHeight } from "expo-router/build/react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, DocumentListItem } from "@/src/lib/api";
import { useAuth } from "@/src/lib/auth";
import { useBackground } from "@/src/lib/background";
import { usesNativeTabs } from "@/src/navigation";
import { Paywall } from "@/src/components/paywall";
import { TemplatesPicker } from "@/src/components/templates-picker";
import { makeStyles, spacing, useTheme } from "@/src/theme";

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
  const { bg } = useBackground();
  const { width } = useWindowDimensions();
  const twoCol = width >= 720; // tablet / landscape
  const [showTemplates, setShowTemplates] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ["documents", auth.user?.user_id ?? null],
    queryFn: () => api.listDocuments(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.createDocument({
        title: "Untitled document",
        content_html: "",
        content_text: "",
        font_family: "Fraunces",
        font_size: 16,
      }),
    onSuccess: (doc) => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      router.push(`/editor/${doc.id}`);
    },
    onError: (e: unknown) => {
      Alert.alert("Could not create document", e instanceof Error ? e.message : "Unknown error");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDocument(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["documents"] }),
  });

  const createFromTemplate = async (templateId: string) => {
    try {
      const tpl = await api.getTemplate(templateId);
      const doc = await api.createDocument({
        title: tpl.name,
        content_html: tpl.html,
        content_text: tpl.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        font_family: "Fraunces",
        font_size: 16,
      });
      qc.invalidateQueries({ queryKey: ["documents"] });
      setShowTemplates(false);
      router.push(`/editor/${doc.id}`);
    } catch (e) {
      Alert.alert("Couldn't open template", e instanceof Error ? e.message : "Please try again.");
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

  const renderItem = ({ item }: { item: DocumentListItem }) => (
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
        {item.content_preview ? (
          <Text style={styles.rowPreview} numberOfLines={2}>
            {item.content_preview}
          </Text>
        ) : (
          <Text style={styles.rowPreview} numberOfLines={1}>
            Empty document
          </Text>
        )}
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

  const listBottomPad = Math.max(tabBarHeight, bottomChrome) + 96;

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>FREETYPE</Text>
        <Text style={styles.title}>Documents</Text>
        <Text style={styles.subtitle}>
          Write freely. Every font in this app is open-source and free to redistribute.
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.centered} testID="documents-loading">
          <ActivityIndicator color={colors.brandPrimary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>Could not load your documents.</Text>
          <TouchableOpacity onPress={() => refetch()} style={styles.retryBtn} testID="documents-retry">
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (data?.length ?? 0) === 0 ? (
        <View style={styles.empty} testID="documents-empty">
          <Image
            source={{
              uri: "https://images.unsplash.com/reserve/LJIZlzHgQ7WPSh5KVTCB_Typewriter.jpg?crop=entropy&cs=srgb&fm=jpg&w=800&q=80",
            }}
            style={styles.emptyImage}
          />
          <Text style={styles.emptyTitle}>Your canvas awaits.</Text>
          <Text style={styles.emptySubtitle}>Create your first document to get started.</Text>
          <TouchableOpacity
            style={styles.emptyCta}
            onPress={() => createMutation.mutate()}
            testID="documents-empty-create"
          >
            <Feather name="plus" size={16} color={colors.onBrandPrimary} />
            <Text style={styles.emptyCtaText}>New document</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(d) => d.id}
          renderItem={renderItem}
          key={twoCol ? "grid" : "list"}
          numColumns={twoCol ? 2 : 1}
          columnWrapperStyle={twoCol ? styles.gridRow : undefined}
          ItemSeparatorComponent={twoCol ? undefined : () => <View style={styles.divider} />}
          contentContainerStyle={[
            { paddingBottom: listBottomPad },
            twoCol && { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
          ]}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.brandPrimary} />
          }
          testID="documents-list"
        />
      )}

      <TouchableOpacity
        style={[styles.fabSecondary, { bottom: bottomChrome + spacing.lg }]}
        onPress={() => setShowTemplates(true)}
        testID="documents-templates-fab"
        accessibilityLabel="New from template"
      >
        <Feather name="grid" size={20} color={colors.brandPrimary} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.fab, { bottom: bottomChrome + spacing.lg }]}
        onPress={() => createMutation.mutate()}
        disabled={createMutation.isPending}
        testID="documents-create-fab"
        accessibilityLabel="Create new document"
      >
        {createMutation.isPending ? (
          <ActivityIndicator color={colors.onBrandPrimary} />
        ) : (
          <Feather name="plus" size={22} color={colors.onBrandPrimary} />
        )}
      </TouchableOpacity>

      <Modal
        visible={showTemplates}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTemplates(false)}
      >
        <TemplatesPicker
          visible={showTemplates}
          onClose={() => setShowTemplates(false)}
          onPick={createFromTemplate}
          onUpgrade={() => {
            setShowTemplates(false);
            setShowPaywall(true);
          }}
        />
      </Modal>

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
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
    marginBottom: 6,
  },
  title: {
    color: colors.onSurface,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    maxWidth: 340,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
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
  gridRow: {
    justifyContent: "space-between",
    paddingHorizontal: 0,
  },
  rowPressed: { backgroundColor: colors.surfaceSecondary },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  rowContent: { flex: 1 },
  rowTitle: {
    color: colors.onSurface,
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 2,
  },
  rowMeta: { color: colors.muted, fontSize: 12, marginBottom: 4 },
  rowPreview: { color: colors.onSurfaceSecondary, fontSize: 13, lineHeight: 18 },
  deleteBtn: { padding: 6 },
  divider: { height: 0.5, backgroundColor: colors.divider, marginLeft: spacing.xl + 40 + spacing.md },

  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  errorText: { color: colors.onSurface, fontSize: 14 },
  retryBtn: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 4,
  },
  retryText: { color: colors.onSurface, fontSize: 14, fontWeight: "500" },

  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  emptyImage: {
    width: 220,
    height: 220,
    borderRadius: 4,
    marginBottom: spacing.md,
    opacity: 0.9,
  },
  emptyTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  emptySubtitle: { color: colors.muted, fontSize: 14, textAlign: "center" },
  emptyCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.brandPrimary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 4,
    marginTop: spacing.md,
  },
  emptyCtaText: { color: colors.onBrandPrimary, fontWeight: "600", fontSize: 14 },

  fab: {
    position: "absolute",
    right: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 4px 8px rgba(0,0,0,0.15)",
    elevation: 4,
  },
  fabSecondary: {
    position: "absolute",
    right: spacing.xl + 64,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
    elevation: 2,
  },
}));
