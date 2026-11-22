// Editor slash-command helpers.
//
// The Rich Text Editor exposes user-typed content as raw HTML. We
// support several "command markers" that stay in the document as
// visible pills so the writer can see where the command anchors, but
// the downstream renderer (print / PDF / cloud sync) and the editor's
// own paginator can act on their semantics.
//
// Markers:
//   * Rotation lock / unlock       → data-mee-cmd="rotate"
//   * Page-number style / command  → data-mee-cmd="pgnum"
//   * Section (Publisher)          → data-mee-cmd="section"
//   * Running header (Publisher)   → data-mee-cmd="header"
//   * Footnote (Publisher)         → data-mee-cmd="footnote"
//   * Mid-doc density (Publisher)  → data-mee-cmd="density"
//
// Two entry points:
//   * `render*Marker()` — inserts a pill via editor.insertHTML from the
//     toolbar dropdowns.
//   * `parseSlashCommands()` — scans freshly-typed HTML for the
//     writable slash forms (`/rotate-lock`, `/rotate-unlock`,
//     `/pgnum <command> [value]`) and rewrites them into pills.

export type RotationMode = "lock-landscape" | "lock-portrait" | "unlock";
export type PageNumStyle = "1" | "i" | "I" | "a" | "A";
export type PageNumCommand = "sequential" | "suppress" | "change-to" | "start-at";

// ---------- Publisher V5 command types ----------
export type SectionNumbering = "1" | "i" | "I" | "a" | "A";
export type DensityLevel = "compact" | "comfortable" | "roomy";

export const SECTION_NUMBERING_LABEL: Record<SectionNumbering, string> = {
  "1": "1, 2, 3…",
  i: "i, ii, iii…",
  I: "I, II, III…",
  a: "a, b, c…",
  A: "A, B, C…",
};

export const DENSITY_LEVEL_LABEL: Record<DensityLevel, string> = {
  compact: "Compact",
  comfortable: "Comfortable",
  roomy: "Roomy",
};

export const ROTATION_LABEL: Record<RotationMode, string> = {
  "lock-landscape": "↻ Landscape lock",
  "lock-portrait": "↺ Portrait lock",
  unlock: "⇌ Rotate unlock",
};

export const PAGE_NUM_STYLE_LABEL: Record<PageNumStyle, string> = {
  "1": "1, 2, 3…",
  i: "i, ii, iii…",
  I: "I, II, III…",
  a: "a, b, c…",
  A: "A, B, C…",
};

export const PAGE_NUM_COMMAND_LABEL: Record<PageNumCommand, string> = {
  sequential: "Go sequential",
  suppress: "Suppress",
  "change-to": "Change to",
  "start-at": "Start at",
};

// -----------------------------------------------------------------------------
// Marker HTML

const CMD_STYLE =
  "display:inline-block;padding:2px 8px;margin:0 2px;border-radius:999px;" +
  "background:#EFE9DE;color:#2D2A24;font-size:11px;font-weight:600;" +
  "letter-spacing:0.3px;border:1px solid #C7BFAE;user-select:none;";

export function renderRotationMarker(mode: RotationMode): string {
  const label = ROTATION_LABEL[mode];
  // contenteditable=false so the pill deletes as one token.
  return (
    `<span class="mee-cmd mee-cmd-rotate" data-mee-cmd="rotate" ` +
    `data-mee-mode="${mode}" contenteditable="false" style="${CMD_STYLE}">` +
    `${label}</span>&nbsp;`
  );
}

export function renderPageNumMarker(params: {
  style: PageNumStyle;
  command: PageNumCommand;
  value?: number;
}): string {
  const { style, command, value } = params;
  const parts = [PAGE_NUM_COMMAND_LABEL[command], PAGE_NUM_STYLE_LABEL[style]];
  if (command === "start-at" && typeof value === "number") {
    parts.push(`= ${value}`);
  }
  const label = `# ${parts.join(" · ")}`;
  const dataValue = typeof value === "number" ? ` data-mee-value="${value}"` : "";
  return (
    `<span class="mee-cmd mee-cmd-pgnum" data-mee-cmd="pgnum" ` +
    `data-mee-style="${style}" data-mee-command="${command}"${dataValue} ` +
    `contenteditable="false" style="${CMD_STYLE}">` +
    `${label}</span>&nbsp;`
  );
}

// -----------------------------------------------------------------------------
// Slash-command parsing.
//
// Called from the editor's onChange to transform freshly-typed text of the
// forms:
//   /rotate-lock            → landscape lock pill
//   /rotate-lock-portrait   → portrait lock pill
//   /rotate-unlock          → unlock pill
//   /pgnum <cmd> [style] [value]
//     where cmd ∈ sequential | suppress | change-to | start-at
//     and   style ∈ 1 | i | I | a | A (defaults to `1`)
//
// Only rewrites a run of text after a whitespace / end-of-tag boundary so
// users can type slashes anywhere in normal prose.

const ROTATION_TOKENS: Record<string, RotationMode> = {
  "rotate-lock": "lock-landscape",
  "rotate-lock-landscape": "lock-landscape",
  "rotate-lock-portrait": "lock-portrait",
  "rotate-unlock": "unlock",
};

function safeInt(x: string): number | undefined {
  const n = parseInt(x, 10);
  return Number.isFinite(n) ? n : undefined;
}

function parsePgnumTail(tail: string): {
  style: PageNumStyle;
  command: PageNumCommand;
  value?: number;
} | null {
  // Split tail like "start-at A 5" or "change-to i" or "sequential" into tokens.
  const parts = tail.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  const command = parts[0].toLowerCase() as PageNumCommand;
  if (!(command in PAGE_NUM_COMMAND_LABEL)) return null;
  let style: PageNumStyle = "1";
  let value: number | undefined;
  for (const p of parts.slice(1)) {
    if ((p === "1" || p === "i" || p === "I" || p === "a" || p === "A") && !value) {
      style = p as PageNumStyle;
    } else if (safeInt(p) !== undefined) {
      value = safeInt(p);
    }
  }
  return { style, command, value };
}

