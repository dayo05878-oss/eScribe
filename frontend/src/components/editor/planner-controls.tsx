// Small toolbar that surfaces the Daily/Weekly Task Planner controls
// above the editor when a document is detected as a planner instance.
// Two capabilities:
//   1. Day/Week view toggle — hides/shows day columns via the doc's
//      inline <style id="mee-planner-view"> block.
//   2. Recreate forwards… — parses the writer's chosen year+month and
//      batch-creates a run of blank forward copies.
//
// The bar is silent-mounted: `isPlannerDoc(html)` gates render. Cost is
// a single string.includes() per keystroke — cheap enough for the
// editor's onChange loop.

import Feather from "@react-native-vector-icons/feather";
import {
  Alert,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { makeStyles, spacing, useTheme } from "@/src/theme";
import {
  MONTHS,
  forwardMonths,
  isPlannerDoc,
  readPlannerView,
  readPlannerYearMonth,
  setPlannerView,
  withYearMonth,
  type PlannerView,
} from "@/src/lib/planner";

type Props = {
  html: string;
  // Called synchronously with the new HTML after a view toggle. Parent
  // is expected to re-inject into the editor and mark the doc dirty.
  onSetHtml: (nextHtml: string) => void;
  // Called with a batch of forward copies. Parent handles the actual
  // document creation + navigation; keeping this component pure and
  // easy to unit-test.
  onRecreateForwards: (
    copies: { title: string; html: string; year: number; month: number }[],
  ) => Promise<void>;
  // Human-readable base title (e.g. the current doc's title) used to
  // stem the generated copy titles.
  baseTitle: string;
  // Path A hook — opens the Tap-forward / Search modal in the parent.
  // Kept as a callback (rather than owning modal state here) so the
  // editor can inject at the current caret and share the modal with
  // slash commands.
  onOpenComposer: (initialTab: "compose" | "search") => void;
};

const DAY_PILLS: { key: PlannerView; label: string }[] = [
  { key: "week", label: "Week" },
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
];

const COUNT_OPTIONS: { count: number; label: string }[] = [
  { count: 1, label: "1 month" },
  { count: 3, label: "3 months" },
  { count: 4, label: "4 months" },
  { count: 6, label: "6 months" },
  { count: 12, label: "1 year" },
];

export function PlannerControls({
  html,
  onSetHtml,
  onRecreateForwards,
  baseTitle,
  onOpenComposer,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();

  if (!isPlannerDoc(html)) return null;

  const activeView = readPlannerView(html);
  const { year, month, yearRaw, monthRaw } = readPlannerYearMonth(html);

  const setView = (v: PlannerView) => {
    if (v === activeView) return;
    onSetHtml(setPlannerView(html, v));
  };

  const startRecreate = () => {
    if (year === null || month === null) {
      Alert.alert(
        "Fill in year & month first",
        `Before recreating forwards, type the target year and month into the YEAR (${yearRaw || "[xxxx]"}) and MONTH (${monthRaw || "[xxxxx]"}) cells at the top of the planner.\n\nA year must be four digits; a month can be typed as "January", "Jan", "jun" etc.`,
      );
      return;
    }
    Alert.alert(
      `Recreate from ${MONTHS[month]} ${year}`,
      "New blank planners will be created forwards from the month after — never for earlier months in the year.",
      [
        { text: "Cancel", style: "cancel" },
        ...COUNT_OPTIONS.map((opt) => ({
          text: opt.label,
          onPress: () => confirmAndBuild(opt.count),
        })),
      ],
    );
  };

  const confirmAndBuild = (count: number) => {
    const plan = forwardMonths(year!, month!, count);
    const preview = plan
      .slice(0, 3)
      .map((p) => p.label)
      .join(", ") + (plan.length > 3 ? `, … ${plan[plan.length - 1].label}` : "");
    Alert.alert(
      `Create ${count} forward ${count === 1 ? "planner" : "planners"}?`,
      `${preview}\n\nEach will open blank, ready to fill.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Create",
          onPress: async () => {
            const copies = plan.map((p) => ({
              title: `${baseTitle.replace(/\s*[-–—]\s*[A-Za-z]+\s+\d{4}$/, "")} — ${p.label}`.trim(),
              html: withYearMonth(html, p.year, p.month),
              year: p.year,
              month: p.month,
            }));
            await onRecreateForwards(copies);
          },
        },
      ],
    );
  };

  return (
    <View style={styles.wrap} testID="planner-controls">
      <View style={styles.row}>
        <Feather name="calendar" size={13} color={colors.brandPrimary} />
        <Text style={styles.label}>PLANNER VIEW</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={styles.iconPill}
          onPress={() => onOpenComposer("search")}
          testID="planner-search"
          accessibilityLabel="Search planner cells"
        >
          <Feather name="search" size={12} color={colors.brandPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.composePill}
          onPress={() => onOpenComposer("compose")}
          testID="planner-compose"
          accessibilityLabel="Compose tap-forward line"
        >
          <Feather name="edit-3" size={11} color={colors.onBrandPrimary} />
          <Text style={styles.composeText}>Tap-forward</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.recreatePill}
          onPress={startRecreate}
          testID="planner-recreate"
          accessibilityLabel="Recreate forwards"
        >
          <Feather name="copy" size={11} color={colors.onBrandPrimary} />
          <Text style={styles.recreateText}>Recreate forwards</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.pillsRow}>
        {DAY_PILLS.map((p) => {
          const active = p.key === activeView;
          return (
            <TouchableOpacity
              key={p.key}
              onPress={() => setView(p.key)}
              style={[styles.pill, active && styles.pillActive]}
              testID={`planner-view-${p.key}`}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    backgroundColor: colors.surfaceSecondary,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.divider,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  label: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "800",
  },
  recreatePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  recreateText: {
    color: colors.onBrandPrimary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  composePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
    marginRight: 6,
  },
  composeText: {
    color: colors.onBrandPrimary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  iconPill: {
    width: 28,
    height: 24,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 0.5,
    borderColor: colors.brandPrimary,
    marginRight: 6,
  },
  pillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  pillActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  pillText: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  pillTextActive: {
    color: colors.onBrandPrimary,
  },
}));
