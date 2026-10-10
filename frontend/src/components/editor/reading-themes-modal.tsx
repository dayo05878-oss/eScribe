// Reading-theme picker. 11 themes total, gated by tier:
//   Basic   — Paper
//   Studio  — +Sepia, Blue, Dark
//   Plus    — +Focus, Yellow, Green, Red
//   Premium — +Indigo, Violet, Black & White
//
// Themes above the writer's effective tier show a compact "AUTHOR" /
// "STUDIO" / "CARPET" chip and route to the paywall on tap.

import Feather from "@react-native-vector-icons/feather";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";

import {
  READING_THEMES,
  READING_THEME_TIER,
  type ReadingTheme,
} from "./editor-constants";
import { useEditorStyles } from "./editor-styles";
import { TIER_INFO, type Tier } from "@/src/lib/iap";
import { tierMeets } from "@/src/lib/tier";
import { useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

interface Props {
  visible: boolean;
  onClose: () => void;
  current: ReadingTheme;
  onPick: (theme: ReadingTheme) => void;
  // Writer's effective tier — themes above this show a lock.
  effectiveTier: Tier;
  // Called when the writer taps a locked theme so the caller can
  // open the paywall.
  onLockedTap?: () => void;
}

const HINTS: Record<ReadingTheme, string> = {
  paper: "Warm off-white paper (default)",
  sepia: "Amber-toned, easier on the eyes",
  blue: "Cool cloud-grey, low glare",
  dark: "True dark mode for late-night sessions",
  focus: "Minimal chrome, larger text — just you and the page",
  yellow: "Warm parchment, editorial energy",
  green: "Soft moss, calm and grounded",
  red: "Warm terra, expressive drafts",
  indigo: "Deep dusk, elegant serious work",
  violet: "Rich orchid, distinctive voice",
  mono: "Pure black on white, maximum contrast",
};

export function ReadingThemesModal({
  visible,
  onClose,
  current,
  onPick,
  effectiveTier,
  onLockedTap,
}: Props) {
  const styles = useEditorStyles();
  const { colors } = useTheme();
  const themes = Object.keys(READING_THEMES) as ReadingTheme[];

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
            11 themes, unlocked as you upgrade. Tap a locked row to
            preview the tier it comes with.
          </Text>
          <ScrollView
            style={{ maxHeight: 460 }}
            showsVerticalScrollIndicator={false}
          >
            {themes.map((k) => {
              const t = READING_THEMES[k];
              const requiredTier = READING_THEME_TIER[k];
              const locked = !tierMeets(effectiveTier, requiredTier);
              const active = current === k;
              return (
                <TouchableOpacity
                  key={k}
                  style={styles.themeRow}
                  onPress={() => {
                    if (locked) {
                      onLockedTap?.();
                      return;
                    }
                    onPick(k);
                  }}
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
                        {
                          backgroundColor: t.text,
                          opacity: 0.35,
                          width: "50%",
                        },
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
                        {TIER_INFO[requiredTier].name.toUpperCase()}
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
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
