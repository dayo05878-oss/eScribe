// Cover Art Studio — a photo-driven cover generator that lives inside
// the Cover Options tab. Writers pick a photo, type a title/subtitle,
// pick a palette, font and overlay style, and the studio saves the
// result as an ad-hoc Cover Option (using the same __coverart_html__
// override slot the Home Go button knows how to consume).

import Feather from "@react-native-vector-icons/feather";
import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { COVER_FONTS, COVER_PALETTES } from "@/src/lib/cover-customize";
import {
  pickAndProcessPhotos,
  type ProcessedPhoto,
} from "@/src/lib/photo-import";
import {
  buildCoverArtHtml,
  coverArtToConfig,
} from "@/src/lib/photo-suite";
import { useWriterPrefs } from "@/src/lib/writer-prefs";
import { makeStyles, spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

type Overlay = "gradient" | "band" | "framed" | "clear";

const OVERLAYS: { key: Overlay; label: string; hint: string }[] = [
  { key: "gradient", label: "Gradient", hint: "Softens the bottom half" },
  { key: "band", label: "Band", hint: "Bold text on a bottom band" },
  { key: "framed", label: "Framed", hint: "Border around the photo" },
  { key: "clear", label: "Clear", hint: "Text over the raw photo" },
];

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function CoverArtStudio({ visible, onClose }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const prefs = useWriterPrefs();

  const [photo, setPhoto] = useState<ProcessedPhoto | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [footer, setFooter] = useState("");
  const [paletteKey, setPaletteKey] = useState("midnight");
  const [font, setFont] = useState<string>("Fraunces");
  const [overlay, setOverlay] = useState<Overlay>("gradient");
  const [picking, setPicking] = useState(false);

  const reset = useCallback(() => {
    setPhoto(null);
    setTitle("");
    setSubtitle("");
    setFooter("");
    setPaletteKey("midnight");
    setFont("Fraunces");
    setOverlay("gradient");
  }, []);

  const pick = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const photos = await pickAndProcessPhotos({ multiple: false });
      if (photos?.[0]) setPhoto(photos[0]);
    } finally {
      setPicking(false);
    }
  };

  const canSave = photo !== null && title.trim().length > 0;

  const save = async () => {
    if (!photo) return;
    const config = coverArtToConfig({
      photo,
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      footer: footer.trim() || undefined,
      paletteKey,
      fontFamily: font,
      overlay,
    });
    // A unique synthetic id — Home's Go button spots the coverart html
    // override in the config and prepends it directly (no template
    // fetch needed).
    const id = `coverart_${Date.now().toString(36)}`;
    await prefs.setCoverOptionId(id);
    await prefs.setCoverConfig(config);
    onClose();
    reset();
  };

  const activePalette =
    COVER_PALETTES.find((p) => p.key === paletteKey) ?? COVER_PALETTES[0];

  // Lightweight visual mock — no WebView here, keeps the studio snappy.
  const overlayBg =
    overlay === "gradient" || overlay === "band"
      ? "rgba(0,0,0,0.5)"
      : "transparent";
  const ink =
    overlay === "gradient" || overlay === "band"
      ? "#FFFFFF"
      : activePalette.ink;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
          onPress={() => {}}
        >
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>COVER ART STUDIO</Text>
              <Text style={styles.title}>Photo → Cover</Text>
            </View>
            <TouchableOpacity
              onPress={reset}
              style={styles.resetBtn}
              testID="coverart-reset"
            >
              <Feather name="rotate-ccw" size={13} color={colors.muted} />
              <Text style={styles.resetText}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={12}
              style={{ marginLeft: 12 }}
            >
              <Feather name="x" size={22} color={colors.onSurface} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flexGrow: 0 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: spacing.lg }}
          >
            {/* Preview */}
            <View style={styles.previewFrame}>
              {photo ? (
                <View style={styles.previewCard}>
                  <Image
                    source={{ uri: photo.dataUri }}
                    style={styles.previewImg}
                  />
                  <View
                    style={[
                      styles.previewOverlay,
                      { backgroundColor: overlayBg },
                      overlay === "framed"
                        ? {
                            margin: 16,
                            borderWidth: 2,
                            borderColor: activePalette.accent,
                          }
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.previewTitle,
                        {
                          color: ink,
                          fontFamily:
                            Platform.OS === "web"
                              ? (font as any)
                              : undefined,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {title || "Your title"}
                    </Text>
                    {subtitle ? (
                      <Text
                        style={[styles.previewSub, { color: ink }]}
                        numberOfLines={1}
                      >
                        {subtitle}
                      </Text>
                    ) : null}
                    {footer ? (
                      <Text
                        style={[styles.previewFooter, { color: ink }]}
                      >
                        {footer}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.pickCTA}
                  onPress={pick}
                  disabled={picking}
                  testID="coverart-pick"
                >
                  {picking ? (
                    <ActivityIndicator color={colors.brandPrimary} />
                  ) : (
                    <Feather
                      name="image"
                      size={30}
                      color={colors.brandPrimary}
                    />
                  )}
                  <Text style={styles.pickCTAText}>
                    {picking ? "Loading…" : "Pick a photo"}
                  </Text>
                  <Text style={styles.pickCTAHint}>
                    JPG · PNG · WebP · up to 1600 px longest edge
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {photo ? (
              <TouchableOpacity
                onPress={pick}
                style={styles.replacePhotoBtn}
                testID="coverart-replace"
              >
                <Feather name="refresh-cw" size={12} color={colors.brandPrimary} />
                <Text style={styles.replacePhotoText}>Replace photo</Text>
              </TouchableOpacity>
            ) : null}

            <Text style={styles.groupLabel}>TITLE</Text>
            <TextInput
              style={styles.field}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Field Notes 2026"
              placeholderTextColor={colors.muted}
              testID="coverart-title"
              maxLength={80}
            />

            <Text style={styles.groupLabel}>SUBTITLE</Text>
            <TextInput
              style={styles.field}
              value={subtitle}
              onChangeText={setSubtitle}
              placeholder="Optional"
              placeholderTextColor={colors.muted}
              testID="coverart-subtitle"
              maxLength={120}
            />

            <Text style={styles.groupLabel}>FOOTER</Text>
            <TextInput
              style={styles.field}
              value={footer}
              onChangeText={setFooter}
              placeholder="Optional · e.g. Volume II · Spring"
              placeholderTextColor={colors.muted}
              testID="coverart-footer"
              maxLength={80}
            />

            <Text style={styles.groupLabel}>OVERLAY</Text>
            <View style={styles.overlayRow}>
              {OVERLAYS.map((o) => {
                const active = overlay === o.key;
                return (
                  <TouchableOpacity
                    key={o.key}
                    style={[styles.overlayChip, active && styles.overlayChipActive]}
                    onPress={() => setOverlay(o.key)}
                    testID={`coverart-overlay-${o.key}`}
                  >
                    <Text
                      style={[
                        styles.overlayChipText,
                        active && styles.overlayChipTextActive,
                      ]}
                    >
                      {o.label}
                    </Text>
                    <Text
                      style={[
                        styles.overlayChipHint,
                        active && styles.overlayChipHintActive,
                      ]}
                      numberOfLines={1}
                    >
                      {o.hint}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.groupLabel}>PALETTE</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm }}
            >
              {COVER_PALETTES.map((p) => {
                const active = paletteKey === p.key;
                return (
                  <TouchableOpacity
                    key={p.key}
                    style={[styles.paletteChip, active && styles.paletteChipActive]}
                    onPress={() => setPaletteKey(p.key)}
                    testID={`coverart-palette-${p.key}`}
                  >
                    <View
                      style={[styles.paletteDot, { backgroundColor: p.bg }]}
                    >
                      <View
                        style={{
                          position: "absolute",
                          right: 3,
                          top: 3,
                          width: 10,
                          height: 10,
                          backgroundColor: p.accent,
                          borderRadius: 2,
                        }}
                      />
                    </View>
                    <Text style={styles.paletteChipText}>{p.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.groupLabel}>FONT</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm }}
            >
              {COVER_FONTS.map((f) => {
                const active = font === f;
                return (
                  <TouchableOpacity
                    key={f}
                    style={[styles.fontChip, active && styles.fontChipActive]}
                    onPress={() => setFont(f)}
                    testID={`coverart-font-${f}`}
                  >
                    <Text
                      style={[
                        styles.fontChipText,
                        active && styles.fontChipTextActive,
                        Platform.OS === "web"
                          ? ({ fontFamily: f } as any)
                          : undefined,
                      ]}
                    >
                      {f}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </ScrollView>

          <View style={styles.foot}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.footCancel}
              testID="coverart-cancel"
            >
              <Text style={styles.footCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={save}
              disabled={!canSave}
              style={[styles.footSave, !canSave && { opacity: 0.5 }]}
              testID="coverart-save"
            >
              <Feather name="check" size={14} color={colors.onBrandPrimary} />
              <Text style={styles.footSaveText}>Use as cover</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Preview-only export for tests / other consumers.
export function _previewCoverArtHtml(
  photo: ProcessedPhoto,
  title: string,
): string {
  return buildCoverArtHtml({ photo, title, paletteKey: "midnight" });
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "94%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    paddingTop: spacing.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.divider,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 2,
  },
  title: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  resetText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  previewFrame: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    aspectRatio: 3 / 4,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "stretch",
    justifyContent: "center",
  },
  previewCard: { flex: 1, position: "relative" },
  previewImg: { flex: 1, width: "100%", height: "100%" },
  previewOverlay: {
    position: "absolute",
    inset: 0,
    padding: 20,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  previewTitle: {
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.6,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  previewSub: {
    fontSize: 13,
    fontStyle: "italic",
    marginTop: 6,
    textShadowColor: "rgba(0,0,0,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  previewFooter: {
    fontSize: 10,
    letterSpacing: 3,
    marginTop: 12,
    fontWeight: "700",
  },
  pickCTA: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: 8,
  },
  pickCTAText: {
    color: colors.brandPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  pickCTAHint: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
  },
  replacePhotoBtn: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
    marginRight: spacing.xl,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  replacePhotoText: {
    color: colors.brandPrimary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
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
  field: {
    height: 42,
    marginHorizontal: spacing.xl,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
    fontSize: 14,
  },
  overlayRow: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  overlayChip: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  overlayChipActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimary,
  },
  overlayChipText: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "700",
  },
  overlayChipTextActive: { color: colors.onBrandPrimary },
  overlayChipHint: {
    color: colors.muted,
    fontSize: 9,
    marginTop: 2,
  },
  overlayChipHintActive: { color: colors.onBrandPrimary },
  paletteChip: {
    alignItems: "center",
    padding: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginLeft: spacing.sm,
  },
  paletteChipActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  paletteDot: {
    width: 32,
    height: 32,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 3,
    position: "relative",
    overflow: "hidden",
  },
  paletteChipText: {
    color: colors.onSurface,
    fontSize: 9,
    fontWeight: "600",
    maxWidth: 60,
    textAlign: "center",
  },
  fontChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    marginLeft: spacing.sm,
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
  foot: {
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
