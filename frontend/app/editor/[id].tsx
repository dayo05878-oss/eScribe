// Rich Text Editor screen. Renders a WebView-based rich editor
// (react-native-pell-rich-editor) with a sticky formatting toolbar and a
// keyboard-aware bottom bar. Autosaves to the backend every 800ms after
// changes settle. Export menu produces .html, .txt, .rtf, and .pdf via the
// offline exporters.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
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
import { renderPrintableHtml } from "@/src/lib/print-renderer";
import { markdownToHtml, looksLikeMarkdown, plainTextToHtml } from "@/src/lib/markdown";
import { SnippetComposer } from "@/src/components/snippet-composer";
import { DistractionTimer } from "@/src/components/distraction-timer";
import { Paywall } from "@/src/components/paywall";
import { WebEditor, type WebEditorHandle } from "@/src/components/web-editor";
import {
  AUTOSAVE_DELAY,
  FONT_CATALOG,
  googleFontCssUrl,
  READING_THEME_KEY,
  READING_THEMES,
  type ReadingTheme,
} from "@/src/components/editor/editor-constants";
import { useEditorStyles } from "@/src/components/editor/editor-styles";
import { FontPickerModal } from "@/src/components/editor/font-picker-modal";
import { NumberingMenu, RotationMenu } from "@/src/components/editor/command-menus";
import { HandwritingModal } from "@/src/components/editor/handwriting-modal";
import { ReadingThemesModal } from "@/src/components/editor/reading-themes-modal";
import { SpellcheckModal } from "@/src/components/editor/spellcheck-modal";
import { usePhotoInsertion } from "@/src/components/editor/use-photo-insertion";
import { SaveAsTemplateSheet } from "@/src/components/save-as-template-sheet";
import { VersionHistoryModal } from "@/src/components/editor/version-history-modal";
import { textToInsertableHtml } from "@/src/lib/digital-ink";
import { parseSlashCommands } from "@/src/lib/editor-commands";
import { importFileAsUserTemplate } from "@/src/lib/user-templates";
import { useEntitlements } from "@/src/lib/entitlements";
import { useWriterPrefs } from "@/src/lib/writer-prefs";
import { storage } from "@/src/utils/storage";
import { spacing, useTheme } from "@/src/theme";

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const styles = useEditorStyles();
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
  const [showRotationMenu, setShowRotationMenu] = useState(false);
  const [showNumberingMenu, setShowNumberingMenu] = useState(false);
  const [showSpellcheck, setShowSpellcheck] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showSaveAsTemplate, setShowSaveAsTemplate] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showHandwriting, setShowHandwriting] = useState(false);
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

  // Cover generator
  const [showCover, setShowCover] = useState(false);
  const [coverTitle, setCoverTitle] = useState("");
  const [coverSubtitle, setCoverSubtitle] = useState("");
  const [coverAuthor, setCoverAuthor] = useState("");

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
      // Detect typed slash commands and rewrite them to marker pills.
      const parsed = parseSlashCommands(html);
      const finalHtml = parsed.changed ? parsed.html : html;
      if (parsed.changed) {
        // Push the transformed HTML back into the editor so the pill
        // renders in place of the typed slash.
        try {
          if (isWeb) webEditorRef.current?.setContentHTML?.(finalHtml);
          else editorRef.current?.setContentHTML?.(finalHtml);
        } catch {}
      }
      latestHtml.current = finalHtml;
      const text = htmlToText(finalHtml);
      setCharCount(text.length);
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      scheduleSave({ content_html: finalHtml, content_text: text });
    },
    [scheduleSave],
  );

  // Insert a piece of HTML at the current caret. Shared by tables, cover
  // insertion and the command markers below.
  const insertHtmlAtCaret = useCallback((html: string) => {
    if (isWeb) {
      webEditorRef.current?.insertHTML(html);
      return;
    }
    try {
      (editorRef.current as any)?.insertHTML?.(html);
    } catch {}
  }, []);

  // Photo insertion (image + logo) is fully encapsulated in the hook.
  // Owns two modals (single-photo chooser + multi-photo review sheet)
  // and calls `insertHtmlAtCaret` when the writer commits.
  const photoInsert = usePhotoInsertion({
    insertHtmlAtCaret,
    onBeforePick: () => setShowMore(false),
  });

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

  // Guard: exports/prints/emails are only allowed on named + saved
  // documents. Blank drafts (untitled, empty, unsaved) are blocked so
  // the app can't leak a hollow template out via share/print.
  const canExportOrPrint = (): { ok: boolean; reason?: string } => {
    if (saving) return { ok: false, reason: "Saving in progress — try again in a moment." };
    if (!lastSavedAt) return { ok: false, reason: "Type something and save first." };
    const trimmedTitle = title.trim();
    if (!trimmedTitle || trimmedTitle.toLowerCase().startsWith("untitled"))
      return { ok: false, reason: "Give the document a proper title first." };
    const plain = htmlToText(latestHtml.current || "").trim();
    if (plain.length < 4)
      return { ok: false, reason: "Add some content — blank templates can't be shared or printed." };
    return { ok: true };
  };

  const guardExportOrPrint = (action: string): boolean => {
    const g = canExportOrPrint();
    if (g.ok) return true;
    Alert.alert(`Can't ${action}`, g.reason || "Name and save the document first.");
    return false;
  };

  const onExport = async (format: ExportFormat) => {
    setShowMore(false);
    // RTF is Studio-tier.
    if (format === "rtf" && !ent.has("rtf")) {
      setShowPaywall(true);
      return;
    }
    if (!guardExportOrPrint(`export ${format.toUpperCase()}`)) return;
    try {
      // Flush pending save before export.
      if (saveTimer.current) clearTimeout(saveTimer.current);
      await exportDocument({
        title,
        html: latestHtml.current,
        fontFamily,
        fontSize,
        format,
        print: {
          pageSize: prefs.pageSize,
          defaultRotation: "portrait",
          pageNumbers: prefs.pageNumbers,
          pageNumLocation: prefs.pageNumLocation,
          margins: prefs.pageSize === "Legal" ? 60 : 40,
        },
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
    if (!guardExportOrPrint("print")) return;
    try {
      // Route through renderPrintableHtml so rotation + numbering pills
      // are honoured. Wrap the doc with an optional repeated title
      // header (still requested by prefs.repeatTitle).
      const safeTitle = sanitiseFileName(title);
      const repeatTitle = prefs.repeatTitle && title.trim().length > 0;
      const bodyHtml = repeatTitle
        ? `<div class="mee-title-header">${safeTitle}</div>${latestHtml.current || ""}`
        : latestHtml.current || "";
      const html = renderPrintableHtml({
        html: bodyHtml,
        title: safeTitle,
        fontFamily,
        fontSize,
        pageSize: prefs.pageSize,
        defaultRotation: "portrait",
        pageNumbers: prefs.pageNumbers,
        pageNumLocation: prefs.pageNumLocation,
        margins: prefs.pageSize === "Legal" ? 60 : 40,
      });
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

  // ---------- Import Template / Create Cover / Insert Page Numbers ----------

  const onImportTemplate = async () => {
    setShowMore(false);
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        type: [
          "text/html",
          "application/xhtml+xml",
          "text/plain",
          "text/markdown",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      const raw = await FileSystem.readAsStringAsync(asset.uri);
      const ext = (asset.name || "").toLowerCase().split(".").pop();
      let html = raw;
      if (ext === "md" || ext === "markdown") {
        // Very light markdown → HTML: headings, bold, italic, lists, links,
        // paragraphs. Enough to round-trip most template files.
        html = raw
          .replace(/^### (.*)$/gm, "<h3>$1</h3>")
          .replace(/^## (.*)$/gm, "<h2>$1</h2>")
          .replace(/^# (.*)$/gm, "<h1>$1</h1>")
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\*(.+?)\*/g, "<em>$1</em>")
          .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
          .replace(/^- (.*)$/gm, "<li>$1</li>")
          .replace(/(<li>[\s\S]*?<\/li>\s*)+/g, "<ul>$&</ul>")
          .replace(/\n\n+/g, "</p><p>")
          .replace(/^([^<].*)$/gm, "$1");
        html = `<p>${html}</p>`;
      } else if (ext === "txt") {
        html = raw
          .split(/\n\n+/)
          .map((p) => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
          .join("");
      }
      // For .html we take the raw file as-is; we insert the body only.
      if (ext === "html" || ext === "htm" || ext === "xhtml") {
        const m = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (m) html = m[1];
      }
      latestHtml.current = html;
      if (isWeb) webEditorRef.current?.setContentHTML(html);
      else editorRef.current?.setContentHTML?.(html);
      const text = htmlToText(html);
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      setCharCount(text.length);
      scheduleSave({ content_html: html, content_text: text });
      Alert.alert("Template imported", `Loaded "${asset.name}" as a starting point.`);
    } catch (e) {
      Alert.alert(
        "Import failed",
        e instanceof Error ? e.message : "Please try again with a .html, .md or .txt file.",
      );
    }
  };

  const openCreateCover = () => {
    setShowMore(false);
    setCoverTitle(title === "Untitled document" ? "" : title);
    setCoverSubtitle("");
    setCoverAuthor("");
    setShowCover(true);
  };

  const buildCoverHtml = (t: string, sub: string, author: string): string => {
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `
<section style="min-height:90vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:64px 48px;page-break-after:always;">
  <h1 style="font-size:2.4em;letter-spacing:-0.5px;margin:0 0 12px 0;">${esc(t) || "Cover title"}</h1>
  ${sub ? `<p style="font-size:1.15em;color:#4D4B46;margin:0 0 40px 0;font-style:italic;">${esc(sub)}</p>` : ""}
  ${author ? `<p style="font-size:0.95em;color:#4D4B46;margin-top:auto;letter-spacing:2px;text-transform:uppercase;">${esc(author)}</p>` : ""}
</section>
<div style="page-break-before:always;"></div>
`;
  };

  const onCoverConfirm = () => {
    if (!coverTitle.trim()) {
      Alert.alert("Cover title required", "Add a title before generating the cover.");
      return;
    }
    const coverHtml = buildCoverHtml(coverTitle, coverSubtitle, coverAuthor);
    const next = coverHtml + (latestHtml.current || "");
    latestHtml.current = next;
    if (isWeb) webEditorRef.current?.setContentHTML(next);
    else editorRef.current?.setContentHTML?.(next);
    const text = htmlToText(next);
    setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
    setCharCount(text.length);
    scheduleSave({ content_html: next, content_text: text });
    setShowCover(false);
    Alert.alert("Cover added", "Your cover page has been inserted at the top of the document.");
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
            {prefs.pageRotation ? (
              <TouchableOpacity
                onPress={() => setShowRotationMenu(true)}
                style={styles.cmdPill}
                testID="editor-rotation-pill"
              >
                <Feather name="rotate-cw" size={12} color={colors.onBrandTertiary} />
                <Text style={styles.cmdPillText}>Rotation</Text>
              </TouchableOpacity>
            ) : null}
            {prefs.pageNumbers ? (
              <TouchableOpacity
                onPress={() => setShowNumberingMenu(true)}
                style={styles.cmdPill}
                testID="editor-numbering-pill"
              >
                <Feather name="hash" size={12} color={colors.onBrandTertiary} />
                <Text style={styles.cmdPillText}>Numbering</Text>
              </TouchableOpacity>
            ) : null}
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

            <TouchableOpacity
              style={styles.moreRow}
              onPress={() => {
                setShowMore(false);
                setShowSpellcheck(true);
              }}
              testID="editor-spellcheck-open"
            >
              <Feather name="check-square" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Spellcheck</Text>
                <Text style={styles.moreRowHint}>
                  Offline squiggles across 6 bundled languages — English,
                  Français, Español, Português, Deutsch and Русский.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.moreRow}
              onPress={photoInsert.pickAndInsertLogo}
              testID="editor-insert-logo"
            >
              <Feather name="award" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Insert logo</Text>
                <Text style={styles.moreRowHint}>
                  Small brand mark inline — JPG, PNG, GIF or WebP.
                </Text>
              </View>
            </TouchableOpacity>

            {/* Studio: rough handwriting → text. Carpet upgrades to a candidate
                picker + auto-capitalisation/quote pass (see HandwritingModal). */}
            <TouchableOpacity
              style={styles.moreRow}
              onPress={() => {
                if (!ent.has("handwriting_raw")) {
                  setShowMore(false);
                  setShowPaywall(true);
                  return;
                }
                setShowMore(false);
                setShowHandwriting(true);
              }}
              testID="editor-handwriting-open"
            >
              <Feather name="edit-3" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>
                  Handwrite → text
                  {!ent.has("handwriting_raw")
                    ? " · Studio"
                    : !ent.has("handwriting")
                      ? " · raw"
                      : " · polished"}
                </Text>
                <Text style={styles.moreRowHint}>
                  {!ent.has("handwriting_raw")
                    ? "Scribble with finger or stylus — on-device recognition, no network. Studio unlocks the raw version; Carpet adds candidate picker + cleanup."
                    : !ent.has("handwriting")
                      ? "Raw recognition — top ML Kit candidate inserted as-is. Upgrade to Carpet for a candidate picker + auto-capitalise & smart quotes."
                      : "Polished — pick from up to 3 candidates; auto-capitalise and smart-quote applied before insert."}
                </Text>
              </View>
              {!ent.has("handwriting_raw") ? (
                <View style={styles.tierChip}>
                  <Feather name="lock" size={10} color={colors.onBrandTertiary} />
                  <Text style={styles.tierChipText}>STUDIO</Text>
                </View>
              ) : !ent.has("handwriting") ? (
                <View style={styles.tierChip}>
                  <Feather name="lock" size={10} color={colors.onBrandTertiary} />
                  <Text style={styles.tierChipText}>CARPET</Text>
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
            <TouchableOpacity style={styles.moreRow} onPress={photoInsert.pickAndInsertImage} testID="editor-insert-image">
              <Feather name="image" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Insert Image</Text>
                <Text style={styles.moreRowHint}>Pick from your photo library</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moreRow} onPress={openCreateCover} testID="editor-create-cover">
              <Feather name="bookmark" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Create Cover</Text>
                <Text style={styles.moreRowHint}>Insert a title / subtitle / author page at the top</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.moreRow} onPress={onImportTemplate} testID="editor-import-template">
              <Feather name="file-plus" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Import Template</Text>
                <Text style={styles.moreRowHint}>Pick an .html, .md or .txt template from your files</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.moreRow}
              onPress={() => {
                setShowMore(false);
                setShowVersionHistory(true);
              }}
              testID="editor-version-history"
            >
              <Feather name="clock" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>Version history</Text>
                <Text style={styles.moreRowHint}>
                  Browse prior snapshots and restore — retention scales with your tier
                </Text>
              </View>
            </TouchableOpacity>
            {/* Studio+: Save current doc as a reusable template */}
            <TouchableOpacity
              style={styles.moreRow}
              onPress={() => {
                if (!ent.has("user_templates")) {
                  setShowMore(false);
                  setShowPaywall(true);
                  return;
                }
                setShowMore(false);
                setShowSaveAsTemplate(true);
              }}
              testID="editor-save-as-template"
            >
              <Feather name="bookmark" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>
                  Save as Template
                  {!ent.has("user_templates") ? " · Studio" : ""}
                </Text>
                <Text style={styles.moreRowHint}>
                  Turn this document into a reusable starter in your Templates picker
                </Text>
              </View>
              {!ent.has("user_templates") ? (
                <Feather name="lock" size={14} color={colors.muted} />
              ) : null}
            </TouchableOpacity>
            {/* Studio+: Import a file as a new saved template */}
            <TouchableOpacity
              style={styles.moreRow}
              onPress={async () => {
                if (!ent.has("user_templates")) {
                  setShowMore(false);
                  setShowPaywall(true);
                  return;
                }
                setShowMore(false);
                const r = await importFileAsUserTemplate();
                if (!r.ok) {
                  if (r.reason === "cancelled") return;
                  Alert.alert(
                    "Couldn't import",
                    r.reason === "empty-file"
                      ? "That file was empty. Pick one with some text in it."
                      : r.reason,
                  );
                  return;
                }
                Alert.alert(
                  "Template saved",
                  `“${r.tpl.name}” is now in your Templates picker under My Templates.`,
                );
              }}
              testID="editor-import-as-template"
            >
              <Feather name="upload" size={18} color={colors.brandPrimary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.moreRowLabel}>
                  Import as Template
                  {!ent.has("user_templates") ? " · Studio" : ""}
                </Text>
                <Text style={styles.moreRowHint}>
                  Pick any .txt / .md / .rtf / .html and save it as a new template
                </Text>
              </View>
              {!ent.has("user_templates") ? (
                <Feather name="lock" size={14} color={colors.muted} />
              ) : null}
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

      {/* Create Cover prompt */}
      <Modal
        visible={showCover}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCover(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowCover(false)}>
          <Pressable style={styles.tableSheet} onPress={() => {}} testID="editor-cover-sheet">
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
            <View style={{ flexDirection: "row", gap: spacing.md, marginTop: spacing.md, justifyContent: "flex-end" }}>
              <TouchableOpacity onPress={() => setShowCover(false)} testID="cover-cancel">
                <Text style={{ color: colors.muted, padding: 8 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.findBtn}
                onPress={onCoverConfirm}
                testID="cover-confirm"
              >
                <Text style={styles.findBtnText}>Insert cover</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
      <ReadingThemesModal
        visible={showThemePicker}
        onClose={() => setShowThemePicker(false)}
        current={readingTheme}
        onPick={onPickReadingTheme}
        effectiveTier={ent.effectiveTier}
        onLockedTap={() => {
          setShowThemePicker(false);
          setShowPaywall(true);
        }}
      />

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
      <RotationMenu
        visible={showRotationMenu}
        onClose={() => setShowRotationMenu(false)}
        onInsert={insertHtmlAtCaret}
      />
      <NumberingMenu
        visible={showNumberingMenu}
        onClose={() => setShowNumberingMenu(false)}
        onInsert={insertHtmlAtCaret}
      />

      <SpellcheckModal
        visible={showSpellcheck}
        onClose={() => setShowSpellcheck(false)}
        getHtml={() => latestHtml.current}
        effectiveTier={ent.effectiveTier}
        onLockedTap={() => {
          setShowSpellcheck(false);
          setShowPaywall(true);
        }}
        onReplace={(word, replacement) => {
          // Replace ALL occurrences of the exact word in the doc HTML,
          // preserving surrounding whitespace / punctuation. Word boundary
          // regex keeps us from mangling substrings.
          const safeSrc = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const re = new RegExp(`\\b${safeSrc}\\b`, "g");
          const before = latestHtml.current || "";
          const after = before.replace(re, replacement);
          if (after !== before) {
            latestHtml.current = after;
            try {
              if (isWeb) webEditorRef.current?.setContentHTML?.(after);
              else editorRef.current?.setContentHTML?.(after);
            } catch {}
            scheduleSave({ content_html: after, content_text: htmlToText(after) });
          }
        }}
      />

      {photoInsert.overlays}

      <SaveAsTemplateSheet
        visible={showSaveAsTemplate}
        initialName={title || "New template"}
        html={latestHtml.current}
        onClose={() => setShowSaveAsTemplate(false)}
      />

      <VersionHistoryModal
        visible={showVersionHistory}
        onClose={() => setShowVersionHistory(false)}
        documentId={id as string}
        effectiveTier={ent.effectiveTier}
        onLockedTap={() => {
          setShowVersionHistory(false);
          setShowPaywall(true);
        }}
      />

      <FontPickerModal
        visible={showFontPicker}
        onClose={() => setShowFontPicker(false)}
        currentFamily={fontFamily}
        onPick={onPickFont}
      />

      <HandwritingModal
        visible={showHandwriting}
        onClose={() => setShowHandwriting(false)}
        mode={ent.has("handwriting") ? "polished" : "raw"}
        onConvert={(text) => {
          const html = textToInsertableHtml(text);
          insertHtmlAtCaret(html);
        }}
      />
    </View>
  );
}

