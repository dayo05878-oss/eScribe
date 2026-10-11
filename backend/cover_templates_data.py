"""8 cover-page templates for MEE. Each one is a full-page HTML block
using inline styles so it survives the round-trip through the Rich Text
Editor and prints correctly to PDF.

Every cover:
  * uses `type: "cover"` so the client can offer the Cover Studio
    editor (colours/fonts/orientation) on top of it
  * bundles into the "Covers" category with `min_tier="blueprint"` so
    everyone gets access from v1.00
  * uses square brackets for [Placeholder Text] that writers replace
    inline
  * declares a `--mee-*` custom property block at the top so the Cover
    Studio can restyle a whole cover in one place
"""


def _wrap(theme_vars: str, body_html: str) -> str:
    """Wraps a cover body with a per-cover CSS variable block so the
    Cover Studio can override background/stripe/text colours by
    rewriting the vars only."""
    return (
        '<section class="mee-cover" style="'
        + theme_vars
        + 'padding:56px;page-break-after:always;min-height:100vh;">'
        + body_html
        + "</section>"
    )


COVER_TEMPLATES = [
    {
        "id": "cover_book",
        "name": "Book",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "book",
        "description": "Classic novel title page — big italic serif, thin rule, author, publisher mark.",
        "html": _wrap(
            "--mee-bg:#FBF6EA;--mee-ink:#1B0F02;--mee-accent:#3D2817;--mee-muted:#7A4B21;"
            "background:var(--mee-bg);color:var(--mee-ink);text-align:center;",
            """
<div style="width:68px;height:68px;border:3px solid var(--mee-accent);border-radius:34px;margin:64px auto 84px auto;"></div>
<h1 style="font-family:'EB Garamond','Fraunces',Georgia,serif;font-size:72px;line-height:78px;font-style:italic;font-weight:700;letter-spacing:-1.6px;margin:0 0 20px 0;color:inherit;">[Book Title]</h1>
<p style="color:var(--mee-muted);font-size:22px;font-style:italic;margin:0 0 48px 0;">[subtitle]</p>
<div style="width:84px;height:2px;background:var(--mee-accent);margin:0 auto 32px auto;"></div>
<p style="font-size:22px;font-weight:700;letter-spacing:7px;margin:0;">[AUTHOR NAME]</p>
<p style="color:var(--mee-muted);font-size:14px;letter-spacing:4px;margin:80px 0 0 0;">[PUBLISHER · YEAR]</p>
""",
        ),
    },
    {
        "id": "cover_report",
        "name": "Report",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "bar-chart-2",
        "description": "Corporate title page — mark, kicker, big title, prepared-for/by rows.",
        "html": _wrap(
            "--mee-bg:#111318;--mee-ink:#FFFDF7;--mee-accent:#F7F2E4;--mee-muted:#B9AF97;"
            "background:var(--mee-bg);color:var(--mee-ink);",
            """
<div style="width:92px;height:92px;background:var(--mee-accent);color:var(--mee-bg);display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:30px;font-weight:800;letter-spacing:-1px;">[LOGO]</div>
<p style="font-size:18px;letter-spacing:5px;font-weight:700;margin:72px 0 8px 0;">[KICKER · YEAR]</p>
<h1 style="font-family:'Inter','Work Sans',sans-serif;font-size:84px;line-height:92px;font-weight:800;letter-spacing:-2px;margin:0;color:inherit;">[Report Title]</h1>
<p style="color:var(--mee-muted);font-size:22px;line-height:30px;margin:24px 0 0 0;">[One-sentence description of the report.]</p>
<div style="height:200px;"></div>
<table style="width:100%;border-collapse:collapse;"><tr>
  <td style="width:50%;vertical-align:top;padding-right:24px;">
    <p style="color:var(--mee-muted);font-size:14px;letter-spacing:3px;font-weight:700;margin:0 0 6px 0;">PREPARED FOR</p>
    <p style="font-size:22px;font-weight:600;margin:0;">[Recipient]</p>
  </td>
  <td style="width:50%;vertical-align:top;">
    <p style="color:var(--mee-muted);font-size:14px;letter-spacing:3px;font-weight:700;margin:0 0 6px 0;">PREPARED BY</p>
    <p style="font-size:22px;font-weight:600;margin:0;">[Author]</p>
  </td>
</tr></table>
<p style="color:var(--mee-muted);font-size:16px;margin:24px 0 0 0;">[Date · Version]</p>
""",
        ),
    },
    {
        "id": "cover_resume",
        "name": "Résumé",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "user",
        "description": "Name-first hero cover with a right-hand contact strip.",
        "html": _wrap(
            "--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#EFE9DE;--mee-muted:#7A6448;"
            "background:var(--mee-bg);color:var(--mee-ink);",
            """
<table style="width:100%;border-collapse:collapse;"><tr>
  <td style="vertical-align:top;padding-right:32px;">
    <p style="color:var(--mee-muted);font-size:20px;letter-spacing:6px;font-weight:700;margin:0 0 18px 0;">CURRICULUM VITÆ</p>
    <h1 style="font-family:'Inter','Work Sans',sans-serif;font-size:110px;line-height:116px;font-weight:800;letter-spacing:-3px;margin:0 0 32px 0;color:inherit;">[Full Name]</h1>
    <p style="color:#4D4B46;font-size:22px;line-height:30px;margin:24px 0 0 0;">[Tagline — one sentence describing your speciality.]</p>
  </td>
  <td style="width:260px;vertical-align:top;background:var(--mee-accent);padding:32px;border-radius:4px;">
    <p style="color:var(--mee-muted);font-size:15px;letter-spacing:4px;font-weight:700;margin:0 0 8px 0;">CONTACT</p>
    <p style="font-size:18px;margin:0 0 4px 0;">[email address]</p>
    <p style="font-size:18px;margin:0 0 4px 0;">[phone]</p>
    <p style="font-size:18px;margin:0 0 18px 0;">[city, country]</p>
    <p style="color:var(--mee-muted);font-size:15px;letter-spacing:4px;font-weight:700;margin:0 0 8px 0;">LINKS</p>
    <p style="font-size:18px;margin:0 0 4px 0;">[website]</p>
    <p style="font-size:18px;margin:0;">[@handle]</p>
  </td>
</tr></table>
""",
        ),
    },
    {
        "id": "cover_thesis",
        "name": "Thesis",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "book-open",
        "description": "Formal dissertation cover — university, dept, title, degree, date.",
        "html": _wrap(
            "--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#4D4B46;--mee-muted:#4D4B46;"
            "background:var(--mee-bg);color:var(--mee-ink);text-align:center;",
            """
<p style="font-size:22px;letter-spacing:6px;font-weight:700;margin:16px 0 12px 0;">[UNIVERSITY NAME]</p>
<p style="color:var(--mee-muted);font-size:18px;font-style:italic;margin:0 0 32px 0;">[Department]</p>
<div style="width:88px;height:88px;border:3px solid var(--mee-accent);border-radius:44px;margin:0 auto 64px auto;"></div>
<h1 style="font-family:'EB Garamond','Fraunces',Georgia,serif;font-size:48px;line-height:60px;font-weight:700;font-style:italic;letter-spacing:-0.6px;margin:0;color:inherit;">[Thesis Title]</h1>
<p style="color:var(--mee-muted);font-size:20px;font-style:italic;margin:12px 0 64px 0;">[Subtitle]</p>
<p style="color:var(--mee-muted);font-size:16px;margin:6px 0;">Submitted by</p>
<p style="font-size:22px;font-weight:700;margin:4px 0;">[Candidate Name]</p>
<p style="color:var(--mee-muted);font-size:16px;margin:6px 0;">Under the supervision of [Supervisor]</p>
<p style="color:var(--mee-muted);font-size:16px;margin:6px 0;">in partial fulfilment of the requirements for the degree of</p>
<p style="font-size:22px;font-weight:700;font-style:italic;margin:6px 0;">[Degree]</p>
<p style="color:var(--mee-muted);font-size:18px;margin:64px 0 0 0;">[Month Year]</p>
""",
        ),
    },
    {
        "id": "cover_proposal",
        "name": "Proposal",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "clipboard",
        "description": "Agency-grade proposal cover with a left colour band.",
        "html": _wrap(
            "--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#8A3B2E;--mee-muted:#4D4B46;"
            "background:var(--mee-bg);color:var(--mee-ink);padding:0;",
            """
<table style="width:100%;border-collapse:collapse;min-height:100vh;"><tr>
  <td style="width:92px;background:var(--mee-accent);color:#FFFDF7;vertical-align:top;text-align:center;padding:56px 8px;">
    <p style="font-size:18px;letter-spacing:4px;font-weight:800;transform:rotate(-90deg);margin:40px 0 0 0;">[YEAR]</p>
  </td>
  <td style="vertical-align:top;padding:56px;">
    <p style="color:var(--mee-accent);font-size:20px;letter-spacing:5px;font-weight:700;margin:0 0 10px 0;">[PROJECT CODE]</p>
    <h1 style="font-family:'Inter','Work Sans',sans-serif;font-size:60px;line-height:68px;font-weight:800;letter-spacing:-1.4px;margin:0;color:inherit;">[Proposal Title]</h1>
    <div style="height:120px;"></div>
    <p style="color:var(--mee-accent);font-size:15px;letter-spacing:3px;font-weight:700;margin:16px 0 4px 0;">PREPARED FOR</p>
    <p style="font-size:24px;font-weight:600;margin:0;">[Client]</p>
    <p style="color:var(--mee-accent);font-size:15px;letter-spacing:3px;font-weight:700;margin:16px 0 4px 0;">PREPARED BY</p>
    <p style="font-size:24px;font-weight:600;margin:0;">[Agency / You]</p>
    <div style="height:4px;background:var(--mee-accent);margin:24px 0 12px 0;width:50%;"></div>
    <p style="color:var(--mee-muted);font-size:20px;margin:0;">[Timeline]</p>
  </td>
</tr></table>
""",
        ),
    },
    {
        "id": "cover_newsletter",
        "name": "Newsletter",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "mail",
        "description": "Masthead cover with issue tag, big italic hero and 2-column teaser strip.",
        "html": _wrap(
            "--mee-bg:#F7F2E4;--mee-ink:#1C1C1A;--mee-accent:#8A3B2E;--mee-muted:#4D4B46;"
            "background:var(--mee-bg);color:var(--mee-ink);",
            """
<table style="width:100%;border-collapse:collapse;"><tr>
  <td style="vertical-align:baseline;">
    <p style="font-family:'Playfair Display','Fraunces',Georgia,serif;font-size:48px;font-weight:900;font-style:italic;letter-spacing:-0.8px;margin:0;">[MASTHEAD TITLE]</p>
  </td>
  <td style="text-align:right;vertical-align:baseline;">
    <p style="color:var(--mee-muted);font-size:18px;letter-spacing:3px;font-weight:700;margin:0;">[Nº ISSUE · MONTH YEAR]</p>
  </td>
</tr></table>
<div style="height:5px;background:var(--mee-ink);margin:22px 0;"></div>
<h1 style="font-family:'Playfair Display','Fraunces',Georgia,serif;font-size:60px;line-height:68px;font-weight:800;font-style:italic;letter-spacing:-1px;margin:12px 0 12px 0;color:inherit;">[Hero Headline]</h1>
<p style="color:var(--mee-muted);font-size:22px;line-height:30px;margin:0 0 24px 0;">[Two-sentence blurb that sets up the issue.]</p>
<table style="width:100%;border-collapse:collapse;border-top:2px solid var(--mee-ink);padding-top:16px;"><tr>
  <td style="vertical-align:top;padding:16px 32px 0 0;width:50%;">
    <p style="color:var(--mee-accent);font-size:16px;letter-spacing:3px;font-weight:700;margin:0 0 8px 0;">INSIDE</p>
    <p style="font-size:20px;line-height:28px;margin:0;">· [Item one]<br/>· [Item two]<br/>· [Item three]</p>
  </td>
  <td style="vertical-align:top;padding:16px 0 0 32px;width:50%;">
    <p style="color:var(--mee-accent);font-size:16px;letter-spacing:3px;font-weight:700;margin:0 0 8px 0;">FEATURED</p>
    <p style="font-size:20px;line-height:28px;margin:0;">[Featured story]<br/>[Featured story]<br/>[Featured story]</p>
  </td>
</tr></table>
""",
        ),
    },
    {
        "id": "cover_journal",
        "name": "Journal",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "feather",
        "description": "Refined academic journal cover — kicker, volume, elegant serif hero.",
        "html": _wrap(
            "--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#1C1C1A;--mee-muted:#4D4B46;"
            "background:var(--mee-bg);color:var(--mee-ink);text-align:center;",
            """
<p style="color:var(--mee-muted);font-size:20px;letter-spacing:6px;font-weight:700;margin:4px 0 0 0;">[JOURNAL NAME]</p>
<div style="height:2px;background:var(--mee-accent);margin:18px 0;"></div>
<p style="color:var(--mee-muted);font-size:22px;font-style:italic;margin:0;">[Vol. · Issue · Season Year]</p>
<div style="height:120px;"></div>
<h1 style="font-family:'EB Garamond','Fraunces',Georgia,serif;font-size:56px;line-height:74px;font-style:italic;font-weight:600;letter-spacing:-1px;margin:0;color:inherit;">[Journal Cover Title]</h1>
<div style="height:120px;"></div>
<div style="height:2px;background:var(--mee-accent);margin:18px 0;"></div>
<p style="color:var(--mee-muted);font-size:18px;letter-spacing:3px;margin:6px 0 0 0;">[Publisher · Year]</p>
""",
        ),
    },
    {
        "id": "cover_pitch",
        "name": "Pitch Deck",
        "type": "cover",
        "category": "Covers",
        "min_tier": "blueprint",
        "icon": "trending-up",
        "description": "Dark modern startup pitch cover with logo, eyebrow and bold title.",
        "html": _wrap(
            "--mee-bg:#0F1B18;--mee-ink:#F7F2E4;--mee-accent:#7EE0B7;--mee-muted:#B9AF97;"
            "background:var(--mee-bg);color:var(--mee-ink);",
            """
<table style="width:100%;border-collapse:collapse;"><tr>
  <td style="vertical-align:middle;">
    <div style="width:72px;height:72px;background:var(--mee-accent);color:var(--mee-bg);display:flex;align-items:center;justify-content:center;border-radius:6px;font-size:36px;font-weight:800;">[LOGO]</div>
  </td>
  <td style="vertical-align:middle;text-align:right;">
    <p style="color:var(--mee-accent);font-size:20px;letter-spacing:4px;font-weight:700;margin:0;">[Q · YEAR]</p>
  </td>
</tr></table>
<div style="height:180px;"></div>
<p style="color:var(--mee-accent);font-size:20px;letter-spacing:5px;font-weight:700;margin:0;">[PITCH KICKER]</p>
<h1 style="font-family:'Inter','Work Sans',sans-serif;font-size:72px;line-height:84px;font-weight:800;letter-spacing:-2px;margin:16px 0 0 0;color:inherit;">[Pitch Title]</h1>
<p style="color:var(--mee-muted);font-size:22px;line-height:30px;margin:24px 0 0 0;">[Company · one-line description.]</p>
<div style="height:120px;"></div>
<table style="width:100%;border-collapse:collapse;"><tr>
  <td><p style="color:var(--mee-muted);font-size:18px;letter-spacing:3px;margin:0;">[website]</p></td>
  <td style="text-align:right;"><p style="color:var(--mee-muted);font-size:18px;letter-spacing:3px;margin:0;">[contact email]</p></td>
</tr></table>
""",
        ),
    },
]


