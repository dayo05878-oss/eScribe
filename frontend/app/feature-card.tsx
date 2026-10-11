// Landscape feature cards
// -----------------------------------------------------------------------
// A single screen that renders the comparison grid in two modes:
//   `?mode=6` — all six versions (V1-V4 shipped, V5 Publisher planned,
//               V6 TBD planned). Used in-app from Settings; the writer
//               tilts their device to landscape to compare.
//   `?mode=4` — V1-V4 only, no planned columns. Used as the
//               App Store / Play Store / website hero card.
//
// Export surface — three one-tap paths, all Expo-Go-safe:
//   1. "PNG"      → system share sheet with a friendly-named PNG so
//                   writers can "Save to Files" / "Save to Downloads".
//   2. "Save PDF" → expo-print renders the captured card to a single-
//                   page landscape-US-Letter PDF, then share-sheet it.
//                   PDFs save cleanly to Files / Downloads on every OS.
//   3. "Print"    → expo-print opens the native print dialog (AirPrint
//                   on iOS, PrintService on Android) which also offers
//                   "Save as PDF" without any app-chooser detour.
//
// We lock the screen to landscape in both modes with
// `expo-screen-orientation` on mount and release on unmount.

import Feather from "@react-native-vector-icons/feather";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import { Stack, router, useLocalSearchParams } from "expo-router";
import * as ScreenOrientation from "expo-screen-orientation";
import * as Sharing from "expo-sharing";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import ViewShot from "react-native-view-shot";

import { AppHeader } from "@/src/components/app-header";
import { useTheme, spacing } from "@/src/theme";

// Thumbnail URL helper — mirrors the one in preview-gallery.tsx. Loads
// the server-rendered PNG at /api/templates/{id}/thumbnail.png so we
// don't need to re-render HTML on-device.
const BACKEND_URL =
  (Constants.expoConfig?.extra?.EXPO_BACKEND_URL as string | undefined) ??
  (process.env.EXPO_PUBLIC_BACKEND_URL as string | undefined) ??
  "";
function thumbUrl(id: string): string {
  const base = BACKEND_URL.replace(/\/+$/, "");
  return base
    ? `${base}/api/templates/${id}/thumbnail.png`
    : `/api/templates/${id}/thumbnail.png`;
}

// One cover + one monogram per tier is highlighted in the hero preview
// strip so writers can see — at a glance — exactly what that tier's
// design upgrade looks like without needing to open the Preview Gallery.
const HERO_PICKS: Record<string, { cover: string; mono: string }> = {
  blueprint: { cover: "cover_book",             mono: "monogram_botanical" },
  author:    { cover: "cover_journal_v2",       mono: "monogram_quill_v2" },
  studio:    { cover: "cover_report_v3",        mono: "monogram_deco_v3" },
  carpet:    { cover: "cover_book_v4",          mono: "monogram_ribbon_v4" },
  publisher: { cover: "cover_proposal_v7",      mono: "monogram_quill_v5" },
  v6:        { cover: "cover_report_v7",        mono: "monogram_botanical_v8" },
};

type ColDef = {
  key: string;
  version: string;   // "V1", "V5", …
  name: string;      // "Blueprint", "Publisher", …
  price: string;     // "$9.99", "Planned", …
  tagline: string;
  highlight?: "shipped" | "planned";
};

const COLS_6: ColDef[] = [
  { key: "blueprint", version: "V1", name: "Blueprint", price: "$9.99",   tagline: "English kit · offline · 29 fonts", highlight: "shipped" },
  { key: "author",    version: "V2", name: "Author",    price: "$19.99",  tagline: "+Fr/Es/Pt · app lock · tables",     highlight: "shipped" },
  { key: "studio",    version: "V3", name: "Studio",    price: "$29.99",  tagline: "+Ru/Hi · .docx import · themes",    highlight: "shipped" },
  { key: "carpet",    version: "V4", name: "Carpet",    price: "$39.99",  tagline: "+De/Zh · handwriting · custom fonts",highlight: "shipped" },
  { key: "publisher", version: "V5", name: "Extant",   price: "$59.99",  tagline: "Pagination · footnotes · DOCX · pencil surface", highlight: "planned" },
  { key: "v6",        version: "V6", name: "Terra",    price: "TBD",     tagline: "Premium-plus · reserved",            highlight: "planned" },
];

