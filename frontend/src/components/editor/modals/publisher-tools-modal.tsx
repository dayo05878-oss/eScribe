// Publisher tools modal — bottom sheet that inserts Publisher V5
// command pills into the editor at the current caret:
//   • Section break       – change page-number style and/or restart
//                           the counter from 1 (or any starting
//                           number), optional running-header title
//   • Running header      – change the header that appears on every
//                           following page break
//   • Footnote            – attach a superscript note to the caret;
//                           the paginator shows it in the footer of
//                           the page the reference lands on
//   • Density here        – switch the active density (compact /
//                           comfortable / roomy) from this point on

import Feather from "@react-native-vector-icons/feather";
import { useState } from "react";
import {
  Modal,
  Pressable,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  DENSITY_LEVEL_LABEL,
  SECTION_NUMBERING_LABEL,
  renderDensityMarker,
  renderFootnoteMarker,
  renderHeaderMarker,
  renderSectionMarker,
  type DensityLevel,
  type SectionNumbering,
} from "@/src/lib/editor-commands";
import { makeStyles, spacing, useTheme } from "@/src/theme";

export interface PublisherToolsModalProps {
  visible: boolean;
  onClose: () => void;
  onInsert: (html: string) => void;
}

type Tab = "section" | "header" | "footnote" | "density";

