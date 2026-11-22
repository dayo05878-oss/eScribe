// Sticky top bar for the editor screen.
//
// Three zones laid out left-to-right:
//   • back arrow (pops the route)
//   • title input (120-char cap)
//   • reading-theme toggle + overflow (File ops) menu
//
// The parent screen owns all state; this component is a thin render
// of what to show.

import Feather from "@react-native-vector-icons/feather";
import { memo } from "react";
import { TextInput, TouchableOpacity, View } from "react-native";

import { useT } from "@/src/i18n";
import {
  READING_THEMES,
  type ReadingTheme,
} from "@/src/components/editor/editor-constants";
import { useEditorStyles } from "@/src/components/editor/editor-styles";
import { useTheme } from "@/src/theme";

interface EditorTopBarProps {
  title: string;
  onTitleChange: (next: string) => void;
  readingTheme: ReadingTheme;
  onBack: () => void;
  onOpenThemePicker: () => void;
  onOpenFileOps: () => void;
}

function EditorTopBarBase({
  title,
  onTitleChange,
  readingTheme,
  onBack,
  onOpenThemePicker,
  onOpenFileOps,
}: EditorTopBarProps) {
  const styles = useEditorStyles();
  const { colors } = useTheme();
  const t = useT();
  const themeIcon = READING_THEMES[readingTheme].icon as string;

  return (
    <View style={styles.topBar}>
      <TouchableOpacity onPress={onBack} hitSlop={12} testID="editor-back">
        <Feather name="chevron-left" size={26} color={colors.onSurface} />
      </TouchableOpacity>
      <TextInput
        value={title}
        onChangeText={(v) => onTitleChange(v.slice(0, 120))}
        maxLength={120}
        style={styles.titleInput}
        placeholder={t("editor.titlePlaceholder")}
        placeholderTextColor={colors.muted}
        testID="editor-title"
      />
      <TouchableOpacity
        onPress={onOpenThemePicker}
        hitSlop={12}
        style={styles.iconBtn}
        testID="editor-theme-toggle"
      >
        <Feather name={themeIcon as any} size={20} color={colors.onSurface} />
      </TouchableOpacity>
      <TouchableOpacity
        onPress={onOpenFileOps}
        hitSlop={12}
        style={styles.iconBtn}
        testID="editor-more"
        accessibilityLabel={t("editor.fileMenuAccessibility")}
      >
        <Feather name="more-vertical" size={22} color={colors.onSurface} />
      </TouchableOpacity>
    </View>
  );
}

export const EditorTopBar = memo(EditorTopBarBase);
