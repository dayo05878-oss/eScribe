// Logo Picker Modal — the UI the writer uses to:
//   1. Pick an image file (PNG/JPG/JPEG/WEBP/HEIC) from the device.
//   2. Choose position (top-left · top-center · top-right).
//   3. Choose size   (small · medium · large).
//   4. Optionally save the choice as the Brand Kit default for all
//      future documents.
//   5. Insert the logo onto the current page / cover.
//
// The modal is purely presentational — it talks to `brand-kit.ts`
// for persistence and asks a parent `onInsert` callback to actually
// drop the generated HTML into the editor WebView.

import Feather from "@react-native-vector-icons/feather";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  BrandKitLogo,
  LogoPosition,
  LogoSize,
  LOGO_POSITION_LABEL,
  LOGO_SIZE_LABEL,
  LOGO_SIZE_PX,
  clearBrandKit,
  getBrandKit,
  logoHtml,
  pickLogo,
  setBrandKit,
} from "@/src/lib/brand-kit";
import { spacing, useTheme } from "@/src/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Called with the generated HTML snippet when the writer taps Insert. */
  onInsert: (html: string) => void;
};

const POSITIONS: LogoPosition[] = ["top-left", "top-center", "top-right"];
const SIZES: LogoSize[] = ["small", "medium", "large"];

