// Pure helpers for the Daily/Weekly Task Planner template.
//
// The template ships with three invisible markers baked into its
// HTML — this module reads them, rewrites them, and generates forward
// copies. Kept framework-agnostic so it can be unit-tested and reused
// from any future planner variants.
//
// Markers
// -------
// • `<style id="mee-planner-view">…</style>` — CSS block whose *content*
//   drives the Day/Week column toggle. Empty content = week view.
// • `<span data-mee-field="year">…</span>` — writer-editable year cell.
// • `<span data-mee-field="month">…</span>` — writer-editable month cell.
//
// Because we only touch these markers, the writer's typed content in
// every other cell is untouched by view toggles or forward-copies.

export type PlannerView =
  | "week"
  | "mon"
  | "tue"
  | "wed"
  | "thu"
  | "fri"
  | "sat"
  | "sun";

// Columns 1 & 2 (TIMING / CATEGORY) are always visible. Days start at 3.
const DAY_COL: Record<Exclude<PlannerView, "week">, number> = {
  mon: 3,
  tue: 4,
  wed: 5,
  thu: 6,
  fri: 7,
  sat: 8,
  sun: 9,
};

// Fast marker detection — used by the editor to decide whether to
// show the Planner Controls bar at all. Cheap enough to run on every
// content change; we only test for the string.
export function isPlannerDoc(html: string): boolean {
  return (
    html.includes('id="mee-planner-view"') &&
    html.includes('data-mee-field="month"')
  );
}

// Rewrite ONLY the contents of the <style id="mee-planner-view"> block.
// Everything else in the document (including any edits inside cells)
// is preserved byte-for-byte.
export function setPlannerView(html: string, view: PlannerView): string {
  const styleBlockRe =
    /(<style[^>]*id="mee-planner-view"[^>]*>)([\s\S]*?)(<\/style>)/;
  if (!styleBlockRe.test(html)) return html;

  const body = view === "week" ? "/* week view: nothing hidden */" : buildDayCss(view);
  return html.replace(styleBlockRe, (_m, open, _mid, close) => `${open}${body}${close}`);
}

// Read the currently-active view by peeking inside the style block.
// Falls back to "week" whenever the block is missing / malformed.
export function readPlannerView(html: string): PlannerView {
  const m = html.match(
    /<style[^>]*id="mee-planner-view"[^>]*>([\s\S]*?)<\/style>/,
  );
  if (!m) return "week";
  const body = m[1];
  const activeCol = body.match(/data-day-col="(\d)"/);
  if (activeCol) {
    const col = parseInt(activeCol[1], 10);
    for (const [key, val] of Object.entries(DAY_COL)) {
      if (val === col) return key as PlannerView;
    }
  }
  return "week";
}

function buildDayCss(view: Exclude<PlannerView, "week">): string {
  const keep = DAY_COL[view];
  // Hide every day column except `keep` (cols 3..9 minus `keep`).
  const hide: number[] = [];
  for (let c = 3; c <= 9; c++) if (c !== keep) hide.push(c);
  const selectors = hide
    .map(
      (c) =>
        `table.mee-planner-table th:nth-child(${c}), table.mee-planner-table td:nth-child(${c})`,
    )
    .join(",\n  ");
  // The `data-day-col` marker lets `readPlannerView` remember state
  // across close/reopen without needing external storage.
  return `/* mee-planner day-only view */\n/* data-day-col="${keep}" */\n  ${selectors} { display: none !important; }\n`;
}

// Reset the view to week (used before generating forward copies so
// the fresh copies open with everything visible even if the source
// document was in day-only view).
export function resetPlannerView(html: string): string {
  return setPlannerView(html, "week");
}

// ─────────────────────────────────────────────────────────────────────
// Recreate-forwards
// ─────────────────────────────────────────────────────────────────────

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Case-insensitive month lookup: accepts full names, 3-letter abbrevs,
// and common trailing punctuation. Returns 0-11 or -1 when unknown.
export function parseMonth(raw: string): number {
  const cleaned = raw.trim().toLowerCase().replace(/[.,;]+$/, "");
  if (!cleaned) return -1;
  for (let i = 0; i < MONTHS.length; i++) {
    const full = MONTHS[i].toLowerCase();
    if (full === cleaned || full.startsWith(cleaned)) return i;
  }
  return -1;
}

