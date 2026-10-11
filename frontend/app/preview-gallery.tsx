// Settings → Preview Gallery (landscape, 2-row view)
// -----------------------------------------------------------------------
// Locked-landscape viewer that lays out one full row of 7 cells
// across the screen and shows **two rows at a time**. The writer
// scrolls vertically to walk through all 7 rows + the V6 overflow.
// Switcher toggles between Covers (50) and Monograms (40).
//
// Why landscape + 2 rows?  7 cells across need ~100-130 px each to be
// readable, which forces a landscape viewport. Two rows per view is
// the sweet spot: enough art to compare at a glance, big enough to
// read the archetype, and tapping any cell opens the full-size
// preview modal.

import Feather from "@react-native-vector-icons/feather";
import { useQuery } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/src/components/app-header";
import { CoverThumb } from "@/src/components/editor/cover-thumb";
import { api } from "@/src/lib/api";
import { useTheme, spacing } from "@/src/theme";

type GalleryItem = Awaited<ReturnType<typeof api.listTemplatesGallery>>[number];

const COLS_PER_ROW = 7;
const TOTAL_ROWS = 7; // 7×7 = 49 slots
const ROWS_PER_PAGE = 2;
const CELL_GAP = 8;
const ROW_LABEL_W = 48;

const TIER_LABEL: Record<string, string> = {
  blueprint: "BP",
  author: "AU",
  studio: "ST",
  carpet: "CA",
  publisher: "V5",
  v6: "V6",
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

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

// A lightweight CSS preview used for every grid cell. It renders the
// slot's palette as a vertical stripe stack (bg · ink · accent ·
// muted) with the archetype name overlaid. 50 iframes rendering at
// once in a web preview reliably hangs or paints blank, and even
// native WebView mount cost is non-trivial for a 90-cell grid.
// The full iframe preview still appears in the detail modal.
function SlotPreview({
  palette,
  archetype,
  colors,
}: {
  palette: string | null | undefined;
  archetype: string | null | undefined;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  const p = palette ? PALETTE_SWATCHES[palette] : null;
  const bg = p?.bg ?? colors.surfaceSecondary;
  const ink = p?.ink ?? colors.onSurface;
  const accent = p?.accent ?? colors.brandPrimary;
  const muted = p?.muted ?? colors.muted;
  return (
    <View style={[previewStyles.wrap, { backgroundColor: bg }]}>
      <View style={[previewStyles.topBand, { backgroundColor: ink }]} />
      <View style={previewStyles.center}>
        <View style={[previewStyles.swatchRow]}>
          <View style={[previewStyles.swatch, { backgroundColor: accent }]} />
          <View style={[previewStyles.swatch, { backgroundColor: muted }]} />
          <View style={[previewStyles.swatch, { backgroundColor: ink }]} />
        </View>
        <View style={[previewStyles.rule, { backgroundColor: accent }]} />
        <Text
          style={[previewStyles.archetypeText, { color: ink }]}
          numberOfLines={1}
        >
          {archetype ? archetype.toUpperCase() : "—"}
        </Text>
        <Text
          style={[previewStyles.paletteText, { color: muted }]}
          numberOfLines={1}
        >
          {palette ?? ""}
        </Text>
      </View>
      <View style={[previewStyles.bottomBand, { backgroundColor: muted }]} />
    </View>
  );
}

// Palette data mirrors `cover_templates_generated.py`. Keep this in
// sync when adding or renaming palettes.
const PALETTE_SWATCHES: Record<
  string,
  { bg: string; ink: string; accent: string; muted: string }
> = {
  "Navy & Gold":      { bg: "#F9F5EC", ink: "#1B2A41", accent: "#C9A227", muted: "#B8A77C" },
  "Burgundy & Cream": { bg: "#F5EFE8", ink: "#5A1F2B", accent: "#C47F6A", muted: "#C8B6A3" },
  "Forest & Beige":   { bg: "#F3EFE4", ink: "#1F3B2E", accent: "#8CA86E", muted: "#B6A98A" },
  "Slate & Copper":   { bg: "#EEEBE6", ink: "#2E3440", accent: "#B36B3A", muted: "#A8A29C" },
  "Rose & Charcoal":  { bg: "#F7EFEE", ink: "#2B2B2B", accent: "#C98A96", muted: "#B9ADAC" },
  "Teal & Ivory":     { bg: "#F1F0EC", ink: "#1F4D4A", accent: "#D6B65B", muted: "#9FB7B4" },
};

const previewStyles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  topBand: { height: 10, width: "90%", alignSelf: "center", marginTop: 2 },
  bottomBand: { height: 6, width: "60%", alignSelf: "center", marginBottom: 2 },
  center: { alignItems: "center", gap: 4, paddingHorizontal: 8 },
  swatchRow: { flexDirection: "row", gap: 4 },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
  },
  rule: { height: 2, width: 42, marginVertical: 4 },
  archetypeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2,
  },
  paletteText: {
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1,
  },
});

