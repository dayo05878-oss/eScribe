// Save-as-template modal. Prompts the writer for a name (defaults to
// the current document title) and a one-line description, then hands
// off to `saveDocAsUserTemplate`. Kept intentionally tiny — the
// heavy lifting (HTML extraction, storage) is done by the caller /
// the user-templates lib.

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

import {
  saveDocAsUserTemplate,
  type UserTemplate,
} from "@/src/lib/user-templates";
import { colors } from "@/src/theme";

export function SaveAsTemplateSheet({
  visible,
  initialName,
  html,
  onClose,
  onSaved,
}: {
  visible: boolean;
  initialName: string;
  html: string;
  onClose: () => void;
  onSaved?: (tpl: UserTemplate) => void;
}) {
  const [name, setName] = useState(initialName);
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(initialName);
      setDesc("");
    }
  }, [visible, initialName]);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert(
        "Name your template",
        "Give it a short name so you can find it later.",
      );
      return;
    }
    setBusy(true);
    try {
      const tpl = await saveDocAsUserTemplate({
        name: trimmed,
        description: desc,
        html,
      });
      onSaved?.(tpl);
      onClose();
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message ?? "Please try again.");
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
          keyboard so the submit button / description field never
          get hidden under it on iOS. Android handles this via
          windowSoftInputMode=adjustResize in app.json. */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.avoider}
        pointerEvents="box-none"
      >
        <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>STUDIO · MY TEMPLATES</Text>
              <Text style={styles.title}>Save this as a template</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Feather name="x" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          </View>

          <Text style={styles.copy}>
            The current document&apos;s body will be stored as a
            starter you can pick from the Templates picker.
          </Text>

          <Text style={styles.label}>Template name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. Weekly Standup"
            placeholderTextColor={colors.muted}
            style={styles.input}
            maxLength={80}
            testID="save-tpl-name"
          />

          <Text style={styles.label}>Description (optional)</Text>
          <TextInput
            value={desc}
            onChangeText={setDesc}
            placeholder="One-line reminder for future you"
            placeholderTextColor={colors.muted}
            style={styles.input}
            maxLength={140}
            testID="save-tpl-desc"
          />

          <TouchableOpacity
            onPress={submit}
            disabled={busy}
            style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
            testID="save-tpl-submit"
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onBrandPrimary} />
            ) : (
              <>
                <Feather
                  name="bookmark"
                  size={14}
                  color={colors.onBrandPrimary}
                />
                <Text style={styles.primaryBtnText}>Save template</Text>
              </>
            )}
          </TouchableOpacity>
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
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 22,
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
