"""Procedurally generated COVER + MONOGRAM variants (M2 rewrite).

Grid layout
===========
* 7 cover themes × 7 variants = 49 slots (grouped by theme)
    Book · Report · Thesis · Proposal · Newsletter · Journal · Pitch Deck
    Each theme's "variant 1" is the hand-authored original in
    `cover_templates_data.py`; variants 2-7 (6 per theme = 42 total)
    live below.
* 5 monogram themes × 8 variants = 40 slots (grouped by theme)
    Quill · Swoosh · Ribbon · Deco · Botanical
    Each theme's "variant 1" is the hand-authored original; variants
    2-8 (7 per theme = 35 total) live below.
* Résumé is a standalone (no theme, no slot) — stays available in the
  editor's Import rail at Blueprint tier.

Variant axes
============
Covers vary by:
    palette  — 6 colour stories (Navy/Gold, Burgundy/Cream, …)
    layout   — text-box position (center, top-left, bottom-right,
               vertical-left, inside-frame, split)
    mural    — background art (none, corner-flourish, full-wash,
               geometric-band, typographic-ornament, diagonal-slash)

Monograms vary by:
    palette  — 7 colour stories (same six + Monochrome)
    density  — motif density (sparse, regular, dense)
    place    — placement (bottom-left, top-right, both-corners,
               center-medallion, bottom-edge, scattered, full-frame)

All generated slots carry `pending_design=True` and `min_tier=None`
so they are hidden from writer-facing pickers until the owner
designates each one (M5). The Preview Gallery renders them all.
"""

from typing import Any


# ----------------------------------------------------------------------
# Palettes
# ----------------------------------------------------------------------

PALETTES = [
    # Bold, high-contrast palettes designed to make the Preview Gallery
    # pop and give writers a visible upgrade pull as they browse tiers.
    # Every palette pairs a saturated background with a crisp ink and a
    # second accent that fights hard enough to be the hero on its own.
    {"name": "Ink & Fire",        "bg": "#111111", "ink": "#F5F2EC", "accent": "#E63946", "muted": "#8A8A8A"},
    {"name": "Cobalt & Mustard",  "bg": "#1E3A8A", "ink": "#FEF3C7", "accent": "#FBBF24", "muted": "#93C5FD"},
    {"name": "Oxblood & Rose",    "bg": "#7F1D1D", "ink": "#FDF2F8", "accent": "#F472B6", "muted": "#D8B4A0"},
    {"name": "Emerald & Brass",   "bg": "#064E3B", "ink": "#FEFCE8", "accent": "#D4AF37", "muted": "#86B690"},
    {"name": "Chalk & Magma",     "bg": "#FFFFFF", "ink": "#0F172A", "accent": "#EA580C", "muted": "#64748B"},
    {"name": "Peacock & Coral",   "bg": "#164E63", "ink": "#FFF7ED", "accent": "#FB7185", "muted": "#67E8F9"},
]

# Monograms get one extra palette so they fill 7 variants cleanly.
MONO_PALETTES = PALETTES + [
    {"name": "Noir & Chalk",      "bg": "#0A0A0A", "ink": "#FAFAFA", "accent": "#A3A3A3", "muted": "#525252"},
]


def _vars(p: dict) -> str:
    return (
        f"--mee-bg:{p['bg']};--mee-ink:{p['ink']};"
        f"--mee-accent:{p['accent']};--mee-muted:{p['muted']};"
        f"color:var(--mee-ink);background:var(--mee-bg);"
    )


# ----------------------------------------------------------------------
# Signature pool — 7 parameterised decoration styles. Each style is a
# function that takes a palette dict and returns an HTML overlay (absolute
# positioned, pointer-events:none) that lives inside the cover <section>.
# Styles use `accent` as the primary decoration colour and `muted`/`ink`
# as secondary tints. Styles are DIRECTION-aware (vertical, horizontal,
# diagonal) and placement-varied (edges, corners, perimeters) so when the
# distribution matrix pairs them with palettes across themes, no two
# covers in the catalogue carry the same (palette, signature) pair.
# ----------------------------------------------------------------------

def _sig_right_bar(p: dict) -> str:
    """Thick vertical accent bar on the right edge, with inner hairline."""
    return (
        '<div aria-hidden="true" style="position:absolute;top:0;right:0;'
        f'bottom:0;width:36px;background:{p["accent"]};pointer-events:none;"></div>'
        '<div aria-hidden="true" style="position:absolute;top:0;right:42px;'
        f'bottom:0;width:1.5px;background:{p["accent"]};opacity:0.5;pointer-events:none;"></div>'
    )


def _sig_left_bar(p: dict) -> str:
    """Thick vertical accent bar on the left edge, with inner hairline."""
    return (
        '<div aria-hidden="true" style="position:absolute;top:0;left:0;'
        f'bottom:0;width:36px;background:{p["accent"]};pointer-events:none;"></div>'
        '<div aria-hidden="true" style="position:absolute;top:0;left:42px;'
        f'bottom:0;width:1.5px;background:{p["accent"]};opacity:0.5;pointer-events:none;"></div>'
    )


def _sig_top_band(p: dict) -> str:
    """Horizontal accent band pinned to the top edge."""
    return (
        '<div aria-hidden="true" style="position:absolute;top:0;left:0;'
        f'right:0;height:22px;background:{p["accent"]};pointer-events:none;"></div>'
        '<div aria-hidden="true" style="position:absolute;top:28px;left:0;'
        f'right:0;height:1.5px;background:{p["accent"]};opacity:0.5;pointer-events:none;"></div>'
    )


def _sig_bottom_swoosh(p: dict) -> str:
    """Horizontal curved swash at the bottom (coral-wave style)."""
    return (
        '<svg aria-hidden="true" style="position:absolute;bottom:0;left:0;'
        'right:0;pointer-events:none;" width="100%" height="120" '
        'viewBox="0 0 400 120" preserveAspectRatio="none">'
        f'<path d="M0 80 Q 120 20, 240 60 T 400 50 L 400 120 L 0 120 Z" fill="{p["accent"]}" opacity="0.92"/>'
        f'<path d="M0 95 Q 120 50, 240 80 T 400 70" stroke="{p["bg"]}" stroke-width="1.6" fill="none" opacity="0.55"/>'
        '</svg>'
    )


def _sig_tr_wedge(p: dict) -> str:
    """Diagonal corner wedge in top-right (two-tone triangle)."""
    return (
        '<svg aria-hidden="true" style="position:absolute;top:0;right:0;'
        'pointer-events:none;" width="170" height="170" viewBox="0 0 170 170">'
        f'<polygon points="170,0 170,170 0,0" fill="{p["accent"]}" opacity="0.88"/>'
        f'<polygon points="170,0 170,95 75,0" fill="{p["muted"]}" opacity="0.9"/>'
        '</svg>'
    )


def _sig_bl_wedge(p: dict) -> str:
    """Diagonal corner wedge in bottom-left (two-tone triangle)."""
    return (
        '<svg aria-hidden="true" style="position:absolute;bottom:0;left:0;'
        'pointer-events:none;" width="170" height="170" viewBox="0 0 170 170">'
        f'<polygon points="0,170 0,0 170,170" fill="{p["accent"]}" opacity="0.88"/>'
        f'<polygon points="0,170 0,75 95,170" fill="{p["muted"]}" opacity="0.9"/>'
        '</svg>'
    )


def _sig_perimeter_frame(p: dict) -> str:
    """Double-line perimeter frame + 4 corner fleurons."""
    acc = p["accent"]
    fleuron = (
        '<svg aria-hidden="true" style="position:absolute;{pos}pointer-events:none;" '
        'width="38" height="38" viewBox="0 0 38 38">'
        f'<path d="M19 4 L23 14 L34 19 L23 23 L19 34 L15 23 L4 19 L15 14 Z" fill="{acc}"/>'
        '</svg>'
    )
    return (
        '<div aria-hidden="true" style="position:absolute;top:14px;left:14px;'
        f'right:14px;bottom:14px;border:1.6px solid {acc};pointer-events:none;"></div>'
        '<div aria-hidden="true" style="position:absolute;top:20px;left:20px;'
        f'right:20px;bottom:20px;border:0.75px solid {acc};opacity:0.55;pointer-events:none;"></div>'
        + fleuron.format(pos="top:8px;left:8px;")
        + fleuron.format(pos="top:8px;right:8px;")
        + fleuron.format(pos="bottom:8px;left:8px;")
        + fleuron.format(pos="bottom:8px;right:8px;")
    )


def _sig_vertical_swoosh(p: dict) -> str:
    """Sinusoidal vertical swoosh running down the right third of the page."""
    return (
        '<svg aria-hidden="true" style="position:absolute;top:0;bottom:0;right:0;'
        'pointer-events:none;" width="35%" height="100%" viewBox="0 0 140 1056" '
        'preserveAspectRatio="none">'
        f'<path d="M70 0 Q 20 200, 70 400 Q 120 600, 70 800 Q 20 950, 70 1056" '
        f'stroke="{p["accent"]}" stroke-width="26" fill="none" opacity="0.65"/>'
        f'<path d="M70 0 Q 30 200, 70 400 Q 110 600, 70 800 Q 30 950, 70 1056" '
        f'stroke="{p["muted"]}" stroke-width="4" fill="none" opacity="0.75"/>'
        '</svg>'
    )


def _sig_diagonal_slash(p: dict) -> str:
    """Diagonal accent slash running corner to corner."""
    return (
        '<svg aria-hidden="true" style="position:absolute;inset:0;'
        'pointer-events:none;" viewBox="0 0 400 540" preserveAspectRatio="none">'
        f'<polygon points="0,0 150,0 400,540 250,540" fill="{p["accent"]}" opacity="0.14"/>'
        f'<polygon points="0,0 50,0 300,540 250,540" fill="{p["muted"]}" opacity="0.22"/>'
        '</svg>'
    )


# Ordered list of signature functions. Index into this list via the
# (palette_idx, theme_idx) distribution matrix in `_wrap()`.
SIGNATURE_POOL = [
    _sig_right_bar,
    _sig_top_band,
    _sig_tr_wedge,
    _sig_perimeter_frame,
    _sig_bottom_swoosh,
    _sig_left_bar,
    _sig_bl_wedge,
    _sig_vertical_swoosh,
    _sig_diagonal_slash,
]
NUM_SIGS = len(SIGNATURE_POOL)


