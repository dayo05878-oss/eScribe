// Print-time renderer for the Rotation and Page-Numbering pill markers
// inserted by the editor. Splits the document HTML at each marker,
// wraps segments in `<section>` blocks with named CSS `page:` rules so
// that PDF export respects mixed orientation, and emits the right
// counter-style + counter-reset for page numbering commands.

import type {
  PageNumCommand,
  PageNumStyle,
  RotationMode,
} from "./editor-commands";

type Rotation = "portrait" | "landscape";

const STYLE_TO_CSS: Record<PageNumStyle, string> = {
  "1": "decimal",
  i: "lower-roman",
  I: "upper-roman",
  a: "lower-alpha",
  A: "upper-alpha",
};

const LOC_TO_CSS: Record<string, string> = {
  topLeft: "top-left",
  topCenter: "top-center",
  topRight: "top-right",
  bottomLeft: "bottom-left",
  bottomCenter: "bottom-center",
  bottomRight: "bottom-right",
};

interface RotationSegment {
  html: string;
  rotation: Rotation;
}

// Split the HTML into segments based on rotation pill markers.
// The first segment inherits the document's default rotation (portrait).
// Each subsequent segment is derived from the marker that started it.
export function splitByRotation(html: string, defaultRotation: Rotation = "portrait"): RotationSegment[] {
  const marker = /<span[^>]*data-mee-cmd="rotate"[^>]*data-mee-mode="([^"]+)"[^>]*>[\s\S]*?<\/span>(?:&nbsp;)?/gi;
  const segments: RotationSegment[] = [];
  let lastIndex = 0;
  let currentRotation: Rotation = defaultRotation;
  let m: RegExpExecArray | null;

  while ((m = marker.exec(html)) !== null) {
    const before = html.slice(lastIndex, m.index);
    if (before.length > 0) {
      segments.push({ html: before, rotation: currentRotation });
    }
    const mode = m[1] as RotationMode;
    if (mode === "lock-landscape") currentRotation = "landscape";
    else if (mode === "lock-portrait") currentRotation = "portrait";
    else currentRotation = defaultRotation;
    lastIndex = m.index + m[0].length;
  }
  const tail = html.slice(lastIndex);
  if (tail.length > 0 || segments.length === 0) {
    segments.push({ html: tail, rotation: currentRotation });
  }
  return segments;
}

// Extract the first page-number pill so we can set the document's
// counter style + optional start value. Later markers are recorded as
// informational HTML comments — future work can honour mid-document
// changes via multiple counters.
export interface PageNumConfig {
  style: PageNumStyle;
  command: PageNumCommand;
  startAt?: number;
  suppress: boolean;
}

export function extractPageNumConfig(html: string): PageNumConfig | null {
  const pill = /<span[^>]*data-mee-cmd="pgnum"[^>]*>[\s\S]*?<\/span>/i;
  const m = html.match(pill);
  if (!m) return null;
  const raw = m[0];
  const styleMatch = raw.match(/data-mee-style="([^"]+)"/i);
  const cmdMatch = raw.match(/data-mee-command="([^"]+)"/i);
  const valueMatch = raw.match(/data-mee-value="([^"]+)"/i);
  const style = (styleMatch?.[1] ?? "1") as PageNumStyle;
  const command = (cmdMatch?.[1] ?? "sequential") as PageNumCommand;
  const startAt = valueMatch ? parseInt(valueMatch[1], 10) : undefined;
  return {
    style,
    command,
    startAt: Number.isFinite(startAt as number) ? (startAt as number) : undefined,
    suppress: command === "suppress",
  };
}

// Strip the pill markers from HTML that will be embedded in the printed
// document. We keep the markers visible in the editor but the printed
// output should not show them.
export function stripCommandPills(html: string): string {
  return html.replace(
    /<span[^>]*data-mee-cmd="(rotate|pgnum)"[^>]*>[\s\S]*?<\/span>(?:&nbsp;)?/gi,
    "",
  );
}

