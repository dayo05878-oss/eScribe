// Rich Text Editor screen. Renders a WebView-based rich editor
// (react-native-pell-rich-editor) with a sticky formatting toolbar and a
// keyboard-aware bottom bar. Autosaves to the backend every 800ms after
// changes settle. Export menu produces .html, .txt, .rtf, and .pdf via the
// offline exporters.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import * as Print from "expo-print";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { RichEditor, RichToolbar, actions } from "react-native-pell-rich-editor";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useT } from "@/src/i18n";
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
  googleFontCssUrl,
  READING_THEME_KEY,
  READING_THEMES,
  type ReadingTheme,
} from "@/src/components/editor/editor-constants";
import { useEditorStyles } from "@/src/components/editor/editor-styles";
import { FontPickerModal } from "@/src/components/editor/font-picker-modal";
import { NumberingMenu, RotationMenu } from "@/src/components/editor/command-menus";
import { HandwritingModal } from "@/src/components/editor/handwriting-modal";
import { CreateCoverModal } from "@/src/components/editor/modals/create-cover-modal";
import { ImportTextModal } from "@/src/components/editor/modals/import-text-modal";
import { MoreOptionsModal, type MoreOptionsToggle } from "@/src/components/editor/modals/more-options-modal";
import { PlannerControls } from "@/src/components/editor/planner-controls";
import { PlannerComposerModal } from "@/src/components/editor/planner-composer-modal";
import { SaveAsModal } from "@/src/components/editor/modals/save-as-modal";
import { FileOpsDropdown, type FileFormat } from "@/src/components/editor/file-ops-dropdown";
import { SelectionFormatter } from "@/src/components/editor/selection-formatter";
import { TableModal } from "@/src/components/editor/modals/table-modal";
import { ReadingThemesModal } from "@/src/components/editor/reading-themes-modal";
import { SpellcheckModal } from "@/src/components/editor/spellcheck-modal";
import { usePhotoInsertion } from "@/src/components/editor/use-photo-insertion";
import { SaveAsTemplateSheet } from "@/src/components/save-as-template-sheet";
import { VersionHistoryModal } from "@/src/components/editor/version-history-modal";
import { textToInsertableHtml } from "@/src/lib/digital-ink";
import { parseSlashCommands, renderSectionMarker } from "@/src/lib/editor-commands";
import {
  clearSizeScript,
  fontFamilyScript,
  fontSizeScript,
  insertHtmlScript,
  setPaperTintScript,
} from "@/src/lib/selection-formatting";
import { recordRecentExport, type RecentFileFormat } from "@/src/lib/recent-exports";
import { Toast } from "@/src/components/toast";
import { tableCellDeleteScript } from "@/src/lib/table-cell-delete-script";
import {
  pickAndParseImportableFile,
  saveDocAsUserTemplate,
} from "@/src/lib/user-templates";
import { useEntitlements } from "@/src/lib/entitlements";
import { useWriterPrefs, PAGE_NUM_LOCATION_LABEL } from "@/src/lib/writer-prefs";
import { readDocOrientation } from "@/src/lib/orientation";
import {
  type Density,
  DENSITY_SCALE,
  scaleHtmlFontSizes,
} from "@/src/lib/density-scale";
import {
  buildPaginatorScript,
  buildReplacePillScript,
  extractEditRequest,
  extractFootnotePreview,
  findActiveHeader,
  PAGE_HEIGHT_FOR_SIZE,
  PAGE_WIDTH_FOR_SIZE,
  PAGINATOR_CSS,
  stripEditRequest,
  TAP_BRIDGE_SCRIPT,
  type EditRequest,
  type FootnotePreview,
} from "@/src/lib/editor-paginator";
import { FootnotePreviewPopover } from "@/src/components/editor/footnote-preview-popover";
import { DocOutlinePanel, buildReorderSectionsScript, buildRenameSectionScript } from "@/src/components/editor/doc-outline-panel";
import {
  SectionJumpList,
  buildScrollToPillScript,
} from "@/src/components/editor/section-jump-list";
import { PublisherToolsModal } from "@/src/components/editor/modals/publisher-tools-modal";
import { useCustomFonts } from "@/src/lib/custom-fonts";
import { storage } from "@/src/utils/storage";
import { useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

// Strips the non-printing doc-state legend chip AND page-break markers
// out of a document's HTML before we persist or export it. Both are
// view-only annotations injected at runtime; they must never land in
// the saved content or exports.
// Merges any runtime-split tables back into a single table before
// persistence. The editor paginator splits a long table into an
// origin + continuation pair (the continuation carries data-mee-split-
// continuation=X; the origin carries data-mee-split-origin=X) so page
// breaks can land between rows. Those duplicates must not leak into
// saves or exports — this pass restores the original single table.
//
// Implementation note: we parse row-group open/close positions by
// string scan rather than wiring up a full HTML parser. Templates we
// support use well-formed `<tbody>` or implicit tbody; both cases
// handled.
function undoTableSplits(html: string): string {
  if (!html || html.indexOf("data-mee-split-continuation") === -1) return html;
  // For each continuation table, extract its <tr> rows and append
  // them to the origin table's last tbody. Then remove the entire
  // continuation table from the string.
  const contRe = /<table[^>]*data-mee-split-continuation="([^"]+)"[^>]*>([\s\S]*?)<\/table>/gi;
  const rowsBySplitId = new Map<string, string>();
  let withoutCont = html.replace(contRe, (_full, id: string, inner: string) => {
    // Extract the inner <tr>…</tr> rows (ignore thead/tfoot wrappers
    // since the thead was cloned from the origin).
    const trRe = /<tr[\s\S]*?<\/tr>/gi;
    const bodyMatch = inner.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
    const source = bodyMatch ? bodyMatch[1] : inner;
    const rows = source.match(trRe) || [];
    rowsBySplitId.set(id, rows.join(""));
    return "";
  });
  if (rowsBySplitId.size === 0) return withoutCont;
  // Append the recovered rows to the matching origin table.
  rowsBySplitId.forEach((rows, id) => {
    const originRe = new RegExp(
      `(<table[^>]*data-mee-split-origin="${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>)([\\s\\S]*?)(<\\/table>)`,
      "i",
    );
    withoutCont = withoutCont.replace(originRe, (_m, open, inner, close) => {
      // Try to insert inside the last </tbody>, else before </table>.
      const tbodyClose = inner.lastIndexOf("</tbody>");
      let patched;
      if (tbodyClose >= 0) {
        patched = inner.slice(0, tbodyClose) + rows + inner.slice(tbodyClose);
      } else {
        patched = inner + rows;
      }
      return open + patched + close;
    });
  });
  return withoutCont;
}

