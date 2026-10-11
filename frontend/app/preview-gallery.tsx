// Settings → Preview Gallery (theme-grouped, 4-across, real PNG thumbs)
// -----------------------------------------------------------------------
// Grid layout:
//   7 Cover themes (Book · Report · Thesis · Proposal · Newsletter ·
//   Journal · Pitch Deck) × 7 variants = 49 cells
//   5 Monogram themes × 8 variants = 40 cells
// Each theme section renders 4-across so the writer sees chunky,
// readable thumbs. Row 1 shows variants 1-4, row 2 shows variants 5-7
// (covers) or 5-8 (monograms). Variant 1 is the hand-authored
// original, highlighted with an "ORIGINAL" chip.
//
// Thumbnails are chromium-rendered PNGs served by the backend at
// `/api/templates/{id}/thumbnail.png` — the Preview Gallery is the
// place where writers see what each slot will actually look like.
//
// Tap any slot → full-size preview modal.

import Feather from "@react-native-vector-icons/feather";
import Constants from "expo-constants";
import { useQuery } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import { AppHeader } from "@/src/components/app-header";
import { api } from "@/src/lib/api";
import { useTheme, spacing } from "@/src/theme";

type GalleryItem = Awaited<ReturnType<typeof api.listTemplatesGallery>>[number];

const COLS = 4;
const CELL_GAP = 10;

const BACKEND_URL =
  (Constants.expoConfig?.extra?.EXPO_BACKEND_URL as string | undefined) ??
  (process.env.EXPO_PUBLIC_BACKEND_URL as string | undefined) ??
  "";

function thumbUrl(id: string): string {
  const base = BACKEND_URL.replace(/\/+$/, "");
  return base
    ? `${base}/api/templates/${id}/thumbnail.png`
    : `/api/templates/${id}/thumbnail.png`;
}

const COVER_THEME_ORDER = [
  { key: "book",       label: "Book" },
  { key: "report",     label: "Report" },
  { key: "thesis",     label: "Thesis" },
  { key: "proposal",   label: "Proposal" },
  { key: "newsletter", label: "Newsletter" },
  { key: "journal",    label: "Journal" },
  { key: "pitch",      label: "Pitch Deck" },
] as const;

const MONO_THEME_ORDER = [
  { key: "quill",      label: "Quill" },
  { key: "swoosh",     label: "Swoosh" },
  { key: "ribbon",     label: "Ribbon" },
  { key: "deco",       label: "Deco" },
  { key: "botanical",  label: "Botanical" },
] as const;

const TIER_LABEL: Record<string, string> = {
  blueprint: "BP", author: "AU", studio: "ST", carpet: "CA",
  publisher: "V5", v6: "V6",
};

function tierColor(colors: ReturnType<typeof useTheme>["colors"], tier: string | null | undefined): string {
  switch (tier) {
    case "blueprint": return colors.brandPrimary;
    case "author":    return "#C9A227";
    case "studio":    return "#8CA86E";
    case "carpet":    return "#5A1F2B";
    case "publisher": return "#4C1D95";
    case "v6":        return "#111827";
    default:          return colors.muted;
  }
}