# ---- Swirly Résumé cover variants (June-2026 "load all 5" request) ----
# Each wraps the same two-column name/contact layout with a different
# decorative SVG swirl positioned so it never overlaps the text. All
# SVG strokes/fills use the --mee-muted / --mee-accent CSS variables so
# Cover Studio's palette swap (Forest, Ocean, Rose, …) recolors the
# swirl in lockstep with the text and background.

_RESUME_BODY = """
<table style="width:100%;border-collapse:collapse;position:relative;z-index:1;"><tr>
  <td style="vertical-align:top;padding-right:32px;">
    <p style="color:var(--mee-muted);font-size:20px;letter-spacing:6px;font-weight:700;margin:0 0 18px 0;">CURRICULUM VITÆ</p>
    <h1 style="font-family:'Inter','Work Sans',sans-serif;font-size:110px;line-height:116px;font-weight:800;letter-spacing:-3px;margin:0 0 32px 0;color:inherit;">[Full Name]</h1>
    <p style="color:var(--mee-muted);font-size:22px;line-height:30px;margin:24px 0 0 0;">[Tagline — one sentence describing your speciality.]</p>
  </td>
  <td style="width:260px;vertical-align:top;background:var(--mee-accent);padding:32px;border-radius:4px;">
    <p style="color:var(--mee-muted);font-size:15px;letter-spacing:4px;font-weight:700;margin:0 0 8px 0;">CONTACT</p>
    <p style="font-size:18px;margin:0 0 4px 0;">[email address]</p>
    <p style="font-size:18px;margin:0 0 4px 0;">[phone]</p>
    <p style="font-size:18px;margin:0 0 18px 0;">[city, country]</p>
    <p style="color:var(--mee-muted);font-size:15px;letter-spacing:4px;font-weight:700;margin:0 0 8px 0;">LINKS</p>
    <p style="font-size:18px;margin:0 0 4px 0;">[website]</p>
    <p style="font-size:18px;margin:0;">[@handle]</p>
  </td>
</tr></table>
"""


