"""Procedurally generated placeholder COVERS and MONOGRAMS (M2).

These are the "roadmap slots" that fill out the 7×7 Preview Gallery
in Settings. Every slot is created with `pending_design: True` and
`min_tier: None` so standard template endpoints HIDE them until the
product owner designates each slot's tier (M5).

Design rationale
================
* We use **archetypes × variants** so each row/column visually
  belongs to a family. That makes the 7×7 grid read as a planned
  catalog, not a random bag of designs.
* Covers: 8 archetypes × colour-and-layout variants → 42 unique
  slots.
* Monograms: 7 archetypes × colour variants → 35 unique slots.
* Each entry carries the same shape as the hand-crafted entries
  in `cover_templates_data.py` (id, name, html, min_tier, type,
  slot, pending_design, category) so downstream filters only need
  to check `pending_design`.

Owner designates tiers in M5 — these entries just reserve the slots.
"""

from typing import Any


# ----------------------------------------------------------------------
# Cover archetypes
# ----------------------------------------------------------------------
#
# Each archetype returns an HTML string given a palette dict. We keep
# the function signatures identical so the slot generator can call any
# archetype uniformly.
#
# Palette keys are the same `--mee-*` custom properties the Cover
# Studio already understands (see cover_templates_data.py). That means
# the generated slots inherit "Cover Studio can restyle the whole page
# with one tap" for free.
#
# Palettes
PALETTES = [
    {"name": "Navy & Gold",     "bg": "#F9F5EC", "ink": "#1B2A41", "accent": "#C9A227", "muted": "#B8A77C"},
    {"name": "Burgundy & Cream","bg": "#F5EFE8", "ink": "#5A1F2B", "accent": "#C47F6A", "muted": "#C8B6A3"},
    {"name": "Forest & Beige",  "bg": "#F3EFE4", "ink": "#1F3B2E", "accent": "#8CA86E", "muted": "#B6A98A"},
    {"name": "Slate & Copper",  "bg": "#EEEBE6", "ink": "#2E3440", "accent": "#B36B3A", "muted": "#A8A29C"},
    {"name": "Rose & Charcoal", "bg": "#F7EFEE", "ink": "#2B2B2B", "accent": "#C98A96", "muted": "#B9ADAC"},
    {"name": "Teal & Ivory",    "bg": "#F1F0EC", "ink": "#1F4D4A", "accent": "#D6B65B", "muted": "#9FB7B4"},
]


def _theme_vars(p: dict) -> str:
    """Build the `--mee-*` custom-property block used by Cover Studio."""
    return (
        f"--mee-bg:{p['bg']};"
        f"--mee-ink:{p['ink']};"
        f"--mee-accent:{p['accent']};"
        f"--mee-muted:{p['muted']};"
        f"color:var(--mee-ink);background:var(--mee-bg);"
    )


def _cover_wrap(theme_vars: str, body_html: str) -> str:
    return (
        '<section class="mee-cover" style="'
        + theme_vars
        + 'padding:56px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;">'
        + body_html
        + "</section>"
    )


# --- 8 cover archetypes --------------------------------------------------


def arch_classic_bordered(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<div style="border:6px double var(--mee-accent);padding:48px;min-height:72vh;display:flex;flex-direction:column;justify-content:space-between;">
  <div style="text-align:center;letter-spacing:4px;font-size:14px;color:var(--mee-accent);text-transform:uppercase;">— {p['name']} —</div>
  <div style="text-align:center;">
    <div style="font-family:'Playfair Display',Georgia,serif;font-size:52px;line-height:1.1;letter-spacing:2px;margin-bottom:18px;">{title}</div>
    <div style="height:1px;width:120px;background:var(--mee-accent);margin:14px auto;"></div>
    <div style="font-size:16px;letter-spacing:3px;text-transform:uppercase;color:var(--mee-muted);">{subtitle}</div>
  </div>
  <div style="text-align:center;font-size:12px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">[Author]</div>
</div>""",
    )


def arch_minimal_rule(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<div style="padding-top:120px;">
  <div style="font-size:11px;letter-spacing:6px;text-transform:uppercase;color:var(--mee-muted);">{subtitle}</div>
  <div style="height:1px;width:60px;background:var(--mee-ink);margin:20px 0;"></div>
  <div style="font-family:'Inter',Helvetica,sans-serif;font-weight:200;font-size:72px;line-height:1.05;letter-spacing:-1px;">{title}</div>
  <div style="margin-top:72px;font-size:11px;letter-spacing:4px;color:var(--mee-accent);text-transform:uppercase;">[Author]</div>
</div>""",
    )


