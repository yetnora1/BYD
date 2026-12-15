"""Synthesize the video's soundtrack: a soft electric-piano piece over a warm string pad. No downloads, no licences.

  python video/make_sfx.py   ->  video/public/sfx/music.wav
"""
import wave
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent / "public" / "sfx"
rng = np.random.default_rng(11)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def save(name, left, right):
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


def room(x, taps=((0.29, 0.30), (0.53, 0.20), (0.83, 0.12), (1.19, 0.07))):
    y = x.copy()
    for d, g in taps:
        n = int(d * SR)
        y[n:] += x[:-n] * g
    return y


def epiano(f, dur, vel):
    """Rhodes-like FM note: soft attack, bell-warm body, long decay."""
    t = np.arange(int(dur * SR)) / SR
    index = 1.3 * np.exp(-t / 0.35) + 0.15
    tone = np.sin(2 * np.pi * f * t + index * np.sin(2 * np.pi * f * t))
    env = np.clip(t / 0.018, 0, 1) * np.exp(-t / 1.9)
    return tone * env * vel


def music(seconds=92, bpm=76):
    # Dmaj9, Bm9, Gmaj9, A6: two bars each, broken chords in quarter notes
    chords = [[50, 57, 61, 64, 66], [47, 54, 57, 61, 62], [43, 50, 54, 57, 59], [45, 52, 54, 57, 61]]
    pattern = [0, 2, 4, 3, 1, 3, 4, 2]  # which chord tone each beat plays
    beat = 60 / bpm
    span = 8 * beat
    n = int(seconds * SR)
    t = np.arange(n) / SR
    left, right = np.zeros(n), np.zeros(n)
    for k in range(int(seconds / span) + 1):
        notes = chords[k % len(chords)]
        s0 = int(k * span * SR)
        if s0 >= n:
            break
        # string pad: three detuned saws per note, heavily filtered, slow swell
        s1 = min(n, int((k * span + span + 2.5) * SR))
        tt = t[s0:s1] - t[s0]
        env = np.clip(tt / 1.8, 0, 1) ** 1.6 * np.exp(-np.clip(tt - span, 0, None) / 0.9)
        pad = np.zeros(s1 - s0)
        for m in notes[1:4]:
            for det in (-0.004, 0.0, 0.004):
                ph = (hz(m) * (1 + det) * tt) % 1.0
                pad += 2 * ph - 1
        pad = pad * env * 0.012
        left[s0:s1] += pad; right[s0:s1] += np.roll(pad, 220)
        # warm bass on the root, held
        bass = np.sin(2 * np.pi * hz(notes[0] - 12) * tt) * env * 0.11
        left[s0:s1] += bass; right[s0:s1] += bass
        # electric piano: broken chord, gently humanized timing and touch, panned slightly per note
        for b, idx in enumerate(pattern):
            m = notes[idx] + 12
            start = s0 + int((b * beat + rng.uniform(-0.012, 0.012)) * SR)
            if start >= n or start < 0:
                continue
            vel = (0.20 if b % 4 == 0 else 0.15) * rng.uniform(0.85, 1.0)
            note = epiano(hz(m), 3.6, vel)
            end = min(n, start + len(note))
            pan = 0.5 + 0.18 * np.sin(idx * 1.3)
            left[start:end] += note[: end - start] * (1 - pan) * 2
            right[start:end] += note[: end - start] * pan * 2
    fade = np.clip(t / 2.5, 0, 1) * np.clip((seconds - t) / 4.5, 0, 1)
    left, right = room(lowpass(left * fade, 3400)), room(lowpass(right * fade, 3400))
    peak = max(np.abs(left).max(), np.abs(right).max())
    save("music", left / peak * 0.6, right / peak * 0.6)


if __name__ == "__main__":
    for old in OUT.glob("*.wav"):
        old.unlink()  # earlier mixes and effects: this soundtrack is music only
    music()
    print("wrote", sorted(p.name for p in OUT.glob("*.wav")))
