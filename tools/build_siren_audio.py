"""Prepare WARLAND's seamless motor and its short switch-on click.

Source: Techtonic, "Civil-defense-siren-waver.ogg", public domain.
https://commons.wikimedia.org/wiki/File:Civil-defense-siren-waver.ogg
python tools/build_siren_audio.py [--download] [--preview path.mp3]
"""
import argparse
import hashlib
import subprocess
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'packs/resource_packs/WARLAND_Lobby_RP/sounds/sirena'
SOURCE = ROOT / '.local/sirena/waver.ogg'
URL = 'https://upload.wikimedia.org/wikipedia/commons/6/69/Civil-defense-siren-waver.ogg'
SHA = 'b5b68e742939dc5b493fc4eb3961a1da78076eeac4996d16ae1cb77f5b0455f1'
RATE = 44100
DURATION = 36
FF = ['ffmpeg', '-v', 'error', '-y']


def decode(p):
    return np.frombuffer(subprocess.check_output(FF + ['-i', str(p), '-ar', str(RATE),
        '-ac', '1', '-f', 'f32le', '-']), dtype='<f4').astype(float)


def encode(p, data):
    codec = (['libvorbis', '-q:a', '6', '-fflags', '+bitexact'] if p.suffix == '.ogg'
             else ['libmp3lame', '-b:a', '160k'])
    subprocess.run(FF + ['-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                   '-c:a', *codec, str(p)], input=data.astype('<f4').tobytes(), check=True)


def clean_recording(audio, freq):
    from scipy.signal import stft, istft
    from scipy.ndimage import uniform_filter1d
    # A moving mask around the partials removes the street noise without
    # replacing the original recording's acoustics or rotating horn.
    start=round(12.21*RATE)
    length=DURATION*RATE
    overlap=round(.54*RATE)
    x=audio[start-overlap:start+length+overlap]
    f,t,X=stft(x,fs=RATE,nperseg=4096,noverlap=3584)
    est=np.interp((t+(start-overlap)/RATE-12)%DURATION, np.arange(len(freq))/RATE, freq)
    for i in range(0,len(t),120):
        centers=est[None,i:i+120]
        h=np.clip(np.round(f[:,None]/centers),1,5)
        delta=abs(f[:,None]-centers*h)
        bandwidth=28+h*(14+centers*.018)
        mask=np.exp(-.5*(delta/bandwidth)**4)
        mask*=np.clip((f[:,None]-147)/55,0,1)
        mask*=np.exp(-.16*(h-1))
        X[:,i:i+120]*=mask
    _,clean=istft(X,fs=RATE,nperseg=4096,noverlap=3584)
    rms=np.sqrt(np.maximum(.00028,uniform_filter1d(clean*clean,RATE//2)))
    clean*=uniform_filter1d((.070/rms)**.72,RATE//2)
    y=clean[overlap:length+overlap].copy()
    phi=np.linspace(0,np.pi/2,overlap)
    y[-overlap:]=y[-overlap:]*np.cos(phi)+clean[:overlap]*np.sin(phi)
    y*=.60+.38*np.clip((np.roll(freq,-round(.21*RATE))-185)/250,0,1)
    return np.roll(y,-round(1.71*RATE))


def motor(audio, natural):
    # Estimate the moving fundamental from the field recording. Keep its real
    # timing, but reject fixed-frequency hum, wind, background and other horns.
    from scipy.interpolate import CubicSpline
    from scipy.ndimage import gaussian_filter1d, median_filter
    rate=6300
    x=resample_poly(audio,1,7)
    ftime=np.arange(DURATION*100)/100
    expected=np.interp(ftime%12,
        [0,1,1.6,1.99,2.12,2.33,2.6,3,3.4,4,5,6,6.6,7,8,9,10,11,12],
        [281,238,220,210,226,300,424,529,575,619,648,663,667,636,530,444,380,330,281])
    span=504
    window=np.hanning(span)
    pitch=np.empty(len(ftime))
    levels=np.empty((4,len(ftime)))
    for n,t in enumerate(ftime):
        first=round((12+t)*rate)-span//2
        power=np.abs(np.fft.rfft(x[first:first+span]*window,rate))
        guide=expected[n]
        bins=np.arange(round(guide)-48,round(guide)+49)
        # Follow the strongest nearby partial; never jump by an octave.
        f=bins[np.argmax((power[bins]+.32*power[2*bins])*np.exp(-.5*((bins-guide)/23)**2))]
        pitch[n]=.88*f+.12*guide
        for h in range(1,5):
            levels[h-1,n]=np.max(power[h*f-14:h*f+15])
    smooth=lambda data,sigma:gaussian_filter1d(data,sigma,mode='wrap')
    def curve(data):
        return CubicSpline(np.r_[ftime,DURATION],np.r_[data,data[0]],bc_type='periodic')(np.arange(DURATION*RATE)/RATE)
    freq=curve(smooth(median_filter(pitch,size=9,mode='wrap'),10))
    if natural:
        return clean_recording(audio,freq)
    # Lower and narrow the sweep for a larger, weightier alarm. Do not
    # resample the timeline: the motor takes exactly as long to rise and fall.
    freq = 157 + (freq-205)*.547
    # Match both phase and its slope at the loop point. No silent padding.
    steps=freq/RATE
    steps*=round(steps.sum())/steps.sum()
    phase=2*np.pi*np.cumsum(steps)
    speed=np.clip((freq-156)/255,0,1)
    envelope=np.clip(curve(smooth(levels[0],28))/10,.30,1.75)**.21
    y=np.sin(phase)
    for h,lo,hi,shift in [(2,.165,.29,.38),(3,.052,.115,1.3),(4,.013,.045,2.7)]:
        ratio=smooth(levels[h-1],23)/np.maximum(.001,smooth(levels[0],23))
        y+=curve(np.clip(1.45*ratio,lo,hi))*np.sin(h*phase+shift)
    # The softer secondary port tracks the rotor rather than a fixed hum.
    lower = (phase * .8)
    lower += np.arange(len(steps)) * ((round(steps.sum()*.8)-steps.sum()*.8)*2*np.pi/len(steps))
    y+=.30*np.sin(lower+.34)+.046*np.sin(2*lower+.77)
    y*=envelope*(.083+.201*speed**.74)
    # Short, damped reflections follow the sweep. No independent 60 Hz layer.
    y+=.076*np.roll(y,round(.086*RATE))+.047*np.roll(y,round(.167*RATE))
    return np.roll(y,-round(1.92*RATE))


def relay():
    rng = np.random.default_rng(179)
    t = np.arange(int(RATE*.145))/RATE
    noise = rng.standard_normal(len(t))
    y = (.053*noise + .17*np.sin(2*np.pi*756*t)) * np.exp(-t*78)
    y += .088*np.sin(2*np.pi*176*t)*np.exp(-t*30)
    y *= .46
    return y * np.minimum(1,t/.002)*np.minimum(1,(t[-1]-t)/.012)


def build():
    parser = argparse.ArgumentParser()
    parser.add_argument('--download',action='store_true')
    parser.add_argument('--natural',action='store_true',help='Export the denoised recording as a preview only')
    parser.add_argument('--preview',type=Path)
    args = parser.parse_args()
    if not SOURCE.exists() and args.download:
        with urlopen(URL,timeout=30) as stream:
            data = stream.read()
        if hashlib.sha256(data).hexdigest()!=SHA:
            raise ValueError('Unexpected source recording')
        SOURCE.parent.mkdir(parents=True,exist_ok=True)
        SOURCE.write_bytes(data)
    if hashlib.sha256(SOURCE.read_bytes()).hexdigest()!=SHA:
        raise ValueError('Invalid local source')
    folder = SOURCE.parent/'field' if args.natural else TARGET
    folder.mkdir(parents=True,exist_ok=True)
    for name,y in [('motor',motor(decode(SOURCE),args.natural)),('arranque',relay())]:
        encode(folder/(name+'.ogg'), y)
    y = decode(folder/'motor.ogg')
    assert len(y)==DURATION*RATE and abs(y).max()<.85
    assert abs(y[-1]-y[0]) < np.percentile(abs(np.diff(y)),99)
    print('seconds',len(y)/RATE,'peak',abs(y).max(),'boundary step',abs(y[-1]-y[0]))
    if args.preview:
        # Include a full cycle boundary and fade the motor alone on release.
        demo = np.concatenate([y,y[:RATE*9]]).copy()
        start = decode(folder/'arranque.ogg')
        demo[:len(start)] += start
        n=round(.26*RATE)
        demo[-n:] *= np.linspace(1,0,n)
        encode(args.preview,demo*.88)


if __name__ == '__main__':
    build()
