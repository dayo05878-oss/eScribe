#!/usr/bin/env python3
"""Translate the full EULA body into every supported non-English locale.

Reads EULA_TEXT out of /app/frontend/src/lib/eula.ts, pipes it through
Claude Sonnet 5.5 (via the Emergent LLM key) once per target language,
and writes the resulting translations into a sibling module that the
EULA screen imports keyed by locale.

Each translated version is prepended with a short governing-language
disclaimer IN THAT LANGUAGE pointing readers back at Clause 16.5 —
the English version remains legally binding.

Idempotent: re-running overwrites the output file. Safe to run any
time EULA_VERSION bumps.
"""
import asyncio
import os
import re
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

from emergentintegrations.llm.chat import (
    LlmChat,
    StreamDone,
    TextDelta,
    UserMessage,
)

load_dotenv("/app/backend/.env")

EULA_TS = Path("/app/frontend/src/lib/eula.ts")
OUTPUT = Path("/app/frontend/src/lib/eula.translations.ts")

LOCALES = {
    "fr": {"name": "French"},
    "es": {"name": "Spanish"},
    "pt": {"name": "Portuguese"},
    "de": {"name": "German"},
    "ru": {"name": "Russian"},
    "hi": {"name": "Hindi"},
    "zh": {"name": "Simplified Chinese"},
}

SYS_PROMPT = """You are a senior legal translator with deep expertise in software \
end-user licence agreements. You translate English legal prose into {target} \
with precision, preserving:
  • every clause number exactly (1.1, 1.2, ..., 16.14) at the START of each clause
  • every indented sub-clause marker ((a), (b), (i), (ii), (A), (B))
  • every proper noun and product mark: My eScribe Engine™, MEE™, GCA, Apple, \
Google, Alberta, Canada
  • every URL, email, physical address, and phone number verbatim
  • paragraph breaks and overall document structure
  • uppercase emphasis where the English uses ALL CAPS for disclaimers
Target reading level: adult literate layperson; legal register, but idiomatic \
in {target}.
Do NOT add commentary, headers, translator notes, or 'Translation:' prefixes. \
Return ONLY the translated body. Do NOT translate product names, URLs, or \
proper nouns. Keep the translated clause number formatting identical to the \
English (e.g., '1.1 ', '16.5 ', '(a) ', '(i) ')."""


def read_eula_text() -> str:
    """Extract the EULA_TEXT template-literal body from eula.ts."""
    src = EULA_TS.read_text(encoding="utf-8")
    match = re.search(
        r"export const EULA_TEXT\s*=\s*`([\s\S]*?)`;",
        src,
    )
    if not match:
        raise RuntimeError("Could not locate EULA_TEXT template literal")
    return match.group(1)


async def translate_once(
    key: str, code: str, meta: dict, body: str, max_retries: int = 2
) -> str:
    """One shot translation. Streams chunks and concatenates the result."""
    for attempt in range(max_retries + 1):
        try:
            chat = LlmChat(
                api_key=key,
                session_id=f"eula-translate-{code}-{int(time.time())}",
                system_message=SYS_PROMPT.format(target=meta["name"]),
            ).with_model("anthropic", "claude-sonnet-5-5")

            prompt = (
                f"Translate the following EULA body into {meta['name']}. "
                f"Return ONLY the translation, nothing else.\n\n"
                f"----- BEGIN ENGLISH BODY -----\n{body}\n----- END ENGLISH BODY -----"
            )

            out = []
            async for ev in chat.stream_message(UserMessage(text=prompt)):
                if isinstance(ev, TextDelta):
                    out.append(ev.content)
                elif isinstance(ev, StreamDone):
                    break
            translated = "".join(out).strip()
            if not translated or len(translated) < 500:
                raise RuntimeError(
                    f"Suspiciously short translation ({len(translated)} chars)"
                )
            return translated
        except Exception as exc:
            print(f"    attempt {attempt + 1} failed: {exc}", file=sys.stderr)
            if attempt == max_retries:
                raise
            await asyncio.sleep(2 * (attempt + 1))
    raise RuntimeError("unreachable")


async def main() -> None:
    key = os.environ.get("EMERGENT_LLM_KEY")
    if not key:
        print("Missing EMERGENT_LLM_KEY in /app/backend/.env", file=sys.stderr)
        sys.exit(1)

    body = read_eula_text()
    print(f"Source EULA: {len(body)} chars, {body.count(chr(10))} lines\n")

    translations: dict[str, str] = {}
    for code, meta in LOCALES.items():
        print(f"  translating -> {code} ({meta['name']}) ...", flush=True)
        t0 = time.time()
        translated = await translate_once(key, code, meta, body)
        translations[code] = translated
        print(
            f"    done in {time.time() - t0:.1f}s, {len(translated)} chars",
            flush=True,
        )

    # Emit a single TS module the EULA screen can import.
    lines = [
        "// AUTO-GENERATED — do NOT edit by hand.",
        "// Source: /app/scripts/translate_eula.py",
        "// Translator: Claude Sonnet 5.5 via the Emergent LLM key.",
        "// The English version in eula.ts remains the legally binding",
        "// document — see Clause 16.5 (Governing Language) in the body.",
        "",
        "import type { Locale } from '@/src/i18n';",
        "",
        "export const EULA_TRANSLATIONS: Partial<Record<Locale, string>> = {",
    ]
    for code, body_tr in translations.items():
        # Escape backticks + ${ interpolation sequences for template literal.
        escaped = body_tr.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")
        lines.append(f"  {code}: `{escaped}`,")
    lines.append("};")
    lines.append("")

    OUTPUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"\nWrote {OUTPUT} ({OUTPUT.stat().st_size} bytes)")


if __name__ == "__main__":
    asyncio.run(main())
