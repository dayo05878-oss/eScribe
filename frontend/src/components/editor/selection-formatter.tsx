// Left-rail selection formatter. Sits pinned to the left edge of the
// editor screen; the "Aa" tab pokes out even when collapsed so the
// user can find it. When expanded, exposes four tools acting on the
// current selection / caret:
//   1. Font family — one of FONT_CATALOG + any custom-uploaded fonts
//   2. Font size   — a preset ladder covering "resume name" → footnote
//   3. Clear size  — reset font-size on the selection
//   4. Import      — drop a Cover or Body template into the document at
//                     a chosen position (Above = prior page, Below =
//                     next page, Same = inline at caret)
//
// Position selection is sticky per rail-open so the user can rapidly
// insert several items in the same direction without re-tapping.
//
// The parent editor screen owns the ref to whichever editor surface
// is mounted (RichEditor on native, WebEditor on web) and passes back
// simple callbacks — this component stays presentational.

import Feather from "@react-native-vector-icons/feather";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { FONT_CATALOG } from "@/src/components/editor/editor-constants";
import { api } from "@/src/lib/api";
import { FONT_SIZE_STEPS } from "@/src/lib/selection-formatting";
import { useTheme, spacing } from "@/src/theme";

type ImportPosition = "above" | "below" | "same";

type Props = {
  onApplyFamily: (family: string) => void;
  onApplySize: (px: number) => void;
  onClearSize?: () => void;
  onImportTemplate: (templateId: string, position: ImportPosition) => void;
  extraFonts?: string[]; // user-uploaded fonts (Carpet)
  topInset?: number;     // pushes the rail below any header
};

type OpenMenu = "family" | "size" | "import" | null;

