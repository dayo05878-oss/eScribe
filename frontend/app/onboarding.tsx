// One-time onboarding tour. Shown right after the writer accepts the
// EULA and before the first-launch of `/(tabs)`. Three short slides
// that answer the "what do I have and what am I getting?" question
// before the paywall.
//
// Skippable at any point — writers who already know the app can
// dismiss and jump straight in. Marking complete is version-tagged
// so if the tour changes materially we can show it again.

import Feather from "@react-native-vector-icons/feather";
import { router } from "expo-router";
import { useState } from "react";
import { Dimensions, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoWithTm } from "@/src/components/logo-with-tm";
import { markOnboardingComplete } from "@/src/lib/onboarding-storage";
import { colors } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

interface Step {
  icon: string;
  eyebrow: string;
  title: string;
  body: string;
  cta: string;
  bullets: string[];
}

const STEPS: Step[] = [
  {
    icon: "book-open",
    eyebrow: "STEP 1 · WELCOME",
    title: "A quiet writing app that respects your files",
    body:
      "My eScribe Engine\u2122 is a local-first / mobile-first and distraction-free word processing Application with much more, as it is offline, with no subscription required, and packed with open-source fonts and other features. Pick a version that fits, and every core writing tool opens up \u2013 no watermarks, no capped word counts, and no annoying third-party ads. This was built by serious workers for those who want to do serious work, anywhere or everywhere, and anytime.",
    cta: "Show me what I have",
    bullets: [
      "Open-source fonts only \u2014 safe for commercial use",
      "Full offline writing on this device",
      "Export to DOCX-compatible formats any time",
    ],
  },
  {
    icon: "layers",
    eyebrow: "STEP 2 · WHAT'S INCLUDED",
    title: "7 templates + 10 covers to spark you",
    body:
      "Blueprint ships with Freestyle, Meeting Agenda, Memo, Resume and Grant / Funding Application — plus 10 fully customisable cover pages you can paint your own colours onto.",
    cta: "And what if I want more?",
    bullets: [
      "29 open-source fonts + license badges",
      "Live search, multi-select and share",
      "English offline spellcheck baked in",
    ],
  },
  {
    icon: "trending-up",
    eyebrow: "STEP 3 · UPGRADE ANYTIME",
    title: "Grow into the tier that fits",
    body:
      "Author adds French/Spanish/Portuguese, app lock and user templates. Studio adds Russian/Hindi, .docx import and print-ready PDF. Carpet adds German/Mandarin, auto-lock and handwriting-to-text.",
    cta: "Start writing",
    bullets: [
      "Author · $19.99 · daily writer kit",
      "Studio · $29.99 · power writer + cloud",
      "Carpet · $39.99 · every feature on",
    ],
  },
];

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const total = STEPS.length;
  const s = STEPS[step];
  const isLast = step === total - 1;

  const finish = async () => {
    await markOnboardingComplete();
    router.replace("/(tabs)");
  };

  const next = () => {
    if (isLast) {
      void finish();
    } else {
      setStep((i) => Math.min(total - 1, i + 1));
    }
  };

  const back = () => setStep((i) => Math.max(0, i - 1));

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 16,
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
    >
      {/* Header — logo left, Skip right */}
      <View style={styles.header}>
        <LogoWithTm size={22} />
        <TouchableOpacity
          onPress={finish}
          hitSlop={12}
          testID="onboarding-skip"
        >
          <Text style={styles.skip}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Step indicator dots */}
      <View style={styles.dots}>
        {STEPS.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, i === step && styles.dotActive]}
          />
        ))}
      </View>

      {/* Body — scrolls when the copy runs long or on smaller phones,
          which keeps the footer nav visible and avoids the tall empty
          gap that `flex:1 + justifyContent:center` used to leave when
          Step 1 had short copy. */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.iconWrap}>
          <Feather
            name={s.icon as any}
            size={38}
            color={colors.brandPrimary}
          />
        </View>
        <Text style={styles.eyebrow}>{s.eyebrow}</Text>
        <Text style={styles.title}>{s.title}</Text>
        <Text style={styles.copy}>{s.body}</Text>

        <View style={styles.bullets}>
          {s.bullets.map((b, i) => (
            <View key={i} style={styles.bulletRow}>
              <View style={styles.bulletDot}>
                <Feather
                  name="check"
                  size={13}
                  color={colors.onBrandPrimary}
                />
              </View>
              <Text style={styles.bulletText}>{b}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Footer nav */}
      <View style={styles.footer}>
        <TouchableOpacity
          onPress={back}
          disabled={step === 0}
          hitSlop={12}
          testID="onboarding-back"
          style={[styles.backBtn, step === 0 && styles.backBtnDisabled]}
        >
          <Feather
            name="chevron-left"
            size={18}
            color={step === 0 ? colors.muted : colors.onSurface}
          />
          <Text
            style={[
              styles.backBtnText,
              step === 0 && { color: colors.muted },
            ]}
          >
            Back
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={next}
          style={styles.nextBtn}
          testID={isLast ? "onboarding-finish" : "onboarding-next"}
        >
          <Text style={styles.nextBtnText}>{s.cta}</Text>
          <Feather
            name={isLast ? "check" : "arrow-right"}
            size={16}
            color={colors.onBrandPrimary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const { width: SCREEN_W } = Dimensions.get("window");

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  skip: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.4,
    padding: 6,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceTertiary,
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.brandPrimary,
  },
  body: {
    // Kept for backward-compat; unused since the tour switched to
    // ScrollView. Safe to remove in a later sweep.
    flex: 1,
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    paddingTop: Platform.OS === "ios" ? 8 : 4,
    paddingBottom: 16,
  },
  iconWrap: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
    alignSelf: "flex-start",
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  title: {
    color: colors.onSurface,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  copy: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
    maxWidth: SCREEN_W - 48,
  },
  bullets: {
    gap: 10,
    marginTop: 4,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bulletDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  bulletText: {
    color: colors.onSurface,
    fontSize: 14,
    flex: 1,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 12,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    padding: 10,
  },
  backBtnDisabled: { opacity: 0.5 },
  backBtnText: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "600",
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
    minWidth: 200,
    justifyContent: "center",
  },
  nextBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
});
