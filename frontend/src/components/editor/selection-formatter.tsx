// Left-rail selection formatter. Sits pinned to the left edge of the
// editor screen; the "Aa" tab pokes out even when collapsed so the
// user can find it. When expanded, exposes four tools acting on the
// current selection / caret:
//   1. Font family — one of FONT_CATALOG + any custom-uploaded fonts
//   2. Font size   — a preset ladder covering "resume name" → footnote
//   3. Clear size  — reset font-size on the selection
//   4. Import      — drop a Cover or Body template into the document at
//                     a chosen position (Above = prior page, Below =
//                     next page, Same = inline at caret)
//
// Position selection is sticky per rail-open so the user can rapidly
// insert several items in the same direction without re-tapping.
//
// The parent editor screen owns the ref to whichever editor surface
// is mounted (RichEditor on native, WebEditor on web) and passes back
// simple callbacks — this component stays presentational.

import Feather from "@react-native-vector-icons/feather";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { CoverThumb } from "@/src/components/editor/cover-thumb";
import { FONT_CATALOG } from "@/src/components/editor/editor-constants";
import { AppFlatList } from "@/src/components/app-flat-list";
import { Slider } from "@/src/components/slider";
import { api } from "@/src/lib/api";
import { customiseCoverHtml } from "@/src/lib/cover-customize";
import { listCoverPresets, type CoverPreset } from "@/src/lib/cover-presets";
import { FONT_SIZE_STEPS, PAPER_TINT_SWATCHES } from "@/src/lib/selection-formatting";
import { useTheme, spacing } from "@/src/theme";

type ImportPosition = "above" | "below" | "same";

type Props = {
  onApplyFamily: (family: string) => void;
  onApplySize: (px: number) => void;
  onClearSize?: () => void;
  onImportTemplate: (templateId: string, position: ImportPosition) => void;
  onImportHtml?: (html: string, position: ImportPosition) => void;
  onApplyPaperTint?: (color: string | null, strength?: number) => void;
  extraFonts?: string[]; // user-uploaded fonts (Carpet)
  topInset?: number;     // pushes the rail below any header
};

type OpenMenu = "family" | "size" | "import" | "monogram" | "tint" | null;

const HEX_RE = /^#([0-9A-F]{6}|[0-9A-F]{3})$/i;
function isValidHex(v: string): boolean {
  return HEX_RE.test(v.trim());
}

