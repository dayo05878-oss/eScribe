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
function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, "");
}

export { MONTHS };
