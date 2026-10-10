// Spellcheck modal — scans the current document, lists misspelled
// words with tap-to-fix suggestions. Cross-platform (native + web).

import Feather from "@react-native-vector-icons/feather";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, TouchableOpacity, View } from "react-native";

import {
  initSpellcheck,
  isCombinedMode,
  scanText,
  setCombinedMode,
  setLanguage,
  SPELLCHECK_LANGUAGE_TIER,
  supportedLanguages,
  type Misspell,
  type SpellcheckLanguage,
} from "@/src/lib/spellcheck";
import { TIER_INFO, type Tier } from "@/src/lib/iap";
import { tierMeets } from "@/src/lib/tier";
import { htmlToText } from "@/src/lib/exporters";
import { makeStyles, spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";
import { AppFlatList as FlatList } from "@/src/components/app-flat-list";

interface Props {
  visible: boolean;
  onClose: () => void;
  getHtml: () => string;
  onReplace: (word: string, replacement: string) => void;
  // Writer's effective tier — languages above this show a lock chip
  // and route to the paywall on tap.
  effectiveTier: Tier;
  onLockedTap?: () => void;
}

export function SpellcheckModal({
  visible,
  onClose,
  getHtml,
  onReplace,
  effectiveTier,
  onLockedTap,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [misspells, setMisspells] = useState<Misspell[]>([]);
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  const [lang, setLang] = useState<SpellcheckLanguage>("en");
  const [combined, setCombined] = useState<boolean>(isCombinedMode());
  const languages = useMemo(() => supportedLanguages(), []);

  const isLangUnlocked = (code: SpellcheckLanguage) =>
    tierMeets(effectiveTier, SPELLCHECK_LANGUAGE_TIER[code]);

  const scan = async (which: SpellcheckLanguage, useCombined: boolean) => {
    setLoading(true);
    // Yield so the modal paints before we crunch the wordlist load.
    await new Promise((r) => setTimeout(r, 40));
    // When "all languages" is on we only union the wordlists the
    // writer has actually unlocked. Otherwise a Basic writer would
    // silently be running Premium-tier spellcheck in combined mode.
    if (useCombined) {
      const allowed = (Object.keys(SPELLCHECK_LANGUAGE_TIER) as SpellcheckLanguage[]).filter(
        isLangUnlocked,
      );
      await setCombinedMode(true, allowed);
    } else {
      await setCombinedMode(false);
      await setLanguage(which);
    }
    const text = htmlToText(getHtml());
    const found = scanText(text, useCombined ? undefined : which);
    setMisspells(found);
    setResolved(new Set());
    setLoading(false);
  };

  useEffect(() => {
    if (!visible) return;
    initSpellcheck(lang);
    scan(lang, combined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, getHtml]);

  const changeLang = (which: SpellcheckLanguage) => {
    if (!isLangUnlocked(which)) {
      onLockedTap?.();
      return;
    }
    setCombined(false);
    setLang(which);
    scan(which, false);
  };

  const toggleAll = () => {
    const next = !combined;
    setCombined(next);
    scan(lang, next);
  };

  const remaining = useMemo(
    () => misspells.filter((m) => !resolved.has(m.word)),
    [misspells, resolved],
  );

  const handlePick = (m: Misspell, replacement: string) => {
    onReplace(m.word, replacement);
    setResolved((prev) => {
      const next = new Set(prev);
      next.add(m.word);
      return next;
    });
  };

  const handleIgnore = (m: Misspell) => {
    setResolved((prev) => {
      const next = new Set(prev);
      next.add(m.word);
      return next;
    });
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
          testID="spellcheck-modal"
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Spellcheck</Text>
              <Text style={styles.subtitle}>
                {loading
                  ? "Scanning your document…"
                  : misspells.length === 0
                    ? "Nothing to flag — your document looks clean."
                    : `${remaining.length} of ${misspells.length} misspelled word${
                        misspells.length === 1 ? "" : "s"
                      } left.`}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Feather name="x" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.langRow}
          >
            <TouchableOpacity
              style={[styles.langChip, combined && styles.langChipAll]}
              onPress={toggleAll}
              testID="spell-lang-all"
            >
              <Feather
                name={combined ? "check-square" : "square"}
                size={11}
                color={combined ? colors.onBrandPrimary : colors.onSurface}
              />
              <Text
                style={[
                  styles.langChipText,
                  combined && styles.langChipTextActive,
                  { marginLeft: 4 },
                ]}
              >
                All
              </Text>
            </TouchableOpacity>
            {languages.map((l) => {
              const active = !combined && lang === l.code;
              const locked = !isLangUnlocked(l.code);
              return (
                <TouchableOpacity
                  key={l.code}
                  style={[
                    styles.langChip,
                    active && styles.langChipActive,
                    locked && { opacity: 0.65 },
                  ]}
                  onPress={() => changeLang(l.code)}
                  testID={`spell-lang-${l.code}`}
                >
                  <Text
                    style={[
                      styles.langChipText,
                      active && styles.langChipTextActive,
                    ]}
                  >
                    {l.label}
                    {locked
                      ? ` · ${TIER_INFO[SPELLCHECK_LANGUAGE_TIER[l.code]].name}`
                      : ""}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.brandPrimary} />
            </View>
          ) : (
            <FlatList
              data={remaining}
              keyExtractor={(m) => m.word}
              contentContainerStyle={{ paddingBottom: spacing.xl }}
              renderItem={({ item }) => (
                <View style={styles.row} testID={`spell-row-${item.word}`}>
                  <View style={styles.rowHeader}>
                    <Text style={styles.wordText} numberOfLines={1}>
                      {item.word}
                    </Text>
                    {item.count > 1 ? (
                      <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>×{item.count}</Text>
                      </View>
                    ) : null}
                    <TouchableOpacity
                      onPress={() => handleIgnore(item)}
                      style={styles.ignoreBtn}
                      testID={`spell-ignore-${item.word}`}
                    >
                      <Text style={styles.ignoreBtnText}>Ignore</Text>
                    </TouchableOpacity>
                  </View>
                  {item.suggestions.length === 0 ? (
                    <Text style={styles.noSuggest}>No suggestions.</Text>
                  ) : (
                    <View style={styles.suggestRow}>
                      {item.suggestions.map((s) => (
                        <TouchableOpacity
                          key={s}
                          onPress={() => handlePick(item, s)}
                          style={styles.suggestPill}
                          testID={`spell-suggest-${item.word}-${s}`}
                        >
                          <Text style={styles.suggestPillText}>{s}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.done}>
                  <Feather name="check-circle" size={32} color={colors.brandPrimary} />
                  <Text style={styles.doneText}>All clear.</Text>
                </View>
              }
            />
          )}

          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            testID="spellcheck-close"
          >
            <Text style={styles.closeBtnText}>Done</Text>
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
    maxHeight: "85%",
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.divider,
    marginBottom: spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginBottom: spacing.md,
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
    marginTop: 2,
  },
  langRow: {
    gap: 6,
    paddingRight: 8,
    marginBottom: spacing.md,
  },
  langChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  langChipActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimary,
  },
  langChipAll: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimary,
    flexDirection: "row",
    alignItems: "center",
  },
  langChipText: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "700",
  },
  langChipTextActive: { color: colors.onBrandPrimary },
  loading: { paddingVertical: spacing.xxl, alignItems: "center" },
  row: {
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: 6,
  },
  wordText: {
    color: colors.onSurface,
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
  },
  countBadge: {
    backgroundColor: colors.brandTertiary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countBadgeText: {
    color: colors.onBrandTertiary,
    fontSize: 10,
    fontWeight: "700",
  },
  ignoreBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ignoreBtnText: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  suggestRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  suggestPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.brandTertiary,
  },
  suggestPillText: {
    color: colors.onBrandTertiary,
    fontSize: 12,
    fontWeight: "600",
  },
  noSuggest: {
    color: colors.muted,
    fontSize: 12,
    fontStyle: "italic",
  },
  done: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  doneText: { color: colors.onSurface, fontSize: 14, fontWeight: "600" },
  closeBtn: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 4,
    alignItems: "center",
    backgroundColor: colors.brandPrimary,
  },
  closeBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
}));