// Pull the writer's typed year / month out of the marker spans.
// Returns null values when the writer hasn't filled the field yet
// (still on the `[xxxx]` / `[xxxxx]` placeholder).
export function readPlannerYearMonth(html: string): {
  year: number | null;
  month: number | null;
  yearRaw: string;
  monthRaw: string;
} {
  const yM = html.match(
    /<span[^>]*data-mee-field="year"[^>]*>([\s\S]*?)<\/span>/,
  );
  const mM = html.match(
    /<span[^>]*data-mee-field="month"[^>]*>([\s\S]*?)<\/span>/,
  );
  const yearRaw = yM ? stripTags(yM[1]).trim() : "";
  const monthRaw = mM ? stripTags(mM[1]).trim() : "";
  const yearNum = /^\d{4}$/.test(yearRaw) ? parseInt(yearRaw, 10) : null;
  const monthNum = parseMonth(monthRaw);
  return {
    year: yearNum,
    month: monthNum >= 0 ? monthNum : null,
    yearRaw,
    monthRaw,
  };
}

// Generate the HTML for a single forward copy: same template body,
// year and month spans overwritten with the given values, view reset
// to week so the copy opens fully visible.
export function withYearMonth(
  templateHtml: string,
  year: number,
  monthIndex: number,
): string {
  const monthName = MONTHS[monthIndex];
  const yearReplaced = templateHtml.replace(
    /(<span[^>]*data-mee-field="year"[^>]*>)([\s\S]*?)(<\/span>)/,
    `$1${year}$3`,
  );
  const bothReplaced = yearReplaced.replace(
    /(<span[^>]*data-mee-field="month"[^>]*>)([\s\S]*?)(<\/span>)/,
    `$1${monthName}$3`,
  );
  return resetPlannerView(bothReplaced);
}

// Given a start (year, month) and a forward count, return the sequence
// of (year, month) tuples that a batch of copies should carry — from
// startMonth+1 forward, so a May request for a full year gets Jun-May,
// never Jan-Apr of the current year.
export function forwardMonths(
  startYear: number,
  startMonth: number,
  count: number,
): { year: number; month: number; label: string }[] {
  const out: { year: number; month: number; label: string }[] = [];
  let y = startYear;
  let m = startMonth;
  for (let i = 0; i < count; i++) {
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
    out.push({ year: y, month: m, label: `${MONTHS[m]} ${y}` });
  }
  return out;
}

// Utility — strip any HTML tags from a marker span's contents (users
// sometimes format their entry as <strong>June</strong>, etc.).
// Also decodes the handful of HTML entities that show up in template
// scaffolding so `&nbsp;` and friends don't masquerade as filled cells
// in `searchPlanner`.
function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ndash;/g, "\u2013")
    .replace(/&mdash;/g, "\u2014");
}

export { MONTHS };

// ─────────────────────────────────────────────────────────────────────
// Path A — Tap-forward composer + planner cell search
// ─────────────────────────────────────────────────────────────────────

// Structured input for the "tap-forward" composer. Every field is
// optional except the verb + subject; the formatter silently drops
// blank fields from the middle dot-separated tail.
export type TapForwardInput = {
  verb: string;
  subject: string;
  month?: string; // "Aug" | "August" | ""; blank = omit
  day?: string; // "Wed" | "Wednesday" | ""; blank = omit
  time?: string; // "Morning" | "09:30" | ""; blank = omit
  category?: string; // "Planned" | "Urgent" | ""; blank = omit
};

