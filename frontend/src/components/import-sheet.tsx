// Import bottom-sheet. Lets users bring a document into MEE from any of
// four sources: device storage (real file picker), Google Drive (via the
// installed Drive app / web URL), email attachments (info card),
// WhatsApp attachments (info card). The last three rely on the platform
// "Share to My Ebantic Editor" flow so we show plain-language steps.

import Feather from "@react-native-vector-icons/feather";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { api } from "@/src/lib/api";
import { htmlToText } from "@/src/lib/exporters";
import { markdownToHtml, looksLikeMarkdown, plainTextToHtml } from "@/src/lib/markdown";
import { useWriterPrefs } from "@/src/lib/writer-prefs";
import { makeStyles, spacing, useTheme } from "@/src/theme";

interface Props {
  visible: boolean;
  onClose: () => void;
}

type Source = "device" | "drive" | "email" | "whatsapp";

const SOURCES: {
  key: Source;
  icon: string;
  label: string;
  hint: string;
}[] = [
  {
    key: "device",
    icon: "smartphone",
    label: "Device storage",
    hint: "Pick a .txt, .md, .rtf or .docx file already saved on this device.",
  },
  {
    key: "drive",
    icon: "cloud",
    label: "Google Drive",
    hint: "Open Drive, tap the file → Share → \"My Ebantic Editor\".",
  },
  {
    key: "email",
    icon: "mail",
    label: "Email attachment",
    hint: "Open the attachment in your mail app → Share → \"My Ebantic Editor\".",
  },
  {
    key: "whatsapp",
    icon: "message-circle",
    label: "WhatsApp attachment",
    hint: "Tap the document in the chat → Share → \"My Ebantic Editor\".",
  },
];

export function ImportSheet({ visible, onClose }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const prefs = useWriterPrefs();
  const [busy, setBusy] = useState<Source | null>(null);
  const [expanded, setExpanded] = useState<Source | null>(null);

  const pickFromDevice = async () => {
    setBusy("device");
    try {
      const res = await DocumentPicker.getDocumentAsync({
        // Text-based only for now; RTF passes through as raw markup that we'll
        // strip. .docx requires a native decoder — surfaced in a future update.
        type: ["text/*", "application/rtf"],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) {
        setBusy(null);
        return;
      }
      const file = res.assets[0];
      const name = file.name ?? "Imported document";
      let raw = "";
      try {
        raw = await FileSystem.readAsStringAsync(file.uri);
      } catch (e) {
        Alert.alert(
          "Import failed",
          "Could not read that file. Only text-based formats are supported right now.",
        );
        setBusy(null);
        return;
      }
      let html = "";
      if (name.toLowerCase().endsWith(".md") || looksLikeMarkdown(raw)) {
        html = markdownToHtml(raw);
      } else {
        html = plainTextToHtml(raw);
      }
      const contentText = htmlToText(html);
      const title = name.replace(/\.[^.]+$/, "").slice(0, 80) || "Imported document";
      const doc = await api.createDocument({
        title,
        content_html: html,
        content_text: contentText,
        font_family: prefs.fontFamily,
        font_size: prefs.fontSize,
      });
      onClose();
      router.push(`/editor/${doc.id}`);
    } catch (e: any) {
      Alert.alert("Import failed", e?.message ?? "Unknown error");
    } finally {
      setBusy(null);
    }
  };

  const openDrive = async () => {
    // Best-effort deep link — falls back to the web.
    try {
      const url = "googledrive://";
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
        return;
      }
    } catch {
      // ignore
    }
    Linking.openURL("https://drive.google.com").catch(() => {});
  };

  const handlePick = (src: Source) => {
    if (src === "device") {
      pickFromDevice();
      return;
    }
    if (src === "drive") {
      openDrive();
      return;
    }
    // Email + WhatsApp: expand instructions inline.
    setExpanded((cur) => (cur === src ? null : src));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={styles.sheet}
          onPress={() => {}}
          testID="documents-import-sheet"
        >
          <View style={styles.handle} />
          <Text style={styles.title}>Import a document</Text>
          <Text style={styles.subtitle}>
            Bring in an existing file from any of these sources.
          </Text>
          <ScrollView style={{ maxHeight: 460 }}>
            {SOURCES.map((s) => {
              const isBusy = busy === s.key;
              const isExpanded = expanded === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  style={[styles.row, isExpanded && styles.rowExpanded]}
                  onPress={() => handlePick(s.key)}
                  activeOpacity={0.7}
                  disabled={isBusy}
                  testID={`import-source-${s.key}`}
                >
                  <View style={styles.rowIcon}>
                    <Feather
                      name={s.icon as any}
                      size={20}
                      color={colors.brandPrimary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowLabel}>{s.label}</Text>
                    <Text style={styles.rowHint}>{s.hint}</Text>
                    {isExpanded && (s.key === "email" || s.key === "whatsapp") ? (
                      <View style={styles.stepsBox}>
                        <Text style={styles.stepsTitle}>
                          How to import via {s.label}:
                        </Text>
                        <Text style={styles.stepLine}>
                          1. Open the {s.key === "email" ? "email" : "chat"} that has the file.
                        </Text>
                        <Text style={styles.stepLine}>
                          2. Tap the attachment to preview it.
                        </Text>
                        <Text style={styles.stepLine}>
                          3. Tap the {Platform.OS === "ios" ? "Share" : "⋮"} button.
                        </Text>
                        <Text style={styles.stepLine}>
                          4. Choose &ldquo;My Ebantic Editor&rdquo; from the list.
                        </Text>
                        <Text style={styles.stepFoot}>
                          Tip: on first use scroll to the end of the share list and toggle MEE on.
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Feather
                    name={isBusy ? "loader" : "chevron-right"}
                    size={16}
                    color={colors.muted}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            testID="import-close"
          >
            <Text style={styles.closeBtnText}>Done</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.divider,
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: 6,
  },
  rowExpanded: {
    backgroundColor: colors.surfaceSecondary,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  rowHint: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  stepsBox: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  stepsTitle: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
  },
  stepLine: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  stepFoot: {
    color: colors.muted,
    fontSize: 11,
    fontStyle: "italic",
    marginTop: 4,
  },
  closeBtn: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 4,
    alignItems: "center",
    backgroundColor: colors.brandPrimary,
  },
  closeBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
}));
