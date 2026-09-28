// Table-picker sheet — extracted from `app/editor/[id].tsx` so the main
// editor file stays focused on state + the editor engine. Pure UI.
//
// Two panels:
//   * Insert new — pick a starting size (up to 10 × 10)
//   * Extend current — add N rows or N columns to the table the caret is in
//     (N ∈ {1, 2, 5, 10})

import Feather from "@react-native-vector-icons/feather";
import React from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";

import { useEditorStyles } from "@/src/components/editor/editor-styles";
import { spacing, useTheme } from "@/src/theme";

const SIZES = [
  { r: 2, c: 2 },
  { r: 3, c: 3 },
  { r: 4, c: 3 },
  { r: 5, c: 4 },
  { r: 6, c: 5 },
  { r: 8, c: 6 },
  { r: 10, c: 10 },
] as const;

const BULK_STEPS = [1, 2, 5, 10] as const;

export type TableModalProps = {
  visible: boolean;
  onClose: () => void;
  onPickSize: (rows: number, cols: number) => void;
  onExtend: (mode: "rows" | "cols", n: number) => void;
  onDeleteCurrent: (mode: "row" | "col") => void;
};

export function TableModal({
  visible,
  onClose,
  onPickSize,
  onExtend,
  onDeleteCurrent,
}: TableModalProps) {
  const styles = useEditorStyles();
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.tableSheet}
          onPress={() => {}}
          testID="editor-table-modal"
        >
          <Text style={styles.moreTitle}>Insert table</Text>
          <Text style={styles.moreSubtitle}>
            Pick a size — you can edit cells afterwards.
          </Text>
          <View style={styles.tableChoices}>
            {SIZES.map((size) => (
              <TouchableOpacity
                key={`${size.r}x${size.c}`}
                style={styles.tableChoice}
                onPress={() => onPickSize(size.r, size.c)}
                testID={`table-size-${size.r}x${size.c}`}
              >
                <Text style={styles.tableChoiceText}>
                  {size.r} × {size.c}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ height: spacing.md }} />

          <Text style={styles.moreTitle}>Extend current table</Text>
          <Text style={styles.moreSubtitle}>
            Place your caret in any cell first, then tap to add.
          </Text>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
            <Feather name="chevrons-down" size={14} color={colors.brandPrimary} />
            <Text style={styles.tableChoiceText}>Add rows</Text>
          </View>
          <View style={styles.tableChoices}>
            {BULK_STEPS.map((n) => (
              <TouchableOpacity
                key={`row-${n}`}
                style={styles.tableChoice}
                onPress={() => {
                  onExtend("rows", n);
                  onClose();
                }}
                testID={`table-add-rows-${n}`}
              >
                <Text style={styles.tableChoiceText}>
                  +{n} row{n === 1 ? "" : "s"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 }}>
            <Feather name="chevrons-right" size={14} color={colors.brandPrimary} />
            <Text style={styles.tableChoiceText}>Add columns</Text>
          </View>
          <View style={styles.tableChoices}>
            {BULK_STEPS.map((n) => (
              <TouchableOpacity
                key={`col-${n}`}
                style={styles.tableChoice}
                onPress={() => {
                  onExtend("cols", n);
                  onClose();
                }}
                testID={`table-add-cols-${n}`}
              >
                <Text style={styles.tableChoiceText}>
                  +{n} col{n === 1 ? "" : "s"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ height: spacing.md }} />

          <Text style={styles.moreSubtitle}>
            <Text style={{ fontWeight: "600", color: colors.onSurface }}>Tip:</Text>
            {" "}long-press any cell in a table for a floating &ldquo;Delete row / column&rdquo; menu — or use the buttons below to delete the row / column your caret is currently inside.
          </Text>

          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
            <TouchableOpacity
              style={[styles.tableChoice, { flexDirection: "row", alignItems: "center", gap: 6 }]}
              onPress={() => {
                onDeleteCurrent("row");
                onClose();
              }}
              testID="table-delete-row"
            >
              <Feather name="minus-square" size={12} color={colors.warning} />
              <Text style={styles.tableChoiceText}>Delete row</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tableChoice, { flexDirection: "row", alignItems: "center", gap: 6 }]}
              onPress={() => {
                onDeleteCurrent("col");
                onClose();
              }}
              testID="table-delete-col"
            >
              <Feather name="minus-square" size={12} color={colors.warning} />
              <Text style={styles.tableChoiceText}>Delete col</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
