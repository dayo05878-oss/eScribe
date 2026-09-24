// Cover Options — a skippable step (badge "C") between Fonts (3) and
// Home (H). The eight bundled Cover Options ship with every version
// starting v1.00 as free extras on top of a document. Writers can
// pick one and customise:
//   • Background / accent / text / muted colours (curated palettes)
//   • H1 font family (open-source shortlist)
//   • Orientation (portrait ⇄ landscape)
//   • Every [Placeholder Text] token, live-editable
//
// Whatever they pick is stored on writer-prefs so the Home Go button
// prepends the customised cover to the freshly created document.

import Feather from "@react-native-vector-icons/feather";
import { useQuery } from "@tanstack/react-query";
import { useBottomTabBarHeight } from "expo-router/build/react-navigation/bottom-tabs";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/src/components/app-header";
import { api } from "@/src/lib/api";
import { useBackground } from "@/src/lib/background";
import {
  buildCoverPreviewHtml,
  COVER_FONTS,
  COVER_PALETTES,
  customiseCoverHtml,
  extractPlaceholders,
} from "@/src/lib/cover-customize";
import { usesNativeTabs } from "@/src/navigation";
import {
  defaultCoverConfig,
  useWriterPrefs,
  type CoverConfig,
  type CoverOrientation,
} from "@/src/lib/writer-prefs";
import { makeStyles, spacing, useTheme } from "@/src/theme";

// react-native-webview isn't available on the react-native-web build,
// so we import it lazily and only render it on native. On web we fall
// back to a lightweight styled preview built from the CoverConfig.
let WebViewImpl: any = null;
if (Platform.OS !== "web") {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    WebViewImpl = require("react-native-webview").WebView;
  } catch {
    WebViewImpl = null;
  }
}

type CoverListItem = {
  id: string;
  name: string;
  category: string;
  min_tier: string;
  icon: string;
  description: string;
  type?: string;
};

export default function CoverOptionsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight() ?? 0;
  const bottomChrome = usesNativeTabs ? insets.bottom : 0;
  const { bg } = useBackground();
  const prefs = useWriterPrefs();

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>("");

  const { data: templates, isLoading } = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
  });

  const covers = useMemo<CoverListItem[]>(
    () =>
      (templates ?? [])
        .filter((t) => (t.type ?? "").toLowerCase() === "cover")
        .map((t) => ({ ...t })),
    [templates],
  );

  const selectedCover = covers.find((c) => c.id === prefs.coverOptionId);

  const openEditor = (id: string) => {
    setEditingId(id);
    setDetailsOpen(true);
  };

  const skip = async () => {
    await prefs.setCoverOptionId("");
    await prefs.setCoverConfig(defaultCoverConfig());
  };

  const renderCard = ({ item, index }: { item: CoverListItem; index: number }) => {
    const selected = prefs.coverOptionId === item.id;
    const letter = String.fromCharCode(65 + index); // A, B, C…
    return (
      <TouchableOpacity
        style={[styles.card, selected && styles.cardSelected]}
        onPress={() => openEditor(item.id)}
        testID={`cover-option-${item.id}`}
      >
        <View style={styles.cardMeta}>
          <View style={styles.cardLetter}>
            <Text style={styles.cardLetterText}>{letter}</Text>
          </View>
          <View style={styles.cardIcon}>
            <Feather
              name={item.icon as any}
              size={16}
              color={colors.brandPrimary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.cardHint} numberOfLines={2}>
              {item.description}
            </Text>
            <View style={styles.cardBadges}>
              <View style={styles.freeBadge}>
                <Text style={styles.freeBadgeText}>v1.00 · Free</Text>
              </View>
              {selected ? (
                <View style={styles.pickBadge}>
                  <Feather
                    name="check"
                    size={10}
                    color={colors.onBrandPrimary}
                  />
                  <Text style={styles.pickBadgeText}>Chosen</Text>
                </View>
              ) : null}
            </View>
          </View>
          <Feather
            name="sliders"
            size={18}
            color={selected ? colors.brandPrimary : colors.muted}
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: bg, paddingTop: insets.top },
      ]}
    >
      <AppHeader />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brandPrimary} />
        </View>
      ) : (
        <FlatList
          data={covers}
          keyExtractor={(t) => t.id}
          renderItem={renderCard}
          contentContainerStyle={{
            paddingBottom: 24 + tabBarHeight + bottomChrome,
          }}
          ListHeaderComponent={
            <View style={styles.hero}>
              <Text style={styles.eyebrow}>STEP C · SKIPPABLE</Text>
              <Text style={styles.title}>Pick a Cover Option</Text>
              <Text style={styles.subtitle}>
                Eight optional cover pages you can slap on any document.
                Bundled from v1.00 forever — colours, fonts, text and
                orientation all customisable. Skip if you don&apos;t need one.
              </Text>
              <View style={styles.actionRow}>
                <View
                  style={[
                    styles.currentPill,
                    selectedCover && styles.currentPillActive,
                  ]}
                >
                  <Feather
                    name={selectedCover ? "check-circle" : "circle"}
                    size={13}
                    color={selectedCover ? colors.onSuccess : colors.muted}
                  />
                  <Text
                    style={[
                      styles.currentPillText,
                      selectedCover && styles.currentPillTextActive,
                    ]}
                  >
                    {selectedCover
                      ? `Using · ${selectedCover.name}`
                      : "No cover option"}
                  </Text>
                </View>
                {selectedCover ? (
                  <TouchableOpacity
                    style={styles.skipBtn}
                    onPress={skip}
                    testID="cover-option-skip"
                  >
                    <Text style={styles.skipBtnText}>Skip / Clear</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.subtitle}>
                No cover options available right now.
              </Text>
            </View>
          }
          testID="cover-options-list"
        />
      )}

      <CoverEditor
        visible={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        coverId={editingId}
        allCovers={covers}
      />
    </View>
  );
}

