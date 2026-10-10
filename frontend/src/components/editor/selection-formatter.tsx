// Left-rail selection formatter. Sits pinned to the left edge of the
// editor screen; the "Aa" tab pokes out even when collapsed so the user
// can find it. When expanded, exposes two dropdowns:
//   * Font family — one of FONT_CATALOG plus any custom fonts the user
//     has uploaded (Carpet tier feature).
//   * Font size   — a preset ladder (10-96px) covering "resume name"
//     down to "footnote" typographic needs.
//
// The parent editor screen owns the ref to whichever editor surface is
// mounted (RichEditor on native, WebEditor on web) and passes back two
// simple callbacks — this component stays presentational.

import Feather from "@react-native-vector-icons/feather";
import { useCallback, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { FONT_CATALOG } from "@/src/components/editor/editor-constants";
import { FONT_SIZE_STEPS } from "@/src/lib/selection-formatting";
import { useTheme, spacing } from "@/src/theme";
import { AppFlatList as FlatList } from "@/src/components/app-flat-list";

type Props = {
  onApplyFamily: (family: string) => void;
  onApplySize: (px: number) => void;
  onClearSize?: () => void;
  extraFonts?: string[]; // user-uploaded fonts (Carpet)
  topInset?: number;     // pushes the rail below any header
};

type OpenMenu = "family" | "size" | null;

export function SelectionFormatter({
  onApplyFamily,
  onApplySize,
  onClearSize,
  extraFonts = [],
  topInset = 0,
}: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [expanded, setExpanded] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);

  const closeMenu = useCallback(() => setOpenMenu(null), []);

  const families = [...extraFonts, ...FONT_CATALOG.map((f) => f.family)];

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
              Highlight text first, then pick a font or size.
            </Text>

            <TouchableOpacity
              style={styles.dropdownRow}
              onPress={() => setOpenMenu("family")}
              testID="selection-formatter-family-open"
            >
              <View style={styles.dropdownLabelWrap}>
                <Text style={styles.dropdownLabel}>Font</Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>
                  Choose…
                </Text>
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
                <Text style={styles.dropdownValue} numberOfLines={1}>
                  Choose…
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
            accessibilityLabel="Open selection font and size tools"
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
  });
}
