// Settings → Preview Gallery
// -----------------------------------------------------------------------
// A 7×7 slot grid for each of Covers and Monograms. Shipped slots are
// highlighted; placeholder (`pending_design`) slots render a dimmed
// archetype thumbnail with a "Pending" chip so the product owner can
// see what the roadmap looks like before designating tiers.
//
// Covers V1-V5 fill slots 1-40, with 9 empty-reserved slots filling the
// 49-cell 7×7 grid. V6 overflow (slots 41-50) renders in a separate
// row directly below the main grid.
// Monograms V1-V5 fill slots 1-35, with 14 empty-reserved slots. V6
// overflow (slots 36-40) renders below.
//
// Interactive behaviour: tap any slot → "View in full" preview modal.
// The owner's slot-by-slot tier designation (M5) ships in the next
// iteration; this screen is read-only today.
//
// The grid is intentionally fixed at 7 columns on all screen widths so
// the writer sees the same layout they will see in the marketing
// cards. On narrow phones each slot shrinks; on tablets the grid
// grows to fill width.

import Feather from "@react-native-vector-icons/feather";
import { useQuery } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { useMemo, useState } from "react";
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

import { AppHeader } from "@/src/components/app-header";
import { CoverThumb } from "@/src/components/editor/cover-thumb";
import { api } from "@/src/lib/api";
import { useTheme, spacing } from "@/src/theme";

type GalleryItem = Awaited<ReturnType<typeof api.listTemplatesGallery>>[number];

const GRID_COLS = 7;
const GRID_ROWS = 7;
const GRID_SLOTS = GRID_COLS * GRID_ROWS; // 49

// Tier → palette hint so each shipped slot shows a tiny tier chip.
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