export function LogoPickerModal({ visible, onClose, onInsert }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [logo, setLogo] = useState<BrandKitLogo | null>(null);
  const [position, setPosition] = useState<LogoPosition>("top-left");
  const [size, setSize] = useState<LogoSize>("medium");
  const [saveAsDefault, setSaveAsDefault] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);

  // When the modal opens, pull the saved brand-kit (if any) so the
  // writer sees their previous choices pre-filled.
  useEffect(() => {
    if (!visible) return;
    (async () => {
      const existing = await getBrandKit();
      if (existing) {
        setLogo(existing);
        setPosition(existing.position);
        setSize(existing.size);
      }
    })();
  }, [visible]);

  const handlePick = async () => {
    setBusy(true);
    try {
      const picked = await pickLogo();
      if (picked) {
        // Preserve the writer's current position/size choices on top
        // of the newly picked image, so bulk-swapping logos keeps the
        // layout intent intact.
        setLogo({ ...picked, position, size });
      }
    } catch (e: unknown) {
      const err = e as Error & { permissionDenied?: boolean };
      if (err.permissionDenied) {
        Alert.alert(
          "Photo library access needed",
          "To pick a logo, allow access to your photo library in Settings.",
          [
            { text: "Not now", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => {
                if (Platform.OS !== "web") Linking.openSettings().catch(() => {});
              },
            },
          ],
        );
      } else {
        Alert.alert("Logo", err.message ?? "Could not pick that image.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleInsert = async () => {
    if (!logo) return;
    const final: BrandKitLogo = { ...logo, position, size };
    setBusy(true);
    try {
      if (saveAsDefault) {
        await setBrandKit(final);
      }
      const html = await logoHtml(final);
      onInsert(html);
      onClose();
    } catch (e) {
      Alert.alert("Logo", (e as Error).message ?? "Could not insert the logo.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    Alert.alert(
      "Remove brand kit logo?",
      "The saved logo will be forgotten. You can pick a new one any time.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            await clearBrandKit();
            setLogo(null);
          },
        },
      ],
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => { /* consume */ }}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Logo</Text>
              <Text style={styles.subtitle}>
                Add a logo to covers or any page · stays on your device
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={10} testID="logo-picker-close">
              <Feather name="x" size={20} color={colors.onSurface} />
            </TouchableOpacity>
          </View>

          {/* Preview + Pick */}
          <View style={styles.previewRow}>
            <View style={styles.previewFrame}>
              {logo ? (
                <Image
                  source={{ uri: logo.uri }}
                  style={styles.previewImg}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.previewEmpty}>
                  <Feather name="image" size={28} color={colors.muted} />
                  <Text style={styles.previewEmptyText}>No logo yet</Text>
                </View>
              )}
            </View>
            <View style={styles.previewMeta}>
              <TouchableOpacity
                style={styles.pickBtn}
                onPress={handlePick}
                disabled={busy}
                testID="logo-picker-choose"
              >
                {busy ? (
                  <ActivityIndicator size="small" color={colors.onBrand} />
                ) : (
                  <>
                    <Feather name="upload" size={14} color={colors.onBrand} />
                    <Text style={styles.pickBtnText}>
                      {logo ? "Replace" : "Choose file"}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
              {logo ? (
                <>
                  <Text style={styles.filename} numberOfLines={1}>
                    {logo.filename}
                  </Text>
                  <TouchableOpacity onPress={handleRemove} testID="logo-picker-remove">
                    <Text style={styles.removeText}>Remove saved logo</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <Text style={styles.hint}>PNG · JPG · WEBP · HEIC</Text>
              )}
            </View>
          </View>

          {/* Position */}
          <View style={styles.group}>
            <Text style={styles.groupLabel}>Position</Text>
            <View style={styles.chipRow}>
              {POSITIONS.map((p) => {
                const active = p === position;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setPosition(p)}
                    testID={`logo-picker-pos-${p}`}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {LOGO_POSITION_LABEL[p]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Size */}
          <View style={styles.group}>
            <Text style={styles.groupLabel}>Size</Text>
            <View style={styles.chipRow}>
              {SIZES.map((s) => {
                const active = s === size;
                return (
                  <TouchableOpacity
                    key={s}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSize(s)}
                    testID={`logo-picker-size-${s}`}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {LOGO_SIZE_LABEL[s]} · {LOGO_SIZE_PX[s]}px
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Brand kit toggle */}
          <TouchableOpacity
            style={styles.toggleRow}
            onPress={() => setSaveAsDefault((v) => !v)}
            testID="logo-picker-toggle-default"
          >
            <View style={[styles.toggleBox, saveAsDefault && styles.toggleBoxActive]}>
              {saveAsDefault ? (
                <Feather name="check" size={12} color={colors.onBrand} />
              ) : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Save as brand kit default</Text>
              <Text style={styles.toggleSubtitle}>
                Reuse this logo across every document until you change it.
              </Text>
            </View>
          </TouchableOpacity>

          {/* Insert */}
          <TouchableOpacity
            style={[styles.insertBtn, !logo && styles.insertBtnDisabled]}
            onPress={handleInsert}
            disabled={!logo || busy}
            testID="logo-picker-insert"
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onBrand} />
            ) : (
              <>
                <Feather name="check" size={14} color={logo ? colors.onBrand : colors.muted} />
                <Text style={[styles.insertBtnText, !logo && { color: colors.muted }]}>
                  Insert on page
                </Text>
              </>
            )}
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.55)",
      justifyContent: "center",
      alignItems: "center",
      padding: spacing.md,
    },
    card: {
      width: "100%",
      maxWidth: 440,
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: spacing.md,
      gap: spacing.sm,
    },
    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      paddingBottom: 6,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    title: { color: colors.onSurface, fontSize: 16, fontWeight: "900", letterSpacing: 1 },
    subtitle: { color: colors.muted, fontSize: 11, marginTop: 2, letterSpacing: 0.5 },
    previewRow: {
      flexDirection: "row",
      gap: 12,
      alignItems: "stretch",
    },
    previewFrame: {
      width: 110,
      height: 110,
      borderRadius: 8,
      backgroundColor: "#FFFFFF",
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      justifyContent: "center",
      alignItems: "center",
    },
    previewImg: { width: "100%", height: "100%" },
    previewEmpty: { alignItems: "center", gap: 4 },
    previewEmptyText: { fontSize: 10, color: colors.muted, letterSpacing: 1, textTransform: "uppercase" },
    previewMeta: { flex: 1, justifyContent: "space-between", gap: 6 },
    pickBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 8,
    },
    pickBtnText: { color: colors.onBrand, fontWeight: "800", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
    filename: { fontSize: 11, color: colors.onSurface, fontWeight: "600" },
    hint: { fontSize: 10, color: colors.muted, letterSpacing: 1, textTransform: "uppercase" },
    removeText: { fontSize: 10, color: colors.error, letterSpacing: 1, textTransform: "uppercase", textDecorationLine: "underline" },

    group: { gap: 6 },
    groupLabel: { fontSize: 10, color: colors.muted, letterSpacing: 2, textTransform: "uppercase", fontWeight: "700" },
    chipRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
    chip: {
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
    chipText: { fontSize: 11, color: colors.onSurface, fontWeight: "700" },
    chipTextActive: { color: colors.onBrand },

    toggleRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      padding: 10,
      borderRadius: 8,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    toggleBox: {
      width: 20,
      height: 20,
      borderRadius: 5,
      borderWidth: 1.5,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.surface,
      marginTop: 1,
    },
    toggleBoxActive: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
    toggleTitle: { fontSize: 12, fontWeight: "800", color: colors.onSurface },
    toggleSubtitle: { fontSize: 11, color: colors.muted, marginTop: 2, lineHeight: 15 },

    insertBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: colors.brandPrimary,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 8,
      marginTop: 4,
    },
    insertBtnDisabled: { backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
    insertBtnText: { color: colors.onBrand, fontWeight: "900", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  });
}
