// Table-picker sheet — extracted from `app/editor/[id].tsx` so the main
// editor file stays focused on state + the editor engine. Pure UI.

import React from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";

import { useEditorStyles } from "@/src/components/editor/editor-styles";

const SIZES = [
  { r: 2, c: 2 },
  { r: 3, c: 3 },
  { r: 4, c: 3 },
  { r: 5, c: 4 },
  { r: 6, c: 5 },
] as const;

export type TableModalProps = {
  visible: boolean;
  onClose: () => void;
  onPickSize: (rows: number, cols: number) => void;
};

export function TableModal({ visible, onClose, onPickSize }: TableModalProps) {
  const styles = useEditorStyles();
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
        </Pressable>
      </Pressable>
    </Modal>
  );
}
