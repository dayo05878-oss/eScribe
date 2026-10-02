"""
Batch 2 — same 9 crucible scenes, but now with a steelworker in heavy
insulation holding a pair of tongs, poised and waiting for the rising
object to fully emerge so they can grab it. Each of the 9 shots gets a
distinct insulation color so the user can tell the frames apart at a
glance.
"""
import asyncio
import base64
import os
import sys
import traceback
from pathlib import Path
from typing import List, Tuple

from dotenv import load_dotenv

load_dotenv("/app/backend/.env")

OUT = Path("/app/frontend/public_art_with_worker")
OUT.mkdir(parents=True, exist_ok=True)

BASE = (
    "Hero-shot of a single fire-scorched iron crucible, dented, blackened, "
    "soot-streaked, with glowing orange-red cracks pulsing along its sides. "
    "The crucible is ACTIVELY being heated right now — tall roaring flames "
    "lick up around the outside, white-hot coals glow underneath, thick "
    "dark smoke billows upward, sparks and embers churn through the air "
    "like a live birth / launch / cook. Dark empty background with "
    "pitch-black negative space, no scenery, no walls — only the burning "
    "crucible as the hero. Dramatic cinematic rim light, deep shadows, "
    "painterly realism, 1:1 square composition, no text, no watermark, "
    "no frame."
)

# Each shot gets its own worker-insulation color so the frames read
# distinctly in a grid. Worker is always visible, in profile, flanking
# the crucible from the side, tongs raised and ready.
WORKER_TEMPLATE = (
    "Standing just beside the crucible is a single steelworker in full "
    "heavy foundry insulation gear — hooded suit, thick gloves, dark "
    "safety visor over face — WEARING {COLOR}. In both gloved hands they "
    "wield a large pair of iron blacksmith tongs held open and raised "
    "toward the crucible, visibly POISED and WAITING for the rising "
    "object to fully emerge so they can seize it. The worker is lit by "
    "the fire glow; their stance is tense, patient, professional. The "
    "worker is clearly visible but does not block the crucible — they "
    "flank it to one side."
)

CONCEPTS = {
    "01_lightbulb": {
        "a": {
            "rising": (
                "Rising cleanly out of the crucible's mouth — forged within "
                "the fire — is a classic Edison-filament lightbulb, its "
                "warm amber coil glowing softly against the raging flames."
            ),
            "color": "a NAVY-BLUE insulation suit with reflective silver stripes",
        },
        "b": {
            "rising": (
                "Rising cleanly out of the crucible's mouth is a crisp "
                "modern glass lightbulb lit a brilliant pure white, so "
                "bright it halos the smoke around it."
            ),
            "color": "a MUSTARD-YELLOW insulation suit with reflective silver stripes",
        },
        "c": {
            "rising": (
                "Rising cleanly out of the crucible's mouth is a minimal "
                "round smart-bulb — matte frosted glass glowing from inside "
                "with a soft blue-white light."
            ),
            "color": "a CHARCOAL-GRAPHITE insulation suit with reflective silver stripes",
        },
    },
    "02_question": {
        "a": {
            "rising": (
                "Rising from the crucible is a huge glowing RED-HOT question "
                "mark, molten iron orange with white-hot cracks along its "
                "curves, dripping tiny molten droplets back into the fire."
            ),
            "color": "a CRIMSON-RED insulation suit with reflective silver stripes",
        },
        "b": {
            "rising": (
                "Rising from the crucible is a huge WHITE-HOT question mark, "
                "near-blinding plasma white at its core fading to furious "
                "orange at its edges, radiating heat distortion."
            ),
            "color": "a BONE-WHITE / PALE-IVORY insulation suit with reflective silver stripes",
        },
        "c": {
            "rising": (
                "Rising from the crucible is a huge jagged question mark "
                "forged of lightning and arc-weld sparks — crackling "
                "white-blue electricity traces the shape, bolts of plasma "
                "jumping between its curves."
            ),
            "color": "an ELECTRIC-COBALT-BLUE insulation suit with reflective silver stripes",
        },
    },
    "03_obscured": {
        "a": {
            "rising": (
                "Rising from the crucible is SOMETHING — but it is "
                "completely shrouded in a heavy silver thermal blanket, "
                "bulging and glowing dully from heat inside, impossible to "
                "identify. The blanket is scorched at the edges and billows "
                "upward."
            ),
            "color": "a BRIGHT-SILVER REFLECTIVE insulation suit (matching the thermal blanket)",
        },
        "b": {
            "rising": (
                "Rising from the crucible is SOMETHING — but it is lost "
                "inside a dense roiling column of jet-black and copper-"
                "tinted smoke that completely obscures its form. Only a "
                "faint glowing silhouette hints that an object is in there."
            ),
            "color": "an OLIVE-DRAB military insulation suit with reflective silver stripes",
        },
        "c": {
            "rising": (
                "Rising from the crucible is SOMETHING draped in a heavy "
                "weather-worn tarp, soaked and steaming, the shape beneath "
                "ambiguous and unreadable. Steam and smoke pour off the "
                "tarp as it ascends above the fire."
            ),
            "color": "a KHAKI-TAN desert insulation suit with reflective silver stripes",
        },
    },
}


