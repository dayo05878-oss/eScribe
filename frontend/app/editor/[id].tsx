// Rich Text Editor screen. Renders a WebView-based rich editor
// (react-native-pell-rich-editor) with a sticky formatting toolbar and a
// keyboard-aware bottom bar. Autosaves to the backend every 800ms after
// changes settle. Export menu produces .html, .txt, .rtf, and .pdf via the
// offline exporters.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Print from "expo-print";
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
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { RichEditor, RichToolbar, actions } from "react-native-pell-rich-editor";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/src/lib/api";
import { useBackground } from "@/src/lib/background";
import { exportDocument, htmlToText, ExportFormat } from "@/src/lib/exporters";
import { markdownToHtml, looksLikeMarkdown, plainTextToHtml } from "@/src/lib/markdown";
import { SnippetComposer } from "@/src/components/snippet-composer";
import { DistractionTimer } from "@/src/components/distraction-timer";
import { Paywall } from "@/src/components/paywall";
import { WebEditor, type WebEditorHandle } from "@/src/components/web-editor";
import { useEntitlements } from "@/src/lib/entitlements";
import { useWriterPrefs } from "@/src/lib/writer-prefs";
import { storage } from "@/src/utils/storage";
import { makeStyles, spacing, useTheme } from "@/src/theme";

const AUTOSAVE_DELAY = 800;
const READING_THEME_KEY = "editor.reading_theme";

type ReadingTheme = "paper" | "sepia" | "focus";

const READING_THEMES: Record<
  ReadingTheme,
  { label: string; bg: string; text: string; muted: string; icon: string; scale: number; hideChrome: boolean }
