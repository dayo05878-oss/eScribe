// Offline document exporters. Convert the editor's HTML output to plain
// text, RTF, and PDF and share them via the OS share sheet. .html and .txt
// are the two mainstream, universally readable formats; MS Word, Pages,
// Google Docs, LibreOffice and Corel WordPerfect can all open them natively.
// RTF is the classic interchange format between word processors. PDF is a
// final delivery format.

import * as FileSystem from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import { renderPrintableHtml, stripCommandPills } from "./print-renderer";

export type ExportFormat = "html" | "txt" | "rtf" | "pdf";

const documentsDir = (): string => {
  // Cache directory is fine for a share-and-forget file. Documents dir
  // keeps it around for the user if they cancel the share sheet.
  return (FileSystem as any).documentDirectory ?? (FileSystem as any).cacheDirectory ?? "";
};

const sanitize = (name: string) =>
  name.replace(/[^a-z0-9\-_. ]/gi, "").replace(/\s+/g, "_").slice(0, 80) || "document";

const mimeFor = (format: ExportFormat): string => {
  switch (format) {
    case "html":
      return "text/html";
    case "txt":
      return "text/plain";
    case "rtf":
      return "application/rtf";
    case "pdf":
      return "application/pdf";
  }
};

/**
 * Triggers an in-browser download when running on web. Expo's
 * FileSystem.writeAsStringAsync is a no-op there (no filesystem),
 * so we build a `Blob`, mint an object URL, and dispatch a
 * synthetic anchor click. Returns the display filename so the
 * caller can surface it in a toast.
 */
function webDownload(filename: string, content: string, mime: string): string {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Release the URL on the next tick — the download has already started.
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

// ---------- HTML → plain text ----------
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------- HTML → RTF ----------
// A small hand-rolled HTML→RTF converter. Covers the formatting our editor
// produces: bold, italic, underline, strike, headings, paragraphs, lists,
// alignment. RTF that any word processor can open.
export function htmlToRtf(html: string, fontFamily: string): string {
  let rtf = html;

  // Normalise whitespace and line breaks
  rtf = rtf.replace(/\r?\n/g, "");
  rtf = rtf.replace(/<br\s*\/?>/gi, "\\line ");

  // Headings → bold + size
  rtf = rtf.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\\pard\\fs40\\b $1\\b0\\fs24\\par ");
  rtf = rtf.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\\pard\\fs32\\b $1\\b0\\fs24\\par ");
  rtf = rtf.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\\pard\\fs28\\b $1\\b0\\fs24\\par ");

  // Alignment via style attributes
  rtf = rtf.replace(/<p[^>]*style="[^"]*text-align:\s*center[^"]*"[^>]*>([\s\S]*?)<\/p>/gi, "\\pard\\qc $1\\par ");
  rtf = rtf.replace(/<p[^>]*style="[^"]*text-align:\s*right[^"]*"[^>]*>([\s\S]*?)<\/p>/gi, "\\pard\\qr $1\\par ");
  rtf = rtf.replace(/<p[^>]*style="[^"]*text-align:\s*justify[^"]*"[^>]*>([\s\S]*?)<\/p>/gi, "\\pard\\qj $1\\par ");
  rtf = rtf.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, "\\pard\\ql $1\\par ");
  rtf = rtf.replace(/<div[^>]*>([\s\S]*?)<\/div>/gi, "$1\\par ");
  rtf = rtf.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, "\\pard\\li360 $1\\par\\pard ");

  // Lists
  rtf = rtf.replace(/<ul[^>]*>/gi, "");
  rtf = rtf.replace(/<\/ul>/gi, "");
  rtf = rtf.replace(/<ol[^>]*>/gi, "");
  rtf = rtf.replace(/<\/ol>/gi, "");
  rtf = rtf.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\\pard{\\pntext\\bullet\\tab}$1\\par ");

  // Inline styles
  rtf = rtf.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, "{\\b $2}");
  rtf = rtf.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, "{\\i $2}");
  rtf = rtf.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, "{\\ul $1}");
  rtf = rtf.replace(/<(s|strike|del)[^>]*>([\s\S]*?)<\/\1>/gi, "{\\strike $2}");

  // Strip remaining tags
  rtf = rtf.replace(/<[^>]+>/g, "");

  // Decode common HTML entities
  rtf = rtf
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  // Escape RTF special characters after HTML processing.
  // Curly braces and backslashes must be escaped; we've already inserted
  // legitimate RTF control words, so only escape leftover ones by using a
  // simple heuristic: escape { and } that don't belong to \\control{…}.
  rtf = rtf.replace(/([^\\])([{}])/g, "$1\\$2");

  // Escape non-ASCII with unicode fallback
  rtf = rtf.replace(/[\u0080-\uFFFF]/g, (ch) => `\\u${ch.charCodeAt(0)}?`);

  const header = `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0\\fnil ${fontFamily};}}\\viewkind4\\uc1\\pard\\f0\\fs24 `;
  const footer = `}`;

  return header + rtf + footer;
}

