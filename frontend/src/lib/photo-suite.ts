// Photo Suite Phase 2 additions.
//
// * Baked-in rotation (uses expo-image-manipulator so the rotation is
//   part of the pixels, not a CSS transform — survives PDF export).
// * Frame presets (Polaroid + a couple more) applied as HTML/CSS on top
//   of the figure so writers can strip/re-apply without re-encoding.
// * Cover Art Studio — a photo becomes a full-bleed Cover Option with
//   an overlay of title / subtitle / footer in whatever palette + font
//   the writer picked in the Covers tab.

import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

import type { ProcessedPhoto } from "@/src/lib/photo-import";
import type { CoverConfig } from "@/src/lib/writer-prefs";
import { COVER_PALETTES } from "@/src/lib/cover-customize";

// ---------- Rotation ----------

// Rotate the pixels (not just CSS) by 90/180/270 so the final PDF
// carries the change. Returns a fresh ProcessedPhoto with swapped
// dimensions on 90/270.
export async function rotatePhoto(
  photo: ProcessedPhoto,
  degrees: 90 | 180 | 270,
): Promise<ProcessedPhoto> {
  const wantPng = photo.originalMime === "image/png";
  try {
    const result = await manipulateAsync(
      photo.dataUri,
      [{ rotate: degrees }],
      {
        compress: wantPng ? 1 : 0.9,
        format: wantPng ? SaveFormat.PNG : SaveFormat.JPEG,
        base64: true,
      },
    );
    const finalMime = wantPng ? "image/png" : "image/jpeg";
    const dataUri = result.base64
      ? `data:${finalMime};base64,${result.base64}`
      : result.uri;
    return {
      ...photo,
      dataUri,
      width: result.width ?? photo.height,
      height: result.height ?? photo.width,
    };
  } catch {
    return photo;
  }
}

// ---------- Frames ----------

export type PhotoFrame = "none" | "polaroid" | "postcard" | "album";

export const PHOTO_FRAMES: {
  key: PhotoFrame;
  label: string;
  hint: string;
}[] = [
  { key: "none", label: "None", hint: "Plain image" },
  { key: "polaroid", label: "Polaroid", hint: "Thick white border, bottom label" },
  { key: "postcard", label: "Postcard", hint: "Rounded, subtle shadow" },
  { key: "album", label: "Album", hint: "Sepia mat, gold rule" },
];

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Build the HTML for a single framed figure. `caption` overrides the
// photo's own caption when provided.
export function buildFramedFigureHtml(
  photo: ProcessedPhoto,
  frame: PhotoFrame,
  captionOverride?: string,
): string {
  const caption = esc(captionOverride ?? photo.caption ?? "");

  if (frame === "polaroid") {
    return (
      `<figure class="mee-photo mee-frame-polaroid" style="text-align:center;margin:0 0 1em 0;">` +
      `<span style="display:inline-block;background:#FFFDF7;padding:14px 14px 40px 14px;box-shadow:0 6px 20px rgba(0,0,0,0.22);transform:rotate(-1deg);position:relative;">` +
      `<img src="${photo.dataUri}" style="display:block;max-width:100%;height:auto;" alt="${caption}" />` +
      `<span style="display:block;color:#2A2621;font-family:'Caveat',cursive;font-size:20px;margin-top:12px;">${caption}</span>` +
      `</span>` +
      `</figure>`
    );
  }

  if (frame === "postcard") {
    return (
      `<figure class="mee-photo mee-frame-postcard" style="text-align:center;margin:0 0 1em 0;">` +
      `<span style="display:inline-block;background:#FFFFFF;padding:10px;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,0.18);">` +
      `<img src="${photo.dataUri}" style="display:block;max-width:100%;height:auto;border-radius:6px;" alt="${caption}" />` +
      `</span>` +
      (caption
        ? `<figcaption style="display:inline-block;color:#4D4B46;font-size:12px;margin-top:6px;border-bottom:1px dashed rgba(0,0,0,0.18);padding:2px 6px;">${caption}</figcaption>`
        : "") +
      `</figure>`
    );
  }

  if (frame === "album") {
    return (
      `<figure class="mee-photo mee-frame-album" style="text-align:center;margin:0 0 1em 0;">` +
      `<span style="display:inline-block;background:#F5EBD9;padding:26px;border:1px solid #C9A76A;box-shadow:inset 0 0 0 3px #F5EBD9,inset 0 0 0 4px #C9A76A;">` +
      `<img src="${photo.dataUri}" style="display:block;max-width:100%;height:auto;filter:sepia(0.35) saturate(0.9);" alt="${caption}" />` +
      `</span>` +
      (caption
        ? `<figcaption style="display:block;color:#5C4A2E;font-family:'EB Garamond',serif;font-style:italic;font-size:13px;margin-top:8px;">${caption}</figcaption>`
        : "") +
      `</figure>`
    );
  }

  // "none" — reuse the standard caption chrome from photo-import.
  return (
    `<figure class="mee-photo" style="text-align:center;margin:0 0 1em 0;">` +
    `<img src="${photo.dataUri}" style="max-width:100%;height:auto;" alt="${caption}" />` +
    (caption
      ? `<figcaption class="mee-photo-caption" style="display:inline-block;color:#4D4B46;font-size:12px;margin-top:6px;border-bottom:1px dashed rgba(0,0,0,0.18);padding:2px 6px;">${caption}</figcaption>`
      : "") +
    `</figure>`
  );
}