# Module-level generation state. Set by `_build_cover_slots` right before
# invoking a `make_*` function so that `_wrap()` can pick a unique
# signature for the (theme, palette) combination being emitted. This is
# safe because catalog generation runs synchronously at import time.
_SIG_THEME_IDX: int = 0
_SIG_PALETTE_IDX: int = 0


def _wrap(p: dict, body: str, apply_sig: bool = True) -> str:
    """Wrap body HTML in a <section> cover, injecting a signature overlay
    whose style depends on the (palette, theme) combo currently being
    generated. The signature appears AFTER the body so it stacks above
    full-bleed washes/gradients that body compositions may use."""
    if apply_sig:
        sig_idx = (_SIG_PALETTE_IDX + _SIG_THEME_IDX * 2) % NUM_SIGS
        sig = SIGNATURE_POOL[sig_idx](p)
    else:
        sig = ""
    return (
        '<section class="mee-cover" style="'
        + _vars(p)
        + 'padding:56px;page-break-after:always;min-height:100vh;'
        + 'position:relative;overflow:hidden;">'
        + body
        + sig
        + "</section>"
    )


def _mono_wrap(p: dict, pattern_svg: str, footer_text: str = "Monogram paper") -> str:
    """Monogram variant wrapper: tiled SVG motif + a small footer tag.

    The paper itself is forced to **pure white** so the motif pattern
    reads crystal clear regardless of palette. The palette's ink and
    accent are what paint the pattern, giving each variant a distinct
    personality while keeping the sheet pristine.

    Opacity and stroke-widths are tuned so the pattern is a soft,
    legible *enhancer* behind body text — not a dominant foreground.
    If a reader opens a monogram sheet and types, the ink should sit
    comfortably on top without fighting the motif."""
    # Gentle opacity (0.22-0.46) — motif reads as a soft watermark.
    # Stroke widths are only ~1.3-1.6× the original to stay delicate.
    boosted = pattern_svg
    for old, new in (
        # opacity → subtle enhancer range
        ("opacity='0.3'",  "opacity='0.22'"),
        ("opacity='0.35'", "opacity='0.26'"),
        ("opacity='0.4'",  "opacity='0.30'"),
        ("opacity='0.45'", "opacity='0.34'"),
        ("opacity='0.5'",  "opacity='0.38'"),
        ("opacity='0.55'", "opacity='0.42'"),
        ("opacity='0.6'",  "opacity='0.46'"),
        # stroke-widths — modest bump, keep hairlines delicate
        ("stroke-width='0.6'", "stroke-width='1.0'"),
        ("stroke-width='0.8'", "stroke-width='1.3'"),
        ("stroke-width='1'",   "stroke-width='1.5'"),
        ("stroke-width='1.2'", "stroke-width='1.8'"),
        ("stroke-width='1.5'", "stroke-width='2.2'"),
        ("stroke-width='2'",   "stroke-width='2.8'"),
    ):
        boosted = boosted.replace(old, new)
    # URL-encode the SVG into a data URL. Order matters:
    #  1. Any `"` in the SVG must become `'` (we'll encode those next).
    #  2. All `'` must become `%27` so they don't close the outer
    #     `url('...')` delimiter.
    #  3. Reserved URL chars (`#`, `<`, `>`, space) encoded.
    enc = (boosted
           .replace('"', "'")
           .replace("'", "%27")
           .replace("#", "%23")
           .replace("<", "%3C")
           .replace(">", "%3E")
           .replace(" ", "%20"))
    # Override the palette bg to pure white for monogram paper. Keep
    # ink/accent/muted from the palette so the pattern is still vivid.
    white_p = {**p, "bg": "#FFFFFF"}
    return (
        '<section class="mee-cover mee-monogram" style="'
        + _vars(white_p)
        + "padding:56px;page-break-after:always;min-height:100vh;"
        + "position:relative;overflow:hidden;"
        + "background-color:#FFFFFF;"
        + "background-image:url('data:image/svg+xml;utf8,"
        + enc
        + "');background-repeat:repeat;background-size:160px 160px;\">"
        + "<div style=\"color:var(--mee-muted);font-size:11px;letter-spacing:3px;"
        + "text-transform:uppercase;text-align:center;position:absolute;"
        + f"bottom:24px;left:0;right:0;\">— {footer_text} —</div>"
        + "</section>"
    )


# ======================================================================
# COVER THEMES — 6 variants per theme (variants 2-7)
# ======================================================================
#
# Each `make_<theme>(variant, palette)` returns one slot's HTML. The
# theme's spine (serif title for Book, mark-and-kicker for Report, etc.)
# is preserved across all 6 variants; what varies is text-box position
# and background mural.
#


def make_book(variant: int, p: dict) -> str:
    """Book — big italic serif, author line. Theme spine kept across
    all 6 variants; layout and mural swap."""
    # v2: top-left title, diagonal watercolor slash
    if variant == 2:
        return _wrap(p, f"""
<svg aria-hidden="true" style="position:absolute;top:-20%;right:-20%;width:80%;height:80%;opacity:0.22;" viewBox="0 0 400 400">
  <ellipse cx="200" cy="200" rx="200" ry="200" fill="var(--mee-accent)"/>
</svg>
<div style="position:relative;text-align:left;padding:0;">
  <div style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:12px;letter-spacing:4px;color:var(--mee-accent);text-transform:uppercase;">A Novel</div>
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:72px;line-height:1.1;margin:12px 0;color:var(--mee-ink);">[Book Title]</h1>
  <div style="height:2px;width:120px;background:var(--mee-accent);margin:24px 0;"></div>
  <p style="font-size:16px;color:var(--mee-muted);font-style:italic;margin:0;">[subtitle running on one line]</p>
  <p style="position:absolute;bottom:0;right:0;font-size:18px;font-weight:700;letter-spacing:6px;margin:0;">[AUTHOR]</p>
</div>""")
    # v3: inside-frame + corner flourish
    if variant == 3:
        return _wrap(p, f"""
<div style="border:4px double var(--mee-accent);padding:48px;min-height:72vh;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;">
  <svg aria-hidden="true" style="margin-bottom:24px;" width="60" height="60" viewBox="0 0 60 60">
    <circle cx="30" cy="30" r="28" fill="none" stroke="var(--mee-accent)" stroke-width="2"/>
    <path d="M15 30 Q30 10 45 30 Q30 50 15 30 Z" fill="none" stroke="var(--mee-accent)" stroke-width="1.5"/>
  </svg>
  <div style="font-size:11px;letter-spacing:6px;color:var(--mee-accent);text-transform:uppercase;">A Novel</div>
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:60px;line-height:1.1;margin:16px 0;">[Book Title]</h1>
  <div style="height:1px;width:80px;background:var(--mee-ink);margin:16px 0;"></div>
  <p style="font-size:14px;letter-spacing:4px;font-weight:700;margin:0;">[AUTHOR]</p>
</div>""")
    # v4: split layout — title top, author bottom, big typographic ornament center
    if variant == 4:
        return _wrap(p, f"""
<div style="text-align:center;padding-top:40px;">
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:64px;line-height:1.05;margin:0;">[Book Title]</h1>
  <p style="font-size:14px;color:var(--mee-muted);margin:12px 0 0;font-style:italic;">[subtitle]</p>
</div>
<div style="position:absolute;top:48%;left:0;right:0;text-align:center;font-size:80px;color:var(--mee-accent);line-height:1;">❦</div>
<div style="position:absolute;bottom:60px;left:0;right:0;text-align:center;">
  <div style="height:1px;width:100px;background:var(--mee-accent);margin:0 auto 20px auto;"></div>
  <p style="font-size:16px;font-weight:700;letter-spacing:7px;margin:0;">[AUTHOR]</p>
  <p style="font-size:11px;color:var(--mee-muted);letter-spacing:3px;margin-top:14px;">[PUBLISHER · YEAR]</p>
</div>""")
    # v5: bottom-right title + full-wash gradient
    if variant == 5:
        return _wrap(p, f"""
<div style="position:absolute;inset:0;background:linear-gradient(145deg,var(--mee-bg) 0%,var(--mee-muted) 100%);opacity:0.5;"></div>
<div style="position:relative;height:72vh;display:flex;align-items:flex-end;justify-content:flex-end;">
  <div style="text-align:right;max-width:80%;">
    <div style="font-size:12px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">A Novel</div>
    <h1 style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:56px;line-height:1.1;margin:12px 0;">[Book Title]</h1>
    <div style="height:2px;width:60px;background:var(--mee-accent);margin:14px 0 14px auto;"></div>
    <p style="font-size:14px;font-weight:700;letter-spacing:5px;">[AUTHOR]</p>
  </div>
</div>""")
    # v6: vertical-left title (rotated) + geometric band
    if variant == 6:
        return _wrap(p, f"""
<div style="position:absolute;top:0;bottom:0;left:0;width:48px;background:var(--mee-ink);"></div>
<div style="position:absolute;top:50%;left:16px;transform:translateY(-50%) rotate(-90deg);transform-origin:left top;color:var(--mee-bg);font-size:10px;letter-spacing:7px;white-space:nowrap;">A NOVEL · [AUTHOR] · [YEAR]</div>
<div style="margin-left:76px;padding-top:120px;">
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:62px;line-height:1.08;margin:0;">[Book Title]</h1>
  <p style="font-size:16px;color:var(--mee-muted);font-style:italic;margin:16px 0;">[a thoughtful subtitle appears here]</p>
  <div style="height:2px;width:140px;background:var(--mee-accent);margin:30px 0;"></div>
  <p style="font-size:14px;font-weight:700;letter-spacing:4px;">[AUTHOR]</p>
</div>""")
    # v7: center minimalist + big flourish behind
    return _wrap(p, f"""
<svg aria-hidden="true" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:60%;height:60%;opacity:0.14;" viewBox="0 0 300 300">
  <path d="M50 150 Q 150 20, 250 150 Q 150 280, 50 150 Z" fill="var(--mee-accent)"/>
</svg>
<div style="position:relative;text-align:center;padding-top:180px;">
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:68px;line-height:1.05;margin:0;">[Book Title]</h1>
  <p style="font-size:14px;letter-spacing:5px;color:var(--mee-muted);margin:36px 0 0;text-transform:uppercase;">by [Author]</p>
</div>""")