def arch_deco_geometric(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<svg aria-hidden="true" style="position:absolute;top:40px;left:50%;transform:translateX(-50%);" width="160" height="80" viewBox="0 0 160 80">
  <polygon points="80,10 150,70 10,70" fill="none" stroke="var(--mee-accent)" stroke-width="2"/>
  <polygon points="80,25 130,65 30,65" fill="none" stroke="var(--mee-accent)" stroke-width="1.5"/>
  <circle cx="80" cy="45" r="6" fill="var(--mee-accent)"/>
</svg>
<div style="text-align:center;margin-top:220px;">
  <div style="font-family:'Playfair Display',Georgia,serif;font-size:46px;letter-spacing:6px;text-transform:uppercase;">{title}</div>
  <div style="height:2px;width:200px;background:var(--mee-accent);margin:24px auto;"></div>
  <div style="font-size:14px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">{subtitle}</div>
</div>
<svg aria-hidden="true" style="position:absolute;bottom:40px;left:50%;transform:translateX(-50%) rotate(180deg);" width="160" height="80" viewBox="0 0 160 80">
  <polygon points="80,10 150,70 10,70" fill="none" stroke="var(--mee-accent)" stroke-width="2"/>
  <circle cx="80" cy="45" r="6" fill="var(--mee-accent)"/>
</svg>""",
    )


def arch_botanical_corner(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<svg aria-hidden="true" style="position:absolute;top:-40px;left:-40px;width:260px;height:260px;opacity:0.22;" viewBox="0 0 260 260">
  <path d="M30 30 C 90 90, 120 60, 170 100 C 220 140, 200 190, 230 230" stroke="var(--mee-muted)" stroke-width="3" fill="none"/>
  <ellipse cx="100" cy="80" rx="22" ry="8" fill="var(--mee-muted)" transform="rotate(-32 100 80)"/>
  <ellipse cx="150" cy="110" rx="26" ry="9" fill="var(--mee-muted)" transform="rotate(28 150 110)"/>
  <ellipse cx="80" cy="140" rx="24" ry="8" fill="var(--mee-muted)" transform="rotate(10 80 140)"/>
</svg>
<div style="text-align:center;margin-top:260px;">
  <div style="font-family:'Cormorant Garamond',Georgia,serif;font-size:52px;line-height:1.15;">{title}</div>
  <div style="height:1px;width:80px;background:var(--mee-accent);margin:22px auto;"></div>
  <div style="font-size:14px;letter-spacing:3px;color:var(--mee-muted);text-transform:uppercase;">{subtitle}</div>
</div>
<svg aria-hidden="true" style="position:absolute;bottom:-40px;right:-40px;width:260px;height:260px;opacity:0.22;transform:rotate(180deg);" viewBox="0 0 260 260">
  <path d="M30 30 C 90 90, 120 60, 170 100 C 220 140, 200 190, 230 230" stroke="var(--mee-muted)" stroke-width="3" fill="none"/>
</svg>""",
    )


