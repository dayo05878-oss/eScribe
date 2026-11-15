"""
Translate backend/templates_data.py and backend/cover_templates_data.py
into the 7 target locales.

Phase C-A (this script): Translates the `name` and `description`
fields of every template to each locale, bulk-style (one API call
per locale). The HTML `content` payloads keep their English copy
for now — translating those preserves layout but is a bigger
operation and lands in Phase C-B.

Output: /app/backend/translations/templates/<code>.json
        /app/backend/translations/covers/<code>.json

Each file is a flat `{ "<template_id>": {"name": "...", "description": "..."} }`
map. The backend reads these at request time: `GET /api/templates?locale=es`
merges the locale JSON over the English data.
"""

import asyncio
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, "/app/backend")

from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage

load_dotenv("/app/backend/.env")

EMERGENT_LLM_KEY = os.environ["EMERGENT_LLM_KEY"]

OUT_ROOT = Path("/app/backend/translations")
OUT_ROOT.mkdir(parents=True, exist_ok=True)
(OUT_ROOT / "templates").mkdir(exist_ok=True)
(OUT_ROOT / "covers").mkdir(exist_ok=True)

TARGET_LOCALES = {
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
    "You translate JSON object maps of template metadata for a mobile "
    "writing app. The user sends: {<template_id>: {name, description}}. "
    "Return the SAME JSON structure with every string VALUE translated "
    "into the target language. Rules:\n"
    f"1. Do NOT translate these proper nouns: {', '.join(PRESERVE)}.\n"
    "2. Keep every key verbatim.\n"
    "3. Keep typography (— … ·).\n"
    "4. `name` is a short template title (1-5 words) — pick the "
    "idiomatic word a native speaker would use for that kind of "
    "document.\n"
    "5. `description` is 1-2 sentences — keep tone, be literal.\n"
    "6. Output ONLY the JSON object. No preamble, no code fences."
)


def load_source_records(module_name: str, list_name: str) -> dict:
    """Import the backend module and extract {id: {name, description}}."""
    mod = __import__(module_name)
    records = getattr(mod, list_name)
    out = {}
    for rec in records:
        tid = rec.get("id")
        if not tid:
            continue
        out[tid] = {
            "name": rec.get("name", ""),
            "description": rec.get("description", ""),
        }
    return out


async def translate_bulk(source: dict, label: str, code: str) -> dict:
    chat = (
        LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"tpl-{label}-{code}",
            system_message=SYSTEM,
        ).with_model("anthropic", "claude-sonnet-5")
    )
    prompt = (
        f"Target language: {label} ({code})\n\n"
        f"Translate this JSON (return ONLY the JSON):\n\n"
        + json.dumps(source, ensure_ascii=False, indent=2)
    )
    out = []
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
    return json.loads(raw)


async def main() -> None:
    # Load source tables.
    print("Loading backend template data…")
    tpl_src = load_source_records("templates_data", "TEMPLATES")
    cov_src = load_source_records("cover_templates_data", "COVER_TEMPLATES")
    print(f"  {len(tpl_src)} document templates")
    print(f"  {len(cov_src)} cover templates")

    for code, label in TARGET_LOCALES.items():
        print(f"\n→ {code} ({label})")

        try:
            tpl_out = await translate_bulk(tpl_src, "templates", code)
            (OUT_ROOT / "templates" / f"{code}.json").write_text(
                json.dumps(tpl_out, ensure_ascii=False, indent=2) + "\n"
            )
            print(f"  ✓ templates/{code}.json ({len(tpl_out)} entries)")
        except Exception as e:
            print(f"  ✗ templates/{code} failed: {e!r}")

        try:
            cov_out = await translate_bulk(cov_src, "covers", code)
            (OUT_ROOT / "covers" / f"{code}.json").write_text(
                json.dumps(cov_out, ensure_ascii=False, indent=2) + "\n"
            )
            print(f"  ✓ covers/{code}.json ({len(cov_out)} entries)")
        except Exception as e:
            print(f"  ✗ covers/{code} failed: {e!r}")


if __name__ == "__main__":
    asyncio.run(main())