// ---------------------------------------------------------------------
// Cover editor modal — the customisation panel.
// ---------------------------------------------------------------------

function CoverEditor({
  visible,
  onClose,
  coverId,
  allCovers,
}: {
  visible: boolean;
  onClose: () => void;
  coverId: string;
  allCovers: CoverListItem[];
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const prefs = useWriterPrefs();

  const { data: full } = useQuery({
    queryKey: ["template", coverId],
    queryFn: () => api.getTemplate(coverId),
    enabled: visible && !!coverId,
  });

  // Load existing config for THIS cover when opening, otherwise start
  // from a fresh default so palettes look sane.
  const [config, setConfig] = useState<CoverConfig>(defaultCoverConfig());

  useEffect(() => {
    if (!visible) return;
    // If the writer already has this cover as their chosen option,
    // seed the editor with their persisted config so they can iterate.
    if (prefs.coverOptionId === coverId) {
      setConfig({ ...defaultCoverConfig(), ...prefs.coverConfig });
    } else {
      setConfig(defaultCoverConfig());
    }
  }, [coverId, prefs.coverOptionId, prefs.coverConfig, visible]);

  const placeholders = useMemo(
    () => (full?.html ? extractPlaceholders(full.html) : []),
    [full?.html],
  );

  const applyPalette = (p: (typeof COVER_PALETTES)[number]) => {
    setConfig((prev) => ({
      ...prev,
      bg: p.bg,
      ink: p.ink,
      accent: p.accent,
      muted: p.muted,
    }));
  };

  const applyOverride = (token: string, value: string) => {
    setConfig((prev) => ({
      ...prev,
      overrides: { ...prev.overrides, [token]: value },
    }));
  };

  const applyFont = (family: string) => {
    setConfig((prev) => ({ ...prev, fontFamily: family }));
  };

  const setOrientation = (o: CoverOrientation) =>
    setConfig((prev) => ({ ...prev, orientation: o }));

  const save = async () => {
    await prefs.setCoverOptionId(coverId);
    await prefs.setCoverConfig(config);
    onClose();
  };

  const previewHtml = useMemo(() => {
    if (!full?.html) return "";
    return buildCoverPreviewHtml(full.html, config);
  }, [full?.html, config]);

  const cover = allCovers.find((c) => c.id === coverId);

  const activePaletteKey = COVER_PALETTES.find(
    (p) =>
      p.bg === config.bg &&
      p.ink === config.ink &&
      p.accent === config.accent &&
      p.muted === config.muted,
  )?.key;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.editorBackdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.editorSheet,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
          onPress={() => {}}
        >
          <View style={styles.editorHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.editorEyebrow}>COVER OPTION</Text>
              <Text style={styles.editorTitle}>
                {cover?.name ?? "Customise"}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Feather name="x" size={22} color={colors.onSurface} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingBottom: spacing.lg }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Preview */}
            <View style={styles.previewFrame}>
              {previewHtml && WebViewImpl ? (
                <WebViewImpl
                  originWhitelist={["*"]}
                  source={{ html: previewHtml }}
                  style={styles.preview}
                  scrollEnabled={false}
                />
              ) : previewHtml ? (
                <WebPreview config={config} coverName={cover?.name ?? ""} />
              ) : (
                <View style={styles.previewLoading}>
                  <ActivityIndicator color={colors.brandPrimary} />
                </View>
              )}
            </View>

            {/* Orientation */}
            <Text style={styles.groupLabel}>ORIENTATION</Text>
            <View style={styles.segmentRow}>
              {(["portrait", "landscape"] as CoverOrientation[]).map((o) => {
                const active = config.orientation === o;
                return (
                  <TouchableOpacity
                    key={o}
                    style={[styles.segment, active && styles.segmentActive]}
                    onPress={() => setOrientation(o)}
                    testID={`cover-orient-${o}`}
                  >
                    <Feather
                      name={o === "portrait" ? "smartphone" : "tablet"}
                      size={14}
                      color={
                        active ? colors.onBrandPrimary : colors.onSurface
                      }
                      style={o === "landscape" ? { transform: [{ rotate: "-90deg" }] } : undefined}
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        active && styles.segmentTextActive,
                      ]}
                    >
                      {o === "portrait" ? "Portrait" : "Landscape"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Palette */}
            <Text style={styles.groupLabel}>PALETTE</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.xl }}
            >
              {COVER_PALETTES.map((p) => {
                const active = activePaletteKey === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.swatch, active && styles.swatchActive]}
                    onPress={() => applyPalette(p)}
                    testID={`cover-palette-${p.key}`}
                  >
                    <View style={[styles.swatchDot, { backgroundColor: p.bg }]}>
                      <View
                        style={[
                          styles.swatchInk,
                          { backgroundColor: p.ink },
                        ]}
                      />
                      <View
                        style={[
                          styles.swatchAccent,
                          { backgroundColor: p.accent },
                        ]}
                      />
                    </View>
                    <Text style={styles.swatchLabel} numberOfLines={1}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Font */}
            <Text style={styles.groupLabel}>HEADING FONT</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.xl }}
            >
              {COVER_FONTS.map((f) => {
                const active = config.fontFamily === f;
                return (
                  <TouchableOpacity
                    key={f}
                    style={[styles.fontChip, active && styles.fontChipActive]}
                    onPress={() => applyFont(f)}
                    testID={`cover-font-${f}`}
                  >
                    <Text
                      style={[
                        styles.fontChipText,
                        active && styles.fontChipTextActive,
                        Platform.OS === "web" ? ({ fontFamily: f } as any) : undefined,
                      ]}
                    >
                      {f}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Text overrides */}
            <Text style={styles.groupLabel}>TEXT</Text>
            <View style={{ paddingHorizontal: spacing.xl }}>
              {placeholders.map((p) => (
                <View key={p} style={styles.fieldWrap}>
                  <Text style={styles.fieldLabel} numberOfLines={1}>
                    {p.replace(/^\[/, "").replace(/\]$/, "")}
                  </Text>
                  <TextInput
                    style={styles.field}
                    value={config.overrides[p] ?? ""}
                    onChangeText={(v) => applyOverride(p, v)}
                    placeholder={p}
                    placeholderTextColor={colors.muted}
                    testID={`cover-field-${p}`}
                  />
                </View>
              ))}
              {placeholders.length === 0 ? (
                <Text style={styles.subtitle}>
                  No editable text fields on this cover.
                </Text>
              ) : null}
            </View>
          </ScrollView>

          <View style={styles.editorFoot}>
            <TouchableOpacity
              style={styles.footCancel}
              onPress={onClose}
              testID="cover-editor-cancel"
            >
              <Text style={styles.footCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.footSave}
              onPress={save}
              testID="cover-editor-save"
            >
              <Feather name="check" size={14} color={colors.onBrandPrimary} />
              <Text style={styles.footSaveText}>Use this cover</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Utility — the freshest customised HTML for a chosen cover option.
// Exposed so the Home tab / editor can consume it. Kept here so the
// tab and its consumers stay in sync.
export function currentCoverBlockHtml(
  html: string,
  config: CoverConfig,
): string {
  return customiseCoverHtml(html, config);
}

// ---------------------------------------------------------------------
// Web preview — lightweight mock built from the config alone so we don't
// depend on WebView on the react-native-web bundle. Enough to see how
// the colour palette, font and orientation feel while iterating.
// ---------------------------------------------------------------------

function WebPreview({
  config,
  coverName,
}: {
  config: CoverConfig;
  coverName: string;
}) {
  const styles = useStyles();
  const bg = config.bg || "#FBF6EA";
  const ink = config.ink || "#1B0F02";
  const accent = config.accent || "#3D2817";
  const muted = config.muted || "#7A4B21";
  const orientation = config.orientation;

  // Pull the first three overrides as the title / subtitle / footer so
  // the mock feels tied to what the writer has typed.
  const values = Object.values(config.overrides ?? {}).filter(Boolean);
  const title = values[0] || coverName || "Cover Title";
  const subtitle = values[1] || "";
  const footer = values[2] || "";
  const fontFamily = config.fontFamily || "serif";

  const cardStyle = orientation === "landscape"
    ? { width: "78%" as const, aspectRatio: 1.414 }
    : { width: "55%" as const, aspectRatio: 1 / 1.414 };

  return (
    <View style={[styles.webPreviewWrap]}>
      <View
        style={[
          styles.webPreviewCard,
          cardStyle,
          { backgroundColor: bg, borderColor: accent },
        ]}
      >
        <View style={[styles.webPreviewRule, { backgroundColor: accent }]} />
        <Text
          style={[
            styles.webPreviewTitle,
            {
              color: ink,
              fontFamily: Platform.OS === "web" ? (fontFamily as any) : undefined,
            },
          ]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[styles.webPreviewSubtitle, { color: muted }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
        {footer ? (
          <Text style={[styles.webPreviewFooter, { color: muted }]}>
            {footer}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },

  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 6,
  },
  title: {
    color: colors.onSurface,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
    flexWrap: "wrap",
  },
  currentPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  currentPillActive: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  currentPillText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  currentPillTextActive: {
    color: colors.onSuccess,
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  skipBtnText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontWeight: "600",
  },

  card: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardSelected: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  cardLetter: {
    width: 22,
    height: 22,
    borderRadius: 4,
    backgroundColor: colors.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  cardLetterText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  cardIcon: {
    width: 34,
    height: 34,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  cardName: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "700",
  },
  cardHint: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  cardBadges: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: 6,
    flexWrap: "wrap",
  },
  freeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  freeBadgeText: {
    color: colors.onSuccess,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  pickBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: colors.brandPrimary,
  },
  pickBadgeText: {
    color: colors.onBrandPrimary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  // Editor modal
  editorBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  editorSheet: {
    maxHeight: "94%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    paddingTop: spacing.md,
  },
  editorHead: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.divider,
  },
  editorEyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 2,
  },
  editorTitle: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  previewFrame: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    height: 260,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  preview: { flex: 1, backgroundColor: "transparent" },
  previewLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  webPreviewWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
  },
  webPreviewCard: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 4,
    boxShadow: "0 6px 20px rgba(0,0,0,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  webPreviewRule: {
    width: 40,
    height: 2,
    marginBottom: 12,
  },
  webPreviewTitle: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  webPreviewSubtitle: {
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 6,
    textAlign: "center",
  },
  webPreviewFooter: {
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    marginTop: 12,
  },
  groupLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  segmentRow: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  segment: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  segmentActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  segmentText: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "600",
  },
  segmentTextActive: { color: colors.onBrandPrimary },
  swatch: {
    marginRight: spacing.sm,
    alignItems: "center",
    padding: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    minWidth: 68,
  },
  swatchActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  swatchDot: {
    width: 44,
    height: 44,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 4,
    position: "relative",
    overflow: "hidden",
  },
  swatchInk: {
    position: "absolute",
    left: 4,
    bottom: 4,
    width: 14,
    height: 14,
    borderRadius: 2,
  },
  swatchAccent: {
    position: "absolute",
    right: 4,
    top: 4,
    width: 14,
    height: 14,
    borderRadius: 2,
  },
  swatchLabel: {
    color: colors.onSurface,
    fontSize: 10,
    fontWeight: "600",
    maxWidth: 68,
    textAlign: "center",
  },
  fontChip: {
    marginRight: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  fontChipActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimary,
  },
  fontChipText: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "600",
  },
  fontChipTextActive: { color: colors.onBrandPrimary },
  fieldWrap: { marginTop: 8 },
  fieldLabel: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "700",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  field: {
    height: 42,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
    fontSize: 14,
  },
  editorFoot: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 0.5,
    borderTopColor: colors.divider,
  },
  footCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 4,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  footCancelText: {
    color: colors.onSurfaceSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  footSave: {
    flex: 2,
    flexDirection: "row",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brandPrimary,
  },
  footSaveText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
}));
