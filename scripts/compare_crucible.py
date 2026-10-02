"""
Side-by-side comparison: generate ONE crucible scene (concept #1 — light
bulb rising) via Gemini Nano Banana AND OpenAI GPT Image 1 so the user
can pick the engine before we commit to the full 9-image batch.
"""
import asyncio
import base64
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv("/app/backend/.env")

OUT = Path("/app/frontend/public_art/compare")
OUT.mkdir(parents=True, exist_ok=True)

PROMPT = (
    "A dramatic, cinematic close-up of a single fire-scorched iron crucible "
    "sitting on cracked stone. The crucible is dented, blackened, soot-"
    "streaked, radiating heat with glowing orange cracks along its sides. "
    "Rising smoothly out of the crucible — as if forged within it — is a "
    "clean, modern lightbulb with glowing warm filament, suspended in a "
    "wisp of white-gold ember-sparks. Dark forge-studio background, deep "
    "shadows, warm rim light, embers floating. Painterly realism, 1:1 "
    "square composition, no text, no watermark."
)


async def gen_gemini():
    from emergentintegrations.llm.chat import LlmChat, UserMessage

    key = os.getenv("EMERGENT_LLM_KEY")
    chat = (
        LlmChat(api_key=key, session_id="crucible-compare-gemini",
                system_message="You are an expert art director.")
        .with_model("gemini", "gemini-3.1-flash-image-preview")
        .with_params(modalities=["image", "text"])
    )
    msg = UserMessage(text=PROMPT)
    _text, images = await chat.send_message_multimodal_response(msg)
    out = OUT / "01_lightbulb_gemini_nano_banana.png"
    if images:
        out.write_bytes(base64.b64decode(images[0]["data"]))
        print(f"GEMINI OK -> {out}")
    else:
        print("GEMINI: no image returned")


async def gen_openai():
    from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration

    key = os.getenv("EMERGENT_LLM_KEY")
    gen = OpenAIImageGeneration(api_key=key)
    images = await gen.generate_images(prompt=PROMPT, model="gpt-image-1", number_of_images=1)
    out = OUT / "01_lightbulb_openai_gpt_image_1.png"
    if images:
        out.write_bytes(images[0])
        print(f"OPENAI OK -> {out}")
    else:
        print("OPENAI: no image returned")


async def main():
    # Run both in parallel so the compare lands quickly.
    results = await asyncio.gather(
        gen_gemini(), gen_openai(), return_exceptions=True
    )
    for i, r in enumerate(results):
        if isinstance(r, Exception):
            print(f"[{i}] FAILED: {type(r).__name__}: {r}", file=sys.stderr)


if __name__ == "__main__":
    asyncio.run(main())
