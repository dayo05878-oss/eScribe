// Multi-photo review sheet.
//
// Shown after the writer picks 2+ photos from the library. Each row has:
//   • preview thumbnail
//   • inline caption editor
//   • rotate button (bakes 90° into the pixels)
//   • up/down reorder arrows
//   • remove
// Plus a document-wide frame chooser at the top so all photos share
// the same treatment. Confirms as an in-order array of processed
// photos + a picked frame.

import Feather from "@react-native-vector-icons/feather";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, Text, TextInput, TouchableOpacity, View } from "react-native";

import type { ProcessedPhoto } from "@/src/lib/photo-import";
import {
  movePhoto,
  PHOTO_FRAMES,
  rotatePhoto,
  type PhotoFrame,
} from "@/src/lib/photo-suite";
import { makeStyles, spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

interface Props {
  visible: boolean;
  photos: ProcessedPhoto[];
  onClose: () => void;
  onConfirm: (photos: ProcessedPhoto[], frame: PhotoFrame) => void;
}

export function PhotoMultiReview({ visible, photos, onClose, onConfirm }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [items, setItems] = useState<ProcessedPhoto[]>([]);
  const [frame, setFrame] = useState<PhotoFrame>("none");
  const [rotatingIdx, setRotatingIdx] = useState<number | null>(null);

  useEffect(() => {
    if (visible) {
      setItems(photos);
      setFrame("none");
    }
  }, [visible, photos]);

  const move = useCallback((idx: number, dir: "up" | "down") => {
    setItems((prev) => movePhoto(prev, idx, dir));
  }, []);

  const remove = useCallback((idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const rename = useCallback((idx: number, caption: string) => {
    setItems((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, caption } : p)),
    );
  }, []);

  const rotate = useCallback(
    async (idx: number) => {
      if (rotatingIdx !== null) return;
      setRotatingIdx(idx);
      try {
        const target = items[idx];
        if (!target) return;
        const next = await rotatePhoto(target, 90);
        setItems((prev) => prev.map((p, i) => (i === idx ? next : p)));
      } finally {
        setRotatingIdx(null);
      }
    },
    [items, rotatingIdx],
  );

  const confirm = () => {
    if (items.length === 0) {
      onClose();
      return;
    }
    onConfirm(items, frame);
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
          testID="photo-multi-review"
        >
          <View style={styles.handle} />
          <View style={styles.headRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Review {items.length} photos</Text>
              <Text style={styles.subtitle}>
                Reorder, rotate, rename or remove. Every photo lands on its
                own page in the document.
              </Text>
            </View>
          </View>

          <Text style={styles.groupLabel}>Frame preset · applies to all</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm }}
          >
            {PHOTO_FRAMES.map((f) => {
              const active = frame === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  style={[styles.frameChip, active && styles.frameChipActive]}
                  onPress={() => setFrame(f.key)}
                  testID={`multi-frame-${f.key}`}
                >
                  <Text
                    style={[
                      styles.frameChipText,
                      active && styles.frameChipTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView
            style={styles.list}
            keyboardShouldPersistTaps="handled"
          >
            {items.map((p, idx) => (
              <View
                key={idx}
                style={styles.row}
                testID={`multi-photo-row-${idx}`}
              >
                <View style={styles.thumbWrap}>
                  <Image source={{ uri: p.dataUri }} style={styles.thumb} />
                  {rotatingIdx === idx ? (
                    <View style={styles.thumbSpinner}>
                      <ActivityIndicator color={colors.brandPrimary} />
                    </View>
                  ) : null}
                </View>
                <View style={styles.rowMeta}>
                  <TextInput
                    style={styles.rowCaption}
                    value={p.caption}
                    onChangeText={(v) => rename(idx, v)}
                    placeholder="Caption"
                    placeholderTextColor={colors.muted}
                    testID={`multi-photo-caption-${idx}`}
                  />
                  <Text style={styles.rowMetaText}>
                    #{idx + 1} · {p.width}×{p.height}
                  </Text>
                </View>
                <View style={styles.rowActions}>
                  <TouchableOpacity
                    style={[styles.iconBtn, idx === 0 && styles.iconBtnDisabled]}
                    disabled={idx === 0}
                    onPress={() => move(idx, "up")}
                    testID={`multi-photo-up-${idx}`}
                    hitSlop={6}
                  >
                    <Feather
                      name="chevron-up"
                      size={16}
                      color={idx === 0 ? colors.muted : colors.onSurface}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.iconBtn,
                      idx === items.length - 1 && styles.iconBtnDisabled,
                    ]}
                    disabled={idx === items.length - 1}
                    onPress={() => move(idx, "down")}
                    testID={`multi-photo-down-${idx}`}
                    hitSlop={6}
                  >
                    <Feather
                      name="chevron-down"
                      size={16}
                      color={
                        idx === items.length - 1
                          ? colors.muted
                          : colors.onSurface
                      }
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => rotate(idx)}
                    testID={`multi-photo-rotate-${idx}`}
                    disabled={rotatingIdx !== null}
                    hitSlop={6}
                  >
                    <Feather
                      name="rotate-cw"
                      size={14}
                      color={colors.brandPrimary}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => remove(idx)}
                    testID={`multi-photo-remove-${idx}`}
                    hitSlop={6}
                  >
                    <Feather name="trash-2" size={14} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            {items.length === 0 ? (
              <Text style={[styles.subtitle, { marginTop: spacing.lg }]}>
                No photos left — tap Cancel to close.
              </Text>
            ) : null}
          </ScrollView>

          <View style={styles.foot}>
            <TouchableOpacity
              style={styles.footCancel}
              onPress={onClose}
              testID="multi-photo-cancel"
            >
              <Text style={styles.footCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.footConfirm}
              onPress={confirm}
              testID="multi-photo-confirm"
              disabled={items.length === 0}
            >
              <Feather name="check" size={14} color={colors.onBrandPrimary} />
              <Text style={styles.footConfirmText}>
                Insert {items.length}
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    maxHeight: "88%",
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.divider,
    marginBottom: spacing.sm,
  },
  headRow: { flexDirection: "row" },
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
  groupLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: spacing.sm,
    marginBottom: 6,
  },
  frameChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  frameChipActive: {
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandPrimary,
  },
  frameChipText: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "700",
  },
  frameChipTextActive: { color: colors.onBrandPrimary },
  list: { marginTop: spacing.md, flexGrow: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.divider,
    gap: spacing.sm,
  },
  thumbWrap: { position: "relative" },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 4,
    backgroundColor: colors.surfaceSecondary,
  },
  thumbSpinner: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 4,
  },
  rowMeta: { flex: 1 },
  rowCaption: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "600",
    paddingVertical: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowMetaText: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 4,
  },
  rowActions: { flexDirection: "row", alignItems: "center", gap: 4 },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  iconBtnDisabled: { opacity: 0.35 },
  foot: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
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
  footConfirm: {
    flex: 2,
    flexDirection: "row",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brandPrimary,
  },
  footConfirmText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
}));
