"""Render original mono cues with the standard library and FFmpeg's Vorbis encoder."""
import array
import math
from pathlib import Path
import random
import subprocess
import sys

RATE = 32000
ROOT = Path(__file__).parent
TAU = math.tau


def portal_pulse(t):
    # Beating fifth with a higher partial that stays legible on phone speakers.
    carrier = (math.sin(TAU * 155 * t) + .50 * math.sin(TAU * 232.5 * t)
               + .38 * math.sin(TAU * 310 * t + .65 * math.sin(TAU * .7 * t))
               + .18 * math.sin(TAU * 466 * t))
    breath = .35 + .65 * (.5 - .5 * math.cos(TAU * t / 1.8))
    return carrier * breath


def portal_cross(t):
    # Short upward sweep settling into two ringing partials.
    phase = TAU * (180 * t + 80 * t ** 2)
    sweep = math.sin(phase + .7 * math.sin(2 * phase)) * math.exp(-3.6 * t)
    age = max(0, t - .16)
    ring = (1 - math.exp(-18 * age)) * math.exp(-3.5 * age)
    return sweep + ring * (math.sin(TAU * 466 * age) + .42 * math.sin(TAU * 698 * age))


def render(name, duration, attack, release, tone, air):
    samples = array.array('f')
    rng = random.Random(781)
    wind = 0
    for n in range(round(RATE * duration)):
        t = n / RATE
        wind += .07 * (rng.uniform(-1, 1) - wind)
        fade = min(1, t / attack, (duration - t) / release)
        envelope = .5 - .5 * math.cos(math.pi * fade)
        samples.append(envelope * (tone(t) + air * wind))
    gain = .74 / max(abs(v) for v in samples)
    pcm = array.array('h', (round(v * gain * 32767) for v in samples))
    if sys.byteorder != 'little':
        pcm.byteswap()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1',
                    '-i', '-', '-c:a', 'libvorbis', '-q:a', '5', '-fflags', '+bitexact',
                    str(ROOT / (name + '.ogg'))], input=pcm.tobytes(), check=True)


if __name__ == '__main__':
    render('rift_pulse', 3.6, .16, .45, portal_pulse, .75)
    render('rift_cross', 1.25, .04, .25, portal_cross, .4)
