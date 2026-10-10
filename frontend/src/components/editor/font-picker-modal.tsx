// Font picker sheet for the editor. Lists the built-in FONT_CATALOG and
// hands the chosen family back to the parent (which is responsible for
// re-injecting the Google Fonts CSS into the RichEditor WebView).

import Feather from "@react-native-vector-icons/feather";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";

import { FONT_CATALOG } from "./editor-constants";
import { useEditorStyles } from "./editor-styles";
import { useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

interface Props {
  visible: boolean;
  onClose: () => void;
  currentFamily: string;
  onPick: (family: string) => void;
}

export function FontPickerModal({
  visible,
  onClose,
  currentFamily,
  onPick,
}: Props) {
  const styles = useEditorStyles();
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={styles.fontPickerSheet}
          onPress={() => {}}
          testID="editor-font-picker"
        >
          <View style={styles.fontPickerHeader}>
            <Text style={styles.fontPickerTitle}>Choose a font</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Feather name="x" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ maxHeight: 480 }}>
            {FONT_CATALOG.map((f) => {
              const active = f.family === currentFamily;
              return (
                <TouchableOpacity
                  key={f.family}
                  style={styles.fontPickerRow}
                  onPress={() => onPick(f.family)}
                  testID={`editor-font-choice-${f.family}`}
                >
                  <Text
                    style={[
                      styles.fontPickerText,
                      active && styles.fontPickerTextActive,
                    ]}
                  >
                    {f.family}
                  </Text>
                  {active ? (
                    <Feather
                      name="check"
                      size={16}
                      color={colors.brandPrimary}
                    />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
