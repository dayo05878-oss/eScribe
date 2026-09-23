"""Curated list of popular open-source fonts commonly used in document
processing. Every entry ships with the exact license and a public .ttf URL
from Google Fonts CDN so the mobile app can load them via expo-font at
runtime. All fonts here are free to use commercially without royalties.
"""

# License codes:
#   OFL         - SIL Open Font License 1.1 (Reserved font name may apply,
#                 free for any use incl. commercial)
#   APACHE      - Apache License 2.0
#   UBUNTU      - Ubuntu Font Licence 1.0
#   MIT         - MIT License
#   PUBLIC      - Public Domain / CC0

CURATED_FONTS = [
    # Serifs (great for body text of documents)
    {"family": "Fraunces", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/fraunces/v40/6NUh8FyLNQOQZAnv9bYEvDiIdE9Ea92uemAk_WBq8U_9v0c2Wa0K7iN7hzFUPJH58nib1603gg7S2nfgRYIctxCLYTthWs4.ttf",
     "description": "Classical display serif with expressive curves. Perfect for headings and titles."},
    {"family": "Merriweather", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/merriweather/v32/u-4-0qyriQwlOrhSvowK_l521wRZWMf6hPvhP.ttf",
     "description": "A serif designed for on-screen reading. Excellent for long articles."},
    {"family": "Playfair Display", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/playfairdisplay/v39/nuFvD-vYSZviVYUb_rj3ij__anPXJzDwcbmjWBN2PKdFvXDXbtM.ttf",
     "description": "Transitional serif with high contrast — a classic for editorial headlines."},
    {"family": "Libre Baskerville", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/librebaskerville/v19/kmKnZrc3Hgbbcjq75U4uslyuy4kn0pNeYRI4CN2V.ttf",
     "description": "Web-optimised revival of Baskerville. Warm and highly readable."},
    {"family": "EB Garamond", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/ebgaramond/v30/SlGDmQSNjdsmc35JDF1K5FRyRZmMe2E.ttf",
     "description": "A faithful revival of Claude Garamont's 16th-century types."},
    {"family": "Crimson Text", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/crimsontext/v20/wlp2gwHKFkZgtmSR3NB0oRJfaghWIfdd3ahG.ttf",
     "description": "An old-style serif inspired by fine book typography."},
    {"family": "Cormorant Garamond", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/cormorantgaramond/v21/co3YmX5slCNuHLi8bLeY9MK7whWMhyjornFLsS6V7w.ttf",
     "description": "An ultra-refined display serif for elegant documents."},
    {"family": "Bitter", "license": "OFL", "category": "serif",
     "ttf": "https://fonts.gstatic.com/s/bitter/v39/raxhHiqOu8IVPmnRc6SY1KXhnF_Y8fbfCL_EXFh2reU.ttf",
     "description": "A contemporary slab serif optimised for comfortable reading on any device."},

    # Sans-serifs
    {"family": "Inter", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/inter/v22/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfMZg.ttf",
     "description": "A neutral, highly legible UI sans-serif. A modern classic."},
    {"family": "Roboto", "license": "APACHE", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/roboto/v49/KFO7CnqEu92Fr1ME7kSn66aGLdTylUAMa3yUBA.ttf",
     "description": "Google's flagship sans-serif — friendly, geometric, and readable."},
    {"family": "Open Sans", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/opensans/v43/memSYaGs126MiZpBA-UvWbX2vVnXBbObj2OVZyOOSr4dVJWUgsjZ0B4gaVc.ttf",
     "description": "Humanist sans-serif designed for excellent legibility."},
    {"family": "Lato", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/lato/v27/S6uyw4BMUTPHjxAwXjeu.ttf",
     "description": "Warm sans-serif with a serious feel, ideal for reports."},
    {"family": "Montserrat", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/montserrat/v30/JTUHjIg1_i6t8kCHKm4532VJOt5-QNFgpCtr6Hw5aXo.ttf",
     "description": "Geometric sans inspired by old Buenos Aires signage."},
    {"family": "Nunito", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/nunito/v31/XRXI3I6Li01BKofiOc5wtlZ2di8HDLshRTM9jo7eTWk.ttf",
     "description": "A balanced, rounded sans-serif that reads warm and friendly."},
    {"family": "Poppins", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/poppins/v23/pxiEyp8kv8JHgFVrJJfecnFHGPc.ttf",
     "description": "A geometric sans with a strong modern personality."},
    {"family": "Work Sans", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/worksans/v23/QGY_z_wNahGAdqQ43RhVcIgYT2Xz5u32K0nXBiwK5Q.ttf",
     "description": "Optimised for on-screen text at mid-sizes — great for documents."},
    {"family": "Ubuntu", "license": "UBUNTU", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/ubuntu/v20/4iCs6KVjbNBYlgo6eA.ttf",
     "description": "Ubuntu's official corporate typeface. Modern humanist sans."},
    {"family": "IBM Plex Sans", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/ibmplexsans/v22/zYX9KVElMYYaJe8bpLHnCwDKtdbUFI5NadY.ttf",
     "description": "IBM's corporate typeface. Neutral yet distinctive."},
    {"family": "Fira Sans", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/firasans/v18/va9E4kDNxMZdWfMOD5VfkILKSTbndQ.ttf",
     "description": "Mozilla's humanist sans — sturdy and comfortable for reading."},
    {"family": "Raleway", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/raleway/v36/1Ptug8zYS_SKggPNyC0IT4ttDfB.ttf",
     "description": "Elegant sans-serif with a single thin weight originally, now a full family."},
    {"family": "Karla", "license": "OFL", "category": "sans-serif",
     "ttf": "https://fonts.gstatic.com/s/karla/v31/qkBIXvYC6trAT7RQLtmU5rZP.ttf",
     "description": "A grotesque sans-serif with a slightly quirky character."},

    # Monospace
    {"family": "JetBrains Mono", "license": "OFL", "category": "monospace",
     "ttf": "https://fonts.gstatic.com/s/jetbrainsmono/v24/tDbY2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKxjPVmUsaaDhw.ttf",
     "description": "A typeface for developers — clear and comfortable."},
    {"family": "Fira Code", "license": "OFL", "category": "monospace",
     "ttf": "https://fonts.gstatic.com/s/firacode/v26/uU9NCBsR6Z2vfE9aq3bh3NQ8yv53onQT.ttf",
     "description": "Monospace with programming ligatures. Great for code blocks."},
    {"family": "Space Mono", "license": "OFL", "category": "monospace",
     "ttf": "https://fonts.gstatic.com/s/spacemono/v14/i7dPIFZifjKcF5UAWdDRUEZ2RFq7AwU.ttf",
     "description": "A monospaced display typeface with a distinctive character."},

    # Display / decorative
    {"family": "Oswald", "license": "OFL", "category": "display",
     "ttf": "https://fonts.gstatic.com/s/oswald/v57/TK3iWkUHHAIjg752HT8Gl-1PKw.ttf",
     "description": "A reworking of a classic gothic display style. Great for titles."},
    {"family": "Bebas Neue", "license": "OFL", "category": "display",
     "ttf": "https://fonts.gstatic.com/s/bebasneue/v18/JTUSjIg69CK48gW7PXoo9Wlhyw.ttf",
     "description": "A caps-only sans-serif with a strong presence."},
    {"family": "Abril Fatface", "license": "OFL", "category": "display",
     "ttf": "https://fonts.gstatic.com/s/abrilfatface/v25/zOL64pLDlL1D99S8g8PtiKchm-BsjOLhZBY.ttf",
     "description": "A bold slab serif inspired by 19th-century advertising."},

    # Handwriting
    {"family": "Caveat", "license": "OFL", "category": "handwriting",
     "ttf": "https://fonts.gstatic.com/s/caveat/v18/WBLnrEXccV9VGrOKmGD1W0_MJMGxiQ.ttf",
     "description": "Casual handwritten script — great for annotations."},
    {"family": "Dancing Script", "license": "OFL", "category": "handwriting",
     "ttf": "https://fonts.gstatic.com/s/dancingscript/v25/If2cXTr6YS-zF4S-kcSWSVi_sxjsohD9F50Ruu7BAg.ttf",
     "description": "A lively casual script with a natural bounce."},
]


