// Home — the landing screen. Simple top-down list of the templates
// available in the user's current version, plus the big Go/Launch
// button that spins up a document with the chosen template + writer
// prefs (font, size, page). Curious users can jump to Documents (tab 1)
// for the full list with All / Recent / Saved / Parked filters.

import Feather from "@react-native-vector-icons/feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppHeader } from "@/src/components/app-header";
import { Paywall } from "@/src/components/paywall";
import { api } from "@/src/lib/api";
import { useBackground } from "@/src/lib/background";
import { customiseCoverHtml } from "@/src/lib/cover-customize";
import { combineCoverAndBody } from "@/src/lib/cover-frame";
import { tierRank, tierVersion, useEntitlements } from "@/src/lib/entitlements";
import { TIER_INFO, type Tier } from "@/src/lib/iap";
import {
  canOpenTemplate,
  setPreviewUsedTemplate,
} from "@/src/lib/preview-limit";
import {
  deleteUserTemplate,
  listUserTemplates,
  pickAndParseImportableFile,
  saveDocAsUserTemplate,
  subscribeUserTemplates,
  type UserTemplate,
} from "@/src/lib/user-templates";
import { useWriterPrefs } from "@/src/lib/writer-prefs";
import {
  promptRotateForLandscape,
  withOrientationMarker,
} from "@/src/lib/orientation";
import { makeStyles, spacing, useTheme } from "@/src/theme";

// Session-scoped flag so the "Start or Home?" chooser only pops the
// first time Home receives focus in a cold app launch. Reset when the
// JS bundle reloads (i.e. next cold start).
let homeChoiceShownThisSession = false;

