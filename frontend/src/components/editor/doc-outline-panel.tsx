// Slide-in document outline — right-anchored panel listing every
// eScribe section with every H1/H2 inside. Writers can:
//   • Tap a section or heading to jump the editor to that anchor
//   • Tap the section row's caret to collapse / expand its children
//   • Long-press a section row's drag handle to reorder chapters —
//     the editor rebuilds the body in the new order on drop.
//
// Reorder semantics
// -----------------
// A section's "content" is the pill's enclosing block + every block
// up to (but not including) the next section pill's enclosing block.
// The synthetic "Document" bucket (orphan H1/H2 before the first
// section) always stays in position zero and never drags.
//
// Why DraggableFlatList
// ---------------------
// react-native-draggable-flatlist gives us free gesture-handler
// hooks, auto-scrolling and smooth cross-platform drag UX — writing
// an up/down button pair would ship faster but would not survive
// long chapter lists.

import Feather from "@react-native-vector-icons/feather";
import { useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import DraggableFlatList, {
  type RenderItemParams,
} from "react-native-draggable-flatlist";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { makeStyles, spacing, useTheme } from "@/src/theme";

export interface OutlineEntry {
  kind: "section" | "heading";
  level: number;         // 1 for H1, 2 for H2, 0 for sections
  text: string;
  pillId?: string;
  headingTag?: "h1" | "h2";
  headingIndex?: number;
}

export interface OutlineNode {
  // Stable key so DraggableFlatList can track items across reorders.
  key: string;
  header: OutlineEntry;
  children: OutlineEntry[];
}

/**
 * Builds the outline from the raw editor HTML.
 */
export function buildOutline(html: string): OutlineNode[] {
  if (!html) return [];
  const nodes: OutlineNode[] = [];
  let current: OutlineNode | null = null;
  let h1Count = 0;
  let h2Count = 0;
  let synthCount = 0;

  const re =
    /<span[^>]*data-mee-cmd="section"[^>]*>[\s\S]*?<\/span>(?:&nbsp;)?|<h([12])[^>]*>([\s\S]*?)<\/h[12]>/gi;

  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const whole = m[0];
    if (/data-mee-cmd="section"/i.test(whole)) {
      const idMatch = whole.match(/data-mee-pill-id="([^"]+)"/i);
      const titleMatch = whole.match(/data-mee-title="([^"]*)"/i);
      let title = titleMatch ? decode(titleMatch[1]) : "";
      if (!title) {
        const after = html.slice(m.index + m[0].length);
        const stopAt = after.search(/<span[^>]*data-mee-cmd="section"/i);
        const scope = stopAt >= 0 ? after.slice(0, stopAt) : after;
        const hm = scope.match(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i);
        if (hm) title = clean(hm[1]);
      }
      if (!title) title = "Untitled section";
      const pillId = idMatch?.[1];
      current = {
        key: pillId ?? `section-${nodes.length}`,
        header: {
          kind: "section",
          level: 0,
          text: title,
          pillId,
        },
        children: [],
      };
      nodes.push(current);
    } else {
      const tag = (m[1] === "1" ? "h1" : "h2") as "h1" | "h2";
      if (tag === "h1") h1Count += 1;
      else h2Count += 1;
      const heading: OutlineEntry = {
        kind: "heading",
        level: tag === "h1" ? 1 : 2,
        text: clean(m[2]),
        headingTag: tag,
        headingIndex: tag === "h1" ? h1Count - 1 : h2Count - 1,
      };
      if (!current) {
        synthCount += 1;
        current = {
          key: "__doc__",
          header: { kind: "section", level: 0, text: "Document" },
          children: [],
        };
        nodes.push(current);
      }
      current.children.push(heading);
    }
  }
  // Keep ref for noise-free linter — synthCount reflects orphan
  // heading groups; we currently cap at one but future bucketing may
  // produce more.
  void synthCount;
  return nodes;
}

