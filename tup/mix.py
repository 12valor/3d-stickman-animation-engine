"""Build the 15-second stereo master and engine caption cues.

Run with Python, NumPy, SciPy and FFmpeg. The Office Click tts.mjs helper
produces voice_raw.mp3 and timing_raw.json from the adjacent script.json.
This take uses ElevenLabs Liam, eleven_multilingual_v2, en, and speed 1.07.
The score and all sound effects are synthesized here from scratch.
"""

import json
import subprocess
from pathlib import Path

import numpy as np
from scipy import signal


HERE = Path(__file__).resolve().parent
ENGINE = HERE.parent / ".claude/skills/claude-3d-animated-shorts/engine/tup"
RATE = 48_000
DURATION = 15
VOICE_LEAD = 0.3  # Timestamp offset added by Office Click's tts.mjs.
RNG = np.random.default_rng(83497)

# Beat start and maximum speech window.
BEATS = [
    (0.06, 2.87),
    (3.12, 2.18),
    (6.02, 2.85),
    (9.13, 2.25),
    (12.12, 2.10),
]


def time(duration):
    return np.arange(round(duration * RATE)) / RATE


def place(track, at, sound, pan=0):
    start = round(at * RATE)
    count = min(len(sound), len(track) - start)
    track[start:start + count] += sound[:count, None] * np.sqrt([(1 - pan) / 2, (1 + pan) / 2])


def noise(t, low, high):
    filt = signal.butter(2, [low, high], btype="bandpass", fs=RATE, output="sos")
    sample = signal.sosfilt(filt, RNG.normal(size=len(t)))
    return sample / max(0.001, sample.std())


def envelope(t, attack, decay):
    fade = np.clip((t[-1] - t) / 0.016, 0, 1)
    return (1 - np.exp(-t / attack)) * np.exp(-t / decay) * fade


def ring(t, frequency, bend=0):
    return np.sin(2 * np.pi * (frequency * t + bend * (1 - np.exp(-30 * t))))


def texture(track, at, duration, low, high, gain, attack, decay, pan=0):
    t = time(duration)
    place(track, at, gain * noise(t, low, high) * envelope(t, attack, decay), pan)


def note(track, at, midi, gain, decay, pan=0):
    t = time(3.5 * decay)
    f = 440 * 2 ** ((midi - 69) / 12)
    body = ring(t, f) + 0.21 * ring(t, f * 2.003) * np.exp(-t / (decay / 3))
    attack = 0.08 * ring(t, f * 4.006) * np.exp(-t / (decay / 9))
    place(track, at, gain * (body + attack) * envelope(t, .006, decay), pan)


def make_score():
    score = np.zeros((DURATION * RATE, 2))
    # Plucked student strut, accelerating study pattern, then a mock-romantic chord.
    for i, midi in enumerate([69, 72, 76, 72, 71, 74, 76, 74, 69, 72, 67, 64]):
        note(score, .08 + .245 * i, midi, .034, .12, (-1) ** i * .22)
    for at, midi in [(0, 45), (.96, 43), (1.99, 45), (3.08, 46), (4.05, 45), (5.04, 43)]:
        note(score, at, midi, .032, .23, -.08)
    for i, midi in enumerate([64, 67, 62, 65, 64, 67, 61, 64, 67, 70, 64, 68]):
        at = 6 + .26 * i - .003 * i ** 2
        note(score, at, midi, .031, .075, .25 * (-1) ** i)
        if i % 3 == 0:
            note(score, at, midi - 19, .028, .14)
    for i, midi in enumerate([45, 57, 64, 69, 73, 76]):
        note(score, 9.35 + .14 * i, midi, .021, .48, (i - 2.5) / 8)
    for i, midi in enumerate([69, 73, 76, 81]):
        note(score, 10.63 + .06 * i, midi, .028, .42, (i - 1.5) / 4)
    # Bring back a fragment of the opening theme, then leave room for the impact.
    for i, midi in enumerate([69, 72, 66, 64]):
        note(score, 12.04 + .39 * i, midi, .023, .15, .11)
    return score


