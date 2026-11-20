// Template density scaling.
//
// Step 3B feature: lets a writer pick Compact (0.9×) / Comfortable (1.0×)
// / Roomy (1.1×) and have every font size in a chosen template scaled
// uniformly, preserving the template designer's typographic hierarchy.
//
// Templates ship with inline `style="...font-size:Xpx..."` (plus the
// occasional `font-size:Xpt`, `Xem`, `Xrem`, or `X%`). We rescale all
// four unit types in one pass. Font sizes under 7px / 5pt / 0.3em are
// left alone — those are usually zero/disabled rules or micro-print we
// don't want to accidentally stretch over the layout grid.

export const DENSITIES = ["compact", "comfortable", "roomy"] as const;
export type Density = typeof DENSITIES[number];

export const DENSITY_SCALE: Record<Density, number> = {
  compact: 0.9,
  comfortable: 1.0,
  roomy: 1.1,
};

export const DENSITY_LABEL: Record<Density, string> = {
  compact: "Compact",
  comfortable: "Comfortable",
  roomy: "Roomy",
};

export const DENSITY_DESCRIPTION: Record<Density, string> = {
  compact: "Smaller type ramp — fit more on a page",
  comfortable: "As the template designer set it",
  roomy: "Larger type ramp — more breathing room",
};

// Matches `font-size: Xunit` inside any style string. Supports decimals
// (`1.5em`) and negative is explicitly refused via the `(?<!-)` shim.
// Units covered: px, pt, em, rem, %.
const FONT_SIZE_RE =
  /font-size\s*:\s*((?:\d+\.?\d*)|(?:\.\d+))\s*(px|pt|em|rem|%)/gi;

// Below these values we treat the rule as "zero / hair-line" and leave
// it alone to avoid blowing up an ornamental micro-print.
const MIN_KEEP: Record<string, number> = {
  px: 7,
  pt: 5,
  em: 0.3,
  rem: 0.3,
  "%": 30,
};

/**
 * Multiplies every CSS `font-size` value in `html` by `scale`. Returns
 * the html unchanged when `scale === 1`. Decimal results are rounded to
 * one decimal place for `em/rem/%` and the nearest whole for `px/pt` —
 * fractional pixels cause blurry text rendering on some devices.
 */
export function scaleHtmlFontSizes(html: string, scale: number): string {
  if (!html) return html;
  if (!Number.isFinite(scale) || scale === 1) return html;
  return html.replace(FONT_SIZE_RE, (match, rawVal, unit) => {
    const val = parseFloat(rawVal);
    if (!Number.isFinite(val)) return match;
    const floor = MIN_KEEP[unit.toLowerCase()] ?? 0;
    if (val < floor) return match;
    const next = val * scale;
    const unitLower = unit.toLowerCase();
    const rounded =
      unitLower === "px" || unitLower === "pt"
        ? Math.round(next)
        : Math.round(next * 10) / 10;
    return `font-size:${rounded}${unit}`;
  });
}

/** Convenience wrapper that resolves the scale from a Density. */
export function scaleHtmlByDensity(html: string, density: Density): string {
  return scaleHtmlFontSizes(html, DENSITY_SCALE[density] ?? 1);
}