const COLS_4: ColDef[] = COLS_6.slice(0, 4);

// Each row = one capability. "✓" means the column includes this
// capability; blank cell means it doesn't. "+" denotes a tier-specific
// enhancement (e.g., "+Fr/Es/Pt" languages).
type Row = { label: string; group: string; cells: Record<string, string> };

const ROWS: Row[] = [
  // Writing engine
  { group: "Writing", label: "Rich editor + autosave",       cells: { blueprint: "✓", author: "✓", studio: "✓", carpet: "✓", publisher: "✓", v6: "✓" } },
  { group: "Writing", label: "Open-source fonts",            cells: { blueprint: "29", author: "44", studio: "59", carpet: "74", publisher: "74+", v6: "74+" } },
  { group: "Writing", label: "Custom-font upload",           cells: { blueprint: "", author: "", studio: "", carpet: "✓", publisher: "✓", v6: "✓" } },
  { group: "Writing", label: "Spellcheck languages",         cells: { blueprint: "En", author: "+Fr/Es/Pt", studio: "+Ru/Hi", carpet: "+De/Zh", publisher: "+", v6: "+" } },

  // Covers / monograms
  { group: "Design",  label: "Cover templates",              cells: { blueprint: "10", author: "18", studio: "26", carpet: "34", publisher: "42", v6: "50" } },
  { group: "Design",  label: "Monogram paper motifs",        cells: { blueprint: "5", author: "10", studio: "15", carpet: "20", publisher: "35", v6: "40" } },
  { group: "Design",  label: "Themes",                       cells: { blueprint: "1", author: "+Dark/Blue", studio: "+Sepia/Grey", carpet: "+3", publisher: "+", v6: "+" } },

  // Templates
  { group: "Templates", label: "Starter body templates",     cells: {
    blueprint: "7\n(Freestyle · Agenda · Memo · PO · Time Sheet · Resume · Grant App)",
    author:    "+4\n(Task Planner · Meeting Minutes · Cover Letter · Risk Register)",
    studio:    "+4\n(Meal Planner · Business Case · Interview Qs · Code of Conduct)",
    carpet:    "+4\n(Crisis Mgmt · Board Resolution · Onboarding · POPS Checklist)",
    publisher: "+",
    v6:        "+",
  } },
  { group: "Templates", label: "User-saved templates",       cells: { blueprint: "", author: "✓", studio: "✓", carpet: "✓", publisher: "✓", v6: "✓" } },

  // Security
  { group: "Security", label: "App lock + biometrics",       cells: { blueprint: "", author: "✓", studio: "✓", carpet: "✓", publisher: "✓", v6: "✓" } },
  { group: "Security", label: "Auto-lock",                   cells: { blueprint: "", author: "", studio: "", carpet: "✓", publisher: "✓", v6: "✓" } },

  // Import / export
  { group: "I/O",      label: "PDF · HTML · TXT · Markdown export", cells: { blueprint: "✓", author: "✓", studio: "✓", carpet: "✓", publisher: "✓", v6: "✓" } },
  { group: "I/O",      label: ".docx import",                 cells: { blueprint: "", author: "", studio: "✓", carpet: "✓", publisher: "✓", v6: "✓" } },
  { group: "I/O",      label: "RTF import + export",          cells: { blueprint: "", author: "✓", studio: "✓", carpet: "✓", publisher: "✓", v6: "✓" } },
  { group: "I/O",      label: ".docx export",                 cells: { blueprint: "", author: "", studio: "", carpet: "", publisher: "✓ (planned)", v6: "✓" } },

  // Pencil / pagination (V5+)
  { group: "V5+",      label: "True pagination · print preview", cells: { blueprint: "", author: "", studio: "", carpet: "", publisher: "✓ (planned)", v6: "✓" } },
  { group: "V5+",      label: "Headers · footers · sections",  cells: { blueprint: "", author: "", studio: "", carpet: "", publisher: "✓ (planned)", v6: "✓" } },
  { group: "V5+",      label: "Footnotes · endnotes",          cells: { blueprint: "", author: "", studio: "", carpet: "", publisher: "✓ (planned)", v6: "✓" } },
  { group: "V5+",      label: "Native pencil surface",         cells: { blueprint: "", author: "", studio: "", carpet: "(cleanup only)", publisher: "✓ (planned)", v6: "✓" } },
];

