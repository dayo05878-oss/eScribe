// About — the marketing / brand story page. Reachable via the "About"
// pill on the Start screen. Static copy, single scroll, one Done pill.
//
// Paragraph body lives inline (not in i18n) so we can style fragments
// — bold `My eScribe Engine™` and `SALIHUB`, a pressable `GCA` link —
// as nested <Text> spans. The eyebrow, title, summary bullets and
// footnote remain i18n-driven so other locales still localize those.

import Feather from "@react-native-vector-icons/feather";
import { router } from "expo-router";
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

// Small inline fragments reused in the body — kept out of the render
// tree so each paragraph stays readable as plain prose.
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

// Version × language ladder displayed below the SALIHUB paragraph.
// Each row maps a shipping tier to the speller / UI languages added
// at that tier — Blueprint is English only, Author adds the first
// Romance-language set, and so on. Kept here so the card is easy to
// retune when a new tier ships.
const VERSION_LANGUAGES: readonly {
  version: string;
  tier: string;
  langs: string;
}[] = [
  { version: "1.00", tier: "Blueprint", langs: "English, only" },
  {
    version: "2.00",
    tier: "Author",
    langs: "adds: French, Portuguese, Spanish",
  },
  { version: "3.00", tier: "Studio", langs: "adds: Russian and Hindi" },
  { version: "4.00", tier: "Carpet", langs: "adds: German and Mandarin" },
];

// Category lists in the body paragraph. Rendered as grouped bullet
// rows so the four template categories read like they do in the
// mockup — a small eyebrow label + indented bullets.
const TEMPLATE_CATEGORIES: readonly {
  label: string;
  items: readonly string[];
}[] = [
  {
    label: "Agility & Plans",
    items: [
      "Meeting Agenda",
      "Daily and Weekly Task Planner",
      "Daily and Weekly Meal Planner",
      "Corporate Crisis Management Checklist",
    ],
  },
  {
    label: "Business & Office",
    items: [
      "Memorandum",
      "Meeting Minutes",
      "Competitive Analysis and Market Research",
      "Business Case with Executive Summary",
      "Board Resolution",
    ],
  },
  {
    label: "Career & Human Resources",
    items: [
      "Résumé",
      "Cover Letter",
      "Behavioural Interview Questions",
      "Employee Onboarding Checklist",
    ],
  },
  {
    label: "Data & Forms",
    items: [
      "Grant or Funding Application",
      "Project Risk Register",
      "Online Community Code of Conduct",
      "Project Organization, Provisioning and Sequencing Checklist",
    ],
  },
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
            People travel, including us at <GcaLink />, sometimes locally and
            sometimes far, and thanks to modern life and business, we often
            need to stay busy and keep working. Sometimes, we really planned
            to relax far from work and something came up, and at other times,
            we fully intended to work, but left tools behind. Even without
            travel, sketchy internet service, Cloud issues for those working
            through Cloud, and unexpected work all conclude that you need an
            App available or installed.
          </Text>

          <Text style={styles.paragraph}>
            Over the years, Word Processing functions went from pre-installed,
            through having to buy the disks separately for self-installation,
            to having the very disk drives disappear and people turning
            steadily to the proprietary Cloud. As we watched, we tired of the
            available options for those wary of lock-in, with Word Processing
            market variants heavy on advertising and watermarking, light on
            functionality, and rushing to get you to and through that paywall.
            And so, we built our own Word Processing Application, and Suite of
            related tools. More recently, we see Clouds going down, hacked
            apart, and glitching out, which justifies our early concerns and
            doubts.
          </Text>

          <Text style={styles.paragraph}>
            <Brand /> as we built it, is your local first / mobile first and
            distraction-free word processing Application with much more. It
            lives entirely offline and resides on your device, with no need
            for monthly payments to any ghosting host. Across the 4 available
            tiers or versions, we pack-in steadily growing piles of open-source
            fonts, monogrammed paper styles, custom coverpages across 7
            categories (reports, books, journals, newsletters, pitch-decks,
            proposals, reports, and Theses), and over a dozen customized
            templates, in the 4 categories, below.  Some are short, some are
            long, but all are backed by hard research including sourcing with
            acknowledgement from existing publications, well put together, and
            real-world useful, honouring our belief in providing software{" "}
            <Text style={styles.atEmphasis}>AT</Text> your service.
          </Text>

          <View style={styles.categoryBox}>
            {TEMPLATE_CATEGORIES.map((cat) => (
              <View key={cat.label} style={styles.category}>
                <Text style={styles.categoryLabel}>{cat.label}</Text>
                {cat.items.map((item) => (
                  <View key={item} style={styles.categoryRow}>
                    <Text style={styles.categoryBullet}>•</Text>
                    <Text style={styles.categoryItem}>{item}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>

          <Text style={styles.paragraph}>
            With no tricks or surprises, we tell you up-front which templates
            you get for each Version. Indeed, you might just find yourself
            boxing-up the desktop, as you find that <Brand /> on your Tablet
            or Smartphone does it best, and with far less stress. But, writing
            is a very consuming task and can take a lot out of you, so to keep
            it fun, we threw in a 7-option Games Carousel called &ldquo;
            <Salihub />&rdquo;, standing for Space, Air, Land, Innards, High
            Seas, Underwater, and Baby-Bash-a-Germ. Play freely through the
            twists and surprises galore, and the titles speak for themselves.
          </Text>

          {/* Version × language ladder — four rows, each a bold label +
              a plain-colour "adds:" tail. Lives inside the same cream
              card as the templates panel so the two feel paired. */}
          <View style={styles.versionBox}>
            {VERSION_LANGUAGES.map((v) => (
              <View key={v.version} style={styles.versionRow}>
                <Text style={styles.versionLabel}>
                  Version {v.version}
                  <Text style={styles.versionSeparator}>  –  </Text>
                  <Text style={styles.versionTier}>{v.tier}</Text>
                </Text>
                <Text style={styles.versionLangs}>({v.langs})</Text>
              </View>
            ))}
          </View>

          <Text style={styles.paragraph}>
            <Brand /> was built by serious workers for those who want to do
            serious work, anywhere or everywhere, and unconstrained, every
            time. So, pick a version that fits, and every core writing tool
            opens up – no watermarks, no capped word counts, and no annoying
            third-party ads.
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
