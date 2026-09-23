// Snippet composer — turns a passage into a shareable image card.
// Uses react-native-view-shot to capture a styled preview View as a PNG,
// then shares it via expo-sharing. Works on native; on web the composer
// still renders (design preview) but capture requires a native runtime.

import Feather from "@react-native-vector-icons/feather";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { captureRef } from "react-native-view-shot";

import { makeStyles, spacing, useTheme } from "@/src/theme";

const CARD_STYLES = [
  {
    key: "paper",
    label: "Paper",
    bg: "#FDFCF8",
    accent: "#A44D33",
    text: "#1C1C1A",
    muted: "#4D4B46",
  },
  {
    key: "ink",
    label: "Ink",
    bg: "#1C1C1A",
    accent: "#EFE0D9",
    text: "#FDFCF8",
    muted: "#C9C7BE",
  },
  {
    key: "sepia",
    label: "Sepia",
    bg: "#F5EBD9",
    accent: "#A44D33",
    text: "#3D2817",
    muted: "#7A6448",
  },
  {
    key: "sunset",
    label: "Sunset",
    bg: "#EFE0D9",
    accent: "#A44D33",
    text: "#5B2A17",
    muted: "#8A5643",
  },
] as const;

type CardStyle = (typeof CARD_STYLES)[number];

const MAX_LEN = 320;

