"""Render original dry creature sounds from short filtered bursts and resonant pulses."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt
folder=Path(__file__).resolve().parents[1]/'packs/resource_packs/WARLAND_Dark_RP/sounds/warland/gruta'
rate=44100

def compose(name,seed,length,cracks,voice=None):
    rng=np.random.default_rng(seed)
    out=np.zeros(round(rate*length))
    def noise(time,decay,lo,hi,gain,rise=.001):
        sample=round(time*rate)
        t=np.arange(min(len(out)-sample,round(decay*6*rate)))/rate
        pulse=sosfilt(butter(2,[lo,hi],fs=rate,btype='bandpass',output='sos'),rng.normal(size=len(t)))
        out[sample:sample+len(t)]+=gain*pulse/(pulse.std()+1e-7)*np.exp(-t/decay)*(1-np.exp(-t/rise))
    for time,scale,gain in cracks:
        # Rustle, followed by the sharp breaks of the stems. Many tiny
        # unsynchronised contacts avoid a single explosive transient.
        noise(time,.036*scale,125/scale,310/scale,gain*(.08 if name.endswith(('_idle','_suelo')) else .31),.008)
        for _ in range(43):
            a=rng.random()
            tone=rng.uniform(780,4700)
            noise(time+.125*a*scale,.001+scale*rng.uniform(.0006,.005),tone,tone*1.22,gain*(1-.62*a)*rng.uniform(.08,.43))
        noise(time,.078*scale,620,7900,.126*gain,.022)
        noise(time+.014,.022*scale,650/scale,1220/scale,gain*(.09 if name.endswith(("_idle","_suelo")) else .32),.002)
    if voice:
        start,dur,base,gain=voice
        t=np.arange(int(dur*rate))/rate
        u=t/dur
        # Several resonances of the same breath. The slow, irregular pulse
        # train modulates the breath rather than becoming an audible note.
        src=rng.normal(size=len(t))
        breath=np.zeros(len(t))
        for f,weight in [(2.4,.63),(4.1,1.05),(7,.64),(11,.28),(17,.12)]:
            low=base*f
            band=sosfilt(butter(2,[low,low*1.34],fs=rate,btype='bandpass',output='sos'),src)
            breath+=band*weight*(.35+np.exp(-((u-(1-f/20))/.39)**2))
        pulses=np.zeros(len(t))
        m=0
        while m<len(t):
            pulses[m]=rng.uniform(.5,1.25)
            m+=int(rate*rng.uniform(.016,.041)*(1+.6*m/len(t)))
        throat=np.convolve(pulses,np.exp(-np.linspace(0,5,int(rate*.045))))[:len(t)]
        env=np.sin(np.pi*u)**.73
        out[round(start*rate):round(start*rate)+len(t)]+=breath*env*gain*(.32+1.25*throat)
        noise(start,dur*.48,110,1850,gain*.084,.042)
        if name=='pescador_rugido':
            noise(start+.08,.35,76,146,.32,.09)
            noise(start+.31,.22,1930,4230,.06,.045)
    signal=np.tanh(out*.59)
    for delay,gain in [(.033,.14),(.064,.11),(.097,.073),(.123,.055),(.163,.038),(.21,.022)]:
        n=round(delay*rate)
        signal[n:]+=signal[:-n]*gain
    signal[-1300:]*=np.linspace(1,0,1300)
    signal*=(.38 if name.endswith(('_idle','_suelo')) else .62 if name.endswith(('_hit','_mordida')) else .83)/max(abs(signal))
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(folder/(name+'.ogg'))],input=signal.astype('<f4').tobytes(),check=True)

if __name__=='__main__':
    compose('boca',813,.95,[(.01,.6,.24),(.086,.75,.29),(.15,1,.17),(.35,.54,.19),(.48,.76,.9),(.502,1.29,1),(.56,.53,.36)],(.07,.48,192,1.06))
    compose('mordebrote_idle',67,1.04,[(.01,.64,.22),(.19,.55,.17),(.63,.9,.21)],(.02,.72,184,.34))
    compose('mordebrote_hit',12,.42,[(.002,1.24,.99),(.028,.69,.75),(.065,.76,.45)],(.006,.25,99,.77))
    compose('pescador_suelo',16,.30,[(.001,1.06,.59),(.032,.63,.36),(.082,.74,.44),(.108,.8,.22)])
    compose('pescador_mordida',76,.43,[(.001,.79,.8),(.04,1.2,.82),(.077,.74,.27)],(.005,.25,75,1.09))
    compose('pescador_hit',96,.23,[(.002,.99,.75),(.031,.69,.31)],(.005,.145,235,.6))
    compose('pescador_rugido',86,1.09,[(.022,.6,.5),(.065,.78,.48),(.14,.66,.44),(.78,1,.2)],(.04,.89,66,2.55))
    compose('pescador_idle',35,.56,[(.01,.75,.75),(.09,.6,.27),(.26,.68,.42),(.29,.61,.41)])
