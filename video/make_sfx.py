"""Synthesize the video's sound: a calm ambient music bed and two soft effects. No downloads, no licences.

  python video/make_sfx.py   ->  video/public/sfx/{music,swell,bloom}.wav
"""
import wave
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent / "public" / "sfx"
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def save(name, left, right=None):
    right = left if right is None else right
    data = np.clip(np.stack([left, right], axis=1), -1, 1)
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((data * 32767).astype("<i2").tobytes())


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def space(x, delays=((0.37, 0.32), (0.74, 0.18), (1.11, 0.09))):
    """A soft echo tail, so the pad sounds like it sits in a room."""
    y = x.copy()
    for d, g in delays:
        n = int(d * SR)
        y[n:] += x[:-n] * g
    return y


def music(seconds=92):
    """Slow ambient pad: Cmaj9, Am9, Fmaj9, Em7, six seconds each, long fades, held sub bass, no beat."""
    chords = [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 48, 52, 55, 57], [40, 47, 50, 55, 59]]
    span, attack, release = 6.0, 2.4, 2.8
    n = int(seconds * SR)
    t = np.arange(n) / SR
    left, right = np.zeros(n), np.zeros(n)
    for k in range(int(seconds / span) + 1):
        notes = chords[k % len(chords)]
        s0 = int(k * span * SR)
        if s0 >= n:
            break
        s1 = min(n, int((k * span + span + release) * SR))
        tt = t[s0:s1] - t[s0]
        env = np.clip(tt / attack, 0, 1) ** 1.5 * np.exp(-np.clip(tt - span, 0, None) / (release / 3))
        for j, m in enumerate(notes):
            f = hz(m + 12)
            drift = 1 + 0.15 * np.sin(2 * np.pi * (0.07 + 0.02 * j) * tt + j)  # each voice breathes slowly
            l = np.sin(2 * np.pi * f * 1.002 * tt) + 0.18 * np.sin(2 * np.pi * 2 * f * tt + 0.5)
            r = np.sin(2 * np.pi * f * 0.998 * tt + 0.3) + 0.18 * np.sin(2 * np.pi * 2 * f * tt + 0.9)
            left[s0:s1] += env * drift * l * 0.055
            right[s0:s1] += env * drift * r * 0.055
        top = hz(notes[-1] + 24)  # a faint shimmer an octave above, with slow tremolo
        shimmer = env * np.sin(2 * np.pi * top * tt) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.25 * tt)) * 0.012
        left[s0:s1] += shimmer; right[s0:s1] += shimmer
        sub = env * np.sin(2 * np.pi * hz(notes[0] - 12) * tt) * 0.09  # held, not pulsed
        left[s0:s1] += sub; right[s0:s1] += sub
    fade = np.clip(t / 3.0, 0, 1) * np.clip((seconds - t) / 4.0, 0, 1)
    left, right = space(lowpass(left * fade, 2200)), space(lowpass(right * fade, 2200))
    peak = max(np.abs(left).max(), np.abs(right).max())
    save("music", left / peak * 0.55, right / peak * 0.55)


def swell(d=1.4):
    """Soft air swell for scene changes: filtered noise, slow in, slow out."""
    n = int(d * SR); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    x = lowpass(lowpass(noise, 700), 700) * np.sin(np.pi * t / d) ** 3
    x = space(x, ((0.21, 0.25), (0.42, 0.12)))
    save("swell", x / np.abs(x).max() * 0.4, np.roll(x, 140) / np.abs(x).max() * 0.4)


def bloom(d=3.2):
    """Warm low bloom for the opening and the call to action."""
    n = int(d * SR); t = np.arange(n) / SR
    env = np.clip(t / 0.5, 0, 1) ** 2 * np.exp(-np.clip(t - 0.5, 0, None) / 1.1)
    x = (np.sin(2 * np.pi * hz(36) * t) + 0.5 * np.sin(2 * np.pi * hz(43) * t) + 0.25 * np.sin(2 * np.pi * hz(48) * t)) * env
    x = space(lowpass(x, 900))
    save("bloom", x / np.abs(x).max() * 0.6)


if __name__ == "__main__":
    for old in OUT.glob("*.wav"):
        if old.stem in ("whoosh", "click", "hit"):
            old.unlink()  # sounds from the earlier, punchier mix
    music(); swell(); bloom()
    print("wrote", sorted(p.name for p in OUT.glob("*.wav")))
