// About — the marketing / brand story page. Reachable via the "About"
// pill on the Start screen. Static copy, single scroll, one Done pill.
//
// This is intentionally simple: no buy CTAs, no version pickers. If
// the writer wants to purchase or upgrade, they go back to Start and
// tap Versions. Keeping this page purely informational means we can
// tell the app's story without pressure.

import Feather from "@react-native-vector-icons/feather";
import { router } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { useT } from "@/src/i18n";
import { colors } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();

  const BULLETS = [
    t("about.bullets.offline"),
    t("about.bullets.formats"),
    t("about.bullets.noFluff"),
    t("about.bullets.oneTime"),
  ];

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/start");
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
      testID="about-screen"
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={back}
          hitSlop={12}
          style={styles.headerBtn}
          testID="about-back"
        >
          <Feather name="arrow-left" size={22} color={colors.onSurface} />
        </TouchableOpacity>
        <LogoWithTm width={100} height={22} scale="sm" />
        <View style={{ flex: 1 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>{t("about.eyebrow")}</Text>
        <Text style={styles.title}>{t("about.title")}</Text>

        <View style={styles.body}>
          <Text style={styles.paragraph}>{t("about.paragraph1")}</Text>
          <Text style={styles.paragraph}>{t("about.paragraph2")}</Text>
          <Text style={styles.paragraph}>{t("about.paragraph3")}</Text>
        </View>

        <View style={styles.bulletBox}>
          {BULLETS.map((b) => (
            <View key={b} style={styles.bulletRow}>
              <Feather name="check" size={13} color={colors.brandPrimary} />
              <Text style={styles.bulletText}>{b}</Text>
            </View>
          ))}
        </View>

        <View style={styles.rule} />
        <Text style={styles.footNote}>{t("about.footNote")}</Text>
      </ScrollView>

      <TouchableOpacity
        style={styles.donePill}
        onPress={back}
        testID="about-done"
      >
        <Feather name="arrow-left" size={14} color={colors.onBrandPrimary} />
        <Text style={styles.donePillText}>{t("about.backToStart")}</Text>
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
  headerBtn: {
    padding: 6,
    marginLeft: -6,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 10,
    paddingBottom: 24,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "800",
    marginBottom: 4,
  },
  title: {
    color: colors.onSurface,
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginBottom: 14,
  },
  body: {
    gap: 12,
  },
  paragraph: {
    color: colors.onSurface,
    fontSize: 14,
    lineHeight: 21,
  },
  bulletBox: {
    marginTop: 20,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    backgroundColor: "rgba(255,255,255,0.6)",
    gap: 8,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bulletText: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    flexWrap: "wrap",
  },
  rule: {
    alignSelf: "center",
    width: 40,
    height: 2,
    backgroundColor: colors.brandPrimary,
    marginTop: 22,
    marginBottom: 12,
  },
  footNote: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    fontStyle: "italic",
  },
  donePill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
    marginTop: 8,
  },
  donePillText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});
