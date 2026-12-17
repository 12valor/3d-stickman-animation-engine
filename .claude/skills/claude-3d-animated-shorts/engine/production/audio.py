"""Build a stereo mix from frame-addressed audio events and aligned narration."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal


RATE = 48_000
SOUND_BANK = {
    name: Path(__file__).resolve().parent / "sounds" / f"{name}.flac"
    for name in ("woosh", "ding", "shine", "pop")
}
PRESETS = {
    # Low/high noise frequencies, tonal frequency, attack fraction, noise weight.
    "whoosh": (130, 2800, 115, .44, .90),
    "swish": (500, 4800, 185, .37, .93),
    "impact": (105, 1600, 57, .02, .28),
    "footstep": (75, 1100, 93, .06, .64),
    "cloth": (280, 3500, 230, .28, .96),
    "handling": (420, 3400, 185, .12, .84),
    "mechanical": (520, 3200, 580, .04, .63),
    "water": (340, 5200, 260, .11, .92),
    "debris": (180, 4000, 135, .07, .83),
    "tension": (80, 450, 86, .66, .18),
    "reveal": (350, 2100, 330, .14, .10),
    "comedy": (220, 1800, 230, .08, .15),
    "ambience": (110, 1600, 77, .28, .97),
}
LAYERS = {"narration", "music", "ambience", "foley", "object", "movement", "impact", "tension", "reveal", "comedy"}


def read_audio(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(RATE), "-ac", "2", "-f", "f32le", "-"],
        check=True, stdout=subprocess.PIPE,
    ).stdout
    return np.frombuffer(raw, dtype="<f4").reshape(-1, 2)


def effect(name, length, seed):
    lo, hi, frequency, attack, noise_weight = PRESETS[name]
    t = np.arange(length) / RATE
    phase = np.arange(length) / max(1, length - 1)
    noise = signal.sosfilt(
        signal.butter(2, [lo, hi], btype="bandpass", fs=RATE, output="sos"),
        np.random.default_rng(seed).standard_normal(length),
    )
    noise /= max(np.std(noise) * 3, .001)
    # A lowering pitch suggests weight and a rising pitch suggests an approach.
    sweep = .22 if attack > .30 else -.25
    tone = np.sin(2 * np.pi * frequency * t * (1 + sweep * phase))
    envelope = np.minimum(phase / attack, 1) * np.maximum((1 - phase) / (1 - attack), 0) ** 2
    return (noise_weight * noise + (1 - noise_weight) * tone) * envelope


def merge(target, source, start, limit, gain):
    length = min(len(target) - start, limit, len(source))
    if length > 0:
        target[start:start + length] += source[:length] * gain


def mix_plan(plan, directory, voice_path=None, *, include_music=True):
    fps = plan["fps"]
    length = round(plan["duration"] * RATE)
    voice, bed = np.zeros((length, 2)), np.zeros((length, 2))
    bank_clips = {}
    if voice_path:
        merge(voice, read_audio(voice_path), 0, length, .90)
    for index, cue in enumerate(plan["tracks"]["audio"]):
        layer = cue.get("layer", "foley")
        if layer not in LAYERS:
            raise ValueError(f"Unknown audio layer {layer}")
        if layer == "music" and not include_music:
            continue
        if voice_path and layer == "narration":
            continue
        start, stop = (round(cue[edge] * RATE / fps) for edge in ("start", "end"))
        if not 0 <= start < stop <= length:
            raise ValueError(f"Audio cue {cue.get('id', index)} is outside the production")
        gain = cue.get("gain", .12)
        preset = cue.get("preset")
        if cue.get("path"):
            clip = read_audio(directory / cue["path"])
        elif preset in SOUND_BANK:
            if preset not in bank_clips:
                bank_clips[preset] = read_audio(SOUND_BANK[preset])
            clip = bank_clips[preset]
            if len(clip) > stop - start:
                clip = clip[:stop - start].copy()
                tail = min(len(clip), round(RATE * .012))
                clip[-tail:] *= np.linspace(1, 0, tail, dtype=clip.dtype)[:, None]
        elif preset in PRESETS:
            pan = np.clip(cue.get("pan", 0), -1, 1)
            clip = effect(preset, stop - start, index)[:, None] * np.sqrt([(1-pan)/2, (1+pan)/2])
        else:
            raise ValueError(f"Audio cue {cue.get('id', index)} needs a path or a known preset")
        merge(voice if layer == "narration" else bed, clip, start, stop - start, gain)
    rms = signal.sosfilt(signal.butter(1, 6, fs=RATE, output="sos"), np.mean(voice ** 2, axis=1))
    duck = np.clip(np.sqrt(rms.clip(0)) / .12, 0, 1)
    return voice + bed * (1 - .63 * duck[:, None])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--voice", type=Path, help="Narration aligned to the plan from time zero")
    parser.add_argument("--no-music", action="store_true", help="Keep narration, ambience, and effects while omitting music cues")
    args = parser.parse_args()
    plan = json.loads(args.plan.read_text(encoding="utf-8-sig"))
    mix = mix_plan(plan, args.plan.parent, args.voice, include_music=not args.no_music).astype("<f4")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-",
         "-af", "loudnorm=I=-15:TP=-1.6:LRA=7", "-ar", str(RATE), "-c:a", "pcm_s24le", str(args.output)],
        input=mix.tobytes(), check=True,
    )


if __name__ == "__main__":
    main()