def _wrap_swirl(theme_vars: str, swirl_svg: str, body_html: str = _RESUME_BODY) -> str:
    """Resume-variant wrapper: forces position:relative + overflow:hidden
    so the absolutely-positioned SVG swirl stays inside the cover frame."""
    return (
        '<section class="mee-cover" style="'
        + theme_vars
        + 'padding:56px;page-break-after:always;min-height:100vh;'
        + 'position:relative;overflow:hidden;">'
        + swirl_svg
        + body_html
        + "</section>"
    )


_RESUME_VARS = (
    "--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#EFE9DE;--mee-muted:#7A6448;"
    "background:var(--mee-bg);color:var(--mee-ink);"
)

COVER_TEMPLATES.extend([
    {
        "id": "monogram_quill",
        "legacy_ids": ["cover_resume_quill"],
        "name": "Monogram · Quill",
        "type": "monogram_paper",
        "category": "Monogram Papers",
        "min_tier": "blueprint",
        "icon": "edit-3",
        "description": "Paper motif: a single quill-line swirl in the bottom-left. Decoration only — no text.",
        "html": _wrap_swirl(
            _RESUME_VARS,
            """
<svg aria-hidden="true" style="position:absolute;left:-60px;bottom:-80px;width:420px;height:420px;opacity:0.18;pointer-events:none;" viewBox="0 0 400 400">
  <path d="M20 380 C 60 260, 120 220, 220 200 S 360 140, 380 20" stroke="var(--mee-muted)" stroke-width="14" fill="none" stroke-linecap="round"/>
  <path d="M40 360 C 100 280, 160 260, 240 240 S 340 180, 360 60" stroke="var(--mee-muted)" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.6"/>
  <circle cx="310" cy="90" r="7" fill="var(--mee-muted)" opacity="0.5"/>
</svg>
""",
            "",  # text stripped — this motif is paper-only
        ),
    },
    {
        "id": "monogram_swoosh",
        "legacy_ids": ["cover_resume_swoosh"],
        "name": "Monogram · Swoosh",
        "type": "monogram_paper",
        "category": "Monogram Papers",
        "min_tier": "blueprint",
        "icon": "wind",
        "description": "Paper motif: ribbony curves hugging the top and bottom edges. Decoration only — no text.",
        "html": _wrap_swirl(
            _RESUME_VARS,
            """
<svg aria-hidden="true" style="position:absolute;top:0;left:0;width:100%;height:220px;opacity:0.14;pointer-events:none;" viewBox="0 0 1000 220" preserveAspectRatio="none">
  <path d="M0 160 C 200 20, 500 220, 800 60 S 1000 100, 1000 100" stroke="var(--mee-muted)" stroke-width="42" fill="none" stroke-linecap="round"/>
  <path d="M0 140 C 240 60, 480 180, 760 90 S 1000 90, 1000 90" stroke="var(--mee-muted)" stroke-width="18" fill="none" stroke-linecap="round" opacity="0.55"/>
</svg>
<svg aria-hidden="true" style="position:absolute;bottom:0;right:0;width:100%;height:220px;opacity:0.14;pointer-events:none;transform:scaleX(-1);" viewBox="0 0 1000 220" preserveAspectRatio="none">
  <path d="M0 160 C 200 20, 500 220, 800 60 S 1000 100, 1000 100" stroke="var(--mee-muted)" stroke-width="42" fill="none" stroke-linecap="round"/>
  <path d="M0 140 C 240 60, 480 180, 760 90 S 1000 90, 1000 90" stroke="var(--mee-muted)" stroke-width="18" fill="none" stroke-linecap="round" opacity="0.55"/>
</svg>
""",
            "",
        ),
    },
    {
        "id": "monogram_ribbon",
        "legacy_ids": ["cover_resume_ribbon"],
        "name": "Monogram · Ribbon",
        "type": "monogram_paper",
        "category": "Monogram Papers",
        "min_tier": "blueprint",
        "icon": "bookmark",
        "description": "Paper motif: an undulating vertical ribbon on the left margin. Decoration only — no text.",
        "html": (
            '<section class="mee-cover" style="'
            + _RESUME_VARS
            + 'padding:56px 56px 56px 92px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;">'
            + """
<svg aria-hidden="true" style="position:absolute;left:0;top:0;height:100%;width:72px;pointer-events:none;" viewBox="0 0 72 1000" preserveAspectRatio="none">
  <path d="M30 0 C 55 120, 10 260, 36 400 S 60 680, 20 820 L 20 1000 L 44 1000 L 44 820 C 20 660, 70 520, 40 360 S 10 160, 42 0 Z" fill="var(--mee-muted)" opacity="0.22"/>
  <path d="M50 20 C 32 200, 60 380, 28 560 S 48 820, 32 1000" stroke="var(--mee-muted)" stroke-width="3" fill="none" opacity="0.6"/>
</svg>
"""
            + "</section>"
        ),
    },
    {
        "id": "monogram_deco",
        "legacy_ids": ["cover_resume_deco"],
        "name": "Monogram · Deco",
        "type": "monogram_paper",
        "category": "Monogram Papers",
        "min_tier": "blueprint",
        "icon": "sun",
        "description": "Paper motif: Art-Deco arc fans at top and bottom. Decoration only — no text.",
        "html": _wrap_swirl(
            _RESUME_VARS,
            """
<svg aria-hidden="true" style="position:absolute;top:24px;left:50%;transform:translateX(-50%);width:420px;height:120px;opacity:0.5;pointer-events:none;" viewBox="0 0 420 120">
  <path d="M10 100 A 200 200 0 0 1 410 100" stroke="var(--mee-muted)" stroke-width="1.6" fill="none"/>
  <path d="M30 100 A 180 180 0 0 1 390 100" stroke="var(--mee-muted)" stroke-width="1.6" fill="none"/>
  <path d="M50 100 A 160 160 0 0 1 370 100" stroke="var(--mee-muted)" stroke-width="1.6" fill="none"/>
  <circle cx="210" cy="100" r="4" fill="var(--mee-muted)"/>
</svg>
<svg aria-hidden="true" style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%) rotate(180deg);width:420px;height:120px;opacity:0.5;pointer-events:none;" viewBox="0 0 420 120">
  <path d="M10 100 A 200 200 0 0 1 410 100" stroke="var(--mee-muted)" stroke-width="1.6" fill="none"/>
  <path d="M30 100 A 180 180 0 0 1 390 100" stroke="var(--mee-muted)" stroke-width="1.6" fill="none"/>
  <path d="M50 100 A 160 160 0 0 1 370 100" stroke="var(--mee-muted)" stroke-width="1.6" fill="none"/>
  <circle cx="210" cy="100" r="4" fill="var(--mee-muted)"/>
</svg>
""",
            "",
        ),
    },
    {
        "id": "monogram_botanical",
        "legacy_ids": ["cover_resume_botanical"],
        "name": "Monogram · Botanical",
        "type": "monogram_paper",
        "category": "Monogram Papers",
        "min_tier": "blueprint",
        "icon": "feather",
        "description": "Paper motif: soft leafy curls in opposite corners. Decoration only — no text.",
        "html": _wrap_swirl(
            _RESUME_VARS,
            """
<svg aria-hidden="true" style="position:absolute;top:-30px;left:-30px;width:260px;height:260px;opacity:0.26;pointer-events:none;" viewBox="0 0 260 260">
  <path d="M30 230 C 70 180, 60 130, 110 110 C 160 90, 190 120, 180 170" stroke="var(--mee-muted)" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="120" cy="80" rx="18" ry="7" fill="var(--mee-muted)" transform="rotate(-32 120 80)"/>
  <ellipse cx="150" cy="115" rx="22" ry="8" fill="var(--mee-muted)" transform="rotate(28 150 115)"/>
  <ellipse cx="92" cy="130" rx="20" ry="7" fill="var(--mee-muted)" transform="rotate(10 92 130)"/>
  <circle cx="178" cy="172" r="6" fill="var(--mee-muted)"/>
</svg>
<svg aria-hidden="true" style="position:absolute;bottom:-30px;right:-30px;width:260px;height:260px;opacity:0.26;pointer-events:none;transform:rotate(180deg);" viewBox="0 0 260 260">
  <path d="M30 230 C 70 180, 60 130, 110 110 C 160 90, 190 120, 180 170" stroke="var(--mee-muted)" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="120" cy="80" rx="18" ry="7" fill="var(--mee-muted)" transform="rotate(-32 120 80)"/>
  <ellipse cx="150" cy="115" rx="22" ry="8" fill="var(--mee-muted)" transform="rotate(28 150 115)"/>
  <ellipse cx="92" cy="130" rx="20" ry="7" fill="var(--mee-muted)" transform="rotate(10 92 130)"/>
  <circle cx="178" cy="172" r="6" fill="var(--mee-muted)"/>
</svg>
""",
            "",
        ),
    },
])

