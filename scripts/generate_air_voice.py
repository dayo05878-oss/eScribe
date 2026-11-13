"""
One-shot script to generate the Air game's ATC + cockpit voice lines.
Uses OpenAI TTS via the Emergent LLM key (Onyx voice).
Outputs MP3 files into /app/frontend/assets/sounds/air/.

Run once, commit the audio files, then this script can be discarded.
"""

import asyncio
import os
from pathlib import Path

from emergentintegrations.llm.openai import OpenAITextToSpeech

OUT_DIR = Path("/app/frontend/assets/sounds/air")
OUT_DIR.mkdir(parents=True, exist_ok=True)

# key, text, speed (default 1.0)
LINES: list[tuple[str, str, float]] = [
    # ---- L1 Takeoff ----
    ("l1_cleared", "Alpha one, tower, you are cleared for takeoff. Hold the roll.", 0.95),
    ("l1_rotate", "Rotate. Nose up, climb to pattern altitude.", 1.0),
    # ---- L2 Circuit + coord lock ----
    ("l2_lock_coords", "Alpha one, confirm airfield coordinate lock. Five seconds.", 1.0),
    ("l2_coords_locked", "Coordinates locked. Base is in the book.", 1.0),
    ("l2_nav_fault", "Nav fault. Base coordinates unset.", 1.05),
    # ---- L3 Valley ----
    ("l3_valley", "Entering the valley. Low altitude pays bigger.", 1.0),
    # ---- L4 Canyon ----
    ("l4_canyon", "Canyon mouth ahead. Thread the needle.", 1.0),
    # ---- L5 eWar ----
    ("l5_jammer_on", "Contact. Hostile drone latched. Shake it loose.", 1.05),
    ("l5_jammer_off", "Jammer offline. Avionics clear.", 1.0),
    # ---- L6 Bird strike ----
    ("l6_bird_strike", "Bird strike. Engine degraded. Climb away.", 1.1),
    # ---- L7 Dogfight ----
    ("l7_bandit", "Bandit six o'clock, weapons free. Evade.", 1.05),
    # ---- L8 Tag team + mayday ----
    ("l8_mayday", "Mayday, mayday, mayday. Second bandit. Return to base.", 1.05),
    # ---- L9 Swarm ----
    ("l9_swarm", "Swarm inbound. Fly for your life. Every second scores.", 1.05),
    # ---- Generic cockpit lines ----
    ("throttle_stuck", "Throttle floor. Minimum speed engaged.", 1.0),
    ("level_clear", "Level clear. Climbing to next phase.", 1.0),
    ("debrief_win", "Debrief. You outflew the swarm.", 0.95),
]


async def main() -> None:
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise SystemExit("EMERGENT_LLM_KEY env var is required.")

    tts = OpenAITextToSpeech(api_key=api_key)

    for key, text, speed in LINES:
        out_path = OUT_DIR / f"{key}.mp3"
        if out_path.exists():
            print(f"SKIP {out_path.name} (exists)")
            continue
        print(f"GEN  {key}: {text[:60]}…")
        audio = await tts.generate_speech(
            text=text,
            model="tts-1",
            voice="onyx",
            speed=speed,
            response_format="mp3",
        )
        out_path.write_bytes(audio)
        print(f"  → {out_path} ({len(audio)} bytes)")

    print("Done.")


if __name__ == "__main__":
    asyncio.run(main())
