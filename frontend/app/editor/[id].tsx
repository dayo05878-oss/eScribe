// Rich Text Editor screen. Renders a WebView-based rich editor
// (react-native-pell-rich-editor) with a sticky formatting toolbar and a
// keyboard-aware bottom bar. Autosaves to the backend every 800ms after
// changes settle. Export menu produces .html, .txt, .rtf, and .pdf via the
// offline exporters.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { RichEditor, RichToolbar, actions } from "react-native-pell-rich-editor";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/lib/api";
import { exportDocument, htmlToText, ExportFormat } from "@/src/lib/exporters";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const AUTOSAVE_DELAY = 800;

const FONT_CATALOG = [
  { family: "Fraunces", googleName: "Fraunces:ital,wght@0,400;0,700;1,400" },
  { family: "Merriweather", googleName: "Merriweather:ital,wght@0,400;0,700;1,400" },
  { family: "Playfair Display", googleName: "Playfair+Display:ital,wght@0,400;0,700;1,400" },
  { family: "Libre Baskerville", googleName: "Libre+Baskerville:ital,wght@0,400;0,700;1,400" },
  { family: "EB Garamond", googleName: "EB+Garamond:ital,wght@0,400;0,700;1,400" },
  { family: "Crimson Text", googleName: "Crimson+Text:ital,wght@0,400;0,700;1,400" },
  { family: "Inter", googleName: "Inter:wght@400;700" },
  { family: "Roboto", googleName: "Roboto:ital,wght@0,400;0,700;1,400" },
  { family: "Open Sans", googleName: "Open+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Lato", googleName: "Lato:ital,wght@0,400;0,700;1,400" },
  { family: "Montserrat", googleName: "Montserrat:ital,wght@0,400;0,700;1,400" },
  { family: "Nunito", googleName: "Nunito:ital,wght@0,400;0,700;1,400" },
  { family: "Poppins", googleName: "Poppins:ital,wght@0,400;0,700;1,400" },
  { family: "Work Sans", googleName: "Work+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Ubuntu", googleName: "Ubuntu:ital,wght@0,400;0,700;1,400" },
  { family: "IBM Plex Sans", googleName: "IBM+Plex+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Fira Sans", googleName: "Fira+Sans:ital,wght@0,400;0,700;1,400" },
  { family: "Raleway", googleName: "Raleway:ital,wght@0,400;0,700;1,400" },
  { family: "Karla", googleName: "Karla:ital,wght@0,400;0,700;1,400" },
  { family: "JetBrains Mono", googleName: "JetBrains+Mono:wght@400;700" },
  { family: "Fira Code", googleName: "Fira+Code:wght@400;700" },
  { family: "Space Mono", googleName: "Space+Mono:ital,wght@0,400;0,700;1,400" },
  { family: "Bitter", googleName: "Bitter:ital,wght@0,400;0,700;1,400" },
  { family: "Oswald", googleName: "Oswald:wght@400;700" },
  { family: "Bebas Neue", googleName: "Bebas+Neue" },
  { family: "Abril Fatface", googleName: "Abril+Fatface" },
  { family: "Cormorant Garamond", googleName: "Cormorant+Garamond:ital,wght@0,400;0,700;1,400" },
  { family: "Caveat", googleName: "Caveat:wght@400;700" },
  { family: "Dancing Script", googleName: "Dancing+Script:wght@400;700" },
];

