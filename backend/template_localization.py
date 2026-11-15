"""Locale-aware template localization helpers.

Reads the cached translation JSON files produced by
`scripts/translate_templates.py` (for name + description) and the
per-template HTML files produced by
`scripts/translate_template_html.py` (for the body content).

Loaded lazily on first use per locale and memoized for the life
of the process. English (`en`) is always a passthrough — no file
reads, no copying.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional

SUPPORTED_LOCALES = {"es", "fr", "de", "pt", "ru", "hi", "zh"}

_ROOT = Path(__file__).parent / "translations"
_meta_cache: Dict[str, Dict[str, Any]] = {}


def _normalize(code: Optional[str]) -> Optional[str]:
    """Return a supported two-letter code, or None if unsupported/English.

    Accepts `es`, `es-ES`, `zh-Hans`, etc. The leading two letters
    decide the locale; English falls through as None so callers skip
    all work.
    """
    if not code:
        return None
    base = code.strip().lower().split("-")[0]
    if base == "en":
        return None
    if base in SUPPORTED_LOCALES:
        return base
    return None


def _load_meta(kind: str, code: str) -> Dict[str, Any]:
    """Load the {id: {name, description}} map for a given locale/kind.

    `kind` is "templates" or "covers". Returns {} if the file is
    missing — callers fall back to the English copy transparently.
    """
    key = f"{kind}:{code}"
    if key in _meta_cache:
        return _meta_cache[key]
    path = _ROOT / kind / f"{code}.json"
    try:
        _meta_cache[key] = json.loads(path.read_text())
    except Exception:
        _meta_cache[key] = {}
    return _meta_cache[key]


def _load_html(kind: str, code: str, tid: str) -> Optional[str]:
    """Return the translated HTML body for a template id, or None.

    One file per (locale × template) so we don't load MB of unrelated
    HTML on every request. We try the `kind`-specific folder first,
    then fall back to the other folder — the generator script may
    write a cover into either bucket depending on which source table
    it iterated.
    """
    for folder in (kind, "templates" if kind == "covers" else "covers"):
        path = _ROOT / "html" / folder / code / f"{tid}.html"
        try:
            if path.exists() and path.stat().st_size > 0:
                return path.read_text()
        except Exception:
            continue
    return None


def kind_for(record: Dict[str, Any]) -> str:
    """Map a template record to its translation bucket."""
    t = record.get("type", "")
    if t in ("cover", "monogram_paper"):
        return "covers"
    return "templates"


def localize(record: Dict[str, Any], locale_code: Optional[str]) -> Dict[str, Any]:
    """Return a copy of `record` with name, description, and html
    swapped for the active locale when a cached translation exists.

    English or any unsupported locale returns a shallow copy
    unchanged — the caller never has to special-case.
    """
    code = _normalize(locale_code)
    if code is None:
        return record  # fast-path: no mutation needed
    kind = kind_for(record)
    meta = _load_meta(kind, code)
    tid = record.get("id")
    overrides: Dict[str, Any] = {}
    row = meta.get(tid) if tid else None
    if row:
        if row.get("name"):
            overrides["name"] = row["name"]
        if row.get("description"):
            overrides["description"] = row["description"]
    if tid:
        html = _load_html(kind, code, tid)
        if html:
            overrides["html"] = html
    if not overrides:
        return record
    # Shallow merge — preserves every other field (type, min_tier,
    # icon, palette, theme, variant, slot, legacy_ids, etc.).
    merged = dict(record)
    merged.update(overrides)
    return merged


def available_locales() -> list[str]:
    """For debugging — list locales we have ANY translations for."""
    out = set()
    for kind in ("templates", "covers"):
        folder = _ROOT / kind
        if folder.exists():
            for p in folder.glob("*.json"):
                out.add(p.stem)
    return sorted(out)
