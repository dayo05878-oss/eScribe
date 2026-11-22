// About — the marketing / brand story page. Reachable via the "About"
// pill on the Start screen. Static copy, single scroll, one Done pill.
//
// All prose lives in the i18n catalogs so switching the language
// profile from the Start screen speaker chip repaints the whole
// page. Inline styled fragments (bold brand, bold SALIHUB,
// hyperlinked GCA, italic-underlined AT) are threaded in via
// placeholder tokens like `{{BRAND}}` that `renderWithTokens`
// splits on at render time.

import Feather from "@react-native-vector-icons/feather";
import { router } from "expo-router";
import { Fragment, ReactNode } from "react";
import {
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { useT } from "@/src/i18n";
import { colors } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

const GCA_URL = "https://www.gcazone.com/solutions.html";

// Small inline fragments reused throughout the body — kept out of
// the i18n catalogs because their styling varies (bold / link /
// italic underline) and i18n-js can't carry styled React spans.
const Brand = () => <Text style={styles.strong}>My eScribe Engine™</Text>;
const Salihub = () => <Text style={styles.strong}>SALIHUB</Text>;
const GcaLink = () => (
  <Text
    style={styles.link}
    onPress={() => {
      Linking.openURL(GCA_URL).catch(() => {});
    }}
    accessibilityRole="link"
    accessibilityLabel="GCA — gcazone.com solutions"
  >
    GCA
  </Text>
);
const AtEmphasis = () => <Text style={styles.atEmphasis}>AT</Text>;

// Map of placeholder tokens the i18n strings may contain. Every
// translated paragraph is split on these tokens at render time and
// the fragments are re-stitched with the matching styled component
// in place. Keeps translators free to reorder tokens around the
// grammar of their language without touching the component.
const TOKEN_MAP: Record<string, () => ReactNode> = {
  __BRAND__: () => <Brand />,
  __GCA__: () => <GcaLink />,
  __SALIHUB__: () => <Salihub />,
  __AT__: () => <AtEmphasis />,
};
const TOKEN_RE = /(__BRAND__|__GCA__|__SALIHUB__|__AT__)/g;

// Splits a translated string on any placeholder tokens and returns
// an array of React nodes — plain text segments alternating with
// styled span components. Safe to drop into a <Text> child list.
function renderWithTokens(src: string): ReactNode[] {
  const parts = src.split(TOKEN_RE);
  return parts.map((part, i) => {
    const Component = TOKEN_MAP[part];
    if (Component) {
      return <Fragment key={i}>{Component()}</Fragment>;
    }
    // Plain text segments stay as strings so the parent <Text>
    // can line-break and wrap them normally.
    return part;
  });
}

// Keys for the two translated-text panels on the page. Pulling
// labels out as arrays keeps the render tidy and makes it obvious
// which i18n keys feed which row.
const CATEGORY_KEYS: readonly {
  labelKey: string;
  itemKeys: readonly string[];
}[] = [
  {
    labelKey: "about.categories.agility",
    itemKeys: [
      "about.templates.meetingAgenda",
      "about.templates.taskPlanner",
      "about.templates.mealPlanner",
      "about.templates.crisis",
    ],
  },
  {
    labelKey: "about.categories.business",
    itemKeys: [
      "about.templates.memo",
      "about.templates.minutes",
      "about.templates.competitive",
      "about.templates.businessCase",
      "about.templates.boardRes",
    ],
  },
  {
    labelKey: "about.categories.career",
    itemKeys: [
      "about.templates.resume",
      "about.templates.coverLetter",
      "about.templates.interview",
      "about.templates.onboarding",
    ],
  },
  {
    labelKey: "about.categories.data",
    itemKeys: [
      "about.templates.grant",
      "about.templates.risk",
      "about.templates.conduct",
      "about.templates.pops",
    ],
  },
];

const VERSION_ROWS: readonly {
  num: string;
  tier: string;
  langsKey: string;
}[] = [
  { num: "1.00", tier: "Blueprint", langsKey: "about.versions.v1" },
  { num: "2.00", tier: "Author", langsKey: "about.versions.v2" },
  { num: "3.00", tier: "Studio", langsKey: "about.versions.v3" },
  { num: "4.00", tier: "Carpet", langsKey: "about.versions.v4" },
];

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
          <Text style={styles.paragraph}>
            {renderWithTokens(t("about.paragraph1"))}
          </Text>

          <Text style={styles.paragraph}>
            {renderWithTokens(t("about.paragraph2"))}
          </Text>

          <Text style={styles.paragraph}>
            {renderWithTokens(t("about.paragraph3"))}
          </Text>

          <View style={styles.categoryBox}>
            {CATEGORY_KEYS.map((cat) => (
              <View key={cat.labelKey} style={styles.category}>
                <Text style={styles.categoryLabel}>{t(cat.labelKey)}</Text>
                {cat.itemKeys.map((itemKey) => (
                  <View key={itemKey} style={styles.categoryRow}>
                    <Text style={styles.categoryBullet}>•</Text>
                    <Text style={styles.categoryItem}>{t(itemKey)}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>

          <Text style={styles.paragraph}>
            {renderWithTokens(t("about.paragraph4"))}
          </Text>

          {/* Version × language ladder — four rows, each a bold label +
              a plain-colour "adds:" tail. Lives inside the same cream
              card as the templates panel so the two feel paired. */}
          <View style={styles.versionBox}>
            {VERSION_ROWS.map((v) => (
              <View key={v.num} style={styles.versionRow}>
                <Text style={styles.versionLabel}>
                  {t("about.versionRowFmt", { num: v.num })}
                  <Text style={styles.versionSeparator}>  –  </Text>
                  <Text style={styles.versionTier}>{v.tier}</Text>
                </Text>
                <Text style={styles.versionLangs}>({t(v.langsKey)})</Text>
              </View>
            ))}
          </View>

          <Text style={styles.paragraph}>
            {renderWithTokens(t("about.paragraph5"))}
          </Text>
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
  // Inline bold span — used for `My eScribe Engine™` and `SALIHUB`.
  strong: {
    fontWeight: "800",
    color: colors.onSurface,
  },
  // Hyperlink span — only `GCA` on this screen. Underlined + brand
  // colour so it reads as a link without needing a visible chip.
  link: {
    color: colors.brandPrimary,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  // Inline italic + underlined "AT" — gives the service-pitch phrase
  // the mockup's intended stress ("AT your service").
  atEmphasis: {
    fontStyle: "italic",
    textDecorationLine: "underline",
    fontWeight: "700",
  },
  categoryBox: {
    marginTop: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    backgroundColor: "rgba(255,255,255,0.6)",
    gap: 12,
  },
  category: {
    gap: 2,
  },
  categoryLabel: {
    color: colors.brandPrimary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingLeft: 4,
  },
  categoryBullet: {
    color: colors.onSurface,
    fontSize: 14,
    lineHeight: 20,
    width: 10,
  },
  categoryItem: {
    color: colors.onSurface,
    fontSize: 13,
    lineHeight: 20,
    flex: 1,
    flexWrap: "wrap",
  },
  // Version × language ladder card. Same cream fill and border as the
  // templates panel so the two feel paired on the page.
  versionBox: {
    marginTop: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    backgroundColor: "rgba(255,255,255,0.6)",
    gap: 6,
  },
  versionRow: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 6,
  },
  versionLabel: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  versionSeparator: {
    color: colors.muted,
    fontWeight: "600",
  },
  versionTier: {
    color: colors.brandPrimary,
    fontWeight: "800",
  },
  versionLangs: {
    color: colors.onSurface,
    fontSize: 13,
    lineHeight: 19,
    flex: 1,
    flexWrap: "wrap",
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
