"""Build the TUP upgrade audio and update the plan from measured ElevenLabs timings.

Run python tup/upgrade/mix.py from any directory. Requires NumPy, SciPy and FFmpeg.
"""

import json
import subprocess
import zlib
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

from sounds import synthesize


HERE = Path(__file__).resolve().parent
PLAN = HERE.parents[1] / ".claude/skills/claude-3d-animated-shorts/engine/tup/upgrade.json"
RATE = 48_000
SOURCE_OFFSET = .3  # The existing tts.mjs adds this lead to its timestamps only.
EMPHASIS = {"TUP-Visayas", "easy.", "fifty,", "buried", "calculator", "friend.", "worst", "Monday."}
GROUPS = {
    "confidence": [3, 3],
    "equations": [3, 3],
    "paper": [2, 3],
    "calculator": [3, 4],
    "question": [3],
    "monday": [4],
}


def ffmpeg(*args, sample=None):
    return subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args],
                          input=sample, stdout=subprocess.PIPE, check=True).stdout


def align_voice(plan):
    narration = plan["narration"]
    lines = json.loads((HERE / "timing_raw.json").read_text(encoding="utf-8"))["lines"]
    if " ".join(line["text"] for line in lines) != narration["text"]:
        raise ValueError("The narration audio transcript and production plan differ.")
    voice = np.zeros(round(plan["duration"] * RATE))
    caption_cues, all_words, speech_cues = [], [], []
    fps = plan["fps"]
    for line in lines:
        line_id = line["id"]
        start = narration["placements"][line_id]
        source_start, source_end = line["start"] - SOURCE_OFFSET, line["end"] - SOURCE_OFFSET
        pre = min(.026, source_start)
        filt = f"atrim=start={source_start-pre}:end={source_end+.065},asetpts=PTS-STARTPTS,highpass=f=78"
        encoded = ffmpeg("-i", str(HERE / "voice_raw.mp3"), "-af", filt,
                         "-ar", str(RATE), "-ac", "1", "-f", "f32le", "pipe:1")
        speech = np.frombuffer(encoded, dtype="<f4").copy()
        ramp = np.linspace(0, 1, round(.008 * RATE))
        speech[:len(ramp)] *= ramp
        speech[-len(ramp):] *= ramp[::-1]
        at = round((start - pre) * RATE)
        if at + len(speech) > len(voice):
            raise ValueError(f"Narration {line_id} overruns the video.")
        voice[at:at + len(speech)] += speech
        speech_cues.append(dict(id=f"voice-{line_id}", category="narration", preset="voiceover",
                                start=round(start * fps), end=round((start + source_end - source_start) * fps)))
        words = line["words"]
        aligned = []
        for i, word in enumerate(words):
            stop = words[i + 1]["t"] if i + 1 < len(words) else line["end"]
            text = word["w"]
            word_start = round((start + word["t"] - line["start"]) * fps)
            word_end = max(word_start + 1, round((start + stop - line["start"]) * fps))
            aligned.append(dict(text=text, start=word_start, end=word_end, emphasis=text in EMPHASIS))
        all_words.extend(aligned)
        offset = 0
        for index, count in enumerate(GROUPS[line_id]):
            group = aligned[offset:offset + count]
            offset += count
            caption_cues.append(dict(id=f"{line_id}-caption-{index + 1}",
                                     start=group[0]["start"], end=group[-1]["end"],
                                     text=" ".join(word["text"] for word in group),
                                     placement="lower", words=group))
    narration["words"] = all_words
    plan["tracks"]["captions"] = caption_cues
    plan["tracks"]["audio"] = [cue for cue in plan["tracks"]["audio"] if cue["category"] != "narration"] + speech_cues
    return voice


def main():
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    voice = align_voice(plan)
    score, foley = np.zeros((len(voice), 2)), np.zeros((len(voice), 2))
    for cue in plan["tracks"]["audio"]:
        category = cue["category"]
        if category == "narration":
            continue
        first = round(cue["start"] / plan["fps"] * RATE)
        last = round(cue["end"] / plan["fps"] * RATE)
        seed = zlib.crc32(cue["id"].encode())
        event = synthesize(cue["preset"], (last - first) / RATE, RATE, seed) * cue["gain"]
        pan = (seed % 47 - 23) / 100 if category in {"movement", "object", "foley"} else 0
        track = score if category == "music" else foley
        track[first:last] += event[:, None] * np.sqrt([1 - pan, 1 + pan])
    detector = butter(1, 7, fs=RATE, output="sos")
    activity = np.sqrt(sosfilt(detector, voice ** 2).clip(0))
    duck = np.clip(activity / .053, 0, 1)[:, None]
    mix = voice[:, None] * .88 + score * (1 - .76 * duck) + foley * (1 - .39 * duck)
    mix[-960:] *= np.linspace(1, 0, 960)[:, None]
    ffmpeg("-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "pipe:0", "-af",
           "loudnorm=I=-15:TP=-1.6:LRA=7", "-ar", str(RATE), "-c:a", "pcm_s24le",
           str(HERE / "mix.wav"), sample=mix.astype("<f4").tobytes())
    PLAN.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
