// Planner Path A — Tap-forward composer + planner cell search modal.
//
// One modal, two tabs:
//
//   • COMPOSE — five pickers (verb, subject, month, day, time, category)
//     produce a formatted string like "Meet Alex → Aug · Wed · Morning ·
//     Planned". Tapping "Insert" hands the string back to the caller
//     which drops it into the editor at the current cursor position.
//
//   • SEARCH — a case-insensitive scan across every non-empty cell in
//     the planner table. Empty query lists every filled cell so it
//     doubles as a mini index of the whole planner.
//
// This is a "Path A" implementation — the composer output is plain
// text inserted at the cursor, with no backend model behind it. Path
// B (dedicated planner_items records + cross-doc linking) is on the
// V5 roadmap.

import Feather from "@react-native-vector-icons/feather";
import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import {
  TAP_FORWARD_CATEGORIES,
  TAP_FORWARD_DAYS,
  TAP_FORWARD_MONTHS,
  TAP_FORWARD_TIMES,
  TAP_FORWARD_VERBS,
  formatTapForward,
  searchPlanner,
  type PlannerSearchHit,
} from "@/src/lib/planner";
import { makeStyles, spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

type Tab = "compose" | "search";

type Props = {
  visible: boolean;
  onClose: () => void;
  // Called with the composed line when the writer taps Insert.
  onInsertText: (text: string) => void;
  // Full HTML of the current planner doc — powers the search tab.
  html: string;
  // Optional starting tab. Defaults to "compose".
  initialTab?: Tab;
};

const NONE_TOKEN = "\u2014"; // em dash — displayed as "—" and treated as blank

export function PlannerComposerModal({
  visible,
  onClose,
  onInsertText,
  html,
  initialTab = "compose",
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();

  const [tab, setTab] = useState<Tab>(initialTab);

  // Compose state
  const [verb, setVerb] = useState<string>(TAP_FORWARD_VERBS[0]);
  const [subject, setSubject] = useState<string>("");
  const [month, setMonth] = useState<string>(NONE_TOKEN);
  const [day, setDay] = useState<string>(NONE_TOKEN);
  const [time, setTime] = useState<string>(NONE_TOKEN);
  const [category, setCategory] = useState<string>(NONE_TOKEN);

  // Search state
  const [query, setQuery] = useState<string>("");

  const preview = useMemo(
    () =>
      formatTapForward({
        verb,
        subject,
        month: month === NONE_TOKEN ? "" : month,
        day: day === NONE_TOKEN ? "" : day,
        time: time === NONE_TOKEN ? "" : time,
        category: category === NONE_TOKEN ? "" : category,
      }),
    [verb, subject, month, day, time, category],
  );

  const searchHits: PlannerSearchHit[] = useMemo(
    () => (tab === "search" ? searchPlanner(html, query) : []),
    [tab, html, query],
  );

  const insertNow = () => {
    if (!preview.trim()) return;
    onInsertText(preview);
    onClose();
    // Keep the state so the next open remembers the writer's last picks.
  };

  const insertHit = (hit: PlannerSearchHit) => {
    onInsertText(hit.snippet);
    onClose();
  };

  const reset = () => {
    setVerb(TAP_FORWARD_VERBS[0]);
    setSubject("");
    setMonth(NONE_TOKEN);
    setDay(NONE_TOKEN);
    setTime(NONE_TOKEN);
    setCategory(NONE_TOKEN);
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
          testID="planner-composer"
        >
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>PLANNER TOOLS</Text>
              <Text style={styles.title}>Tap-forward &amp; Search</Text>
              <Text style={styles.subtitle}>
                Compose a structured line, or find where anything already sits
                in this planner.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Feather name="x" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          </View>

          <View style={styles.tabRow}>
            <TabButton
              label="Compose"
              icon="edit-3"
              active={tab === "compose"}
              onPress={() => setTab("compose")}
            />
            <TabButton
              label="Search"
              icon="search"
              active={tab === "search"}
              onPress={() => setTab("search")}
            />
          </View>

          {tab === "compose" ? (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: spacing.xl }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
              nestedScrollEnabled
            >
              <FieldLabel text="VERB" />
              <ChipRow
                options={TAP_FORWARD_VERBS}
                value={verb}
                onChange={setVerb}
              />

              <FieldLabel text="SUBJECT" />
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="Alex, the deck, Q3 forecast…"
                placeholderTextColor={colors.muted}
                style={styles.textInput}
                autoCorrect
                autoCapitalize="sentences"
                returnKeyType="done"
                testID="tapforward-subject"
              />

              <FieldLabel text="MONTH" />
              <ChipRow
                options={[NONE_TOKEN, ...TAP_FORWARD_MONTHS]}
                value={month}
                onChange={setMonth}
              />

              <FieldLabel text="DAY" />
              <ChipRow
                options={[NONE_TOKEN, ...TAP_FORWARD_DAYS]}
                value={day}
                onChange={setDay}
              />

              <FieldLabel text="TIME" />
              <ChipRow
                options={[NONE_TOKEN, ...TAP_FORWARD_TIMES]}
                value={time}
                onChange={setTime}
              />

              <FieldLabel text="CATEGORY / STATUS" />
              <ChipRow
                options={[NONE_TOKEN, ...TAP_FORWARD_CATEGORIES]}
                value={category}
                onChange={setCategory}
              />

              <View style={styles.previewBox}>
                <Text style={styles.previewLabel}>PREVIEW</Text>
                <Text style={styles.previewText} testID="tapforward-preview">
                  {preview || "—"}
                </Text>
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={reset}
                  testID="tapforward-reset"
                >
                  <Feather name="rotate-ccw" size={14} color={colors.onSurface} />
                  <Text style={styles.secondaryBtnText}>Reset</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    !preview.trim() && styles.primaryBtnDisabled,
                  ]}
                  onPress={insertNow}
                  disabled={!preview.trim()}
                  testID="tapforward-insert"
                >
                  <Feather name="check" size={14} color={colors.onBrandPrimary} />
                  <Text style={styles.primaryBtnText}>Insert into cell</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }}>
              <View style={styles.searchWrap}>
                <Feather name="search" size={16} color={colors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Find in planner… (empty = list all filled cells)"
                  placeholderTextColor={colors.muted}
                  style={styles.searchInput}
                  autoCorrect={false}
                  autoCapitalize="none"
                  returnKeyType="search"
                  testID="planner-search-input"
                />
                {query.length > 0 ? (
                  <TouchableOpacity onPress={() => setQuery("")} hitSlop={10}>
                    <Feather name="x" size={16} color={colors.muted} />
                  </TouchableOpacity>
                ) : null}
              </View>

              {searchHits.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Feather name="inbox" size={22} color={colors.muted} />
                  <Text style={styles.emptyText}>
                    {query
                      ? `No planner cell contains “${query}”.`
                      : "No cells have been filled in yet."}
                  </Text>
                </View>
              ) : (
                <ScrollView
                  style={{ flex: 1 }}
                  contentContainerStyle={{ paddingBottom: spacing.xl }}
                  showsVerticalScrollIndicator
                  nestedScrollEnabled
                >
                  <Text style={styles.hitCount}>
                    {searchHits.length} match{searchHits.length === 1 ? "" : "es"}
                  </Text>
                  {searchHits.map((h, i) => (
                    <TouchableOpacity
                      key={`${h.rowIndex}-${h.colIndex}-${i}`}
                      style={styles.hit}
                      onPress={() => insertHit(h)}
                      testID={`planner-search-hit-${i}`}
                    >
                      <View style={styles.hitLocation}>
                        <Text style={styles.hitLocationText}>
                          {h.rowLabel || "—"}
                        </Text>
                        <Feather
                          name="chevron-right"
                          size={11}
                          color={colors.muted}
                        />
                        <Text style={styles.hitLocationCol}>
                          {h.columnLabel}
                        </Text>
                      </View>
                      <Text style={styles.hitSnippet}>{h.snippet}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function TabButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: string;
  active: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={[styles.tab, active && styles.tabActive]}
      onPress={onPress}
    >
      <Feather
        name={icon as any}
        size={13}
        color={active ? colors.onBrandPrimary : colors.onSurfaceSecondary}
      />
      <Text style={[styles.tabText, active && styles.tabTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function FieldLabel({ text }: { text: string }) {
  const styles = useStyles();
  return <Text style={styles.fieldLabel}>{text}</Text>;
}

function ChipRow({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
    >
      {options.map((opt) => {
        const active = opt === value;
        return (
          <TouchableOpacity
            key={opt}
            onPress={() => onChange(opt)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {opt}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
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
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    padding: spacing.lg,
    height: "92%",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
  },
  title: { color: colors.onSurface, fontSize: 20, fontWeight: "700", marginTop: 2 },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },

  tabRow: {
    flexDirection: "row",
    gap: 6,
    marginBottom: spacing.md,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  tabActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  tabText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  tabTextActive: {
    color: colors.onBrandPrimary,
  },

  fieldLabel: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "800",
    marginTop: spacing.md,
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: "row",
    gap: 6,
    paddingRight: spacing.md,
    paddingBottom: 2,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  chipText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  chipTextActive: {
    color: colors.onBrandPrimary,
  },

  textInput: {
    color: colors.onSurface,
    fontSize: 14,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: 6,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },

  previewBox: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: 6,
    backgroundColor: colors.brandTertiary,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
  },
  previewLabel: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "800",
    marginBottom: 6,
  },
  previewText: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 21,
  },

  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    marginTop: spacing.md,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  primaryBtnDisabled: {
    opacity: 0.4,
  },
  primaryBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  secondaryBtnText: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "700",
  },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 14,
    paddingVertical: 0,
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxl,
    gap: spacing.sm,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    textAlign: "center",
  },
  hitCount: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "800",
    marginBottom: 6,
  },
  hit: {
    padding: spacing.md,
    borderRadius: 6,
    backgroundColor: colors.surfaceSecondary,
    marginBottom: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  hitLocation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  hitLocationText: {
    color: colors.brandPrimary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  hitLocationCol: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "500",
  },
  hitSnippet: {
    color: colors.onSurface,
    fontSize: 13,
    lineHeight: 18,
  },
}));