export default function PreviewGalleryScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  // Which card is in view — Covers (default) or Monograms.
  const [activeType, setActiveType] = useState<"cover" | "monogram_paper">("cover");

  const galleryQuery = useQuery({
    queryKey: ["templates-gallery"],
    queryFn: () => api.listTemplatesGallery(),
    staleTime: 1000 * 60 * 5,
  });

  const data = useMemo(() => galleryQuery.data ?? [], [galleryQuery.data]);
  const covers = useMemo(() => data.filter((t) => t.type === "cover"), [data]);
  const monograms = useMemo(() => data.filter((t) => t.type === "monogram_paper"), [data]);

  const activeList = activeType === "cover" ? covers : monograms;
  // The 7×7 grid holds slots 1-49. Overflow row holds slot 50+ (covers)
  // or 36+ (monograms).
  const mainGrid = activeList.filter((t) => (t.slot ?? 0) >= 1 && (t.slot ?? 0) <= GRID_SLOTS);
  const overflow = activeList.filter((t) => (t.slot ?? 0) > GRID_SLOTS);

  // Build a 49-length array so we can render empty-reserved slots too.
  const paddedGrid = useMemo(() => {
    const out: (GalleryItem | null)[] = Array(GRID_SLOTS).fill(null);
    mainGrid.forEach((item) => {
      const idx = (item.slot ?? 1) - 1;
      if (idx >= 0 && idx < GRID_SLOTS) out[idx] = item;
    });
    return out;
  }, [mainGrid]);

  // Fixed 7-column grid; cell width scales with available container
  // width. Horizontal padding = 2× spacing.md, gap between cells = 6.
  const containerPad = spacing.md * 2;
  const cellGap = 6;
  const availableWidth = Math.max(280, width - containerPad);
  const cellSize = Math.floor((availableWidth - cellGap * (GRID_COLS - 1)) / GRID_COLS);

  const totalShipped = activeList.filter((t) => !t.pending_design).length;
  const totalPending = activeList.filter((t) => t.pending_design).length;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader
        title="Preview Gallery"
        subtitle="Full-catalog roadmap — tap any slot to preview"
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
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Legend */}
        <View style={styles.legend}>
          <Text style={styles.legendText}>
            <Text style={{ fontWeight: "800" }}>{totalShipped}</Text> shipped · {" "}
            <Text style={{ fontWeight: "800" }}>{totalPending}</Text> pending design
          </Text>
          <Text style={styles.legendHint}>
            Slot numbers run left-to-right, top-to-bottom. Highlighted = shipped.
          </Text>
        </View>

        {/* The 7×7 grid */}
        <View style={[styles.grid, { gap: cellGap }]}>
          {paddedGrid.map((item, idx) => {
            const slotNum = idx + 1;
            if (!item) {
              return (
                <View
                  key={`empty-${slotNum}`}
                  style={[styles.cellEmpty, { width: cellSize, height: cellSize * 1.3 }]}
                >
                  <Text style={styles.cellEmptyNum}>{slotNum}</Text>
                </View>
              );
            }
            const shipped = !item.pending_design;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.cell,
                  { width: cellSize, height: cellSize * 1.3 },
                  shipped && styles.cellShipped,
                ]}
                onPress={() => setSelected(item)}
                testID={`preview-gallery-cell-${item.id}`}
              >
                <View style={styles.cellThumbWrap}>
                  <CoverThumb html={item.html ?? ""} />
                </View>
                <View style={styles.cellBadgeRow}>
                  <Text style={styles.cellSlot}>{slotNum}</Text>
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

        {/* V6 overflow row */}
        {overflow.length > 0 ? (
          <>
            <Text style={styles.overflowHeader}>
              V6 overflow · {overflow.length}
            </Text>
            <View style={[styles.grid, { gap: cellGap }]}>
              {overflow.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.cell,
                    { width: cellSize, height: cellSize * 1.3 },
                  ]}
                  onPress={() => setSelected(item)}
                  testID={`preview-gallery-cell-${item.id}`}
                >
                  <View style={styles.cellThumbWrap}>
                    <CoverThumb html={item.html ?? ""} />
                  </View>
                  <View style={styles.cellBadgeRow}>
                    <Text style={styles.cellSlot}>{item.slot}</Text>
                    <View style={styles.cellPendingChip}>
                      <Text style={styles.cellPendingChipText}>·</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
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
                  Slot {selected?.slot} · {selected?.archetype ?? "—"} · {selected?.palette ?? "—"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelected(null)} hitSlop={10}>
                <Feather name="x" size={20} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalThumb}>
              <CoverThumb html={selected?.html ?? ""} />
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
      paddingBottom: spacing.xl,
    },
    switcher: {
      flexDirection: "row",
      gap: 6,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      backgroundColor: colors.surface,
    },
    switcherTab: {
      flex: 1,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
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
    legend: {
      alignItems: "center",
      marginTop: 10,
      marginBottom: 12,
    },
    legendText: {
      color: colors.onSurface,
      fontSize: 13,
    },
    legendHint: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 2,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-start",
    },
    cell: {
      backgroundColor: colors.surface,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      opacity: 0.55,
    },
    cellShipped: {
      opacity: 1,
      borderColor: colors.brandPrimary,
      borderWidth: 2,
    },
    cellEmpty: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 6,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    cellEmptyNum: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "600",
    },
    cellThumbWrap: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
    },
    cellBadgeRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 4,
      paddingVertical: 2,
      backgroundColor: colors.surface,
    },
    cellSlot: {
      color: colors.onSurface,
      fontSize: 9,
      fontWeight: "800",
    },
    cellTierChip: {
      paddingHorizontal: 4,
      paddingVertical: 1,
      borderRadius: 999,
    },
    cellTierChipText: {
      color: "#FFFFFF",
      fontSize: 7,
      fontWeight: "800",
      letterSpacing: 0.5,
    },
    cellPendingChip: {
      paddingHorizontal: 4,
      paddingVertical: 1,
      borderRadius: 999,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cellPendingChipText: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "800",
    },
    overflowHeader: {
      marginTop: 20,
      marginBottom: 8,
      color: colors.onSurface,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 2,
      textTransform: "uppercase",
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
      maxWidth: 480,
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
      height: 300,
      backgroundColor: colors.surfaceSecondary,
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
