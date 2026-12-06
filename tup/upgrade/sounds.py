"""Original procedural sound cues, mixed at the timeline's event frames."""

import numpy as np
from scipy.signal import butter, sosfilt


def synthesize(preset, duration, rate, seed):
    """Return a mono waveform for a named cue, with a deterministic noise seed."""
    t = np.arange(round(duration * rate)) / rate
    tail = np.clip((duration - t) / .014, 0, 1)
    attack = -np.expm1(-t / .003)
    if preset == "score":
        bus = np.zeros_like(t)
        sections = [
            (0.02, .235, [57, 69, 72, 76, 67, 72, 71, 79, 57, 69, 64, 67], .081),
            (2.93, .168, [52, 64, 67, 71, 52, 67, 68, 72, 55, 67, 70, 73, 56, 68, 71, 74], .067),
            (6.02, .168, [48, 60, 54, 65, 48, 63, 50, 66, 51, 64, 52, 67, 53, 69], .064),
            (8.70, .124, [53, 60, 65, 69, 72, 77], .38),
            (9.97, .141, [55, 62, 67, 71, 74, 79], .30),
            (11.26, .387, [55, 58, 49], .11),
        ]
        for start, step, midi_notes, decay in sections:
            for i, midi in enumerate(midi_notes):
                age = t - (start + step * i)
                elapsed = age.clip(0)
                f = 440 * 2 ** ((midi - 69) / 12)
                ring = np.sin(2 * np.pi * f * elapsed)
                partial = .24 * np.sin(4 * np.pi * f * elapsed) * np.exp(-elapsed / .075)
                bus += .062 * (ring + partial) * (-np.expm1(-elapsed / .007)) * np.exp(-elapsed / decay)
        return bus * tail

    foley = {
        "room": (110, 460, .016, 1.8),
        "roadside": (220, 1450, .07, 2.5),
        "chalk": (1600, 4900, .075, .071),
        "step": (110, 840, .08, .050),
        "paper": (420, 2700, .13, .12),
        "whoosh": (380, 3400, .12, .25),
        "chalk-rush": (1450, 4500, .09, .5),
        "desk-hit": (240, 2500, .13, .063),
        "pencil": (870, 5200, .10, .037),
        "key": (620, 2600, .075, .027),
    }
    phase = 2 * np.pi * t
    if preset in foley:
        low, high, level, decay = foley[preset]
        filt = butter(2, [low, high], btype="bandpass", fs=rate, output="sos")
        grit = sosfilt(filt, np.random.default_rng(seed).normal(size=len(t)))
        grit *= level / max(.01, grit.std())
        tones = {
            "step": .17 * np.sin(phase * 104),
            "pencil": .15 * np.sin(phase * 1060) + .055 * np.sin(phase * 1696),
            "key": .19 * np.sin(phase * 589),
            "desk-hit": .31 * np.sin(phase * 57 + 8.2 * (-np.expm1(-t * 25))),
        }
        action = {
            "paper": .55 + .45 * np.sin(phase * 24) ** 2,
            "chalk-rush": .45 + .55 * np.sin(phase * (11 + 5 * t)) ** 2,
            "whoosh": np.sin(np.pi * t / duration) ** 2,
        }
        return (grit + tones.get(preset, 0)) * action.get(preset, 1) * attack * np.exp(-t / decay) * tail

    if preset == "rise":
        body = .08 * np.sin(phase * (108 + 425 * t)) * np.sin(np.pi * t / duration)
    else:
        chords = {"reveal": [261.63, 349.23, 440, 523.25], "comedy": [196, 207.65, 110]}
        frequencies = chords[preset]
        body = np.zeros_like(t)
        for index, freq in enumerate(frequencies):
            age = np.maximum(t - .037 * index, 0)
            ring = np.sin(2 * np.pi * freq * age)
            body += .061 * ring * (-np.expm1(-age / .008)) * np.exp(-age / (.34 if preset == "reveal" else .14))
    return body * tail