export function SnippetComposer({
  visible,
  initialText,
  fontFamily,
  onClose,
}: {
  visible: boolean;
  initialText: string;
  fontFamily: string;
  onClose: () => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [text, setText] = useState(() => (initialText || "").slice(0, MAX_LEN));
  const [author, setAuthor] = useState("");
  const [styleIdx, setStyleIdx] = useState(0);
  const [sharing, setSharing] = useState(false);
  const cardRef = useRef<View>(null);

  const style: CardStyle = CARD_STYLES[styleIdx];

  const share = async () => {
    if (!text.trim()) {
      Alert.alert("Snippet is empty", "Add some text before sharing.");
      return;
    }
    if (Platform.OS === "web") {
      Alert.alert(
        "Native only",
        "Image capture works on iOS and Android. Open the app in Expo Go or a device build to share as an image.",
      );
      return;
    }
    setSharing(true);
    try {
      const uri = await captureRef(cardRef, { format: "png", quality: 1, result: "tmpfile" });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        // Give the file a nice name.
        const nice = `${(FileSystem as any).cacheDirectory ?? ""}freetype-snippet-${Date.now()}.png`;
        try {
          await FileSystem.copyAsync({ from: uri, to: nice });
          await Sharing.shareAsync(nice, { mimeType: "image/png", dialogTitle: "Share snippet" });
        } catch {
          await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share snippet" });
        }
      }
    } catch (e) {
      Alert.alert("Could not create image", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSharing(false);
    }
  };

  if (!visible) return null;

  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={() => {}} testID="snippet-composer">
        <View style={styles.header}>
          <Text style={styles.title}>Share Snippet</Text>
          <TouchableOpacity onPress={onClose} hitSlop={12}>
            <Feather name="x" size={20} color={colors.onSurface} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled">
          <Text style={styles.helper}>
            Compose a beautifully typeset image card that anyone can share.
          </Text>

          {/* Preview card (this View is captured) */}
          <View style={styles.previewWrap}>
            <View
              ref={cardRef}
              collapsable={false}
              style={[styles.card, { backgroundColor: style.bg }]}
              testID="snippet-preview"
            >
              <View style={[styles.cardAccent, { backgroundColor: style.accent }]} />
              <Text
                style={[
                  styles.cardQuote,
                  { color: style.text, fontFamily },
                ]}
              >
                “{text.trim() || "Your passage will appear here."}”
              </Text>
              <View style={styles.cardFooter}>
                <View style={[styles.cardFooterRule, { backgroundColor: style.muted }]} />
                {author.trim() ? (
                  <Text style={[styles.cardAuthor, { color: style.muted }]}>— {author.trim()}</Text>
                ) : null}
                <Text style={[styles.cardBrand, { color: style.accent }]}>FreeType</Text>
              </View>
            </View>
          </View>

          <Text style={styles.fieldLabel}>PASSAGE ({text.length}/{MAX_LEN})</Text>
          <TextInput
            value={text}
            onChangeText={(t) => setText(t.slice(0, MAX_LEN))}
            multiline
            placeholder="Type or paste a short passage…"
            placeholderTextColor={colors.muted}
            style={styles.textInput}
            textAlignVertical="top"
            testID="snippet-text-input"
          />

          <Text style={styles.fieldLabel}>ATTRIBUTION (optional)</Text>
          <TextInput
            value={author}
            onChangeText={(t) => setAuthor(t.slice(0, 40))}
            placeholder="e.g. Your name"
            placeholderTextColor={colors.muted}
            style={styles.textInputSingle}
            testID="snippet-author-input"
          />

          <Text style={styles.fieldLabel}>STYLE</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.styleRow}
          >
            {CARD_STYLES.map((s, i) => {
              const active = i === styleIdx;
              return (
                <TouchableOpacity
                  key={s.key}
                  onPress={() => setStyleIdx(i)}
                  style={[styles.styleChip, active && styles.styleChipActive]}
                  testID={`snippet-style-${s.key}`}
                >
                  <View style={[styles.styleSwatch, { backgroundColor: s.bg }]}>
                    <View style={[styles.styleSwatchAccent, { backgroundColor: s.accent }]} />
                  </View>
                  <Text style={[styles.styleLabel, active && styles.styleLabelActive]}>{s.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </ScrollView>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={onClose} testID="snippet-cancel">
            <Text style={styles.secondaryBtnText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, (sharing || !text.trim()) && { opacity: 0.6 }]}
            onPress={share}
            disabled={sharing || !text.trim()}
            testID="snippet-share"
          >
            <Feather name="share-2" size={14} color={colors.onBrandPrimary} />
            <Text style={styles.primaryBtnText}>{sharing ? "Preparing…" : "Share image"}</Text>
          </TouchableOpacity>
        </View>
      </Pressable>
    </Pressable>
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
    maxHeight: "92%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  title: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  helper: { color: colors.muted, fontSize: 12, lineHeight: 17, marginBottom: spacing.md },

  previewWrap: {
    alignItems: "center",
    padding: spacing.md,
    backgroundColor: colors.surfaceTertiary,
    borderRadius: 6,
    marginBottom: spacing.lg,
  },
  card: {
    width: 300,
    minHeight: 300,
    padding: spacing.xl,
    borderRadius: 6,
    justifyContent: "space-between",
  },
  cardAccent: { width: 32, height: 3, marginBottom: spacing.md },
  cardQuote: {
    fontSize: 20,
    lineHeight: 28,
    flex: 1,
  },
  cardFooter: { marginTop: spacing.lg, gap: 8 },
  cardFooterRule: { height: StyleSheet.hairlineWidth, width: 40, opacity: 0.6 },
  cardAuthor: { fontSize: 12, fontStyle: "italic" },
  cardBrand: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
  },

  fieldLabel: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  textInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    padding: spacing.md,
    minHeight: 100,
    color: colors.onSurface,
    fontSize: 14,
    lineHeight: 20,
    backgroundColor: colors.surfaceSecondary,
  },
  textInputSingle: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    padding: spacing.md,
    color: colors.onSurface,
    fontSize: 14,
    backgroundColor: colors.surfaceSecondary,
  },
  styleRow: { gap: spacing.sm, paddingVertical: spacing.xs },
  styleChip: {
    alignItems: "center",
    gap: 4,
    padding: 6,
    borderRadius: 4,
  },
  styleChipActive: { backgroundColor: colors.brandTertiary },
  styleSwatch: {
    width: 44,
    height: 44,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    padding: 8,
    justifyContent: "flex-end",
  },
  styleSwatchAccent: { width: 20, height: 3, borderRadius: 1 },
  styleLabel: { color: colors.onSurfaceSecondary, fontSize: 11 },
  styleLabelActive: { color: colors.onBrandTertiary, fontWeight: "700" },

  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.brandPrimary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 4,
  },
  primaryBtnText: { color: colors.onBrandPrimary, fontWeight: "600" },
  secondaryBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  secondaryBtnText: { color: colors.onSurface, fontWeight: "500" },
}));
