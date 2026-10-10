// Preview-only route: renders all 5 Cover Art Studio layout mockups so
// the user can approve the visual direction before we wire the studio
// into the photo-import flow. Not linked from any tab — reached only
// via /cover-preview.

import Feather from "@react-native-vector-icons/feather";
import { useRouter } from "expo-router";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { makeStyles, spacing, useTheme } from "@/src/theme";
import { AppScrollView as ScrollView } from "@/src/components/app-scroll-view";

// A neutral placeholder photo (unsplash-style desaturated cityscape) so
// each mockup uses the same source. Data-URI to keep the preview
// completely offline.
const PHOTO =
  "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=800&q=60";

const TITLE = "Winter in the Cascades";
const SUBTITLE = "A photo essay";

interface LayoutSpec {
  key: string;
  name: string;
  description: string;
  render: (styles: any, colors: any) => React.ReactElement;
}

const LAYOUTS: LayoutSpec[] = [
  {
    key: "bottom-ribbon",
    name: "Bottom Ribbon",
    description:
      "A charcoal band across the lower third holding your title. Reads like a National Geographic caption strip — bold, editorial, restrained.",
    render: (styles) => (
      <View style={styles.mock}>
        <Image source={{ uri: PHOTO }} style={styles.mockImg} />
        <View style={styles.ribbon}>
          <Text style={styles.ribbonTitle}>{TITLE}</Text>
          <Text style={styles.ribbonSubtitle}>{SUBTITLE}</Text>
        </View>
      </View>
    ),
  },
  {
    key: "full-overlay",
    name: "Full Overlay",
    description:
      "Soft dark scrim across the whole photo with the title centred. Elegant for high-contrast covers where the image alone is loud.",
    render: (styles) => (
      <View style={styles.mock}>
        <Image source={{ uri: PHOTO }} style={styles.mockImg} />
        <View style={styles.overlay}>
          <Text style={styles.overlayEyebrow}>MY ESCRIBE ENGINE</Text>
          <Text style={styles.overlayTitle}>{TITLE}</Text>
          <View style={styles.overlayRule} />
          <Text style={styles.overlaySubtitle}>{SUBTITLE}</Text>
        </View>
      </View>
    ),
  },
  {
    key: "corner-badge",
    name: "Corner Badge",
    description:
      "A small pill in the top-left corner keeps the photo unblocked while still marking the cover. Great for portfolios and photo journals.",
    render: (styles) => (
      <View style={styles.mock}>
        <Image source={{ uri: PHOTO }} style={styles.mockImg} />
        <View style={styles.corner}>
          <Text style={styles.cornerTitle}>{TITLE}</Text>
          <Text style={styles.cornerSubtitle}>{SUBTITLE.toUpperCase()}</Text>
        </View>
      </View>
    ),
  },
  {
    key: "vintage-stamp",
    name: "Vintage Stamp",
    description:
      "Sepia treatment plus a centred rounded frame with a serif title. Feels like a hand-processed print inside an album — warm and nostalgic.",
    render: (styles) => (
      <View style={styles.mock}>
        <Image source={{ uri: PHOTO }} style={[styles.mockImg, styles.sepia]} />
        <View style={styles.stampWrap}>
          <View style={styles.stamp}>
            <Text style={styles.stampTitle}>{TITLE}</Text>
            <Text style={styles.stampSubtitle}>· {SUBTITLE} ·</Text>
          </View>
        </View>
      </View>
    ),
  },
  {
    key: "magazine",
    name: "Magazine Cover",
    description:
      "Oversized serif title stacked over the top-left of the image. A magazine-cover aesthetic that works best on portrait photos with room up top.",
    render: (styles) => (
      <View style={styles.mock}>
        <Image source={{ uri: PHOTO }} style={styles.mockImg} />
        <View style={styles.mag}>
          <Text style={styles.magEyebrow}>ISSUE 01 · WINTER</Text>
          <Text style={styles.magTitle}>{TITLE}</Text>
          <Text style={styles.magSubtitle}>{SUBTITLE}</Text>
        </View>
      </View>
    ),
  },
];

