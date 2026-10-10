// Small chooser modal shown after the user picks one photo. Lets them
// decide between "Figure" (inline with a caption) and "Cover" (its own
// full page), pick a frame preset (Polaroid / Postcard / Album), and
// rotate the pixels (baked in via expo-image-manipulator so the change
// survives PDF export). Multi-photo picks skip this modal and go
// through the Photo Multi-Review screen instead.

import Feather from "@react-native-vector-icons/feather";
import { ActivityIndicator, Modal, Pressable, Text, TextInput, TouchableOpacity, View } from "react-native";

import { useCallback, useEffect, useState } from "react";
import type { ProcessedPhoto } from "@/src/lib/photo-import";
import { PHOTO_FRAMES, rotatePhoto, type PhotoFrame } from "@/src/lib/photo-suite";
import { makeStyles, spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

export type PhotoInsertStyle = "figure" | "cover";

interface Props {
  visible: boolean;
  photo: ProcessedPhoto | null;
  onClose: () => void;
  onConfirm: (
    photo: ProcessedPhoto,
    style: PhotoInsertStyle,
    frame: PhotoFrame,
  ) => void;
}

export function PhotoInsertOptions({
  visible,
  photo,
  onClose,
  onConfirm,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [caption, setCaption] = useState<string>("");
  const [frame, setFrame] = useState<PhotoFrame>("none");
  const [current, setCurrent] = useState<ProcessedPhoto | null>(null);
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    setCaption(photo?.caption ?? "");
    setFrame("none");
    setCurrent(photo);
  }, [photo]);

  const rotate = useCallback(async () => {
    if (!current || rotating) return;
    setRotating(true);
    try {
      const next = await rotatePhoto(current, 90);
      setCurrent(next);
    } finally {
      setRotating(false);
    }
  }, [current, rotating]);

  const commit = (style: PhotoInsertStyle) => {
    if (!current) return;
    const trimmed = caption.trim().slice(0, 120) || current.caption;
    onConfirm({ ...current, caption: trimmed }, style, frame);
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
          testID="photo-insert-options"
        >
          <View style={styles.handle} />
          <View style={styles.headRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>How should this photo appear?</Text>
              <Text style={styles.subtitle}>
                Big images are auto-resized to keep your document light.
              </Text>
            </View>
            <TouchableOpacity
              onPress={rotate}
              style={styles.rotateBtn}
              testID="photo-rotate-btn"
              disabled={rotating || !current}
            >
              {rotating ? (
                <ActivityIndicator size="small" color={colors.brandPrimary} />
              ) : (
                <Feather
                  name="rotate-cw"
                  size={16}
                  color={colors.brandPrimary}
                />
              )}
              <Text style={styles.rotateText}>
                {rotating ? "Rotating…" : "Rotate 90°"}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.groupLabel}>Caption</Text>
          <TextInput
            style={styles.captionInput}
            value={caption}
            onChangeText={setCaption}
            placeholder="Give this photo a caption"
            placeholderTextColor={colors.muted}
            maxLength={120}
            testID="photo-caption-input"
          />

          <Text style={styles.groupLabel}>Frame</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.md }}
          >
            {PHOTO_FRAMES.map((f) => {
              const active = frame === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  style={[styles.frameChip, active && styles.frameChipActive]}
                  onPress={() => setFrame(f.key)}
                  testID={`photo-frame-${f.key}`}
                >
                  <Text
                    style={[
                      styles.frameChipText,
                      active && styles.frameChipTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                  <Text
                    style={[
                      styles.frameChipHint,
                      active && styles.frameChipHintActive,
                    ]}
                    numberOfLines={1}
                  >
                    {f.hint}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.cardRow}>
            <TouchableOpacity
              style={styles.styleCard}
              onPress={() => commit("figure")}
              testID="photo-insert-figure"
            >
              <View style={styles.styleIcon}>
                <Feather name="image" size={22} color={colors.brandPrimary} />
              </View>
              <Text style={styles.styleTitle}>Figure</Text>
              <Text style={styles.styleHint}>
                Inline with your text and a tappable caption underneath.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.styleCard}
              onPress={() => commit("cover")}
              testID="photo-insert-cover"
            >
              <View style={styles.styleIcon}>
                <Feather name="award" size={22} color={colors.brandPrimary} />
              </View>
              <Text style={styles.styleTitle}>Cover</Text>
              <Text style={styles.styleHint}>
                Standalone full-page cover with your caption underneath.
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={styles.cancel}
            testID="photo-insert-cancel"
          >
            <Text style={styles.cancelText}>Cancel</Text>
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
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.divider,
    marginBottom: spacing.sm,
  },
  headRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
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
    marginBottom: spacing.md,
  },
  rotateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  rotateText: {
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
    marginTop: spacing.sm,
    marginBottom: 6,
  },
  captionInput: {
    height: 44,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
    fontSize: 14,
    marginBottom: spacing.md,
  },
  frameChip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    minWidth: 120,
  },
  frameChipActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimary,
  },
  frameChipText: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "700",
  },
  frameChipTextActive: { color: colors.onBrandPrimary },
  frameChipHint: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 2,
  },
  frameChipHintActive: { color: colors.onBrandPrimary },
  cardRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  styleCard: {
    flex: 1,
    padding: spacing.md,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
    gap: 6,
    minHeight: 130,
  },
  styleIcon: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  styleTitle: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "700",
    marginTop: 4,
  },
  styleHint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  cancel: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  cancelText: {
    color: colors.onSurfaceSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
}));