def make_report(variant: int, p: dict) -> str:
    """Report — mark, kicker, big title, prepared-for/by rows."""
    if variant == 2:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;right:0;height:14%;background:var(--mee-ink);display:flex;align-items:center;padding:0 56px;">
  <div style="width:28px;height:28px;background:var(--mee-accent);"></div>
  <span style="margin-left:16px;color:var(--mee-bg);font-size:11px;letter-spacing:5px;text-transform:uppercase;">Annual Report</span>
</div>
<div style="padding-top:140px;">
  <div style="font-size:12px;letter-spacing:4px;color:var(--mee-accent);text-transform:uppercase;">Quarterly · 2026</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:52px;line-height:1.05;margin:16px 0 24px 0;">[Report Title Goes Here]</h1>
  <div style="height:3px;width:120px;background:var(--mee-accent);"></div>
  <div style="margin-top:48px;display:flex;gap:40px;">
    <div><div style="font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Prepared for</div><div style="font-weight:700;margin-top:6px;">[Recipient]</div></div>
    <div><div style="font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Prepared by</div><div style="font-weight:700;margin-top:6px;">[Firm]</div></div>
  </div>
</div>""")
    if variant == 3:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;bottom:0;width:28%;background:var(--mee-accent);"></div>
<div style="position:absolute;top:48px;left:48px;width:calc(28% - 96px);color:var(--mee-bg);">
  <div style="width:36px;height:36px;background:var(--mee-ink);"></div>
  <div style="margin-top:20px;font-size:10px;letter-spacing:5px;text-transform:uppercase;">Report</div>
  <div style="margin-top:4px;font-size:28px;font-weight:800;">Q2</div>
  <div style="margin-top:12px;font-size:10px;letter-spacing:3px;">2026</div>
</div>
<div style="margin-left:calc(28% + 48px);padding-top:140px;">
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:900;font-size:46px;line-height:1.1;margin:0;">[Title of This Report]</h1>
  <p style="margin-top:24px;color:var(--mee-muted);line-height:1.5;max-width:380px;">[Executive summary paragraph introducing the scope and conclusion of this report in one careful sentence.]</p>
  <div style="margin-top:48px;height:1px;background:var(--mee-ink);width:100%;"></div>
  <div style="margin-top:16px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:var(--mee-muted);">[Client] · [Date] · [Analyst]</div>
</div>""")
    if variant == 4:
        return _wrap(p, f"""
<div style="text-align:center;padding-top:80px;">
  <div style="width:60px;height:60px;background:var(--mee-ink);margin:0 auto;display:flex;align-items:center;justify-content:center;color:var(--mee-bg);font-weight:800;">R</div>
  <div style="margin-top:24px;font-size:10px;letter-spacing:6px;text-transform:uppercase;color:var(--mee-accent);">Annual Report · 2026</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:60px;line-height:1.0;margin:32px 20px;">[Headline for the Report]</h1>
  <div style="height:4px;width:60px;background:var(--mee-accent);margin:16px auto;"></div>
  <div style="margin-top:40px;display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:0 48px;">
    <div style="border:1px solid var(--mee-muted);padding:12px;"><div style="font-size:9px;color:var(--mee-muted);letter-spacing:3px;text-transform:uppercase;">Prepared for</div><div style="font-weight:700;margin-top:4px;">[Recipient]</div></div>
    <div style="border:1px solid var(--mee-muted);padding:12px;"><div style="font-size:9px;color:var(--mee-muted);letter-spacing:3px;text-transform:uppercase;">Issued by</div><div style="font-weight:700;margin-top:4px;">[Firm]</div></div>
  </div>
</div>""")
    if variant == 5:
        return _wrap(p, f"""
<svg aria-hidden="true" style="position:absolute;top:0;left:0;" width="100%" height="100%" viewBox="0 0 400 500" preserveAspectRatio="none">
  <polygon points="0,0 400,0 400,80 0,120" fill="var(--mee-accent)" opacity="0.3"/>
  <polygon points="0,500 400,500 400,420 0,380" fill="var(--mee-ink)" opacity="0.15"/>
</svg>
<div style="position:relative;padding-top:160px;text-align:center;">
  <div style="font-size:11px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">Quarterly Report</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:900;font-size:56px;line-height:1.05;margin:20px 24px;">[Report Headline Over Two Lines]</h1>
  <div style="height:3px;width:80px;background:var(--mee-ink);margin:28px auto;"></div>
  <p style="font-size:14px;color:var(--mee-muted);">[Client] · [Analyst] · [Date]</p>
</div>""")
    if variant == 6:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;right:0;height:60%;background:linear-gradient(180deg,var(--mee-ink) 0%,var(--mee-muted) 100%);"></div>
<div style="position:relative;padding-top:100px;padding-left:56px;color:var(--mee-bg);">
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">Report · 2026</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:52px;line-height:1.1;margin:12px 0;max-width:70%;">[The Big Report Title]</h1>
  <div style="height:2px;width:140px;background:var(--mee-accent);margin:28px 0;"></div>
  <p style="font-size:13px;max-width:60%;line-height:1.5;">[One-sentence standfirst that frames the report in plain language.]</p>
</div>
<div style="position:absolute;bottom:48px;left:56px;right:56px;display:flex;justify-content:space-between;color:var(--mee-ink);">
  <div><div style="font-size:9px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Prepared for</div><div style="font-weight:700;">[Client]</div></div>
  <div><div style="font-size:9px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">By</div><div style="font-weight:700;">[Firm]</div></div>
</div>""")
    return _wrap(p, f"""
<div style="padding-top:60px;display:flex;align-items:center;gap:16px;">
  <div style="width:40px;height:40px;background:var(--mee-ink);"></div>
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-muted);text-transform:uppercase;">Technical Report · 2026</div>
</div>
<h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:700;font-size:58px;line-height:1.1;margin:40px 0 0 0;">[The Report:<br/>A Subtitle in Two Lines]</h1>
<div style="margin-top:60px;height:1px;background:var(--mee-ink);"></div>
<div style="margin-top:14px;font-size:11px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">[Author] · [Dept] · [Date]</div>
<svg aria-hidden="true" style="position:absolute;bottom:48px;right:48px;" width="80" height="80" viewBox="0 0 80 80">
  <circle cx="40" cy="40" r="36" fill="none" stroke="var(--mee-accent)" stroke-width="2"/>
  <line x1="20" y1="40" x2="60" y2="40" stroke="var(--mee-accent)" stroke-width="2"/>
</svg>""")


def make_thesis(variant: int, p: dict) -> str:
    """Thesis — university, dept, title, degree, date."""
    if variant == 2:
        return _wrap(p, f"""
<div style="text-align:center;padding-top:40px;">
  <svg aria-hidden="true" width="50" height="50" viewBox="0 0 50 50"><circle cx="25" cy="25" r="23" fill="none" stroke="var(--mee-accent)" stroke-width="2"/><text x="25" y="30" text-anchor="middle" font-family="serif" font-size="18" fill="var(--mee-accent)">U</text></svg>
  <div style="margin-top:20px;font-family:Georgia,serif;font-size:14px;letter-spacing:4px;text-transform:uppercase;">[University Name]</div>
  <div style="font-family:Georgia,serif;font-size:11px;letter-spacing:3px;color:var(--mee-muted);margin-top:4px;">Department of [Subject]</div>
</div>
<div style="margin-top:120px;text-align:center;">
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:40px;line-height:1.25;margin:0;font-weight:400;">[Full thesis title spanning two lines, in sentence case]</h1>
  <p style="margin-top:24px;font-style:italic;color:var(--mee-muted);">[by name of candidate]</p>
</div>
<div style="position:absolute;bottom:56px;left:0;right:0;text-align:center;">
  <div style="height:1px;width:140px;background:var(--mee-accent);margin:0 auto 20px auto;"></div>
  <div style="font-size:11px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Submitted for [Degree] · [Month Year]</div>
</div>""")
    if variant == 3:
        return _wrap(p, f"""
<div style="border:2px solid var(--mee-ink);padding:32px;min-height:72vh;position:relative;">
  <div style="border:1px solid var(--mee-accent);padding:32px;min-height:calc(72vh - 64px);display:flex;flex-direction:column;justify-content:space-between;text-align:center;">
    <div>
      <div style="font-family:Georgia,serif;font-size:14px;letter-spacing:5px;text-transform:uppercase;">[University]</div>
      <div style="font-size:10px;color:var(--mee-muted);letter-spacing:3px;margin-top:4px;">[Faculty / School]</div>
    </div>
    <div>
      <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:34px;line-height:1.25;font-weight:400;margin:0;">[Thesis title centered within a double frame]</h1>
      <div style="height:1px;width:60px;background:var(--mee-accent);margin:20px auto;"></div>
      <p style="font-style:italic;">by [Candidate Name]</p>
    </div>
    <div>
      <div style="font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">A dissertation submitted for [Degree]</div>
      <div style="font-size:11px;margin-top:6px;letter-spacing:2px;">[Month] · [Year]</div>
    </div>
  </div>
</div>""")
    if variant == 4:
        return _wrap(p, f"""
<div style="padding-top:40px;">
  <div style="font-family:Georgia,serif;font-size:12px;letter-spacing:4px;text-transform:uppercase;color:var(--mee-accent);">[University of Example]</div>
  <div style="font-family:Georgia,serif;font-size:10px;letter-spacing:3px;color:var(--mee-muted);">[Department / Faculty]</div>
</div>
<div style="margin-top:160px;">
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:300;font-size:42px;line-height:1.2;margin:0;letter-spacing:-0.5px;">[Thesis title in modern sans-serif, left-aligned, hanging quietly on the page]</h1>
  <div style="margin-top:36px;height:1px;width:100px;background:var(--mee-ink);"></div>
  <p style="margin-top:14px;font-size:14px;letter-spacing:4px;text-transform:uppercase;">[Candidate Name]</p>
</div>
<div style="position:absolute;bottom:48px;left:56px;right:56px;display:flex;justify-content:space-between;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">
  <div>[Supervisor]</div><div>[Degree] · [Year]</div>
