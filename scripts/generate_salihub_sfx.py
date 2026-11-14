"""
SALIHUB — procedural sound effects for the spin-to-pick wheel.
Pure stdlib (math/struct/wave). Generates two short WAVs:

  * peg-click.wav   — ~40ms tight wooden tick, fired once per peg as
                      the wheel rotates past the top marker. Designed
                      to stack-play at ~15-20 Hz without smearing.
  * landed-chime.wav — ~900ms celebratory ascending arpeggio with a
                      shimmer tail, played once when the wheel settles.

Run with `python3 /app/scripts/generate_salihub_sfx.py`. Outputs land
in /app/frontend/assets/sounds/salihub/.
"""

import math
import struct
import wave
from pathlib import Path

OUT_DIR = Path("/app/frontend/assets/sounds/salihub")
OUT_DIR.mkdir(parents=True, exist_ok=True)

SR = 22050


def write_wav(name: str, samples):
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 0.9 / peak
    data = b"".join(
        struct.pack("<h", int(max(-1, min(1, s * scale)) * 32767))
        for s in samples
    )
    path = OUT_DIR / name
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)
    print(f"  → {path.name} ({len(data) // 2} samples, {len(data)} bytes)")


# ---- Peg click ----------------------------------------------------- #
# A roulette peg tick. Short burst of a high sine + a tiny band of
# filtered noise so it reads as "wood tapping wood" rather than a pure
# beep. ~40 ms.
def gen_peg_click(duration: float = 0.04) -> list:
    n = int(SR * duration)
    out = []
    prev_noise = 0.0
    for i in range(n):
        t = i / SR
        p = t / duration
        # Very fast exponential decay — the whole thing is a pluck.
        a = math.exp(-p * 35)
        # Core pitch glides 1900 Hz → 1400 Hz over the tick.
        f = 1900 - 500 * p
        tone = math.sin(2 * math.pi * f * t) * 0.75
        # Odd harmonic flavours it as "wood" not glass.
        tone += math.sin(2 * math.pi * (f * 2.1) * t) * 0.15
        # Lightly low-pass filtered noise bed.
        import random as _r
        noise = (_r.random() * 2 - 1)
        noise = 0.6 * noise + 0.4 * prev_noise  # 1st-order LPF
        prev_noise = noise
        out.append(a * (tone + noise * 0.18))
    return out


# ---- Landed chime -------------------------------------------------- #
# Cheerful ascending major arpeggio (C4-E4-G4-C5) with a shimmer octave
# overlay on the final note. ~0.85 s.
def gen_landed_chime(duration: float = 0.85) -> list:
    out = [0.0] * int(SR * duration)
    # (start_sec, freq_hz, note_duration_sec, gain)
    notes = [
        (0.00, 523.25, 0.45, 0.9),   # C5
        (0.09, 659.25, 0.45, 0.85),  # E5
        (0.18, 783.99, 0.60, 0.9),   # G5
        (0.28, 1046.50, 0.55, 1.0),  # C6 — the "arrival" note
    ]
    for start, f, dur, gain in notes:
        n = int(SR * dur)
        for j in range(n):
            t = j / SR
            idx = int((start + t) * SR)
            if idx >= len(out):
                break
            # Pluck-ish envelope: fast attack, long smooth decay.
            if t < 0.015:
                a = t / 0.015
            else:
                a = math.exp(-(t - 0.015) * 4.5)
            # Main sine + soft bell overtone that fades faster.
            s = math.sin(2 * math.pi * f * t) * 0.8
            s += math.sin(2 * math.pi * (f * 2) * t) * 0.18 * math.exp(-t * 9)
            # Slight 3rd harmonic shimmer only on the final note.
            if f > 1000:
                s += math.sin(2 * math.pi * (f * 3) * t) * 0.09 * math.exp(-t * 7)
            out[idx] += a * s * gain
    # Gentle master envelope so the tail doesn't clip.
    n_total = len(out)
    for i in range(n_total):
        # Fade out the final 60 ms for a soft tail.
        tail_i = n_total - i
        if tail_i < int(0.06 * SR):
            out[i] *= tail_i / (0.06 * SR)
    return out


print("Generating SALIHUB spin sfx")
write_wav("peg-click.wav", gen_peg_click())
write_wav("landed-chime.wav", gen_landed_chime())
print("Done.")
