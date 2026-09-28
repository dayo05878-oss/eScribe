// "Create a Cover" prompt — asks for title / subtitle / author and hands the
// values back to the editor which builds a centred cover block at the top of
// the document.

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
import { spacing, useTheme } from "@/src/theme";

export type CreateCoverModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;

  coverTitle: string;
  setCoverTitle: (v: string) => void;
  coverSubtitle: string;
  setCoverSubtitle: (v: string) => void;
  coverAuthor: string;
  setCoverAuthor: (v: string) => void;
};

export function CreateCoverModal({
  visible,
  onClose,
  onConfirm,
  coverTitle,
  setCoverTitle,
  coverSubtitle,
  setCoverSubtitle,
  coverAuthor,
  setCoverAuthor,
}: CreateCoverModalProps) {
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
          testID="editor-cover-sheet"
        >
          <Text style={styles.moreTitle}>Create a Cover</Text>
          <Text style={styles.moreSubtitle}>
            Adds a centred cover page at the top of the document.
          </Text>
          <TextInput
            value={coverTitle}
            onChangeText={(v) => setCoverTitle(v.slice(0, 100))}
            maxLength={100}
            placeholder="Cover title"
            placeholderTextColor={colors.muted}
            style={[styles.findInput, { marginTop: spacing.sm }]}
            autoFocus
            testID="cover-title"
          />
          <TextInput
            value={coverSubtitle}
            onChangeText={(v) => setCoverSubtitle(v.slice(0, 120))}
            maxLength={120}
            placeholder="Subtitle (optional)"
            placeholderTextColor={colors.muted}
            style={[styles.findInput, { marginTop: 6 }]}
            testID="cover-subtitle"
          />
          <TextInput
            value={coverAuthor}
            onChangeText={(v) => setCoverAuthor(v.slice(0, 80))}
            maxLength={80}
            placeholder="Author (optional)"
            placeholderTextColor={colors.muted}
            style={[styles.findInput, { marginTop: 6 }]}
            testID="cover-author"
          />
          <View
            style={{
              flexDirection: "row",
              gap: spacing.md,
              marginTop: spacing.md,
              justifyContent: "flex-end",
            }}
          >
            <TouchableOpacity onPress={onClose} testID="cover-cancel">
              <Text style={{ color: colors.muted, padding: 8 }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.findBtn}
              onPress={onConfirm}
              testID="cover-confirm"
            >
              <Text style={styles.findBtnText}>Insert cover</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
