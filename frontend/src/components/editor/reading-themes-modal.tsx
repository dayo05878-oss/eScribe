// Reading-theme picker modal for the editor. Lets the user swap between
// Paper / Sepia / Focus without leaving the writing surface. Sepia is
// gated behind Studio; Focus behind Advanced.

import Feather from "@react-native-vector-icons/feather";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";

import { READING_THEMES, type ReadingTheme } from "./editor-constants";
import { useEditorStyles } from "./editor-styles";
import { useTheme } from "@/src/theme";

interface Props {
  visible: boolean;
  onClose: () => void;
  current: ReadingTheme;
  onPick: (theme: ReadingTheme) => void;
  sepiaLocked: boolean;
  focusLocked: boolean;
}

const HINTS: Record<ReadingTheme, string> = {
  paper: "Warm off-white paper (default)",
  sepia: "Amber-toned, easier on the eyes",
  focus: "Minimal chrome, larger text — just you and the page",
};

export function ReadingThemesModal({
  visible,
  onClose,
  current,
  onPick,
  sepiaLocked,
  focusLocked,
}: Props) {
  const styles = useEditorStyles();
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.themePicker}
          onPress={() => {}}
          testID="editor-theme-picker"
        >
          <Text style={styles.moreTitle}>Reading theme</Text>
          <Text style={styles.moreSubtitle}>
            Dial in the vibe without leaving the screen.
          </Text>
          {(Object.keys(READING_THEMES) as ReadingTheme[]).map((k) => {
            const t = READING_THEMES[k];
            const active = current === k;
            const locked =
              (k === "sepia" && sepiaLocked) ||
              (k === "focus" && focusLocked);
            return (
              <TouchableOpacity
                key={k}
                style={styles.themeRow}
                onPress={() => onPick(k)}
                testID={`editor-theme-${k}`}
              >
                <View
                  style={[styles.themeSwatch, { backgroundColor: t.bg }]}
                >
                  <View
                    style={[
                      styles.themeSwatchDot,
                      { backgroundColor: t.text },
                    ]}
                  />
                  <View
                    style={[
                      styles.themeSwatchLine,
                      { backgroundColor: t.text, opacity: 0.6 },
                    ]}
                  />
                  <View
                    style={[
                      styles.themeSwatchLine,
                      { backgroundColor: t.text, opacity: 0.35, width: "50%" },
                    ]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.moreRowLabel}>{t.label}</Text>
                  <Text style={styles.moreRowHint}>{HINTS[k]}</Text>
                </View>
                {locked ? (
                  <View style={styles.tierChip}>
                    <Feather
                      name="lock"
                      size={10}
                      color={colors.onBrandTertiary}
                    />
                    <Text style={styles.tierChipText}>
                      {k === "sepia" ? "STUDIO" : "ADVANCED"}
                    </Text>
                  </View>
                ) : active ? (
                  <Feather
                    name="check"
                    size={18}
                    color={colors.brandPrimary}
                  />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
