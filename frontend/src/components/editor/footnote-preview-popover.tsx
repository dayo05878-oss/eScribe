// Lightweight popover shown when a writer taps a footnote superscript
// in the editor. Displays the note body and offers Edit / Delete.
// The component is state-less — the parent owns the preview payload
// and dismissal.

import Feather from "@react-native-vector-icons/feather";
import {
  Modal,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { makeStyles, spacing, useTheme } from "@/src/theme";

export interface FootnotePreviewPopoverProps {
  visible: boolean;
  num: string;
  text: string;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function FootnotePreviewPopover({
  visible,
  num,
  text,
  onClose,
  onEdit,
  onDelete,
}: FootnotePreviewPopoverProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={styles.card}
          onPress={() => {}}
          testID="footnote-preview-popover"
        >
          <View style={styles.header}>
            <View style={styles.numChip}>
              <Text style={styles.numChipText}>{num || "fn"}</Text>
            </View>
            <Text style={styles.title}>Footnote</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={10}
              testID="footnote-preview-close"
            >
              <Feather name="x" size={16} color={colors.onSurfaceSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <Text style={styles.bodyText}>{text || "(empty note)"}</Text>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={onEdit}
              style={[styles.action, styles.actionPrimary]}
              testID="footnote-preview-edit"
            >
              <Feather name="edit-3" size={14} color={colors.onBrandPrimary} />
              <Text style={styles.actionTextPrimary}>Edit note</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onDelete}
              style={[styles.action, styles.actionDanger]}
              testID="footnote-preview-delete"
            >
              <Feather name="trash-2" size={14} color="#EF4444" />
              <Text style={styles.actionTextDanger}>Delete</Text>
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
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 6,
    padding: spacing.md,
    gap: spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  numChip: {
    minWidth: 26,
    paddingHorizontal: 8,
    height: 26,
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.brandPrimary,
  },
  numChipText: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    fontWeight: "800",
  },
  title: {
    flex: 1,
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  body: {
    padding: 10,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: colors.brandPrimary,
  },
  bodyText: {
    color: colors.onSurface,
    fontSize: 14,
    lineHeight: 20,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  action: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    height: 40,
    borderRadius: 4,
    borderWidth: 1,
  },
  actionPrimary: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  actionDanger: {
    backgroundColor: colors.surface,
    borderColor: "#FCA5A5",
  },
  actionTextPrimary: {
    color: colors.onBrandPrimary,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  actionTextDanger: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
}));