def arch_block_header(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<div style="position:absolute;top:0;left:0;right:0;height:38%;background:var(--mee-ink);display:flex;align-items:center;justify-content:center;color:var(--mee-bg);">
  <div style="text-align:center;">
    <div style="font-size:11px;letter-spacing:6px;text-transform:uppercase;color:var(--mee-accent);">{subtitle}</div>
    <div style="font-family:'Fraunces',Georgia,serif;font-size:54px;line-height:1.05;margin-top:12px;">{title}</div>
  </div>
</div>
<div style="margin-top:46%;padding:0 20px;text-align:center;">
  <div style="font-size:14px;letter-spacing:4px;color:var(--mee-muted);text-transform:uppercase;">[Author]</div>
  <div style="height:1px;width:80px;background:var(--mee-accent);margin:18px auto;"></div>
  <div style="font-size:12px;color:var(--mee-muted);letter-spacing:2px;">[Volume · Edition]</div>
</div>""",
    )


def arch_vintage_typographic(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<div style="text-align:center;margin-top:120px;">
  <div style="font-size:28px;letter-spacing:12px;color:var(--mee-accent);">❦</div>
  <div style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:22px;letter-spacing:4px;color:var(--mee-muted);margin:16px 0;text-transform:uppercase;">{subtitle}</div>
  <div style="font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:58px;line-height:1.05;text-transform:uppercase;letter-spacing:3px;">{title}</div>
  <div style="height:2px;width:40%;background:var(--mee-ink);margin:40px auto;"></div>
  <div style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:18px;color:var(--mee-muted);">by [Author]</div>
  <div style="margin-top:80px;font-size:24px;color:var(--mee-accent);">❦ · ❦ · ❦</div>
</div>""",
    )