</div>""")
    if variant == 5:
        return _wrap(p, f"""
<svg aria-hidden="true" style="position:absolute;top:0;left:50%;transform:translateX(-50%);" width="140" height="190" viewBox="0 0 140 190">
  <path d="M70 10 L130 60 L130 150 L70 180 L10 150 L10 60 Z" fill="none" stroke="var(--mee-accent)" stroke-width="2"/>
  <text x="70" y="100" text-anchor="middle" font-family="serif" font-size="36" fill="var(--mee-accent)">U</text>
  <text x="70" y="130" text-anchor="middle" font-family="serif" font-size="10" letter-spacing="2" fill="var(--mee-muted)">[CREST]</text>
</svg>
<div style="margin-top:220px;text-align:center;">
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.25;font-weight:400;margin:0;">[Thesis Title In Elegant Serif<br/>With a Line Break]</h1>
  <div style="height:1px;width:80px;background:var(--mee-ink);margin:24px auto;"></div>
  <p style="font-style:italic;font-size:16px;">[Candidate Name]</p>
  <p style="margin-top:36px;font-size:11px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">[Degree] · [University] · [Year]</p>
</div>""")
    if variant == 6:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;right:0;height:40%;background:var(--mee-ink);display:flex;align-items:center;justify-content:center;">
  <div style="text-align:center;color:var(--mee-bg);">
    <div style="font-family:Georgia,serif;font-size:16px;letter-spacing:6px;text-transform:uppercase;">[UNIVERSITY]</div>
    <div style="font-size:11px;letter-spacing:3px;margin-top:6px;color:var(--mee-accent);">Department of [Subject]</div>
  </div>
</div>
<div style="margin-top:46%;text-align:center;">
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.25;font-weight:400;margin:0 24px;">[A Dissertation Title Set In Garamond]</h1>
  <div style="height:1px;width:80px;background:var(--mee-accent);margin:24px auto;"></div>
  <p style="font-style:italic;">[Candidate]</p>
  <p style="margin-top:48px;font-size:11px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Submitted for [Degree] · [Year]</p>
</div>""")
    return _wrap(p, f"""
<div style="padding-top:120px;">
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-muted);text-transform:uppercase;">[University] · [Department]</div>
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:48px;line-height:1.2;font-weight:400;margin:40px 0;">[A Hand-Lettered Feel in a<br/>Minimal Thesis Cover]</h1>
  <div style="height:2px;width:60px;background:var(--mee-accent);"></div>
  <p style="margin-top:24px;font-style:italic;">[Candidate]</p>
</div>
<svg aria-hidden="true" style="position:absolute;bottom:56px;right:56px;" width="60" height="60" viewBox="0 0 60 60">
  <path d="M10 50 Q 30 10, 50 50" stroke="var(--mee-accent)" stroke-width="2" fill="none"/>
  <circle cx="30" cy="30" r="4" fill="var(--mee-accent)"/>
</svg>""")


def make_proposal(variant: int, p: dict) -> str:
    """Proposal — agency-grade with colour band."""
    if variant == 2:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;right:0;height:36%;background:var(--mee-accent);"></div>
<div style="position:relative;padding-top:80px;color:var(--mee-bg);">
  <div style="font-size:11px;letter-spacing:5px;text-transform:uppercase;">A Proposal</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:900;font-size:52px;line-height:1.05;margin:12px 0;max-width:80%;">[Project Title In Big Weight]</h1>
</div>
<div style="margin-top:36%;padding:24px;background:var(--mee-bg);box-shadow:0 2px 20px rgba(0,0,0,0.08);">
  <div style="font-size:10px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">Prepared for</div>
  <div style="font-size:22px;font-weight:800;margin-top:4px;">[Client Organisation]</div>
  <div style="margin-top:24px;height:1px;background:var(--mee-muted);"></div>
  <div style="margin-top:14px;display:flex;justify-content:space-between;font-size:11px;letter-spacing:2px;color:var(--mee-muted);text-transform:uppercase;">
    <div>By [Agency]</div><div>[Month Year]</div>
  </div>
</div>""")
    if variant == 3:
        return _wrap(p, f"""
<svg aria-hidden="true" style="position:absolute;top:0;right:0;" width="60%" height="100%" viewBox="0 0 300 500" preserveAspectRatio="none">
  <polygon points="300,0 300,500 100,500" fill="var(--mee-accent)" opacity="0.25"/>
  <polygon points="300,0 300,350 180,500" fill="var(--mee-ink)" opacity="0.1"/>
</svg>
<div style="position:relative;padding-top:60px;">
  <div style="font-size:10px;letter-spacing:4px;text-transform:uppercase;color:var(--mee-accent);">Proposal · 2026</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:56px;line-height:1.05;margin:16px 0;max-width:70%;">[Proposal Title with a Diagonal Flavor]</h1>
  <div style="height:3px;width:120px;background:var(--mee-accent);margin:28px 0;"></div>
  <p style="max-width:60%;color:var(--mee-muted);line-height:1.5;">[A one-paragraph abstract that sets up what this proposal is about.]</p>
</div>
<div style="position:absolute;bottom:48px;left:56px;right:56px;display:flex;justify-content:space-between;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">
  <div>[Agency]</div><div>[Client] · [Date]</div>
</div>""")
    if variant == 4:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;right:0;bottom:0;background:radial-gradient(circle at top left, var(--mee-accent) 0%, transparent 40%);opacity:0.35;"></div>
<div style="position:relative;text-align:center;padding-top:120px;">
  <div style="width:72px;height:72px;background:var(--mee-ink);margin:0 auto;display:flex;align-items:center;justify-content:center;color:var(--mee-bg);font-weight:900;font-size:32px;">P</div>
  <div style="margin-top:28px;font-size:11px;letter-spacing:6px;color:var(--mee-accent);text-transform:uppercase;">Proposal · [Project ID]</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:56px;line-height:1.0;margin:28px 24px;">[Proposal Headline Centered on the Page]</h1>
  <div style="height:3px;width:60px;background:var(--mee-ink);margin:24px auto;"></div>
  <p style="font-size:13px;color:var(--mee-muted);">[Agency] · [Client] · [Date]</p>
</div>""")
    if variant == 5:
        return _wrap(p, f"""
<div style="position:absolute;bottom:0;left:0;right:0;height:46%;background:var(--mee-ink);"></div>
<div style="position:relative;padding-top:80px;">
  <div style="font-size:11px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">A Proposal</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:48px;line-height:1.1;margin:20px 0;max-width:80%;color:var(--mee-ink);">[Proposal title that sits across the top half]</h1>
</div>
<div style="position:absolute;bottom:48px;left:56px;right:56px;color:var(--mee-bg);">
  <div style="font-size:11px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">Prepared for</div>
  <div style="font-size:28px;font-weight:800;margin-top:6px;">[Client]</div>
  <div style="margin-top:24px;display:flex;gap:40px;font-size:11px;letter-spacing:3px;text-transform:uppercase;">
    <div>[Agency]</div><div>[Date]</div><div>Version [v1.0]</div>
  </div>
</div>""")
    if variant == 6:
        return _wrap(p, f"""
<div style="padding-top:40px;display:flex;align-items:center;gap:16px;">
  <div style="width:40px;height:40px;background:var(--mee-accent);"></div>
  <div style="font-size:10px;letter-spacing:5px;text-transform:uppercase;color:var(--mee-muted);">[Agency Name]</div>
</div>
<h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:68px;line-height:0.95;margin:60px 0 24px 0;">[Proposal<br/>Over Two<br/>Lines]</h1>
<div style="height:3px;width:60%;background:var(--mee-ink);"></div>
<div style="margin-top:36px;display:grid;grid-template-columns:1fr 1fr;gap:16px;">
  <div><div style="font-size:9px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">For</div><div style="font-weight:700;margin-top:4px;">[Client]</div></div>
  <div><div style="font-size:9px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Date</div><div style="font-weight:700;margin-top:4px;">[Month Year]</div></div>
</div>""")
    return _wrap(p, f"""
<div style="border:3px solid var(--mee-accent);padding:48px;min-height:72vh;position:relative;">
  <div style="position:absolute;top:-14px;left:48px;background:var(--mee-bg);padding:0 12px;font-size:10px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">Proposal</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:800;font-size:52px;line-height:1.1;margin:40px 0;">[Boxed proposal title with a notch]</h1>
  <div style="height:1px;background:var(--mee-ink);"></div>
  <div style="margin-top:14px;font-size:11px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">[Client] · [Agency] · [Date]</div>
  <div style="position:absolute;bottom:24px;right:24px;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">[Version · v1.0]</div>
</div>""")


def make_newsletter(variant: int, p: dict) -> str:
    """Newsletter — masthead, issue tag, hero, 2-col teasers."""
    if variant == 2:
        return _wrap(p, f"""
<div style="border-bottom:4px solid var(--mee-ink);padding-bottom:16px;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <div style="font-family:'Playfair Display',Georgia,serif;font-size:48px;font-style:italic;">The [Newsletter]</div>
    <div style="font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Issue [04] · [Month Year]</div>
  </div>
</div>
<h1 style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:48px;line-height:1.15;margin:40px 0 20px 0;">[A long newsletter hero headline wrapping to two lines nicely]</h1>
<div style="column-count:3;column-gap:24px;font-size:13px;line-height:1.5;color:var(--mee-ink);">
  <p>[First column of standfirst copy that bleeds across three narrow columns in the broadsheet style.]</p>
  <p>[Second column pulls the reader deeper. The pacing stays tight.]</p>
  <p>[Third column wraps the opener and tees up the first story on page two.]</p>
</div>""")
    if variant == 3:
        return _wrap(p, f"""
<div style="text-align:center;border:2px solid var(--mee-ink);padding:16px;position:relative;">
  <div style="position:absolute;top:-14px;left:50%;transform:translateX(-50%);background:var(--mee-bg);padding:0 16px;font-size:9px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">Issue [04] · [Month Year]</div>
  <div style="font-family:'Playfair Display',Georgia,serif;font-size:56px;font-style:italic;letter-spacing:-1px;">[Newsletter Title]</div>
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-muted);margin-top:4px;text-transform:uppercase;">A Monthly Dispatch</div>
</div>
<div style="margin-top:48px;text-align:center;">
  <h1 style="font-family:'Playfair Display',Georgia,serif;font-size:42px;line-height:1.2;margin:0;">[The lead piece headline, centered]</h1>
  <div style="height:1px;width:120px;background:var(--mee-accent);margin:24px auto;"></div>
  <p style="font-size:14px;color:var(--mee-muted);max-width:460px;margin:0 auto;line-height:1.5;">[A standfirst that frames the issue in one paragraph of calm, clear sentences.]</p>
</div>
<div style="position:absolute;bottom:40px;left:56px;right:56px;display:flex;justify-content:space-between;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">
  <div>Volume [12]</div><div>pp. 24</div><div>[Editor]</div>
</div>""")
    if variant == 4:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;right:0;height:30%;background:var(--mee-ink);display:flex;align-items:center;padding:0 56px;">
  <div style="color:var(--mee-bg);">
    <div style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:36px;">The [Newsletter]</div>
    <div style="font-size:10px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;margin-top:4px;">Issue [04] · [Month Year]</div>
  </div>