export default function FeatureCardScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode = params?.mode === "4" ? "4" : "6";
  const cols = mode === "4" ? COLS_4 : COLS_6;
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const viewShotRef = useRef<ViewShot>(null);
  const [exporting, setExporting] = useState<null | "png" | "pdf" | "print">(null);

  useEffect(() => {
    // Prefer landscape — this screen is designed to be read sideways.
    // If the device refuses to rotate (locked settings), the layout
    // still works vertically but the writer sees a hint.
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => {
      ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, []);

  // Friendly filename stem based on current mode.
  const fileStem = `MyEScribe-Feature-Card-V1-V${mode === "4" ? "4" : "6"}`;

  // Capture the grid as a PNG file for the Share sheet. In Expo Go,
  // Capture the grid as a PNG file in the experience's scoped cache
  // under a friendly filename. In Expo Go, scoped cache paths are the
  // *only* paths that legacy FileSystem, Sharing, and SAF will all
  // accept — anything else gets "not readable" rejections.
  const capturePng = useCallback(async (): Promise<string> => {
    const node: any = viewShotRef.current;

    if (Platform.OS === "web") {
      const rawUri: string | undefined = await node?.capture?.();
      if (!rawUri) throw new Error("Capture returned no URI");
      return rawUri;
    }

    const b64raw: string | undefined = await node?.capture?.({ result: "base64" });
    if (!b64raw) throw new Error("Capture returned no base64 data");
    const b64 = b64raw.replace(/^data:image\/[a-z]+;base64,/i, "");

    const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? "";
    const dest = `${dir}${fileStem}.png`;
    try { await FileSystem.deleteAsync(dest, { idempotent: true }); } catch {}
    await FileSystem.writeAsStringAsync(dest, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return dest;
  }, [fileStem]);

  // Build a minimal single-page HTML wrapper around a scoped-cache
  // PNG file. We reference the image via its file:// URL (NOT a huge
  // base64 data URL) so expo-print's internal WebView doesn't choke
  // on the payload size — large data: URLs silently break on some
  // Android WebView builds.
  const buildPdfHtml = useCallback((pngFileUri: string): string => {
    return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      @page { size: letter landscape; margin: 0; }
      html, body { margin: 0; padding: 0; height: 100%; }
      body { display: flex; align-items: center; justify-content: center; background: #fff; }
      img { width: 100%; height: 100%; object-fit: contain; }
    </style>
  </head>
  <body>
    <img src="${pngFileUri}" alt="MyEScribe Feature Card" />
  </body>
</html>`;
  }, []);

  // On Android, the system Share Sheet is a SEND intent chooser — it
  // only lists apps that can RECEIVE content (Drive, WhatsApp, etc.),
  // not a "Save to Downloads" action. For a real file-save experience
  // we use the Storage Access Framework (SAF): the writer picks a
  // folder (Downloads, Documents, SD card, …) and we write the file
  // into it with the friendly name. This is Expo-Go-safe because SAF
  // runs through the OS Document provider, not our scoped FS.
  //
  // Returns true if the file was written to the user-chosen folder,
  // false if they cancelled or SAF isn't available.
  const saveToDownloadsAndroid = useCallback(
    async (
      scopedFilePath: string,
      filename: string,
      mimeType: string,
    ): Promise<boolean> => {
      if (Platform.OS !== "android") return false;
      const SAF = (FileSystem as any).StorageAccessFramework;
      if (!SAF?.requestDirectoryPermissionsAsync) return false;

      const permissions = await SAF.requestDirectoryPermissionsAsync();
      if (!permissions.granted) return false;

      // Read the scoped file as base64 and hand it to SAF to write
      // under the user's chosen directory with our friendly name.
      const b64 = await FileSystem.readAsStringAsync(scopedFilePath, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const safUri = await SAF.createFileAsync(
        permissions.directoryUri,
        filename,
        mimeType,
      );
      await FileSystem.writeAsStringAsync(safUri, b64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return true;
    },
    [],
  );

  // Export the captured card as a PNG. Android gets a SAF folder
  // picker (direct file save); iOS gets the native share sheet
  // (includes "Save Image" / "Save to Files" / "Save to Photos").
  const handleSharePng = useCallback(async () => {
    if (exporting) return;
    try {
      setExporting("png");
      const uri = await capturePng();

      if (Platform.OS === "web") {
        try { await Linking.openURL(uri); } catch {}
        return;
      }

      if (Platform.OS === "android") {
        const saved = await saveToDownloadsAndroid(
          uri,
          `${fileStem}.png`,
          "image/png",
        );
        if (saved) {
          Alert.alert("Saved", `${fileStem}.png was saved to the folder you picked.`);
          return;
        }
        // User cancelled the folder picker — fall through to Share Sheet
        // so they can still send it somewhere if they want.
      }

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert(
          "Can't share the card",
          "This device doesn't expose a system share sheet.",
        );
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: `Save ${fileStem}.png`,
        UTI: "public.png",
      });
    } catch (e: any) {
      Alert.alert(
        "Couldn't save the card",
        e?.message ?? "The capture failed. Please try again in landscape mode.",
      );
    } finally {
      setExporting(null);
    }
  }, [exporting, capturePng, saveToDownloadsAndroid, fileStem]);

  // Export the captured card as a PDF. Android: SAF folder picker.
  // iOS: share sheet (Save to Files, Mail, etc.). Web: PNG download.
  const handleSavePdf = useCallback(async () => {
    if (exporting) return;
    try {
      setExporting("pdf");

      if (Platform.OS === "web") {
        const pngUri = await capturePng();
        try { await Linking.openURL(pngUri); } catch {}
        return;
      }

      // 1. Capture to a scoped PNG file (friendly name).
      const pngFileUri = await capturePng();
      // 2. Build an HTML doc that references that file via file://.
      //    No giant base64 data URLs = WebView stays stable.
      const html = buildPdfHtml(pngFileUri);
      // 3. Ask expo-print for the PDF as base64 — bypasses the Print
      //    sandbox file entirely.
      const printed = await Print.printToFileAsync({
        html,
        base64: true,
        // Landscape US Letter (points): 792 x 612
        width: 792,
        height: 612,
      });
      if (!printed?.base64) throw new Error("PDF generation returned no base64");

      // 4. Write the PDF into our scoped cache under the friendly name.
      const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? "";
      const dest = `${dir}${fileStem}.pdf`;
      try { await FileSystem.deleteAsync(dest, { idempotent: true }); } catch {}
      await FileSystem.writeAsStringAsync(dest, printed.base64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // 5a. Android: SAF folder picker (direct Save to Downloads).
      if (Platform.OS === "android") {
        const saved = await saveToDownloadsAndroid(
          dest,
          `${fileStem}.pdf`,
          "application/pdf",
        );
        if (saved) {
          Alert.alert("Saved", `${fileStem}.pdf was saved to the folder you picked.`);
          return;
        }
        // Fall through to Share Sheet so cancel isn't a dead-end.
      }

      // 5b. iOS / Android-cancel-fallback: native share sheet.
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert(
          "Can't share the PDF",
          "This device doesn't expose a system share sheet.",
        );
        return;
      }
      await Sharing.shareAsync(dest, {
        mimeType: "application/pdf",
        dialogTitle: `Save ${fileStem}.pdf`,
        UTI: "com.adobe.pdf",
      });
    } catch (e: any) {
      Alert.alert(
        "Couldn't build the PDF",
        e?.message ?? "The PDF generation failed. Please try again in landscape mode.",
      );
    } finally {
      setExporting(null);
    }
  }, [exporting, capturePng, buildPdfHtml, saveToDownloadsAndroid, fileStem]);

  // Open the native print dialog. We generate a PDF first (same as
  // Save PDF) and hand it to Print.printAsync as a URI — this way the
  // printer receives a document with proper letter-landscape page
  // dimensions. If we instead passed raw HTML the Android print
  // preview would re-render it at the device's default paper size
  // and shrink the card down awkwardly.
  const handlePrint = useCallback(async () => {
    if (exporting) return;
    try {
      setExporting("print");
      if (Platform.OS === "web") {
        const pngUri = await capturePng();
        try { await Linking.openURL(pngUri); } catch {}
        return;
      }

      // 1. Capture the card to a scoped PNG file.
      const pngFileUri = await capturePng();
      // 2. Build an HTML doc that references the PNG via file://.
      const html = buildPdfHtml(pngFileUri);
      // 3. Render HTML to a landscape US Letter PDF (base64).
      const printed = await Print.printToFileAsync({
        html,
        base64: true,
        width: 792,
        height: 612,
      });
      if (!printed?.base64) throw new Error("PDF generation returned no base64");
      // 4. Write the PDF into our scoped cache.
      const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? "";
      const pdfPath = `${dir}${fileStem}.pdf`;
      try { await FileSystem.deleteAsync(pdfPath, { idempotent: true }); } catch {}
      await FileSystem.writeAsStringAsync(pdfPath, printed.base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      // 5. Hand the PDF to the system print dialog as a URI — this
      //    bypasses the "re-render HTML at wrong paper size" bug.
      await Print.printAsync({ uri: pdfPath });
    } catch (e: any) {
      // Cancelling the print dialog throws on some platforms — swallow.
      const msg = (e?.message ?? "").toLowerCase();
      if (msg.includes("cancel") || msg.includes("dismiss")) return;
      Alert.alert(
        "Couldn't open print",
        e?.message ?? "The print dialog failed to open.",
      );
    } finally {
      setExporting(null);
    }
  }, [exporting, capturePng, buildPdfHtml, fileStem]);

  // Group rows for a visual spacer between sections.
  const groups: { group: string; rows: Row[] }[] = [];
  ROWS.forEach((r) => {
    const last = groups[groups.length - 1];
    if (last && last.group === r.group) last.rows.push(r);
    else groups.push({ group: r.group, rows: [r] });
  });

  // Each cell is a fixed-width square-ish rectangle so the grid stays
  // tabular on any screen width.
  const colCount = cols.length + 1; // +1 for the row label column
  const minColWidth = 110;
  const totalMin = minColWidth * colCount;
  const grow = Math.max(0, width - totalMin - spacing.md * 2);
  const extraPerCol = grow / colCount;
  const colWidth = minColWidth + extraPerCol;

  // The captured width must be the natural grid width so the exported
  // PNG shows every column; the on-screen horizontal ScrollView may
  // only reveal part of it. We compute the "ideal" layout width that
  // fits a cleaner column size (160 px) for export.
  const exportColWidth = Math.max(colWidth, 160);
  const exportWidth = exportColWidth * colCount + spacing.md * 2;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <AppHeader
        title={`Feature card · ${mode === "6" ? "V1-V6" : "V1-V4"}`}
        subtitle={
          mode === "6"
            ? "6 versions · in-app roadmap · V5/V6 planned"
            : "4 versions · App & Play Store / website"
        }
      />

      {/* Action bar */}
      <View style={styles.actionBar}>
        {!isLandscape ? (
          <View style={styles.rotateHint}>
            <Feather name="rotate-cw" size={13} color={colors.brandPrimary} />
            <Text style={styles.rotateHintText}>
              Tilt sideways for best readability
            </Text>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        {/* PNG — image share */}
        <TouchableOpacity
          style={[styles.exportBtn, styles.exportBtnGhost, !!exporting && { opacity: 0.5 }]}
          onPress={handleSharePng}
          disabled={!!exporting}
          testID="feature-card-share-png"
        >
          {exporting === "png" ? (
            <ActivityIndicator size="small" color={colors.brandPrimary} />
          ) : (
            <Feather name="image" size={14} color={colors.brandPrimary} />
          )}
          <Text style={styles.exportBtnGhostText}>PNG</Text>
        </TouchableOpacity>

        {/* PDF — recommended path (direct Save to Files / Downloads) */}
        <TouchableOpacity
          style={[styles.exportBtn, styles.exportBtnPrimary, !!exporting && { opacity: 0.5 }]}
          onPress={handleSavePdf}
          disabled={!!exporting}
          testID="feature-card-save-pdf"
        >
          {exporting === "pdf" ? (
            <ActivityIndicator size="small" color={colors.onBrand} />
          ) : (
            <Feather name="file-text" size={14} color={colors.onBrand} />
          )}
          <Text style={styles.exportBtnPrimaryText}>Save PDF</Text>
        </TouchableOpacity>

        {/* Print — opens native print dialog with "Save as PDF" */}
        <TouchableOpacity
          style={[styles.exportBtn, styles.exportBtnGhost, !!exporting && { opacity: 0.5 }]}
          onPress={handlePrint}
          disabled={!!exporting}
          testID="feature-card-print"
        >
          {exporting === "print" ? (
            <ActivityIndicator size="small" color={colors.brandPrimary} />
          ) : (
            <Feather name="printer" size={14} color={colors.brandPrimary} />
          )}
          <Text style={styles.exportBtnGhostText}>Print</Text>
        </TouchableOpacity>
      </View>

      {/*
        Two-axis scroll. Outer vertical ScrollView lets the writer
        scroll through all the feature rows; inner horizontal
        ScrollView lets them scroll across the 6 (or 4) tier columns
        on narrow phones. The ViewShot wraps the FULL grid at its
        natural width so the export PNG contains every row + column
        regardless of the viewport.
      */}
      <ScrollView
        contentContainerStyle={styles.scrollV}
        showsVerticalScrollIndicator
      >
        <ScrollView
          horizontal
          contentContainerStyle={styles.scrollH}
          showsHorizontalScrollIndicator
        >
          <ViewShot
            ref={viewShotRef}
            options={{ format: "png", quality: 0.95, result: "tmpfile" }}
            style={{ backgroundColor: colors.background, width: exportWidth, padding: spacing.md }}
          >
            {/* Header row */}
            <View style={styles.row}>
              <View style={[styles.cellHeader, { width: exportColWidth }]}>
                <Text style={styles.cellHeaderLabel}>FEATURE</Text>
              </View>
              {cols.map((c) => (
                <View
                  key={c.key}
                  style={[
                    styles.cellHeader,
                    { width: exportColWidth },
                    c.highlight === "planned" && styles.cellHeaderPlanned,
                  ]}
                >
                  <Text style={styles.colVersion}>{c.version}</Text>
                  <Text style={styles.colName}>{c.name}</Text>
                  <Text style={styles.colPrice}>{c.price}</Text>
                  <Text style={styles.colTagline} numberOfLines={2}>
                    {c.tagline}
                  </Text>
                  {c.highlight === "planned" ? (
                    <View style={styles.plannedBadge}>
                      <Text style={styles.plannedBadgeText}>PLANNED</Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>

            {/* Hero preview strip — one representative cover + monogram
                per tier so the writer sees the visual upgrade pull at
                a glance. Thumbnails come from the backend's cached
                headless-Chromium renders. */}
            <View style={styles.row}>
              <View style={[styles.heroLabelCell, { width: exportColWidth }]}>
                <Text style={styles.cellHeaderLabel}>HERO PREVIEW</Text>
                <Text style={styles.heroLabelSub}>Signature cover · monogram paper</Text>
              </View>
              {cols.map((c) => {
                const hero = HERO_PICKS[c.key];
                const dim = c.highlight === "planned";
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={[
                      styles.heroCell,
                      { width: exportColWidth },
                      dim && styles.cellHeaderPlanned,
                    ]}
                    activeOpacity={0.75}
                    onPress={() =>
                      router.push(
                        `/preview-gallery?from=feature-card&focus=${c.key}` as any,
                      )
                    }
                    testID={`feature-hero-${c.key}`}
                  >
                    {hero ? (
                      <View style={styles.heroPair}>
                        <View style={styles.heroThumbWrap}>
                          <Image
                            source={{ uri: thumbUrl(hero.cover) }}
                            style={[styles.heroThumb, dim && styles.heroThumbDim]}
                            resizeMode="contain"
                          />
                        </View>
                        <View style={styles.heroThumbWrap}>
                          <Image
                            source={{ uri: thumbUrl(hero.mono) }}
                            style={[styles.heroThumb, dim && styles.heroThumbDim]}
                            resizeMode="contain"
                          />
                        </View>
                      </View>
                    ) : null}
                    {dim ? (
                      <View style={styles.heroReserved}>
                        <Text style={styles.heroReservedText}>RESERVED</Text>
                      </View>
                    ) : null}
                    {/* Tap-to-open affordance */}
                    <View style={styles.heroTapHint} pointerEvents="none">
                      <Feather name="external-link" size={10} color={colors.onSurface} />
                      <Text style={styles.heroTapHintText}>Open gallery</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Grouped rows */}
            {groups.map((g, gi) => (
              <View key={g.group}>
                <View style={styles.groupHeaderRow}>
                  <Text style={styles.groupHeader}>{g.group}</Text>
                </View>
                {g.rows.map((r, ri) => (
                  <View
                    key={`${gi}-${ri}`}
                    style={[
                      styles.row,
                      ri % 2 === 0 && { backgroundColor: colors.surfaceSecondary },
                    ]}
                  >
                    <View style={[styles.cellLabel, { width: exportColWidth }]}>
                      <Text style={styles.cellLabelText}>{r.label}</Text>
                    </View>
                    {cols.map((c) => {
                      const v = r.cells[c.key] ?? "";
                      return (
                        <View
                          key={c.key}
                          style={[
                            styles.cellValue,
                            { width: exportColWidth },
                            c.highlight === "planned" && styles.cellValuePlanned,
                          ]}
                        >
                          <Text
                            style={[
                              styles.cellValueText,
                              v === "✓" && styles.cellCheck,
                              v.includes("planned") && styles.cellPlannedText,
                            ]}
                          >
                            {v || "—"}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            ))}

            {/* Previews-available note — tappable, routes to the full
                Preview Gallery (grouped by version with per-cell theme
                labels). */}
            <TouchableOpacity
              style={styles.footerRow}
              onPress={() =>
                router.push("/preview-gallery?from=feature-card" as any)
              }
              testID="feature-card-open-gallery"
            >
              <Feather name="external-link" size={12} color={colors.brandPrimary} />
              <Text style={styles.footerLink}>
                Open the full Preview Gallery
              </Text>
              <Text style={styles.footerText}>
                — grouped by version, every cover and monogram paper.
              </Text>
            </TouchableOpacity>
          </ViewShot>
        </ScrollView>
      </ScrollView>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    actionBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    shareBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: colors.brandPrimary,
    },
    shareBtnText: {
      color: colors.onBrand,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    exportBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      minHeight: 36,
    },
    exportBtnPrimary: {
      backgroundColor: colors.brandPrimary,
    },
    exportBtnPrimaryText: {
      color: colors.onBrand,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    exportBtnGhost: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.brandPrimary,
    },
    exportBtnGhostText: {
      color: colors.brandPrimary,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
      textTransform: "uppercase",
    },
    rotateHint: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.brandTertiary,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 8,
    },
    rotateHintText: { color: colors.onBrandTertiary, fontSize: 12, fontWeight: "700" },
    scrollH: { padding: spacing.md },
    scrollV: {},
    row: {
      flexDirection: "row",
    },
    cellHeader: {
      padding: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      minHeight: 92,
    },
    cellHeaderPlanned: {
      backgroundColor: colors.brandTertiary,
    },
    cellHeaderLabel: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 2,
    },
    heroLabelCell: {
      padding: 8,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: "center",
      gap: 4,
    },
    heroLabelSub: {
      color: colors.muted,
      fontSize: 9,
      letterSpacing: 1,
    },
    heroCell: {
      padding: 6,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: "#FFFFFF",
      minHeight: 150,
      justifyContent: "center",
      alignItems: "center",
      position: "relative",
    },
    heroPair: {
      flexDirection: "row",
      gap: 6,
      width: "100%",
      height: 136,
    },
    heroThumbWrap: {
      flex: 1,
      backgroundColor: "#FFFFFF",
      borderRadius: 4,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },
    heroThumb: {
      width: "100%",
      height: "100%",
    },
    heroThumbDim: {
      opacity: 0.5,
    },
    heroReserved: {
      position: "absolute",
      top: 8,
      alignSelf: "center",
      backgroundColor: colors.onSurface,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 4,
    },
    heroReservedText: {
      color: colors.surface,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 2,
    },
    heroTapHint: {
      position: "absolute",
      bottom: 4,
      right: 6,
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      backgroundColor: colors.surface,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      opacity: 0.95,
    },
    heroTapHintText: {
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
      color: colors.onSurface,
      textTransform: "uppercase",
    },
    colVersion: {
      color: colors.brandPrimary,
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 2,
    },
    colName: {
      color: colors.onSurface,
      fontSize: 15,
      fontWeight: "900",
      marginTop: 2,
    },
    colPrice: {
      color: colors.onSurface,
      fontSize: 12,
      fontWeight: "700",
      marginTop: 1,
    },
    colTagline: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 4,
      lineHeight: 13,
    },
    plannedBadge: {
      alignSelf: "flex-start",
      marginTop: 4,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 999,
      backgroundColor: colors.brandPrimary,
    },
    plannedBadgeText: {
      color: colors.onBrand,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
    },
    groupHeaderRow: {
      backgroundColor: colors.brandTertiary,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    groupHeader: {
      color: colors.onBrandTertiary,
      fontSize: 10,
      fontWeight: "900",
      letterSpacing: 2,
    },
    cellLabel: {
      padding: 8,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
    },
    cellLabelText: {
      color: colors.onSurface,
      fontSize: 11,
      fontWeight: "700",
    },
    cellValue: {
      padding: 8,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    cellValuePlanned: {
      backgroundColor: `${colors.brandTertiary}55`,
    },
    cellValueText: {
      color: colors.onSurface,
      fontSize: 11,
      textAlign: "center",
    },
    cellCheck: {
      color: colors.brandPrimary,
      fontWeight: "900",
      fontSize: 14,
    },
    cellPlannedText: {
      fontStyle: "italic",
      color: colors.muted,
    },
    footerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 8,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      flexWrap: "wrap",
    },
    footerLink: {
      color: colors.brandPrimary,
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 1,
      textTransform: "uppercase",
      textDecorationLine: "underline",
    },
    footerText: {
      color: colors.muted,
      fontSize: 11,
      fontStyle: "italic",
    },
  });
}