// Emit the CSS + body wrappers for a print job.
export function buildPrintCss(params: {
  pageSize: string; // "A4" | "Letter" | ...
  defaultRotation: Rotation;
  hasMixedRotation: boolean;
  pageNumbers: boolean;
  pageNumLocation: string; // one of writer-prefs PageNumLocation
  pageNumConfig: PageNumConfig | null;
  margins: number; // px
}): { css: string; showNumbers: boolean } {
  const {
    pageSize,
    defaultRotation,
    hasMixedRotation,
    pageNumbers,
    pageNumLocation,
    pageNumConfig,
    margins,
  } = params;

  const style = pageNumConfig?.style ?? "1";
  const cssStyle = STYLE_TO_CSS[style];
  const cssLocation = LOC_TO_CSS[pageNumLocation] ?? "bottom-center";
  const showNumbers = pageNumbers && !(pageNumConfig?.suppress ?? false);
  const startAt = pageNumConfig?.startAt;

  const numberedPageBlock = showNumbers
    ? `@${cssLocation} {
      content: counter(page, ${cssStyle});
      font-size: 11px;
      color: #4D4B46;
      padding: 8px;
    }`
    : "";

  // Rotation blocks. Even without pill markers, we emit both @page
  // rules so future edits work. When mixed rotation exists we set
  // page-break-before on each section wrapper.
  const rotationBlocks = `
@page portrait {
  size: ${pageSize} portrait;
  margin: ${margins}px;
  ${numberedPageBlock}
}
@page landscape {
  size: ${pageSize} landscape;
  margin: ${margins}px;
  ${numberedPageBlock}
}
`;

  // Base @page rule (fallback for browsers that don't honour named pages)
  const basePage = `
@page {
  size: ${pageSize} ${defaultRotation};
  margin: ${margins}px;
  ${numberedPageBlock}
}
`;

  const counterReset = startAt !== undefined
    ? `body { counter-reset: page ${Math.max(0, startAt - 1)}; }`
    : "";

  const sectionCss = hasMixedRotation
    ? `
.mee-section-portrait { page: portrait; page-break-before: always; }
.mee-section-landscape { page: landscape; page-break-before: always; }
.mee-section-portrait:first-of-type,
.mee-section-landscape:first-of-type { page-break-before: auto; }
`
    : "";

  return {
    css: [basePage, rotationBlocks, counterReset, sectionCss].join("\n"),
    showNumbers,
  };
}

// Wrap segments into printable sections with the correct page: property.
export function wrapSections(segments: RotationSegment[]): string {
  if (segments.length === 1) {
    // Single-rotation doc — no wrapping needed.
    return stripCommandPills(segments[0].html);
  }
  return segments
    .map((s) => {
      const cls =
        s.rotation === "landscape"
          ? "mee-section-landscape"
          : "mee-section-portrait";
      return `<section class="${cls}">${stripCommandPills(s.html)}</section>`;
    })
    .join("\n");
}

export interface RenderOptions {
  html: string;
  title: string;
  fontFamily: string;
  fontSize: number;
  pageSize: string;
  defaultRotation: Rotation;
  pageNumbers: boolean;
  pageNumLocation: string;
  margins: number;
}

// Top-level: produce a print-ready HTML string honouring rotation +
// page-number pills.
export function renderPrintableHtml(opts: RenderOptions): string {
  const segments = splitByRotation(opts.html, opts.defaultRotation);
  const pageNumConfig = extractPageNumConfig(opts.html);
  const hasMixedRotation = segments.some(
    (s) => s.rotation !== opts.defaultRotation,
  );
  const { css } = buildPrintCss({
    pageSize: opts.pageSize,
    defaultRotation: opts.defaultRotation,
    hasMixedRotation,
    pageNumbers: opts.pageNumbers,
    pageNumLocation: opts.pageNumLocation,
    pageNumConfig,
    margins: opts.margins,
  });
  const body = wrapSections(segments);
  const safeFamily = opts.fontFamily.replace(/"/g, "");
  const googleFamily = safeFamily.replace(/\s+/g, "+");
  const safeTitle = opts.title.replace(/</g, "&lt;");
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle}</title>
<link href="https://fonts.googleapis.com/css2?family=${googleFamily}:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet" />
<style>
${css}
body {
  font-family: "${safeFamily}", -apple-system, BlinkMacSystemFont, Georgia, serif;
  font-size: ${opts.fontSize}px;
  line-height: 1.6;
  color: #1C1C1A;
  margin: 0;
}
h1, h2, h3 { color: #1C1C1A; }
h1 { font-size: ${opts.fontSize * 2.0}px; margin: 0.5em 0 0.4em; }
h2 { font-size: ${opts.fontSize * 1.6}px; margin: 0.5em 0 0.4em; }
h3 { font-size: ${opts.fontSize * 1.3}px; margin: 0.5em 0 0.4em; }
p { margin: 0.5em 0; }
ul, ol { padding-left: 1.4em; }
blockquote { margin: 0.5em 0; padding-left: 1em; border-left: 3px solid #C9C7BE; color: #4D4B46; }
section { break-inside: auto; }

/* ---------- Pagination keep-together rules ----------
   Mirrors the editor's JS paginator so printed output breaks at the
   same natural boundaries the writer sees on screen. */
/* Never orphan a heading at the bottom of a page. */
h1, h2, h3, h4, h5, h6 {
  break-after: avoid;
  page-break-after: avoid;
  break-inside: avoid;
  page-break-inside: avoid;
}
/* Don't split a paragraph across pages if we can avoid it. */
p, li, blockquote {
  orphans: 3;
  widows: 3;
}
/* Keep images and their captions together. */
img, figure, figcaption {
  break-inside: avoid;
  page-break-inside: avoid;
}
/* Table rows should not split mid-row. */
tr, th, td {
  break-inside: avoid;
  page-break-inside: avoid;
}
/* Table header rows repeat on continuation. */
thead { display: table-header-group; }
tfoot { display: table-footer-group; }
</style>
</head>
<body>
${body || "<p></p>"}
</body>
</html>`;
}