</div>
<div style="margin-top:36%;">
  <h1 style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:48px;line-height:1.1;margin:0;">[Hero piece headline arrives below the dark masthead]</h1>
  <div style="margin-top:28px;display:grid;grid-template-columns:1fr 1fr;gap:24px;font-size:13px;line-height:1.5;">
    <p style="margin:0;">[Column one of the standfirst wraps calmly across the lower half.]</p>
    <p style="margin:0;">[Column two picks up where column one left off and sets up the reader for the inside pages.]</p>
  </div>
</div>""")
    if variant == 5:
        return _wrap(p, f"""
<div style="display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--mee-ink);border-bottom:1px solid var(--mee-ink);padding:14px 0;">
  <div style="font-size:10px;letter-spacing:4px;text-transform:uppercase;">Vol [XII]</div>
  <div style="font-family:'Playfair Display',Georgia,serif;font-size:40px;font-style:italic;">[Newsletter]</div>
  <div style="font-size:10px;letter-spacing:4px;text-transform:uppercase;">[Date]</div>
</div>
<div style="margin-top:48px;display:grid;grid-template-columns:2fr 1fr;gap:32px;">
  <div>
    <div style="font-size:11px;letter-spacing:3px;color:var(--mee-accent);text-transform:uppercase;">Lead story</div>
    <h1 style="font-family:'Playfair Display',Georgia,serif;font-size:40px;line-height:1.2;margin:12px 0;">[A broadsheet-style lead headline]</h1>
    <p style="font-size:13px;line-height:1.5;color:var(--mee-muted);">[A deeper standfirst that uses two full sentences to introduce the piece and tee up the next page.]</p>
  </div>
  <div style="border-left:1px solid var(--mee-muted);padding-left:16px;">
    <div style="font-size:10px;letter-spacing:3px;color:var(--mee-accent);text-transform:uppercase;">Also inside</div>
    <div style="margin-top:12px;font-size:13px;line-height:1.5;">[Short teaser one.]</div>
    <div style="margin-top:10px;font-size:13px;line-height:1.5;">[Teaser two.]</div>
    <div style="margin-top:10px;font-size:13px;line-height:1.5;">[Teaser three.]</div>
  </div>
</div>""")
    if variant == 6:
        return _wrap(p, f"""
<div style="text-align:center;">
  <div style="font-size:9px;letter-spacing:7px;color:var(--mee-accent);text-transform:uppercase;">The Monthly Dispatch</div>
  <div style="font-family:'Playfair Display',Georgia,serif;font-size:72px;font-style:italic;line-height:1;margin-top:12px;">[Newsletter]</div>
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-muted);margin-top:4px;text-transform:uppercase;">Issue [04] · [Month Year] · pp. 24</div>
</div>
<svg aria-hidden="true" style="margin:40px auto;display:block;" width="200" height="30" viewBox="0 0 200 30">
  <path d="M0 15 L80 15 M120 15 L200 15" stroke="var(--mee-accent)" stroke-width="1.5"/>
  <circle cx="100" cy="15" r="6" fill="none" stroke="var(--mee-accent)" stroke-width="1.5"/>
</svg>
<div style="text-align:center;">
  <h1 style="font-family:'Playfair Display',Georgia,serif;font-size:40px;line-height:1.2;margin:0 24px;">[A hero piece headline over two lines]</h1>
  <p style="margin-top:24px;font-size:13px;color:var(--mee-muted);line-height:1.5;max-width:460px;margin-left:auto;margin-right:auto;">[Standfirst paragraph introducing the lead story.]</p>
</div>""")
    return _wrap(p, f"""
<div style="padding:0;">
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-muted);text-transform:uppercase;">[Publication] · Issue [04]</div>
  <div style="font-family:'Playfair Display',Georgia,serif;font-size:60px;font-style:italic;margin:20px 0;">The [Dispatch]</div>
  <div style="height:4px;background:var(--mee-ink);width:60%;"></div>
</div>
<h1 style="font-family:'Playfair Display',Georgia,serif;font-size:42px;line-height:1.2;margin:48px 0 20px 0;">[Lead piece headline anchors the lower page]</h1>
<p style="font-size:13px;line-height:1.5;color:var(--mee-muted);max-width:500px;">[One paragraph that invites the reader into the issue with calm sentences and a gentle rhythm.]</p>""")


def make_journal(variant: int, p: dict) -> str:
    """Journal — academic, kicker, volume, elegant serif."""
    if variant == 2:
        return _wrap(p, f"""
<div style="text-align:center;padding-top:60px;">
  <div style="font-size:10px;letter-spacing:7px;color:var(--mee-accent);text-transform:uppercase;">The Journal of [Subject]</div>
  <div style="height:1px;width:100px;background:var(--mee-ink);margin:16px auto;"></div>
  <div style="font-size:11px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">Volume [12] · Number [3] · [Season Year]</div>
</div>
<div style="margin-top:120px;text-align:center;">
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:40px;line-height:1.3;font-weight:400;margin:0 32px;">[Lead paper title set in a classic serif, running to two lines]</h1>
  <p style="margin-top:28px;font-style:italic;color:var(--mee-muted);font-size:14px;">[Author one] · [Author two] · [Author three]</p>
</div>
<div style="position:absolute;bottom:56px;left:56px;right:56px;text-align:center;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">Published by [Institution]</div>""")
    if variant == 3:
        return _wrap(p, f"""
<div style="border:1px solid var(--mee-ink);padding:40px;min-height:72vh;position:relative;">
  <div style="position:absolute;top:-10px;left:50%;transform:translateX(-50%);background:var(--mee-bg);padding:0 20px;font-size:10px;letter-spacing:5px;color:var(--mee-muted);text-transform:uppercase;">Volume [12] · [Year]</div>
  <div style="text-align:center;padding-top:40px;">
    <div style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:14px;letter-spacing:3px;color:var(--mee-accent);">The</div>
    <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:48px;font-weight:400;margin:12px 0;">[Quarterly]</h1>
    <div style="font-size:11px;letter-spacing:5px;color:var(--mee-muted);text-transform:uppercase;">of [subject]</div>
  </div>
  <div style="margin-top:80px;text-align:center;">
    <div style="height:1px;width:80px;background:var(--mee-accent);margin:0 auto 20px;"></div>
    <p style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:18px;line-height:1.5;margin:0 24px;">[A single-sentence pullquote drawn from the lead paper of this issue sits here as a teaser.]</p>
    <div style="height:1px;width:80px;background:var(--mee-accent);margin:20px auto 0;"></div>
  </div>
  <div style="position:absolute;bottom:28px;left:0;right:0;text-align:center;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">[Institution]</div>
</div>""")
    if variant == 4:
        return _wrap(p, f"""
<div style="padding-top:40px;">
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">[Journal Title]</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:300;font-size:52px;line-height:1.1;margin:12px 0;letter-spacing:-0.5px;">[A modern sans-serif journal cover]</h1>
  <div style="height:1px;background:var(--mee-ink);margin-top:28px;"></div>
  <div style="margin-top:14px;display:flex;justify-content:space-between;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">
    <div>Vol [12] · [03]</div><div>[Season Year]</div><div>ISSN [0000-0000]</div>
  </div>
