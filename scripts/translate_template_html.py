"""
Phase C-B — Translate HTML content bodies of every template.

Reads backend/templates_data.py and backend/cover_templates_data.py.
For each template with an `html` payload, asks Claude Sonnet to
translate ONLY the visible text — NEVER any tag, attribute, style
rule, class name, or `[Placeholder]` token — into each target
locale. Result lands in:

  /app/backend/translations/html/templates/<code>/<template_id>.html
  /app/backend/translations/html/covers/<code>/<template_id>.html

One HTML file per (template × locale). This lets the backend
cheaply read the single file matching the request locale without
loading a huge JSON blob.

Usage:
    python3 /app/scripts/translate_template_html.py [--locale es]

Pass --locale to translate only one language; omit for all 7.
Already-written files are skipped so re-runs can resume.
"""

import argparse
import asyncio
import os
import sys
from pathlib import Path

sys.path.insert(0, "/app/backend")

from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage

load_dotenv("/app/backend/.env")

from cover_templates_data import COVER_TEMPLATES
from templates_data import TEMPLATES

EMERGENT_LLM_KEY = os.environ["EMERGENT_LLM_KEY"]

OUT_ROOT = Path("/app/backend/translations/html")
OUT_ROOT.mkdir(parents=True, exist_ok=True)
(OUT_ROOT / "templates").mkdir(exist_ok=True)
(OUT_ROOT / "covers").mkdir(exist_ok=True)

ALL_LOCALES = {
    "es": "Spanish (Castilian)",
    "fr": "French",
    "de": "German",
    "pt": "Portuguese (European)",
    "ru": "Russian",
    "hi": "Hindi (Devanagari script)",
    "zh": "Chinese (Simplified)",
}

PRESERVE = ["MEE", "SALIHUB", "Blueprint", "Author", "Studio", "Carpet", "GCA"]

SYSTEM = (
    "You translate the visible text inside HTML templates for a mobile "
    "writing app. You receive a block of HTML. Return the SAME HTML "
    "with ONLY the human-readable text translated into the target "
    "language. Rules:\n"
    "1. NEVER modify tags, attributes, inline styles, CSS variables, "
    "class names, URLs, hex colours, or numeric values. Leave them "
    "byte-for-byte identical.\n"
    "2. Keep `[Placeholder]` and `[Bracketed] Prompts` in brackets. "
    "Translate the inside text into the target language. A bracket "
    "placeholder like `[Book Title]` must be translated into the "
    "target language — do NOT copy any example from this prompt.\n"
    f"3. Do NOT translate these proper nouns: {', '.join(PRESERVE)}.\n"
    "4. Do NOT invent new copy. Translate every visible string, even "
    "a one-word label. Keep typography (— … ·).\n"
    "5. Numbers, dates, email addresses, and web URLs stay verbatim.\n"
    "6. Return ONLY the HTML. No code fences, no commentary."
)


async def translate_html(html: str, locale_code: str, locale_label: str) -> str:
    chat = (
        LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"html-{locale_code}",
            system_message=SYSTEM,
        ).with_model("anthropic", "claude-sonnet-5")
    )
    prompt = (
        f"Target language: {locale_label} ({locale_code})\n\n"
        f"Translate the following HTML — return ONLY the HTML:\n\n{html}"
    )
    out: list[str] = []
    async for ev in chat.stream_message(UserMessage(text=prompt)):
        if isinstance(ev, TextDelta):
            out.append(ev.content)
        elif isinstance(ev, StreamDone):
            break
    raw = "".join(out).strip()
    if raw.startswith("```"):
        lines = raw.splitlines()
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        raw = "\n".join(lines).strip()
    return raw


async def translate_one(record: dict, kind: str, code: str, label: str) -> bool:
    tid = record["id"]
    html = record.get("html") or ""
    if not html:
        return True  # nothing to do
    out_dir = OUT_ROOT / kind / code
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{tid}.html"
    if out_path.exists() and out_path.stat().st_size > 0:
        return True  # idempotent resume
    try:
        translated = await translate_html(html, code, label)
        out_path.write_text(translated)
        return True
    except Exception as e:
        print(f"    ✗ {tid}: {e!r}", file=sys.stderr)
        return False


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--locale",
        default=None,
        help="Only translate one locale (es/fr/de/pt/ru/hi/zh); omit for all",
    )
    args = parser.parse_args()

    locales = (
        {args.locale: ALL_LOCALES[args.locale]}
        if args.locale
        else ALL_LOCALES
    )

    designed_templates = [t for t in TEMPLATES if t.get("html")]
    designed_covers = [t for t in COVER_TEMPLATES if t.get("html")]
    print(
        f"Translating {len(designed_templates)} templates + "
        f"{len(designed_covers)} covers × {len(locales)} locale(s)."
    )

    for code, label in locales.items():
        print(f"\n═══ {code} ({label}) ═══")
        done_t = 0
        for rec in designed_templates:
            ok = await translate_one(rec, "templates", code, label)
            if ok:
                done_t += 1
        print(f"  templates: {done_t}/{len(designed_templates)}")

        done_c = 0
        for rec in designed_covers:
            ok = await translate_one(rec, "covers", code, label)
            if ok:
                done_c += 1
        print(f"  covers: {done_c}/{len(designed_covers)}")


if __name__ == "__main__":
    asyncio.run(main())
