"""
One-shot script to synthesize High Seas boat sound effects procedurally.
Pure stdlib — no external API, no network. Produces short WAV files
that expo-audio can loop/play offline.

Outputs into /app/frontend/assets/sounds/high-seas/.

Run once, commit the audio files, this script can then be discarded.
"""

import math
import random
import struct
import wave
from pathlib import Path

OUT_DIR = Path("/app/frontend/assets/sounds/high-seas")
OUT_DIR.mkdir(parents=True, exist_ok=True)

SR = 22050  # sample rate — plenty for muffled boat growl


def write_wav(name: str, samples: list[float]) -> None:
    # Normalise to avoid clipping, then convert to 16-bit PCM.
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 0.95 / peak
    data = b"".join(struct.pack("<h", int(max(-1, min(1, s * scale)) * 32767)) for s in samples)
    path = OUT_DIR / name
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data)
    print(f"  → {path.name} ({len(data) // 2} samples, {len(data)} bytes)")


# ---- Idle burble ---------------------------------------------------
# Low rumbly 4-cylinder sitting at the dock — three detuned saws
# around 90-100 Hz with slow amplitude modulation at ~3 Hz.
def gen_idle(duration: float = 1.5) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        burble = math.sin(2 * math.pi * 3.1 * t) * 0.45 + 0.55
        v = (
            math.sin(2 * math.pi * 92 * t) * 0.35
            + math.sin(2 * math.pi * 97 * t) * 0.3
            + math.sin(2 * math.pi * 181 * t) * 0.15
            + (random.random() * 2 - 1) * 0.08
        )
        out[i] = v * burble
    # Fade ends so the loop seams don't click.
    _fade_ends(out, int(SR * 0.02))
    return out


# ---- Outboards at throttle -----------------------------------------
# Three tiers: low / mid / high. Each is a buzzy saw-plus-noise mix
# climbing in fundamental and brightness.
def gen_outboards(duration: float, fund: float, noise_mix: float) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        # Core engine growl — fundamental + two harmonics
        v = (
            math.sin(2 * math.pi * fund * t) * 0.5
            + math.sin(2 * math.pi * fund * 2 * t) * 0.25
            + math.sin(2 * math.pi * fund * 3 * t) * 0.12
        )
        # Four-engine beat — slight amplitude ripple at ~8 Hz
        v *= 0.8 + 0.2 * math.sin(2 * math.pi * 8 * t)
        v += (random.random() * 2 - 1) * noise_mix
        out[i] = v
    _fade_ends(out, int(SR * 0.02))
    return out


# ---- Splash / crash ------------------------------------------------
# Short filtered white noise bursts. Splash = softer+brighter;
# crash = harder low-end thump then noise tail.
def gen_splash(duration: float = 0.6) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    # Running one-pole lowpass state for colour
    lp = 0.0
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 4.5)
        raw = (random.random() * 2 - 1)
        # Bright splash — mostly highs so blend raw with its lp residue
        lp = lp * 0.4 + raw * 0.6
        out[i] = (raw - lp * 0.3) * env * 0.9
    return out


def gen_crash(duration: float = 0.9) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    lp = 0.0
    for i in range(n):
        t = i / SR
        thump_env = math.exp(-t * 7)
        tail_env = math.exp(-t * 2.8)
        thump = math.sin(2 * math.pi * 55 * t) * thump_env
        raw = (random.random() * 2 - 1)
        lp = lp * 0.72 + raw * 0.28  # darker noise
        out[i] = thump * 0.8 + lp * tail_env * 0.6
    return out


# ---- Start horn ----------------------------------------------------
# Low two-tone air horn, ~1.2s.
def gen_horn(duration: float = 1.1) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = _env_attack_release(t, duration, attack=0.08, release=0.25)
        v = (
            math.sin(2 * math.pi * 220 * t) * 0.6
            + math.sin(2 * math.pi * 294 * t) * 0.4
            + math.sin(2 * math.pi * 440 * t) * 0.15
        )
        out[i] = v * env
    return out


# ---- Buoy ding -----------------------------------------------------
# Short bell-like chime (~220ms) for "buoy cleared" or "buoy ahead".
def gen_buoy_ding(duration: float = 0.35) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 10)
        v = (
            math.sin(2 * math.pi * 880 * t) * 0.6
            + math.sin(2 * math.pi * 1320 * t) * 0.35
            + math.sin(2 * math.pi * 1760 * t) * 0.2
        )
        out[i] = v * env
    return out


# ---- Chequered-flag chime ------------------------------------------
# Rising 3-note arpeggio for race end.
def gen_victory(duration: float = 1.2) -> list[float]:
    n = int(duration * SR)
    out = [0.0] * n
    notes = [(0.0, 523), (0.35, 659), (0.7, 784)]  # C5 E5 G5
    for i in range(n):
        t = i / SR
        s = 0.0
        for start, freq in notes:
            dt = t - start
            if dt < 0 or dt > 0.5:
                continue
            env = math.exp(-dt * 5)
            s += math.sin(2 * math.pi * freq * dt) * env * 0.4
        out[i] = s
    return out


def _env_attack_release(
    t: float, dur: float, attack: float, release: float
) -> float:
    if t < attack:
        return t / attack
    if t > dur - release:
        return max(0.0, (dur - t) / release)
    return 1.0


def _fade_ends(arr: list[float], n: int) -> None:
    for i in range(min(n, len(arr))):
        f = i / n
        arr[i] *= f
        arr[-1 - i] *= f


def main() -> None:
    random.seed(1337)
    print("Synthesizing High Seas SFX...")
    write_wav("idle.wav", gen_idle(1.4))
    write_wav("outboards-low.wav", gen_outboards(0.9, fund=110, noise_mix=0.08))
    write_wav("outboards-mid.wav", gen_outboards(0.8, fund=165, noise_mix=0.12))
    write_wav("outboards-high.wav", gen_outboards(0.75, fund=235, noise_mix=0.18))
    write_wav("splash.wav", gen_splash(0.55))
    write_wav("crash.wav", gen_crash(0.9))
    write_wav("horn.wav", gen_horn(1.05))
    write_wav("buoy-ding.wav", gen_buoy_ding(0.32))
    write_wav("victory.wav", gen_victory(1.2))
    print("Done.")


if __name__ == "__main__":
    main()
