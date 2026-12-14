# Deterministic low-frequency body for the cave cut only. Native thunder carries the crack.
from pathlib import Path
import math,subprocess
import numpy as np
def build():
    dest=Path(__file__).resolve().parents[1]/'packs/resource_packs/WARLAND_UmbralLoading_RP/sounds/warland/past_cave_rumble.ogg'
    rate=44100
    t=np.arange(int(rate*3.45))/rate
    rng=np.random.default_rng(617)
    def band(f):
        v=rng.normal(0,1,len(t))
        x=np.fft.rfftfreq(len(t),1/rate)
        v=np.fft.irfft(np.fft.rfft(v)*np.exp(-.5*((x-f)/(.40*f))**2),n=len(t))
        return v/np.std(v)
    body=.58*band(78)+.36*band(150)+.20*band(295)+.08*band(800)
    rolling=np.exp(-1.7*t)*(.64+.24*np.sin(19*t)+.13*np.sin(42*t))+.28*np.exp(-8*(t-.54)**2)+.21*np.exp(-5*(t-1.28)**2)
    wave=body*rolling+.37*band(640)*np.exp(-16*t)
    wave+=.32*np.sin(2*math.pi*(56*t-7*np.exp(-7*t)))*np.exp(-4*t)
    wave=.68*np.tanh(wave*1.8)*np.minimum(1,t*130)*np.minimum(1,(t[-1]-t)*4)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5','-fflags','+bitexact',str(dest)],input=wave.astype('<f4').tobytes(),check=True)
if __name__=='__main__':build()
