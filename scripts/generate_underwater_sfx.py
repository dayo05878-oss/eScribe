#!/usr/bin/env python3
"""
Underwater (SALIHUB "U") — procedural offline SFX generator.

Synthesizes every sound the Underwater game needs using pure DSP
(no network, no third-party models). Mirrors the High Seas shape
so sounds.ts can loop/cross-fade thruster layers and fire one-shots
without downloading anything at runtime.

Generated WAVs land in:
  /app/frontend/assets/sounds/underwater/

Run this once after cloning or after re-tuning parameters. No audio
server or GPU required — plain NumPy.
"""

import math
import os
import struct
import wave
from pathlib import Path

import numpy as np

OUT = Path("/app/frontend/assets/sounds/underwater")
OUT.mkdir(parents=True, exist_ok=True)

SR = 44100  # sample rate


# ----------------------------------------------------------------- #
# Low-level helpers                                                 #
# ----------------------------------------------------------------- #

def write_wav(path: Path, data: np.ndarray) -> None:
    """Write mono PCM16 WAV. Expects float in [-1, 1]."""
    clipped = np.clip(data, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(f"wrote {path.name} — {len(data)/SR:.2f}s")


def t_arr(secs: float) -> np.ndarray:
    return np.arange(int(secs * SR)) / SR


def envelope_attack_release(n: int, attack_ms: float, release_ms: float) -> np.ndarray:
    """AR envelope. Sustain fills the middle at 1.0."""
    a = max(1, int(attack_ms / 1000.0 * SR))
    r = max(1, int(release_ms / 1000.0 * SR))
    env = np.ones(n, dtype=np.float32)
    env[:a] = np.linspace(0, 1, a, dtype=np.float32)
    env[-r:] = np.linspace(1, 0, r, dtype=np.float32)
    return env


def brown_noise(n: int, seed: int = 0) -> np.ndarray:
    """Brownian (1/f^2-ish) noise — deep rumble."""
    rng = np.random.default_rng(seed)
    white = rng.normal(0, 1, n).astype(np.float32)
    # leaky integrator
    out = np.zeros(n, dtype=np.float32)
    acc = 0.0
    leak = 0.995
    for i in range(n):
        acc = acc * leak + white[i] * 0.04
        out[i] = acc
    # normalize
    peak = max(1e-6, np.max(np.abs(out)))
    return out / peak


def pink_noise(n: int, seed: int = 0) -> np.ndarray:
    """Cheap pink-ish noise using Voss-ish method."""
    rng = np.random.default_rng(seed)
    rows = 8
    cols = n
    arr = rng.normal(0, 1, (rows, cols)).astype(np.float32)
    # Each row updates at a slower rate.
    for r in range(rows):
        step = 2 ** r
        for c in range(step, cols, step):
            arr[r, c:c + step] = arr[r, c]
    pink = arr.sum(axis=0)
    peak = max(1e-6, np.max(np.abs(pink)))
    return pink / peak


def biquad_lowpass(sig: np.ndarray, cutoff: float, q: float = 0.707) -> np.ndarray:
    """Simple RBJ biquad lowpass. One-pass, in-place not needed."""
    w0 = 2 * math.pi * cutoff / SR
    cos_w = math.cos(w0)
    sin_w = math.sin(w0)
    alpha = sin_w / (2 * q)
    b0 = (1 - cos_w) / 2
    b1 = 1 - cos_w
    b2 = (1 - cos_w) / 2
    a0 = 1 + alpha
    a1 = -2 * cos_w
    a2 = 1 - alpha
    b0 /= a0
    b1 /= a0
    b2 /= a0
    a1 /= a0
    a2 /= a0

    out = np.zeros_like(sig)
    x1 = x2 = y1 = y2 = 0.0
    for i, x in enumerate(sig):
        y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2 = x1
        x1 = x
        y2 = y1
        y1 = y
        out[i] = y
    return out


def biquad_highpass(sig: np.ndarray, cutoff: float, q: float = 0.707) -> np.ndarray:
    w0 = 2 * math.pi * cutoff / SR
    cos_w = math.cos(w0)
    sin_w = math.sin(w0)
    alpha = sin_w / (2 * q)
    b0 = (1 + cos_w) / 2
    b1 = -(1 + cos_w)
    b2 = (1 + cos_w) / 2
    a0 = 1 + alpha
    a1 = -2 * cos_w
    a2 = 1 - alpha
    b0 /= a0
    b1 /= a0
    b2 /= a0
    a1 /= a0
    a2 /= a0
    out = np.zeros_like(sig)
    x1 = x2 = y1 = y2 = 0.0
    for i, x in enumerate(sig):
        y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2 = x1
        x1 = x
        y2 = y1
        y1 = y
        out[i] = y
    return out


def normalize(sig: np.ndarray, peak: float = 0.9) -> np.ndarray:
    pk = max(1e-6, np.max(np.abs(sig)))
    return sig * (peak / pk)


# ----------------------------------------------------------------- #
# Looping thruster layers                                           #
# Four layers that cross-fade with speed: idle / low / mid / high   #
# Designed to loop seamlessly — 2-second slices with tiny fade.     #
# ----------------------------------------------------------------- #

def seamless_loop(sig: np.ndarray, fade_ms: float = 40.0) -> np.ndarray:
    f = int(fade_ms / 1000 * SR)
    if f * 2 >= len(sig):
        return sig
    # Cross-fade the start with the tail so the loop point matches.
    ramp_in = np.linspace(0, 1, f, dtype=np.float32)
    ramp_out = np.linspace(1, 0, f, dtype=np.float32)
    head = sig[:f].copy()
    tail = sig[-f:].copy()
    sig = sig.copy()
    sig[:f] = head * ramp_in + tail * ramp_out
    sig[-f:] = 0
    return sig[: len(sig) - f]


def thruster_idle(secs: float = 2.0) -> np.ndarray:
    n = int(secs * SR)
    # Deep bubble flow: filtered brown noise + slow LFO shimmer.
    bn = brown_noise(n, seed=11) * 0.9
    bn = biquad_lowpass(bn, 260.0, q=0.9)
    # Subtle wobble so the idle has life.
    t = t_arr(secs)
    lfo = 0.6 + 0.4 * np.sin(2 * math.pi * 0.35 * t)
    sig = bn * lfo
    # Tiny mid bump
    sig += 0.12 * np.sin(2 * math.pi * 52 * t) * (0.4 + 0.6 * np.sin(2 * math.pi * 0.8 * t))
    sig = normalize(sig, 0.55)
    return seamless_loop(sig)


def thruster_layer(secs: float, base_freq: float, color: float, seed: int) -> np.ndarray:
    """Generic looping thruster layer.

    base_freq controls the main hum partial.
    color is 0..1 — low color = darker, high = sizzlier.
    """
    n = int(secs * SR)
    t = t_arr(secs)
    # Layered partials with gentle detune for mechanical character.
    hum = (
        0.65 * np.sin(2 * math.pi * base_freq * t)
        + 0.3 * np.sin(2 * math.pi * base_freq * 1.5 * t + 0.4)
        + 0.18 * np.sin(2 * math.pi * base_freq * 2.0 * t + 1.1)
        + 0.1 * np.sin(2 * math.pi * base_freq * 3.0 * t + 0.6)
    )
    # Slow AM so it's not sterile.
    am = 0.75 + 0.25 * np.sin(2 * math.pi * 2.4 * t)
    hum *= am
    # Add filtered pink noise for the air/bubble layer.
    pn = pink_noise(n, seed=seed)
    pn = biquad_highpass(pn, 150.0 + 800 * color)
    pn = biquad_lowpass(pn, 400.0 + 2500 * color)
    sig = hum * 0.6 + pn * (0.25 + 0.4 * color)
    sig = normalize(sig, 0.75)
    return seamless_loop(sig)


# ----------------------------------------------------------------- #
# One-shots                                                          #
# ----------------------------------------------------------------- #

def chime(secs: float = 0.6) -> np.ndarray:
    """Soft system chime for text overlays. Two-tone bell."""
    n = int(secs * SR)
    t = t_arr(secs)
    # A clear high with a fifth for warmth.
    tone = (
        0.6 * np.sin(2 * math.pi * 1760 * t)
        + 0.4 * np.sin(2 * math.pi * 2637 * t)
        + 0.15 * np.sin(2 * math.pi * 3520 * t)
    )
    env = np.exp(-t * 3.2)
    sig = tone * env
    sig = normalize(sig, 0.45)
    return sig


def sonar_ping(secs: float = 1.6) -> np.ndarray:
    """Classic sonar — single tone chirp with long reverb tail."""
    n = int(secs * SR)
    t = t_arr(secs)
    # Short chirp down from 1200 to 800Hz over 60 ms, then sustained tone.
    chirp_len = int(0.06 * SR)
    freq = np.linspace(1200, 800, chirp_len)
    phase = 2 * math.pi * np.cumsum(freq) / SR
    chirp = np.sin(phase)
    # Pad with 820Hz sustain then exponential decay.
    sustain_len = int(0.5 * SR)
    sus_t = np.arange(sustain_len) / SR
    sustain = np.sin(2 * math.pi * 820 * sus_t)
    tail_len = n - chirp_len - sustain_len
    if tail_len < 0:
        tail_len = 0
    tail_t = np.arange(tail_len) / SR
    tail = np.sin(2 * math.pi * 820 * (tail_t + sustain_len / SR))
    sig = np.concatenate([chirp, sustain, tail])[:n]
    # Envelope: fast attack, hold chirp+sustain, long exp decay
    env = np.ones(n, dtype=np.float32)
    env[:chirp_len] = np.linspace(0, 1, chirp_len)
    # Decay after the sustain
    decay_start = chirp_len + sustain_len
    decay_len = n - decay_start
    if decay_len > 0:
        env[decay_start:] = np.exp(-np.arange(decay_len) / (0.35 * SR))
    sig = sig * env
    # Simple comb-filter reverb for underwater feel.
    delay_samples = int(0.12 * SR)
    pad = delay_samples * 2
    rev = np.zeros(n + pad, dtype=np.float32)
    rev[:n] += sig
    rev[delay_samples:delay_samples + n] += sig * 0.5
    rev[delay_samples * 2:delay_samples * 2 + n] += sig * 0.25
    rev = rev[:n]
    return normalize(rev, 0.6)


def bubble_burst(secs: float = 0.4, seed: int = 3) -> np.ndarray:
    """Short splashy bubble — pink noise with quick AR."""
    n = int(secs * SR)
    pn = pink_noise(n, seed=seed)
    pn = biquad_highpass(pn, 400)
    pn = biquad_lowpass(pn, 3500)
    env = np.exp(-t_arr(secs) * 7.0)
    sig = pn * env
    return normalize(sig, 0.75)


def bubble_rush(secs: float = 2.0) -> np.ndarray:
    """Emergency ascent — sustained bubble turbulence."""
    n = int(secs * SR)
    pn = pink_noise(n, seed=22)
    pn = biquad_highpass(pn, 300)
    pn = biquad_lowpass(pn, 4200)
    # Modulate amplitude with a slow swell.
    t = t_arr(secs)
    swell = 0.4 + 0.6 * np.sin(2 * math.pi * 0.5 * t) ** 2
    sig = pn * swell
    env = envelope_attack_release(n, 120, 400)
    sig = sig * env
    return normalize(sig, 0.75)


def creature_impact(secs: float = 0.5) -> np.ndarray:
    """Dull low thump + squelchy transient (tentacle slam / pike bash)."""
    n = int(secs * SR)
    t = t_arr(secs)
    # Low thump: 60Hz with downward pitch sweep.
    sweep = np.exp(-t * 18) * 60 + 20
    phase = 2 * math.pi * np.cumsum(sweep) / SR
    thump = np.sin(phase) * np.exp(-t * 11)
    # Mid snap for impact edge.
    snap = pink_noise(n, seed=5)
    snap = biquad_lowpass(snap, 1200)
    snap *= np.exp(-t * 20)
    sig = thump * 0.9 + snap * 0.5
    return normalize(sig, 0.9)


def pressure_groan(secs: float = 1.8) -> np.ndarray:
    """Hull stress — low creak with slow metallic resonance."""
    n = int(secs * SR)
    t = t_arr(secs)
    # Base groan is a low saw with slight pitch wander.
    freq = 80 + 10 * np.sin(2 * math.pi * 0.7 * t)
    phase = 2 * math.pi * np.cumsum(freq) / SR
    saw = 2 * (phase / (2 * math.pi) - np.floor(0.5 + phase / (2 * math.pi)))
    # Band-limit to kill aliasing.
    saw = biquad_lowpass(saw, 600)
    # Add metallic resonance (a couple of ringing partials).
    ring = (
        0.3 * np.sin(2 * math.pi * 220 * t) * np.exp(-t * 2.5)
        + 0.2 * np.sin(2 * math.pi * 330 * t) * np.exp(-t * 2.0)
    )
    env = envelope_attack_release(n, 180, 500)
    sig = (saw * 0.6 + ring) * env
    return normalize(sig, 0.75)


def torch_sizzle(secs: float = 2.0) -> np.ndarray:
    """Looping torch flame on wet net — bubbly sizzle (L9)."""
    n = int(secs * SR)
    pn = pink_noise(n, seed=7)
    pn = biquad_highpass(pn, 700)
    pn = biquad_lowpass(pn, 5500)
    # Add crackle — random spikes
    rng = np.random.default_rng(17)
    crackle = np.zeros(n, dtype=np.float32)
    for _ in range(int(secs * 40)):
        idx = rng.integers(0, n - 100)
        crackle[idx:idx + 60] += rng.normal(0, 1, 60) * np.exp(-np.arange(60) / 20) * 0.6
    sig = pn * 0.6 + crackle * 0.35
    sig = normalize(sig, 0.6)
    return seamless_loop(sig)


def implosion(secs: float = 1.6) -> np.ndarray:
    """Hull implosion — big low crunch, long tail."""
    n = int(secs * SR)
    t = t_arr(secs)
    # Pitch sweep down from 120 to 30Hz, heavy.
    freq = 120 * np.exp(-t * 2.2) + 25
    phase = 2 * math.pi * np.cumsum(freq) / SR
    low = np.sin(phase)
    # Noise crunch on top.
    pn = pink_noise(n, seed=9)
    pn = biquad_lowpass(pn, 800)
    pn *= np.exp(-t * 1.6)
    # Debris hiss tail.
    hiss = pink_noise(n, seed=10)
    hiss = biquad_highpass(hiss, 2000) * np.exp(-t * 0.8)
    env = np.exp(-t * 1.3)
    env[: int(0.02 * SR)] = np.linspace(0, 1, int(0.02 * SR))
    sig = (low * 1.1 + pn * 0.8 + hiss * 0.3) * env
    return normalize(sig, 0.95)


def victory(secs: float = 1.6) -> np.ndarray:
    """Short triumphant arpeggio — three bell tones ascending."""
    n = int(secs * SR)
    t = t_arr(secs)
    sig = np.zeros(n, dtype=np.float32)
    for i, f in enumerate([523, 659, 784, 988]):  # C5 E5 G5 B5
        start = int((i * 0.18) * SR)
        length = n - start
        if length <= 0:
            continue
        tt = np.arange(length) / SR
        tone = np.sin(2 * math.pi * f * tt) * 0.8 + np.sin(2 * math.pi * f * 2 * tt) * 0.3
        env = np.exp(-tt * 3.0)
        sig[start:] += tone * env * 0.5
    return normalize(sig, 0.75)


def warning_pulse(secs: float = 0.5) -> np.ndarray:
    """Two-tone warning bleep — for beacon prompt + integrity alerts."""
    n = int(secs * SR)
    t = t_arr(secs)
    half = n // 2
    t1 = t[:half]
    t2 = t[half:]
    tone_a = np.sin(2 * math.pi * 880 * t1)
    tone_b = np.sin(2 * math.pi * 660 * (t2 - t2[0]))
    sig = np.concatenate([tone_a, tone_b])[:n]
    # Short AR on each half.
    env = np.zeros(n, dtype=np.float32)
    seg = max(1, int(0.015 * SR))
    env[:seg] = np.linspace(0, 1, seg)
    env[seg:half - seg] = 1
    env[half - seg:half] = np.linspace(1, 0, seg)
    env[half:half + seg] = np.linspace(0, 1, seg)
    env[half + seg:n - seg] = 1
    env[n - seg:] = np.linspace(1, 0, seg)
    return normalize(sig * env, 0.6)


# ----------------------------------------------------------------- #
# Main                                                               #
# ----------------------------------------------------------------- #

def main() -> None:
    print(f"Underwater SFX → {OUT}")

    write_wav(OUT / "idle.wav", thruster_idle(2.0))
    write_wav(OUT / "thruster-low.wav", thruster_layer(2.0, 72.0, 0.15, seed=1))
    write_wav(OUT / "thruster-mid.wav", thruster_layer(2.0, 108.0, 0.45, seed=2))
    write_wav(OUT / "thruster-high.wav", thruster_layer(2.0, 148.0, 0.85, seed=3))

    write_wav(OUT / "chime.wav", chime(0.6))
    write_wav(OUT / "sonar.wav", sonar_ping(1.6))
    write_wav(OUT / "bubble.wav", bubble_burst(0.4, seed=4))
    write_wav(OUT / "bubble-rush.wav", bubble_rush(2.0))
    write_wav(OUT / "impact.wav", creature_impact(0.5))
    write_wav(OUT / "groan.wav", pressure_groan(1.8))
    write_wav(OUT / "torch.wav", torch_sizzle(2.0))
    write_wav(OUT / "implosion.wav", implosion(1.6))
    write_wav(OUT / "victory.wav", victory(1.6))
    write_wav(OUT / "warning.wav", warning_pulse(0.5))

    print("done")


if __name__ == "__main__":
    main()
