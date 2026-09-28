// Cover-as-page-frame helper.
//
// User-facing behaviour (per PRD, June 2026):
//   * Résumé + Cover Letter covers  → the cover ships as page 1 AND every
//     subsequent page inherits the cover's palette + a subtle top rule so
//     the whole document reads as one branded object.
//   * All other covers                → the cover is page 1 only; page 2+
//     is a plain writing surface (existing behaviour).
//
// The palette is extracted from the four `--mee-*` custom properties every
// cover template declares up top (see `backend/cover_templates_data.py`).

const REPEATING_COVER_IDS = new Set(["cover_resume", "cover_letter"]);

type Palette = {
  bg?: string;
  ink?: string;
  accent?: string;
  muted?: string;
};

function extractPalette(coverHtml: string): Palette {
  const grab = (name: string): string | undefined => {
    const m = coverHtml.match(new RegExp(`--mee-${name}\\s*:\\s*([^;\\"']+)`, "i"));
    return m?.[1]?.trim();
  };
  return {
    bg: grab("bg"),
    ink: grab("ink"),
    accent: grab("accent"),
    muted: grab("muted"),
  };
}

/** True when this cover repeats its framing on subsequent pages. */
export function coverRepeatsOnEveryPage(coverId: string): boolean {
  return REPEATING_COVER_IDS.has(coverId);
}

/**
 * Combine a customised cover with a body-template's HTML. For the two
 * "repeating" cover IDs, wraps the body in a `<div>` that reuses the
 * cover's palette so every subsequent page keeps the same look. For every
 * other cover, returns simple concatenation — page 1 is the cover (its own
 * `page-break-after:always` handles the split), page 2+ is untouched.
 */
export function combineCoverAndBody(
  coverId: string,
  customisedCoverHtml: string,
  bodyHtml: string,
): string {
  if (!coverRepeatsOnEveryPage(coverId)) {
    return customisedCoverHtml + bodyHtml;
  }
  const palette = extractPalette(customisedCoverHtml);
  const bg = palette.bg ?? "#FFFDF7";
  const ink = palette.ink ?? "#1B1B1A";
  const accent = palette.accent ?? "#111318";
  const muted = palette.muted ?? "#8A8A82";
  // Body might be empty (Freestyle) — inject a placeholder paragraph so the
  // themed frame is actually visible even before the writer types.
  const safeBody = bodyHtml && bodyHtml.trim() !== ""
    ? bodyHtml
    : "<p>&nbsp;</p>";
  const frame = `<section class="mee-cover-frame" style="background:${bg};color:${ink};padding:48px 56px 56px 56px;border-top:6px solid ${accent};min-height:100vh;">
  <div style="color:${muted};font-size:11px;letter-spacing:4px;font-weight:700;text-transform:uppercase;margin-bottom:20px;">CONTINUED</div>
  ${safeBody}
</section>`;
  return customisedCoverHtml + frame;
}