LICENSE_INFO = {
    "OFL": {
        "code": "OFL",
        "name": "SIL Open Font License 1.1",
        "description": "Free for personal & commercial use, including in commercial documents. Font files may be bundled with software. Reserved font names may not be modified without renaming.",
        "url": "https://scripts.sil.org/OFL",
    },
    "APACHE": {
        "code": "APACHE",
        "name": "Apache License 2.0",
        "description": "Permissive license allowing free use, modification and redistribution, including commercial use. Requires preserving copyright and license notices.",
        "url": "https://www.apache.org/licenses/LICENSE-2.0",
    },
    "UBUNTU": {
        "code": "UBUNTU",
        "name": "Ubuntu Font Licence 1.0",
        "description": "Free for any use including commercial. Modifications must be renamed.",
        "url": "https://ubuntu.com/legal/font-licence",
    },
    "MIT": {
        "code": "MIT",
        "name": "MIT License",
        "description": "One of the most permissive licenses. Free for any use with attribution.",
        "url": "https://opensource.org/licenses/MIT",
    },
    "PUBLIC": {
        "code": "PUBLIC",
        "name": "Public Domain / CC0",
        "description": "No rights reserved. Free for absolutely any use without attribution.",
        "url": "https://creativecommons.org/publicdomain/zero/1.0/",
    },
}
