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
  if (!coverRepeatsOnEveryPage(coverId)) {
    // Tame the cover's `min-height:100vh` for editor display. On a
    // tablet that literally means "fill the whole visible viewport",
    // which hides the template body behind a wall of empty space the
    // writer has to guess exists. We keep the attribute so PRINT/EXPORT
    // still gets a full-page cover, but swap the editor rendering to
    // use a reasonable page-height variable that falls back to 820px.
    // Writers can still see the cover as a page but it won't eat the
    // whole screen before the body starts.
    const tamedCover = customisedCoverHtml.replace(
      /min-height\s*:\s*100vh/gi,
      "min-height:820px",
    );
    // Visible page divider so the writer can see at a glance where the
    // cover ends and the document body begins. The divider is a thin
    // dashed rule with a centred "DOCUMENT BEGINS ↓" tag; `contenteditable=false`
    // keeps it out of the way while typing.
    const divider = `<div contenteditable="false" style="display:flex;align-items:center;gap:12px;margin:24px 0;color:#9B8E7A;font-family:-apple-system,system-ui,sans-serif;font-size:10px;letter-spacing:3px;font-weight:700;text-transform:uppercase;pointer-events:none;user-select:none;">
  <span style="flex:1;height:1px;background:repeating-linear-gradient(90deg,#B9AF97 0,#B9AF97 4px,transparent 4px,transparent 8px);"></span>
  <span>Document begins</span>
  <span style="flex:1;height:1px;background:repeating-linear-gradient(90deg,#B9AF97 0,#B9AF97 4px,transparent 4px,transparent 8px);"></span>
</div>`;
    return tamedCover + divider + bodyHtml;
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
