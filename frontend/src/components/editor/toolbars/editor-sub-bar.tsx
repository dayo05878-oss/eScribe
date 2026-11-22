// Sub bar underneath the editor's sticky top bar.
//
// Renders the row of utility pills (font picker, eScribe shortcut,
// new chapter, rotation, numbering), the word-count meta, and the
// right-aligned "Saved · Xs ago" indicator. Also shows the active
// running-header override chip when a writer-defined header pill
// is in effect, and the title validation warning row below.
//
// Every bit of state is pushed in as a prop so the parent
// (`editor/[id].tsx`) stays the single source of truth; this
// component is a tidy renderer.

import Feather from "@react-native-vector-icons/feather";
import { memo } from "react";
import { Text, TouchableOpacity, View } from "react-native";

import { useT } from "@/src/i18n";
import { useEditorStyles } from "@/src/components/editor/editor-styles";
import { useTheme } from "@/src/theme";
import type { EditRequest } from "@/src/lib/editor-paginator";

interface EditorSubBarProps {
  /** Visible font family name (used for the font pill label). */
  fontFamily: string;
  /** Hide the font pill (view toggle). */
  showFontSelectorPill: boolean;
  /** Hide the word-count fragment (view toggle). */
  showWordCount: boolean;
  wordCount: number;
  charCount: number;
  /** Translated "Saved · Xs ago" string. */
  savedLabel: string;
  /** Latest writer-defined header pill, or null when chapter autofill owns the header. */
  activeHeader: EditRequest | null;
  /** True when the writer has enabled page rotation. */
  pageRotation: boolean;
  /** True when the writer has enabled page numbering. */
  pageNumbers: boolean;
  /** Title validation metadata — drives the warn row below the pills. */
  titleInvalidChars: string[] | null;
  titleTooLong: boolean;
  onOpenFontPicker: () => void;
  onOpenPublisherTools: () => void;
  onInsertNewChapter: () => void;
  onClearActiveHeader: (pillId: string) => void;
  onOpenRotationMenu: () => void;
  onOpenNumberingMenu: () => void;
}

function EditorSubBarBase({
  fontFamily,
  showFontSelectorPill,
  showWordCount,
  wordCount,
  charCount,
  savedLabel,
  activeHeader,
  pageRotation,
  pageNumbers,
  titleInvalidChars,
  titleTooLong,
  onOpenFontPicker,
  onOpenPublisherTools,
  onInsertNewChapter,
  onClearActiveHeader,
  onOpenRotationMenu,
  onOpenNumberingMenu,
}: EditorSubBarProps) {
  const styles = useEditorStyles();
  const { colors } = useTheme();
  const t = useT();
  const headerText = activeHeader?.text ?? "";

  return (
    <>
      <View style={styles.subBar}>
        {showFontSelectorPill ? (
          <TouchableOpacity
            onPress={onOpenFontPicker}
            style={styles.fontPill}
            testID="editor-font-pill"
          >
            <Feather name="type" size={12} color={colors.onBrandTertiary} />
            <Text style={styles.fontPillText}>{fontFamily}</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ flex: 0 }} />
        )}
        {/* eScribe Tools shortcut — always available so writers can
            drop section breaks, running headers and footnotes
            without diving into the overflow menu. */}
        <TouchableOpacity
          onPress={onOpenPublisherTools}
          style={styles.cmdPill}
          testID="editor-escribe-pill"
          accessibilityLabel="eScribe Tools"
        >
          <Feather name="menu" size={12} color={colors.onBrandTertiary} />
          <Text style={styles.cmdPillText}>eScribe</Text>
        </TouchableOpacity>
        {/* New chapter shortcut — drops a Section pill with roman
            numbering reset to 1 (matches "body resets to 1" habit)
            plus a fresh H1 the writer can immediately overwrite. */}
        <TouchableOpacity
          onPress={onInsertNewChapter}
          style={styles.cmdPill}
          testID="editor-new-chapter-pill"
          accessibilityLabel="Insert new chapter"
        >
          <Feather name="plus" size={12} color={colors.onBrandTertiary} />
          <Text style={styles.cmdPillText}>Chapter</Text>
        </TouchableOpacity>
        {/* Active running-header override chip — shown ONLY when a
            writer-defined header pill is in effect. One tap clears
            it, restoring the paginator's chapter-autofill behaviour. */}
        {activeHeader && headerText ? (
          <TouchableOpacity
            onPress={() => onClearActiveHeader(activeHeader.pillId)}
            style={[styles.cmdPill, styles.cmdPillHeader]}
            testID="editor-active-header-chip"
            accessibilityLabel={`Running header: ${headerText}. Tap to clear.`}
          >
            <Feather name="menu" size={12} color={colors.onBrandPrimary} />
            <Text style={styles.cmdPillHeaderText} numberOfLines={1}>
              {headerText}
            </Text>
            <Feather name="x" size={11} color={colors.onBrandPrimary} />
          </TouchableOpacity>
        ) : null}
        {pageRotation ? (
          <TouchableOpacity
            onPress={onOpenRotationMenu}
            style={styles.cmdPill}
            testID="editor-rotation-pill"
          >
            <Feather name="rotate-cw" size={12} color={colors.onBrandTertiary} />
            <Text style={styles.cmdPillText}>{t("editor.pills.rotation")}</Text>
          </TouchableOpacity>
        ) : null}
        {pageNumbers ? (
          <TouchableOpacity
            onPress={onOpenNumberingMenu}
            style={styles.cmdPill}
            testID="editor-numbering-pill"
          >
            <Feather name="hash" size={12} color={colors.onBrandTertiary} />
            <Text style={styles.cmdPillText}>{t("editor.pills.numbering")}</Text>
          </TouchableOpacity>
        ) : null}
        {showWordCount ? (
          <Text style={styles.subBarMeta}>
            {t("editor.stats", { words: wordCount, chars: charCount })}
          </Text>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <Text
          style={styles.savedLabel}
          accessibilityLabel={savedLabel}
          testID="editor-saved-indicator"
        >
          {savedLabel}
        </Text>
      </View>
      {titleInvalidChars || titleTooLong ? (
        <View style={styles.titleWarn} testID="editor-title-warn">
          <Feather name="alert-triangle" size={12} color={colors.warning} />
          <Text style={styles.titleWarnText}>
            {titleTooLong
              ? t("editor.titleWarnTrim")
              : titleInvalidChars!.length > 1
                ? t("editor.titleWarnInvalidMany", {
                    chars: titleInvalidChars!.join(" "),
                  })
                : t("editor.titleWarnInvalidOne", {
                    chars: titleInvalidChars!.join(" "),
                  })}
          </Text>
        </View>
      ) : null}
    </>
  );
}

export const EditorSubBar = memo(EditorSubBarBase);
