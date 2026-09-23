// Slash-command toolbar menu shared by both the Rotation and Page-Number
// commands. Renders a bottom sheet with a header, sub-header, then rows.

import Feather from "@react-native-vector-icons/feather";
import { useState } from "react";
import {
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  PAGE_NUM_COMMAND_LABEL,
  PAGE_NUM_STYLE_LABEL,
  renderPageNumMarker,
  renderRotationMarker,
  ROTATION_LABEL,
  type PageNumCommand,
  type PageNumStyle,
  type RotationMode,
} from "@/src/lib/editor-commands";
import { makeStyles, spacing, useTheme } from "@/src/theme";

interface RotationProps {
  visible: boolean;
  onClose: () => void;
  onInsert: (html: string) => void;
}

export function RotationMenu({ visible, onClose, onInsert }: RotationProps) {
  const styles = useStyles();
  const { colors } = useTheme();

  const pick = (mode: RotationMode) => {
    onInsert(renderRotationMarker(mode));
    onClose();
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
          testID="editor-rotation-menu"
        >
          <View style={styles.handle} />
          <Text style={styles.title}>Page rotation</Text>
          <Text style={styles.subtitle}>
            Anchor the rotation to this point. Applies to subsequent pages —
            unless the marker sits at the top of a new page, in which case
            it applies to that page too.
          </Text>
          {(
            [
              "lock-landscape",
              "lock-portrait",
              "unlock",
            ] as RotationMode[]
          ).map((mode) => (
            <TouchableOpacity
              key={mode}
              style={styles.row}
              onPress={() => pick(mode)}
              testID={`rot-menu-${mode}`}
            >
              <View style={styles.rowIcon}>
                <Feather
                  name={
                    mode === "lock-landscape"
                      ? "smartphone"
                      : mode === "lock-portrait"
                      ? "smartphone"
                      : "refresh-ccw"
                  }
                  size={16}
                  color={colors.brandPrimary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{ROTATION_LABEL[mode]}</Text>
                <Text style={styles.rowHint}>
                  {mode === "lock-landscape"
                    ? "Lock every following page in landscape"
                    : mode === "lock-portrait"
                    ? "Lock every following page in portrait"
                    : "Return to the document's default orientation"}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
          <Text style={styles.slashHint}>
            Slash shortcut: type{" "}
            <Text style={styles.slashCode}>/rotate-lock</Text>,{" "}
            <Text style={styles.slashCode}>/rotate-lock-portrait</Text>, or{" "}
            <Text style={styles.slashCode}>/rotate-unlock</Text>.
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface NumberingProps {
  visible: boolean;
  onClose: () => void;
  onInsert: (html: string) => void;
}

export function NumberingMenu({ visible, onClose, onInsert }: NumberingProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [style, setStyle] = useState<PageNumStyle>("1");
  const [command, setCommand] = useState<PageNumCommand>("sequential");
  const [startAt, setStartAt] = useState<string>("1");

  const confirm = () => {
    let value: number | undefined;
    if (command === "start-at") {
      const n = parseInt(startAt, 10);
      value = Number.isFinite(n) && n > 0 ? n : 1;
    }
    onInsert(renderPageNumMarker({ style, command, value }));
    onClose();
  };

  const styles_arr: PageNumStyle[] = ["1", "i", "I", "a", "A"];
  const commands_arr: PageNumCommand[] = [
    "sequential",
    "suppress",
    "change-to",
    "start-at",
  ];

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
          testID="editor-numbering-menu"
        >
          <View style={styles.handle} />
          <Text style={styles.title}>Page numbering</Text>
          <Text style={styles.subtitle}>
            Change how pages are numbered from this point forward.
          </Text>

          <Text style={styles.groupLabel}>Style</Text>
          <View style={styles.pillRow}>
            {styles_arr.map((s) => {
              const active = style === s;
              return (
                <TouchableOpacity
                  key={s}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => setStyle(s)}
                  testID={`num-style-${s}`}
                >
                  <Text
                    style={[
                      styles.pillText,
                      active && styles.pillTextActive,
                    ]}
                  >
                    {PAGE_NUM_STYLE_LABEL[s]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.groupLabel}>Command</Text>
          <View style={styles.pillRow}>
            {commands_arr.map((c) => {
              const active = command === c;
              return (
                <TouchableOpacity
                  key={c}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => setCommand(c)}
                  testID={`num-cmd-${c}`}
                >
                  <Text
                    style={[
                      styles.pillText,
                      active && styles.pillTextActive,
                    ]}
                  >
                    {PAGE_NUM_COMMAND_LABEL[c]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {command === "start-at" ? (
            <>
              <Text style={styles.groupLabel}>Start at number</Text>
              <TextInput
                keyboardType="number-pad"
                value={startAt}
                onChangeText={(t) => setStartAt(t.replace(/[^0-9]/g, "") || "")}
                style={styles.numberInput}
                testID="num-start-input"
                placeholder="1"
                placeholderTextColor={colors.muted}
              />
            </>
          ) : null}

          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={confirm}
            testID="num-menu-confirm"
          >
            <Feather name="hash" size={14} color={colors.onBrandPrimary} />
            <Text style={styles.confirmBtnText}>Insert marker</Text>
          </TouchableOpacity>

          <Text style={styles.slashHint}>
            Slash shortcut:{" "}
            <Text style={styles.slashCode}>/pgnum start-at A 5</Text>,{" "}
            <Text style={styles.slashCode}>/pgnum change-to i</Text>,{" "}
            <Text style={styles.slashCode}>/pgnum suppress</Text>,{" "}
            <Text style={styles.slashCode}>/pgnum sequential</Text>.
          </Text>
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
    gap: spacing.sm,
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
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: 4,
  },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 1,
  },
  rowHint: { color: colors.muted, fontSize: 12, lineHeight: 16 },
  groupLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginTop: spacing.sm,
    marginBottom: 6,
  },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pillActive: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  pillText: {
    color: colors.onSurfaceSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  pillTextActive: { color: colors.onBrandPrimary },
  numberInput: {
    height: 44,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
    fontSize: 15,
  },
  confirmBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.md,
    height: 44,
    borderRadius: 4,
    backgroundColor: colors.brandPrimary,
  },
  confirmBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  slashHint: {
    marginTop: spacing.md,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
  },
  slashCode: {
    fontFamily: "Fira Code",
    color: colors.brandPrimary,
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: 3,
    borderRadius: 3,
  },
}));
