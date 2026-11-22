// EULA screen. Two modes:
//   * `mode="gate"` — first-run overlay. The writer MUST scroll to the
//     bottom and tap Accept before the app is usable. Rendered as a
//     full-screen route because it's simpler to lock than a modal.
//   * `mode="view"` — read-only viewer reachable from Settings /
//     Start footer via the "End-User License Agreement" hyperlink.
//
// Both modes offer a Download / Share button that writes the EULA to
// a local file and hands it off to the platform share sheet.

import Feather from "@react-native-vector-icons/feather";
import * as FileSystem from "expo-file-system/legacy";
import { router, useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { useRef, useState } from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { useT, useLocale } from "@/src/i18n";
import {
  EULA_LAST_UPDATED,
  EULA_TEXT,
  EULA_VERSION,
} from "@/src/lib/eula";
import { EULA_TRANSLATIONS } from "@/src/lib/eula.translations";
import { markEulaAccepted } from "@/src/lib/eula-storage";
import { colors } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

export default function EulaScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const locale = useLocale();
  const params = useLocalSearchParams<{ mode?: string }>();
  const isGate = (params?.mode ?? "view") === "gate";
  const [reachedEnd, setReachedEnd] = useState(false);
  const [sharing, setSharing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // Pick the right body for the writer's active language profile.
  // English always falls through to the authoritative EULA_TEXT;
  // other locales use the machine-assisted translation. The screen
  // also substitutes the version + date placeholders so translated
  // bodies pick up the latest meta without a re-translation.
  const displayedBody = (() => {
    const tr = locale !== "en" ? EULA_TRANSLATIONS[locale] : undefined;
    const raw = tr ?? EULA_TEXT;
    return raw
      .replace(/\$\{EULA_VERSION\}/g, EULA_VERSION)
      .replace(/\$\{EULA_LAST_UPDATED\}/g, EULA_LAST_UPDATED);
  })();

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const seen = layoutMeasurement.height + contentOffset.y;
    // A tiny fudge so the "reached end" fires slightly before the very
    // last pixel — spring bounces on iOS make an exact match flaky.
    if (seen >= contentSize.height - 24) setReachedEnd(true);
  };

  const accept = async () => {
    await markEulaAccepted(EULA_VERSION);
    // June 2026 flow rebuild: the marketing spiel now lives on /start
    // itself and the tier picker (/versions) runs BEFORE this screen,
    // so post-accept the writer goes straight into the tabs. The old
    // /onboarding tour has been retired.
    router.replace("/(tabs)");
  };

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      if (Platform.OS === "web") {
        // Web fallback — trigger a download via a Blob URL.
        const blob = new Blob([displayedBody], { type: "text/plain" });
        const w: any = globalThis as any;
        const url = w.URL.createObjectURL(blob);
        const a = w.document.createElement("a");
        a.href = url;
        a.download = `mee-eula-v${EULA_VERSION}-${locale}.txt`;
        w.document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          w.document.body.removeChild(a);
          w.URL.revokeObjectURL(url);
        }, 500);
        return;
      }
      const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
      if (!dir) return;
      const uri = `${dir}mee-eula-v${EULA_VERSION}-${locale}.txt`;
      await FileSystem.writeAsStringAsync(uri, displayedBody, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          dialogTitle: "Save My eScribe Engine™ EULA",
          mimeType: "text/plain",
          UTI: "public.plain-text",
        });
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) },
      ]}
      testID="eula-screen"
    >
      <View style={styles.head}>
        <LogoWithTm width={130} height={30} scale="sm" />
        <View style={{ flex: 1 }} />
        {!isGate ? (
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={12}
            testID="eula-close"
          >
            <Feather name="x" size={22} color={colors.onSurface} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.metaBlock}>
        <Text style={styles.eyebrow}>
          {isGate ? t("eula.gateEyebrow") : t("eula.viewEyebrow")}
        </Text>
        <Text style={styles.titleLine1}>My eScribe Engine™ (MEE™)</Text>
        <Text style={styles.titleLine2}>Software End-User Licence Agreement</Text>
        <Text style={styles.meta}>
          Version {EULA_VERSION}, Last updated {EULA_LAST_UPDATED}
        </Text>
        <Text style={styles.copyright}>© 2026 GCA</Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        onScroll={onScroll}
        scrollEventThrottle={64}
        testID="eula-scroll"
      >
        <Text style={styles.body}>{displayedBody}</Text>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.exportBtn}
          onPress={share}
          disabled={sharing}
          testID="eula-export"
        >
          <Feather name="download" size={13} color={colors.onSurface} />
          <Text style={styles.exportBtnText}>
            {sharing ? t("eula.preparing") : t("eula.downloadShare")}
          </Text>
        </TouchableOpacity>

        {isGate ? (
          <TouchableOpacity
            style={[styles.acceptBtn, !reachedEnd && styles.acceptBtnDisabled]}
            onPress={accept}
            disabled={!reachedEnd}
            testID="eula-accept"
          >
            <Feather
              name="check"
              size={14}
              color={reachedEnd ? colors.onBrandPrimary : colors.muted}
            />
            <Text
              style={[
                styles.acceptBtnText,
                !reachedEnd && { color: colors.muted },
              ]}
            >
              {reachedEnd
                ? t("eula.acceptLabel")
                : t("eula.scrollHint")}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => router.back()}
            testID="eula-done"
          >
            <Text style={styles.doneBtnText}>{t("eula.done")}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: "#FBF6E9",
    paddingHorizontal: 20,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 6,
  },
  metaBlock: {
    paddingVertical: 12,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 4,
  },
  title: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  titleLine1: {
    color: colors.onSurface,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  titleLine2: {
    color: colors.onSurface,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.2,
    marginTop: 2,
  },
  meta: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginTop: 6,
  },
  copyright: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginTop: 2,
  },
  scroll: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.55)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 40,
  },
  body: {
    color: "#1B0F02",
    fontSize: 13,
    lineHeight: 20,
  },
  footer: {
    paddingTop: 10,
    gap: 8,
  },
  exportBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255,255,255,0.7)",
  },
  exportBtnText: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  acceptBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  acceptBtnDisabled: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  acceptBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  doneBtn: {
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    backgroundColor: colors.brandPrimary,
  },
  doneBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
