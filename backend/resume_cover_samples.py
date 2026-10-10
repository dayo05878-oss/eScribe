"""Five candidate Résumé cover designs that layer decorative swirl art
BEHIND the two-column text layout. All art is inline SVG so it survives
the editor round-trip and prints to PDF intact.

Each variant intentionally keeps the swirl at low opacity / low contrast
in a side band that doesn't overlap the main copy — so nothing washes
out the text.
"""

RESUME_SAMPLES = [
    {
        "id": "v1_corner_quill",
        "label": "V1 · Quill Corner",
        "html": """
<section class="mee-cover" style="--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#EFE9DE;--mee-muted:#7A6448;background:var(--mee-bg);color:var(--mee-ink);padding:56px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;">
  <svg aria-hidden="true" style="position:absolute;left:-60px;bottom:-80px;width:420px;height:420px;opacity:0.14;pointer-events:none;" viewBox="0 0 400 400">
    <defs><linearGradient id="g1" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#7A6448"/><stop offset="1" stop-color="#C8A878"/></linearGradient></defs>
    <path d="M20 380 C 60 260, 120 220, 220 200 S 360 140, 380 20" stroke="url(#g1)" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M40 360 C 100 280, 160 260, 240 240 S 340 180, 360 60" stroke="url(#g1)" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.6"/>
    <circle cx="310" cy="90" r="7" fill="#7A6448" opacity="0.4"/>
  </svg>
  <table style="width:100%;border-collapse:collapse;position:relative;z-index:1;"><tr>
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
</section>
""",
    },
    {
        "id": "v2_double_swoosh",
        "label": "V2 · Double Swoosh",
        "html": """
<section class="mee-cover" style="--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#EFE9DE;--mee-muted:#7A6448;background:var(--mee-bg);color:var(--mee-ink);padding:56px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;">
  <svg aria-hidden="true" style="position:absolute;top:0;left:0;width:100%;height:220px;opacity:0.11;pointer-events:none;" viewBox="0 0 1000 220" preserveAspectRatio="none">
    <path d="M0 160 C 200 20, 500 220, 800 60 S 1000 100, 1000 100" stroke="#7A6448" stroke-width="42" fill="none" stroke-linecap="round"/>
    <path d="M0 140 C 240 60, 480 180, 760 90 S 1000 90, 1000 90" stroke="#C8A878" stroke-width="18" fill="none" stroke-linecap="round" opacity="0.7"/>
  </svg>
  <svg aria-hidden="true" style="position:absolute;bottom:0;right:0;width:100%;height:220px;opacity:0.11;pointer-events:none;transform:scaleX(-1);" viewBox="0 0 1000 220" preserveAspectRatio="none">
    <path d="M0 160 C 200 20, 500 220, 800 60 S 1000 100, 1000 100" stroke="#7A6448" stroke-width="42" fill="none" stroke-linecap="round"/>
    <path d="M0 140 C 240 60, 480 180, 760 90 S 1000 90, 1000 90" stroke="#C8A878" stroke-width="18" fill="none" stroke-linecap="round" opacity="0.7"/>
  </svg>
  <table style="width:100%;border-collapse:collapse;position:relative;z-index:1;margin-top:40px;"><tr>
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
</section>
""",
    },
    {
        "id": "v3_edge_ribbon",
        "label": "V3 · Edge Ribbon",
        "html": """
<section class="mee-cover" style="--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#EFE9DE;--mee-muted:#7A6448;background:var(--mee-bg);color:var(--mee-ink);padding:56px 56px 56px 92px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;">
  <svg aria-hidden="true" style="position:absolute;left:0;top:0;height:100%;width:72px;pointer-events:none;" viewBox="0 0 72 1000" preserveAspectRatio="none">
    <path d="M30 0 C 55 120, 10 260, 36 400 S 60 680, 20 820 L 20 1000 L 44 1000 L 44 820 C 20 660, 70 520, 40 360 S 10 160, 42 0 Z" fill="#7A6448" opacity="0.22"/>
    <path d="M50 20 C 32 200, 60 380, 28 560 S 48 820, 32 1000" stroke="#C8A878" stroke-width="3" fill="none" opacity="0.6"/>
  </svg>
  <table style="width:100%;border-collapse:collapse;position:relative;z-index:1;"><tr>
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
</section>
""",
    },
    {
        "id": "v4_art_deco",
        "label": "V4 · Art-Deco Arcs",
        "html": """
<section class="mee-cover" style="--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#EFE9DE;--mee-muted:#7A6448;background:var(--mee-bg);color:var(--mee-ink);padding:56px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;">
  <svg aria-hidden="true" style="position:absolute;top:24px;left:50%;transform:translateX(-50%);width:420px;height:120px;opacity:0.5;pointer-events:none;" viewBox="0 0 420 120">
    <path d="M10 100 A 200 200 0 0 1 410 100" stroke="#7A6448" stroke-width="1.6" fill="none"/>
    <path d="M30 100 A 180 180 0 0 1 390 100" stroke="#7A6448" stroke-width="1.6" fill="none"/>
    <path d="M50 100 A 160 160 0 0 1 370 100" stroke="#7A6448" stroke-width="1.6" fill="none"/>
    <circle cx="210" cy="100" r="4" fill="#7A6448"/>
  </svg>
  <svg aria-hidden="true" style="position:absolute;bottom:24px;left:50%;transform:translateX(-50%) rotate(180deg);width:420px;height:120px;opacity:0.5;pointer-events:none;" viewBox="0 0 420 120">
    <path d="M10 100 A 200 200 0 0 1 410 100" stroke="#7A6448" stroke-width="1.6" fill="none"/>
    <path d="M30 100 A 180 180 0 0 1 390 100" stroke="#7A6448" stroke-width="1.6" fill="none"/>
    <path d="M50 100 A 160 160 0 0 1 370 100" stroke="#7A6448" stroke-width="1.6" fill="none"/>
    <circle cx="210" cy="100" r="4" fill="#7A6448"/>
  </svg>
  <table style="width:100%;border-collapse:collapse;position:relative;z-index:1;margin-top:72px;"><tr>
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
</section>
""",
    },
    {
        "id": "v5_botanical",
        "label": "V5 · Botanical Curls",
        "html": """
<section class="mee-cover" style="--mee-bg:#FFFDF7;--mee-ink:#1C1C1A;--mee-accent:#EFE9DE;--mee-muted:#7A6448;background:var(--mee-bg);color:var(--mee-ink);padding:56px;page-break-after:always;min-height:100vh;position:relative;overflow:hidden;">
  <svg aria-hidden="true" style="position:absolute;top:-30px;left:-30px;width:260px;height:260px;opacity:0.22;pointer-events:none;" viewBox="0 0 260 260">
    <path d="M30 230 C 70 180, 60 130, 110 110 C 160 90, 190 120, 180 170" stroke="#5F7A48" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="120" cy="80" rx="18" ry="7" fill="#5F7A48" transform="rotate(-32 120 80)"/>
    <ellipse cx="150" cy="115" rx="22" ry="8" fill="#5F7A48" transform="rotate(28 150 115)"/>
    <ellipse cx="92" cy="130" rx="20" ry="7" fill="#5F7A48" transform="rotate(10 92 130)"/>
    <circle cx="178" cy="172" r="6" fill="#C8A878"/>
  </svg>
  <svg aria-hidden="true" style="position:absolute;bottom:-30px;right:-30px;width:260px;height:260px;opacity:0.22;pointer-events:none;transform:rotate(180deg);" viewBox="0 0 260 260">
    <path d="M30 230 C 70 180, 60 130, 110 110 C 160 90, 190 120, 180 170" stroke="#5F7A48" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="120" cy="80" rx="18" ry="7" fill="#5F7A48" transform="rotate(-32 120 80)"/>
    <ellipse cx="150" cy="115" rx="22" ry="8" fill="#5F7A48" transform="rotate(28 150 115)"/>
    <ellipse cx="92" cy="130" rx="20" ry="7" fill="#5F7A48" transform="rotate(10 92 130)"/>
    <circle cx="178" cy="172" r="6" fill="#C8A878"/>
  </svg>
  <table style="width:100%;border-collapse:collapse;position:relative;z-index:1;"><tr>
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
</section>
""",
    },
]
