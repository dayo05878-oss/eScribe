// "Save As…" prompt — asks for a new title and delegates the actual copy to
// the parent (a react-query duplicate mutation). Warns about OS-reserved
// filename characters so exports don't surprise the writer later.

import React from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useEditorStyles } from "@/src/components/editor/editor-styles";
import { spacing, useTheme } from "@/src/theme";

export type SaveAsModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isPending: boolean;
  saveAsTitle: string;
  setSaveAsTitle: (v: string) => void;
};

export function SaveAsModal({
  visible,
  onClose,
  onConfirm,
  isPending,
  saveAsTitle,
  setSaveAsTitle,
}: SaveAsModalProps) {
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
          testID="editor-save-as-sheet"
        >
          <Text style={styles.moreTitle}>Save As…</Text>
          <Text style={styles.moreSubtitle}>
            Pick a new title. This creates a copy — the original stays untouched.
          </Text>
          <TextInput
            value={saveAsTitle}
            onChangeText={(v) => setSaveAsTitle(v.slice(0, 120))}
            maxLength={120}
            placeholder="Copy of …"
            placeholderTextColor={colors.muted}
            style={styles.findInput}
            autoFocus
            testID="editor-save-as-title"
          />
          {saveAsTitle.match(/[<>:"/\\|?*]/) ? (
            <Text style={styles.titleWarnText}>
              Reserved characters will be replaced with &ldquo;_&rdquo; on export.
            </Text>
          ) : null}
          <View
            style={{
              flexDirection: "row",
              gap: spacing.md,
              marginTop: spacing.md,
              justifyContent: "flex-end",
            }}
          >
            <TouchableOpacity onPress={onClose} testID="editor-save-as-cancel">
              <Text style={{ color: colors.muted, padding: 8 }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.findBtn}
              onPress={onConfirm}
              disabled={isPending}
              testID="editor-save-as-confirm"
            >
              {isPending ? (
                <ActivityIndicator color={colors.onBrandPrimary} />
              ) : (
                <Text style={styles.findBtnText}>Save copy</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
