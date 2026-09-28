// Import-Markdown-or-Text modal. Two paths in: pick a .md / .txt file, or
// paste text directly. Parent decides how to convert and insert.

import Feather from "@react-native-vector-icons/feather";
import React from "react";
import {
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useEditorStyles } from "@/src/components/editor/editor-styles";
import { useTheme } from "@/src/theme";

export type ImportTextModalProps = {
  visible: boolean;
  onClose: () => void;
  importText: string;
  setImportText: (v: string) => void;
  onPickFile: () => void;
  onImport: () => void;
};

export function ImportTextModal({
  visible,
  onClose,
  importText,
  setImportText,
  onPickFile,
  onImport,
}: ImportTextModalProps) {
  const styles = useEditorStyles();
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.importSheet}
          onPress={() => {}}
          testID="editor-import-sheet"
        >
          <View style={styles.fontPickerHeader}>
            <Text style={styles.fontPickerTitle}>Import Markdown / Text</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Feather name="x" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          </View>
          <Text style={styles.moreSubtitle}>
            Paste your writing below, or open a .md/.txt file. Markdown
            formatting is preserved.
          </Text>
          <TouchableOpacity
            onPress={onPickFile}
            style={styles.filePickerBtn}
            testID="editor-import-file"
          >
            <Feather name="folder" size={16} color={colors.brandPrimary} />
            <Text style={styles.filePickerText}>Open .md or .txt file</Text>
          </TouchableOpacity>
          <TextInput
            value={importText}
            onChangeText={setImportText}
            multiline
            placeholder={
              "# Paste markdown here\n\n**Bold**, *italic*, - lists, > quotes…"
            }
            placeholderTextColor={colors.muted}
            style={styles.importInput}
            textAlignVertical="top"
            testID="editor-import-input"
          />
          <View style={styles.importActions}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={onClose}
              testID="editor-import-cancel"
            >
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={onImport}
              disabled={!importText.trim()}
              testID="editor-import-confirm"
            >
              <Text style={styles.primaryBtnText}>Import</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
