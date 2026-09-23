// Small chooser modal shown after the user picks one photo. Lets them
// decide between "Figure" (inline with a caption) and "Cover" (its own
// full page). If they pick multiple photos we skip this modal entirely
// and drop each photo on its own page automatically.

import Feather from "@react-native-vector-icons/feather";
import {
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useState, useEffect } from "react";
import type { ProcessedPhoto } from "@/src/lib/photo-import";
import { makeStyles, spacing, useTheme } from "@/src/theme";

export type PhotoInsertStyle = "figure" | "cover";

interface Props {
  visible: boolean;
  photo: ProcessedPhoto | null;
  onClose: () => void;
  onConfirm: (photo: ProcessedPhoto, style: PhotoInsertStyle) => void;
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

  useEffect(() => {
    setCaption(photo?.caption ?? "");
  }, [photo]);

  const commit = (style: PhotoInsertStyle) => {
    if (!photo) return;
    const trimmed = caption.trim().slice(0, 120) || photo.caption;
    onConfirm({ ...photo, caption: trimmed }, style);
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
          <Text style={styles.title}>How should this photo appear?</Text>
          <Text style={styles.subtitle}>
            Big images are auto-resized to keep your document light.
          </Text>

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
  cardRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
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