export default function CoverPreview() {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{
        paddingTop: insets.top + spacing.md,
        paddingBottom: spacing.xxl,
      }}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={12}
        >
          <Feather name="arrow-left" size={20} color={colors.onSurface} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>COVER ART STUDIO · PREVIEWS</Text>
          <Text style={styles.title}>Pick a direction</Text>
          <Text style={styles.subtitle}>
            All five layouts I&apos;m ready to build. Tell me which to keep,
            drop, or tweak.
          </Text>
        </View>
      </View>

      {LAYOUTS.map((l, idx) => (
        <View key={l.key} style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.numberBadge}>
              <Text style={styles.numberBadgeText}>{idx + 1}</Text>
            </View>
            <Text style={styles.cardName}>{l.name}</Text>
          </View>
          <Text style={styles.cardDesc}>{l.description}</Text>
          {l.render(styles, colors)}
        </View>
      ))}
    </ScrollView>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
  },
  backBtn: { padding: 4, marginTop: 6 },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 4,
  },
  title: {
    color: colors.onSurface,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 18,
  },
  card: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.xl,
    padding: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  numberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  numberBadgeText: {
    color: colors.onBrandPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  cardName: {
    color: colors.onSurface,
    fontSize: 16,
    fontWeight: "700",
  },
  cardDesc: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
    marginBottom: spacing.md,
  },

  // Shared mockup shell — 3:4 portrait to mimic a cover page.
  mock: {
    width: "100%",
    aspectRatio: 3 / 4,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: "#111",
    justifyContent: "center",
  },
  mockImg: { width: "100%", height: "100%", position: "absolute" },

  // Bottom Ribbon
  ribbon: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(20,18,15,0.86)",
    padding: 18,
  },
  ribbonTitle: {
    color: "#F7F2E4",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  ribbonSubtitle: {
    color: "#B9AF97",
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "600",
  },

  // Full Overlay
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.42)",
    padding: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  overlayEyebrow: {
    color: "#F7F2E4",
    fontSize: 10,
    letterSpacing: 3,
    fontWeight: "600",
    opacity: 0.85,
  },
  overlayTitle: {
    color: "#FFFDF7",
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -0.6,
    textAlign: "center",
    marginTop: 10,
    marginBottom: 8,
  },
  overlayRule: {
    width: 44,
    height: 2,
    backgroundColor: "#F7F2E4",
    marginVertical: 8,
    opacity: 0.6,
  },
  overlaySubtitle: {
    color: "#F7F2E4",
    fontSize: 11,
    fontStyle: "italic",
    opacity: 0.9,
  },

  // Corner Badge
  corner: {
    position: "absolute",
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,253,247,0.94)",
    maxWidth: "70%",
  },
  cornerTitle: {
    color: "#1C1C1A",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  cornerSubtitle: {
    color: "#4D4B46",
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: "600",
    marginTop: 2,
  },

  // Vintage Stamp
  sepia: {
    // Web-only filter — no-ops on native but the mockup lives on the
    // preview screen which mostly gets viewed on the web preview.
    filter: "sepia(0.55) contrast(0.92) brightness(0.95)" as any,
  },
  stampWrap: {
    position: "absolute",
    left: 20,
    right: 20,
    top: 24,
    bottom: 24,
    borderWidth: 3,
    borderColor: "rgba(247,242,228,0.6)",
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  stamp: {
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: "rgba(247,242,228,0.7)",
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: "center",
    backgroundColor: "rgba(20,18,15,0.35)",
  },
  stampTitle: {
    color: "#FBE9C3",
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
    fontStyle: "italic",
    textAlign: "center",
  },
  stampSubtitle: {
    color: "#F5D8A2",
    fontSize: 10,
    letterSpacing: 3,
    marginTop: 4,
  },

  // Magazine Cover
  mag: {
    position: "absolute",
    top: 22,
    left: 22,
    right: 22,
  },
  magEyebrow: {
    color: "#FFF6DE",
    fontSize: 10,
    letterSpacing: 4,
    fontWeight: "700",
    marginBottom: 8,
  },
  magTitle: {
    color: "#FFFDF7",
    fontSize: 38,
    lineHeight: 40,
    fontWeight: "800",
    letterSpacing: -0.8,
    marginBottom: 8,
  },
  magSubtitle: {
    color: "#F7F2E4",
    fontSize: 12,
    fontStyle: "italic",
  },
}));