export function parseSlashCommands(html: string): {
  html: string;
  changed: boolean;
} {
  let out = html;
  let changed = false;

  // Rotation slash commands. Word-boundary + trailing whitespace/tag.
  out = out.replace(
    /\/(rotate-lock|rotate-lock-landscape|rotate-lock-portrait|rotate-unlock)(?=[\s<]|$)/gi,
    (_, tok) => {
      const mode = ROTATION_TOKENS[tok.toLowerCase()];
      if (!mode) return _;
      changed = true;
      return renderRotationMarker(mode);
    },
  );

  // Page-number slash commands: /pgnum <cmd> [style] [value]
  out = out.replace(
    /\/pgnum\s+([a-zA-Z0-9\- ]+?)(?=[<\n]|$)/g,
    (_, tail: string) => {
      const parsed = parsePgnumTail(tail);
      if (!parsed) return _;
      changed = true;
      return renderPageNumMarker(parsed);
    },
  );

  return { html: out, changed };
}

// -----------------------------------------------------------------------------
// Publisher V5 command markers.

const SECTION_PILL_STYLE =
  "display:inline-block;padding:3px 10px;margin:4px 2px;border-radius:4px;" +
  "background:#2D2A24;color:#F7F1E3;font-size:10px;font-weight:700;" +
  "letter-spacing:1.5px;text-transform:uppercase;user-select:none;";

const HEADER_PILL_STYLE =
  "display:inline-block;padding:3px 10px;margin:4px 2px;border-radius:4px;" +
  "background:#5B4F38;color:#FFFCF2;font-size:10px;font-weight:700;" +
  "letter-spacing:1.5px;text-transform:uppercase;user-select:none;";

const DENSITY_PILL_STYLE =
  "display:inline-block;padding:3px 10px;margin:4px 2px;border-radius:4px;" +
  "background:#7A6E55;color:#FFFCF2;font-size:10px;font-weight:700;" +
  "letter-spacing:1.5px;text-transform:uppercase;user-select:none;";

const FOOTNOTE_SUP_STYLE =
  "display:inline-block;padding:0 3px;margin:0 1px;border-radius:3px;" +
  "background:#EFE9DE;color:#5B4F38;font-size:10px;font-weight:700;" +
  "vertical-align:super;line-height:1;cursor:help;user-select:none;";

function escAttr(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Generates a stable pill id at render time so chips in the subBar
// and the tap-bridge replace path can target the pill immediately
// (before the MutationObserver in the WebView stamps it).
function genPillId(): string {
  return (
    "p" +
    Math.random().toString(36).slice(2, 9) +
    Date.now().toString(36).slice(-4)
  );
}

export function renderSectionMarker(params: {
  numbering: SectionNumbering;
  reset: boolean;
  startAt?: number;
  title?: string;
}): string {
  const { numbering, reset, startAt, title } = params;
  const parts: string[] = ["§ Section"];
  if (title) parts.push(title);
  parts.push(`Pages ${SECTION_NUMBERING_LABEL[numbering]}`);
  if (reset) parts.push(startAt ? `restart at ${startAt}` : "restart at 1");
  const label = parts.join(" · ");
  const startAttr = startAt ? ` data-mee-start="${startAt}"` : "";
  const titleAttr = title ? ` data-mee-title="${escAttr(title)}"` : "";
  const pillId = genPillId();
  return (
    `<span class="mee-cmd mee-cmd-section" data-mee-cmd="section" ` +
    `data-mee-pill-id="${pillId}" ` +
    `data-mee-numbering="${numbering}" data-mee-reset="${reset ? 1 : 0}"` +
    `${startAttr}${titleAttr} contenteditable="false" ` +
    `style="${SECTION_PILL_STYLE}">${label}</span>&nbsp;`
  );
}

export function renderHeaderMarker(text: string): string {
  const safe = escAttr(text);
  const label = `☰ Running: ${safe || "—"}`;
  const pillId = genPillId();
  return (
    `<span class="mee-cmd mee-cmd-header" data-mee-cmd="header" ` +
    `data-mee-pill-id="${pillId}" ` +
    `data-mee-text="${safe}" contenteditable="false" ` +
    `style="${HEADER_PILL_STYLE}">${label}</span>&nbsp;`
  );
}

export function renderDensityMarker(level: DensityLevel): string {
  const label = `▣ Density: ${DENSITY_LEVEL_LABEL[level]}`;
  const pillId = genPillId();
  return (
    `<span class="mee-cmd mee-cmd-density" data-mee-cmd="density" ` +
    `data-mee-pill-id="${pillId}" ` +
    `data-mee-level="${level}" contenteditable="false" ` +
    `style="${DENSITY_PILL_STYLE}">${label}</span>&nbsp;`
  );
}

// Footnote marker is a superscript reference pill. The note text is
// stored as a data attribute so the paginator can collect it onto the
// page footer without a separate state store. The visible number is
// computed at render time; the paginator renumbers all footnotes
// across the doc so edits stay consistent.
export function renderFootnoteMarker(text: string): string {
  const safe = escAttr(text);
  const pillId = genPillId();
  return (
    `<sup class="mee-cmd mee-cmd-footnote" data-mee-cmd="footnote" ` +
    `data-mee-pill-id="${pillId}" ` +
    `data-mee-text="${safe}" contenteditable="false" ` +
    `style="${FOOTNOTE_SUP_STYLE}">[fn]</sup>`
  );
}
