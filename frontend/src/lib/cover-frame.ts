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
 * other cover, returns the cover (with its full-viewport height tamed
 * for the editor) followed by a clear divider and the template body.
 */
export function combineCoverAndBody(
  coverId: string,
  customisedCoverHtml: string,
  bodyHtml: string,
): string {
  // Body might be empty (Freestyle Document returns `""`) — inject a
  // placeholder paragraph so the writer always has a typable spot
  // after the cover. Without this the editor opens with a cover
  // page and literally nothing below it: the cover-pick flow
  // appears to have swallowed the writing surface.
  const safeBody = bodyHtml && bodyHtml.trim() !== ""
    ? bodyHtml
    : "<p>&nbsp;</p>";
  if (!coverRepeatsOnEveryPage(coverId)) {
    // Tame the cover's `min-height:100vh` for editor display. On a
    // tablet that literally means "fill the whole visible viewport",
    // which hides the template body behind a wall of empty space the
    // writer has to guess exists. We keep `page-break-after:always`
    // so PRINT/EXPORT still gets a full-page cover, and the editor
    // relies on a global CSS `::after` rule (see editor styles) to
    // render a visible "— page break —" divider for every
    // page-break in the document.
    const tamedCover = customisedCoverHtml.replace(
      /min-height\s*:\s*100vh/gi,
      "min-height:820px",
    );
    return tamedCover + safeBody;
  }
  const palette = extractPalette(customisedCoverHtml);
  const bg = palette.bg ?? "#FFFDF7";
  const ink = palette.ink ?? "#1B1B1A";
  const accent = palette.accent ?? "#111318";
  const muted = palette.muted ?? "#8A8A82";
  // Same `min-height:100vh` taming for the repeating-cover path so the
  // writer immediately sees the CONTINUED frame + body content when
  // they scroll down from the cover.
  const tamedCover = customisedCoverHtml.replace(
    /min-height\s*:\s*100vh/gi,
    "min-height:820px",
  );
  const frame = `<section class="mee-cover-frame" style="background:${bg};color:${ink};padding:48px 56px 56px 56px;border-top:6px solid ${accent};min-height:820px;">
  <div style="color:${muted};font-size:11px;letter-spacing:4px;font-weight:700;text-transform:uppercase;margin-bottom:20px;">CONTINUED</div>
  ${safeBody}
</section>`;
  return tamedCover + frame;
}