// ---------- Reorder helpers ----------

export function movePhoto<T>(arr: T[], index: number, direction: "up" | "down"): T[] {
  const next = [...arr];
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= next.length) return next;
  const tmp = next[index];
  next[index] = next[target];
  next[target] = tmp;
  return next;
}

// ---------- Cover Art Studio ----------
//
// A CoverArtSpec is the writer-facing input: which photo, what
// overlay text, which existing CoverConfig style to inherit
// (colours + font). We output a full <section class="mee-cover"…
// mee-cover-option"> block matching the format that the eight
// bundled Cover Options use, so `customiseCoverHtml` and the print
// renderer treat it identically.

export interface CoverArtSpec {
  photo: ProcessedPhoto;
  title: string;
  subtitle?: string;
  footer?: string;
  fontFamily?: string;
  paletteKey?: string; // one of COVER_PALETTES.key or "auto"
  overlay?: "gradient" | "band" | "framed" | "clear";
}

// Auto-pick a legible palette if the writer left it on "auto":
// dark-ink midnight/forest for busy photos, cream for lighter ones.
// Simpler heuristic: default to midnight for a bit of drama unless
// writer switches manually.
function resolvePalette(key: string | undefined) {
  const found = COVER_PALETTES.find((p) => p.key === key);
  if (found) return found;
  return COVER_PALETTES.find((p) => p.key === "midnight") ?? COVER_PALETTES[0];
}

export function buildCoverArtHtml(spec: CoverArtSpec): string {
  const p = resolvePalette(spec.paletteKey);
  const ink = p.ink;
  const bg = p.bg;
  const accent = p.accent;
  const muted = p.muted;
  const family = spec.fontFamily || "Fraunces";
  const overlay = spec.overlay ?? "gradient";

  const title = esc(spec.title || "Untitled");
  const subtitle = esc(spec.subtitle ?? "");
  const footer = esc(spec.footer ?? "");

  // Overlay chrome — gradient / band / framed / clear.
  const overlayBg =
    overlay === "gradient"
      ? `background:linear-gradient(180deg,rgba(0,0,0,0.05) 0%,rgba(0,0,0,0.55) 100%);`
      : overlay === "band"
        ? `background:linear-gradient(180deg,transparent 55%,rgba(0,0,0,0.72) 55%,rgba(0,0,0,0.85) 100%);`
        : overlay === "framed"
          ? `background:transparent;`
          : `background:transparent;`;

  const framedBorder =
    overlay === "framed"
      ? `border:2px solid ${accent};margin:32px;`
      : "";

  const inkColor =
    overlay === "band" || overlay === "gradient" ? "#FFFFFF" : ink;
  const mutedColor =
    overlay === "band" || overlay === "gradient"
      ? "rgba(255,255,255,0.82)"
      : muted;

  // Alignment — band pins to bottom, everything else centres.
  const align =
    overlay === "band"
      ? "justify-content:flex-end;padding-bottom:6em;"
      : "justify-content:center;";

  return (
    `<section class="mee-cover mee-cover-option mee-cover-art" ` +
    `style="--mee-bg:${bg};--mee-ink:${ink};--mee-accent:${accent};--mee-muted:${muted};` +
    `position:relative;min-height:100vh;padding:0;background:${bg};page-break-after:always;overflow:hidden;">` +
    // The photo layer.
    `<img src="${spec.photo.dataUri}" alt="${title}" ` +
    `style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" />` +
    // The overlay layer.
    `<div style="position:absolute;inset:0;${overlayBg}${framedBorder}display:flex;flex-direction:column;${align};align-items:center;padding:2.5em;text-align:center;">` +
    `<h1 style="font-family:'${family}',Georgia,serif;color:${inkColor};font-size:3.4em;line-height:1.1;margin:0;letter-spacing:-0.02em;text-shadow:0 2px 12px rgba(0,0,0,0.35);">${title}</h1>` +
    (subtitle
      ? `<p style="color:${mutedColor};font-family:'${family}',Georgia,serif;font-style:italic;font-size:1.2em;margin:0.8em 0 0 0;text-shadow:0 1px 6px rgba(0,0,0,0.25);">${subtitle}</p>`
      : "") +
    (footer
      ? `<p style="color:${mutedColor};font-size:0.85em;letter-spacing:0.28em;margin-top:2em;text-transform:uppercase;">${footer}</p>`
      : "") +
    `</div>` +
    `</section>`
  );
}

// Given a Cover Art spec, project it into a CoverConfig-compatible
// object so it can be persisted with the same plumbing as the eight
// bundled Cover Options. We stash the raw HTML in a well-known
// overrides key so the Home Go button can spot it.
export function coverArtToConfig(spec: CoverArtSpec): CoverConfig {
  const p = resolvePalette(spec.paletteKey);
  const html = buildCoverArtHtml(spec);
  return {
    bg: p.bg,
    ink: p.ink,
    accent: p.accent,
    muted: p.muted,
    fontFamily: spec.fontFamily || "Fraunces",
    orientation: "portrait",
    overrides: {
      "__coverart_html__": html,
      "[Book Title]": spec.title,
      "[Subtitle]": spec.subtitle ?? "",
      "[Footer]": spec.footer ?? "",
    },
  };
}