async def gen_gemini(prompt: str, path: Path, session: str) -> None:
    from emergentintegrations.llm.chat import LlmChat, UserMessage

    key = os.getenv("EMERGENT_LLM_KEY")
    chat = (
        LlmChat(api_key=key, session_id=session,
                system_message="You are an expert concept artist.")
        .with_model("gemini", "gemini-3.1-flash-image-preview")
        .with_params(modalities=["image", "text"])
    )
    _text, images = await chat.send_message_multimodal_response(UserMessage(text=prompt))
    if images:
        path.write_bytes(base64.b64decode(images[0]["data"]))
        print(f"  OK gemini -> {path.parent.name}/{path.name}")
    else:
        print(f"  !! gemini NO IMAGE -> {path.name}")


async def gen_openai(prompt: str, path: Path) -> None:
    from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration

    key = os.getenv("EMERGENT_LLM_KEY")
    gen = OpenAIImageGeneration(api_key=key)
    images = await gen.generate_images(prompt=prompt, model="gpt-image-1", number_of_images=1)
    if images:
        path.write_bytes(images[0])
        print(f"  OK openai -> {path.parent.name}/{path.name}")
    else:
        print(f"  !! openai NO IMAGE -> {path.name}")


def build_tasks() -> List[Tuple[str, str, str, str]]:
    tasks: List[Tuple[str, str, str, str]] = []
    for ck, variants in CONCEPTS.items():
        for vk, spec in variants.items():
            worker = WORKER_TEMPLATE.replace("{COLOR}", spec["color"])
            full = f"{BASE} {spec['rising']} {worker}"
            tasks.append((ck, vk, "gemini", full))
            tasks.append((ck, vk, "openai", full))
    return tasks


async def run_task(ck: str, vk: str, engine: str, prompt: str) -> None:
    concept_dir = OUT / ck
    concept_dir.mkdir(parents=True, exist_ok=True)
    out_path = concept_dir / f"variant_{vk}_{engine}.png"
    if out_path.exists():
        print(f"  SKIP (exists) -> {out_path.name}")
        return
    try:
        if engine == "gemini":
            await gen_gemini(prompt, out_path, session=f"crucible-worker-{ck}-{vk}")
        else:
            await gen_openai(prompt, out_path)
    except Exception as e:
        print(f"  !! {engine} FAIL for {ck}/{vk}: {type(e).__name__}: {e}",
              file=sys.stderr)
        traceback.print_exc(file=sys.stderr)


async def main():
    tasks = build_tasks()
    WAVE = 4
    for i in range(0, len(tasks), WAVE):
        batch = tasks[i:i + WAVE]
        print(f"\n--- wave {i // WAVE + 1} ({len(batch)} jobs) ---")
        await asyncio.gather(*(run_task(*t) for t in batch),
                             return_exceptions=True)
    print("\nDone.")


if __name__ == "__main__":
    asyncio.run(main())