> = {
  paper: {
    label: "Paper",
    bg: "#FDFCF8",
    text: "#1C1C1A",
    muted: "#827F76",
    icon: "sun",
    scale: 1,
    hideChrome: false,
  },
  sepia: {
    label: "Sepia",
    bg: "#F5EBD9",
    text: "#3D2817",
    muted: "#7A6448",
    icon: "coffee",
    scale: 1,
    hideChrome: false,
  },
  focus: {
    label: "Focus",
    bg: "#FDFCF8",
    text: "#1C1C1A",
    muted: "#827F76",
    icon: "target",
    scale: 1.12,
    hideChrome: true,
  },
};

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
  const { width } = useWindowDimensions();
  const prefs = useWriterPrefs();

  const editorRef = useRef<RichEditor>(null);
  const webEditorRef = useRef<WebEditorHandle>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestHtml = useRef<string>("");
  const isWeb = Platform.OS === "web";

  const [title, setTitle] = useState("Untitled document");
  const [fontFamily, setFontFamily] = useState<string>("Fraunces");
  const [fontSize, setFontSize] = useState<number>(16);
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [showMore, setShowMore] = useState(false);
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [readingTheme, setReadingTheme] = useState<ReadingTheme>("paper");
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [showSnippet, setShowSnippet] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  // ----- View toggles (persisted per-session) -----
  const [showWordCount, setShowWordCount] = useState(true);
  const [showToolbar, setShowToolbar] = useState(true);
  const [showFontSelectorPill, setShowFontSelectorPill] = useState(true);
  const [showGuides, setShowGuides] = useState(false);

  // ----- Find & Replace overlay -----
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [findCaseSensitive, setFindCaseSensitive] = useState(false);

  // ----- Save-as prompt -----
  const [showSaveAs, setShowSaveAs] = useState(false);
  const [saveAsTitle, setSaveAsTitle] = useState("");

  // ----- Now timer for "Saved · Xs ago" -----
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);
  const ent = useEntitlements();
  const { bg: appBg } = useBackground();

  // Load persisted reading theme.
  useEffect(() => {
    (async () => {
      const t = (await storage.getItem<string>(READING_THEME_KEY, "paper")) as ReadingTheme | null;
      if (t && READING_THEMES[t]) setReadingTheme(t);
    })();
  }, []);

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
    // Push HTML into the active editor (native RichEditor or web fallback).
    const tryPush = () => {
      if (isWeb) webEditorRef.current?.setContentHTML(doc.content_html || "");
      else editorRef.current?.setContentHTML(doc.content_html || "");
    };
    // Small delay to ensure the surface is mounted.
    setTimeout(tryPush, 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    try {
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
    } catch {
      // WebView not available (e.g. web preview). Non-fatal.
    }
    scheduleSave({ font_family: family });
  };

  const onExport = async (format: ExportFormat) => {
    setShowMore(false);
    // RTF is Studio-tier.
    if (format === "rtf" && !ent.has("rtf")) {
      setShowPaywall(true);
      return;
    }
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

  const openSnippetComposerGuarded = () => {
    // The composer itself is free; presets inside it are Studio-tier.
    setShowMore(false);
    setShowSnippet(true);
  };

  const openTableGuarded = () => {
    if (!ent.has("tables")) {
      setShowPaywall(true);
      return;
    }
    setShowTableModal(true);
  };

  // ---------- Print / Save As / Insert Image / Delete / Find & Replace ----------

  const sanitiseFileName = (s: string) =>
    (s || "Untitled").replace(/[<>:"/\\|?*]/g, "_").slice(0, 120);

  const onPrint = async () => {
    setShowMore(false);
    try {
      const safeTitle = sanitiseFileName(title);
      const pageSize = prefs.pageSize; // A4, Letter, Legal, A5
      const lineHeight = prefs.lineSpacing;
      const repeatTitle = prefs.repeatTitle && title.trim().length > 0;
      const pageMargin = pageSize === "Legal" ? "22mm" : "24mm";
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${safeTitle}</title>
        <style>
          @page {
            size: ${pageSize};
            margin: ${pageMargin};
            ${repeatTitle ? `@top-center { content: "${safeTitle.replace(/"/g, '\\"')}"; font-family: "${fontFamily}", Georgia, serif; font-size: 10pt; color: #4D4B46; }` : ""}
          }
          body { font-family: "${fontFamily}", Georgia, serif; font-size: ${fontSize}pt; color: #1C1C1A; line-height: ${lineHeight}; }
          h1, h2, h3 { color: #1C1C1A; line-height: 1.2; }
          h1 { page-break-after: avoid; }
          blockquote { border-left: 3px solid #C9C7BE; padding-left: 12px; color: #4D4B46; }
          table { border-collapse: collapse; width: 100%; page-break-inside: avoid; }
          td, th { border: 1px solid #C9C7BE; padding: 6px 8px; }
          img { max-width: 100%; height: auto; }
          .repeat-title-header {
            display: none;
          }
        </style></head><body>${latestHtml.current || ""}</body></html>`;
      await Print.printAsync({ html });
    } catch (e) {
      Alert.alert("Print failed", e instanceof Error ? e.message : "Please try again.");
    }
  };

  const openSaveAs = () => {
    setSaveAsTitle(`Copy of ${title}`.slice(0, 120));
    setShowMore(false);
    setShowSaveAs(true);
  };

  const duplicateMutation = useMutation({
    mutationFn: (newTitle: string) => api.duplicateDocument(documentId, newTitle),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      setShowSaveAs(false);
      router.replace(`/editor/${created.id}`);
    },
    onError: (e: Error) => {
      Alert.alert("Save As failed", e.message || "Please try again.");
    },
  });

  const onSaveAsConfirm = () => {
    const clean = saveAsTitle.trim().slice(0, 120);
    if (!clean) {
      Alert.alert("Title required", "Please enter a title for the copy.");
      return;
    }
    // Flush pending changes so the duplicate has the latest content.
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveMutation.mutate({
      title,
      content_html: latestHtml.current,
      content_text: htmlToText(latestHtml.current),
    });
    setTimeout(() => duplicateMutation.mutate(clean), 200);
  };

  const onInsertImage = async () => {
    setShowMore(false);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        if (!perm.canAskAgain) {
          Alert.alert(
            "Photos permission needed",
            "Open Settings to allow access so we can insert images.",
          );
          return;
        }
        Alert.alert("Photos access needed", "We need permission to your photo library to insert images.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        base64: true,
        quality: 0.8,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const mime = asset.mimeType || "image/jpeg";
      const dataUri = asset.base64
        ? `data:${mime};base64,${asset.base64}`
        : asset.uri;
      const imgTag = `<img src="${dataUri}" style="max-width:100%;height:auto;" alt="inserted image" />`;
      if (isWeb) {
        webEditorRef.current?.insertHTML(imgTag);
      } else {
        editorRef.current?.insertHTML?.(imgTag);
      }
    } catch (e) {
      Alert.alert("Insert failed", e instanceof Error ? e.message : "Please try again.");
    }
  };

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteDocument(documentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      router.back();
    },
    onError: (e: Error) => {
      Alert.alert("Delete failed", e.message || "Please try again.");
    },
  });

  const onDelete = () => {
    setShowMore(false);
    Alert.alert(
      "Delete document?",
      `"${title}" will be moved to trash. This can't be undone from inside the app.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate() },
      ],
    );
  };

  // Escape regex specials in the find term before building the regex.
  const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Count / replace only inside text nodes (never inside HTML tag names/attrs).
  const runInHtmlTextNodes = (
    html: string,
    fn: (chunk: string) => { text: string; count: number },
  ): { html: string; count: number } => {
    let count = 0;
    const out = html.replace(/(<[^>]+>)|([^<]+)/g, (_m, tag, text) => {
      if (tag) return tag;
      const r = fn(text || "");
      count += r.count;
      return r.text;
    });
    return { html: out, count };
  };

  const findMatchCount = useMemo(() => {
    if (!findText) return 0;
    const flags = findCaseSensitive ? "g" : "gi";
    const re = new RegExp(escapeRegex(findText), flags);
    const { count } = runInHtmlTextNodes(latestHtml.current, (chunk) => ({
      text: chunk,
      count: (chunk.match(re) || []).length,
    }));
    return count;
  }, [findText, findCaseSensitive, now]); // eslint-disable-line react-hooks/exhaustive-deps

  const onReplaceAll = () => {
    if (!findText) return;
    const flags = findCaseSensitive ? "g" : "gi";
    const re = new RegExp(escapeRegex(findText), flags);
    const { html: nextHtml, count } = runInHtmlTextNodes(
      latestHtml.current,
      (chunk) => ({ text: chunk.replace(re, replaceText), count: (chunk.match(re) || []).length }),
    );
    if (count === 0) {
      Alert.alert("Nothing to replace", "No matches found.");
      return;
    }
    latestHtml.current = nextHtml;
    // Push the new content back into the editor.
    if (isWeb) {
      webEditorRef.current?.setContentHTML(nextHtml);
    } else {
      editorRef.current?.setContentHTML?.(nextHtml);
    }
    // Update counts & schedule save.
    const text = htmlToText(nextHtml);
    setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
    setCharCount(text.length);
    scheduleSave({ content_html: nextHtml, content_text: text });
    Alert.alert("Replaced", `${count} match${count === 1 ? "" : "es"} replaced.`);
  };

  // Apply the reading theme to the WebView editor body via injected CSS.
  const applyReadingTheme = useCallback(
    (theme: ReadingTheme) => {
      const t = READING_THEMES[theme];
      const scaledSize = Math.round(fontSize * t.scale);
      try {
        editorRef.current?.injectJavascript?.(
          `(() => {
            try {
              var s = document.getElementById('freetype-theme') || document.createElement('style');
              s.id = 'freetype-theme';
              s.textContent = ${JSON.stringify(
                `html, body { background: ${t.bg} !important; } body { color: ${t.text} !important; font-size: ${scaledSize}px !important; line-height: ${prefs.lineSpacing} !important; } blockquote { color: ${t.muted} !important; }`,
              )};
              document.head.appendChild(s);
              true;
            } catch (e) { console.log(e); }
          })();`,
        );
      } catch {
        // WebView unavailable (web preview) — non-fatal.
      }
    },
    [fontSize, prefs.lineSpacing],
  );

  const onPickReadingTheme = async (theme: ReadingTheme) => {
    // Gate Sepia (Studio) and Focus (Plus).
    if (theme === "sepia" && !ent.has("sepia_theme")) {
      setShowThemePicker(false);
      setShowPaywall(true);
      return;
    }
    if (theme === "focus" && !ent.has("focus_theme")) {
      setShowThemePicker(false);
      setShowPaywall(true);
      return;
    }
    setReadingTheme(theme);
    setShowThemePicker(false);
    await storage.setItem(READING_THEME_KEY, theme);
    applyReadingTheme(theme);
  };

  // Re-apply theme when the underlying WebView re-mounts or font size changes.
  useEffect(() => {
    if (!doc) return;
    // Delay so the injected script sees a mounted body.
    const h = setTimeout(() => applyReadingTheme(readingTheme), 400);
    return () => clearTimeout(h);
  }, [doc, readingTheme, fontSize, prefs.lineSpacing, applyReadingTheme]);

  // ---------- Markdown / plain-text import ----------
  const handleImportText = () => {
    const text = importText;
    if (!text.trim()) {
      setShowImport(false);
      return;
    }
    const html = looksLikeMarkdown(text) ? markdownToHtml(text) : plainTextToHtml(text);
    // Append at end, or replace empty document.
    const combined = latestHtml.current && latestHtml.current.replace(/<p><br?\/?><\/p>/gi, "").trim()
      ? `${latestHtml.current}<hr/>${html}`
      : html;
    latestHtml.current = combined;
    if (isWeb) webEditorRef.current?.setContentHTML(combined);
    else editorRef.current?.setContentHTML(combined);
    setImportText("");
    setShowImport(false);
    const plain = htmlToText(combined);
    setCharCount(plain.length);
    setWordCount(plain.trim() ? plain.trim().split(/\s+/).length : 0);
    scheduleSave({ content_html: combined, content_text: plain });
    // Re-apply theme on freshly injected content.
    setTimeout(() => applyReadingTheme(readingTheme), 250);
  };

  const openFilePicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["text/plain", "text/markdown", "text/*", "application/octet-stream"],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return;
      const content = await FileSystem.readAsStringAsync(asset.uri, { encoding: "utf8" as any });
      setImportText(content);
    } catch (e) {
      Alert.alert("Import failed", e instanceof Error ? e.message : "Could not open file.");
    }
  };

  // ---------- Snippet share ----------
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const openSnippetComposer = openSnippetComposerGuarded;

  // ---------- Insert Table ----------
  const insertTable = (rows: number, cols: number) => {
    setShowTableModal(false);
    const r = Math.max(1, Math.min(rows, 8));
    const c = Math.max(1, Math.min(cols, 6));
    const cell = (tag: "th" | "td", content: string) =>
      `<${tag} style="border:1px solid #C9C7BE;padding:6px 8px;min-width:60px;">${content}</${tag}>`;
    let html = `<table style="border-collapse:collapse;margin:8px 0;"><thead><tr>`;
    for (let j = 0; j < c; j++) html += cell("th", `Header ${j + 1}`);
    html += `</tr></thead><tbody>`;
    for (let i = 0; i < r - 1; i++) {
      html += "<tr>";
      for (let j = 0; j < c; j++) html += cell("td", "&nbsp;");
      html += "</tr>";
    }
    html += `</tbody></table><p><br/></p>`;
    if (isWeb) {
      webEditorRef.current?.insertHTML(html);
      // After insertion the DOM change fires onInput so state syncs naturally.
    } else {
      try {
        (editorRef.current as any)?.insertHTML?.(html);
      } catch {}
    }
    // Update local state
    setTimeout(() => {
      const nextHtml = latestHtml.current + (latestHtml.current.includes("<table") ? "" : html);
      // Trust the editor to emit onChange with authoritative HTML.
      const plain = htmlToText(nextHtml);
      setCharCount(plain.length);
      setWordCount(plain.trim() ? plain.trim().split(/\s+/).length : 0);
    }, 300);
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
        line-height: ${prefs.lineSpacing};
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

  const savedLabel = (() => {
    if (saving) return "Saving…";
    if (!lastSavedAt) return "All changes saved";
    const secs = Math.max(0, Math.floor((now - lastSavedAt.getTime()) / 1000));
    if (secs < 5) return "Saved · just now";
    if (secs < 60) return `Saved · ${secs}s ago`;
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `Saved · ${mins}m ago`;
    return `Saved ${lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  })();

  // Title validation — flag OS-reserved characters that break file export
  const titleInvalidChars = title.match(/[<>:"/\\|?*]/g);
  const titleTooLong = title.length > 120;

  return (
    <View style={[styles.container, { backgroundColor: appBg, paddingTop: insets.top }]}>
      {/* Sticky top mini toolbar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} testID="editor-back">
          <Feather name="chevron-left" size={26} color={colors.onSurface} />
        </TouchableOpacity>
        <TextInput
          value={title}
          onChangeText={(v) => onTitleChange(v.slice(0, 120))}
          maxLength={120}
          style={styles.titleInput}
          placeholder="Untitled document"
          placeholderTextColor={colors.muted}
          testID="editor-title"
        />
        <TouchableOpacity
          onPress={() => setShowThemePicker(true)}
          hitSlop={12}
          style={styles.iconBtn}
          testID="editor-theme-toggle"
        >
          <Feather name={READING_THEMES[readingTheme].icon as any} size={20} color={colors.onSurface} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowMore(true)}
          hitSlop={12}
          style={styles.iconBtn}
          testID="editor-more"
        >
          <Feather name="more-vertical" size={22} color={colors.onSurface} />
        </TouchableOpacity>
      </View>

      {!READING_THEMES[readingTheme].hideChrome ? (
        <>
          <View style={styles.subBar}>
            {showFontSelectorPill ? (
              <TouchableOpacity
                onPress={() => setShowFontPicker(true)}
                style={styles.fontPill}
                testID="editor-font-pill"
              >
                <Feather name="type" size={12} color={colors.onBrandTertiary} />
                <Text style={styles.fontPillText}>{fontFamily}</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flex: 0 }} />
            )}
            {showWordCount ? (
              <Text style={styles.subBarMeta}>
                {wordCount} words · {charCount} chars
              </Text>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <Text
              style={styles.savedLabel}
              accessibilityLabel={savedLabel}
              testID="editor-saved-indicator"
            >
              {savedLabel}
            </Text>
          </View>
          {titleInvalidChars || titleTooLong ? (
            <View style={styles.titleWarn} testID="editor-title-warn">
              <Feather name="alert-triangle" size={12} color={colors.warning} />
              <Text style={styles.titleWarnText}>
                {titleTooLong
                  ? "Title trimmed to 120 characters."
                  : `Character${titleInvalidChars!.length > 1 ? "s" : ""} ${titleInvalidChars!.join(" ")} will be replaced with "_" when exporting.`}
              </Text>
            </View>
          ) : null}
        </>
      ) : null}

      {showFindReplace && !READING_THEMES[readingTheme].hideChrome ? (
        <View style={styles.findBar} testID="editor-find-bar">
          <TextInput
            value={findText}
            onChangeText={setFindText}
            placeholder="Find"
            placeholderTextColor={colors.muted}
            style={styles.findInput}
            autoCorrect={false}
            testID="editor-find-input"
          />
          <TextInput
            value={replaceText}
            onChangeText={setReplaceText}
            placeholder="Replace with"
            placeholderTextColor={colors.muted}
            style={styles.findInput}
            autoCorrect={false}
            testID="editor-replace-input"
          />
          <TouchableOpacity
            style={styles.findCase}
            onPress={() => setFindCaseSensitive((v) => !v)}
            hitSlop={8}
            testID="editor-find-case"
          >
            <Feather
              name={findCaseSensitive ? "check-square" : "square"}
              size={13}
              color={colors.onSurfaceSecondary}
            />
            <Text style={styles.findCaseText}>Aa</Text>
          </TouchableOpacity>
          <Text style={styles.findCount} testID="editor-find-count">
            {findText ? `${findMatchCount} match${findMatchCount === 1 ? "" : "es"}` : ""}
          </Text>
          <TouchableOpacity style={styles.findBtn} onPress={onReplaceAll} testID="editor-find-replace-all">
            <Text style={styles.findBtnText}>Replace all</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowFindReplace(false)} hitSlop={10} testID="editor-find-close">
            <Feather name="x" size={16} color={colors.muted} />
          </TouchableOpacity>
        </View>
      ) : null}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={[styles.editorScroll, { backgroundColor: READING_THEMES[readingTheme].bg }]}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.editorScrollContent}
          testID="editor-scroll"
        >
          <View style={styles.editorPaper} testID="editor-paper">
          {showGuides ? (
            <>
              <View style={styles.marginGuideLeft} />
              <View style={styles.marginGuideRight} />
            </>
          ) : null}
          {isWeb ? (
            <>
              <View style={styles.webNotice} testID="editor-web-notice">
                <Feather name="smartphone" size={12} color={colors.brandPrimary} />
                <Text style={styles.webNoticeText}>
                  Preview & light edit. Scan the QR to open in Expo Go for the full rich editor.
                </Text>
              </View>
              <WebEditor
                ref={webEditorRef}
                initialContentHTML={doc.content_html || ""}
                onChange={onEditorChange}
                fontFamily={fontFamily}
                fontSize={Math.round(fontSize * READING_THEMES[readingTheme].scale)}
                bg={READING_THEMES[readingTheme].bg}
                text={READING_THEMES[readingTheme].text}
                placeholder="Start writing…"
              />
            </>
          ) : (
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
          )}
          </View>
        </ScrollView>

        {showToolbar ? (
          isWeb ? (
          <ScrollView
            horizontal={width >= 640}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.webToolbar}
            style={{ flexGrow: 0 }}
            testID="editor-web-toolbar"
          >
            {(
              [
                { cmd: "bold", icon: "bold", label: "B" },
                { cmd: "italic", icon: "italic", label: "I" },
                { cmd: "underline", icon: "underline", label: "U" },
                { cmd: "strikeThrough", icon: "type", label: "S" },
                { cmd: "formatBlock:h1", icon: null, label: "H1" },
                { cmd: "formatBlock:h2", icon: null, label: "H2" },
                { cmd: "formatBlock:h3", icon: null, label: "H3" },
                { cmd: "insertUnorderedList", icon: "list", label: null },
                { cmd: "insertOrderedList", icon: "list", label: null },
                { cmd: "formatBlock:blockquote", icon: "message-square", label: null },
                { cmd: "indent", icon: "chevrons-right", label: null },
                { cmd: "outdent", icon: "chevrons-left", label: null },
                { cmd: "justifyLeft", icon: "align-left", label: null },
                { cmd: "justifyCenter", icon: "align-center", label: null },
                { cmd: "justifyRight", icon: "align-right", label: null },
                { cmd: "table", icon: "grid", label: null },
                { cmd: "undo", icon: "corner-up-left", label: null },
                { cmd: "redo", icon: "corner-up-right", label: null },
              ] as const
            ).map((btn) => (
              <TouchableOpacity
                key={btn.cmd + (btn.label ?? "")}
                style={styles.webToolbarBtn}
                testID={`web-toolbar-${btn.cmd}`}
                onPress={() => {
                  if (btn.cmd === "table") {
                    setShowTableModal(true);
                    return;
                  }
                  if (btn.cmd.startsWith("formatBlock:")) {
                    const tag = btn.cmd.split(":")[1];
                    webEditorRef.current?.command("formatBlock", tag);
                  } else {
                    webEditorRef.current?.command(btn.cmd);
                  }
                }}
              >
                  {btn.label ? (
                    <Text style={styles.webToolbarLabel}>{btn.label}</Text>
                  ) : (
                    <Feather name={btn.icon as any} size={16} color={colors.onSurfaceSecondary} />
                  )}
                  {btn.cmd === "table" && !ent.has("tables") ? (
                    <View style={styles.miniLock}>
                      <Feather name="lock" size={9} color={colors.onSurface} />
                    </View>
                  ) : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <View style={[styles.toolbarWrap, width >= 640 && { flexDirection: "row", alignItems: "center" }]}>
              <TouchableOpacity
                style={styles.tableBtn}
                onPress={openTableGuarded}
                testID="editor-insert-table"
              >
                <Feather name="grid" size={16} color={colors.onSurfaceSecondary} />
                <Text style={styles.tableBtnText}>Table</Text>
                {!ent.has("tables") ? (
                  <Feather name="lock" size={11} color={colors.muted} />
                ) : null}
              </TouchableOpacity>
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
                actions.indent,
                actions.outdent,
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
          </View>
          )
        ) : null}
      </KeyboardAvoidingView>

      {/* Distraction timer (only in Focus reading theme) */}
      <DistractionTimer
        visible={readingTheme === "focus"}
        textColor={READING_THEMES[readingTheme].text}
      />

      {/* Table picker */}
      <Modal
        visible={showTableModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTableModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowTableModal(false)}>
          <Pressable style={styles.tableSheet} onPress={() => {}} testID="editor-table-modal">
            <Text style={styles.moreTitle}>Insert table</Text>
            <Text style={styles.moreSubtitle}>Pick a size — you can edit cells afterwards.</Text>
            <View style={styles.tableChoices}>
              {(
                [
                  { r: 2, c: 2 },
                  { r: 3, c: 3 },
                  { r: 4, c: 3 },
                  { r: 5, c: 4 },
                  { r: 6, c: 5 },
                ] as const
              ).map((size) => (
                <TouchableOpacity
                  key={`${size.r}x${size.c}`}
                  style={styles.tableChoice}
                  onPress={() => insertTable(size.r, size.c)}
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

      {/* More menu (View / File / Export) */}
      <Modal
        visible={showMore}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMore(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowMore(false)}>
          <Pressable style={styles.moreMenu} onPress={() => {}} testID="editor-more-menu">
            <ScrollView showsVerticalScrollIndicator={false}>

            {/* ---------- VIEW ---------- */}
            <Text style={styles.moreSectionLabel}>VIEW</Text>
            {(
              [
                { key: "word", label: "Word count", hint: "Show word / character counter", value: showWordCount, set: setShowWordCount },
                { key: "toolbar", label: "Formatting toolbar", hint: "Show the bottom toolbar", value: showToolbar, set: setShowToolbar },
                { key: "font", label: "Font selector pill", hint: "Show the font pill in the sub-header", value: showFontSelectorPill, set: setShowFontSelectorPill },
                { key: "guides", label: "Margin guides", hint: "Dashed lines showing the safe margins", value: showGuides, set: setShowGuides },
              ] as const
            ).map((t) => (
              <View key={t.key} style={styles.toggleRow} testID={`toggle-${t.key}`}>
                <View style={styles.toggleLeft}>
                  <Feather name="eye" size={16} color={colors.brandPrimary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleLabel}>{t.label}</Text>
                    <Text style={styles.toggleHint}>{t.hint}</Text>
                  </View>
                </View>
                <Switch
                  value={t.value}
                  onValueChange={t.set}
                  trackColor={{ true: colors.brandPrimary, false: colors.borderStrong }}
                />
              </View>
            ))}
            <TouchableOpacity
              style={styles.moreRow}
              onPress={() => {
                if (!ent.has("snippet_presets")) {
                  // Reuse Studio-tier gate — Find & Replace is Studio-tier.
                  setShowMore(false);
                  setShowPaywall(true);
                  return;
                }
                setShowMore(false);
                setShowFindReplace(true);
              }}
              testID="editor-find-replace-open"
            >
              <Feather name="search" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Find &amp; Replace</Text>
                <Text style={styles.moreRowHint}>Search and swap text across the document</Text>
              </View>
              {!ent.has("snippet_presets") ? (
                <View style={styles.tierChip}>
                  <Feather name="lock" size={10} color={colors.onBrandTertiary} />
                  <Text style={styles.tierChipText}>STUDIO</Text>
                </View>
              ) : null}
            </TouchableOpacity>

            {/* ---------- FILE ---------- */}
            <Text style={styles.moreSectionLabel}>FILE</Text>
            <TouchableOpacity style={styles.moreRow} onPress={onPrint} testID="editor-print">
              <Feather name="printer" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Print…</Text>
                <Text style={styles.moreRowHint}>Send to a printer or save as PDF (system dialog)</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moreRow} onPress={openSaveAs} testID="editor-save-as">
              <Feather name="copy" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Save As…</Text>
                <Text style={styles.moreRowHint}>Duplicate this document under a new title</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moreRow} onPress={onInsertImage} testID="editor-insert-image">
              <Feather name="image" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Insert Image</Text>
                <Text style={styles.moreRowHint}>Pick from your photo library</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.moreRow}
              onPress={() => {
                setShowMore(false);
                setImportText("");
                setShowImport(true);
              }}
              testID="editor-import-open"
            >
              <Feather name="download" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Import Markdown / Text</Text>
                <Text style={styles.moreRowHint}>Paste .md or .txt to keep the formatting</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.moreRow}
              onPress={openSnippetComposerGuarded}
              testID="editor-snippet-open"
            >
              <Feather name="share-2" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Share Snippet</Text>
                <Text style={styles.moreRowHint}>Turn a passage into a shareable card</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moreRow} onPress={onDelete} testID="editor-delete">
              <Feather name="trash-2" size={18} color={colors.warning} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.moreRowLabel, { color: colors.warning }]}>Delete document</Text>
                <Text style={styles.moreRowHint}>Move to trash</Text>
              </View>
            </TouchableOpacity>

            <Text style={styles.moreSectionLabel}>EXPORT</Text>
            <Text style={styles.moreSubtitle}>
              All formats open natively in Word, Pages, LibreOffice or WordPerfect.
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
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Save As prompt */}
      <Modal
        visible={showSaveAs}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSaveAs(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowSaveAs(false)}>
          <Pressable style={styles.tableSheet} onPress={() => {}} testID="editor-save-as-sheet">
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
            <View style={{ flexDirection: "row", gap: spacing.md, marginTop: spacing.md, justifyContent: "flex-end" }}>
              <TouchableOpacity onPress={() => setShowSaveAs(false)} testID="editor-save-as-cancel">
                <Text style={{ color: colors.muted, padding: 8 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.findBtn}
                onPress={onSaveAsConfirm}
                disabled={duplicateMutation.isPending}
                testID="editor-save-as-confirm"
              >
                {duplicateMutation.isPending ? (
                  <ActivityIndicator color={colors.onBrandPrimary} />
                ) : (
                  <Text style={styles.findBtnText}>Save copy</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Reading theme picker */}
      <Modal
        visible={showThemePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowThemePicker(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowThemePicker(false)}>
          <Pressable style={styles.themePicker} onPress={() => {}} testID="editor-theme-picker">
            <Text style={styles.moreTitle}>Reading theme</Text>
            <Text style={styles.moreSubtitle}>Dial in the vibe without leaving the screen.</Text>
            {(Object.keys(READING_THEMES) as ReadingTheme[]).map((k) => {
              const t = READING_THEMES[k];
              const active = readingTheme === k;
              const locked =
                (k === "sepia" && !ent.has("sepia_theme")) ||
                (k === "focus" && !ent.has("focus_theme"));
              return (
                <TouchableOpacity
                  key={k}
                  style={styles.themeRow}
                  onPress={() => onPickReadingTheme(k)}
                  testID={`editor-theme-${k}`}
                >
                  <View style={[styles.themeSwatch, { backgroundColor: t.bg }]}>
                    <View style={[styles.themeSwatchDot, { backgroundColor: t.text }]} />
                    <View style={[styles.themeSwatchLine, { backgroundColor: t.text, opacity: 0.6 }]} />
                    <View style={[styles.themeSwatchLine, { backgroundColor: t.text, opacity: 0.35, width: "50%" }]} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.moreRowLabel}>{t.label}</Text>
                    <Text style={styles.moreRowHint}>
                      {k === "paper"
                        ? "Warm off-white paper (default)"
                        : k === "sepia"
                        ? "Amber-toned, easier on the eyes"
                        : "Minimal chrome, larger text — just you and the page"}
                    </Text>
                  </View>
                  {locked ? (
                    <View style={styles.tierChip}>
                      <Feather name="lock" size={10} color={colors.onBrandTertiary} />
                      <Text style={styles.tierChipText}>
                        {k === "sepia" ? "STUDIO" : "ADVANCED"}
                      </Text>
                    </View>
                  ) : active ? (
                    <Feather name="check" size={18} color={colors.brandPrimary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Import Markdown / Text */}
      <Modal
        visible={showImport}
        transparent
        animationType="slide"
        onRequestClose={() => setShowImport(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowImport(false)}>
          <Pressable style={styles.importSheet} onPress={() => {}} testID="editor-import-sheet">
            <View style={styles.fontPickerHeader}>
              <Text style={styles.fontPickerTitle}>Import Markdown / Text</Text>
              <TouchableOpacity onPress={() => setShowImport(false)} hitSlop={12}>
                <Feather name="x" size={20} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <Text style={styles.moreSubtitle}>
              Paste your writing below, or open a .md/.txt file. Markdown formatting is preserved.
            </Text>
            <TouchableOpacity
              onPress={openFilePicker}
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
              placeholder="# Paste markdown here&#10;&#10;**Bold**, *italic*, - lists, > quotes…"
              placeholderTextColor={colors.muted}
              style={styles.importInput}
              textAlignVertical="top"
              testID="editor-import-input"
            />
            <View style={styles.importActions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setShowImport(false)}
                testID="editor-import-cancel"
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleImportText}
                disabled={!importText.trim()}
                testID="editor-import-confirm"
              >
                <Text style={styles.primaryBtnText}>Import</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Shareable snippet composer */}
      <Modal
        visible={showSnippet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSnippet(false)}
      >
        <SnippetComposer
          visible={showSnippet}
          initialText={htmlToText(latestHtml.current)}
          fontFamily={fontFamily}
          onClose={() => setShowSnippet(false)}
        />
      </Modal>

      {/* Paywall */}
      <Modal
        visible={showPaywall}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaywall(false)}
      >
        <Paywall visible={showPaywall} onClose={() => setShowPaywall(false)} />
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
  editorPaper: {
    // On landscape phones / tablets keep the paper centered at a
    // comfortable reading width so line-length stays legible while the
    // toolbar remains full-width.
    width: "100%",
    maxWidth: 820,
    alignSelf: "center",
  },
  marginGuideLeft: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 24,
    borderLeftWidth: 1,
    borderLeftColor: colors.borderStrong,
    borderStyle: "dashed",
    opacity: 0.5,
    pointerEvents: "none",
  },
  marginGuideRight: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 24,
    borderLeftWidth: 1,
    borderLeftColor: colors.borderStrong,
    borderStyle: "dashed",
    opacity: 0.5,
    pointerEvents: "none",
  },
  titleWarn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingBottom: 6,
  },
  titleWarnText: { color: colors.warning, fontSize: 11, flex: 1 },
  findBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceSecondary,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    flexWrap: "wrap",
  },
  findInput: {
    flex: 1,
    minWidth: 120,
    height: 34,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    backgroundColor: colors.surface,
    color: colors.onSurface,
    fontSize: 13,
  },
  findBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 4,
    backgroundColor: colors.brandPrimary,
  },
  findBtnText: { color: colors.onBrandPrimary, fontSize: 12, fontWeight: "600" },
  findCount: { color: colors.muted, fontSize: 11 },
  findCase: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  findCaseText: { color: colors.onSurfaceSecondary, fontSize: 11 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  toggleLeft: { flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1 },
  toggleLabel: { color: colors.onSurface, fontSize: 14, fontWeight: "500" },
  toggleHint: { color: colors.muted, fontSize: 11 },
  richEditor: { minHeight: 480, backgroundColor: colors.surface },

  webNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
  },
  webNoticeText: { color: colors.onBrandTertiary, fontSize: 11, flex: 1, lineHeight: 15 },

  webToolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    backgroundColor: colors.surfaceSecondary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  webToolbarBtn: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  webToolbarLabel: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontWeight: "700",
  },

  toolbarWrap: { flexDirection: "column" },
  tableBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    alignSelf: "flex-start",
    marginLeft: spacing.sm,
    marginBottom: 4,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  tableBtnText: { color: colors.onSurfaceSecondary, fontSize: 12, fontWeight: "600" },

  miniLock: {
    position: "absolute",
    top: -3,
    right: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  tierChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.brandTertiary,
  },
  tierChipText: {
    color: colors.onBrandTertiary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  tableSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  tableChoices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm },
  tableChoice: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  tableChoiceText: { color: colors.onSurface, fontSize: 14, fontWeight: "600" },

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

  iconBtn: { padding: 4 },
  moreSectionLabel: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    paddingHorizontal: spacing.sm,
    marginTop: spacing.sm,
  },

  themePicker: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  themeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  themeSwatch: {
    width: 56,
    height: 56,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    padding: 8,
    justifyContent: "space-between",
  },
  themeSwatchDot: { width: 8, height: 8, borderRadius: 4 },
  themeSwatchLine: { height: 2, borderRadius: 1, width: "100%" },

  importSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
    maxHeight: "88%",
  },
  filePickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderStyle: "dashed",
    alignSelf: "flex-start",
  },
  filePickerText: { color: colors.brandPrimary, fontSize: 13, fontWeight: "600" },
  importInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    padding: spacing.md,
    minHeight: 200,
    maxHeight: 340,
    color: colors.onSurface,
    fontSize: 14,
    lineHeight: 20,
    backgroundColor: colors.surfaceSecondary,
  },
  importActions: { flexDirection: "row", gap: spacing.sm, justifyContent: "flex-end" },
  primaryBtn: {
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