export default function HomeScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const { bg } = useBackground();
  const ent = useEntitlements();
  const prefs = useWriterPrefs();
  const [busy, setBusy] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [userTemplates, setUserTemplates] = useState<UserTemplate[]>([]);

  // Watch the local user-templates store so a fresh save on the
  // editor screen immediately shows up in the "My Templates" strip.
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const list = await listUserTemplates();
      if (alive) setUserTemplates(list);
    };
    void refresh();
    const unsub = subscribeUserTemplates(refresh);
    return () => {
      alive = false;
      unsub();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Also refresh on tab focus in case a save happened via a
      // path that didn't route through the subscribe emitter (e.g.,
      // a future cloud-sync merge).
      void listUserTemplates().then(setUserTemplates);
    }, []),
  );

  const { data: templates, isLoading } = useQuery({
    queryKey: ["templates"],
    queryFn: () => api.listTemplates(),
  });

  // Show ONLY the templates available at the user's current tier.
  // Covers now live in the dedicated Cover Options tab (badge "C") so
  // they don't clutter this list — writers still stack a cover on top
  // of the picked template through that tab.
  const availableTemplates = useMemo(
    () =>
      (templates ?? []).filter(
        (t) =>
          (t.type ?? "").toLowerCase() !== "cover" &&
          tierRank(t.min_tier as Tier) <= tierRank(ent.effectiveTier),
      ),
    [templates, ent.effectiveTier],
  );

  const parkedCount = useMemo(
    () =>
      (templates ?? []).filter(
        (t) =>
          (t.type ?? "").toLowerCase() !== "cover" &&
          tierRank(t.min_tier as Tier) > tierRank(ent.effectiveTier),
      ).length,
    [templates, ent.effectiveTier],
  );

  const coverOption = useMemo(
    () => (templates ?? []).find((t) => t.id === prefs.coverOptionId),
    [templates, prefs.coverOptionId],
  );
  const isCoverArt = prefs.coverOptionId?.startsWith("coverart_");
  const coverLabel = coverOption?.name ?? (isCoverArt ? "Photo cover" : "");

  // "Start or Home?" landing chooser — pops ONCE per cold app launch
  // when the writer first lands on Home, so they can leap to the
  // branded Start page or stay here. A module-level flag keeps the
  // modal from re-triggering every tab focus (which felt intrusive).
  // Lightweight — one modal, two pills.
  const [choiceOpen, setChoiceOpen] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!homeChoiceShownThisSession) {
        homeChoiceShownThisSession = true;
        setChoiceOpen(true);
      }
      return () => {};
    }, []),
  );

  // One-time migration: if the persisted templateId points at a cover
  // (older sessions used to allow this), silently promote it to the
  // Cover Option slot and reset the template to freestyle so Home stays
  // consistent with the new tab split.
  useEffect(() => {
    if (!templates?.length) return;
    const tpl = templates.find((t) => t.id === prefs.templateId);
    if (tpl && (tpl.type ?? "").toLowerCase() === "cover") {
      if (!prefs.coverOptionId) prefs.setCoverOptionId(tpl.id);
      prefs.setTemplateId("freestyle");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates]);

  const createDoc = useMutation({
    mutationFn: async () => {
      let html = "";
      let title = "Untitled document";
      let tplTier: Tier = "blueprint";
      let tplIdUsed: string | null = null;
      // When set, we'll auto-prompt the writer to rotate after the doc is
      // created and the editor opens. Only set for landscape templates.
      let orientationName: string | null = null;
      if (prefs.templateId && prefs.templateId !== "blank") {
        // User templates are device-local and prefixed with "user:"
        // in the writer-prefs store. Everything else is a backend
        // template pulled by id.
        if (prefs.templateId.startsWith("user:")) {
          const id = prefs.templateId.slice(5);
          const tpl = userTemplates.find((t) => t.id === id);
          if (tpl) {
            html = tpl.html;
            title = tpl.name;
            // User templates require Studio, and by definition the
            // writer already had Studio to create them — don't gate.
            tplTier = "author";
          }
        } else {
          try {
            const tpl = await api.getTemplate(prefs.templateId);
            html = tpl.html;
            title = tpl.name;
            tplTier = (tpl.min_tier ?? "blueprint") as Tier;
            tplIdUsed = tpl.id;
            // If the template declares a landscape layout, brand the doc
            // HTML with a persistent orientation marker so the editor and
            // future export/print flows can honour it. We remember the
            // template name too so the post-create prompt can be
            // contextual.
            if ((tpl as any).orientation === "landscape") {
              html = withOrientationMarker(html, "landscape");
              orientationName = tpl.name;
            }
          } catch {
            // Fall through to a blank doc.
          }
        }
      }
      // Preview-mode template limit: allow ONE preview-tier template per
      // active trial. If a different template above the paid tier is
      // attempted, block with alert and let the caller show upgrade CTA.
      if (tplIdUsed) {
        const check = await canOpenTemplate({
          paidTier: ent.tier,
          effective: ent.effectiveTier,
          tplTier,
          tplId: tplIdUsed,
        });
        if (!check.allowed) {
          const err = new Error("preview_used");
          (err as any).previewBlocked = true;
          throw err;
        }
        if (check.consumesPreview) {
          await setPreviewUsedTemplate(tplIdUsed);
        }
      }

      // Prepend the customised Cover Option (if any) so the writer's
      // freshly launched document starts with their picked cover page,
      // followed by the template body (or a blank page for freestyle).
      // A "coverart_" id means it's a photo-driven Cover Art Studio
      // creation — its HTML lives entirely inside coverConfig.overrides
      // under __coverart_html__.
      if (prefs.coverOptionId && prefs.coverOptionId !== tplIdUsed) {
        try {
          if (prefs.coverOptionId.startsWith("coverart_")) {
            const inlineHtml =
              prefs.coverConfig?.overrides?.["__coverart_html__"] ?? "";
            if (inlineHtml) {
              html = inlineHtml + html;
              if (!prefs.templateId || prefs.templateId === "blank") {
                title = prefs.coverConfig.overrides["[Book Title]"] ||
                  "Photo cover";
              }
            }
          } else {
            const cover = await api.getTemplate(prefs.coverOptionId);
            const covered = customiseCoverHtml(cover.html, prefs.coverConfig);
            html = combineCoverAndBody(prefs.coverOptionId, covered, html);
            if (!prefs.templateId || prefs.templateId === "blank") {
              title = cover.name;
            }
          }
        } catch {
          // Cover fetch failed — proceed with plain template body.
        }
      }

      const contentText = html
        ? html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
        : "";
      const doc = await api.createDocument({
        title,
        content_html: html,
        content_text: contentText,
        font_family: prefs.fontFamily,
        font_size: prefs.fontSize,
      });
      return { doc, orientationName };
    },
    onSuccess: async ({ doc, orientationName }) => {
      await qc.invalidateQueries({ queryKey: ["documents"] });
      // For landscape templates, prompt once BEFORE navigating so the
      // editor screen opens in the writer's chosen orientation.
      if (orientationName) {
        await promptRotateForLandscape(orientationName);
      }
      router.push(`/editor/${doc.id}`);
    },
    onError: (e: Error) => {
      if ((e as any).previewBlocked) {
        Alert.alert(
          "Preview limit reached",
          `Trial mode lets you open one template above your ${TIER_INFO[ent.tier].name} tier. ` +
            `You've already saved a preview template. Upgrade to unlock every ` +
            `template in this tier.`,
          [
            { text: "Not now", style: "cancel" },
            { text: "See upgrade", onPress: () => setShowPaywall(true) },
          ],
        );
        return;
      }
      Alert.alert("Could not launch", e.message);
    },
  });

  const launchGo = async () => {
    if (busy || createDoc.isPending) return;
    setBusy(true);
    try {
      await createDoc.mutateAsync();
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = useCallback(async () => {
    if (!ent.has("user_templates")) {
      setShowPaywall(true);
      return;
    }
    const allowDocx = ent.has("docx_import");
    const r = await pickAndParseImportableFile({ allowDocx });
    if (!r.ok) {
      if (r.reason === "cancelled") return;
      if (r.reason === "docx-not-allowed") {
        setShowPaywall(true);
        return;
      }
      Alert.alert(
        "Couldn't import",
        r.reason === "empty-file"
          ? "That file was empty. Pick one with some text in it."
          : r.reason,
      );
      return;
    }
    const parts = [
      `${r.wordCount} word${r.wordCount === 1 ? "" : "s"}`,
    ];
    if (r.imageCount > 0) {
      parts.push(`${r.imageCount} image${r.imageCount === 1 ? "" : "s"}`);
    }
    if (r.linkCount > 0) {
      parts.push(`${r.linkCount} link${r.linkCount === 1 ? "" : "s"}`);
    }
    const kindLine = r.fromDocx
      ? `Word .docx • ${parts.join(" • ")}`
      : `${r.originalName.split(".").pop()?.toUpperCase() ?? "TEXT"} • ${parts.join(" • ")}`;
    Alert.alert(
      `Import “${r.name}”`,
      `${kindLine}\n\nWhere should this land?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "New document",
          onPress: async () => {
            try {
              const doc = await api.createDocument({
                title: r.name,
                content_html: r.html,
                content_text: r.text,
                font_family: prefs.fontFamily,
                font_size: prefs.fontSize,
              });
              await qc.invalidateQueries({ queryKey: ["documents"] });
              router.push(`/editor/${doc.id}`);
            } catch (e: any) {
              Alert.alert(
                "Couldn't open",
                e?.message ?? "Failed to create the document.",
              );
            }
          },
        },
        {
          text: "Save as template",
          onPress: async () => {
            try {
              const tpl = await saveDocAsUserTemplate({
                name: r.name,
                description: "Imported from " + r.originalName,
                html: r.html,
              });
              Alert.alert(
                "Template saved",
                `“${tpl.name}” is now under My Templates.`,
              );
            } catch (e: any) {
              Alert.alert(
                "Couldn't save",
                e?.message ?? "Failed to save the template.",
              );
            }
          },
        },
      ],
    );
  }, [ent, prefs.fontFamily, prefs.fontSize, qc, router]);

  const renderTemplate = ({ item, index }: { item: any; index: number }) => {
    const selected = prefs.templateId === item.id;
    const tier = item.min_tier as Tier;
    const letter = String.fromCharCode(97 + index); // a, b, c, d, e, …
    return (
      <TouchableOpacity
        style={[styles.tplRow, selected && styles.tplRowSelected]}
        onPress={() => prefs.setTemplateId(item.id)}
        testID={`home-template-${item.id}`}
      >
        <View style={styles.tplNumWrap}>
          <Text style={styles.tplNum}>{letter}</Text>
        </View>
        <View style={styles.tplIcon}>
          <Feather name={item.icon as any} size={18} color={colors.brandPrimary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.tplName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.tplHint} numberOfLines={2}>
            {item.description}
          </Text>
          <View style={styles.tplBadgeRow}>
            <View
              style={[
                styles.tplVersion,
                tier === "blueprint" && { backgroundColor: colors.success },
              ]}
            >
              <Text
                style={[
                  styles.tplVersionText,
                  tier === "blueprint" && { color: colors.onSuccess },
                ]}
              >
                {tierVersion(tier)}
              </Text>
            </View>
            {item.orientation === "landscape" ? (
              <View style={styles.landscapeChip}>
                <View style={styles.landscapeMini} />
                <Text style={styles.landscapeChipText}>LANDSCAPE</Text>
              </View>
            ) : null}
            <Text style={styles.tplCategory}>{item.category}</Text>
          </View>
        </View>
        {selected ? (
          <View style={styles.tplCheck}>
            <Feather name="check" size={14} color={colors.onBrandPrimary} />
          </View>
        ) : (
          <Feather name="chevron-right" size={18} color={colors.muted} />
        )}
      </TouchableOpacity>
    );
  };

  const selectedTpl = (templates ?? []).find((t) => t.id === prefs.templateId);
  const bottomPad = 160 + insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
      <AppHeader />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brandPrimary} />
        </View>
      ) : (
        <>
          <FlatList
            data={availableTemplates}
            keyExtractor={(t) => t.id}
            renderItem={renderTemplate}
            ItemSeparatorComponent={() => <View style={styles.divider} />}
            contentContainerStyle={{ paddingBottom: bottomPad }}
            ListHeaderComponent={
              <View>
                <View style={styles.hero}>
                  <Text style={styles.heroEyebrow}>
                    MY ESCRIBE ENGINE · {TIER_INFO[ent.effectiveTier].name.toUpperCase()}
                  </Text>
                  <Text style={styles.heroTitle}>Pick a starting point</Text>
                  <Text style={styles.heroSubtitle}>
                    {availableTemplates.length} template
                    {availableTemplates.length === 1 ? "" : "s"} at your tier. Tap one, then follow the 2, 3, 4, 5 steps to Go.
                  </Text>
                  {coverOption || isCoverArt ? (
                    <TouchableOpacity
                      style={styles.coverPill}
                      onPress={() => router.push("/(tabs)/cover-options" as any)}
                      testID="home-cover-pill"
                    >
                      <Feather name="bookmark" size={12} color={colors.onBrandPrimary} />
                      <Text style={styles.coverPillText}>
                        Cover · {coverLabel}
                      </Text>
                      <Feather name="edit-2" size={11} color={colors.onBrandPrimary} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Author+: user-saved templates strip. Always shown when
                    the writer is entitled so the "Import file" pill is
                    discoverable — even before they've saved anything. */}
                {ent.has("user_templates") ? (
                  <View
                    style={styles.userTplBlock}
                    testID="home-user-templates"
                  >
                    <View style={styles.userTplHead}>
                      <Feather
                        name="bookmark"
                        size={12}
                        color={colors.brandPrimary}
                      />
                      <Text style={styles.userTplHeadText}>
                        MY TEMPLATES · {userTemplates.length}
                      </Text>
                      <View style={{ flex: 1 }} />
                      <TouchableOpacity
                        onPress={handleImportFile}
                        style={styles.userTplImportPill}
                        testID="home-import-pill"
                        accessibilityLabel="Import a file as template or new document"
                      >
                        <Feather
                          name="upload"
                          size={11}
                          color={colors.onBrandPrimary}
                        />
                        <Text style={styles.userTplImportPillText}>
                          {ent.has("docx_import")
                            ? "Import .docx / .md / .txt"
                            : "Import .md / .txt / .rtf"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {userTemplates.length === 0 ? (
                      <View style={styles.userTplEmpty}>
                        <Feather
                          name="inbox"
                          size={18}
                          color={colors.muted}
                        />
                        <Text style={styles.userTplEmptyText}>
                          No saved templates yet. Tap{" "}
                          <Text style={{ fontWeight: "700" }}>Import</Text> above
                          to pick a file, or open the editor and use{" "}
                          <Text style={{ fontWeight: "700" }}>
                            Save as Template
                          </Text>{" "}
                          in the more menu.
                        </Text>
                      </View>
                    ) : (
                      userTemplates.slice(0, 6).map((tpl) => {
                        const pid = `user:${tpl.id}`;
                        const selected = prefs.templateId === pid;
                        return (
                          <TouchableOpacity
                            key={tpl.id}
                            style={[
                              styles.userTplRow,
                              selected && styles.userTplRowSelected,
                            ]}
                            onPress={() => prefs.setTemplateId(pid)}
                            onLongPress={() => {
                              Alert.alert(
                                "Delete template?",
                                `Remove “${tpl.name}” from your local templates. This won't touch documents you've already created from it.`,
                                [
                                  { text: "Cancel", style: "cancel" },
                                  {
                                    text: "Delete",
                                    style: "destructive",
                                    onPress: async () => {
                                      await deleteUserTemplate(tpl.id);
                                      if (prefs.templateId === pid) {
                                        prefs.setTemplateId("freestyle");
                                      }
                                    },
                                  },
                                ],
                              );
                            }}
                            testID={`home-user-template-${tpl.id}`}
                          >
                            <View style={styles.userTplIcon}>
                              <Feather
                                name="file-text"
                                size={13}
                                color={colors.brandPrimary}
                              />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text
                                style={styles.userTplName}
                                numberOfLines={1}
                              >
                                {tpl.name}
                              </Text>
                              <Text
                                style={styles.userTplHint}
                                numberOfLines={1}
                              >
                                {tpl.wordCount} word
                                {tpl.wordCount === 1 ? "" : "s"} · {tpl.category}
                              </Text>
                            </View>
                            {selected ? (
                              <View style={styles.tplCheck}>
                                <Feather
                                  name="check"
                                  size={12}
                                  color={colors.onBrandPrimary}
                                />
                              </View>
                            ) : (
                              <Feather
                                name="chevron-right"
                                size={16}
                                color={colors.muted}
                              />
                            )}
                          </TouchableOpacity>
                        );
                      })
                    )}
                    {userTemplates.length > 0 ? (
                      <Text style={styles.userTplFoot}>
                        Long-press a template to delete it. Save more from the editor&apos;s more menu.
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            }
            ListFooterComponent={
              parkedCount > 0 ? (
                <View style={styles.footerCard} testID="home-parked-hint">
                  <Feather name="archive" size={16} color={colors.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.footerTitle}>
                      {parkedCount} template{parkedCount === 1 ? "" : "s"} parked
                    </Text>
                    <Text style={styles.footerHint}>
                      Higher tiers unlock more templates. Peek at everything under Documents ›
                      Parked, or upgrade to bring them home.
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.footerBtn}
                    onPress={() => setShowPaywall(true)}
                    testID="home-parked-upgrade"
                  >
                    <Text style={styles.footerBtnText}>See plans</Text>
                  </TouchableOpacity>
                </View>
              ) : null
            }
            testID="home-templates-list"
          />

          <TouchableOpacity
            style={[styles.goFab, { bottom: insets.bottom + spacing.lg + 60 }]}
            onPress={launchGo}
            disabled={busy || createDoc.isPending}
            testID="home-go-fab"
            accessibilityLabel="Go — launch editor with current template and prefs"
          >
            {busy || createDoc.isPending ? (
              <ActivityIndicator color={colors.onBrandPrimary} />
            ) : (
              <>
                <View style={styles.goStepBadge}>
                  <Text style={styles.goStepText}>5</Text>
                </View>
                <Feather name="play" size={16} color={colors.onBrandPrimary} />
                <Text style={styles.goFabText}>
                  Go
                  {selectedTpl ? ` · ${selectedTpl.name}` : ""}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </>
      )}

      <Modal
        visible={showPaywall}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPaywall(false)}
      >
        <Paywall visible={showPaywall} onClose={() => setShowPaywall(false)} />
      </Modal>

      {/* Start or Home? — pops on focus so writers can leap to the
          Start splash page or stay here on Home. Dismissable via the
          Home pill; tapping the backdrop stays on Home too. */}
      <Modal
        visible={choiceOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setChoiceOpen(false)}
      >
        <TouchableOpacity
          style={styles.choiceBackdrop}
          activeOpacity={1}
          onPress={() => setChoiceOpen(false)}
          testID="home-choice-backdrop"
        >
          <View style={styles.choiceCard}>
            <Text style={styles.choiceEyebrow}>WELCOME BACK</Text>
            <Text style={styles.choiceTitle}>Start or Home?</Text>
            <Text style={styles.choiceHint}>
              Jump to the branded Start page (with a Close pill) or stay on
              Home and build a document.
            </Text>
            <View style={styles.choicePillRow}>
              <TouchableOpacity
                style={[styles.choicePill, styles.choicePillSecondary]}
                onPress={() => {
                  setChoiceOpen(false);
                  router.push("/start" as any);
                }}
                testID="home-choice-start"
              >
                <Feather name="log-in" size={13} color={colors.onSurface} />
                <Text style={styles.choicePillSecondaryText}>Start</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.choicePill, styles.choicePillPrimary]}
                onPress={() => setChoiceOpen(false)}
                testID="home-choice-home"
              >
                <Feather name="home" size={13} color={colors.onBrandPrimary} />
                <Text style={styles.choicePillPrimaryText}>Home</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  container: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  choiceBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  choiceCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 24,
    alignItems: "stretch",
  },
  choiceEyebrow: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 4,
  },
  choiceTitle: {
    color: colors.onSurface,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  choiceHint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  choicePillRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },
  choicePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 999,
  },
  choicePillPrimary: {
    backgroundColor: colors.brandPrimary,
  },
  choicePillPrimaryText: {
    color: colors.onBrandPrimary,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  choicePillSecondary: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "transparent",
  },
  choicePillSecondaryText: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  heroEyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "700",
    marginBottom: 6,
  },
  heroTitle: {
    color: colors.onSurface,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },

  coverPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: spacing.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  coverPillText: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  tplRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md + 2,
    backgroundColor: colors.surface,
  },
  tplRowSelected: {
    backgroundColor: colors.brandTertiary,
    borderLeftWidth: 3,
    borderLeftColor: colors.brandPrimary,
    paddingLeft: spacing.xl - 3,
  },
  tplNumWrap: {
    width: 20,
    alignItems: "center",
  },
  tplNum: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "700",
  },
  tplIcon: {
    width: 36,
    height: 36,
    borderRadius: 4,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  tplName: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: "600",
  },
  tplHint: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  tplBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: 4,
  },
  tplVersion: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    backgroundColor: colors.brandTertiary,
  },
  tplVersionText: {
    color: colors.onBrandTertiary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  tplCategory: {
    color: colors.muted,
    fontSize: 10,
    letterSpacing: 0.5,
    fontWeight: "500",
  },
  landscapeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: colors.surface,
  },
  landscapeMini: {
    width: 12,
    height: 8,
    borderRadius: 1,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: "transparent",
  },
  landscapeChipText: {
    color: colors.brandPrimary,
    fontSize: 8,
    letterSpacing: 0.8,
    fontWeight: "800",
  },
  tplCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },

  userTplBlock: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  userTplHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  userTplHeadText: {
    color: colors.brandPrimary,
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: "800",
  },
  userTplImportPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.brandPrimary,
  },
  userTplImportPillText: {
    color: colors.onBrandPrimary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  userTplEmpty: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  userTplEmptyText: {
    flex: 1,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  userTplRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  userTplRowSelected: {
    backgroundColor: colors.surface,
  },
  userTplIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  userTplName: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: "600",
  },
  userTplHint: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  userTplFoot: {
    color: colors.muted,
    fontSize: 11,
    fontStyle: "italic",
    marginTop: 6,
    paddingHorizontal: 4,
  },
  divider: {
    height: 0.5,
    backgroundColor: colors.divider,
    marginLeft: spacing.xl + 20 + spacing.md,
  },

  footerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginHorizontal: spacing.xl,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.brandPrimary,
    backgroundColor: colors.brandTertiary,
  },
  footerTitle: { color: colors.onSurface, fontSize: 14, fontWeight: "700" },
  footerHint: { color: colors.muted, fontSize: 12, marginTop: 2, lineHeight: 17 },
  footerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    backgroundColor: colors.brandPrimary,
  },
  footerBtnText: {
    color: colors.onBrandPrimary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
  },

  goFab: {
    position: "absolute",
    right: spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 2,
    borderRadius: 28,
    backgroundColor: colors.brandPrimary,
    boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
    elevation: 6,
  },
  goStepBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  goStepText: {
    color: colors.onBrandPrimary,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
  },
  goFabText: {
    color: colors.onBrandPrimary,
    fontWeight: "700",
    fontSize: 14,
    maxWidth: 220,
  },
}));