// Format a tap-forward entry into the visible cell text.
// Example: { verb: "Meet", subject: "Alex", month: "Aug", day: "Wed",
//           time: "Morning", category: "Planned" }
//   → "Meet Alex → Aug · Wed · Morning · Planned"
// Empty tail becomes "Meet Alex" alone (no arrow). Whitespace and
// empty entries are trimmed defensively.
export function formatTapForward(input: TapForwardInput): string {
  const verb = (input.verb ?? "").trim();
  const subject = (input.subject ?? "").trim();
  const head = [verb, subject].filter(Boolean).join(" ").trim();
  const tail = [input.month, input.day, input.time, input.category]
    .map((v) => (v ?? "").trim())
    .filter((v) => v && v !== "—" && v !== "-");
  if (!head) return tail.join(" \u00b7 ");
  if (tail.length === 0) return head;
  return `${head} \u2192 ${tail.join(" \u00b7 ")}`;
}

// Common verb / category / time presets — surfaced by the composer UI
// so the writer can tap-and-go without typing.
export const TAP_FORWARD_VERBS = [
  "Meet",
  "Call",
  "Email",
  "Send",
  "Ask",
  "Buy",
  "Plan",
  "Do",
  "Fix",
  "Ship",
  "Review",
  "Follow up",
  "Note",
  "Read",
  "Write",
  "Prep",
];

export const TAP_FORWARD_TIMES = [
  "Morning",
  "Midday",
  "Afternoon",
  "Evening",
  "Night",
  "Overnight",
];

export const TAP_FORWARD_CATEGORIES = [
  "Planned",
  "Tentative",
  "Flexible",
  "Urgent",
  "Delegated",
  "Waiting",
  "Blocked",
  "Done",
];

// Short month + weekday labels used by the composer selectors.
export const TAP_FORWARD_MONTHS = MONTHS.map((m) => m.slice(0, 3));
export const TAP_FORWARD_DAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
];

// A single search hit inside a planner document.
export type PlannerSearchHit = {
  // Zero-based row index (planner tbody rows only).
  rowIndex: number;
  // Zero-based column index within the row (0 = TIMING column).
  colIndex: number;
  // Human-readable column label. Falls back to "Col N" when the header
  // is missing.
  columnLabel: string;
  // Short row label (typically the TIMING cell's text) for the hit list.
  rowLabel: string;
  // Snippet of the matching cell text (whitespace-normalised, ≤ 140 chars).
  snippet: string;
};

// Walk the planner table and return every non-empty cell whose text
// contains the query (case-insensitive). When query is empty every
// non-empty cell is returned so the UI can also work as a general
// planner index.
export function searchPlanner(html: string, query: string): PlannerSearchHit[] {
  const tableMatch = html.match(
    /<table[^>]*class="[^"]*mee-planner-table[^"]*"[^>]*>([\s\S]*?)<\/table>/,
  );
  if (!tableMatch) return [];
  const table = tableMatch[1];

  // Column labels come from the first row in <thead>.
  const theadMatch = table.match(/<thead[^>]*>([\s\S]*?)<\/thead>/);
  const headerCells = theadMatch
    ? [...theadMatch[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(
        (m) => stripTags(m[1]).trim(),
      )
    : [];

  const tbodyMatch = table.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/);
  if (!tbodyMatch) return [];

  const rows = [...tbodyMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)];
  const q = query.trim().toLowerCase();
  const hits: PlannerSearchHit[] = [];

  rows.forEach((rowMatch, rowIndex) => {
    const cells = [...rowMatch[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)];
    if (cells.length === 0) return;
    const rowLabel = stripTags(cells[0][1]).trim() || `Row ${rowIndex + 1}`;
    cells.forEach((cellMatch, colIndex) => {
      const raw = stripTags(cellMatch[1]).replace(/\s+/g, " ").trim();
      if (!raw) return;
      if (q && !raw.toLowerCase().includes(q)) return;
      // Skip the row-label cell itself when it's the ONLY match (noise).
      if (colIndex === 0 && !q) return;
      const columnLabel = headerCells[colIndex] || `Col ${colIndex + 1}`;
      hits.push({
        rowIndex,
        colIndex,
        columnLabel,
        rowLabel,
        snippet: raw.slice(0, 140),
      });
    });
  });

  return hits;
}