function decode(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function clean(inner: string): string {
  return decode(inner)
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .substring(0, 120);
}

export function buildScrollToEntryScript(entry: OutlineEntry): string {
  if (entry.kind === "section" && entry.pillId) {
    return `(() => {
      try {
        var el = document.querySelector('[data-mee-pill-id="${entry.pillId}"]');
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var prev = el.style.boxShadow;
        el.style.transition = 'box-shadow 300ms ease';
        el.style.boxShadow = '0 0 0 3px #A44D33, 0 0 20px rgba(164,77,51,0.5)';
        setTimeout(function(){ el.style.boxShadow = prev || ''; }, 1200);
      } catch (e) {}
      true;
    })();`;
  }
  if (entry.headingTag !== undefined && entry.headingIndex !== undefined) {
    return `(() => {
      try {
        var all = document.querySelectorAll('${entry.headingTag}');
        var el = all[${entry.headingIndex}];
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        var prev = el.style.outline;
        el.style.transition = 'outline 300ms ease';
        el.style.outline = '2px solid #A44D33';
        el.style.outlineOffset = '4px';
        setTimeout(function(){
          el.style.outline = prev || 'none';
          el.style.outlineOffset = '0';
        }, 1200);
      } catch (e) {}
      true;
    })();`;
  }
  return `true;`;
}

/**
 * Injectable JS that reorders section-content blocks in the editor
 * body to match `newOrder` (an ordered list of pill ids). The
 * pre-section content stays pinned at the top.
 */
export function buildReorderSectionsScript(newOrder: string[]): string {
  const json = JSON.stringify(newOrder);
  return `(() => {
    try {
      var body = document.body;
      if (!body) return;
      // 1. Walk top-level children into groups. Each group starts at
      //    the block that CONTAINS a section pill (or at the body
      //    start for pre-section content).
      var kids = Array.prototype.slice.call(body.children);
      var groups = [];
      var current = { pillId: null, nodes: [] };
      groups.push(current);
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i];
        // Skip view-only paginator nodes — they belong to the group
        // of whatever block they follow, not a separate section.
        if (k.classList && (
          k.classList.contains('mee-page-break-marker') ||
          k.classList.contains('mee-running-header') ||
          k.classList.contains('mee-footnotes') ||
          k.classList.contains('mee-doc-legend')
        )) { current.nodes.push(k); continue; }
        var pill = k.querySelector ? k.querySelector('[data-mee-cmd="section"]') : null;
        if (pill) {
          current = { pillId: pill.getAttribute('data-mee-pill-id'), nodes: [] };
          groups.push(current);
        }
        current.nodes.push(k);
      }
      // 2. Map pillId → group so the reorder can look things up.
      var map = {};
      for (var g = 0; g < groups.length; g++) {
        var id = groups[g].pillId;
        if (id) map[id] = groups[g];
      }
      // 3. Build the new order: the pre-section group first (always),
      //    then each requested pill id in the supplied order. Sections
      //    omitted from the list are appended at the end so edge-case
      //    desyncs never drop content.
      var newOrderList = ${json};
      var seen = {};
      var out = [];
      for (var g2 = 0; g2 < groups.length; g2++) {
        if (groups[g2].pillId === null) out.push(groups[g2]);
      }
      for (var j = 0; j < newOrderList.length; j++) {
        var hit = map[newOrderList[j]];
        if (hit) { out.push(hit); seen[newOrderList[j]] = true; }
      }
      for (var g3 = 0; g3 < groups.length; g3++) {
        if (groups[g3].pillId && !seen[groups[g3].pillId]) out.push(groups[g3]);
      }
      // 4. Replace body children with the reordered set.
      var frag = document.createDocumentFragment();
      out.forEach(function(group){
        group.nodes.forEach(function(n){ frag.appendChild(n); });
      });
      while (body.firstChild) body.removeChild(body.firstChild);
      body.appendChild(frag);
      body.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) { /* non-fatal */ }
    true;
  })();`;
}

/**
 * Injectable JS that renames the section pill with `pillId`. Updates
 * both the visible label text AND the `data-mee-title` attribute so
 * the paginator / running-header rules pick up the new chapter name
 * on the next tick. Preserves numbering style and reset flags.
 */
export function buildRenameSectionScript(pillId: string, newTitle: string): string {
  const safeTitle = String(newTitle ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const safeJs = safeTitle.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  return `(() => {
    try {
      var el = document.querySelector('[data-mee-pill-id="${pillId}"][data-mee-cmd="section"]');
      if (!el) return;
      var newTitle = '${safeJs}';
      if (newTitle) el.setAttribute('data-mee-title', newTitle);
      else el.removeAttribute('data-mee-title');
      // Rebuild the pill's visible label: "§ Section · <title> · Pages <style> · <reset-info>"
      var numbering = el.getAttribute('data-mee-numbering') || '1';
      var reset = el.getAttribute('data-mee-reset') === '1';
      var startAt = el.getAttribute('data-mee-start');
      var styleLabels = { '1': '1, 2, 3…', 'i': 'i, ii, iii…', 'I': 'I, II, III…',
                          'a': 'a, b, c…', 'A': 'A, B, C…' };
      var parts = ['§ Section'];
      if (newTitle) parts.push(newTitle);
      parts.push('Pages ' + (styleLabels[numbering] || styleLabels['1']));
      if (reset) parts.push(startAt ? ('restart at ' + startAt) : 'restart at 1');
      el.textContent = parts.join(' · ');
      document.body.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) { /* non-fatal */ }
    true;
  })();`;
}

export interface DocOutlinePanelProps {
  visible: boolean;
  html: string;
  onClose: () => void;
  /** Called to inject a JS snippet into the editor WebView. */
  onJump: (script: string) => void;
  /** Called when the writer reorders sections — list of pill ids. */
  onReorderSections?: (newOrder: string[]) => void;
  /** Called when the writer renames a section inline from the outline. */
  onRenameSection?: (pillId: string, newTitle: string) => void;
}

export function DocOutlinePanel({
  visible,
  html,
  onClose,
  onJump,
  onReorderSections,
  onRenameSection,
}: DocOutlinePanelProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const outline = useMemo(() => buildOutline(html), [html]);
  const totalHeadings = outline.reduce((n, g) => n + g.children.length, 0);
  const totalSections = outline.filter((g) => g.header.pillId).length;
  // Per-section collapse state keyed by the DraggableFlatList key.
  // Default: expanded.
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggleCollapse = (key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  // All-collapsed when every section with children is in the set.
  const collapsibleKeys = useMemo(
    () => outline.filter((g) => g.children.length > 0).map((g) => g.key),
    [outline],
  );
  const allCollapsed =
    collapsibleKeys.length > 0 &&
    collapsibleKeys.every((k) => collapsed.has(k));
  const toggleAll = () => {
    setCollapsed(allCollapsed ? new Set() : new Set(collapsibleKeys));
  };

  // Inline rename state. `editingKey` is the DraggableFlatList key of
  // the section row currently in rename mode; `draft` holds the live
  // text the writer is typing. Double-tap on a section row enters
  // this mode; Enter / blur commits; Escape cancels.
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const lastTapRef = useRef<{ key: string; t: number } | null>(null);
  const pendingJumpRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function jump(entry: OutlineEntry) {
    if (editingKey) return; // Don't scroll away while renaming.
    onJump(buildScrollToEntryScript(entry));
    onClose();
  }
  function handleSectionTap(group: OutlineNode) {
    // Double-tap (two taps within 350ms) on a REAL section opens the
    // inline rename editor; a single tap jumps — but only AFTER the
    // double-tap window has elapsed, so the second tap can cancel it.
    const now = Date.now();
    const last = lastTapRef.current;
    const isDouble =
      last && last.key === group.key && now - last.t < 350;
    lastTapRef.current = { key: group.key, t: now };
    if (isDouble && group.header.pillId && onRenameSection) {
      // Cancel the pending jump from the FIRST tap; open rename mode.
      if (pendingJumpRef.current) {
        clearTimeout(pendingJumpRef.current);
        pendingJumpRef.current = null;
      }
      setEditingKey(group.key);
      setDraft(
        group.header.text === "Untitled section" ? "" : group.header.text,
      );
      return;
    }
    // First tap — schedule a jump; a quick second tap cancels it.
    if (pendingJumpRef.current) clearTimeout(pendingJumpRef.current);
    pendingJumpRef.current = setTimeout(() => {
      pendingJumpRef.current = null;
      jump(group.header);
    }, 320);
  }
  function commitRename(group: OutlineNode) {
    if (!editingKey || editingKey !== group.key) return;
    const next = draft.trim();
    if (group.header.pillId) {
      onRenameSection?.(group.header.pillId, next);
    }
    setEditingKey(null);
    setDraft("");
  }
  function cancelRename() {
    setEditingKey(null);
    setDraft("");
  }

  // Pin the "Document" synthetic group (if any) out of the drag list;
  // only actual section nodes are draggable.
  const docGroup = outline.find((g) => !g.header.pillId);
  const sectionGroups = outline.filter((g) => !!g.header.pillId);

  function onDragEnd({ data }: { data: OutlineNode[] }) {
    // Recompute the new pill order (ignoring the Document group, if any).
    const newOrder = data
      .map((g) => g.header.pillId)
      .filter((id): id is string => !!id);
    onReorderSections?.(newOrder);
  }

  const renderGroup = ({ item, drag, isActive }: RenderItemParams<OutlineNode>) => {
    const isCollapsed = collapsed.has(item.key);
    return (
      <View
        style={[
          styles.group,
          isActive && styles.groupDragging,
        ]}
      >
        <View style={styles.sectionRow}>
          <TouchableOpacity
            onPress={() => toggleCollapse(item.key)}
            style={styles.caretBtn}
            testID={`doc-outline-caret-${item.key}`}
            hitSlop={6}
          >
            <Feather
              name={isCollapsed ? "chevron-right" : "chevron-down"}
              size={14}
              color={colors.onSurfaceSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleSectionTap(item)}
            style={styles.section}
            testID={`doc-outline-section-${item.key}`}
            disabled={!item.header.pillId && !editingKey}
          >
            <Feather
              name={item.header.pillId ? "bookmark" : "file-text"}
              size={13}
              color={colors.brandPrimary}
            />
            {editingKey === item.key ? (
              <TextInput
                value={draft}
                onChangeText={setDraft}
                onBlur={() => commitRename(item)}
                onSubmitEditing={() => commitRename(item)}
                autoFocus
                returnKeyType="done"
                placeholder="Section title"
                placeholderTextColor={colors.muted}
                style={styles.renameInput}
                testID={`doc-outline-rename-${item.key}`}
              />
            ) : (
              <Text style={styles.sectionText} numberOfLines={1}>
                {item.header.text}
              </Text>
            )}
            {editingKey === item.key ? (
              <View style={styles.renameActions}>
                <TouchableOpacity
                  onPress={() => commitRename(item)}
                  hitSlop={8}
                  testID={`doc-outline-rename-save-${item.key}`}
                >
                  <Feather name="check" size={14} color={colors.brandPrimary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={cancelRename}
                  hitSlop={8}
                  testID={`doc-outline-rename-cancel-${item.key}`}
                >
                  <Feather name="x" size={14} color={colors.muted} />
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.sectionCount}>
                {item.children.length > 0 ? `${item.children.length}` : ""}
              </Text>
            )}
          </TouchableOpacity>
          {/* Drag handle — only present for real sections, never the
              Document bucket (we pin it at position zero). */}
          {item.header.pillId ? (
            <TouchableOpacity
              onLongPress={drag}
              delayLongPress={120}
              style={styles.dragHandle}
              testID={`doc-outline-drag-${item.key}`}
              accessibilityLabel="Drag to reorder this section"
            >
              <Feather name="menu" size={14} color={colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
        {!isCollapsed &&
          item.children.map((child, j) => (
            <TouchableOpacity
              key={`${item.key}-${j}`}
              onPress={() => jump(child)}
              style={[styles.child, child.level === 2 && styles.childH2]}
              testID={`doc-outline-${item.key}-h${child.level}-${j}`}
            >
              <View
                style={[
                  styles.childTick,
                  child.level === 2 && {
                    width: 6,
                    backgroundColor: colors.border,
                  },
                ]}
              />
              <Text
                style={[
                  styles.childText,
                  child.level === 2 && styles.childTextH2,
                ]}
                numberOfLines={1}
              >
                {child.text}
              </Text>
              <Text style={styles.childBadge}>H{child.level}</Text>
            </TouchableOpacity>
          ))}
      </View>
    );
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.panel, { paddingTop: insets.top + spacing.md }]}
          onPress={() => {}}
          testID="editor-doc-outline-panel"
        >
          <View style={styles.header}>
            <Feather name="list" size={16} color={colors.onSurface} />
            <Text style={styles.title}>Outline</Text>
            {collapsibleKeys.length > 0 ? (
              <TouchableOpacity
                onPress={toggleAll}
                style={styles.collapseAllBtn}
                testID="doc-outline-toggle-all"
                accessibilityLabel={
                  allCollapsed ? "Expand all sections" : "Collapse all sections"
                }
              >
                <Feather
                  name={allCollapsed ? "chevrons-down" : "chevrons-up"}
                  size={13}
                  color={colors.onSurfaceSecondary}
                />
                <Text style={styles.collapseAllText}>
                  {allCollapsed ? "Expand all" : "Collapse all"}
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={onClose}
              hitSlop={10}
              testID="doc-outline-close"
            >
              <Feather name="x" size={18} color={colors.onSurfaceSecondary} />
            </TouchableOpacity>
          </View>
          <Text style={styles.meta}>
            {totalSections} section{totalSections === 1 ? "" : "s"} ·{" "}
            {totalHeadings} heading{totalHeadings === 1 ? "" : "s"}
            {sectionGroups.length > 1 ? "  ·  Long-press ≡ to drag" : ""}
            {"  ·  Double-tap a title to rename"}
          </Text>

          {outline.length === 0 ? (
            <View style={styles.empty}>
              <Feather name="file-text" size={28} color={colors.muted} />
              <Text style={styles.emptyLabel}>No sections or headings yet</Text>
              <Text style={styles.emptyHint}>
                Add an H1/H2 or drop a Section pill via the eScribe toolbar
                to populate this outline.
              </Text>
            </View>
          ) : (
            // GestureHandlerRootView is required for DraggableFlatList
            // to receive long-press pans inside a Modal.
            <GestureHandlerRootView style={{ flex: 1 }}>
              {/* Pinned Document bucket (orphan H1/H2 above the first
                  section). Rendered outside DraggableFlatList so it
                  never drags; its children still collapse. */}
              {docGroup ? (
                <ScrollView
                  style={{ maxHeight: 180 }}
                  showsVerticalScrollIndicator={false}
                >
                  {renderGroup({
                    item: docGroup,
                    drag: () => {},
                    isActive: false,
                    getIndex: () => -1,
                  } as unknown as RenderItemParams<OutlineNode>)}
                </ScrollView>
              ) : null}
              <DraggableFlatList
                data={sectionGroups}
                keyExtractor={(g) => g.key}
                renderItem={renderGroup}
                onDragEnd={onDragEnd}
                activationDistance={8}
                contentContainerStyle={{ paddingBottom: spacing.xxl }}
                showsVerticalScrollIndicator={false}
                testID="doc-outline-sections"
              />
            </GestureHandlerRootView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  panel: {
    width: "88%",
    maxWidth: 360,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    shadowColor: "#000",
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  title: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  collapseAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
  },
  collapseAllText: {
    color: colors.onSurfaceSecondary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  renameInput: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
    minHeight: 32,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    borderRadius: 3,
    backgroundColor: colors.surface,
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "700",
  },
  renameActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 4,
  },
  meta: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: spacing.md,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: spacing.lg,
  },
  emptyLabel: {
    color: colors.onSurfaceSecondary,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 6,
  },
  emptyHint: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 17,
  },
  group: {
    marginBottom: spacing.sm,
  },
  // Visual bump while a row is being actively dragged.
  groupDragging: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 6,
    opacity: 0.95,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  caretBtn: {
    width: 22,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  section: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 4,
    backgroundColor: colors.surfaceSecondary,
    borderLeftWidth: 3,
    borderLeftColor: colors.brandPrimary,
  },
  sectionText: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  sectionCount: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  dragHandle: {
    width: 32,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 2,
  },
  child: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
    paddingLeft: 32,
    paddingRight: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  childH2: { paddingLeft: 48 },
  childTick: {
    width: 10,
    height: 2,
    backgroundColor: colors.brandPrimary,
    borderRadius: 1,
  },
  childText: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "500",
  },
  childTextH2: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
  },
  childBadge: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    backgroundColor: colors.surfaceSecondary,
  },
}));
