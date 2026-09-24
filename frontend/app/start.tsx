// Start — the "big brand" landing screen. Same layout as the boot
// splash (large MEE wordmark, app name, tagline, version, credit
// line and website) with:
//   • a small "Recents" row of the writer's 3 most-recent documents
//     for one-tap resume, tucked under the tagline;
//   • two action pills at the bottom — Home hops to the wizard, Close
//     asks "Really close?" first before it actually exits.
//
// Reachable from the Home-tab "Start or Home?" popup as well as
// directly at /start.

import Feather from "@react-native-vector-icons/feather";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  BackHandler,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, type DocumentListItem } from "@/src/lib/api";
import { colors } from "@/src/theme";

const MEE_LOGO = require("@/assets/images/mee-logo.jpg");
const GCA_URL = "https://www.gcazone.com";

// A short, kind timeago (no external dep) — "just now", "5m", "2h", "3d".
function timeAgo(iso: string): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 45) return "just now";
  if (s < 60 * 60) return `${Math.max(1, Math.round(s / 60))}m`;
  if (s < 60 * 60 * 24) return `${Math.round(s / 3600)}h`;
  if (s < 60 * 60 * 24 * 30) return `${Math.round(s / 86400)}d`;
  return `${Math.round(s / (86400 * 30))}mo`;
}

export default function StartScreen() {
  const insets = useSafeAreaInsets();
  const [confirmClose, setConfirmClose] = useState(false);
  const version =
    (Constants.expoConfig?.version ??
      // @ts-expect-error Constants.manifest is loose typed on older SDKs
      Constants.manifest?.version ??
      "1.0.0") as string;

  const { data: docs = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: () => api.listDocuments(),
    staleTime: 60_000,
  });

  const recents: DocumentListItem[] = (docs ?? [])
    .slice()
    .sort(
      (a, b) =>
        Date.parse(b.updated_at || b.created_at) -
        Date.parse(a.updated_at || a.created_at),
    )
    .slice(0, 3);

  const goHome = () => {
    router.replace("/(tabs)");
  };

  const openDoc = (id: string) => {
    router.push(`/editor/${id}` as any);
  };

  const openGca = () => {
    // Kind fallback: on the web preview this just opens a new tab; on
    // native it hands off to the platform browser via expo-linking.
    Linking.openURL(GCA_URL).catch(() => {
      // Swallow — no toast infra here and we don't want to crash.
    });
  };

  const armClose = () => setConfirmClose(true);
  const cancelClose = () => setConfirmClose(false);

  const commitClose = () => {
    if (Platform.OS === "web") {
      // The tab was opened via a link — closing programmatically is
      // blocked in most browsers, so fall back to going back one entry.
      const w: any = globalThis as any;
      if (w?.window?.close) w.window.close();
      if (w?.history?.length > 1) w.history.back();
      return;
    }
    if (Platform.OS === "android") {
      BackHandler.exitApp();
      return;
    }
    // iOS: Apple doesn't allow programmatic exit. Stay put and reset
    // the confirmation state so the pill looks sane.
    setConfirmClose(false);
  };

  return (
    <View
      style={[
        styles.wrap,
        { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 24) },
      ]}
      testID="start-screen"
    >
      <View style={styles.content}>
        <View style={styles.logoBox}>
          <Image source={MEE_LOGO} style={styles.logo} resizeMode="contain" />
        </View>
        <Text style={styles.name}>My Ebantic Editor</Text>
        <Text style={styles.tagline}>Free · Open-source fonts · Offline</Text>

        {recents.length > 0 ? (
          <View style={styles.recentsBlock} testID="start-recents">
            <Text style={styles.recentsLabel}>PICK UP WHERE YOU LEFT OFF</Text>
            {recents.map((d) => (
              <TouchableOpacity
                key={d.id}
                style={styles.recentRow}
                onPress={() => openDoc(d.id)}
                testID={`start-recent-${d.id}`}
              >
                <View style={styles.recentIcon}>
                  <Feather name="file-text" size={13} color={colors.brandPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.recentTitle} numberOfLines={1}>
                    {d.title || "Untitled document"}
                  </Text>
                  <Text style={styles.recentMeta} numberOfLines={1}>
                    {timeAgo(d.updated_at || d.created_at)}
                    {d.word_count ? ` · ${d.word_count} words` : ""}
                  </Text>
                </View>
                <Feather name="chevron-right" size={14} color={colors.muted} />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        <View style={styles.rule} />
        <Text style={styles.version} testID="start-version">
          Version {version}
        </Text>
        <Text style={styles.credit}>Brought to you by GCA</Text>
        <Pressable onPress={openGca} hitSlop={8} testID="start-website">
          <Text style={styles.website}>www.gcazone.com</Text>
        </Pressable>
      </View>

      <View style={styles.pillRow}>
        <TouchableOpacity
          style={[styles.pill, styles.pillPrimary]}
          onPress={goHome}
          testID="start-pill-home"
        >
          <Text style={styles.pillPrimaryText}>Home</Text>
        </TouchableOpacity>
        {confirmClose ? (
          <View style={styles.confirmGroup}>
            <TouchableOpacity
              style={[styles.pill, styles.pillDanger]}
              onPress={commitClose}
              testID="start-pill-close-confirm"
            >
              <Text style={styles.pillPrimaryText}>Really close?</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={cancelClose}
              style={styles.cancelClose}
              hitSlop={8}
              testID="start-pill-close-cancel"
            >
              <Feather name="x" size={13} color={colors.muted} />
              <Text style={styles.cancelCloseText}>Never mind</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.pill, styles.pillSecondary]}
            onPress={armClose}
            testID="start-pill-close"
          >
            <Text style={styles.pillSecondaryText}>Close</Text>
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
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 360,
  },
  logoBox: {
    width: 200,
    height: 118,
    marginBottom: 20,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FBF6E9",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: 200, height: 118 },
  name: {
    color: colors.onSurface,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  tagline: {
    color: colors.muted,
    fontSize: 11,
    letterSpacing: 2.2,
    marginTop: 8,
    textTransform: "uppercase",
    fontWeight: "600",
    textAlign: "center",
  },
  recentsBlock: {
    width: "100%",
    marginTop: 20,
    marginBottom: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.5)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  recentsLabel: {
    color: colors.brandPrimary,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 6,
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  recentIcon: {
    width: 24,
    height: 24,
    borderRadius: 4,
    backgroundColor: "rgba(139, 61, 47, 0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  recentTitle: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: "600",
  },
  recentMeta: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 1,
  },
  rule: {
    width: 40,
    height: 2,
    backgroundColor: colors.brandPrimary,
    marginTop: 20,
    marginBottom: 10,
  },
  version: {
    color: colors.muted,
    fontSize: 12,
    letterSpacing: 1.6,
    fontWeight: "700",
  },
  credit: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 8,
    letterSpacing: 0.4,
  },
  website: {
    color: colors.brandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    marginTop: 4,
    textDecorationLine: "underline",
  },
  pillRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
    maxWidth: 340,
  },
  pill: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  pillPrimary: { backgroundColor: colors.brandPrimary },
  pillPrimaryText: {
    color: colors.onBrandPrimary,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  pillSecondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "transparent",
  },
  pillSecondaryText: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  pillDanger: {
    backgroundColor: colors.danger,
  },
  confirmGroup: {
    flex: 1,
    alignItems: "stretch",
  },
  cancelClose: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 6,
    paddingVertical: 6,
  },
  cancelCloseText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
});