export default function PreviewGalleryScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ focus?: string }>();
  const focus = (params?.focus ?? "").toString().trim().toLowerCase() || null;
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  // If a `?focus=<theme>` was passed, default the switcher to the
  // matching type so the single-theme screenshot has no empty content.
  const defaultType: "cover" | "monogram_paper" =
    focus && MONO_THEME_ORDER.some((m) => m.key === focus)
      ? "monogram_paper"
      : "cover";
  const [activeType, setActiveType] = useState<"cover" | "monogram_paper">(defaultType);

  const galleryQuery = useQuery({
    queryKey: ["templates-gallery"],
    queryFn: () => api.listTemplatesGallery(),
    staleTime: 1000 * 60 * 5,
  });

  const data = useMemo(() => galleryQuery.data ?? [], [galleryQuery.data]);

  // Group by theme in order. When `?focus=<theme>` is set, only
  // render that one group so the gallery renders a single clean
  // theme block (useful for marketing screenshots).
  const grouped = useMemo(() => {
    const order = activeType === "cover" ? COVER_THEME_ORDER : MONO_THEME_ORDER;
    const filtered = focus ? order.filter((o) => o.key === focus) : order;
    return filtered.map(({ key, label }) => ({
      key,
      label,
      items: data
        .filter((t) => t.type === activeType && t.theme === key)
        .sort((a, b) => (a.variant ?? 0) - (b.variant ?? 0)),
    }));
  }, [data, activeType, focus]);

  // Standalone (Résumé) — only when NOT focused on a single theme.
  const standalones = useMemo(
    () =>
      !focus && activeType === "cover"
        ? data.filter((t) => t.type === "cover" && !t.theme)
        : [],
    [data, activeType, focus],
  );

  const totalShipped = data
    .filter((t) => t.type === activeType && !t.pending_design).length;
  const totalPending = data
    .filter((t) => t.type === activeType && t.pending_design).length;

  // Cell size: 4-across, letter-paper aspect, capped by viewport.
  // In focused marketing-screenshot mode (`?focus=<theme>`) we squat
  // the tiles down to ~0.90 aspect so a 2-row grid (8 variants) renders
  // fully top-to-bottom inside a standard 1280×720 landscape viewport.
  const sidePad = spacing.md * 2;
  const availW = Math.max(320, width - sidePad);
  const cellW = Math.floor((availW - CELL_GAP * (COLS - 1)) / COLS);
  const aspect = focus ? 0.75 : 1.32;
  const cellH = Math.floor(cellW * aspect);

  const renderCell = (item: GalleryItem) => {
    const shipped = !item.pending_design;
    return (
      <TouchableOpacity
        key={item.id}
        style={[styles.cell, { width: cellW, height: cellH + 42 }, shipped && styles.cellShipped]}
        onPress={() => setSelected(item)}
        testID={`preview-gallery-cell-${item.id}`}
      >
        <View style={[styles.thumb, { width: cellW, height: cellH }]}>
          <Image
            source={{ uri: thumbUrl(item.id) }}
            style={{ width: cellW, height: cellH }}
            resizeMode="contain"
          />
        </View>
        <View style={styles.cellMeta}>
          <View style={styles.cellRow}>
            <Text style={styles.cellVariant}>
              {item.variant === 1 ? "ORIGINAL" : `v${item.variant ?? "?"}`}
            </Text>
            <Text style={styles.cellSlot}>#{item.slot ?? "—"}</Text>
          </View>
          <View style={styles.cellRow}>
            <Text style={styles.cellPalette} numberOfLines={1}>
              {item.palette ?? ""}
            </Text>
            {shipped && item.min_tier ? (
              <View style={[styles.chip, { backgroundColor: tierColor(colors, item.min_tier) }]}>
                <Text style={styles.chipText}>{TIER_LABEL[item.min_tier] ?? "?"}</Text>
              </View>
            ) : (
              <View style={styles.chipPending}>
                <Text style={styles.chipPendingText}>·</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader
        title="Preview Gallery"
        subtitle="Themes × variants · tap any slot for a full preview"
      />

      <View style={styles.switcher}>
        <TouchableOpacity
          style={[styles.switcherTab, activeType === "cover" && styles.switcherTabActive]}
          onPress={() => setActiveType("cover")}
          testID="preview-gallery-switch-covers"
        >
          <Feather name="book-open" size={14} color={activeType === "cover" ? colors.onBrand : colors.onSurface} />
          <Text style={[styles.switcherTabLabel, activeType === "cover" && styles.switcherTabLabelActive]}>
            Covers · 50
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.switcherTab, activeType === "monogram_paper" && styles.switcherTabActive]}
          onPress={() => setActiveType("monogram_paper")}
          testID="preview-gallery-switch-monograms"
        >
          <Feather name="layers" size={14} color={activeType === "monogram_paper" ? colors.onBrand : colors.onSurface} />
          <Text style={[styles.switcherTabLabel, activeType === "monogram_paper" && styles.switcherTabLabelActive]}>
            Monograms · 40
          </Text>
        </TouchableOpacity>
        <View style={styles.legend}>
          <Text style={styles.legendText}>
            <Text style={{ fontWeight: "900" }}>{totalShipped}</Text> ship · {" "}
            <Text style={{ fontWeight: "900" }}>{totalPending}</Text> pend
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator>
        {grouped.map((g) => (
          <View key={g.key} style={styles.themeBlock}>
            <View style={styles.themeHeader}>
              <Text style={styles.themeTitle}>{g.label}</Text>
              <Text style={styles.themeCount}>{g.items.length} variants</Text>
            </View>
            <View style={styles.gridRow}>
              {g.items.map(renderCell)}
            </View>
          </View>
        ))}
        {standalones.length > 0 ? (
          <View style={styles.themeBlock}>
            <View style={styles.themeHeader}>
              <Text style={[styles.themeTitle, { color: colors.brandPrimary }]}>Standalone</Text>
              <Text style={styles.themeCount}>off-grid · always Blueprint</Text>
            </View>
            <View style={styles.gridRow}>
              {standalones.map(renderCell)}
            </View>
          </View>
        ) : null}
        <View style={{ height: 48 }} />
      </ScrollView>

      {/* Preview modal */}
      <Modal
        visible={!!selected}
        transparent
        animationType="fade"
        onRequestClose={() => setSelected(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSelected(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{selected?.name}</Text>
                <Text style={styles.modalSubtitle}>
                  {selected?.theme ? `Theme: ${selected.theme}` : "Standalone"} ·{" "}
                  Variant {selected?.variant ?? "?"} · {selected?.palette ?? "—"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelected(null)} hitSlop={10}>
                <Feather name="x" size={20} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            {selected ? (
              <View style={styles.modalThumbWrap}>
                <Image
                  source={{ uri: thumbUrl(selected.id) }}
                  style={{ width: 360, height: 468 }}
                  resizeMode="contain"
                />
              </View>
            ) : null}
            <View style={styles.modalMeta}>
              {selected?.pending_design ? (
                <Text style={styles.modalPending}>
                  Pending tier designation · hidden from the editor Import rail
                  until assigned a tier.
                </Text>
              ) : (
                <Text style={styles.modalShipped}>
                  Shipped at {selected?.min_tier?.toUpperCase() ?? "—"}.
                </Text>
              )}
            </View>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => {
                setSelected(null);
                router.push("/versions" as any);
              }}
            >
              <Text style={styles.modalCloseText}>Compare editions</Text>
              <Feather name="arrow-right" size={14} color={colors.onBrand} />
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingHorizontal: spacing.md, paddingTop: 8, paddingBottom: spacing.lg },
    switcher: {
      flexDirection: "row", alignItems: "center", gap: 6,
      paddingHorizontal: spacing.md, paddingVertical: 8,
      backgroundColor: colors.surface,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    switcherTab: {
      flexDirection: "row", justifyContent: "center", alignItems: "center",
      gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1, borderColor: colors.border,
    },
    switcherTabActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
    switcherTabLabel: { color: colors.onSurface, fontWeight: "700", fontSize: 13 },
    switcherTabLabelActive: { color: colors.onBrand },
    legend: { marginLeft: "auto" },
    legendText: { color: colors.muted, fontSize: 11, letterSpacing: 1, textTransform: "uppercase" },
    themeBlock: { marginBottom: 20 },
    themeHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "baseline",
      marginBottom: 8, paddingHorizontal: 2,
    },
    themeTitle: { fontSize: 16, fontWeight: "900", color: colors.onSurface, letterSpacing: 1 },
    themeCount: { fontSize: 11, fontWeight: "600", color: colors.muted, letterSpacing: 2, textTransform: "uppercase" },
    gridRow: { flexDirection: "row", flexWrap: "wrap", gap: CELL_GAP },
    cell: {
      backgroundColor: colors.surface, borderRadius: 8,
      borderWidth: 1, borderColor: colors.border, overflow: "hidden",
      opacity: 0.85,
    },
    cellShipped: { opacity: 1, borderColor: colors.brandPrimary, borderWidth: 2 },
    thumb: { backgroundColor: "#FFFFFF" },
    cellMeta: {
      padding: 6, gap: 2,
      backgroundColor: colors.surface,
      borderTopWidth: 1, borderTopColor: colors.border,
    },
    cellRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    cellVariant: { color: colors.onSurface, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
    cellSlot: { color: colors.muted, fontSize: 10, fontWeight: "700", fontVariant: ["tabular-nums"] },
    cellPalette: { flex: 1, color: colors.muted, fontSize: 9, marginRight: 4 },
    chip: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 999 },
    chipText: { color: "#FFFFFF", fontSize: 8, fontWeight: "900", letterSpacing: 0.5 },
    chipPending: {
      paddingHorizontal: 5, paddingVertical: 1, borderRadius: 999,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1, borderColor: colors.border,
    },
    chipPendingText: { color: colors.muted, fontSize: 10, fontWeight: "900" },
    modalBackdrop: {
      flex: 1, backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center", alignItems: "center", padding: spacing.lg,
    },
    modalCard: { width: "100%", maxWidth: 540, backgroundColor: colors.surface, borderRadius: 12, overflow: "hidden" },
    modalHeader: {
      flexDirection: "row", alignItems: "flex-start", gap: 8,
      padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    modalTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "800" },
    modalSubtitle: { color: colors.muted, fontSize: 12, marginTop: 2 },
    modalThumbWrap: { alignItems: "center", backgroundColor: "#FFFFFF", paddingVertical: spacing.md },
    modalMeta: { padding: spacing.md },
    modalPending: { color: colors.muted, fontSize: 13, fontStyle: "italic" },
    modalShipped: { color: colors.onSurface, fontSize: 13, fontWeight: "700" },
    modalClose: {
      flexDirection: "row", alignItems: "center", justifyContent: "center",
      gap: 6, padding: 14, backgroundColor: colors.brandPrimary,
    },
    modalCloseText: { color: colors.onBrand, fontWeight: "800", fontSize: 13, letterSpacing: 1, textTransform: "uppercase" },
  });
}
