"""
Baby Basha Germ — procedural sound effects.
Pure stdlib (math/random/struct/wave). Generates three short WAVs:

  * rattle-squeak.wav — bright pitched squeak played on every bash
  * giggle.wav        — short "hee" hiccup, chained during Naptime Rush
  * cleanse-chime.wav — dreamy xylophone glissando on milestone fire

Run once with `python3 /app/scripts/generate_bonus_sfx.py` and commit
the WAVs. Outputs land in /app/frontend/assets/sounds/bonus/.
"""

import math
import random
import struct
import wave
from pathlib import Path

OUT_DIR = Path("/app/frontend/assets/sounds/bonus")
OUT_DIR.mkdir(parents=True, exist_ok=True)

SR = 22050


def write_wav(name: str, samples):
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 0.95 / peak
    data = b"".join(
        struct.pack("<h", int(max(-1, min(1, s * scale)) * 32767)) for s in samples
    )
    path = OUT_DIR / name
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)
    print(f"  → {path.name} ({len(data) // 2} samples, {len(data)} bytes)")


# ---- Rattle squeak ------------------------------------------------- #
# Short rising/falling sine around 480 Hz with a touch of saw harmonic
# so it reads as "rubber ducky" rather than a pure beep. ~110 ms.
def gen_squeak(duration: float = 0.11) -> list:
    n = int(SR * duration)
    out = []
    for i in range(n):
        t = i / SR
        # Pitch arch: 420 Hz → 680 Hz → 440 Hz
        p = t / duration
        f = 420 + math.sin(p * math.pi) * 260
        a = math.exp(-((p - 0.5) ** 2) * 10)  # bell envelope
        # Main sine + subtle saw to flavour it
        s = math.sin(2 * math.pi * f * t)
        saw = ((f * t) % 1) * 2 - 1
        out.append(a * (s * 0.85 + saw * 0.12))
    return out


# ---- Baby giggle --------------------------------------------------- #
# Four fast "hee" syllables. Each syllable is a short high sine pulse
# with a slight pitch dip, modelled around 900 Hz.
def gen_giggle(duration: float = 0.9) -> list:
    out = [0.0] * int(SR * duration)
    syll = [0.02, 0.22, 0.42, 0.62]  # start times
    for start in syll:
        base = 850 + random.random() * 80
        for j in range(int(SR * 0.15)):
            idx = int((start + j / SR) * SR)
            if idx >= len(out):
                break
            t = j / SR
            # fast pitch drop within the syllable
            f = base - 80 * (t / 0.15)
            a = math.exp(-((t - 0.04) ** 2) * 1600)  # tight bell
            out[idx] += a * math.sin(2 * math.pi * f * t) * 0.9
            # breathy top partial
            out[idx] += a * math.sin(2 * math.pi * (f * 2) * t) * 0.2
    return out


# ---- Cleanse chime ------------------------------------------------- #
# Xylophone-style three-note major-chord gliss. For milestones and
# Naptime Rush trigger. ~0.6 s.
def gen_cleanse() -> list:
    out = [0.0] * int(SR * 0.6)
    notes = [(0.00, 660), (0.10, 880), (0.22, 1174)]  # E-A-D-ish
    for start, f in notes:
        for j in range(int(SR * 0.35)):
            idx = int((start + j / SR) * SR)
            if idx >= len(out):
                break
            t = j / SR
            a = math.exp(-t * 7.5)
            # Soft sine + wood-grain odd harmonic
            s = math.sin(2 * math.pi * f * t) * 0.9
            s += math.sin(2 * math.pi * (f * 3.1) * t) * 0.15 * math.exp(-t * 14)
            out[idx] += a * s
    return out


print("Generating Baby Basha Germ sfx")
random.seed(42)
write_wav("rattle-squeak.wav", gen_squeak())
write_wav("giggle.wav", gen_giggle())
write_wav("cleanse-chime.wav", gen_cleanse())
print("Done.")
