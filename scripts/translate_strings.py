"""
Translate `/app/frontend/src/i18n/locales/en.json` into the 7 target
locales (es, fr, de, pt, ru, hi, zh) using the Emergent LLM key.

Run with:
    python3 /app/scripts/translate_strings.py

The script keeps JSON structure intact — only the string values are
translated. Specific "do not translate" terms (brand names, tier
labels that are proper nouns, etc.) are preserved via explicit
instructions in the prompt. Interpolation placeholders like
`{{count}}` are preserved verbatim.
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

PRESERVE_TERMS = ["MEE", "SALIHUB", "Blueprint", "Author", "Studio", "Carpet"]

SYSTEM = (
    "You translate JSON string catalogs for a mobile writing app. "
    "You will receive a single JSON object; return the SAME JSON "
    "structure with every string VALUE translated into the target "
    "language. Rules:\n"
    "1. Keep every key, every nesting level, and every array order "
    "intact. Only the string values change.\n"
    "2. Preserve interpolation tokens exactly. `{{name}}`, "
    "`{{count}}`, `{{language}}`, `{{endonym}}` must appear in your "
    "output verbatim.\n"
    "3. Do NOT translate these brand / tier proper nouns — keep "
    f"them in English as written: {', '.join(PRESERVE_TERMS)}.\n"
    "4. Keep markdown-style typography (—, …, ·) where present.\n"
    "5. Register: short, warm, product-marketing tone — never "
    "add new sentences or marketing flourish.\n"
    "6. Output ONLY the JSON object — no preamble, no fenced code "
    "block markers, no trailing commentary."
)


async def translate_catalog(
    source_catalog: dict, target_label: str, target_code: str
) -> dict:
    last_err = None
    for attempt in range(1, 4):
        try:
            chat = (
                LlmChat(
                    api_key=EMERGENT_LLM_KEY,
                    session_id=f"translate-{target_code}-{attempt}",
                    system_message=SYSTEM,
                )
                .with_model("openai", "gpt-5.6-terra")
            )

            prompt = (
                f"Target language: {target_label}\n"
                f"Target locale code: {target_code}\n\n"
                "Translate the following JSON catalog. Return ONLY the JSON:\n\n"
                + json.dumps(source_catalog, ensure_ascii=False, indent=2)
            )

            out = []
            async for ev in chat.stream_message(UserMessage(text=prompt)):
                if isinstance(ev, TextDelta):
                    out.append(ev.content)
                elif isinstance(ev, StreamDone):
                    break
            raw = "".join(out).strip()

            # Strip accidental code fences if the model wraps the output.
            if raw.startswith("```"):
                lines = raw.splitlines()
                # Drop the opening fence and any trailing one.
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
    print(f"Source has {len(json.dumps(source))} chars")

    for code, label in TARGET_LOCALES.items():
        print(f"\n→ translating {code} ({label})…")
        try:
            translated = await translate_catalog(source, label, code)
            out_path = LOCALES_DIR / f"{code}.json"
            out_path.write_text(
                json.dumps(translated, ensure_ascii=False, indent=2) + "\n"
            )
            print(f"  ✓ wrote {out_path}")
        except Exception as e:
            print(f"  ✗ {code} failed: {e!r}", file=sys.stderr)


if __name__ == "__main__":
    asyncio.run(main())