def arch_tech_grid(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<div style="position:absolute;inset:0;background-image:linear-gradient(var(--mee-muted) 1px, transparent 1px),linear-gradient(90deg, var(--mee-muted) 1px, transparent 1px);background-size:24px 24px;opacity:0.18;"></div>
<div style="position:relative;margin-top:140px;padding:0 10px;">
  <div style="font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--mee-accent);letter-spacing:2px;">// {subtitle}</div>
  <div style="font-family:'JetBrains Mono',monospace;font-size:48px;line-height:1.1;margin-top:16px;font-weight:700;">{title}</div>
  <div style="height:1px;width:140px;background:var(--mee-accent);margin:36px 0;"></div>
  <div style="font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--mee-muted);">[author] · [date] · [version]</div>
</div>""",
    )


def arch_watercolor_wash(p: dict, title: str, subtitle: str) -> str:
    return _cover_wrap(
        _theme_vars(p),
        f"""
<div style="position:absolute;top:-80px;right:-80px;width:380px;height:380px;background:radial-gradient(circle,var(--mee-accent) 0%,transparent 70%);opacity:0.35;filter:blur(32px);"></div>
<div style="position:absolute;bottom:-80px;left:-80px;width:320px;height:320px;background:radial-gradient(circle,var(--mee-muted) 0%,transparent 70%);opacity:0.45;filter:blur(28px);"></div>
<div style="position:relative;text-align:center;margin-top:200px;">
  <div style="font-size:12px;letter-spacing:5px;text-transform:uppercase;color:var(--mee-muted);">{subtitle}</div>
  <div style="font-family:'Cormorant Garamond',Georgia,serif;font-weight:300;font-size:64px;line-height:1.05;margin-top:20px;letter-spacing:1px;">{title}</div>
  <div style="margin-top:40px;font-size:14px;color:var(--mee-ink);letter-spacing:3px;text-transform:uppercase;">[Author]</div>
</div>""",
    )


COVER_ARCHETYPES = [
    ("classic",   "Classic Bordered",      arch_classic_bordered),
    ("minimal",   "Minimal Rule",          arch_minimal_rule),
    ("deco",      "Deco Geometric",        arch_deco_geometric),
    ("botanical", "Botanical Corner",      arch_botanical_corner),
    ("block",     "Block Header",          arch_block_header),
    ("vintage",   "Vintage Typographic",   arch_vintage_typographic),
    ("tech",      "Tech Grid",             arch_tech_grid),
    ("watercolor","Watercolor Wash",       arch_watercolor_wash),
]


# ----------------------------------------------------------------------
# Monogram archetypes — SVG background motifs tiled by CSS
# ----------------------------------------------------------------------

def _monogram_wrap(theme_vars: str, pattern_svg: str) -> str:
    return (
        '<section class="mee-cover mee-monogram" style="'
        + theme_vars
        + "padding:56px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;"
        + "background-image:url('data:image/svg+xml;utf8,"
        + pattern_svg.replace('"', "'").replace("#", "%23").replace("<", "%3C").replace(">", "%3E").replace(" ", "%20")
        + "');background-repeat:repeat;\">"
        + "<div style=\"color:var(--mee-muted);font-size:11px;letter-spacing:3px;text-transform:uppercase;text-align:center;position:absolute;bottom:24px;left:0;right:0;\">— Monogram paper —</div>"
        + "</section>"
    )


def mon_dots(p: dict) -> str:
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><circle cx='8' cy='8' r='2' fill='{p['accent']}' opacity='0.35'/><circle cx='24' cy='24' r='1.4' fill='{p['muted']}' opacity='0.5'/><circle cx='40' cy='40' r='2' fill='{p['accent']}' opacity='0.35'/></svg>"
    return _monogram_wrap(_theme_vars(p), svg)


def mon_chevron(p: dict) -> str:
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='60' height='32' viewBox='0 0 60 32'><path d='M0 24 L30 8 L60 24' stroke='{p['accent']}' stroke-width='1.2' fill='none' opacity='0.4'/></svg>"
    return _monogram_wrap(_theme_vars(p), svg)


def mon_sprig(p: dict) -> str:
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 10 Q 24 32, 32 54' stroke='{p['muted']}' stroke-width='1' fill='none' opacity='0.5'/><ellipse cx='26' cy='24' rx='6' ry='2' fill='{p['accent']}' opacity='0.4' transform='rotate(-30 26 24)'/><ellipse cx='38' cy='38' rx='6' ry='2' fill='{p['accent']}' opacity='0.4' transform='rotate(30 38 38)'/></svg>"
    return _monogram_wrap(_theme_vars(p), svg)


def mon_celestial(p: dict) -> str:
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'><circle cx='14' cy='14' r='1.5' fill='{p['accent']}' opacity='0.6'/><path d='M38 28 l1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5 Z' fill='{p['muted']}' opacity='0.4'/><circle cx='48' cy='10' r='1' fill='{p['accent']}' opacity='0.5'/></svg>"
    return _monogram_wrap(_theme_vars(p), svg)


def mon_guilloche(p: dict) -> str:
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='80' height='40' viewBox='0 0 80 40'><path d='M0 20 Q 20 0, 40 20 T 80 20' stroke='{p['accent']}' stroke-width='0.8' fill='none' opacity='0.5'/><path d='M0 20 Q 20 40, 40 20 T 80 20' stroke='{p['muted']}' stroke-width='0.8' fill='none' opacity='0.4'/></svg>"
    return _monogram_wrap(_theme_vars(p), svg)


def mon_pinstripe(p: dict) -> str:
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><line x1='8' y1='0' x2='8' y2='32' stroke='{p['muted']}' stroke-width='0.6' opacity='0.5'/><line x1='24' y1='0' x2='24' y2='32' stroke='{p['accent']}' stroke-width='0.6' opacity='0.4'/></svg>"
    return _monogram_wrap(_theme_vars(p), svg)


def mon_honeycomb(p: dict) -> str:
    svg = f"<svg xmlns='http://www.w3.org/2000/svg' width='56' height='48' viewBox='0 0 56 48'><polygon points='14,4 28,4 35,16 28,28 14,28 7,16' stroke='{p['accent']}' stroke-width='0.8' fill='none' opacity='0.4'/><polygon points='42,24 56,24 63,36 56,48 42,48 35,36' stroke='{p['muted']}' stroke-width='0.8' fill='none' opacity='0.4'/></svg>"
    return _monogram_wrap(_theme_vars(p), svg)


MONOGRAM_ARCHETYPES = [
    ("dots",       "Dots Lattice",       mon_dots),
    ("chevron",    "Chevron Rows",       mon_chevron),
    ("sprig",      "Botanical Sprig",    mon_sprig),
    ("celestial",  "Celestial",          mon_celestial),
    ("guilloche",  "Guilloché",          mon_guilloche),
    ("pinstripe",  "Pin Stripe",         mon_pinstripe),
    ("honeycomb",  "Honeycomb",          mon_honeycomb),
]


# ----------------------------------------------------------------------
# Slot generator
# ----------------------------------------------------------------------
#
# Rules:
#   * 42 cover slots (so V1-V5 fills a 7×7 = 49 grid alongside the 8
#     already-shipped covers; the 10 V6 covers live in the overflow
#     row below).
#   * 35 monogram slots (same reasoning for 7×5 shipped-vs-planned).
#   * Numbering is 1-based and global (slot 1 = top-left of the grid).
#   * The 8 shipped covers occupy slots 1-8; generated slots start at 9.
#   * The 5 shipped monograms occupy slots 1-5; generated slots start at 6.


SAMPLE_TITLES = [
    ("Working Title",    "Draft"),
    ("A Writer's Study", "Essay"),
    ("Collected Notes",  "Volume I"),
    ("The Field Guide",  "First Edition"),
    ("Memoranda",        "Spring 2026"),
    ("Research Papers",  "Working Set"),
    ("Observations",     "Journal"),
    ("The Compendium",   "Reference"),
    ("Letters & Logs",   "Private"),
]


def _generate_cover_slots(start_slot: int, count: int) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for i in range(count):
        slot_num = start_slot + i
        archetype = COVER_ARCHETYPES[i % len(COVER_ARCHETYPES)]
        palette = PALETTES[(i // len(COVER_ARCHETYPES)) % len(PALETTES)]
        title_pair = SAMPLE_TITLES[i % len(SAMPLE_TITLES)]
        aid, aname, afn = archetype
        html = afn(palette, title_pair[0], title_pair[1])
        out.append({
            "id": f"cover_slot_{slot_num:02d}",
            "name": f"Cover {slot_num:02d} · {aname}",
            "category": "Covers",
            # None values are stripped at serialisation (see server.py);
            # frontend treats missing `min_tier` as "pending designation".
            "min_tier": None,
            "icon": "image",
            "description": f"Placeholder slot {slot_num} · {aname} · {palette['name']}",
            "html": html,
            "type": "cover",
            "slot": slot_num,
            "pending_design": True,
            "archetype": aid,
            "palette": palette["name"],
            "orientation": "portrait",
        })
    return out


def _generate_monogram_slots(start_slot: int, count: int) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for i in range(count):
        slot_num = start_slot + i
        archetype = MONOGRAM_ARCHETYPES[i % len(MONOGRAM_ARCHETYPES)]
        palette = PALETTES[(i // len(MONOGRAM_ARCHETYPES)) % len(PALETTES)]
        aid, aname, afn = archetype
        html = afn(palette)
        out.append({
            "id": f"monogram_slot_{slot_num:02d}",
            "name": f"Monogram {slot_num:02d} · {aname}",
            "category": "Covers",
            "min_tier": None,
            "icon": "image",
            "description": f"Placeholder slot {slot_num} · {aname} · {palette['name']}",
            "html": html,
            "type": "monogram_paper",
            "slot": slot_num,
            "pending_design": True,
            "archetype": aid,
            "palette": palette["name"],
            "orientation": "portrait",
        })
    return out


# The hand-crafted covers already occupy slots 1-8 and monograms 1-5.
# Generated slots start at 9 (covers) / 6 (monograms).
GENERATED_COVER_SLOTS = _generate_cover_slots(start_slot=9, count=42)
GENERATED_MONOGRAM_SLOTS = _generate_monogram_slots(start_slot=6, count=35)