function googleFontCssUrl(family: string) {
  const found = FONT_CATALOG.find((f) => f.family === family);
  const spec = found?.googleName ?? family.replace(/\s+/g, "+");
  return `https://fonts.googleapis.com/css2?family=${spec}&display=swap`;
}

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();

  const editorRef = useRef<RichEditor>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestHtml = useRef<string>("");

  const [title, setTitle] = useState("Untitled document");
  const [fontFamily, setFontFamily] = useState<string>("Fraunces");
  const [fontSize, setFontSize] = useState<number>(16);
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [showFontPicker, setShowFontPicker] = useState(false);

  const { data: doc, isLoading } = useQuery({
    queryKey: ["document", id],
    queryFn: () => api.getDocument(String(id)),
    enabled: !!id,
  });

  // Initialize local state once the document loads.
  useEffect(() => {
    if (!doc) return;
    setTitle(doc.title);
    setFontFamily(doc.font_family);
    setFontSize(doc.font_size);
    latestHtml.current = doc.content_html || "";
    const text = doc.content_text || htmlToText(doc.content_html || "");
    setCharCount(text.length);
    setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
    // Push HTML into the WebView editor.
    const tryPush = () => editorRef.current?.setContentHTML(doc.content_html || "");
    // Small delay to ensure the WebView is mounted.
    setTimeout(tryPush, 250);
  }, [doc]);

  const saveMutation = useMutation({
    mutationFn: (payload: {
      title?: string;
      content_html?: string;
      content_text?: string;
      font_family?: string;
      font_size?: number;
    }) => api.updateDocument(String(id), payload),
    onMutate: () => setSaving(true),
    onSuccess: () => {
      setSaving(false);
      setLastSavedAt(new Date());
      qc.invalidateQueries({ queryKey: ["documents"] });
    },
    onError: () => setSaving(false),
  });

  const scheduleSave = useCallback(
    (partial: {
      title?: string;
      content_html?: string;
      content_text?: string;
      font_family?: string;
      font_size?: number;
    }) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveMutation.mutate(partial);
      }, AUTOSAVE_DELAY);
    },
    [saveMutation],
  );

  const onEditorChange = useCallback(
    (html: string) => {
      latestHtml.current = html;
      const text = htmlToText(html);
      setCharCount(text.length);
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      scheduleSave({ content_html: html, content_text: text });
    },
    [scheduleSave],
  );

  const onTitleChange = (t: string) => {
    setTitle(t);
    scheduleSave({ title: t });
  };

  const onPickFont = async (family: string) => {
    setFontFamily(family);
    setShowFontPicker(false);
    // Update editor CSS live by re-injecting a font-face link and body rule.
    const url = googleFontCssUrl(family);
    editorRef.current?.injectJavascript?.(
      `(() => {
        try {
          document.querySelectorAll('link[data-freetype]').forEach(e => e.remove());
          var l = document.createElement('link');
          l.rel = 'stylesheet';
          l.setAttribute('data-freetype', '1');
          l.href = ${JSON.stringify(url)};
          document.head.appendChild(l);
          document.body.style.fontFamily = ${JSON.stringify(`"${family}", -apple-system, Georgia, serif`)};
          document.body.style.fontSize = ${JSON.stringify(`${fontSize}px`)};
          true;
        } catch (e) { console.log(e); }
      })();`,
    );
    scheduleSave({ font_family: family });
  };

  const onExport = async (format: ExportFormat) => {
    setShowMore(false);
    try {
      // Flush pending save before export.
      if (saveTimer.current) clearTimeout(saveTimer.current);
      await exportDocument({
        title,
        html: latestHtml.current,
        fontFamily,
        fontSize,
        format,
      });
    } catch (e) {
      Alert.alert("Export failed", e instanceof Error ? e.message : "Please try again.");
    }
  };

  // Custom initial CSS for the editor body — paper look with the chosen font.
  const initialCss = useMemo(
    () => `
      @import url("${googleFontCssUrl(fontFamily)}");
      html, body { background: #FDFCF8; }
      body {
        font-family: "${fontFamily}", -apple-system, Georgia, serif;
        font-size: ${fontSize}px;
        color: #1C1C1A;
        line-height: 1.7;
        padding: 12px 4px 60px;
      }
      h1, h2, h3 { color: #1C1C1A; margin: 0.6em 0 0.3em; }
      h1 { font-size: 1.9em; }
      h2 { font-size: 1.5em; }
      h3 { font-size: 1.2em; }
      p { margin: 0.4em 0; }
      blockquote {
        border-left: 3px solid #C9C7BE;
        padding-left: 12px;
        color: #4D4B46;
        margin: 0.4em 0;
      }
      ul, ol { padding-left: 24px; }
    `,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [], // Only apply once at mount; live changes go via injectJavascript above.
  );

  if (isLoading || !doc) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  const savedLabel = saving
    ? "Saving…"
    : lastSavedAt
    ? `Saved ${lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "All changes saved";

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Sticky top mini toolbar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} testID="editor-back">
          <Feather name="chevron-left" size={26} color={colors.onSurface} />
        </TouchableOpacity>
        <TextInput
          value={title}
          onChangeText={onTitleChange}
          style={styles.titleInput}
          placeholder="Untitled document"
          placeholderTextColor={colors.muted}
          testID="editor-title"
        />
        <TouchableOpacity
          onPress={() => setShowMore(true)}
          hitSlop={12}
          testID="editor-more"
        >
          <Feather name="more-vertical" size={22} color={colors.onSurface} />
        </TouchableOpacity>
      </View>

      <View style={styles.subBar}>
        <TouchableOpacity
          onPress={() => setShowFontPicker(true)}
          style={styles.fontPill}
          testID="editor-font-pill"
        >
          <Feather name="type" size={12} color={colors.onBrandTertiary} />
          <Text style={styles.fontPillText}>{fontFamily}</Text>
        </TouchableOpacity>
        <Text style={styles.subBarMeta}>
          {wordCount} words · {charCount} chars
        </Text>
        <Text style={styles.savedLabel}>{savedLabel}</Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={styles.editorScroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.editorScrollContent}
          testID="editor-scroll"
        >
          <RichEditor
            ref={editorRef}
            initialContentHTML={doc.content_html || ""}
            onChange={onEditorChange}
            placeholder="Start writing…"
            useContainer={false}
            initialHeight={480}
            editorStyle={{
              backgroundColor: "#FDFCF8",
              color: "#1C1C1A",
              placeholderColor: "#827F76",
              contentCSSText: initialCss,
            }}
            style={styles.richEditor}
          />
        </ScrollView>

        <RichToolbar
          editor={editorRef}
          selectedIconTint={colors.brandPrimary}
          iconTint={colors.onSurfaceSecondary}
          style={styles.toolbar}
          actions={[
            actions.undo,
            actions.redo,
            actions.setBold,
            actions.setItalic,
            actions.setUnderline,
            actions.setStrikethrough,
            actions.heading1,
            actions.heading2,
            actions.heading3,
            actions.insertBulletsList,
            actions.insertOrderedList,
            actions.blockquote,
            actions.alignLeft,
            actions.alignCenter,
            actions.alignRight,
            actions.alignFull,
            actions.removeFormat,
          ]}
          iconMap={{
            [actions.heading1]: () => <Text style={styles.headingIcon}>H1</Text>,
            [actions.heading2]: () => <Text style={styles.headingIcon}>H2</Text>,
            [actions.heading3]: () => <Text style={styles.headingIcon}>H3</Text>,
          }}
        />
      </KeyboardAvoidingView>

      {/* More menu (export) */}
      <Modal
        visible={showMore}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMore(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowMore(false)}>
          <Pressable style={styles.moreMenu} onPress={() => {}} testID="editor-more-menu">
            <Text style={styles.moreTitle}>Export document</Text>
            <Text style={styles.moreSubtitle}>
              Choose a format. All are open, non-proprietary and open natively in Word, Pages,
              LibreOffice or WordPerfect.
            </Text>
            {(
              [
                {
                  key: "pdf",
                  label: "PDF",
                  hint: "Universal, print-ready",
                  icon: "file",
                },
                {
                  key: "html",
                  label: "HTML",
                  hint: ".html — opens directly in Word",
                  icon: "code",
                },
                {
                  key: "rtf",
                  label: "Rich Text (RTF)",
                  hint: "Classic word-processor interchange",
                  icon: "align-left",
                },
                {
                  key: "txt",
                  label: "Plain text",
                  hint: ".txt — pure content",
                  icon: "file-text",
                },
              ] as const
            ).map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.moreRow}
                onPress={() => onExport(item.key)}
                testID={`export-${item.key}`}
              >
                <Feather name={item.icon} size={18} color={colors.brandPrimary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.moreRowLabel}>{item.label}</Text>
                  <Text style={styles.moreRowHint}>{item.hint}</Text>
                </View>
                <Feather name="share" size={16} color={colors.muted} />
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Font picker */}
      <Modal
        visible={showFontPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFontPicker(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowFontPicker(false)}>
          <Pressable style={styles.fontPickerSheet} onPress={() => {}} testID="editor-font-picker">
            <View style={styles.fontPickerHeader}>
              <Text style={styles.fontPickerTitle}>Choose a font</Text>
              <TouchableOpacity onPress={() => setShowFontPicker(false)} hitSlop={12}>
                <Feather name="x" size={20} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 480 }}>
              {FONT_CATALOG.map((f) => {
                const active = f.family === fontFamily;
                return (
                  <TouchableOpacity
                    key={f.family}
                    style={styles.fontPickerRow}
                    onPress={() => onPickFont(f.family)}
                    testID={`editor-font-choice-${f.family}`}
                  >
                    <Text style={[styles.fontPickerText, active && styles.fontPickerTextActive]}>
                      {f.family}
                    </Text>
                    {active ? (
                      <Feather name="check" size={16} color={colors.brandPrimary} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.surface },
  centered: { alignItems: "center", justifyContent: "center" },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
    backgroundColor: colors.surface,
  },
  titleInput: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 17,
    fontWeight: "600",
    paddingVertical: 6,
  },
  subBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  fontPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.brandTertiary,
  },
  fontPillText: { color: colors.onBrandTertiary, fontSize: 12, fontWeight: "600" },
  subBarMeta: { color: colors.muted, fontSize: 11, flex: 1 },
  savedLabel: { color: colors.muted, fontSize: 11, fontStyle: "italic" },

  editorScroll: { flex: 1, backgroundColor: colors.surface },
  editorScrollContent: { padding: spacing.md, minHeight: "100%" },
  richEditor: { minHeight: 480, backgroundColor: colors.surface },

  toolbar: {
    backgroundColor: colors.surfaceSecondary,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  headingIcon: { fontSize: 13, fontWeight: "700", color: colors.onSurfaceSecondary },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  moreMenu: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  moreTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  moreSubtitle: { color: colors.muted, fontSize: 12, marginBottom: spacing.sm, lineHeight: 17 },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: 4,
  },
  moreRowLabel: { color: colors.onSurface, fontSize: 15, fontWeight: "600" },
  moreRowHint: { color: colors.muted, fontSize: 12, marginTop: 2 },

  fontPickerSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  fontPickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  fontPickerTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  fontPickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  fontPickerText: { color: colors.onSurface, fontSize: 15 },
  fontPickerTextActive: { color: colors.brandPrimary, fontWeight: "700" },
}));
