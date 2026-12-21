"""Generates 5 royalty-free stereo Christmas & family adventure MP3 tracks for StoryCast."""
import math
import os
import random
import struct
import subprocess
import wave
from pathlib import Path

SR = 44100
OUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def note_freq(midi: int) -> float:
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def add_bell_note(buf_l, buf_r, start_s: float, dur_s: float, midi: int, amp: float, pan: float = 0.0, bright: float = 0.35):
    freq = note_freq(midi)
    n0 = int(start_s * SR)
    n_len = int(dur_s * SR)
    end = min(len(buf_l), n0 + n_len)
    lg = amp * math.sqrt(0.5 * (1.0 - pan))
    rg = amp * math.sqrt(0.5 * (1.0 + pan))
    for i in range(max(0, n0), end):
        t = (i - n0) / SR
        att = min(1.0, t / 0.012)
        dec = math.exp(-t * (2.4 / max(0.25, dur_s)))
        env = att * dec
        v = (
            math.sin(2.0 * math.pi * freq * t)
            + bright * 0.55 * math.sin(2.0 * math.pi * freq * 2.0 * t) * math.exp(-t * 4.0)
            + bright * 0.25 * math.sin(2.0 * math.pi * freq * 3.0 * t) * math.exp(-t * 6.5)
        ) * env
        buf_l[i] += v * lg
        buf_r[i] += v * rg


def add_warm_pad(buf_l, buf_r, start_s: float, dur_s: float, midis: list[int], amp: float):
    n0 = int(start_s * SR)
    n_len = int(dur_s * SR)
    end = min(len(buf_l), n0 + n_len)
    freqs = [note_freq(m) for m in midis]
    for i in range(max(0, n0), end):
        t = (i - n0) / SR
        att = min(1.0, t / 0.35)
        rel = min(1.0, (dur_s - t) / 0.45) if t > dur_s - 0.45 else 1.0
        env = max(0.0, att * rel)
        s_l = 0.0
        s_r = 0.0
        for idx, f in enumerate(freqs):
            detune = 1.0 + (0.002 if idx % 2 == 0 else -0.002)
            s_l += math.sin(2.0 * math.pi * f * t) + 0.22 * math.sin(2.0 * math.pi * f * 2.0 * t)
            s_r += math.sin(2.0 * math.pi * f * detune * t) + 0.22 * math.sin(2.0 * math.pi * f * 2.0 * detune * t)
        scale = (amp / len(freqs)) * env
        buf_l[i] += s_l * scale
        buf_r[i] += s_r * scale


def add_sleigh_shaker(buf_l, buf_r, start_s: float, amp: float, pan: float = 0.0):
    n0 = int(start_s * SR)
    n_len = int(0.09 * SR)
    end = min(len(buf_l), n0 + n_len)
    rng = random.Random(n0)
    lg = amp * math.sqrt(0.5 * (1.0 - pan))
    rg = amp * math.sqrt(0.5 * (1.0 + pan))
    for i in range(max(0, n0), end):
        t = (i - n0) / SR
        env = math.exp(-t * 36.0)
        # Metallic jingle ring + subtle high shimmer
        jingle = (
            math.sin(2.0 * math.pi * 4186.0 * t) * 0.4
            + math.sin(2.0 * math.pi * 5274.0 * t) * 0.35
            + (rng.uniform(-1.0, 1.0) * 0.25)
        ) * env
        buf_l[i] += jingle * lg
        buf_r[i] += jingle * rg


def save_mp3(name: str, buf_l: list[float], buf_r: list[float]):
    peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
    gain = 0.88 / peak
    wav_path = OUT_DIR / f"_{name}.wav"
    mp3_path = OUT_DIR / f"{name}.mp3"

    frames = bytearray()
    for l, r in zip(buf_l, buf_r):
        il = max(-32767, min(32767, int(l * gain * 32767)))
        ir = max(-32767, min(32767, int(r * gain * 32767)))
        frames += struct.pack("<hh", il, ir)

    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(bytes(frames))

    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav_path), "-c:a", "libmp3lame", "-b:a", "192k", str(mp3_path)],
        check=True,
    )
    wav_path.unlink(missing_ok=True)
    print(f"Generated {mp3_path.name} ({mp3_path.stat().st_size // 1024} KB)")


