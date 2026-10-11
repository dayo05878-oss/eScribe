"""Server-side cover/monogram thumbnail renderer.

Headless Chromium turns each template's HTML into a 320×420 PNG that
we serve as a static asset. Writers see the actual cover design in the
Settings Preview Gallery, not an abstract palette swatch — iframes in
the Expo web preview don't paint reliably at 50-cell scale, and
native WebView mount cost is too high for a dense grid.

Pipeline
--------
* On import, for each template we compute a content-hash of its HTML
  so re-rendering is cheap and idempotent (`hash.png` lives next to
  `<id>.png`).
* `ensure_thumbnail(template)` writes an on-disk PNG under
  `/app/backend/thumbnails/<id>.png` if missing or stale.
* `generate_all_in_background()` fans out across the full template
  catalog and generates missing thumbnails without blocking the API.

The chromium invocation uses `--screenshot` with a letter-paper
viewport, no sandbox (we're already in a container), and short timeouts
so a single bad template HTML never stalls startup.
"""

from __future__ import annotations

import hashlib
import logging
import os
import subprocess
import tempfile
import threading
from pathlib import Path
from typing import Iterable

log = logging.getLogger("thumbnails")

THUMB_DIR = Path("/app/backend/thumbnails")
THUMB_DIR.mkdir(parents=True, exist_ok=True)

VIEWPORT_W = 816    # letter paper @ 96dpi
VIEWPORT_H = 1056
OUT_W = 320
OUT_H = 420

CHROMIUM_PATH = "/root/bin/chromium"
if not os.path.isfile(CHROMIUM_PATH):
    # Fallback — most Debian images carry one of these.
    for candidate in ("/usr/bin/chromium", "/usr/bin/chromium-browser",
                       "/usr/bin/google-chrome"):
        if os.path.isfile(candidate):
            CHROMIUM_PATH = candidate
            break


_render_lock = threading.Lock()


def _html_hash(html: str) -> str:
    return hashlib.sha1(html.encode("utf-8")).hexdigest()[:12]


def _wrap_for_render(html: str) -> str:
    """Letter-paper wrapper identical to the one `cover-thumb.tsx` uses
    on web, so what the gallery previews matches the editor insert."""
    return (
        "<!doctype html><html><head><meta charset='utf-8'/>"
        f"<meta name='viewport' content='width={VIEWPORT_W}'/>"
        "<style>"
        "html,body{margin:0;padding:0;background:#fff;overflow:hidden;}"
        f".thumb-page{{width:{VIEWPORT_W}px;height:{VIEWPORT_H}px;"
        "position:relative;overflow:hidden;}"
        ".thumb-page > section{box-sizing:border-box;width:100%;height:100%;}"
        "</style></head><body>"
        f"<div class='thumb-page'>{html}</div></body></html>"
    )


def _render_once(html: str, out_path: Path) -> bool:
    """Render a single template HTML to a PNG at `out_path`. Returns
    True on success. Errors are logged, never raised — a missing
    thumbnail just falls back to the palette preview on the client."""
    if not CHROMIUM_PATH or not os.path.isfile(CHROMIUM_PATH):
        log.warning("thumbnails: chromium not found; skipping render")
        return False
    wrapped = _wrap_for_render(html)
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False) as f:
        f.write(wrapped)
        html_path = f.name
    try:
        # One chromium process per render — slower than running a long-
        # lived browser via Playwright, but keeps the dep surface tiny
        # and avoids a persistent subprocess we'd have to supervise.
        cmd = [
            CHROMIUM_PATH,
            "--headless=new",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--hide-scrollbars",
            f"--window-size={VIEWPORT_W},{VIEWPORT_H}",
            f"--screenshot={out_path}",
            "--virtual-time-budget=1500",
            "--run-all-compositor-stages-before-draw",
            f"file://{html_path}",
        ]
        subprocess.run(
            cmd,
            check=True,
            timeout=12,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return out_path.exists() and out_path.stat().st_size > 0
    except subprocess.CalledProcessError as e:
        log.warning("thumbnails: chromium failed for %s: %s", out_path.name, e)
        return False
    except subprocess.TimeoutExpired:
        log.warning("thumbnails: chromium timed out for %s", out_path.name)
        return False
    finally:
        try:
            os.unlink(html_path)
        except OSError:
            pass


def ensure_thumbnail(template: dict) -> Path | None:
    """Render + cache a template's thumbnail if missing or stale.
    Returns the on-disk Path on success, None on failure. Thread-safe
    via a module-level lock — multiple concurrent requests for the
    same template serialise cleanly."""
    tid = template.get("id")
    html = template.get("html")
    if not tid or not html:
        return None
    out = THUMB_DIR / f"{tid}.png"
    hash_file = THUMB_DIR / f"{tid}.hash"
    expected = _html_hash(html)
    try:
        if out.exists() and hash_file.exists() and hash_file.read_text() == expected:
            return out
    except OSError:
        pass
    with _render_lock:
        # Re-check inside the lock — another thread may have beaten us.
        try:
            if out.exists() and hash_file.exists() and hash_file.read_text() == expected:
                return out
        except OSError:
            pass
        ok = _render_once(html, out)
        if ok:
            try:
                hash_file.write_text(expected)
            except OSError:
                pass
            return out
        return None


def generate_all_in_background(templates: Iterable[dict]) -> None:
    """Fan out thumbnail generation across the catalog so the Preview
    Gallery's first visit is instant. We only process covers and
    monograms — body templates don't have thumbnails."""
    def _worker():
        rendered = 0
        for t in list(templates):
            if t.get("type") not in ("cover", "monogram_paper"):
                continue
            if ensure_thumbnail(t):
                rendered += 1
        log.info("thumbnails: pre-rendered %d entries", rendered)
    threading.Thread(target=_worker, daemon=True).start()