export function PublisherToolsModal({
  visible,
  onClose,
  onInsert,
}: PublisherToolsModalProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [tab, setTab] = useState<Tab>("section");

  // Section state
  const [secNumbering, setSecNumbering] = useState<SectionNumbering>("1");
  const [secReset, setSecReset] = useState(true);
  const [secStart, setSecStart] = useState("1");
  const [secTitle, setSecTitle] = useState("");

  // Header state
  const [headerText, setHeaderText] = useState("");

  // Footnote state
  const [fnText, setFnText] = useState("");

  // Density state
  const [density, setDensity] = useState<DensityLevel>("comfortable");

  function commit() {
    let html = "";
    if (tab === "section") {
      const startNum = parseInt(secStart, 10);
      html = renderSectionMarker({
        numbering: secNumbering,
        reset: secReset,
        startAt: secReset && Number.isFinite(startNum) ? startNum : undefined,
        title: secTitle.trim() || undefined,
      });
    } else if (tab === "header") {
      html = renderHeaderMarker(headerText.trim());
    } else if (tab === "footnote") {
      if (!fnText.trim()) return;
      html = renderFootnoteMarker(fnText.trim());
    } else if (tab === "density") {
      html = renderDensityMarker(density);
    }
    if (!html) return;
    onInsert(html);
    // Reset local draft state so the sheet opens fresh next time.
    setSecTitle("");
    setHeaderText("");
    setFnText("");
    onClose();
  }

  const styleOptions: SectionNumbering[] = ["1", "i", "I", "a", "A"];
  const densityOptions: DensityLevel[] = ["compact", "comfortable", "roomy"];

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
          testID="editor-publisher-tools"
        >
          <View style={styles.handle} />
          <Text style={styles.title}>eScribe Tools</Text>
          <Text style={styles.subtitle}>
            Insert section breaks, running headers, footnotes and density
            changes at the current caret. Every pill is live — the editor
            re-paginates as you type.
          </Text>

          {/* Tab rail */}
          <View style={styles.tabRow}>
            {(
              [
                { key: "section", icon: "bookmark", label: "Section" },
                { key: "header", icon: "menu", label: "Header" },
                { key: "footnote", icon: "hash", label: "Footnote" },
                { key: "density", icon: "maximize-2", label: "Density" },
              ] as { key: Tab; icon: any; label: string }[]
            ).map((t) => {
              const active = tab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.tab, active && styles.tabActive]}
                  onPress={() => setTab(t.key)}
                  testID={`pub-tab-${t.key}`}
                >
                  <Feather
                    name={t.icon}
                    size={14}
                    color={
                      active ? colors.onBrandPrimary : colors.onSurfaceSecondary
                    }
                  />
                  <Text
                    style={[styles.tabText, active && styles.tabTextActive]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Section panel */}
          {tab === "section" ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.groupLabel}>Numbering style</Text>
              <View style={styles.pillRow}>
                {styleOptions.map((s) => {
                  const active = secNumbering === s;
                  return (
                    <TouchableOpacity
                      key={s}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => setSecNumbering(s)}
                      testID={`pub-numbering-${s}`}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          active && styles.pillTextActive,
                        ]}
                      >
                        {SECTION_NUMBERING_LABEL[s]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.rowAligned}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupLabel}>Restart page numbers</Text>
                  <Text style={styles.rowHint}>
                    Front matter → body usually resets to 1.
                  </Text>
                </View>
                <Switch
                  value={secReset}
                  onValueChange={setSecReset}
                  trackColor={{
                    true: colors.brandPrimary,
                    false: colors.borderStrong,
                  }}
                  testID="pub-reset-toggle"
                />
              </View>

              {secReset ? (
                <>
                  <Text style={styles.groupLabel}>Start at</Text>
                  <TextInput
                    keyboardType="number-pad"
                    value={secStart}
                    onChangeText={(t) =>
                      setSecStart(t.replace(/[^0-9]/g, "") || "")
                    }
                    style={styles.input}
                    placeholder="1"
                    placeholderTextColor={colors.muted}
                    testID="pub-start-input"
                  />
                </>
              ) : null}

              <Text style={styles.groupLabel}>
                Section title (optional, becomes running header)
              </Text>
              <TextInput
                value={secTitle}
                onChangeText={setSecTitle}
                style={styles.input}
                placeholder="Chapter 1 — The Journey"
                placeholderTextColor={colors.muted}
                testID="pub-section-title"
              />
              <Text style={[styles.rowHint, { marginTop: 4 }]}>
                Leave blank to auto-fill from the next heading in the section.
              </Text>
            </View>
          ) : null}

          {/* Running header panel */}
          {tab === "header" ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.groupLabel}>Header text</Text>
              <Text style={styles.rowHint}>
                Appears above the page content after every break. Leave empty
                to clear the header for pages that follow.
              </Text>
              <TextInput
                value={headerText}
                onChangeText={setHeaderText}
                style={styles.input}
                placeholder="Part II · The Long Road"
                placeholderTextColor={colors.muted}
                testID="pub-header-input"
              />
            </View>
          ) : null}

          {/* Footnote panel */}
          {tab === "footnote" ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.groupLabel}>Footnote text</Text>
              <Text style={styles.rowHint}>
                A small superscript number is dropped at the caret; the full
                note shows in the footer of the page the reference lands on.
              </Text>
              <TextInput
                value={fnText}
                onChangeText={setFnText}
                multiline
                style={[styles.input, { minHeight: 90, textAlignVertical: "top" }]}
                placeholder="See Smith (2024) for the longer argument."
                placeholderTextColor={colors.muted}
                testID="pub-footnote-input"
              />
            </View>
          ) : null}

          {/* Density panel */}
          {tab === "density" ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.groupLabel}>Density from here on</Text>
              <Text style={styles.rowHint}>
                Mid-doc density change — useful for reference tables or a
                roomier chapter opener.
              </Text>
              <View style={styles.pillRow}>
                {densityOptions.map((d) => {
                  const active = density === d;
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => setDensity(d)}
                      testID={`pub-density-${d}`}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          active && styles.pillTextActive,
                        ]}
                      >
                        {DENSITY_LEVEL_LABEL[d]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={commit}
            testID="pub-commit"
          >
            <Feather name="plus" size={14} color={colors.onBrandPrimary} />
            <Text style={styles.confirmBtnText}>Insert pill at caret</Text>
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
  tabRow: {
    flexDirection: "row",
    gap: 6,
    marginVertical: spacing.sm,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  tabText: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  tabTextActive: { color: colors.onBrandPrimary },
  groupLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: spacing.sm,
  },
  rowAligned: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  rowHint: { color: colors.muted, fontSize: 12, lineHeight: 16 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pillActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  pillText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  pillTextActive: { color: colors.onBrandPrimary },
  input: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
    fontSize: 14,
  },
  confirmBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.md,
    height: 44,
    borderRadius: 4,
    backgroundColor: colors.brandPrimary,
  },
  confirmBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
}));