def build_christmas_sleigh_bells():
    dur = 24.0
    n = int(dur * SR)
    bl, br = [0.0] * n, [0.0] * n
    beat = 0.5  # 120 BPM
    chords = [
        [55, 59, 62],  # G
        [60, 64, 67],  # C
        [57, 60, 64],  # Am
        [50, 57, 62],  # D
    ]
    melody = [
        71, 71, 71, 74, 71, 67, 69, 71,
        72, 72, 72, 74, 72, 71, 69, 67,
        69, 71, 72, 74, 76, 74, 72, 71,
        74, 71, 69, 67, 71, 74, 79, 74,
    ]
    for bar in range(12):
        ch = chords[bar % len(chords)]
        add_warm_pad(bl, br, bar * 4 * beat, 4 * beat, ch, 0.24)
        add_bell_note(bl, br, bar * 4 * beat, 1.4, ch[0] - 12, 0.26, pan=-0.1, bright=0.1)
        for sub in range(8):
            t = (bar * 4 + sub * 0.5) * beat
            add_sleigh_shaker(bl, br, t, 0.14 if sub % 2 == 0 else 0.08, pan=-0.25 if sub % 2 == 0 else 0.25)
    for idx in range(48):
        m = melody[idx % len(melody)]
        add_bell_note(bl, br, idx * beat, beat * 1.15, m, 0.34, pan=0.15 * math.sin(idx), bright=0.45)
    save_mp3("christmas_sleigh_bells", bl, br)


def build_holiday_music_box():
    dur = 24.0
    n = int(dur * SR)
    bl, br = [0.0] * n, [0.0] * n
    step = 0.35
    chords = [[53, 57, 60], [58, 62, 65], [55, 58, 62], [48, 55, 60]]
    arp = [77, 81, 84, 81, 79, 81, 86, 84, 77, 79, 81, 84, 81, 79, 77, 72]
    for bar in range(8):
        add_warm_pad(bl, br, bar * 3.0, 3.0, chords[bar % len(chords)], 0.22)
    for i in range(int(dur / step)):
        m = arp[i % len(arp)]
        add_bell_note(bl, br, i * step, 1.25, m, 0.30, pan=0.35 * math.sin(i * 0.7), bright=0.6)
    save_mp3("holiday_music_box_lullaby", bl, br)


def build_snowy_wonder_waltz():
    dur = 24.0
    n = int(dur * SR)
    bl, br = [0.0] * n, [0.0] * n
    beat = 0.55  # 3/4 waltz
    chords = [[50, 54, 57], [55, 59, 62], [57, 61, 64], [50, 54, 57]]
    mel = [74, 78, 81, 79, 78, 76, 74, 76, 78, 81, 83, 81]
    for bar in range(14):
        ch = chords[bar % len(chords)]
        t0 = bar * 3 * beat
        add_warm_pad(bl, br, t0, 3 * beat, ch, 0.23)
        add_bell_note(bl, br, t0, 1.1, ch[0] - 12, 0.24, pan=-0.15, bright=0.15)
        add_bell_note(bl, br, t0 + beat, 0.7, ch[1] + 12, 0.16, pan=0.2, bright=0.35)
        add_bell_note(bl, br, t0 + 2 * beat, 0.7, ch[2] + 12, 0.16, pan=-0.2, bright=0.35)
        add_sleigh_shaker(bl, br, t0, 0.10, pan=0.0)
        add_bell_note(bl, br, t0, 1.4, mel[bar % len(mel)], 0.34, pan=0.1, bright=0.5)
    save_mp3("snowy_wonder_waltz", bl, br)


def build_upbeat_dino_adventure():
    dur = 22.0
    n = int(dur * SR)
    bl, br = [0.0] * n, [0.0] * n
    beat = 0.45  # 133 BPM upbeat bounce
    chords = [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]]
    riff = [72, 76, 79, 76, 81, 79, 76, 74, 72, 74, 76, 79, 84, 79, 76, 72]
    for bar in range(12):
        ch = chords[bar % len(chords)]
        t0 = bar * 4 * beat
        add_warm_pad(bl, br, t0, 4 * beat, ch, 0.20)
        for b in range(4):
            add_bell_note(bl, br, t0 + b * beat, 0.4, ch[0] - 12 if b % 2 == 0 else ch[2] - 12, 0.28, bright=0.15)
    for i in range(48):
        add_bell_note(bl, br, i * beat, beat * 0.85, riff[i % len(riff)], 0.36, pan=0.25 * math.cos(i), bright=0.5)
    save_mp3("upbeat_dino_adventure", bl, br)


def build_cosmic_rocket_wonder():
    dur = 22.0
    n = int(dur * SR)
    bl, br = [0.0] * n, [0.0] * n
    beat = 0.52
    chords = [[57, 61, 64], [50, 54, 57], [52, 56, 59], [57, 61, 64]]
    stars = [81, 85, 88, 85, 83, 81, 76, 81, 88, 93, 88, 85]
    for bar in range(10):
        add_warm_pad(bl, br, bar * 4 * beat, 4 * beat, chords[bar % len(chords)], 0.26)
    for i in range(40):
        add_bell_note(bl, br, i * beat, 1.3, stars[i % len(stars)], 0.28, pan=0.4 * math.sin(i * 0.9), bright=0.65)
    save_mp3("cosmic_rocket_wonder", bl, br)


if __name__ == "__main__":
    build_christmas_sleigh_bells()
    build_holiday_music_box()
    build_snowy_wonder_waltz()
    build_upbeat_dino_adventure()
    build_cosmic_rocket_wonder()
