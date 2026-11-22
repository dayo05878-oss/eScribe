"""
Translate the `versions.sections` subtree of en.json into the 7 target
locales and merge the result into each locale's own file. Only touches
versions.sections — every other key in each locale JSON is preserved
byte-for-byte.

Run with:
    python3 /app/scripts/translate_versions_sections.py
"""

import asyncio
import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage

load_dotenv("/app/backend/.env")

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
if not EMERGENT_LLM_KEY:
    print("EMERGENT_LLM_KEY missing from /app/backend/.env", file=sys.stderr)
    sys.exit(1)

LOCALES_DIR = Path("/app/frontend/src/i18n/locales")
SOURCE = LOCALES_DIR / "en.json"

TARGET_LOCALES = {
    "es": "Spanish (Castilian)",
    "fr": "French",
    "de": "German",
    "pt": "Portuguese (European)",
    "ru": "Russian",
    "hi": "Hindi (Devanagari script)",
    "zh": "Chinese (Simplified)",
}

PRESERVE_TERMS = [
    "MEE", "SALIHUB", "Blueprint", "Author", "Studio", "Carpet",
    "eScribe", "PDF", ".docx", "RTF", "PIN",
]

SYSTEM = (
    "You translate short JSON string catalogs for a mobile writing app. "
    "You will receive a single JSON object; return the SAME JSON "
    "structure with every string VALUE translated into the target "
    "language. Rules:\n"
    "1. Keep every key and nesting intact. Only string values change.\n"
    "2. Preserve interpolation tokens exactly. `{{name}}`, `{{count}}`, "
    "`{{version}}`, `{{tier}}` must appear in your output verbatim.\n"
    "3. Do NOT translate these brand / tier / format proper nouns — "
    f"keep them in English as written: {', '.join(PRESERVE_TERMS)}.\n"
    "4. Keep markdown-style typography (—, ·, …) where present.\n"
    "5. For UPPERCASE eyebrow labels, keep the result in uppercase in "
    "the target language (or the script's equivalent capitalisation "
    "convention; for Chinese and Hindi, which have no case, keep them "
    "as a short bold-looking label without quotes).\n"
    "6. Register: short, warm, product-marketing tone — never add new "
    "sentences or marketing flourish.\n"
    "7. Output ONLY the JSON object — no preamble, no fenced code "
    "block markers, no trailing commentary."
)


async def translate_subtree(
    subtree: dict, target_label: str, target_code: str
) -> dict:
    last_err = None
    for attempt in range(1, 4):
        try:
            chat = (
                LlmChat(
                    api_key=EMERGENT_LLM_KEY,
                    session_id=f"translate-versions-sections-{target_code}-{attempt}",
                    system_message=SYSTEM,
                )
                .with_model("openai", "gpt-5.6-terra")
            )

            prompt = (
                f"Target language: {target_label}\n"
                f"Target locale code: {target_code}\n\n"
                "Translate the following JSON object. Return ONLY the JSON:\n\n"
                + json.dumps(subtree, ensure_ascii=False, indent=2)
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
                if lines and lines[0].startswith("```"):
                    lines = lines[1:]
                if lines and lines[-1].startswith("```"):
                    lines = lines[:-1]
                raw = "\n".join(lines).strip()

            return json.loads(raw)
        except Exception as e:
            last_err = e
            print(
                f"  attempt {attempt} failed for {target_code}: {e!r}",
                file=sys.stderr,
            )
            if attempt < 3:
                await asyncio.sleep(3 * attempt)
    raise last_err  # noqa: B904


async def main() -> None:
    if not SOURCE.exists():
        print(f"Source catalog missing: {SOURCE}", file=sys.stderr)
        sys.exit(1)
    source = json.loads(SOURCE.read_text())
    sections = source["versions"]["sections"]
    print(
        f"Source versions.sections has {len(sections)} keys "
        f"({len(json.dumps(sections, ensure_ascii=False))} chars)"
    )

    for code, label in TARGET_LOCALES.items():
        print(f"\n→ translating {code} ({label})…")
        try:
            translated = await translate_subtree(sections, label, code)
            locale_path = LOCALES_DIR / f"{code}.json"
            if not locale_path.exists():
                print(f"  ! {locale_path} missing — skipping", file=sys.stderr)
                continue
            doc = json.loads(locale_path.read_text())
            doc.setdefault("versions", {})["sections"] = translated
            locale_path.write_text(
                json.dumps(doc, ensure_ascii=False, indent=2) + "\n"
            )
            print(f"  ✓ merged into {locale_path}")
        except Exception as e:
            print(f"  ✗ {code} failed: {e!r}", file=sys.stderr)


if __name__ == "__main__":
    asyncio.run(main())