export function SelectionFormatter({
  onApplyFamily,
  onApplySize,
  onClearSize,
  onImportTemplate,
  extraFonts = [],
  topInset = 0,
}: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [expanded, setExpanded] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [importPos, setImportPos] = useState<ImportPosition>("same");

  const closeMenu = useCallback(() => setOpenMenu(null), []);

  const families = [...extraFonts, ...FONT_CATALOG.map((f) => f.family)];

  // Templates are tiny JSON — cached indefinitely once fetched. Only
  // triggered the first time the user taps "Import".
  const templatesQuery = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
    staleTime: 1000 * 60 * 60,
    enabled: openMenu === "import",
  });
  const templates = templatesQuery.data ?? [];
  const covers = templates.filter((t) => t.type === "cover");
  const bodies = templates.filter((t) => t.type !== "cover");

  const handlePick = useCallback(
    (id: string) => {
      onImportTemplate(id, importPos);
      closeMenu();
    },
    [onImportTemplate, importPos, closeMenu],
  );

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[styles.rail, { top: topInset + spacing.md }]}
        testID="selection-formatter-rail"
      >
        {expanded ? (
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Selected text</Text>
              <TouchableOpacity
                onPress={() => setExpanded(false)}
                hitSlop={10}
                testID="selection-formatter-collapse"
              >
                <Feather name="chevron-left" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>
              Highlight first, then pick a tool.
            </Text>

            <TouchableOpacity
              style={styles.dropdownRow}
              onPress={() => setOpenMenu("family")}
              testID="selection-formatter-family-open"
            >
              <View style={styles.dropdownLabelWrap}>
                <Text style={styles.dropdownLabel}>Font</Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>Choose…</Text>
              </View>
              <Feather name="chevron-down" size={16} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dropdownRow}
              onPress={() => setOpenMenu("size")}
              testID="selection-formatter-size-open"
            >
              <View style={styles.dropdownLabelWrap}>
                <Text style={styles.dropdownLabel}>Size</Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>Choose…</Text>
              </View>
              <Feather name="chevron-down" size={16} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.dropdownRow, styles.importRow]}
              onPress={() => setOpenMenu("import")}
              testID="selection-formatter-import-open"
            >
              <View style={styles.dropdownLabelWrap}>
                <Text style={styles.dropdownLabel}>Import</Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>
                  Cover · Body
                </Text>
              </View>
              <Feather name="chevron-down" size={16} color={colors.muted} />
            </TouchableOpacity>

            {onClearSize ? (
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={onClearSize}
                testID="selection-formatter-clear-size"
              >
                <Feather name="rotate-ccw" size={13} color={colors.brandPrimary} />
                <Text style={styles.clearBtnText}>Clear size</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <TouchableOpacity
            style={styles.tab}
            onPress={() => setExpanded(true)}
            testID="selection-formatter-open"
            accessibilityLabel="Open selection font, size, and import tools"
          >
            <Text style={styles.tabText}>Aa</Text>
            <Feather name="chevron-right" size={14} color={colors.onBrandPrimary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Font family menu */}
      <Modal
        visible={openMenu === "family"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Font for selection</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={families}
              keyExtractor={(item) => item}
              style={{ maxHeight: 420 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={() => {
                    onApplyFamily(item);
                    closeMenu();
                  }}
                  testID={`selection-formatter-family-${item}`}
                >
                  <Text style={styles.menuRowText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Font size menu */}
      <Modal
        visible={openMenu === "size"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Size for selection</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={FONT_SIZE_STEPS}
              keyExtractor={(item) => String(item)}
              style={{ maxHeight: 420 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={() => {
                    onApplySize(item);
                    closeMenu();
                  }}
                  testID={`selection-formatter-size-${item}`}
                >
                  <Text style={styles.menuRowText}>{item} px</Text>
                </TouchableOpacity>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Import template menu — compact grid of covers + bodies */}
      <Modal
        visible={openMenu === "import"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable style={[styles.menuCard, styles.importCard]} onPress={() => {}}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Import at…</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>

            {/* Position chips */}
            <View style={styles.posRow}>
              {(
                [
                  { k: "above", label: "Above", hint: "Prior page" },
                  { k: "below", label: "Below", hint: "Next page" },
                  { k: "same", label: "Under", hint: "Same page" },
                ] as const
              ).map((p) => {
                const active = importPos === p.k;
                return (
                  <TouchableOpacity
                    key={p.k}
                    onPress={() => setImportPos(p.k)}
                    style={[styles.posChip, active && styles.posChipActive]}
                    testID={`selection-formatter-import-pos-${p.k}`}
                  >
                    <Text style={[styles.posChipLabel, active && styles.posChipLabelActive]}>
                      {p.label}
                    </Text>
                    <Text style={[styles.posChipHint, active && styles.posChipHintActive]}>
                      {p.hint}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Templates grid */}
            {templatesQuery.isLoading ? (
              <View style={styles.loading}>
                <ActivityIndicator size="small" color={colors.brandPrimary} />
              </View>
            ) : (
              <FlatList
                data={[
                  ...(covers.length ? [{ _group: "COVERS" } as const] : []),
                  ...covers,
                  ...(bodies.length ? [{ _group: "BODIES" } as const] : []),
                  ...bodies,
                ]}
                keyExtractor={(item: any) => item._group ?? item.id}
                style={{ maxHeight: 420 }}
                numColumns={2}
                columnWrapperStyle={{ gap: 8 }}
                contentContainerStyle={{ padding: 12, gap: 8 }}
                renderItem={({ item }: { item: any }) => {
                  if (item._group) {
                    return (
                      <View style={styles.gridHeader}>
                        <Text style={styles.gridHeaderText}>
                          {item._group === "COVERS" ? "Covers" : "Document bodies"}
                        </Text>
                      </View>
                    );
                  }
                  return (
                    <TouchableOpacity
                      style={styles.gridCard}
                      onPress={() => handlePick(item.id)}
                      testID={`selection-formatter-import-${item.id}`}
                    >
                      <View style={styles.gridIcon}>
                        <Feather
                          name={item.type === "cover" ? "image" : "file-text"}
                          size={18}
                          color={colors.brandPrimary}
                        />
                      </View>
                      <Text style={styles.gridTitle} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <Text style={styles.gridTier}>{item.min_tier}</Text>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    rail: {
      position: "absolute",
      left: 0,
      zIndex: 20,
    },
    tab: {
      backgroundColor: colors.brandPrimary,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      shadowColor: "#000",
      shadowOpacity: 0.15,
      shadowRadius: 6,
      shadowOffset: { width: 1, height: 2 },
      elevation: 3,
    },
    tabText: {
      color: colors.onBrandPrimary,
      fontWeight: "700",
      fontSize: 14,
      letterSpacing: 0.3,
    },
    panel: {
      backgroundColor: colors.surface,
      borderTopRightRadius: 14,
      borderBottomRightRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 12,
      width: 176,
      borderWidth: 1,
      borderLeftWidth: 0,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOpacity: 0.15,
      shadowRadius: 8,
      shadowOffset: { width: 2, height: 2 },
      elevation: 4,
    },
    panelHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    panelTitle: {
      color: colors.onSurface,
      fontWeight: "700",
      fontSize: 12,
      letterSpacing: 0.4,
      textTransform: "uppercase",
    },
    hint: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 15,
      marginBottom: 10,
    },
    dropdownRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 8,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 8,
    },
    importRow: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.brandPrimary,
    },
    dropdownLabelWrap: { flex: 1, marginRight: 6 },
    dropdownLabel: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "600",
      letterSpacing: 0.3,
      textTransform: "uppercase",
    },
    dropdownValue: { color: colors.onSurface, fontSize: 13, fontWeight: "600" },
    clearBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 6,
      paddingHorizontal: 4,
    },
    clearBtnText: {
      color: colors.brandPrimary,
      fontWeight: "600",
      fontSize: 12,
    },
    menuBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.35)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    menuCard: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
    },
    importCard: { maxWidth: 420 },
    menuHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    menuTitle: { color: colors.onSurface, fontSize: 15, fontWeight: "700" },
    menuRow: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    menuRowText: { color: colors.onSurface, fontSize: 14 },

    // --- Import grid ---
    posRow: {
      flexDirection: "row",
      gap: 6,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 4,
    },
    posChip: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: "center",
    },
    posChipActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    posChipLabel: {
      color: colors.onSurface,
      fontSize: 13,
      fontWeight: "700",
    },
    posChipLabelActive: { color: colors.onBrandPrimary },
    posChipHint: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 2,
    },
    posChipHintActive: { color: colors.onBrandPrimary, opacity: 0.85 },
    gridHeader: {
      width: "100%",
      paddingTop: 4,
      paddingBottom: 2,
    },
    gridHeaderText: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    gridCard: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 10,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 96,
    },
    gridIcon: {
      width: 30,
      height: 30,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
      marginBottom: 6,
    },
    gridTitle: {
      color: colors.onSurface,
      fontSize: 12,
      fontWeight: "600",
      lineHeight: 15,
    },
    gridTier: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "700",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      marginTop: 4,
    },
    loading: { paddingVertical: 32, alignItems: "center" },
  });
}