</div>
<div style="margin-top:60px;display:grid;grid-template-columns:1fr 1fr;gap:16px;font-size:12px;line-height:1.5;">
  <div><div style="font-size:9px;color:var(--mee-accent);letter-spacing:3px;text-transform:uppercase;">In this issue</div><div style="margin-top:6px;">[Paper one · Author]</div><div>[Paper two · Author]</div><div>[Paper three · Author]</div></div>
  <div><div style="font-size:9px;color:var(--mee-accent);letter-spacing:3px;text-transform:uppercase;">Editorial</div><div style="margin-top:6px;">[Short editor's note running to two or three sentences.]</div></div>
</div>""")
    if variant == 5:
        return _wrap(p, f"""
<svg aria-hidden="true" style="position:absolute;top:40px;left:50%;transform:translateX(-50%);" width="60" height="60" viewBox="0 0 60 60">
  <circle cx="30" cy="30" r="26" fill="none" stroke="var(--mee-ink)" stroke-width="2"/>
  <text x="30" y="36" text-anchor="middle" font-family="serif" font-size="20" font-style="italic" fill="var(--mee-accent)">J</text>
</svg>
<div style="margin-top:140px;text-align:center;">
  <div style="font-size:11px;letter-spacing:5px;color:var(--mee-muted);text-transform:uppercase;">The Journal of [Discipline]</div>
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:36px;font-weight:400;line-height:1.3;margin:36px 32px;">[Lead title under a monogrammed roundel]</h1>
  <p style="font-style:italic;font-size:14px;color:var(--mee-muted);">[Lead author] · [co-author]</p>
  <div style="height:1px;width:120px;background:var(--mee-accent);margin:36px auto;"></div>
  <p style="font-size:10px;letter-spacing:5px;color:var(--mee-muted);text-transform:uppercase;">Volume [12] · Number [3] · [Season Year]</p>
</div>""")
    if variant == 6:
        return _wrap(p, f"""
<div style="position:absolute;top:0;left:0;bottom:0;width:36%;background:var(--mee-ink);display:flex;flex-direction:column;justify-content:space-between;padding:40px 24px;color:var(--mee-bg);">
  <div style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:28px;line-height:1;">The [Journal]</div>
  <div>
    <div style="font-size:9px;letter-spacing:3px;color:var(--mee-accent);text-transform:uppercase;margin-bottom:4px;">Volume</div>
    <div style="font-family:'EB Garamond',Georgia,serif;font-size:44px;line-height:1;">XII</div>
  </div>
  <div style="font-size:9px;letter-spacing:3px;color:var(--mee-accent);text-transform:uppercase;">[Institution Press]</div>
</div>
<div style="margin-left:calc(36% + 24px);padding-top:80px;">
  <div style="font-size:10px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">In this issue</div>
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:34px;font-weight:400;line-height:1.3;margin:20px 0;">[Lead paper title running across the right column, two or three lines of serif]</h1>
  <p style="font-style:italic;font-size:14px;color:var(--mee-muted);">[Lead author et al.]</p>
  <div style="margin-top:40px;height:1px;background:var(--mee-ink);"></div>
  <ul style="padding:0;list-style:none;margin-top:14px;font-size:12px;line-height:1.6;">
    <li>[Second paper title · Author]</li>
    <li>[Third paper title · Author]</li>
    <li>[Fourth paper title · Author]</li>
  </ul>
</div>""")
    return _wrap(p, f"""
<div style="text-align:center;padding-top:120px;">
  <div style="font-family:'EB Garamond',Georgia,serif;font-style:italic;font-size:14px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">The</div>
  <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:80px;line-height:1;font-weight:400;margin:12px 0;letter-spacing:1px;">[Journal]</h1>
  <div style="font-size:12px;letter-spacing:7px;color:var(--mee-muted);text-transform:uppercase;">of [Subject]</div>
  <div style="height:1px;width:120px;background:var(--mee-ink);margin:40px auto;"></div>
  <p style="font-size:11px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">Volume [12] · [Season Year]</p>
</div>""")


def make_pitch(variant: int, p: dict) -> str:
    """Pitch Deck — modern startup."""
    # All pitch variants invert palette for a dark page.
    inv = {"bg": p["ink"], "ink": p["bg"], "accent": p["accent"], "muted": p["muted"], "name": p["name"]}
    if variant == 2:
        return _wrap(inv, f"""
<div style="padding-top:40px;display:flex;justify-content:space-between;align-items:center;">
  <div style="display:flex;align-items:center;gap:10px;">
    <div style="width:28px;height:28px;background:var(--mee-accent);"></div>
    <span style="font-size:11px;letter-spacing:4px;color:var(--mee-accent);text-transform:uppercase;">[Company]</span>
  </div>
  <div style="font-size:10px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">Deck · [v2.1] · [Date]</div>
</div>
<div style="margin-top:140px;">
  <div style="font-size:12px;letter-spacing:7px;color:var(--mee-accent);text-transform:uppercase;">Series [A]</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:900;font-size:68px;line-height:0.95;margin:20px 0 20px 0;letter-spacing:-1px;">[A single-sentence pitch that fits on the hero.]</h1>
  <div style="height:4px;width:120px;background:var(--mee-accent);margin:40px 0;"></div>
  <p style="font-size:16px;color:var(--mee-muted);max-width:60%;line-height:1.5;">[One paragraph of standfirst that gives the market, the shape, and why now.]</p>
</div>""")
    if variant == 3:
        return _wrap(inv, f"""
<div style="position:absolute;top:0;left:0;right:0;bottom:0;background:radial-gradient(ellipse at bottom right,var(--mee-accent) 0%,transparent 50%);opacity:0.4;"></div>
<div style="position:relative;text-align:center;padding-top:160px;">
  <div style="width:72px;height:72px;background:var(--mee-accent);margin:0 auto;transform:rotate(45deg);"></div>
  <div style="margin-top:40px;font-size:12px;letter-spacing:7px;color:var(--mee-accent);text-transform:uppercase;">[Company]</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:900;font-size:72px;line-height:0.95;margin:20px 32px;">[Big one-liner.]</h1>
  <p style="margin-top:28px;font-size:14px;color:var(--mee-muted);">[Series A] · [Date]</p>
</div>""")
    if variant == 4:
        return _wrap(inv, f"""
<div style="padding-top:40px;">
  <div style="width:40px;height:40px;background:var(--mee-accent);"></div>
</div>
<h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:900;font-size:140px;line-height:0.9;margin:60px 0 0 0;letter-spacing:-6px;">[Word.]</h1>
<p style="margin-top:40px;font-size:20px;color:var(--mee-muted);max-width:60%;line-height:1.4;">[The company tagline in a smaller size. One or two sentences.]</p>
<div style="position:absolute;bottom:48px;left:56px;right:56px;display:flex;justify-content:space-between;font-size:10px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">
  <div>[Company]</div><div>Series [A]</div><div>[Date]</div>
</div>""")
    if variant == 5:
        return _wrap(inv, f"""
<div style="position:absolute;inset:0;background-image:linear-gradient(var(--mee-muted) 1px,transparent 1px),linear-gradient(90deg,var(--mee-muted) 1px,transparent 1px);background-size:40px 40px;opacity:0.15;"></div>
<div style="position:relative;padding-top:60px;">
  <div style="display:flex;align-items:center;gap:12px;">
    <div style="width:32px;height:32px;border:2px solid var(--mee-accent);"></div>
    <span style="font-size:11px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">[Company]</span>
  </div>
  <h1 style="font-family:'JetBrains Mono',monospace;font-size:48px;line-height:1.1;margin:120px 0 20px 0;max-width:80%;font-weight:700;">[The brutalist pitch hero with a monospace grid behind it.]</h1>
  <div style="height:2px;width:140px;background:var(--mee-accent);margin:28px 0;"></div>
  <p style="font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--mee-muted);">// [raise · $5M] · [market · $B] · [team · 7]</p>
</div>""")
    if variant == 6:
        return _wrap(inv, f"""
<div style="padding-top:40px;text-align:right;">
  <div style="font-size:11px;letter-spacing:5px;color:var(--mee-accent);text-transform:uppercase;">[Pitch] · [Series A]</div>
</div>
<div style="margin-top:160px;text-align:right;">
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:900;font-size:72px;line-height:0.95;margin:0;letter-spacing:-1.5px;">[A pitch<br/>headline<br/>aligned right.]</h1>
  <div style="margin-top:40px;height:4px;background:var(--mee-accent);margin-left:auto;width:40%;"></div>
  <p style="margin-top:20px;font-size:14px;color:var(--mee-muted);max-width:50%;margin-left:auto;line-height:1.5;">[Right-aligned standfirst anchoring the right edge of the page.]</p>
</div>""")
    return _wrap(inv, f"""
<div style="padding-top:120px;text-align:center;">
  <div style="font-size:12px;letter-spacing:8px;color:var(--mee-accent);text-transform:uppercase;">[Company]</div>
  <h1 style="font-family:'Inter',Helvetica,sans-serif;font-weight:200;font-size:84px;line-height:0.95;margin:40px 0;letter-spacing:-3px;">[Pitch<br/>headline.]</h1>
  <div style="height:1px;width:60px;background:var(--mee-accent);margin:40px auto;"></div>
  <p style="font-size:14px;color:var(--mee-muted);">[Date] · Series [A] · [$X M]</p>
</div>""")


COVER_THEMES = {
    "book":        {"slot_start": 1,  "fn": make_book,       "label": "Book"},
    "report":      {"slot_start": 8,  "fn": make_report,     "label": "Report"},
    "thesis":      {"slot_start": 15, "fn": make_thesis,     "label": "Thesis"},
    "proposal":    {"slot_start": 22, "fn": make_proposal,   "label": "Proposal"},
    "newsletter":  {"slot_start": 29, "fn": make_newsletter, "label": "Newsletter"},
    "journal":     {"slot_start": 36, "fn": make_journal,    "label": "Journal"},
    "pitch":       {"slot_start": 43, "fn": make_pitch,      "label": "Pitch Deck"},
}


# ======================================================================
# MONOGRAM THEMES — 7 variants per theme (variants 2-8)
# ======================================================================

def _svg_mono(w: int, h: int, inner: str) -> str:
    """Just the common SVG prelude."""
    return (
        f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' "
        f"viewBox='0 0 {w} {h}'>{inner}</svg>"
    )


def make_quill(variant: int, p: dict) -> str:
    """Quill — single-line swirl motif."""
    a, m = p["accent"], p["muted"]
    if variant == 2:
        s = _svg_mono(80, 80, f"<path d='M10 60 Q 30 10, 60 30 T 70 70' stroke='{a}' stroke-width='1' fill='none' opacity='0.45'/>")
        return _mono_wrap(p, s, "Quill · sparse")
    if variant == 3:
        s = _svg_mono(60, 60, f"<path d='M10 50 Q 30 10, 50 50' stroke='{a}' stroke-width='1.2' fill='none' opacity='0.5'/><circle cx='30' cy='30' r='2' fill='{a}' opacity='0.5'/>")
        return _mono_wrap(p, s, "Quill · dense")
    if variant == 4:
        s = _svg_mono(100, 100, f"<path d='M20 80 Q 50 20, 80 80' stroke='{m}' stroke-width='1.5' fill='none' opacity='0.4'/><path d='M30 70 Q 50 30, 70 70' stroke='{a}' stroke-width='1' fill='none' opacity='0.5'/>")
        return _mono_wrap(p, s, "Quill · nested")
    if variant == 5:
        s = _svg_mono(120, 60, f"<path d='M10 30 Q 30 10, 50 30 Q 70 50, 90 30 Q 110 10, 120 30' stroke='{a}' stroke-width='1' fill='none' opacity='0.5'/>")
        return _mono_wrap(p, s, "Quill · wave")
    if variant == 6:
        s = _svg_mono(70, 70, f"<path d='M35 10 L35 60 M20 25 Q 35 35, 50 25' stroke='{m}' stroke-width='1' fill='none' opacity='0.5'/><circle cx='35' cy='60' r='3' fill='{a}' opacity='0.5'/>")
        return _mono_wrap(p, s, "Quill · ink")
    if variant == 7:
        s = _svg_mono(90, 90, f"<path d='M15 75 Q 45 15, 75 75' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.5'/><path d='M20 70 Q 45 25, 70 70' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.4'/><path d='M25 65 Q 45 35, 65 65' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.3'/>")
        return _mono_wrap(p, s, "Quill · fan")
    s = _svg_mono(80, 80, f"<path d='M10 70 Q 40 10, 70 70 Q 50 40, 30 70' stroke='{a}' stroke-width='1' fill='none' opacity='0.5'/>")
    return _mono_wrap(p, s, "Quill · loop")


def make_swoosh(variant: int, p: dict) -> str:
    """Swoosh — ribbony curves."""
    a, m = p["accent"], p["muted"]
    if variant == 2:
        s = _svg_mono(80, 60, f"<path d='M0 30 Q 20 0, 40 30 T 80 30' stroke='{a}' stroke-width='1.5' fill='none' opacity='0.45'/>")
        return _mono_wrap(p, s, "Swoosh · wave")
    if variant == 3:
        s = _svg_mono(120, 80, f"<path d='M0 40 Q 30 10, 60 40 T 120 40' stroke='{m}' stroke-width='1' fill='none' opacity='0.45'/><path d='M0 55 Q 30 25, 60 55 T 120 55' stroke='{a}' stroke-width='1' fill='none' opacity='0.35'/>")
        return _mono_wrap(p, s, "Swoosh · double")
    if variant == 4:
        s = _svg_mono(80, 80, f"<path d='M0 60 Q 40 10, 80 60' stroke='{a}' stroke-width='1.5' fill='none' opacity='0.4'/><circle cx='40' cy='40' r='3' fill='{m}' opacity='0.5'/>")
        return _mono_wrap(p, s, "Swoosh · dotted")
    if variant == 5:
        s = _svg_mono(140, 70, f"<path d='M0 50 Q 70 0, 140 50 M0 50 Q 70 100, 140 50' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.4'/>")
        return _mono_wrap(p, s, "Swoosh · figure 8")
    if variant == 6:
        s = _svg_mono(60, 60, f"<path d='M5 30 Q 20 5, 55 30' stroke='{a}' stroke-width='1' fill='none' opacity='0.5'/><path d='M5 45 Q 20 20, 55 45' stroke='{m}' stroke-width='0.6' fill='none' opacity='0.4'/>")
        return _mono_wrap(p, s, "Swoosh · stacked")
    if variant == 7:
        s = _svg_mono(100, 100, f"<path d='M10 50 Q 50 10, 90 50 Q 50 90, 10 50 Z' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.4'/>")
        return _mono_wrap(p, s, "Swoosh · eye")
    s = _svg_mono(80, 40, f"<path d='M0 20 Q 20 5, 40 20 T 80 20' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.5'/>")
    return _mono_wrap(p, s, "Swoosh · minimal")


def make_ribbon(variant: int, p: dict) -> str:
    """Ribbon — vertical undulations."""
    a, m = p["accent"], p["muted"]
    if variant == 2:
        s = _svg_mono(40, 100, f"<path d='M20 0 Q 0 25, 20 50 Q 40 75, 20 100' stroke='{a}' stroke-width='1.2' fill='none' opacity='0.5'/>")
        return _mono_wrap(p, s, "Ribbon · vertical")
    if variant == 3:
        s = _svg_mono(60, 80, f"<path d='M15 0 Q 0 20, 15 40 Q 30 60, 15 80' stroke='{a}' stroke-width='1' fill='none' opacity='0.45'/><path d='M45 0 Q 60 20, 45 40 Q 30 60, 45 80' stroke='{m}' stroke-width='1' fill='none' opacity='0.4'/>")
        return _mono_wrap(p, s, "Ribbon · twin")
    if variant == 4:
        s = _svg_mono(80, 80, f"<path d='M0 40 Q 20 20, 40 40 Q 60 60, 80 40' stroke='{a}' stroke-width='1.2' fill='none' opacity='0.5'/>")
        return _mono_wrap(p, s, "Ribbon · horizontal")
    if variant == 5:
        s = _svg_mono(40, 60, f"<path d='M20 0 L20 60 M10 15 Q 20 25, 30 15 M10 45 Q 20 35, 30 45' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.5'/>")
        return _mono_wrap(p, s, "Ribbon · bowed")
    if variant == 6:
        s = _svg_mono(100, 100, f"<path d='M50 0 Q 20 50, 50 100 M50 0 Q 80 50, 50 100' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.4'/>")
        return _mono_wrap(p, s, "Ribbon · leaf")
    if variant == 7:
        s = _svg_mono(60, 60, f"<path d='M10 30 L50 30 M20 20 L40 40 M20 40 L40 20' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.45'/>")
        return _mono_wrap(p, s, "Ribbon · knot")
    s = _svg_mono(30, 90, f"<path d='M15 0 Q 5 30, 15 45 Q 25 60, 15 90' stroke='{a}' stroke-width='1' fill='none' opacity='0.5'/>")
    return _mono_wrap(p, s, "Ribbon · narrow")


def make_deco(variant: int, p: dict) -> str:
    """Deco — Art-Deco fans and geometry."""
    a, m = p["accent"], p["muted"]
    if variant == 2:
        s = _svg_mono(80, 60, f"<path d='M0 60 L40 10 L80 60' stroke='{a}' stroke-width='1' fill='none' opacity='0.5'/><path d='M15 60 L40 25 L65 60' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.4'/>")
        return _mono_wrap(p, s, "Deco · fans")
    if variant == 3:
        s = _svg_mono(80, 80, f"<circle cx='40' cy='40' r='30' fill='none' stroke='{a}' stroke-width='1' opacity='0.5'/><circle cx='40' cy='40' r='20' fill='none' stroke='{a}' stroke-width='0.8' opacity='0.4'/><circle cx='40' cy='40' r='10' fill='none' stroke='{m}' stroke-width='0.6' opacity='0.5'/>")
        return _mono_wrap(p, s, "Deco · rings")
    if variant == 4:
        s = _svg_mono(80, 80, f"<path d='M40 10 L70 40 L40 70 L10 40 Z' stroke='{a}' stroke-width='1' fill='none' opacity='0.5'/><circle cx='40' cy='40' r='5' fill='{m}' opacity='0.5'/>")
        return _mono_wrap(p, s, "Deco · diamond")
    if variant == 5:
        s = _svg_mono(100, 100, f"<path d='M50 10 L50 90 M10 50 L90 50 M20 20 L80 80 M20 80 L80 20' stroke='{a}' stroke-width='0.6' opacity='0.4'/><circle cx='50' cy='50' r='8' fill='none' stroke='{a}' stroke-width='1' opacity='0.5'/>")
        return _mono_wrap(p, s, "Deco · sunburst")
    if variant == 6:
        s = _svg_mono(60, 60, f"<path d='M10 50 L30 20 L50 50 Z' fill='none' stroke='{a}' stroke-width='1' opacity='0.5'/><path d='M15 50 L30 30 L45 50 Z' fill='none' stroke='{a}' stroke-width='0.8' opacity='0.4'/>")
        return _mono_wrap(p, s, "Deco · pyramids")
    if variant == 7:
        s = _svg_mono(80, 100, f"<path d='M30 10 L50 10 L50 50 L70 50 L50 90 L30 90 L30 50 L10 50 Z' stroke='{a}' stroke-width='0.8' fill='none' opacity='0.45'/>")
        return _mono_wrap(p, s, "Deco · bolt")
    s = _svg_mono(100, 100, f"<circle cx='50' cy='50' r='40' fill='none' stroke='{a}' stroke-width='0.8' opacity='0.4'/><path d='M50 10 L50 90 M10 50 L90 50' stroke='{a}' stroke-width='0.6' opacity='0.3'/><circle cx='50' cy='50' r='3' fill='{a}' opacity='0.5'/>")
    return _mono_wrap(p, s, "Deco · compass")


def make_botanical(variant: int, p: dict) -> str:
    """Botanical — leafy curls and sprigs."""
    a, m = p["accent"], p["muted"]
    if variant == 2:
        s = _svg_mono(80, 100, f"<path d='M40 10 Q 30 50, 40 90' stroke='{m}' stroke-width='1' fill='none' opacity='0.5'/><ellipse cx='30' cy='30' rx='8' ry='3' fill='{a}' opacity='0.4' transform='rotate(-30 30 30)'/><ellipse cx='50' cy='50' rx='8' ry='3' fill='{a}' opacity='0.4' transform='rotate(30 50 50)'/><ellipse cx='30' cy='70' rx='8' ry='3' fill='{a}' opacity='0.4' transform='rotate(-30 30 70)'/>")
        return _mono_wrap(p, s, "Botanical · sprig")
    if variant == 3:
        s = _svg_mono(100, 60, f"<path d='M10 50 Q 50 10, 90 50' stroke='{m}' stroke-width='1' fill='none' opacity='0.5'/><circle cx='30' cy='30' r='4' fill='{a}' opacity='0.5'/><circle cx='50' cy='22' r='5' fill='{a}' opacity='0.5'/><circle cx='70' cy='30' r='4' fill='{a}' opacity='0.5'/>")
        return _mono_wrap(p, s, "Botanical · garland")
    if variant == 4:
        s = _svg_mono(80, 80, f"<path d='M40 70 Q 20 50, 40 30 Q 60 50, 40 70 Z' fill='{a}' opacity='0.35'/><circle cx='40' cy='15' r='3' fill='{m}' opacity='0.5'/>")
        return _mono_wrap(p, s, "Botanical · leaf")
    if variant == 5:
        s = _svg_mono(100, 100, f"<path d='M50 90 L50 20 M30 70 L50 50 M70 70 L50 50 M30 50 L50 30 M70 50 L50 30' stroke='{m}' stroke-width='0.8' fill='none' opacity='0.5'/>")
        return _mono_wrap(p, s, "Botanical · fern")
    if variant == 6:
        s = _svg_mono(120, 80, f"<path d='M60 70 Q 30 50, 20 20 M60 70 Q 90 50, 100 20' stroke='{m}' stroke-width='1' fill='none' opacity='0.5'/><ellipse cx='30' cy='30' rx='4' ry='2' fill='{a}' opacity='0.5'/><ellipse cx='90' cy='30' rx='4' ry='2' fill='{a}' opacity='0.5'/>")
        return _mono_wrap(p, s, "Botanical · arch")
    if variant == 7:
        s = _svg_mono(80, 80, f"<circle cx='40' cy='40' r='10' fill='{a}' opacity='0.35'/><circle cx='25' cy='30' r='6' fill='{m}' opacity='0.4'/><circle cx='55' cy='30' r='6' fill='{m}' opacity='0.4'/><circle cx='25' cy='50' r='6' fill='{m}' opacity='0.4'/><circle cx='55' cy='50' r='6' fill='{m}' opacity='0.4'/>")
        return _mono_wrap(p, s, "Botanical · flowers")
    s = _svg_mono(100, 60, f"<path d='M5 30 Q 25 10, 50 30 Q 75 50, 95 30' stroke='{m}' stroke-width='0.8' fill='none' opacity='0.4'/><ellipse cx='25' cy='20' rx='5' ry='2' fill='{a}' opacity='0.5' transform='rotate(-20 25 20)'/><ellipse cx='75' cy='40' rx='5' ry='2' fill='{a}' opacity='0.5' transform='rotate(20 75 40)'/>")
    return _mono_wrap(p, s, "Botanical · vine")


MONOGRAM_THEMES = {
    # Order per user request (Oct 2026 M5 close-out):
    # Botanical, Deco, Quill, Ribbon, Swoosh.
    "botanical":  {"slot_start": 1,  "fn": make_botanical, "label": "Botanical"},
    "deco":       {"slot_start": 9,  "fn": make_deco,      "label": "Deco"},
    "quill":      {"slot_start": 17, "fn": make_quill,     "label": "Quill"},
    "ribbon":     {"slot_start": 25, "fn": make_ribbon,    "label": "Ribbon"},
    "swoosh":     {"slot_start": 33, "fn": make_swoosh,    "label": "Swoosh"},
}


# ======================================================================
# Slot generation
# ======================================================================

def _build_cover_slots() -> list[dict[str, Any]]:
    """Build 42 cover variants (6 per theme, variant 2-7).

    Each theme gets a UNIQUE palette ordering (a cyclic shift of the
    master palette list) so that the same slot across themes doesn't
    repeat palettes. Example: Book v4 → Oxblood, Report v4 → Cobalt,
    Thesis v4 → Ink & Fire — three different looks in the same slot.
    Pitch Deck gets a bespoke order so it doesn't clone Book's."""
    # Palette index references (into PALETTES):
    #   0 Ink & Fire · 1 Cobalt & Mustard · 2 Oxblood & Rose
    #   3 Emerald & Brass · 4 Chalk & Magma · 5 Peacock & Coral
    #
    # Row = theme, column = variant index (0 ↔ v2, 5 ↔ v7).
    THEME_PALETTE_ORDER: dict[str, list[int]] = {
        "book":       [0, 1, 2, 3, 4, 5],
        "report":     [5, 0, 1, 2, 3, 4],
        "thesis":     [4, 5, 0, 1, 2, 3],
        "proposal":   [3, 4, 5, 0, 1, 2],
        "newsletter": [2, 3, 4, 5, 0, 1],
        "journal":    [1, 2, 3, 4, 5, 0],
        "pitch":      [0, 3, 1, 5, 2, 4],
    }
    # Tier allocation matrix.
    #
    # Variants 2-6 roll out across tiers in lock-step:
    #   v2 → Author · v3 → Studio · v4 → Carpet
    #   v5 → Extant (V5, reserved) · v6 → Terra (V6, reserved)
    #
    # Variant 7 is the "extra" bonus cover. Each group's v7 is placed in
    # a tier of the user's choosing to pack a seventh unique cover into
    # that tier's lineup. Two of the extras (Proposal, Report) go into
    # the reserved V5/V6 tiers.
    TIER_FOR_V2_TO_V6: dict[int, str] = {
        2: "author",
        3: "studio",
        4: "carpet",
        5: "extant",
        6: "terra",
    }
    V7_TIER_FOR_THEME: dict[str, str] = {
        "book":       "blueprint",  # extra Book → Blueprint
        "thesis":     "blueprint",  # extra Thesis → Blueprint
        "journal":    "author",     # extra Journal → Author
        "pitch":      "studio",     # extra Pitch Deck → Studio
        "newsletter": "carpet",     # extra Newsletter → Carpet
        "proposal":   "extant",     # extra Proposal → Extant (reserved)
        "report":     "terra",      # extra Report → Terra (reserved)
    }
    # Reserved tiers that have NOT shipped yet — their covers stay flagged
    # `pending_design=True` so the live `/api/templates` endpoint filters
    # them out, while still being discoverable via `/api/templates/gallery`
    # for internal review.
    RESERVED_TIERS = {"extant", "terra"}

    out: list[dict[str, Any]] = []
    global _SIG_THEME_IDX, _SIG_PALETTE_IDX
    for theme_idx, (theme_key, cfg) in enumerate(COVER_THEMES.items()):
        order = THEME_PALETTE_ORDER.get(theme_key, [0, 1, 2, 3, 4, 5])
        for variant in range(2, 8):  # 2..7
            slot = cfg["slot_start"] + (variant - 1)  # original is slot_start
            palette_idx = order[variant - 2]
            palette = PALETTES[palette_idx]
            # Thread per-slot generation state into `_wrap()` so each
            # cover's signature is chosen uniquely for its (theme, palette).
            _SIG_THEME_IDX = theme_idx
            _SIG_PALETTE_IDX = palette_idx
            html = cfg["fn"](variant, palette)
            tier = (
                V7_TIER_FOR_THEME.get(theme_key, "carpet")
                if variant == 7
                else TIER_FOR_V2_TO_V6[variant]
            )
            is_reserved = tier in RESERVED_TIERS
            out.append({
                "id": f"cover_{theme_key}_v{variant}",
                "name": f"{cfg['label']} · v{variant}",
                "category": "Covers",
                "min_tier": tier,
                "icon": "image",
                "description": f"{cfg['label']} variant {variant} · {palette['name']}",
                "html": html,
                "type": "cover",
                "slot": slot,
                # Reserved tiers (V5/V6) stay hidden from the live catalog
                # until those tiers ship. Everything else goes live.
                "pending_design": is_reserved,
                "theme": theme_key,
                "variant": variant,
                "palette": palette["name"],
                "orientation": "portrait",
            })
    return out


def _build_monogram_slots() -> list[dict[str, Any]]:
    """Build 35 monogram variants (7 per theme, variant 2-8).

    Each theme gets a unique palette ordering (stride-2 cyclic shift)
    so no monogram slot repeats a palette across themes. With 5 themes
    and 7 palettes every column lands on 5 distinct palettes."""
    # Row = theme, column = variant index (0 ↔ v2, 6 ↔ v8).
    MONO_PALETTE_ORDER: dict[str, list[int]] = {
        "quill":     [0, 1, 2, 3, 4, 5, 6],
        "swoosh":    [2, 3, 4, 5, 6, 0, 1],
        "ribbon":    [4, 5, 6, 0, 1, 2, 3],
        "deco":      [6, 0, 1, 2, 3, 4, 5],
        "botanical": [1, 2, 3, 4, 5, 6, 0],
    }
    out: list[dict[str, Any]] = []
    # Monogram tier matrix (Oct 2026 user allocation):
    #   v1 → Blueprint (hand-authored originals in cover_templates_data.py)
    #   v2 → Author · v3 → Studio · v4 → Carpet
    #   v5, v6, v7 → Extant (V5, reserved — 3 slots per theme)
    #   v8        → Terra  (V6, reserved — 1 slot per theme)
    MONO_TIER_FOR_VARIANT: dict[int, str] = {
        2: "author",
        3: "studio",
        4: "carpet",
        5: "extant",
        6: "extant",
        7: "extant",
        8: "terra",
    }
    MONO_RESERVED_TIERS = {"extant", "terra"}
    for theme_key, cfg in MONOGRAM_THEMES.items():
        order = MONO_PALETTE_ORDER.get(theme_key, [0, 1, 2, 3, 4, 5, 6])
        for variant in range(2, 9):  # 2..8
            slot = cfg["slot_start"] + (variant - 1)
            palette = MONO_PALETTES[order[variant - 2]]
            html = cfg["fn"](variant, palette)
            tier = MONO_TIER_FOR_VARIANT[variant]
            is_reserved = tier in MONO_RESERVED_TIERS
            out.append({
                "id": f"monogram_{theme_key}_v{variant}",
                "name": f"Monogram · {cfg['label']} v{variant}",
                "category": "Covers",
                "min_tier": tier,
                "icon": "image",
                "description": f"{cfg['label']} monogram variant {variant} · {palette['name']}",
                "html": html,
                "type": "monogram_paper",
                "slot": slot,
                "pending_design": is_reserved,
                "theme": theme_key,
                "variant": variant,
                "palette": palette["name"],
                "orientation": "portrait",
            })
    return out


GENERATED_COVER_SLOTS = _build_cover_slots()
GENERATED_MONOGRAM_SLOTS = _build_monogram_slots()


# Theme-and-slot assignment for the hand-crafted originals so the
# gallery can group them with their generated variants. Consumed by
# `templates_data.py` during catalog assembly.
#
# cover_resume stays off-grid (standalone, no slot or theme).
ORIGINAL_METADATA = {
    "cover_book":        {"theme": "book",       "variant": 1, "slot": 1},
    "cover_report":      {"theme": "report",     "variant": 1, "slot": 8},
    "cover_thesis":      {"theme": "thesis",     "variant": 1, "slot": 15},
    "cover_proposal":    {"theme": "proposal",   "variant": 1, "slot": 22},
    "cover_newsletter":  {"theme": "newsletter", "variant": 1, "slot": 29},
    "cover_journal":     {"theme": "journal",    "variant": 1, "slot": 36},
    "cover_pitch":       {"theme": "pitch",      "variant": 1, "slot": 43},
    "monogram_botanical":  {"theme": "botanical", "variant": 1, "slot": 1},
    "monogram_deco":       {"theme": "deco",      "variant": 1, "slot": 9},
    "monogram_quill":      {"theme": "quill",     "variant": 1, "slot": 17},
    "monogram_ribbon":     {"theme": "ribbon",    "variant": 1, "slot": 25},
    "monogram_swoosh":     {"theme": "swoosh",    "variant": 1, "slot": 33},
}
