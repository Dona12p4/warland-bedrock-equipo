"""Replace the existing departure sound with a single air collapse and low rumble."""
import argparse, hashlib, json, subprocess
from pathlib import Path

import numpy as np

TRACK = Path('packs/resource_packs/WARLAND_UmbralLoading_RP/sounds/warland/past_colossus.ogg')
RATE = 32000
VANISH = 14.4 + 4 / 30


def ffmpeg(data, *args):
    return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data,
                          stdout=subprocess.PIPE, check=True).stdout


def decode(raw, rate=RATE):
    samples = ffmpeg(raw, '-i', 'pipe:0', '-ar', str(rate), '-ac', '2', '-f', 'f32le', '-')
    return np.frombuffer(samples, dtype='<f4').reshape(-1, 2).astype(float)


def render(original):
    # Preserve the hand up to 14 s. Fully fade the old cue out *before*
    # the disappearance, instead of layering a second track over its attack.
    t = np.arange(len(original))/RATE - VANISH
    rng = np.random.default_rng(827)
    old = .5+.5*np.cos(np.pi*np.clip((t+.52)/.28, 0, 1))
    u = np.maximum(t, 0)
    freq = np.fft.rfftfreq(len(t), 1/RATE)

    def band(low, high):
        noise = np.fft.rfft(rng.standard_normal(len(t)))
        filt = np.exp(-(freq/high)**4)-np.exp(-(freq/low)**4)
        wave = np.fft.irfft(noise*filt,n=len(t))
        return wave/wave.std()

    # Mono-compatible pressure wave, abrupt initial pitch fall, no repeated onset.
    phase = 2*np.pi*(35*u+2.95*(1-np.exp(-u/.039))+6*(1-np.exp(-u/.32)))
    pressure = (.67*np.sin(phase)+.16*np.sin(phase*2+.27))*np.exp(-u/.345)
    pressure += .15*band(48,116)*np.exp(-u/.35)
    pressure += .14*band(115,340)*np.exp(-u/.19)
    impact = .11*band(370,3200)*np.exp(-u/.046)
    attack = (1-np.exp(-u/.002))*np.clip((t[-1]-t)/.38,0,1)
    mixed = original*old[:,None]
    for side in range(2):
        # Brief inward rush into one wide transient; diffuse tail, no echo taps.
        rush = .056*band(240,1750)*np.exp(np.minimum(t,0)*10-u*48)
        tail = (.092*band(56,202)+.03*band(205,730))*np.exp(-u/.77)
        mixed[:,side] += .88*np.tanh(1.32*((pressure+impact+tail)*attack+rush))
    return mixed


def level(audio):
    section = audio[int(VANISH*RATE):int((VANISH+2.2)*RATE)].mean(axis=1)
    freq = np.fft.rfftfreq(len(section),1/RATE)
    bass = np.fft.irfft(np.fft.rfft(section)*((freq>=35)&(freq<=135)),n=len(section))
    return round(10*np.log10(np.mean(bass**2)),2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--original',type=Path)
    parser.add_argument('--report',type=Path,required=True)
    args = parser.parse_args()
    raw = args.original.read_bytes() if args.original else subprocess.check_output(
        ['git','show','804b3d9:'+TRACK.as_posix()])
    original = decode(raw)
    assert abs(len(original)/RATE-18.93333)<.01
    mixed = render(original).astype('<f4')
    pcm = ['-f','f32le','-ar',str(RATE),'-ac','2','-i','pipe:0']
    result = ffmpeg(mixed.tobytes(),*pcm,'-c:a','libvorbis','-q:a','6','-f','ogg','-')
    final = decode(result)
    assert len(final)==len(original)
    peak = float(np.max(np.abs(decode(result,RATE*4))))
    corr = np.corrcoef(original[:14*RATE].flatten(),final[:14*RATE].flatten())[0,1]
    # Compare 80 ms windows at the hit and the former double-hit location.
    window = lambda offset: final[int(RATE*(VANISH+offset)):int(RATE*(VANISH+offset+.08))]
    levels = [float(10*np.log10(np.mean(window(i*.02)**2))) for i in range(95)]
    assert max(levels[19:30]) < max(levels[:6])-5
    assert max(levels[45:]) < max(levels[:6])-10
    report = dict(seconds=len(final)/RATE,hits=[VANISH],peak4x=peak,
                  firstDb=max(levels[:6]),oldSecondWindowDb=max(levels[19:30]),
                  originalBass=level(original),finalBass=level(final),handCorrelation=corr,
                  source=hashlib.sha256(raw).hexdigest(),output=hashlib.sha256(result).hexdigest())
    print(report)
    assert peak<.99 and corr>.98 and level(final)>level(original)+3
    args.report.mkdir(exist_ok=True,parents=True)
    (args.report/'impact.json').write_text(json.dumps(report,indent=2)+'\n')
    ffmpeg(result,'-i','pipe:0','-ss','13.5','-t','5.2','-y',str(args.report/'impacto.wav'))
    TRACK.write_bytes(result)


if __name__=='__main__':
    main()