export function SelectionFormatter({
  onApplyFamily,
  onApplySize,
  onClearSize,
  onImportTemplate,
  onImportHtml,
  onApplyPaperTint,
  extraFonts = [],
  topInset = 0,
}: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [expanded, setExpanded] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  // Live preview state for the Paper Tint picker. `tintColor` is the
  // last swatch / hex the writer picked; it survives the picker being
  // reopened. `tintStrength` is 0.05–1 (clamped by the slider). The
  // text input holds the custom-hex buffer the writer is typing.
  const [tintColor, setTintColor] = useState<string | null>(null);
  const [tintStrength, setTintStrength] = useState<number>(0.45);
  const [customHex, setCustomHex] = useState<string>("");
  // Generic Import rail defaults to "above" now that paper-use lives
  // on the dedicated Monogram Paper rail (which has its own position
  // chips with before/after/under). Keeping "same" ("Under") around
  // for generic covers was proving fragile.
  const [importPos, setImportPos] = useState<ImportPosition>("above");
  // Monogram Paper picker has its own position state so the writer
  // can place a motif as a new page (before/after) *or* stack it as
  // paper (under) without affecting the generic Import rail's chip
  // state. "Under" is the sensible default — the Monogram tab's
  // primary use is as paper.
  const [monogramPos, setMonogramPos] = useState<ImportPosition>("same");

  const closeMenu = useCallback(() => setOpenMenu(null), []);

  const families = [...extraFonts, ...FONT_CATALOG.map((f) => f.family)];

  // Full-HTML template list — used by the Import grid for live thumbnails.
  // Cached for an hour; fetched lazily the first time the user opens
  // the Import menu.
  // Fetch as soon as the Aa panel is expanded so the Monogram Paper
  // rail can decide whether to render itself (gated by
  // `monogramPapers.length > 0`) *before* the writer taps Import.
  // Previously this was `openMenu === "import"`, which meant the
  // dedicated Monogram Paper entry was invisible on first expand.
  const templatesQuery = useQuery({
    queryKey: ["templates-full"],
    queryFn: () => api.listTemplatesFull(),
    staleTime: 1000 * 60 * 60,
    enabled: expanded,
  });
  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);
  const covers = useMemo(() => templates.filter((t) => t.type === "cover"), [templates]);
  const bodies = useMemo(
    () =>
      templates.filter(
        (t) => t.type !== "cover" && t.type !== "monogram_paper",
      ),
    [templates],
  );
  // Monogram Paper motifs — decoration-only, no body text. Shown in a
  // dedicated picker (not the generic Import rail) with position
  // before / after / under.
  const monogramPapers = useMemo(
    () => templates.filter((t) => t.type === "monogram_paper"),
    [templates],
  );

  // User's saved Cover Studio presets. Re-reads AsyncStorage every time
  // the menu opens so brand-new presets show up immediately.
  const presetsQuery = useQuery({
    queryKey: ["cover-presets"],
    queryFn: () => listCoverPresets(),
    enabled: openMenu === "import",
    staleTime: 0,
  });
  // Build the "rendered HTML" for each preset once we have both the
  // preset list and the full template catalog.
  const presetsRaw = presetsQuery.data;
  const templatesRaw = templatesQuery.data;
  const presetsWithHtml = useMemo(() => {
    const ps = presetsRaw ?? [];
    const ts = templatesRaw ?? [];
    if (!ps.length || !ts.length) return [] as {
      preset: CoverPreset;
      renderedHtml: string;
      coverName: string;
    }[];
    const byId = new Map(ts.map((t) => [t.id, t]));
    return ps
      .map((p) => {
        const base = byId.get(p.coverId);
        if (!base) return null;
        return {
          preset: p,
          renderedHtml: customiseCoverHtml(base.html, p.config),
          coverName: base.name,
        };
      })
      .filter(Boolean) as {
        preset: CoverPreset;
        renderedHtml: string;
        coverName: string;
      }[];
  }, [presetsRaw, templatesRaw]);

  const handlePickTemplate = useCallback(
    (id: string) => {
      // We already have each template's full HTML cached in
      // `templatesQuery` (via /api/templates-full), so we can insert
      // directly instead of making a second /api/templates/{id} call.
      // The direct call was 404-ing in some environments and is an
      // unnecessary round-trip either way.
      const tpl = templates.find((t) => t.id === id);
      if (tpl?.html && onImportHtml) {
        onImportHtml(tpl.html, importPos);
      } else {
        onImportTemplate(id, importPos);
      }
      closeMenu();
    },
    [templates, onImportHtml, onImportTemplate, importPos, closeMenu],
  );

  const handlePickPreset = useCallback(
    (renderedHtml: string) => {
      onImportHtml?.(renderedHtml, importPos);
      closeMenu();
    },
    [onImportHtml, importPos, closeMenu],
  );

  return (
    <>
      <View
        pointerEvents="box-none"
        style={[styles.rail, { top: topInset + spacing.md }]}
        testID="selection-formatter-rail"
      >
        {expanded ? (
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Selected text</Text>
              <TouchableOpacity
                onPress={() => setExpanded(false)}
                hitSlop={10}
                testID="selection-formatter-collapse"
              >
                <Feather name="chevron-left" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>
              Highlight first, then pick a tool.
            </Text>

            <TouchableOpacity
              style={styles.dropdownRow}
              onPress={() => setOpenMenu("family")}
              testID="selection-formatter-family-open"
            >
              <View style={styles.dropdownLabelWrap}>
                <Text style={styles.dropdownLabel}>Font</Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>Choose…</Text>
              </View>
              <Feather name="chevron-down" size={16} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dropdownRow}
              onPress={() => setOpenMenu("size")}
              testID="selection-formatter-size-open"
            >
              <View style={styles.dropdownLabelWrap}>
                <Text style={styles.dropdownLabel}>Size</Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>Choose…</Text>
              </View>
              <Feather name="chevron-down" size={16} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.dropdownRow, styles.importRow]}
              onPress={() => setOpenMenu("import")}
              testID="selection-formatter-import-open"
            >
              <View style={styles.dropdownLabelWrap}>
                <Text style={styles.dropdownLabel}>Import</Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>
                  Cover · Body
                </Text>
              </View>
              <Feather name="chevron-down" size={16} color={colors.muted} />
            </TouchableOpacity>

            {monogramPapers.length > 0 ? (
              <TouchableOpacity
                style={styles.dropdownRow}
                onPress={() => setOpenMenu("monogram")}
                testID="selection-formatter-monogram-open"
              >
                <View style={styles.dropdownLabelWrap}>
                  <Text style={styles.dropdownLabel}>Monogram Paper</Text>
                  <Text style={styles.dropdownValue} numberOfLines={1}>
                    {monogramPapers.length} motif
                    {monogramPapers.length === 1 ? "" : "s"} · before · after · under
                  </Text>
                </View>
                <Feather name="droplet" size={14} color={colors.muted} />
              </TouchableOpacity>
            ) : null}

            {onApplyPaperTint ? (
              <TouchableOpacity
                style={styles.dropdownRow}
                onPress={() => setOpenMenu("tint")}
                testID="selection-formatter-tint-open"
              >
                <View style={styles.dropdownLabelWrap}>
                  <Text style={styles.dropdownLabel}>Paper tint</Text>
                  <Text style={styles.dropdownValue} numberOfLines={1}>
                    Choose colour
                  </Text>
                </View>
                <Feather name="droplet" size={14} color={colors.muted} />
              </TouchableOpacity>
            ) : null}

            {onClearSize ? (
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={onClearSize}
                testID="selection-formatter-clear-size"
              >
                <Feather name="rotate-ccw" size={13} color={colors.brandPrimary} />
                <Text style={styles.clearBtnText}>Clear size</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <TouchableOpacity
            style={styles.tab}
            onPress={() => setExpanded(true)}
            testID="selection-formatter-open"
            accessibilityLabel="Open selection font, size, and import tools"
          >
            <Text style={styles.tabText}>Aa</Text>
            <Feather name="chevron-right" size={14} color={colors.onBrandPrimary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Font family menu */}
      <Modal
        visible={openMenu === "family"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Font for selection</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <AppFlatList
              data={families}
              keyExtractor={(item) => item}
              style={{ maxHeight: 460 }}
              thickScrollbar
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={() => {
                    onApplyFamily(item);
                    closeMenu();
                  }}
                  testID={`selection-formatter-family-${item}`}
                >
                  <Text
                    style={[styles.menuRowText, { fontFamily: item }]}
                    numberOfLines={1}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Font size menu */}
      <Modal
        visible={openMenu === "size"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Size for selection</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <AppFlatList
              data={FONT_SIZE_STEPS}
              keyExtractor={(item) => String(item)}
              style={{ maxHeight: 460 }}
              thickScrollbar
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.sizeRow}
                  onPress={() => {
                    onApplySize(item);
                    closeMenu();
                  }}
                  testID={`selection-formatter-size-${item}`}
                >
                  <Text
                    style={[
                      styles.sizePreview,
                      {
                        // Clamp preview so super-large sizes don't blow
                        // the modal, but keep the visual proportion.
                        fontSize: Math.min(item, 44),
                        color: colors.onSurface,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    Aa
                  </Text>
                  <Text style={styles.sizeLabel}>{item} px</Text>
                </TouchableOpacity>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Import template menu — compact grid of covers + bodies */}
      <Modal
        visible={openMenu === "import"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable style={[styles.menuCard, styles.importCard]} onPress={() => {}}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Import at…</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>

            {/* Position chips — "Under" is deliberately absent on
                the generic Import rail; it lives on the Monogram
                Paper picker only, where it's reliable. */}
            <View style={styles.posRow}>
              {(
                [
                  { k: "above", label: "Above", hint: "Prior page" },
                  { k: "below", label: "Below", hint: "Next page" },
                ] as const
              ).map((p) => {
                const active = importPos === p.k;
                return (
                  <TouchableOpacity
                    key={p.k}
                    onPress={() => setImportPos(p.k as ImportPosition)}
                    style={[
                      styles.posChip,
                      active && styles.posChipActive,
                    ]}
                    testID={`selection-formatter-import-pos-${p.k}`}
                  >
                    <Text
                      style={[
                        styles.posChipLabel,
                        active && styles.posChipLabelActive,
                      ]}
                    >
                      {p.label}
                    </Text>
                    <Text
                      style={[
                        styles.posChipHint,
                        active && styles.posChipHintActive,
                      ]}
                    >
                      {p.hint}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Templates grid */}
            {templatesQuery.isLoading ? (
              <View style={styles.loading}>
                <ActivityIndicator size="small" color={colors.brandPrimary} />
              </View>
            ) : (
              <AppFlatList
                data={[
                  ...(presetsWithHtml.length
                    ? [{ _group: "PRESETS" } as const]
                    : []),
                  ...presetsWithHtml.map((p) => ({
                    _preset: p,
                    id: p.preset.id,
                  })),
                  ...(covers.length ? [{ _group: "COVERS" } as const] : []),
                  ...covers,
                  ...(bodies.length ? [{ _group: "BODIES" } as const] : []),
                  ...bodies,
                ]}
                keyExtractor={(item: any) => item._group ?? item.id}
                style={{ maxHeight: 460 }}
                thickScrollbar
                numColumns={2}
                columnWrapperStyle={{ gap: 10 }}
                contentContainerStyle={{ padding: 12, gap: 10 }}
                renderItem={({ item }: { item: any }) => {
                  if (item._group) {
                    const label =
                      item._group === "PRESETS"
                        ? "My presets"
                        : item._group === "COVERS"
                          ? "Covers"
                          : "Document bodies";
                    return (
                      <View style={styles.gridHeader}>
                        <Text style={styles.gridHeaderText}>{label}</Text>
                      </View>
                    );
                  }
                  if (item._preset) {
                    const { preset, renderedHtml, coverName } = item._preset;
                    return (
                      <TouchableOpacity
                        style={styles.gridCard}
                        onPress={() => handlePickPreset(renderedHtml)}
                        testID={`selection-formatter-import-preset-${preset.id}`}
                      >
                        <CoverThumb html={renderedHtml} />
                        <Text style={styles.gridTitle} numberOfLines={2}>
                          {preset.name}
                        </Text>
                        <Text style={styles.gridTier} numberOfLines={1}>
                          Preset · {coverName}
                        </Text>
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      style={styles.gridCard}
                      onPress={() => handlePickTemplate(item.id)}
                      testID={`selection-formatter-import-${item.id}`}
                    >
                      {item.html ? (
                        <CoverThumb html={item.html} />
                      ) : (
                        <View style={styles.gridIcon}>
                          <Feather
                            name={item.type === "cover" ? "image" : "file-text"}
                            size={18}
                            color={colors.brandPrimary}
                          />
                        </View>
                      )}
                      <Text style={styles.gridTitle} numberOfLines={2}>
                        {item.name}
                      </Text>
                      <Text style={styles.gridTier}>{item.min_tier}</Text>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Monogram Paper picker — decoration-only motifs layered as
          paper (under), prior page (above), or next page (below).
          "Under" lives here because stacking a motif as paper is
          reliable thanks to text-stripped source HTML; the generic
          Import rail intentionally omits that chip. */}
      <Modal
        visible={openMenu === "monogram"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable
            style={[styles.menuCard, styles.importCard]}
            onPress={() => {}}
          >
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Monogram Paper</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>

            <View style={styles.posRow}>
              {(
                [
                  { k: "above", label: "Before", hint: "Prior page" },
                  { k: "below", label: "After", hint: "Next page" },
                  { k: "same", label: "Under", hint: "As paper" },
                ] as const
              ).map((p) => {
                const active = monogramPos === p.k;
                return (
                  <TouchableOpacity
                    key={p.k}
                    onPress={() => setMonogramPos(p.k as ImportPosition)}
                    style={[
                      styles.posChip,
                      active && styles.posChipActive,
                    ]}
                    testID={`selection-formatter-monogram-pos-${p.k}`}
                  >
                    <Text
                      style={[
                        styles.posChipLabel,
                        active && styles.posChipLabelActive,
                      ]}
                    >
                      {p.label}
                    </Text>
                    <Text
                      style={[
                        styles.posChipHint,
                        active && styles.posChipHintActive,
                      ]}
                    >
                      {p.hint}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <AppFlatList
              data={monogramPapers}
              keyExtractor={(item) => item.id}
              style={{ maxHeight: 460 }}
              thickScrollbar
              numColumns={2}
              columnWrapperStyle={{ gap: 10 }}
              contentContainerStyle={{ padding: 12, gap: 10 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.importTile}
                  onPress={() => {
                    if (item.html && onImportHtml) {
                      onImportHtml(item.html, monogramPos);
                    } else {
                      onImportTemplate(item.id, monogramPos);
                    }
                    closeMenu();
                  }}
                  testID={`selection-formatter-monogram-${item.id}`}
                >
                  <View style={styles.importThumb}>
                    <CoverThumb html={item.html ?? ""} />
                  </View>
                  <Text style={styles.importTileName} numberOfLines={1}>
                    {item.name}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Paper tint picker — tints the `.mee-paper-bg` watermark to a
          brand colour so writers can brand their resume paper. */}
      <Modal
        visible={openMenu === "tint"}
        transparent
        animationType="fade"
        onRequestClose={closeMenu}
      >
        <Pressable style={styles.menuBackdrop} onPress={closeMenu}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Paper tint</Text>
              <TouchableOpacity onPress={closeMenu} hitSlop={10}>
                <Feather name="x" size={18} color={colors.onSurface} />
              </TouchableOpacity>
            </View>
            <View style={styles.tintHint}>
              <Text style={styles.tintHintText}>
                Pick a brand colour and the paper watermark blends to
                match. &ldquo;No tint&rdquo; removes any colour wash.
              </Text>
            </View>
            <View style={styles.tintGrid}>
              <TouchableOpacity
                style={styles.tintClear}
                onPress={() => {
                  setTintColor(null);
                  onApplyPaperTint?.(null);
                }}
                testID="selection-formatter-tint-clear"
              >
                <View style={styles.tintClearSwatch}>
                  <Feather name="x" size={14} color={colors.onSurface} />
                </View>
                <Text style={styles.tintClearLabel}>No tint</Text>
              </TouchableOpacity>
              {PAPER_TINT_SWATCHES.map((sw) => {
                const active = tintColor === sw.color;
                return (
                  <TouchableOpacity
                    key={sw.key}
                    style={[
                      styles.tintItem,
                      active && styles.tintItemActive,
                    ]}
                    onPress={() => {
                      setTintColor(sw.color);
                      onApplyPaperTint?.(sw.color, tintStrength);
                    }}
                    testID={`selection-formatter-tint-${sw.key}`}
                  >
                    <View
                      style={[
                        styles.tintSwatch,
                        { backgroundColor: sw.color },
                      ]}
                    />
                    <Text style={styles.tintLabel} numberOfLines={1}>
                      {sw.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* --- Strength slider: subtle → bold. */}
            <View style={styles.tintSection}>
              <View style={styles.tintSectionHeader}>
                <Text style={styles.tintSectionLabel}>Strength</Text>
                <Text style={styles.tintSectionValue}>
                  {Math.round(tintStrength * 100)}%
                </Text>
              </View>
              <Slider
                value={Math.round(tintStrength * 100)}
                min={5}
                max={100}
                step={1}
                fillColor={tintColor || colors.brandPrimary}
                thumbColor={tintColor || colors.brandPrimary}
                trackColor={colors.border}
                onChange={(v) => {
                  if (!Number.isFinite(v)) return;
                  setTintStrength(v / 100);
                }}
                onComplete={(v) => {
                  if (!Number.isFinite(v)) return;
                  const next = Math.max(0.05, Math.min(1, v / 100));
                  setTintStrength(next);
                  if (tintColor) onApplyPaperTint?.(tintColor, next);
                }}
                testID="selection-formatter-tint-strength"
              />
              <Text style={styles.tintScaleHint}>
                <Text style={{ fontWeight: "700" }}>Subtle</Text>
                <Text> · gentle brand hint</Text>
                <Text style={{ fontWeight: "700" }}>  →  Bold</Text>
                <Text> · heavy wash for pitch pages</Text>
              </Text>
            </View>

            {/* --- Custom hex: match a client logo exactly. */}
            <View style={styles.tintSection}>
              <Text style={styles.tintSectionLabel}>Custom colour</Text>
              <View style={styles.tintHexRow}>
                <View
                  style={[
                    styles.tintHexSwatch,
                    {
                      backgroundColor: isValidHex(customHex)
                        ? customHex
                        : colors.surfaceSecondary,
                    },
                  ]}
                />
                <TextInput
                  value={customHex}
                  onChangeText={(t) => {
                    // Normalise: always start with '#', uppercase.
                    let next = t.toUpperCase().replace(/[^#0-9A-F]/g, "");
                    if (next && !next.startsWith("#")) next = `#${next}`;
                    if (next.length > 7) next = next.slice(0, 7);
                    setCustomHex(next);
                  }}
                  // Apply inline on return / blur — the writer never
                  // has to find and tap a separate Apply button, and
                  // "nothing happens on swatch tap" confusion goes
                  // away because every valid input applies instantly.
                  onSubmitEditing={() => {
                    if (!isValidHex(customHex)) return;
                    setTintColor(customHex);
                    onApplyPaperTint?.(customHex, tintStrength);
                  }}
                  onBlur={() => {
                    if (!isValidHex(customHex)) return;
                    setTintColor(customHex);
                    onApplyPaperTint?.(customHex, tintStrength);
                  }}
                  returnKeyType="done"
                  placeholder="#RRGGBB"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={styles.tintHexInput}
                  maxLength={7}
                  testID="selection-formatter-tint-hex-input"
                />
              </View>
              <Text style={styles.tintScaleHint}>
                Type a 6-digit hex (e.g. #4F46E5) and tap return —
                the paper tints instantly. No apply button needed.
              </Text>
              {!tintColor ? (
                <View style={styles.tintNoPaperHint}>
                  <Feather
                    name="info"
                    size={12}
                    color={colors.brandPrimary}
                  />
                  <Text style={styles.tintNoPaperHintText}>
                    Nothing changing when you pick a swatch? Import a
                    Monogram Paper first (left-rail → Monogram Paper
                    → Under) so there&apos;s paper to tint.
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    rail: {
      position: "absolute",
      left: 0,
      zIndex: 20,
    },
    tab: {
      backgroundColor: colors.brandPrimary,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      shadowColor: "#000",
      shadowOpacity: 0.15,
      shadowRadius: 6,
      shadowOffset: { width: 1, height: 2 },
      elevation: 3,
    },
    tabText: {
      color: colors.onBrandPrimary,
      fontWeight: "700",
      fontSize: 14,
      letterSpacing: 0.3,
    },
    panel: {
      backgroundColor: colors.surface,
      borderTopRightRadius: 14,
      borderBottomRightRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 12,
      width: 176,
      borderWidth: 1,
      borderLeftWidth: 0,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOpacity: 0.15,
      shadowRadius: 8,
      shadowOffset: { width: 2, height: 2 },
      elevation: 4,
    },
    panelHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    panelTitle: {
      color: colors.onSurface,
      fontWeight: "700",
      fontSize: 12,
      letterSpacing: 0.4,
      textTransform: "uppercase",
    },
    hint: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 15,
      marginBottom: 10,
    },
    dropdownRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 8,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 8,
    },
    importRow: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.brandPrimary,
    },
    dropdownLabelWrap: { flex: 1, marginRight: 6 },
    dropdownLabel: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "600",
      letterSpacing: 0.3,
      textTransform: "uppercase",
    },
    dropdownValue: { color: colors.onSurface, fontSize: 13, fontWeight: "600" },
    clearBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 6,
      paddingHorizontal: 4,
    },
    clearBtnText: {
      color: colors.brandPrimary,
      fontWeight: "600",
      fontSize: 12,
    },
    menuBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.35)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    menuCard: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
    },
    importCard: { maxWidth: 420 },
    menuHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    menuTitle: { color: colors.onSurface, fontSize: 15, fontWeight: "700" },
    menuRow: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    menuRowText: { color: colors.onSurface, fontSize: 14 },
    sizeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 12,
    },
    sizePreview: {
      flex: 1,
      fontWeight: "500",
    },
    sizeLabel: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: "700",
      letterSpacing: 0.4,
      minWidth: 54,
      textAlign: "right",
    },

    // --- Import grid ---
    posRow: {
      flexDirection: "row",
      gap: 6,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 4,
    },
    posChip: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: "center",
    },
    posChipActive: {
      backgroundColor: colors.brandPrimary,
      borderColor: colors.brandPrimary,
    },
    posChipLabel: {
      color: colors.onSurface,
      fontSize: 13,
      fontWeight: "700",
    },
    posChipLabelActive: { color: colors.onBrandPrimary },
    posChipHint: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 2,
    },
    posChipHintActive: { color: colors.onBrandPrimary, opacity: 0.85 },
    gridHeader: {
      width: "100%",
      paddingTop: 4,
      paddingBottom: 2,
    },
    gridHeaderText: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "700",
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    gridCard: {
      flex: 1,
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 10,
      padding: 8,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 6,
    },
    gridIcon: {
      width: 30,
      height: 30,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
      marginBottom: 6,
    },
    gridTitle: {
      color: colors.onSurface,
      fontSize: 12,
      fontWeight: "600",
      lineHeight: 15,
    },
    gridTier: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "700",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      marginTop: 4,
    },
    loading: { paddingVertical: 32, alignItems: "center" },

    // --- Paper tint picker ---
    tintHint: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 4,
    },
    tintHintText: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 16,
    },
    tintGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      padding: 12,
      gap: 10,
    },
    tintClear: {
      width: "30%",
      alignItems: "center",
      gap: 6,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    tintClearSwatch: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    tintClearLabel: {
      color: colors.onSurface,
      fontSize: 11,
      fontWeight: "700",
    },
    tintItem: {
      width: "30%",
      alignItems: "center",
      gap: 6,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSecondary,
    },
    tintSwatch: {
      width: 38,
      height: 38,
      borderRadius: 19,
      borderWidth: 2,
      borderColor: "rgba(255,255,255,0.6)",
    },
    tintLabel: {
      color: colors.onSurface,
      fontSize: 11,
      fontWeight: "600",
    },
    tintItemActive: {
      borderColor: colors.brandPrimary,
      borderWidth: 2,
    },
    tintSection: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      marginTop: 4,
      gap: 6,
    },
    tintSectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    tintSectionLabel: {
      color: colors.onSurface,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 0.4,
    },
    tintSectionValue: {
      color: colors.brandPrimary,
      fontSize: 12,
      fontWeight: "700",
    },
    tintScaleHint: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 14,
    },
    tintHexRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    tintHexSwatch: {
      width: 28,
      height: 28,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tintHexInput: {
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      color: colors.onSurface,
      fontFamily: "Menlo",
      fontSize: 13,
      backgroundColor: colors.surfaceSecondary,
    },
    tintHexApply: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: colors.brandPrimary,
    },
    tintHexApplyDisabled: {
      opacity: 0.4,
    },
    tintHexApplyText: {
      color: colors.onBrandPrimary,
      fontSize: 12,
      fontWeight: "800",
    },
    tintNoPaperHint: {
      marginTop: 8,
      padding: 10,
      borderRadius: 8,
      backgroundColor: colors.brandTertiary,
      borderWidth: 1,
      borderColor: colors.brandPrimary,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
    },
    tintNoPaperHintText: {
      flex: 1,
      color: colors.onSurface,
      fontSize: 11,
      lineHeight: 15,
      fontWeight: "600",
    },
  });
}