export default function PreviewGalleryScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  const [activeType, setActiveType] = useState<"cover" | "monogram_paper">("cover");

  // Lock to landscape on mount; release on unmount.
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => {
      ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, []);

  const galleryQuery = useQuery({
    queryKey: ["templates-gallery"],
    queryFn: () => api.listTemplatesGallery(),
    staleTime: 1000 * 60 * 5,
  });

  const data = useMemo(() => galleryQuery.data ?? [], [galleryQuery.data]);
  const covers = useMemo(() => data.filter((t) => t.type === "cover"), [data]);
  const monograms = useMemo(() => data.filter((t) => t.type === "monogram_paper"), [data]);

  const activeList = activeType === "cover" ? covers : monograms;
  const mainGrid = activeList.filter(
    (t) => (t.slot ?? 0) >= 1 && (t.slot ?? 0) <= TOTAL_ROWS * COLS_PER_ROW,
  );
  const overflow = activeList.filter((t) => (t.slot ?? 0) > TOTAL_ROWS * COLS_PER_ROW);

  const rows = useMemo(() => {
    const out: (GalleryItem | null)[][] = Array.from({ length: TOTAL_ROWS }, () =>
      Array(COLS_PER_ROW).fill(null),
    );
    mainGrid.forEach((item) => {
      const slot = item.slot ?? 1;
      const rowIdx = Math.floor((slot - 1) / COLS_PER_ROW);
      const colIdx = (slot - 1) % COLS_PER_ROW;
      if (rowIdx >= 0 && rowIdx < TOTAL_ROWS && colIdx >= 0 && colIdx < COLS_PER_ROW) {
        out[rowIdx][colIdx] = item;
      }
    });
    return out;
  }, [mainGrid]);

  // Compute cell dimensions so TWO rows + their labels fit the
  // landscape viewport without clipping. We subtract: safe-area,
  // AppHeader (~56), switcher+legend (~70), top padding (~8), two
  // row-label strips (~26 each), gap between rows (~CELL_GAP), and
  // bottom padding (~8).
  const sidePad = spacing.md * 2;
  const availableW = Math.max(500, width - sidePad - ROW_LABEL_W);
  const cellW = Math.floor((availableW - CELL_GAP * (COLS_PER_ROW - 1)) / COLS_PER_ROW);

  const headerSpace = 56 + 70 + 8 + 8 + insets.top + insets.bottom;
  const perRowChrome = 26; // row label strip
  const availableH = Math.max(220, height - headerSpace);
  // Compute what WOULD fit for 2 rows, but cap at letter-paper
  // aspect so cells never stretch into tall rectangles when the
  // viewport is unusually tall (dev preview is 1200+ sometimes).
  const twoRowCellH = Math.floor(
    (availableH - perRowChrome * ROWS_PER_PAGE - CELL_GAP) / ROWS_PER_PAGE,
  );
  const maxLetterAspectH = Math.floor(cellW * 1.32);
  const cellH = Math.max(120, Math.min(twoRowCellH, maxLetterAspectH));

  const totalShipped = activeList.filter((t) => !t.pending_design).length;
  const totalPending = activeList.filter((t) => t.pending_design).length;

  const renderRow = (rowCells: (GalleryItem | null)[], rowIdx: number, isOverflow = false) => {
    const start = isOverflow ? (TOTAL_ROWS * COLS_PER_ROW) + 1 : rowIdx * COLS_PER_ROW + 1;
    const end = isOverflow ? start + rowCells.length - 1 : start + COLS_PER_ROW - 1;
    return (
      <View key={`row-${isOverflow ? "ov" : rowIdx}`} style={styles.rowBlock}>
        <View style={styles.rowLabelBlock}>
          {isOverflow ? (
            <>
              <Text style={[styles.rowLabel, { color: colors.brandPrimary }]}>V6</Text>
              <Text style={styles.rowLabelHint}>OVERFLOW · {pad2(start)}–{pad2(end)}</Text>
            </>
          ) : (
            <Text style={styles.rowLabel}>{pad2(start)}–{pad2(end)}</Text>
          )}
        </View>
        <View style={styles.strip}>
          {rowCells.map((item, colIdx) => {
            const slotNum = start + colIdx;
            if (!item) {
              return (
                <View
                  key={`empty-${slotNum}`}
                  style={[styles.cellEmpty, { width: cellW, height: cellH }]}
                >
                  <Text style={styles.cellEmptyNum}>{slotNum}</Text>
                  <Text style={styles.cellEmptyLabel}>reserved</Text>
                </View>
              );
            }
            const shipped = !item.pending_design;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.cell,
                  { width: cellW, height: cellH },
                  shipped && styles.cellShipped,
                ]}
                onPress={() => setSelected(item)}
                testID={`preview-gallery-cell-${item.id}`}
              >
                <View style={styles.cellThumbWrap}>
                  <SlotPreview
                    palette={item.palette}
                    archetype={item.archetype}
                    colors={colors}
                  />
                </View>
                <View style={styles.cellBadgeRow}>
                  <Text style={styles.cellSlot}>{slotNum}</Text>
                  <Text style={styles.cellArchetype} numberOfLines={1}>
                    {item.archetype ?? ""}
                  </Text>
                  {shipped && item.min_tier ? (
                    <View
                      style={[
                        styles.cellTierChip,
                        { backgroundColor: tierColor(colors, item.min_tier) },
                      ]}
                    >
                      <Text style={styles.cellTierChipText}>
                        {TIER_LABEL[item.min_tier] ?? "?"}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.cellPendingChip}>
                      <Text style={styles.cellPendingChipText}>·</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader
        title="Preview Gallery"
        subtitle={`Landscape · ${ROWS_PER_PAGE} rows at a time · tap a slot to preview`}
      />

      {/* Type switcher */}
      <View style={styles.switcher}>
        <TouchableOpacity
          style={[styles.switcherTab, activeType === "cover" && styles.switcherTabActive]}
          onPress={() => setActiveType("cover")}
          testID="preview-gallery-switch-covers"
        >
          <Feather name="book-open" size={14} color={activeType === "cover" ? colors.onBrand : colors.onSurface} />
          <Text
            style={[
              styles.switcherTabLabel,
              activeType === "cover" && styles.switcherTabLabelActive,
            ]}
          >
            Covers · {covers.length}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.switcherTab, activeType === "monogram_paper" && styles.switcherTabActive]}
          onPress={() => setActiveType("monogram_paper")}
          testID="preview-gallery-switch-monograms"
        >
          <Feather name="layers" size={14} color={activeType === "monogram_paper" ? colors.onBrand : colors.onSurface} />
          <Text
            style={[
              styles.switcherTabLabel,
              activeType === "monogram_paper" && styles.switcherTabLabelActive,
            ]}
          >
            Monograms · {monograms.length}
          </Text>
        </TouchableOpacity>
        <View style={styles.legendInline}>
          <Text style={styles.legendInlineText}>
            <Text style={{ fontWeight: "900" }}>{totalShipped}</Text> shipped · {" "}
            <Text style={{ fontWeight: "900" }}>{totalPending}</Text> pending
          </Text>
        </View>
      </View>

      {!isLandscape ? (
        <View style={styles.rotateHint}>
          <Feather name="rotate-cw" size={13} color={colors.brandPrimary} />
          <Text style={styles.rotateHintText}>
            Tilt sideways to see 2 rows at a time
          </Text>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator
      >
        {rows.map((rowCells, rowIdx) => renderRow(rowCells, rowIdx))}
        {overflow.length > 0 ? renderRow(overflow, TOTAL_ROWS, true) : null}
        <View style={{ height: 24 }} />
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
                  Slot {selected?.slot} · {selected?.archetype ?? "—"} · {selected?.palette ?? "—"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelected(null)} hitSlop={10}>
                <Feather name="x" size={20} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalThumb}>
              <CoverThumb html={selected?.html ?? ""} width={360} height={468} />
            </View>
            <View style={styles.modalMeta}>
              {selected?.pending_design ? (
                <Text style={styles.modalPending}>
                  Pending tier designation · hidden from the editor Import rail until assigned.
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
    scroll: {
      paddingHorizontal: spacing.md,
      paddingTop: 8,
      paddingBottom: spacing.lg,
    },
    switcher: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    switcherTab: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    switcherTabActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    switcherTabLabel: {
      color: colors.onSurface,
      fontWeight: "700",
      fontSize: 13,
    },
    switcherTabLabelActive: {
      color: colors.onBrand,
    },
    legendInline: {
      marginLeft: "auto",
    },
    legendInlineText: {
      color: colors.muted,
      fontSize: 11,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    rotateHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.brandTertiary,
      paddingVertical: 8,
      paddingHorizontal: spacing.md,
    },
    rotateHintText: { color: colors.onBrandTertiary, fontSize: 12, fontWeight: "700" },
    rowBlock: {
      marginBottom: CELL_GAP,
    },
    rowLabelBlock: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 6,
      marginBottom: 4,
      width: ROW_LABEL_W + spacing.md,
    },
    rowLabel: {
      color: colors.onSurface,
      fontWeight: "900",
      fontSize: 13,
      letterSpacing: 2,
      fontVariant: ["tabular-nums"],
    },
    rowLabelHint: {
      color: colors.muted,
      fontSize: 10,
      letterSpacing: 2,
      textTransform: "uppercase",
    },
    strip: {
      flexDirection: "row",
      gap: CELL_GAP,
    },
    cell: {
      backgroundColor: colors.surface,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      opacity: 0.75,
    },
    cellShipped: {
      opacity: 1,
      borderColor: colors.brandPrimary,
      borderWidth: 2,
    },
    cellEmpty: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 8,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    cellEmptyNum: {
      color: colors.muted,
      fontSize: 20,
      fontWeight: "900",
    },
    cellEmptyLabel: {
      color: colors.muted,
      fontSize: 9,
      letterSpacing: 2,
      textTransform: "uppercase",
    },
    cellThumbWrap: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
      alignItems: "center",
      justifyContent: "flex-start",
    },
    cellBadgeRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 6,
      paddingVertical: 3,
      gap: 4,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    cellSlot: {
      color: colors.onSurface,
      fontSize: 11,
      fontWeight: "900",
      fontVariant: ["tabular-nums"],
    },
    cellArchetype: {
      flex: 1,
      color: colors.muted,
      fontSize: 9,
      textTransform: "capitalize",
    },
    cellTierChip: {
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 999,
    },
    cellTierChipText: {
      color: "#FFFFFF",
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.5,
    },
    cellPendingChip: {
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cellPendingChipText: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "900",
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
      padding: spacing.lg,
    },
    modalCard: {
      width: "100%",
      maxWidth: 540,
      backgroundColor: colors.surface,
      borderRadius: 12,
      overflow: "hidden",
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      padding: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalTitle: {
      color: colors.onSurface,
      fontSize: 16,
      fontWeight: "800",
    },
    modalSubtitle: {
      color: colors.muted,
      fontSize: 12,
      marginTop: 2,
    },
    modalThumb: {
      alignItems: "center",
      backgroundColor: colors.surfaceSecondary,
      paddingVertical: spacing.md,
    },
    modalMeta: {
      padding: spacing.md,
    },
    modalPending: {
      color: colors.muted,
      fontSize: 13,
      fontStyle: "italic",
    },
    modalShipped: {
      color: colors.onSurface,
      fontSize: 13,
      fontWeight: "700",
    },
    modalClose: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      padding: 14,
      backgroundColor: colors.brandPrimary,
    },
    modalCloseText: {
      color: colors.onBrand,
      fontWeight: "800",
      fontSize: 13,
      letterSpacing: 1,
      textTransform: "uppercase",
    },
  });
}
