// Rename document modal — tiny focused sheet that lets the writer give
// a document a proper name without opening the editor. Mirrors
// save-as-template-sheet.tsx visually so the two feel like a pair.
//
// The parent passes the current title + a submit handler; this
// component owns only the ephemeral TextInput state.

import Feather from "@react-native-vector-icons/feather";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { colors } from "@/src/theme";

export function RenameDocumentSheet({
  visible,
  initialTitle,
  onClose,
  onRename,
}: {
  visible: boolean;
  initialTitle: string;
  onClose: () => void;
  onRename: (newTitle: string) => Promise<void> | void;
}) {
  const [name, setName] = useState(initialTitle);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) setName(initialTitle);
  }, [visible, initialTitle]);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert("Give it a name", "A document needs a title before we save it.");
      return;
    }
    if (trimmed.length > 120) {
      Alert.alert("Too long", "Document names top out at 120 characters.");
      return;
    }
    setBusy(true);
    try {
      await onRename(trimmed);
      onClose();
    } catch (e: any) {
      Alert.alert("Couldn't rename", e?.message ?? "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType={Platform.OS === "ios" ? "slide" : "fade"}
      onRequestClose={onClose}
    >
      {/* KeyboardAvoidingView lifts the sheet above the software
          keyboard. On iOS "padding" is the only behaviour that
          actually shifts a bottom sheet up; Android handles it via
          adjustResize in app.json so "height" is enough there. */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.avoider}
        pointerEvents="box-none"
      >
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eyebrow}>DOCUMENTS</Text>
                <Text style={styles.title}>Rename document</Text>
              </View>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Feather name="x" size={20} color={colors.onSurface} />
              </TouchableOpacity>
            </View>

            <Text style={styles.copy}>
              Give this document a name you&apos;ll recognise later. You
              can rename it any time from the Documents tab or from the
              editor&apos;s title bar.
            </Text>

            <Text style={styles.label}>Document name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Weekly Standup Notes"
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxLength={120}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={submit}
              testID="rename-doc-input"
            />

            <View style={styles.actions}>
              <TouchableOpacity
                onPress={onClose}
                disabled={busy}
                style={styles.cancelBtn}
                testID="rename-doc-cancel"
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submit}
                disabled={busy}
                style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
                testID="rename-doc-submit"
              >
                {busy ? (
                  <ActivityIndicator size="small" color={colors.onBrandPrimary} />
                ) : (
                  <>
                    <Feather name="check" size={14} color={colors.onBrandPrimary} />
                    <Text style={styles.primaryBtnText}>Rename</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  avoider: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 22,
    paddingBottom: 32,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 1.4,
    fontWeight: "800",
    marginBottom: 4,
  },
  title: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  copy: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 18,
  },
  label: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 1.4,
    fontWeight: "700",
    marginTop: 8,
    marginBottom: 6,
    textTransform: "uppercase",
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 12 : 8,
    color: colors.onSurface,
    fontSize: 15,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 22,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelBtnText: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  primaryBtn: {
    flex: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  primaryBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
