// Slide-in document outline — a slim right-anchored sheet that lists
// every eScribe section together with every heading (H1 & H2) that
// falls inside it. Tap any item to jump the editor WebView to that
// anchor. Headings outside any section still appear under a
// synthetic "Document" bucket at the top.
//
// The outline is read from the latest editor HTML snapshot; it stays
// cheap because the editor only updates the snapshot when sections,
// titles, headings or their text actually change.

import Feather from "@react-native-vector-icons/feather";
import { useMemo } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { makeStyles, spacing, useTheme } from "@/src/theme";

export interface OutlineEntry {
  kind: "section" | "heading";
  level: number;         // 1 for H1, 2 for H2, 0 for sections
  text: string;
  // Jump target: pills carry a stable id; headings jump by DOM order
  // (nth of their tag). The WebView helper handles both.
  pillId?: string;
  headingTag?: "h1" | "h2";
  headingIndex?: number;
}

export interface OutlineNode {
  // One entry per section (plus a synthetic head when the doc has
  // orphan H1/H2 above the first section).
  header: OutlineEntry;
  children: OutlineEntry[];
}

/**
 * Builds the outline from the raw editor HTML.
 *
 * Walks through the HTML in order and emits either a Section node
 * (opens a new bucket) or a Heading node (goes into the current
 * bucket). Only H1 and H2 are included to keep the outline readable;
 * deeper headings are intentionally dropped.
 */
export function buildOutline(html: string): OutlineNode[] {
  if (!html) return [];
  const nodes: OutlineNode[] = [];
  let current: OutlineNode | null = null;
  // Track index of H1/H2 occurrences across the whole doc so each
  // heading has a stable "nth of tag" jump anchor.
  let h1Count = 0;
  let h2Count = 0;

  // Combined regex: section pills and h1/h2 tags.
  const re =
    /<span[^>]*data-mee-cmd="section"[^>]*>[\s\S]*?<\/span>(?:&nbsp;)?|<h([12])[^>]*>([\s\S]*?)<\/h[12]>/gi;

  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const whole = m[0];
    if (/data-mee-cmd="section"/i.test(whole)) {
      // Section pill — open a new bucket.
      const idMatch = whole.match(/data-mee-pill-id="([^"]+)"/i);
      const titleMatch = whole.match(/data-mee-title="([^"]*)"/i);
      let title = titleMatch ? decode(titleMatch[1]) : "";
      if (!title) {
        // Autofill from next heading in scope.
        const after = html.slice(m.index + m[0].length);
        const stopAt = after.search(/<span[^>]*data-mee-cmd="section"/i);
        const scope = stopAt >= 0 ? after.slice(0, stopAt) : after;
        const hm = scope.match(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i);
        if (hm) title = clean(hm[1]);
      }
      if (!title) title = "Untitled section";
      current = {
        header: {
          kind: "section",
          level: 0,
          text: title,
          pillId: idMatch?.[1],
        },
        children: [],
      };
      nodes.push(current);
    } else {
      // Heading — count it globally, then push into the current bucket
      // (or a new "Document" bucket if we haven't hit a section yet).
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
        current = {
          header: {
            kind: "section",
            level: 0,
            text: "Document",
          },
          children: [],
        };
        nodes.push(current);
      }
      current.children.push(heading);
    }
  }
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

/**
 * Injectable JS snippet that scrolls to either a pill (by id) or the
 * Nth heading of a given tag. Highlights the target briefly so the
 * writer can see where they landed.
 */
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

export interface DocOutlinePanelProps {
  visible: boolean;
  html: string;
  onClose: () => void;
  onJump: (script: string) => void;
}

export function DocOutlinePanel({
  visible,
  html,
  onClose,
  onJump,
}: DocOutlinePanelProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const outline = useMemo(() => buildOutline(html), [html]);
  const totalHeadings = outline.reduce((n, g) => n + g.children.length, 0);
  const totalSections = outline.filter((g) => g.header.pillId).length;

  function jump(entry: OutlineEntry) {
    onJump(buildScrollToEntryScript(entry));
    onClose();
  }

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
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: spacing.xxl }}
              showsVerticalScrollIndicator={false}
            >
              {outline.map((group, i) => (
                <View key={`${group.header.text}-${i}`} style={styles.group}>
                  <TouchableOpacity
                    onPress={() => jump(group.header)}
                    style={styles.section}
                    testID={`doc-outline-section-${i}`}
                    disabled={!group.header.pillId}
                  >
                    <Feather
                      name={
                        group.header.pillId ? "bookmark" : "file-text"
                      }
                      size={13}
                      color={colors.brandPrimary}
                    />
                    <Text style={styles.sectionText} numberOfLines={1}>
                      {group.header.text}
                    </Text>
                  </TouchableOpacity>
                  {group.children.map((child, j) => (
                    <TouchableOpacity
                      key={`${i}-${j}`}
                      onPress={() => jump(child)}
                      style={[
                        styles.child,
                        child.level === 2 && styles.childH2,
                      ]}
                      testID={`doc-outline-${group.header.pillId ?? "doc"}-h${child.level}-${j}`}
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
                      <Text style={styles.childBadge}>
                        H{child.level}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </ScrollView>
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
    marginBottom: spacing.lg,
  },
  section: {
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
  child: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
    paddingLeft: 16,
    paddingRight: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  childH2: { paddingLeft: 32 },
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
