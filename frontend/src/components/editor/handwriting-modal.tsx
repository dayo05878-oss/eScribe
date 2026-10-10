// Full-screen handwriting-to-text modal (Carpet tier feature).
//
// Behaviour:
//   * Native (iOS/Android EAS build) — captures ink via `<InkCanvas>`,
//     sends stroke arrays to the local `expo-digital-ink` module which
//     calls Google ML Kit Digital Ink Recognition on-device (offline,
//     free, no API key). Converts to plain text and hands it to the
//     parent via `onConvert(text)`.
//   * Web / Expo Go / any build without the native module — shows a
//     friendly placeholder card explaining the feature is available in
//     the mobile build. Cancel is the only action.
//
// The parent screen is responsible for HTML-escaping and inserting the
// returned text at the caret (see `textToInsertableHtml` in
// `src/lib/digital-ink.ts`).

import Feather from "@react-native-vector-icons/feather";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  isDigitalInkAvailable,
  isModelReady,
  recognizeInk,
  downloadModel,
  polishText,
  HANDWRITING_LANGS,
  type HandwritingLangTag,
  type RecognizeError,
} from "@/src/lib/digital-ink";
import { useEntitlements } from "@/src/lib/entitlements";
import { useHandwritingSnippets } from "@/src/lib/handwriting-snippets";
import { InkCanvas, type InkCanvasHandle } from "./ink-canvas";
import { spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

export type HandwritingMode = "raw" | "polished";

export type HandwritingModalProps = {
  visible: boolean;
  onClose: () => void;
  onConvert: (text: string) => void;
  /**
   * `"raw"` — Studio tier. Inserts the top ML Kit candidate verbatim, no
   *           post-processing. Fast, rough, sometimes ugly.
   * `"polished"` — Carpet tier. Shows up to 3 candidates the writer can pick
   *                between, applies capitalisation/quote/spacing cleanup
   *                before insert. Slower path, cleaner result.
   */
  mode: HandwritingMode;
};

const ERROR_LABEL: Record<RecognizeError, string> = {
  "native-module-unavailable":
    "Handwriting recognition ships in the iOS and Android build. Publish the app and generate a build to enable it.",
  "model-not-ready":
    "English handwriting model isn't ready yet. Try again in a moment.",
  "model-download-failed":
    "Couldn't download the English handwriting model. Check your connection and try again.",
  "no-strokes": "Write something first, then tap Convert.",
  "recognition-failed":
    "Couldn't read that. Try writing a little larger or clearer.",
};

export function HandwritingModal({
  visible,
  onClose,
  onConvert,
  mode,
}: HandwritingModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const ent = useEntitlements();
  const canvasRef = useRef<InkCanvasHandle | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [pickedIndex, setPickedIndex] = useState(0);
  const [lang, setLang] = useState<HandwritingLangTag>("en-US");

  const nativeAvailable = useMemo(
    () => Platform.OS !== "web" && isDigitalInkAvailable(),
    [],
  );

  const availableLangs = useMemo(
    () =>
      HANDWRITING_LANGS.map((l) => ({
        ...l,
        unlocked: l.languageGate === null ? true : ent.has(l.languageGate),
      })),
    [ent],
  );

  const { snippets, add: addSnippet, remove: removeSnippet, bumpUsage } =
    useHandwritingSnippets();

  // Kick off a background model check so the first Convert is fast. Re-runs
  // whenever the writer switches languages.
  useEffect(() => {
    if (!visible || !nativeAvailable) return;
    (async () => {
      const ready = await isModelReady(lang);
      if (!ready) {
        setStatus(`Downloading ${lang} handwriting model (one-time)…`);
        await downloadModel(lang);
        setStatus("Ready — write and tap Convert.");
      }
    })();
  }, [visible, nativeAvailable, lang]);

  useEffect(() => {
    if (!visible) {
      setStrokeCount(0);
      setStatus("");
      setCandidates([]);
      setPickedIndex(0);
    }
  }, [visible]);

  const styles = makeStyles(colors, insets.top, insets.bottom);

  const applyMode = (raw: string): string =>
    mode === "polished" ? polishText(raw) : raw;

  const doConvert = async () => {
    if (busy) return;
    const strokes = canvasRef.current?.getStrokes() ?? [];
    if (strokes.length === 0) {
      setStatus(ERROR_LABEL["no-strokes"]);
      return;
    }
    setBusy(true);
    setStatus("Reading your writing…");
    const res = await recognizeInk(strokes, lang);
    setBusy(false);
    if (res.ok) {
      // Polished mode keeps up to 3 candidates; raw mode uses top-1 only.
      const cleaned =
        mode === "polished"
          ? res.candidates.slice(0, 3).map(applyMode)
          : [applyMode(res.text)];
      setCandidates(cleaned);
      setPickedIndex(0);
      setStatus(
        cleaned[0]
          ? mode === "polished"
            ? "Preview below. Pick a candidate, then tap Insert."
            : "Preview below. Tap Insert to place it at the caret."
          : "Recognizer returned nothing. Try writing more clearly.",
      );
    } else {
      setStatus(ERROR_LABEL[res.reason]);
    }
  };

  const doInsert = () => {
    const picked = candidates[pickedIndex];
    if (!picked) return;
    onConvert(picked);
    onClose();
  };

  const preview = candidates[pickedIndex] ?? "";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
      testID="handwriting-modal"
    >
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Handwrite → Text</Text>
            <Text style={styles.subtitle}>
              {mode === "polished"
                ? "Polished · candidate picker + auto-capitalise"
                : "Raw · fastest, no cleanup"}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            testID="handwriting-close"
          >
            <Feather name="x" size={22} color={colors.onSurface} />
          </Pressable>
        </View>

        {!nativeAvailable ? (
          <View style={styles.placeholder} testID="handwriting-placeholder">
            <View style={styles.placeholderIcon}>
              <Feather name="edit-3" size={28} color={colors.brandPrimary} />
            </View>
            <Text style={styles.placeholderTitle}>
              Available in the iOS/Android build
            </Text>
            <Text style={styles.placeholderBody}>
              Handwriting-to-text uses on-device recognition (Apple PencilKit
              on iOS 27+ / Google ML Kit Digital Ink on Android) — free,
              offline and private. It ships in the mobile build only.
              {"\n\n"}
              When you&apos;re ready, tap <Text style={{ fontWeight: "700" }}>Publish</Text> in Emergent
              (top-right), then <Text style={{ fontWeight: "700" }}>Generate iOS / Android build</Text>.
              You can write anywhere in the editor after installing that build.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={onClose}
              testID="handwriting-placeholder-ok"
            >
              <Text style={styles.primaryBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Language picker — greyed chips are locked behind a higher tier */}
            <View style={styles.langPicker} testID="handwriting-langs">
              <Text style={styles.snippetLabel}>LANGUAGE</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.snippetRow}
              >
                {availableLangs.map((l) => {
                  const active = lang === l.tag;
                  return (
                    <TouchableOpacity
                      key={l.tag}
                      onPress={() => {
                        if (!l.unlocked) {
                          setStatus(
                            `${l.label} handwriting is unlocked at ${
                              l.languageGate === "spellcheck_carpet" ? "Carpet" : "Author"
                            } tier.`,
                          );
                          return;
                        }
                        setLang(l.tag);
                        setCandidates([]);
                        setStatus("");
                      }}
                      style={[
                        styles.langChip,
                        active && styles.langChipActive,
                        !l.unlocked && { opacity: 0.55 },
                      ]}
                      testID={`handwriting-lang-${l.tag}`}
                    >
                      {!l.unlocked ? (
                        <Feather name="lock" size={10} color={colors.muted} />
                      ) : null}
                      <Text
                        style={[
                          styles.langChipText,
                          active && styles.langChipTextActive,
                        ]}
                      >
                        {l.label}
                      </Text>
                      <Text
                        style={[
                          styles.langChipNative,
                          active && styles.langChipTextActive,
                        ]}
                      >
                        · {l.native}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {snippets.length > 0 ? (
              <View style={styles.snippetStrip} testID="handwriting-snippets">
                <Text style={styles.snippetLabel}>SAVED</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.snippetRow}
                >
                  {snippets.map((s) => (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => {
                        void bumpUsage(s.id);
                        onConvert(s.text);
                        onClose();
                      }}
                      onLongPress={() =>
                        Alert.alert(
                          "Delete snippet?",
                          `"${s.label}"`,
                          [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete",
                              style: "destructive",
                              onPress: () => {
                                void removeSnippet(s.id);
                              },
                            },
                          ],
                        )
                      }
                      style={styles.snippetChip}
                      testID={`handwriting-snippet-${s.id}`}
                    >
                      <Feather
                        name="edit-2"
                        size={11}
                        color={colors.brandPrimary}
                      />
                      <Text
                        numberOfLines={1}
                        style={styles.snippetChipText}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}
            <View style={styles.canvasWrap}>
              <InkCanvas
                ref={canvasRef}
                color={colors.onSurface}
                strokeWidth={3.5}
                onChange={setStrokeCount}
              />
              {strokeCount === 0 ? (
                <View pointerEvents="none" style={styles.hint}>
                  <Text style={styles.hintText}>
                    Write in English with your finger or stylus
                  </Text>
                </View>
              ) : null}
            </View>

            {preview ? (
              <View style={styles.previewBox} testID="handwriting-preview">
                <Text style={styles.previewLabel}>PREVIEW</Text>
                <Text style={styles.previewText}>{preview}</Text>
                {mode === "polished" && candidates.length > 1 ? (
                  <View style={styles.candidateRow}>
                    {candidates.map((c, i) => (
                      <TouchableOpacity
                        key={`${i}-${c}`}
                        onPress={() => setPickedIndex(i)}
                        style={[
                          styles.candidateChip,
                          i === pickedIndex && styles.candidateChipActive,
                        ]}
                        testID={`handwriting-candidate-${i}`}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.candidateChipText,
                            i === pickedIndex && styles.candidateChipTextActive,
                          ]}
                        >
                          {c || "(empty)"}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
                {/* Save-as-snippet — one-tap to add current preview to favourites */}
                {preview ? (
                  <TouchableOpacity
                    style={styles.saveSnippetRow}
                    onPress={async () => {
                      const saved = await addSnippet(preview);
                      if (saved) {
                        setStatus(`Saved "${saved.label}" to snippets.`);
                      }
                    }}
                    testID="handwriting-save-snippet"
                  >
                    <Feather name="star" size={12} color={colors.brandPrimary} />
                    <Text style={styles.saveSnippetText}>
                      Save as snippet
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {status ? (
              <View style={styles.statusRow}>
                {busy ? (
                  <ActivityIndicator size="small" color={colors.brandPrimary} />
                ) : null}
                <Text style={styles.statusText}>{status}</Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => canvasRef.current?.undo()}
                disabled={strokeCount === 0}
                testID="handwriting-undo"
              >
                <Feather
                  name="corner-up-left"
                  size={14}
                  color={strokeCount === 0 ? colors.muted : colors.onSurface}
                />
                <Text
                  style={[
                    styles.secondaryBtnText,
                    strokeCount === 0 && { color: colors.muted },
                  ]}
                >
                  Undo
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => {
                  canvasRef.current?.clear();
                  setCandidates([]);
                  setPickedIndex(0);
                  setStatus("");
                }}
                disabled={strokeCount === 0}
                testID="handwriting-clear"
              >
                <Feather
                  name="rotate-ccw"
                  size={14}
                  color={strokeCount === 0 ? colors.muted : colors.onSurface}
                />
                <Text
                  style={[
                    styles.secondaryBtnText,
                    strokeCount === 0 && { color: colors.muted },
                  ]}
                >
                  Clear
                </Text>
              </TouchableOpacity>
              {preview ? (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={doInsert}
                  testID="handwriting-insert"
                >
                  <Feather name="check" size={14} color={colors.onBrandPrimary} />
                  <Text style={styles.primaryBtnText}>Insert</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    (busy || strokeCount === 0) && { opacity: 0.5 },
                  ]}
                  onPress={doConvert}
                  disabled={busy || strokeCount === 0}
                  testID="handwriting-convert"
                >
                  <Feather
                    name="type"
                    size={14}
                    color={colors.onBrandPrimary}
                  />
                  <Text style={styles.primaryBtnText}>
                    {busy ? "Reading…" : "Convert"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- theme colors object
const makeStyles = (c: any, top: number, bottom: number) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: c.surface,
      paddingTop: top,
      paddingBottom: Math.max(bottom, spacing.md),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    title: {
      fontSize: 18,
      fontWeight: "700",
      color: c.onSurface,
    },
    subtitle: {
      fontSize: 12,
      color: c.muted,
      marginTop: 2,
      letterSpacing: 0.3,
    },
    canvasWrap: {
      flex: 1,
      margin: spacing.md,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: "#FFFFFF",
      borderWidth: 1,
      borderColor: c.border,
    },
    hint: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: "center",
      justifyContent: "center",
    },
    hintText: {
      color: c.muted,
      fontSize: 15,
      fontStyle: "italic",
    },
    previewBox: {
      marginHorizontal: spacing.md,
      marginBottom: spacing.sm,
      padding: spacing.md,
      backgroundColor: c.surfaceAlt ?? c.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
    },
    previewLabel: {
      fontSize: 11,
      letterSpacing: 0.6,
      color: c.muted,
      marginBottom: 4,
    },
    previewText: {
      fontSize: 16,
      color: c.onSurface,
      lineHeight: 22,
    },
    candidateRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      marginTop: spacing.sm,
    },
    candidateChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: c.surfaceAlt ?? c.surface,
      borderWidth: 1,
      borderColor: c.border,
      maxWidth: 240,
    },
    candidateChipActive: {
      backgroundColor: c.brandPrimary,
      borderColor: c.brandPrimary,
    },
    candidateChipText: {
      fontSize: 12,
      color: c.onSurface,
    },
    candidateChipTextActive: {
      color: c.onBrandPrimary,
      fontWeight: "600",
    },
    snippetStrip: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: 6,
      gap: 4,
    },
    langPicker: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      gap: 4,
    },
    langChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: c.surfaceAlt ?? c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    langChipActive: {
      backgroundColor: c.brandPrimary,
      borderColor: c.brandPrimary,
    },
    langChipText: {
      fontSize: 12,
      color: c.onSurface,
      fontWeight: "600",
    },
    langChipNative: {
      fontSize: 11,
      color: c.muted,
    },
    langChipTextActive: {
      color: c.onBrandPrimary,
    },
    snippetLabel: {
      fontSize: 10,
      letterSpacing: 0.7,
      color: c.muted,
    },
    snippetRow: {
      gap: 6,
      paddingRight: spacing.md,
    },
    snippetChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: c.surfaceAlt ?? c.surface,
      borderWidth: 1,
      borderColor: c.border,
      maxWidth: 180,
    },
    snippetChipText: {
      fontSize: 12,
      color: c.onSurface,
      maxWidth: 150,
    },
    saveSnippetRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      alignSelf: "flex-start",
      marginTop: spacing.sm,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: "transparent",
    },
    saveSnippetText: {
      fontSize: 11,
      color: c.brandPrimary,
      fontWeight: "600",
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    statusText: {
      color: c.muted,
      fontSize: 13,
      flex: 1,
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
    },
    secondaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      borderRadius: 8,
      backgroundColor: c.surfaceAlt ?? "transparent",
      borderWidth: 1,
      borderColor: c.border,
    },
    secondaryBtnText: {
      color: c.onSurface,
      fontWeight: "600",
      fontSize: 13,
    },
    primaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: spacing.lg,
      paddingVertical: 10,
      borderRadius: 8,
      backgroundColor: c.brandPrimary,
      marginLeft: "auto",
    },
    primaryBtnText: {
      color: c.onBrandPrimary,
      fontWeight: "700",
      fontSize: 13,
    },
    placeholder: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
      gap: spacing.md,
    },
    placeholderIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: c.surfaceAlt ?? c.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
    },
    placeholderTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: c.onSurface,
      textAlign: "center",
    },
    placeholderBody: {
      fontSize: 14,
      lineHeight: 20,
      color: c.muted,
      textAlign: "center",
      maxWidth: 380,
    },
  });
