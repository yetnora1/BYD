"""Synthesize the video's sound: a soft chord-pad music bed and three effects. No downloads, no licences.

  python video/make_sfx.py   ->  video/public/sfx/{music,whoosh,click,hit}.wav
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
    data = np.stack([left, right], axis=1)
    data = np.clip(data, -1, 1)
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


def music(seconds=110, bpm=96):
    """Warm four-chord pad with a soft bass pulse: Cmaj9, Am9, Fmaj7, G6, two bars each."""
    chords = [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 48, 52, 55, 57], [43, 50, 52, 55, 59]]
    bar = 4 * 60 / bpm
    n = int(seconds * SR)
    t = np.arange(n) / SR
    left, right = np.zeros(n), np.zeros(n)
    span = 2 * bar
    for k in range(int(seconds / span) + 1):
        notes = chords[k % len(chords)]
        s0 = int(k * span * SR); s1 = min(n, int((k + 1) * span * SR + 1.2 * SR))
        if s0 >= n:
            break
        tt = t[s0:s1] - t[s0]
        env = np.minimum(1, tt / 1.1) * np.exp(-np.maximum(0, tt - span) / 0.5)
        for j, m in enumerate(notes):
            f = hz(m + 12)
            voice = 0.6 * np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(2 * np.pi * 2 * f * tt + 0.4)
            left[s0:s1] += env * voice * np.sin(2 * np.pi * 0.11 * tt + j) * 0.05 + env * np.sin(2 * np.pi * f * 1.003 * tt) * 0.045
            right[s0:s1] += env * voice * np.cos(2 * np.pi * 0.13 * tt + j) * 0.05 + env * np.sin(2 * np.pi * f * 0.997 * tt) * 0.045
        root = hz(notes[0] - 12)
        for b in range(8):  # soft bass pulse on each beat of the two bars
            b0 = s0 + int(b * bar / 4 * SR); b1 = min(n, b0 + int(0.42 * SR))
            if b0 >= n:
                break
            bt = t[b0:b1] - t[b0]
            pulse = np.sin(2 * np.pi * root * bt) * np.exp(-bt / 0.16) * (0.16 if b % 2 == 0 else 0.08)
            left[b0:b1] += pulse; right[b0:b1] += pulse
    fade = np.minimum(1, t / 2.0) * np.minimum(1, (seconds - t) / 3.0)
    left, right = lowpass(left * fade, 3200), lowpass(right * fade, 3200)
    peak = max(np.abs(left).max(), np.abs(right).max())
    save("music", left / peak * 0.5, right / peak * 0.5)


def whoosh(d=0.55):
    n = int(d * SR); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    sweep = lowpass(noise, 900) * 0.6 + lowpass(noise, 2600) * np.linspace(0, 1, n) * 0.5
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    x = sweep * env
    save("whoosh", x / np.abs(x).max() * 0.55, np.roll(x, 90) / np.abs(x).max() * 0.55)


def click(d=0.07):
    n = int(d * SR); t = np.arange(n) / SR
    f = np.linspace(1500, 900, n)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.014)
    save("click", x * 0.45)


def hit(d=0.9):
    n = int(d * SR); t = np.arange(n) / SR
    f = np.linspace(95, 48, n)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.28) + lowpass(rng.standard_normal(n), 400) * np.exp(-t / 0.05) * 0.3
    save("hit", x / np.abs(x).max() * 0.7)


if __name__ == "__main__":
    music(); whoosh(); click(); hit()
    print("wrote", sorted(p.name for p in OUT.glob("*.wav")))