def make_foley():
    foley = np.zeros((DURATION * RATE, 2))
    texture(foley, 0, 3.2, 180, 1450, .017, .1, 1.6, -.30)  # Road and leaves
    for at, f, pan in [(0.43, 108, -.2), (.87, 117, .1), (1.31, 109, -.14),
                       (1.76, 123, .14), (2.20, 112, -.1), (2.64, 120, .15)]:
        t = time(.17)
        step = .068 * ring(t, f, .4) + .022 * noise(t, 290, 2250)
        place(foley, at, step * envelope(t, .003, .038), pan)
    texture(foley, 1.96, .32, 450, 2600, .023, .023, .08, .31)  # Backpack
    texture(foley, 3.00, 3.1, 120, 760, .006, .12, 2.4)  # Room tone
    texture(foley, 3.07, .40, 260, 1160, .018, .025, .07, -.38)  # Chair scrape
    for i, at in enumerate([3.25, 3.43, 3.65, 3.83, 4.05, 4.28, 4.54]):
        t = time(.14)
        chalk = .035 * noise(t, 1700, 6050) * (.62 + .38 * ring(t, 44 + i * 5))
        place(foley, at, chalk * envelope(t, .012, .043), -.31)
    for at, gain in [(5.25, .10), (5.32, .045), (5.39, .021)]:
        t = time(.12)
        pencil = .45 * noise(t, 850, 4800) + .53 * ring(t, 1270, .3) + .24 * ring(t, 1885)
        place(foley, at, gain * pencil * envelope(t, .001, .022), .21)

    for at, gain, pan in [(6.19, .047, -.3), (6.85, .052, .4), (7.42, .041, .08), (8.44, .036, -.22)]:
        texture(foley, at, .24, 420, 3420, gain, .009, .058, pan)
        texture(foley, at + .043, .16, 970, 4100, gain * .55, .02, .051, pan)
    for at in [6.39, 6.5, 7.12, 7.24, 7.72, 7.82, 7.96]:
        texture(foley, at, .16, 2360, 6250, .020, .021, .045, .14)  # Pencil writing
    for i, at in enumerate([6.31, 6.86, 7.30, 7.66, 7.96, 8.22, 8.45, 8.65, 8.81]):
        t = time(.062)
        tick = .032 * ring(t, 1350 + 300 * (i % 2)) + .013 * noise(t, 1550, 5320)
        place(foley, at, tick * envelope(t, .001, .009), -.40)
    for at in [8.20, 8.55]:
        t = time(.088)
        key = .081 * ring(t, 670, .24) + .063 * noise(t, 640, 2870)
        place(foley, at, key * envelope(t, .0015, .015), .29)
    texture(foley, 10.60, .39, 350, 1560, .029, .029, .09, .13)  # Calculator settles into shirt

    t = time(.32)
    sweep = .085 * noise(t, 650, 3420) * np.sin(np.pi * t / .32) ** 2
    place(foley, 12.27, sweep, -.20)
    texture(foley, 12.4, .19, 920, 4900, .047, .005, .038, .21)  # Calendar snap
    t = time(.31)
    hit = (.30 * ring(t, 85, 1.35) + .14 * noise(t, 210, 3150)) * envelope(t, .004, .071)
    place(foley, 14.48, hit)
    texture(foley, 14.52, .28, 370, 2620, .075, .004, .066, .36)  # Desk papers
    texture(foley, 14.60, .22, 300, 1250, .043, .003, .049, -.30)  # Secondary desk rattle
    return foley


def ffmpeg(args, sample=None):
    return subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args],
        input=sample, stdout=subprocess.PIPE, check=True,
    ).stdout


def fit_voice():
    lines = json.loads((HERE / "timing_raw.json").read_text(encoding="utf-8"))["lines"]
    voice = np.zeros(DURATION * RATE)
    captions = []
    for line, (at, window) in zip(lines, BEATS, strict=True):
        first, last = line["start"], line["end"]
        tempo = max(1, (last - first) / window)
        # Preserve the room immediately around each phrase and fade only that room.
        pre_roll = min(.035, first - VOICE_LEAD)
        crop_start = first - VOICE_LEAD - pre_roll
        crop_end = last - VOICE_LEAD + .07
        filt = f"atrim=start={crop_start}:end={crop_end},asetpts=PTS-STARTPTS,atempo={tempo},highpass=f=75"
        encoded = ffmpeg(["-i", str(HERE / "voice_raw.mp3"), "-af", filt,
                          "-ar", str(RATE), "-ac", "1", "-f", "f32le", "pipe:1"])
        speech = np.frombuffer(encoded, dtype="<f4").copy()
        ramp = np.linspace(0, 1, round(.009 * RATE))
        speech[:len(ramp)] *= ramp
        speech[-len(ramp):] *= ramp[::-1]
        start = round((at - pre_roll / tempo) * RATE)
        voice[start:start + len(speech)] += speech

        words = line["words"]
        for index, word in enumerate(words):
            stop = words[index + 1]["t"] if index + 1 < len(words) else last + .075
            captions.append({"start": round(at + (word["t"] - first) / tempo, 3),
                             "end": round(at + (stop - first) / tempo, 3),
                             "text": word["w"].strip(".,!?;:")})
    return voice, captions


def main():
    voice, captions = fit_voice()
    score, foley = make_score(), make_foley()
    detector = signal.butter(1, 6, fs=RATE, output="sos")
    activity = np.sqrt(signal.sosfilt(detector, voice ** 2).clip(0))
    duck = np.clip(activity / .075, 0, 1)[:, None]
    mix = voice[:, None] * .83 + score * (1 - .62 * duck) + foley * (1 - .25 * duck)
    mix *= np.clip((DURATION - time(DURATION)) / .028, 0, 1)[:, None]
    ffmpeg(["-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "pipe:0", "-af",
            "loudnorm=I=-15:TP=-1.6:LRA=7", "-ar", str(RATE), "-c:a", "pcm_s24le",
            str(HERE / "mix.wav")], mix.astype("<f4").tobytes())
    ENGINE.mkdir(parents=True, exist_ok=True)
    (ENGINE / "cues.json").write_text(json.dumps(captions, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