// ---------- Build a printable HTML shell ----------
function buildPrintableHtml(title: string, html: string, fontFamily: string, fontSize: number): string {
  // Strip any command pills so plain HTML export is clean too.
  return renderPrintableHtml({
    html: stripCommandPills(html),
    title,
    fontFamily,
    fontSize,
    pageSize: "A4",
    defaultRotation: "portrait",
    pageNumbers: false,
    pageNumLocation: "bottomCenter",
    margins: 40,
  });
}

async function writeFile(filename: string, content: string, mime: string): Promise<string> {
  // On web there is no filesystem, so hand the writer a plain
  // browser download instead. `webDownload` returns the display
  // filename as the "uri" so the caller's toast still has a name
  // to surface.
  if (Platform.OS === "web") {
    return webDownload(filename, content, mime);
  }
  const uri = documentsDir() + filename;
  await FileSystem.writeAsStringAsync(uri, content, {
    encoding: (FileSystem as any).EncodingType?.UTF8 ?? "utf8",
  });
  return uri;
}

export interface PrintSettings {
  pageSize?: string; // "A4" | "Letter" | ...
  defaultRotation?: "portrait" | "landscape";
  pageNumbers?: boolean;
  pageNumLocation?: string;
  margins?: number;
}

export async function exportDocument(params: {
  title: string;
  html: string;
  fontFamily: string;
  fontSize: number;
  format: ExportFormat;
  print?: PrintSettings;
}): Promise<string> {
  const { title, html, fontFamily, fontSize, format, print } = params;
  const base = sanitize(title);

  let uri = "";
  let mime = mimeFor(format);

  switch (format) {
    case "html": {
      uri = await writeFile(`${base}.html`, buildPrintableHtml(title, html, fontFamily, fontSize), mime);
      break;
    }
    case "txt": {
      // Strip command pills so exported text is clean.
      uri = await writeFile(`${base}.txt`, htmlToText(stripCommandPills(html)), mime);
      break;
    }
    case "rtf": {
      uri = await writeFile(`${base}.rtf`, htmlToRtf(stripCommandPills(html), fontFamily), mime);
      break;
    }
    case "pdf": {
      // Honour rotation + numbering pill markers when producing the PDF.
      const printable = renderPrintableHtml({
        html,
        title,
        fontFamily,
        fontSize,
        pageSize: print?.pageSize ?? "A4",
        defaultRotation: print?.defaultRotation ?? "portrait",
        pageNumbers: print?.pageNumbers ?? false,
        pageNumLocation: print?.pageNumLocation ?? "bottomCenter",
        margins: print?.margins ?? 40,
      });
      if (Platform.OS === "web") {
        // expo-print has no PDF renderer on web; the pragmatic
        // fallback is to open the printable HTML in a new window and
        // trigger the browser's print dialog so the writer can
        // "Save as PDF" from there.
        try {
          const w = window.open("", "_blank");
          if (w) {
            w.document.write(printable);
            w.document.close();
            // Give layout a frame before invoking print; some
            // browsers no-op if print is called synchronously.
            setTimeout(() => w.print(), 300);
          }
        } catch {
          // ignore — the caller will fall back to the toast with just
          // the filename.
        }
        uri = `${base}.pdf`;
      } else {
        const result = await Print.printToFileAsync({ html: printable, base64: false });
        // Copy to a nicer filename
        const nicer = documentsDir() + `${base}.pdf`;
        try {
          await FileSystem.copyAsync({ from: result.uri, to: nicer });
          uri = nicer;
        } catch {
          uri = result.uri;
        }
      }
      break;
    }
  }

  // Sharing is a native-only courtesy; the Blob download above
  // already satisfies the "writer sees the file" contract on web.
  if (Platform.OS !== "web") {
    try {
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: `Export ${title}` });
      }
    } catch {
      // best-effort — the file is already written.
    }
  }
  return uri;
}
