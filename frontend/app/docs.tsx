// Documentation / User Manual screen.
// Mirrors the EULA screen's layout and download pattern but has no
// accept gate — it's always purely informational. Reached from the
// "Documentation" pill on the Start screen.

import Feather from "@react-native-vector-icons/feather";
import * as FileSystem from "expo-file-system/legacy";
import { router } from "expo-router";
import * as Sharing from "expo-sharing";
import { useRef, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { useT } from "@/src/i18n";
import {
  DOCS_LAST_UPDATED,
  DOCS_TEXT,
  DOCS_VERSION,
} from "@/src/lib/docs";

export default function DocsScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const [sharing, setSharing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/start");
  };

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      if (Platform.OS === "web") {
        const blob = new Blob([DOCS_TEXT], { type: "text/plain" });
        const w: any = globalThis as any;
        const url = w.URL.createObjectURL(blob);
        const a = w.document.createElement("a");
        a.href = url;
        a.download = `mee-user-manual-v${DOCS_VERSION}.txt`;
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
      const uri = `${dir}mee-user-manual-v${DOCS_VERSION}.txt`;
      await FileSystem.writeAsStringAsync(uri, DOCS_TEXT, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "text/plain" });
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: insets.top + 10,
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
      testID="docs-screen"
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={back}
          hitSlop={12}
          style={styles.headerBtn}
          testID="docs-back"
        >
          <Feather name="x" size={22} color="#1C1C1A" />
        </TouchableOpacity>
        <LogoWithTm width={100} height={22} scale="sm" />
        <View style={{ flex: 1 }} />
      </View>

      <View style={styles.metaBlock}>
        <Text style={styles.eyebrow}>{t("docs.eyebrow")}</Text>
        <Text style={styles.title}>{t("docs.title")}</Text>
        <Text style={styles.meta}>
          {t("docs.versionLine", {
            version: DOCS_VERSION,
            date: DOCS_LAST_UPDATED,
          })}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator
        testID="docs-scroll"
      >
        <Text style={styles.body}>{DOCS_TEXT}</Text>
      </ScrollView>

      <TouchableOpacity
        onPress={share}
        style={styles.exportBtn}
        testID="docs-share"
        disabled={sharing}
      >
        <Feather name="download" size={14} color="#fff" />
        <Text style={styles.exportBtnText}>
          {sharing ? t("docs.preparing") : t("docs.downloadShare")}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.doneBtn} onPress={back} testID="docs-done">
        <Feather name="arrow-left" size={14} color="#fff" />
        <Text style={styles.doneBtnText}>{t("docs.done")}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: "#FBF6E9",
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingBottom: 4,
  },
  headerBtn: { padding: 6, marginLeft: -6 },
  metaBlock: { paddingTop: 8, paddingBottom: 10 },
  eyebrow: {
    color: "#D65D28",
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "800",
    marginBottom: 4,
  },
  title: {
    color: "#1C1C1A",
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  meta: { color: "#3A3935", fontSize: 11, marginTop: 4 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 16 },
  body: { color: "#1C1C1A", fontSize: 13, lineHeight: 20 },
  exportBtn: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    backgroundColor: "#D65D28",
    paddingVertical: 12,
    borderRadius: 999,
  },
  exportBtnText: {
    color: "#fff",
    fontWeight: "800",
    letterSpacing: 0.3,
    fontSize: 13,
  },
  doneBtn: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    backgroundColor: "#1C1C1A",
    paddingVertical: 14,
    borderRadius: 999,
  },
  doneBtnText: {
    color: "#fff",
    fontWeight: "800",
    letterSpacing: 0.3,
    fontSize: 14,
  },
});