function stripDocLegend(html: string): string {
  if (!html) return html;
  // First merge split tables back, THEN strip view-only chips so the
  // stored HTML is a complete, publishable document.
  let out = undoTableSplits(html);
  out = out
    .replace(/<div\s+[^>]*class="[^"]*mee-doc-legend[^"]*"[^>]*>[\s\S]*?<\/div>\s*/gi, "")
    .replace(/<div\s+[^>]*data-mee-legend[^>]*>[\s\S]*?<\/div>\s*/gi, "")
    .replace(/<div\s+[^>]*class="[^"]*mee-page-break-marker[^"]*"[^>]*>[\s\S]*?<\/div>\s*/gi, "")
    .replace(/<div\s+[^>]*class="[^"]*mee-running-header[^"]*"[^>]*>[\s\S]*?<\/div>\s*/gi, "")
    .replace(/<div\s+[^>]*class="[^"]*mee-footnotes[^"]*"[^>]*>[\s\S]*?<\/div>\s*/gi, "")
    .replace(/\s+data-mee-split-(?:origin|continuation)="[^"]*"/gi, "")
    .replace(/\s+data-mee-density-tagged="[^"]*"/gi, "")
    .replace(/\s+data-mee-edit-request="[^"]*"/gi, "");
  // Also unwrap any density-tagged classes added as transient scopes
  // (they live on the writer's actual blocks, not injected siblings).
  out = out.replace(
    / class="([^"]*)\bmee-density-(?:compact|comfortable|roomy)\b([^"]*)"/gi,
    (_m, before: string, after: string) => {
      const cleaned = `${before} ${after}`.replace(/\s+/g, " ").trim();
      return cleaned ? ` class="${cleaned}"` : "";
    },
  );
  return out;
}

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const styles = useEditorStyles();
  const { colors } = useTheme();
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const prefs = useWriterPrefs();
  const { fonts: customFonts } = useCustomFonts();

  const editorRef = useRef<RichEditor>(null);
  const webEditorRef = useRef<WebEditorHandle>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestHtml = useRef<string>("");
  const isWeb = Platform.OS === "web";

  // Internal sentinel — kept untranslated so the "untitled" check in
  // canExportOrPrint() keeps working across languages. The visible
  // placeholder uses the i18n copy via editor.titlePlaceholder.
  const [title, setTitle] = useState("Untitled document");
  const [fontFamily, setFontFamily] = useState<string>("Fraunces");
  const [fontSize, setFontSize] = useState<number>(16);
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  // Heading-break markers for the orange scrollbar. On web we scan the
  // contentEditable surface for H1/H2/H3 after each edit and map their
  // offsets to [0..1] fractions of the scroll range, which the chunky
  // scrollbar paints as dark notches on its orange track so writers
  // can see where every chapter lives at a glance.
  const [headingMarkers, setHeadingMarkers] = useState<number[]>([]);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    let rafId = 0;
    const scan = () => {
      try {
        const surface = document.querySelector<HTMLDivElement>(
          '[data-testid="web-editor-surface"]',
        );
        // Walk upward to find the nearest scrollable ancestor — that's
        // the ScrollView the chunky bar is attached to and the frame
        // we want percentages against.
        let scrollEl: HTMLElement | null = surface;
        while (scrollEl && scrollEl !== document.body) {
          const s = window.getComputedStyle(scrollEl);
          if (
            (s.overflowY === "auto" || s.overflowY === "scroll") &&
            scrollEl.scrollHeight > scrollEl.clientHeight
          )
            break;
          scrollEl = scrollEl.parentElement;
        }
        if (!surface || !scrollEl || scrollEl === document.body) {
          setHeadingMarkers([]);
          return;
        }
        const total = scrollEl.scrollHeight - scrollEl.clientHeight;
        if (total <= 0) {
          setHeadingMarkers([]);
          return;
        }
        const scrollRect = scrollEl.getBoundingClientRect();
        const heads = Array.from(
          surface.querySelectorAll<HTMLElement>("h1,h2,h3"),
        );
        const next = heads
          .map((h) => {
            const r = h.getBoundingClientRect();
            const offsetFromTop =
              r.top - scrollRect.top + scrollEl.scrollTop;
            return Math.max(0, Math.min(1, offsetFromTop / total));
          })
          .filter((v, i, arr) => arr.indexOf(v) === i);
        setHeadingMarkers(next);
      } catch {
        setHeadingMarkers([]);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(scan);
    };
    schedule();
    const t = setTimeout(schedule, 400);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(t);
    };
  }, [latestHtml.current]);
  const [showMore, setShowMore] = useState(false);
  const [showFileOps, setShowFileOps] = useState(false);
  // Ref-latched repaginator so scheduleSave can trigger it without
  // depending on a function defined later in the component body.
  const repaginateRef = useRef<(() => void) | null>(null);
  // When "More tools…" is tapped inside the FileOps dropdown we want
  // to close THAT modal and then open MoreOptionsModal. Chaining two
  // Modal transitions back-to-back has a known race on Android where
  // the second modal silently refuses to mount. We stash the intent
  // here and open the second modal via a useEffect that fires only
  // AFTER showFileOps has actually become false.
  const [pendingMore, setPendingMore] = useState(false);
  useEffect(() => {
    if (!pendingMore) return;
    if (showFileOps) return;
    // FileOps modal is now gone — give the native host a frame to
    // finish teardown before opening the next modal.
    const h = setTimeout(() => {
      setShowMore(true);
      setPendingMore(false);
    }, 180);
    return () => clearTimeout(h);
  }, [pendingMore, showFileOps]);
  // Transient toast surfaced after a successful save/export so writers
  // see the resulting file path. The `null` value hides the toast.
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [readingTheme, setReadingTheme] = useState<ReadingTheme>("paper");
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showRotationMenu, setShowRotationMenu] = useState(false);
  const [showNumberingMenu, setShowNumberingMenu] = useState(false);
  const [showPublisherTools, setShowPublisherTools] = useState(false);
  // When set, the eScribe modal opens in "edit" mode pre-filled with
  // the tapped pill's values; on commit, the editor replaces that pill
  // in-place instead of inserting a new one at the caret.
  const [editingPill, setEditingPill] = useState<EditRequest | null>(null);
  // Footnote tap preview (popover with Edit/Delete).
  const [fnPreview, setFnPreview] = useState<FootnotePreview | null>(null);
  // Slide-in Doc Outline Panel.
  const [showOutline, setShowOutline] = useState(false);
  // Snapshot of HTML used by the section jump list; kept in state so
  // the strip re-renders when sections are added, renamed or removed.
  const [htmlSnapshot, setHtmlSnapshot] = useState<string>("");
  // Derived: the LATEST writer-defined running-header pill (if any).
  // The paginator uses the most recent header pill as the active one
  // for every page that follows, so we expose it as a one-tap-clear
  // chip in the subBar.
  const activeHeader = useMemo(
    () => findActiveHeader(htmlSnapshot),
    [htmlSnapshot],
  );
  // clearActiveHeader + handleInsertNewChapter are defined further
  // down, after insertHtmlAtCaret and applyPageBreakMarkers (which
  // they depend on).
  const [showSpellcheck, setShowSpellcheck] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showSaveAsTemplate, setShowSaveAsTemplate] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showHandwriting, setShowHandwriting] = useState(false);
  const [importText, setImportText] = useState("");
  const [showSnippet, setShowSnippet] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  // Planner Path A composer/search — modal + which tab to open on.
  const [composerVisible, setComposerVisible] = useState(false);
  const [composerTab, setComposerTab] = useState<"compose" | "search">("compose");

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

  // ----- Page zoom (pinch to scale the paper) -----
  // pageScale is the "committed" scale used by React for the zoom pill;
  // pinchScale is the live gesture value driving the Animated transform.
  const MIN_SCALE = 0.5;
  const MAX_SCALE = 3.0;
  const [pageScale, setPageScale] = useState(1);
  const pinchScale = useSharedValue(1);
  const baseScale = useSharedValue(1);

  const commitScale = useCallback((s: number) => {
    setPageScale(Math.round(s * 100) / 100);
  }, []);

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        // runOnJS keeps the gesture coexisting reliably with the
        // RichEditor's internal WebView touch handling on Android.
        .runOnJS(true)
        .onStart(() => {
          baseScale.value = pinchScale.value;
        })
        .onUpdate((e) => {
          const next = Math.max(
            MIN_SCALE,
            Math.min(MAX_SCALE, baseScale.value * e.scale),
          );
          pinchScale.value = next;
        })
        .onEnd(() => {
          runOnJS(commitScale)(pinchScale.value);
        }),
    [baseScale, pinchScale, commitScale],
  );

  const paperAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pinchScale.value }],
  }));

  const resetZoom = useCallback(() => {
    pinchScale.value = withTiming(1, { duration: 180 });
    baseScale.value = 1;
    setPageScale(1);
  }, [pinchScale, baseScale]);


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
    // Seed the section-jump snapshot so chips appear immediately for
    // docs that already contain eScribe section pills.
    setHtmlSnapshot(doc.content_html || "");
    const text = doc.content_text || htmlToText(doc.content_html || "");
    setCharCount(text.length);
    setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
    // Push HTML into the active editor (native RichEditor or web fallback).
    const tryPush = () => {
      if (isWeb) webEditorRef.current?.setContentHTML(doc.content_html || "");
      else editorRef.current?.setContentHTML(doc.content_html || "");
      // ALSO re-apply the doc's font + size — `initialCss` baked the
      // defaults at useMemo time; without this nudge a doc created
      // with "Fjalla One" at the step-3 Font picker would render in
      // whatever `initialCss` captured (usually Fraunces).
      applyFontToSurface(doc.font_family, doc.font_size);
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
      // Strip the non-printing legend chip from any HTML we're about
      // to persist — the chip is a view-only annotation injected by
      // applyDocLegend and must never make it into the saved doc.
      if (partial.content_html !== undefined) {
        partial = {
          ...partial,
          content_html: stripDocLegend(partial.content_html),
        };
      }
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveMutation.mutate(partial);
        // After each autosave settles, repaginate so dividers track
        // the writer's current content length. The ref-latched call
        // avoids a hook-ordering dependency: applyPageBreakMarkers is
        // defined further down and would be undefined if we referenced
        // it in the deps array of scheduleSave.
        if (partial.content_html !== undefined) {
          setTimeout(() => repaginateRef.current?.(), 50);
        }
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
      // Footnote tap-to-preview: lighter path than the full modal.
      const fnReq = extractFootnotePreview(finalHtml);
      if (fnReq) {
        setFnPreview(fnReq);
        const cleaned = stripEditRequest(finalHtml);
        try {
          if (isWeb) webEditorRef.current?.setContentHTML?.(cleaned);
          else
            editorRef.current?.injectJavascript?.(
              `document.querySelectorAll('[data-mee-fn-preview]').forEach(function(p){p.removeAttribute('data-mee-fn-preview');});true;`,
            );
        } catch {}
        latestHtml.current = cleaned;
        return;
      }
      // Pill tap-to-edit bridge: when a pill carries the edit-request
      // flag, open the eScribe modal pre-filled and strip the flag so
      // nothing gets saved. See src/lib/editor-paginator/tap-bridge.ts.
      const editReq = extractEditRequest(finalHtml);
      if (editReq) {
        setEditingPill(editReq);
        setShowPublisherTools(true);
        const cleaned = stripEditRequest(finalHtml);
        try {
          if (isWeb) webEditorRef.current?.setContentHTML?.(cleaned);
          else
            editorRef.current?.injectJavascript?.(
              `document.querySelectorAll('[data-mee-edit-request]').forEach(function(p){p.removeAttribute('data-mee-edit-request');});true;`,
            );
        } catch {}
        latestHtml.current = cleaned;
        return;
      }
      latestHtml.current = finalHtml;
      // Refresh the section jump + override chip snapshot ONLY when
      // the identity of section, header or density pills changes, so
      // chip taps stay responsive while heavy typing still flows
      // through without re-rendering the whole subBar.
      setHtmlSnapshot((prev) => {
        if (!prev) return finalHtml;
        const prevSecCount = (prev.match(/data-mee-cmd="section"/gi) ?? []).length;
        const nextSecCount = (finalHtml.match(/data-mee-cmd="section"/gi) ?? []).length;
        if (prevSecCount !== nextSecCount) return finalHtml;
        // Header pills — same check so the override chip appears /
        // disappears as writers add or clear header overrides.
        const prevHdrCount = (prev.match(/data-mee-cmd="header"/gi) ?? []).length;
        const nextHdrCount = (finalHtml.match(/data-mee-cmd="header"/gi) ?? []).length;
        if (prevHdrCount !== nextHdrCount) return finalHtml;
        // Also refresh on title edits + header-text edits.
        const prevTitles = Array.from(prev.matchAll(/data-mee-title="([^"]*)"/gi))
          .map((x) => x[1])
          .join("|");
        const nextTitles = Array.from(finalHtml.matchAll(/data-mee-title="([^"]*)"/gi))
          .map((x) => x[1])
          .join("|");
        if (prevTitles !== nextTitles) return finalHtml;
        const prevTexts = Array.from(prev.matchAll(/data-mee-text="([^"]*)"/gi))
          .map((x) => x[1])
          .join("|");
        const nextTexts = Array.from(finalHtml.matchAll(/data-mee-text="([^"]*)"/gi))
          .map((x) => x[1])
          .join("|");
        if (prevTexts !== nextTexts) return finalHtml;
        return prev;
      });
      const text = htmlToText(finalHtml);
      setCharCount(text.length);
      setWordCount(text.trim() ? text.trim().split(/\s+/).length : 0);
      scheduleSave({ content_html: finalHtml, content_text: text });
    },
    [scheduleSave, isWeb],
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
  }, [isWeb]);

  // Delete the row or column containing the caret's `<td>`. Same JS bridge
  // as `extendCurrentTable` but with delete-row / delete-column semantics.
  // If deleting the last row/col would leave a 0×0 table, the whole
  // `<table>` is removed instead.
  const runEditorScript = useCallback(
    (script: string) => {
      if (isWeb) {
        webEditorRef.current?.runScript(script);
        return;
      }
      try {
        editorRef.current?.injectJavascript?.(script);
      } catch {}
    },
    [isWeb],
  );

  // Selection-scoped formatters wired to the left rail dropdowns.
  const applyFamilyToSelection = useCallback(
    (family: string) => {
      // Writer-uploaded (Carpet) fonts don't live on Google Fonts —
      // route them through a `@font-face` with the local file URI.
      const custom = customFonts.find((f) => f.family === family);
      if (custom) {
        runEditorScript(fontFamilyScript(family, undefined, custom.uri));
      } else {
        runEditorScript(fontFamilyScript(family, googleFontCssUrl(family)));
      }
    },
    [runEditorScript, customFonts],
  );
  const applySizeToSelection = useCallback(
    (px: number) => {
      runEditorScript(fontSizeScript(px));
    },
    [runEditorScript],
  );
  const clearSelectionSize = useCallback(() => {
    runEditorScript(clearSizeScript());
  }, [runEditorScript]);

  // Fetches a template's full HTML on-demand and injects it at the
  // caret with the requested page-break framing. Backed by the same
  // /api/templates/{id} the Home launcher uses.
  const importTemplateAt = useCallback(
    async (templateId: string, position: "above" | "below" | "same") => {
      try {
        const full = await api.getTemplate(templateId);
        if (!full?.html) return;
        runEditorScript(insertHtmlScript(full.html, position));
      } catch (e: any) {
        Alert.alert(
          t("editor.alerts.couldntImportTemplate"),
          e?.message ?? t("editor.alerts.couldntImportTemplateBody"),
        );
      }
    },
    [runEditorScript, t],
  );

  // Direct HTML injection — used when the SelectionFormatter has
  // already rendered a user Cover Studio preset into its final HTML.
  const importRawHtmlAt = useCallback(
    (html: string, position: "above" | "below" | "same") => {
      runEditorScript(insertHtmlScript(html, position));
    },
    [runEditorScript],
  );

  // Tints the paper-watermark layer (`.mee-paper-bg`) to a chosen
  // brand colour, or clears any existing tint if `color` is null.
  // `strength` is a 0–1 opacity for the overlay (defaults to 0.45).
  // Backed by `setPaperTintScript`.
  const applyPaperTint = useCallback(
    (color: string | null, strength?: number) => {
      runEditorScript(setPaperTintScript(color, strength ?? 0.45));
    },
    [runEditorScript],
  );

  const deleteCurrentTableRowOrCol = useCallback(
    (mode: "row" | "col") => {
      const script = `
        (function(){
          try {
            var sel = document.getSelection && document.getSelection();
            if (!sel || sel.rangeCount === 0) return;
            var cell = sel.anchorNode;
            while (cell && cell.nodeName !== "TD" && cell.nodeName !== "TH") {
              cell = cell.parentNode;
            }
            if (!cell) return;
            var tr = cell.parentNode;
            var table = tr && tr.closest && tr.closest("table");
            if (!table) return;
            var mode = ${JSON.stringify(mode)};
            if (mode === "row") {
              var rows = table.querySelectorAll("tr");
              if (rows.length <= 1) {
                table.parentNode && table.parentNode.removeChild(table);
              } else {
                tr.parentNode.removeChild(tr);
              }
            } else {
              var idx = -1;
              for (var i = 0; i < tr.children.length; i++) {
                if (tr.children[i] === cell) { idx = i; break; }
              }
              if (idx === -1) return;
              var trs = table.querySelectorAll("tr");
              if (trs[0] && trs[0].children.length <= 1) {
                table.parentNode && table.parentNode.removeChild(table);
              } else {
                for (var r = 0; r < trs.length; r++) {
                  if (trs[r].children[idx]) trs[r].removeChild(trs[r].children[idx]);
                }
              }
            }
            var editable = document.querySelector("[contenteditable=true]") || document.body;
            editable && editable.dispatchEvent(new Event("input", { bubbles: true }));
          } catch (e) {}
        })();
      `;
      if (isWeb) {
        (webEditorRef.current as any)?.injectJavascript?.(script);
        // WebEditor doesn't have injectJavascript — execute directly against
        // the DOM instead. The script is the same body but non-string.
        try {
          new Function(script)();
        } catch {}
        return;
      }
      try {
        (editorRef.current as any)?.injectJavascript?.(script);
      } catch {}
    },
    [isWeb],
  );

  // Add N rows or columns to the <table> containing the caret. Runs a small
  // JS bridge inside the editor's WebView so we don't have to round-trip the
  // whole HTML on every tap. On web the same script runs against the
  // content-editable div.
  const extendCurrentTable = useCallback(
    (mode: "rows" | "cols", n: number) => {
      const clampedN = Math.max(1, Math.min(20, Math.round(n)));
      const script = `
        (function(){
          try {
            var sel = document.getSelection && document.getSelection();
            if (!sel || sel.rangeCount === 0) return;
            var node = sel.anchorNode;
            while (node && node.nodeName !== "TABLE") node = node.parentNode;
            if (!node) return;
            var mode = ${JSON.stringify(mode)};
            var n = ${clampedN};
            if (mode === "rows") {
              var rows = node.querySelectorAll("tr");
              var last = rows[rows.length - 1];
              if (!last) return;
              var cols = last.children.length;
              for (var i = 0; i < n; i++) {
                var tr = document.createElement("tr");
                for (var j = 0; j < cols; j++) {
                  var td = document.createElement("td");
                  td.innerHTML = "&nbsp;";
                  tr.appendChild(td);
                }
                node.appendChild(tr);
              }
            } else {
              var trs = node.querySelectorAll("tr");
              for (var r = 0; r < trs.length; r++) {
                for (var k = 0; k < n; k++) {
                  var newCell = document.createElement(
                    r === 0 && trs[0].firstElementChild && trs[0].firstElementChild.nodeName === "TH" ? "th" : "td"
                  );
                  newCell.innerHTML = "&nbsp;";
                  trs[r].appendChild(newCell);
                }
              }
            }
            // Notify the outer app to persist the new HTML.
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: "table-extended" }));
            }
            // Fire an input event so the RTE state syncs.
            var editable = document.querySelector("[contenteditable=true]") || document.body;
            editable && editable.dispatchEvent(new Event("input", { bubbles: true }));
          } catch (e) {}
        })();
      `;
      if (isWeb) {
        (webEditorRef.current as any)?.injectJavascript?.(script);
        return;
      }
      try {
        (editorRef.current as any)?.injectJavascript?.(script);
      } catch {}
    },
    [isWeb],
  );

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

  // Script that re-skins the editor surface with a given font family.
  // We call this both from the font picker (writer action) AND from
  // the initial document-load effect (so a Resume opened with
  // "Fjalla One" at step 3 actually RENDERS in Fjalla One — the
  // `initialCss` useMemo bakes the family at first render but has
  // `[]` deps so it never re-runs when the loaded doc arrives with a
  // different family).
  const applyFontToSurface = useCallback(
    (family: string, size: number) => {
      // Writer-uploaded Carpet fonts: inject a `@font-face` rule
      // pointing at the local file URI. Everything else falls through
      // to Google Fonts.
      const custom = customFonts.find((f) => f.family === family);
      const url = custom ? "" : googleFontCssUrl(family);
      const customUriJson = custom ? JSON.stringify(custom.uri) : "null";
      const script = `(() => {
        try {
          document.querySelectorAll('link[data-freetype]').forEach(e => e.remove());
          document.querySelectorAll('style[data-freetype]').forEach(e => e.remove());
          var customUri = ${customUriJson};
          if (customUri) {
            var s = document.createElement('style');
            s.setAttribute('data-freetype', '1');
            s.textContent =
              '@font-face { font-family: "' + ${JSON.stringify(family)} +
              '"; src: url("' + customUri + '") format("truetype"), ' +
              'url("' + customUri + '") format("opentype"); ' +
              'font-display: swap; }';
            document.head.appendChild(s);
          } else {
            var l = document.createElement('link');
            l.rel = 'stylesheet';
            l.setAttribute('data-freetype', '1');
            l.href = ${JSON.stringify(url)};
            document.head.appendChild(l);
          }
          document.body.style.fontFamily = ${JSON.stringify(`"${family}", -apple-system, Georgia, serif`)};
          document.body.style.fontSize = ${JSON.stringify(`${size}px`)};
          true;
        } catch (e) { console.log(e); }
      })();`;
      try {
        if (isWeb) {
          webEditorRef.current?.runScript?.(script);
        } else {
          editorRef.current?.injectJavascript?.(script);
        }
      } catch {
        // Non-fatal — the WebView may not be mounted yet. The load
        // effect calls this on a settle timer, so the second attempt
        // from any later font change still works.
      }
    },
    [isWeb, customFonts],
  );

  const onPickFont = async (family: string) => {
    setFontFamily(family);
    setShowFontPicker(false);
    applyFontToSurface(family, fontSize);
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
      return { ok: false, reason: t("editor.guards.needTitle") };
    const plain = htmlToText(latestHtml.current || "").trim();
    if (plain.length < 4)
      return { ok: false, reason: t("editor.guards.needContent") };
    return { ok: true };
  };

  const guardExportOrPrint = (action: string): boolean => {
    const g = canExportOrPrint();
    if (g.ok) return true;
    Alert.alert(t("editor.guards.cantAction", { action }), g.reason || t("editor.guards.fallback"));
    return false;
  };

  const runExport = async (
    format: ExportFormat,
    mode: "save" | "export",
  ) => {
    setShowMore(false);
    setShowFileOps(false);
    // RTF is Studio-tier.
    if (format === "rtf" && !ent.has("rtf")) {
      setShowPaywall(true);
      return;
    }
    const guardLabel = mode === "save"
      ? t("editor.guards.action.save", { format: format.toUpperCase() })
      : t("editor.guards.action.export", { format: format.toUpperCase() });
    if (!guardExportOrPrint(guardLabel)) return;
    try {
      // Flush pending save before export.
      if (saveTimer.current) clearTimeout(saveTimer.current);
      const uri = await exportDocument({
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
      // Record the recent destination so the FileOpsDropdown Recent
      // strip surfaces this one-tap shortcut next time.
      try {
        await recordRecentExport(format as RecentFileFormat, mode);
      } catch {
        // Non-fatal; the toast still fires below.
      }
      // Surface the file path so the writer knows where it landed on
      // this device. We show the file name only — the full URI is
      // long and OS-specific (file:///data/user/0/...).
      const niceName = (uri.split("/").pop() ?? uri).split("?")[0];
      setToastMsg(
        mode === "save"
          ? t("editor.toasts.saved", { file: niceName })
          : t("editor.toasts.exported", { file: niceName }),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("editor.alerts.tryAgain");
      Alert.alert(
        mode === "save" ? t("editor.alerts.saveFailed") : t("editor.alerts.exportFailed"),
        msg,
      );
      // Alert.alert is a no-op on web — surface the same message via
      // the toast so the writer isn't left wondering.
      if (Platform.OS === "web") {
        setToastMsg(
          mode === "save"
            ? t("editor.alerts.saveFailedWithMsg", { msg: msg.slice(0, 80) })
            : t("editor.alerts.exportFailedWithMsg", { msg: msg.slice(0, 80) }),
        );
      }
    }
  };

  // The legacy MoreOptionsModal still calls `onExport(format)` from
  // its own rows. Treat those as "export" mode (share-sheet flavoured).
  const onExport = (format: ExportFormat) => runExport(format, "export");

  // "Save as" vs "Export" from the new FileOpsDropdown route through
  // the same `runExport` with distinct `mode` tags. The mode tag is
  // what populates the Recent chip strip.
  const onSaveAsFormat = (format: FileFormat) =>
    runExport(format as ExportFormat, "save");
  const onExportFormat = (format: FileFormat) =>
    runExport(format as ExportFormat, "export");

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
      Alert.alert(t("editor.alerts.printFailed"), e instanceof Error ? e.message : t("editor.alerts.tryAgain"));
    }
  };

  const openSaveAs = () => {
    setSaveAsTitle(t("editor.alerts.saveAsCopyPrefix", { title }).slice(0, 120));
    setShowMore(false);
    setShowSaveAs(true);
  };

  const duplicateMutation = useMutation({
    mutationFn: (newTitle: string) => api.duplicateDocument(id as string, newTitle),
    onSuccess: async (created) => {
      await qc.invalidateQueries({ queryKey: ["documents"] });
      setShowSaveAs(false);
      router.replace(`/editor/${created.id}`);
    },
    onError: (e: Error) => {
      Alert.alert(t("editor.alerts.saveAsFailed"), e.message || t("editor.alerts.tryAgain"));
    },
  });

  const onSaveAsConfirm = () => {
    const clean = saveAsTitle.trim().slice(0, 120);
    if (!clean) {
      Alert.alert(t("editor.alerts.titleRequired"), t("editor.alerts.titleRequiredBody"));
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
    mutationFn: () => api.deleteDocument(id as string),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["documents"] });
      router.back();
    },
    onError: (e: Error) => {
      Alert.alert(t("editor.alerts.deleteFailed"), e.message || t("editor.alerts.tryAgain"));
    },
  });

  const onDelete = () => {
    setShowMore(false);
    Alert.alert(
      t("editor.alerts.deleteTitle"),
      t("editor.alerts.deleteBody", { title }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("common.delete"), style: "destructive", onPress: () => deleteMutation.mutate() },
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
      const raw = await new File(asset.uri).text();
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
      Alert.alert(t("editor.alerts.templateImported"), t("editor.alerts.templateImportedBody", { name: asset.name }));
    } catch (e) {
      Alert.alert(
        t("editor.alerts.importFailed"),
        e instanceof Error ? e.message : t("editor.alerts.importFailedBody"),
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

  const buildCoverHtml = (coverT: string, sub: string, author: string): string => {
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `
<section style="min-height:90vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:64px 48px;page-break-after:always;">
  <h1 style="font-size:2.4em;letter-spacing:-0.5px;margin:0 0 12px 0;">${esc(coverT)}</h1>
  ${sub ? `<p style="font-size:1.15em;color:#4D4B46;margin:0 0 40px 0;font-style:italic;">${esc(sub)}</p>` : ""}
  ${author ? `<p style="font-size:0.95em;color:#4D4B46;margin-top:auto;letter-spacing:2px;text-transform:uppercase;">${esc(author)}</p>` : ""}
</section>
<div style="page-break-before:always;"></div>
`;
  };

  const onCoverConfirm = () => {
    if (!coverTitle.trim()) {
      Alert.alert(t("editor.alerts.coverTitleRequired"), t("editor.alerts.coverTitleRequiredBody"));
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
    Alert.alert(t("editor.alerts.coverAdded"), t("editor.alerts.coverAddedBody"));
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
      Alert.alert(t("editor.alerts.nothingToReplace"), t("editor.alerts.nothingToReplaceBody"));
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
    Alert.alert(
      t("editor.alerts.replacedTitle"),
      count === 1
        ? t("editor.alerts.replacedBodyOne", { count })
        : t("editor.alerts.replacedBodyMany", { count }),
    );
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

  // ---------- Doc-state legend chip ----------
  // Injects (or updates) a small non-printing badge at the very top
  // of the editor body that summarises how this document is paginated
  // — orientation, page size, page-number style and location. A
  // writer glancing at the top of the doc can see "Portrait · Letter
  // · Numbered 1 2 3 (bottom-centre)" without hunting through menus.
  //
  // The chip is keyed with `data-mee-legend` so we can remove or
  // replace it on prefs change without touching the writer's actual
  // content. It carries `contenteditable="false"` so the caret never
  // lands inside it.
  const applyDocLegend = useCallback(() => {
    if (!doc) return;
    const orientation = readDocOrientation(doc.content_html || "");
    const parts: { label: string; value: string }[] = [
      {
        label: "Orientation",
        value: orientation === "landscape" ? "Landscape" : "Portrait",
      },
      { label: "Page", value: prefs.pageSize },
    ];
    if (prefs.pageNumbers) {
      const where = PAGE_NUM_LOCATION_LABEL[prefs.pageNumLocation] ?? "";
      parts.push({
        label: "Numbered",
        value: `1 2 3 · ${where}`.trim(),
      });
    } else {
      parts.push({ label: "Numbering", value: "Off" });
    }
    const pillsHtml = parts
      .map(
        (p) =>
          `<span class="mee-legend-label">${p.label}</span>` +
          `<span class="mee-legend-pill">${p.value}</span>`,
      )
      .join("");
    const legendHtml =
      `<div class="mee-doc-legend" contenteditable="false">${pillsHtml}</div>`;
    const script = `(() => {
      try {
        var body = document.body;
        if (!body) return;
        var old = body.querySelector('.mee-doc-legend');
        if (old && old.parentNode === body) body.removeChild(old);
        var tmp = document.createElement('div');
        tmp.innerHTML = ${JSON.stringify(legendHtml)};
        var chip = tmp.firstChild;
        if (chip) body.insertBefore(chip, body.firstChild);
      } catch (e) { /* non-fatal */ }
      true;
    })();`;
    try {
      editorRef.current?.injectJavascript?.(script);
    } catch {
      /* web preview — handled by useEffect below */
    }
  }, [doc, prefs.pageSize, prefs.pageNumbers, prefs.pageNumLocation]);

  // Keep the legend in sync with the doc load and any pref changes.
  useEffect(() => {
    if (!doc) return;
    const h = setTimeout(applyDocLegend, 450);
    return () => clearTimeout(h);
  }, [doc, applyDocLegend]);

  // Inserts a real DOM sibling "— page break —" marker after every
  // element with page-break-after:always in its inline style, AND
  // auto-paginates long bodies by inserting markers every "page worth"
  // of pixels (based on the writer's chosen page size). Delegates to
  // the editor-paginator module for the DOM-walking algorithm —
  // see /src/lib/editor-paginator for the full logic including
  // Publisher V5 section/header/footnote/density handling.
  const applyPageBreakMarkers = useCallback(() => {
    if (!doc) return;
    const pageHeight = PAGE_HEIGHT_FOR_SIZE[prefs.pageSize] ?? 912;
    const pageWidth = PAGE_WIDTH_FOR_SIZE[prefs.pageSize] ?? 816;
    const script = buildPaginatorScript({
      pageHeight,
      pageWidth,
      widthLock: prefs.pageWidthLock,
    });
    try {
      editorRef.current?.injectJavascript?.(script);
    } catch { /* non-fatal */ }
  }, [doc, prefs.pageSize, prefs.pageWidthLock]);

  // Cross-platform helper: inject a JS snippet into whichever editor
  // is mounted. The native pell WebView exposes `injectJavascript`
  // while our web contentEditable wrapper exposes `runScript`. All
  // the eScribe / paginator / tap-bridge consumers go through this
  // so behavior stays identical across platforms.
  const injectEditorScript = useCallback(
    (script: string) => {
      try {
        if (isWeb) webEditorRef.current?.runScript?.(script);
        else editorRef.current?.injectJavascript?.(script);
      } catch {
        /* non-fatal */
      }
    },
    [isWeb],
  );

  // Remove the active running-header pill from the WebView DOM in a
  // single pass. Falls back to a no-op when the pill has already
  // vanished (writer edited it away while the chip was still showing).
  const clearActiveHeader = useCallback(
    (pillId: string) => {
      const script = `(() => {
        try {
          var el = document.querySelector('[data-mee-pill-id="${pillId}"]');
          if (el && el.parentNode) el.parentNode.removeChild(el);
          document.body.dispatchEvent(new Event('input', { bubbles: true }));
        } catch (e) {}
        true;
      })();`;
      injectEditorScript(script);
      setTimeout(() => applyPageBreakMarkers(), 160);
    },
    [injectEditorScript, applyPageBreakMarkers],
  );

  // Insert a Section pill + fresh H1 in one tap. Section numbering
  // style is inherited from the latest section pill in the doc so a
  // "body" writer keeps decimal numbering; a "front matter" writer
  // keeps roman. Falls back to decimal for empty docs.
  const handleInsertNewChapter = useCallback(() => {
    const numMatch = Array.from(
      htmlSnapshot.matchAll(/data-mee-numbering="([^"]+)"/gi),
    ).pop();
    const numbering = (numMatch?.[1] ?? "1") as
      | "1"
      | "i"
      | "I"
      | "a"
      | "A";
    const h1s = htmlSnapshot.match(/<h1\b/gi)?.length ?? 0;
    const chapterTitle = `Chapter ${h1s + 1}`;
    const sectionHtml =
      `<p>${renderSectionMarker({
        numbering,
        reset: false,
        title: chapterTitle,
      })}</p>` +
      `<h1>${chapterTitle}</h1>` +
      `<p><br></p>`;
    insertHtmlAtCaret(sectionHtml);
    setTimeout(() => applyPageBreakMarkers(), 160);
  }, [htmlSnapshot, insertHtmlAtCaret, applyPageBreakMarkers]);

  useEffect(() => {
    if (!doc) return;
    const h = setTimeout(applyPageBreakMarkers, 500);
    return () => clearTimeout(h);
  }, [doc, applyPageBreakMarkers]);

  // Latch the paginator into a ref so scheduleSave (declared earlier
  // in the component body) can trigger it after each autosave.
  useEffect(() => {
    repaginateRef.current = applyPageBreakMarkers;
  }, [applyPageBreakMarkers]);

  // ---------- Per-doc density override ----------
  // Switches this document's density between Compact / Comfortable /
  // Roomy by rescaling every font-size in the current HTML at the
  // RATIO of the new scale to the current scale. That way repeated
  // toggles compose cleanly instead of compounding: comfortable (1.0)
  // → roomy (1.1) → compact (0.9) ends at 0.9× the original, not at
  // 0.9 × 1.1 × 1.0 = 0.99×.
  const handleDensityChange = useCallback(
    (next: Density) => {
      if (next === prefs.density) return;
      const currentScale = DENSITY_SCALE[prefs.density] ?? 1;
      const nextScale = DENSITY_SCALE[next] ?? 1;
      const ratio = nextScale / currentScale;
      // Persist the new density choice for future doc creations too.
      prefs.setDensity(next);
      if (ratio === 1 || !latestHtml.current) return;
      const rescaled = scaleHtmlFontSizes(latestHtml.current, ratio);
      latestHtml.current = rescaled;
      if (isWeb) webEditorRef.current?.setContentHTML?.(rescaled);
      else editorRef.current?.setContentHTML?.(rescaled);
      const plain = htmlToText(rescaled);
      setCharCount(plain.length);
      setWordCount(plain.trim() ? plain.trim().split(/\s+/).length : 0);
      scheduleSave({ content_html: rescaled, content_text: plain });
      // Nudge the reading theme + legend after the HTML swap so the
      // injected styles still apply on the fresh DOM.
      setTimeout(() => {
        applyReadingTheme(readingTheme);
        applyDocLegend();
        applyPageBreakMarkers();
      }, 250);
    },
    [prefs, isWeb, scheduleSave, applyReadingTheme, readingTheme, applyDocLegend, applyPageBreakMarkers],
  );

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
      const content = await new File(asset.uri).text();
      setImportText(content);
    } catch (e) {
      Alert.alert(t("editor.alerts.importFailed"), e instanceof Error ? e.message : t("editor.alerts.couldNotOpenFile"));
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
        /* Scroll-pad: half a viewport of cross-hatched runway below
           the written content so the keyboard can rise without
           hiding the last line. The ::after pseudo-element is the
           visible marker; the real scroll height comes from the
           padding-bottom reserved on the body. */
        padding-bottom: 55vh;
      }
      body::after {
        content: "— SCROLL RUNWAY · KEYBOARD ROOM —";
        display: block;
        margin: 32px -4px 0;
        padding: 36px 20px;
        min-height: 48vh;
        text-align: center;
        font-family: -apple-system, system-ui, sans-serif;
        font-size: 10px;
        letter-spacing: 2px;
        font-weight: 800;
        color: rgba(0,0,0,0.32);
        background:
          repeating-linear-gradient(
            45deg,
            transparent 0,
            transparent 12px,
            rgba(0,0,0,0.045) 12px,
            rgba(0,0,0,0.045) 13px
          );
        border-top: 1px dashed rgba(0,0,0,0.18);
        pointer-events: none;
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

      /* Cover sections — DON'T cap them to a full screen; let them
         shrink to their actual content height so the body doesn't
         get pushed into dead space. The old 100vh (full viewport) is
         neutralised; the natural padding + content height is what you
         see in the editor. Print/export still honour page-break-after
         for a real page break. */
      section.mee-cover,
      section.mee-cover-frame,
      section.mee-cover-option {
        min-height: 0 !important;
      }

      /* Pagination visuals (page break dividers, width lock, running
         header, per-page footnote blocks, density scopes, legend chip)
         live in the editor-paginator module so they can evolve
         without touching this file. */
      ${PAGINATOR_CSS}
    `,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [], // Only apply once at mount; live changes go via injectJavascript above.
  );

  // Memoised toggle list for the More menu (VIEW section). Declared BEFORE
  // the early-return below so React's hook-order stays stable between the
  // loading render and the loaded render.
  const moreToggles = useMemo<readonly MoreOptionsToggle[]>(
    () => [
      { key: "word", label: t("editor.moreMenu.wordCount"), hint: t("editor.moreMenu.wordCountHint"), value: showWordCount, set: setShowWordCount },
      { key: "toolbar", label: t("editor.moreMenu.toolbar"), hint: t("editor.moreMenu.toolbarHint"), value: showToolbar, set: setShowToolbar },
      { key: "font", label: t("editor.moreMenu.fontPill"), hint: t("editor.moreMenu.fontPillHint"), value: showFontSelectorPill, set: setShowFontSelectorPill },
      { key: "guides", label: t("editor.moreMenu.guides"), hint: t("editor.moreMenu.guidesHint"), value: showGuides, set: setShowGuides },
      {
        key: "width-lock",
        label: "Page width lock",
        hint:
          "Clamp the editor to the physical page width so lines wrap exactly as they will in print.",
        value: prefs.pageWidthLock,
        set: prefs.setPageWidthLock,
      },
    ],
    [t, showWordCount, showToolbar, showFontSelectorPill, showGuides, prefs.pageWidthLock, prefs.setPageWidthLock],
  );

  if (isLoading || !doc) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  const savedLabel = (() => {
    if (saving) return t("editor.saveStatus.saving");
    if (!lastSavedAt) return t("editor.saveStatus.allSaved");
    const secs = Math.max(0, Math.floor((now - lastSavedAt.getTime()) / 1000));
    if (secs < 5) return t("editor.saveStatus.justNow");
    if (secs < 60) return t("editor.saveStatus.secondsAgo", { secs });
    const mins = Math.floor(secs / 60);
    if (mins < 60) return t("editor.saveStatus.minutesAgo", { mins });
    return t("editor.saveStatus.at", { time: lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
  })();

  // Title validation — flag OS-reserved characters that break file export
  const titleInvalidChars = title.match(/[<>:"/\\|?*]/g);
  const titleTooLong = title.length > 120;

  return (
    <View style={[styles.container, { backgroundColor: appBg, paddingTop: insets.top }]}>
      {/* Transient toast — surfaces the file path after Save-as / Export. */}
      <Toast
        message={toastMsg}
        onDismiss={() => setToastMsg(null)}
        topInset={insets.top}
      />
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
          placeholder={t("editor.titlePlaceholder")}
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
          onPress={() => setShowFileOps(true)}
          hitSlop={12}
          style={styles.iconBtn}
          testID="editor-more"
          accessibilityLabel={t("editor.fileMenuAccessibility")}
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
            {/* eScribe Tools shortcut — always available so writers
                can drop section breaks, running headers and footnotes
                without diving into the overflow menu. */}
            <TouchableOpacity
              onPress={() => setShowPublisherTools(true)}
              style={styles.cmdPill}
              testID="editor-escribe-pill"
              accessibilityLabel="eScribe Tools"
            >
              <Feather name="menu" size={12} color={colors.onBrandTertiary} />
              <Text style={styles.cmdPillText}>eScribe</Text>
            </TouchableOpacity>
            {/* New chapter shortcut — drops a Section pill with roman
                numbering reset to 1 (matches "body resets to 1" habit)
                plus a fresh H1 the writer can immediately overwrite. */}
            <TouchableOpacity
              onPress={handleInsertNewChapter}
              style={styles.cmdPill}
              testID="editor-new-chapter-pill"
              accessibilityLabel="Insert new chapter"
            >
              <Feather name="plus" size={12} color={colors.onBrandTertiary} />
              <Text style={styles.cmdPillText}>Chapter</Text>
            </TouchableOpacity>
            {/* Active running-header override chip — shown ONLY when a
                writer-defined header pill is in effect. One tap clears
                it, restoring the paginator's chapter-autofill behaviour. */}
            {activeHeader && activeHeader.text ? (
              <TouchableOpacity
                onPress={() => clearActiveHeader(activeHeader.pillId)}
                style={[styles.cmdPill, styles.cmdPillHeader]}
                testID="editor-active-header-chip"
                accessibilityLabel={`Running header: ${activeHeader.text}. Tap to clear.`}
              >
                <Feather name="menu" size={12} color={colors.onBrandPrimary} />
                <Text style={styles.cmdPillHeaderText} numberOfLines={1}>
                  {activeHeader.text}
                </Text>
                <Feather name="x" size={11} color={colors.onBrandPrimary} />
              </TouchableOpacity>
            ) : null}
            {prefs.pageRotation ? (
              <TouchableOpacity
                onPress={() => setShowRotationMenu(true)}
                style={styles.cmdPill}
                testID="editor-rotation-pill"
              >
                <Feather name="rotate-cw" size={12} color={colors.onBrandTertiary} />
                <Text style={styles.cmdPillText}>{t("editor.pills.rotation")}</Text>
              </TouchableOpacity>
            ) : null}
            {prefs.pageNumbers ? (
              <TouchableOpacity
                onPress={() => setShowNumberingMenu(true)}
                style={styles.cmdPill}
                testID="editor-numbering-pill"
              >
                <Feather name="hash" size={12} color={colors.onBrandTertiary} />
                <Text style={styles.cmdPillText}>{t("editor.pills.numbering")}</Text>
              </TouchableOpacity>
            ) : null}
            {showWordCount ? (
              <Text style={styles.subBarMeta}>
                {t("editor.stats", { words: wordCount, chars: charCount })}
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
                  ? t("editor.titleWarnTrim")
                  : titleInvalidChars!.length > 1
                    ? t("editor.titleWarnInvalidMany", { chars: titleInvalidChars!.join(" ") })
                    : t("editor.titleWarnInvalidOne", { chars: titleInvalidChars!.join(" ") })}
              </Text>
            </View>
          ) : null}
        </>
      ) : null}

      {/* Section jump strip — horizontal list of every eScribe
          section pill in the doc. Tap a chip to scroll the editor
          to that pill. Renders nothing when the doc has no sections. */}
      {!READING_THEMES[readingTheme].hideChrome ? (
        <SectionJumpList
          html={htmlSnapshot}
          onJump={(pillId) => {
            injectEditorScript(buildScrollToPillScript(pillId));
          }}
          onOpenOutline={() => setShowOutline(true)}
        />
      ) : null}

      {showFindReplace && !READING_THEMES[readingTheme].hideChrome ? (
        <View style={styles.findBar} testID="editor-find-bar">
          <TextInput
            value={findText}
            onChangeText={setFindText}
            placeholder={t("editor.find.findPlaceholder")}
            placeholderTextColor={colors.muted}
            style={styles.findInput}
            autoCorrect={false}
            testID="editor-find-input"
          />
          <TextInput
            value={replaceText}
            onChangeText={setReplaceText}
            placeholder={t("editor.find.replacePlaceholder")}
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
            {findText
              ? findMatchCount === 1
                ? t("editor.find.matchSingle", { count: findMatchCount })
                : t("editor.find.matchMany", { count: findMatchCount })
              : ""}
          </Text>
          <TouchableOpacity style={styles.findBtn} onPress={onReplaceAll} testID="editor-find-replace-all">
            <Text style={styles.findBtnText}>{t("editor.find.replaceAll")}</Text>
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
        <PlannerControls
          html={latestHtml.current}
          baseTitle={title}
          onOpenComposer={(tab) => {
            setComposerTab(tab);
            setComposerVisible(true);
          }}
          onSetHtml={(next) => {
            latestHtml.current = next;
            if (isWeb) webEditorRef.current?.setContentHTML(next);
            else editorRef.current?.setContentHTML(next);
            const text = htmlToText(next);
            scheduleSave({ content_html: next, content_text: text });
          }}
          onRecreateForwards={async (copies) => {
            try {
              const created = [];
              for (const c of copies) {
                const d = await api.createDocument({
                  title: c.title,
                  content_html: c.html,
                  content_text: htmlToText(c.html),
                  font_family: prefs.fontFamily,
                  font_size: prefs.fontSize,
                });
                created.push(d);
              }
              await qc.invalidateQueries({ queryKey: ["documents"] });
              const createdLabel = created.length === 1
                ? t("editor.alerts.plannersCreatedOne", { count: created.length })
                : t("editor.alerts.plannersCreatedMany", { count: created.length });
              Alert.alert(
                createdLabel,
                t("editor.alerts.plannersCreatedBody"),
              );
            } catch (e: any) {
              Alert.alert(
                t("editor.alerts.plannersFailed"),
                e?.message ?? t("editor.alerts.plannersFailedBody"),
              );
            }
          }}
        />
        <PlannerComposerModal
          visible={composerVisible}
          onClose={() => setComposerVisible(false)}
          initialTab={composerTab}
          html={latestHtml.current}
          onInsertText={(text) => {
            // Escape into safe HTML so ampersands / brackets survive.
            const safe = text
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;");
            insertHtmlAtCaret(safe);
          }}
        />
        <View style={{ flex: 1, position: "relative" }}>
          <ScrollView
            style={[styles.editorScroll, { backgroundColor: READING_THEMES[readingTheme].bg }]}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.editorScrollContent}
            testID="editor-scroll"
            markers={headingMarkers}
          >
            <GestureDetector gesture={pinchGesture}>
              <Animated.View
                style={[styles.editorPaper, paperAnimatedStyle]}
                testID="editor-paper"
                collapsable={false}
              >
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
                        {t("editor.webNotice")}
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
                      placeholder={t("editor.placeholderStartWriting")}
                    />
                  </>
                ) : (
                  <RichEditor
                    ref={editorRef}
                    initialContentHTML={doc.content_html || ""}
                    onChange={onEditorChange}
                    placeholder={t("editor.placeholderStartWriting")}
                    // IMPORTANT: useContainer MUST be true so pell-rich-editor
                    // auto-grows its WebView height as content expands. With
                    // useContainer=false the WebView stays clamped to
                    // `initialHeight` forever (480 px) because the library
                    // only runs `setState({height})` when useContainer is
                    // true — long docs on a tablet appeared cut off below
                    // the first page. See
                    // node_modules/react-native-pell-rich-editor/src/RichEditor.js:229.
                    useContainer={true}
                    initialHeight={480}
                    editorInitializedCallback={() => {
                      // Install the long-press "delete row / column" affordance
                      // once the editor's WebView is fully mounted. Idempotent, so
                      // rebinding on hot-reload is safe.
                      try {
                        editorRef.current?.injectJavascript?.(tableCellDeleteScript);
                      } catch {}
                      // Install the eScribe pill tap-to-edit bridge so
                      // writers can tap any pill to re-open its editor.
                      try {
                        editorRef.current?.injectJavascript?.(TAP_BRIDGE_SCRIPT);
                      } catch {}
                    }}
                    editorStyle={{
                      backgroundColor: "#FDFCF8",
                      color: "#1C1C1A",
                      placeholderColor: "#827F76",
                      contentCSSText: initialCss,
                    }}
                    style={styles.richEditor}
                  />
                )}
              </Animated.View>
            </GestureDetector>
          </ScrollView>

          {/* Left-rail selection formatter (font + size + import on selected text) */}
          <SelectionFormatter
            currentFamily={fontFamily}
            extraFonts={customFonts.map((f) => f.family)}
            onApplyFamily={applyFamilyToSelection}
            onApplySize={applySizeToSelection}
            onClearSize={clearSelectionSize}
            onImportTemplate={importTemplateAt}
            onImportHtml={importRawHtmlAt}
            onApplyPaperTint={applyPaperTint}
          />

          {/* Zoom indicator — only visible once the paper has been scaled */}
          {pageScale !== 1 ? (
            <TouchableOpacity
              style={styles.zoomPill}
              onPress={resetZoom}
              testID="editor-zoom-reset"
              accessibilityLabel={t("editor.resetZoomAccessibility")}
            >
              <Feather name="maximize-2" size={12} color={colors.onBrandPrimary} />
              <Text style={styles.zoomPillText}>{Math.round(pageScale * 100)}%</Text>
              <Text style={styles.zoomPillHint}>{t("editor.resetZoom")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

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
                <Text style={styles.tableBtnText}>{t("editor.toolbar.table")}</Text>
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

      <TableModal
        visible={showTableModal}
        onClose={() => setShowTableModal(false)}
        onPickSize={insertTable}
        onExtend={extendCurrentTable}
        onDeleteCurrent={deleteCurrentTableRowOrCol}
      />

      <FileOpsDropdown
        visible={showFileOps}
        onClose={() => setShowFileOps(false)}
        topInset={insets.top}
        hasRtf={ent.has("rtf")}
        onSaveAs={onSaveAsFormat}
        onExport={onExportFormat}
        onPrint={onPrint}
        onMoreTools={() => {
          // Close the FileOps dropdown and queue up More options via
          // the pendingMore state. The useEffect above opens the
          // second modal once the first has truly unmounted — the
          // only reliable way on Android to avoid a silent-fail.
          setPendingMore(true);
          setShowFileOps(false);
        }}
      />

      <MoreOptionsModal
        visible={showMore}
        onClose={() => setShowMore(false)}
        toggles={moreToggles}
        density={prefs.density}
        onDensityChange={handleDensityChange}
        onPublisherTools={() => {
          setShowMore(false);
          // Give the sheet a tick to unmount before mounting the next
          // modal — same race workaround we use for MoreOptions.
          setTimeout(() => setShowPublisherTools(true), 180);
        }}
        onInsertPageBreak={() => {
          setShowMore(false);
          // Insert an empty div with page-break-after at the current
          // caret. The paginator will pick it up (Pass 1 explicit
          // breaks) and the print engine honours it for real paper too.
          const html =
            '<div style="page-break-after:always;border-top:1px dashed #C7BFAE;margin:1em 0;"></div><p><br/></p>';
          try {
            if (isWeb) webEditorRef.current?.insertHTML?.(html);
            else editorRef.current?.insertHTML?.(html);
          } catch { /* non-fatal */ }
          // Re-run the paginator so the new break shows immediately
          // instead of waiting for the next autosave tick.
          setTimeout(() => applyPageBreakMarkers(), 120);
        }}
        hasFindReplace={ent.has("snippet_presets")}
        hasUserTemplates={ent.has("user_templates")}
        hasDocxImport={ent.has("docx_import")}
        hasHandwritingRaw={ent.has("handwriting_raw")}
        hasHandwritingPolished={ent.has("handwriting")}
        onFindReplace={() => {
          if (!ent.has("snippet_presets")) {
            setShowMore(false);
            setShowPaywall(true);
            return;
          }
          setShowMore(false);
          setShowFindReplace(true);
        }}
        onSpellcheck={() => {
          setShowMore(false);
          setShowSpellcheck(true);
        }}
        onInsertLogo={photoInsert.pickAndInsertLogo}
        onHandwriting={() => {
          if (!ent.has("handwriting_raw")) {
            setShowMore(false);
            setShowPaywall(true);
            return;
          }
          setShowMore(false);
          setShowHandwriting(true);
        }}
        onPrint={onPrint}
        onSaveAs={openSaveAs}
        onInsertImage={photoInsert.pickAndInsertImage}
        onCreateCover={openCreateCover}
        onImportTemplate={onImportTemplate}
        onVersionHistory={() => {
          setShowMore(false);
          setShowVersionHistory(true);
        }}
        onSaveAsTemplate={() => {
          if (!ent.has("user_templates")) {
            setShowMore(false);
            setShowPaywall(true);
            return;
          }
          setShowMore(false);
          setShowSaveAsTemplate(true);
        }}
        onImportAsTemplate={async () => {
          if (!ent.has("user_templates")) {
            setShowMore(false);
            setShowPaywall(true);
            return;
          }
          setShowMore(false);
          const allowDocx = ent.has("docx_import");
          const r = await pickAndParseImportableFile({ allowDocx });
          if (!r.ok) {
            if (r.reason === "cancelled") return;
            if (r.reason === "docx-not-allowed") {
              // Shouldn't happen (we only offer it when allowed), but
              // guard anyway.
              setShowPaywall(true);
              return;
            }
            Alert.alert(
              t("editor.alerts.couldntImport"),
              r.reason === "empty-file"
                ? t("editor.alerts.couldntImportEmpty")
                : r.reason,
            );
            return;
          }
          const words = r.wordCount === 1
            ? t("editor.alerts.importWordsOne", { count: r.wordCount })
            : t("editor.alerts.importWordsMany", { count: r.wordCount });
          const parts = [words];
          if (r.imageCount > 0) {
            parts.push(
              r.imageCount === 1
                ? t("editor.alerts.importImagesOne", { count: r.imageCount })
                : t("editor.alerts.importImagesMany", { count: r.imageCount }),
            );
          }
          if (r.linkCount > 0) {
            parts.push(
              r.linkCount === 1
                ? t("editor.alerts.importLinksOne", { count: r.linkCount })
                : t("editor.alerts.importLinksMany", { count: r.linkCount }),
            );
          }
          const kindLine = r.fromDocx
            ? t("editor.alerts.importKindDocx", { parts: parts.join(" • ") })
            : t("editor.alerts.importKindGeneric", {
                ext: r.originalName.split(".").pop()?.toUpperCase() ?? "TEXT",
                parts: parts.join(" • "),
              });
          Alert.alert(
            t("editor.alerts.importAskTitle", { name: r.name }),
            t("editor.alerts.importAskBody", { kindLine }),
            [
              { text: t("common.cancel"), style: "cancel" },
              {
                text: t("editor.alerts.newDocument"),
                onPress: async () => {
                  try {
                    const doc = await api.createDocument({
                      title: r.name,
                      content_html: r.html,
                      content_text: r.text,
                      font_family: prefs.fontFamily,
                      font_size: prefs.fontSize,
                    });
                    await qc.invalidateQueries({ queryKey: ["documents"] });
                    router.push(`/editor/${doc.id}`);
                  } catch (e: any) {
                    Alert.alert(
                      t("editor.alerts.couldntOpen"),
                      e?.message ?? t("editor.alerts.couldntOpenBody"),
                    );
                  }
                },
              },
              {
                text: t("editor.alerts.saveAsTemplate"),
                onPress: async () => {
                  try {
                    const tpl = await saveDocAsUserTemplate({
                      name: r.name,
                      description: t("editor.alerts.importedFrom", { file: r.originalName }),
                      html: r.html,
                    });
                    Alert.alert(
                      t("editor.alerts.templateSaved"),
                      t("editor.alerts.templateSavedBody", { name: tpl.name }),
                    );
                  } catch (e: any) {
                    Alert.alert(
                      t("editor.alerts.couldntSave"),
                      e?.message ?? t("editor.alerts.couldntSaveBody"),
                    );
                  }
                },
              },
            ],
          );
        }}
        onImportMarkdown={() => {
          setShowMore(false);
          setImportText("");
          setShowImport(true);
        }}
        onShareSnippet={openSnippetComposerGuarded}
        onDelete={onDelete}
        onExport={onExport}
      />

      <CreateCoverModal
        visible={showCover}
        onClose={() => setShowCover(false)}
        onConfirm={onCoverConfirm}
        coverTitle={coverTitle}
        setCoverTitle={setCoverTitle}
        coverSubtitle={coverSubtitle}
        setCoverSubtitle={setCoverSubtitle}
        coverAuthor={coverAuthor}
        setCoverAuthor={setCoverAuthor}
      />

      <SaveAsModal
        visible={showSaveAs}
        onClose={() => setShowSaveAs(false)}
        onConfirm={onSaveAsConfirm}
        isPending={duplicateMutation.isPending}
        saveAsTitle={saveAsTitle}
        setSaveAsTitle={setSaveAsTitle}
      />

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

      <ImportTextModal
        visible={showImport}
        onClose={() => setShowImport(false)}
        importText={importText}
        setImportText={setImportText}
        onPickFile={openFilePicker}
        onImport={handleImportText}
      />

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
      <PublisherToolsModal
        visible={showPublisherTools}
        onClose={() => {
          setShowPublisherTools(false);
          setEditingPill(null);
        }}
        editingPill={editingPill}
        currentHtml={latestHtml.current}
        onInsert={(html, pillId) => {
          if (pillId) {
            // Edit mode — replace the tapped pill in place.
            injectEditorScript(buildReplacePillScript(pillId, html));
          } else {
            insertHtmlAtCaret(html);
          }
          setEditingPill(null);
          // Nudge the paginator so running headers / section resets
          // reflow immediately.
          setTimeout(() => applyPageBreakMarkers(), 180);
        }}
      />
      <FootnotePreviewPopover
        visible={!!fnPreview}
        num={fnPreview?.num ?? ""}
        text={fnPreview?.text ?? ""}
        onClose={() => setFnPreview(null)}
        onEdit={() => {
          if (!fnPreview) return;
          // Switch into full eScribe edit mode for this footnote.
          setEditingPill({
            pillId: fnPreview.pillId,
            cmd: "footnote",
            text: fnPreview.text,
          });
          setFnPreview(null);
          setShowPublisherTools(true);
        }}
        onDelete={() => {
          if (!fnPreview) return;
          const script = `(() => {
            try {
              var el = document.querySelector('[data-mee-pill-id="${fnPreview.pillId}"]');
              if (el && el.parentNode) {
                el.parentNode.removeChild(el);
                document.body.dispatchEvent(new Event('input', { bubbles: true }));
              }
            } catch (e) {}
            true;
          })();`;
          injectEditorScript(script);
          setFnPreview(null);
          setTimeout(() => applyPageBreakMarkers(), 160);
        }}
      />
      <DocOutlinePanel
        visible={showOutline}
        html={htmlSnapshot}
        onClose={() => setShowOutline(false)}
        onJump={(script) => injectEditorScript(script)}
        onReorderSections={(newOrder) => {
          // Rebuild the WebView body to match the writer's new section
          // order; the paginator is re-run on the next tick so page
          // break markers follow the new arrangement.
          injectEditorScript(buildReorderSectionsScript(newOrder));
          setTimeout(() => applyPageBreakMarkers(), 220);
        }}
        onRenameSection={(pillId, newTitle) => {
          // Mutate the section pill's data-mee-title (+ visible label)
          // in-place. The paginator reads the new title on its next
          // sweep so chapter autofill and running headers follow
          // without a round-trip through the eScribe modal.
          injectEditorScript(buildRenameSectionScript(pillId, newTitle));
          setTimeout(() => applyPageBreakMarkers(), 180);
        }}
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
        initialName={title || t("editor.newTemplateName")}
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

