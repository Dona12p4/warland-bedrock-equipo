"""Recreate the low shelf on the project's pre-mix, with no change to cue lengths."""
import subprocess as sp,json,hashlib,sys
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
from prepare_arrival_audio import ensure
root=Path(__file__).resolve().parents[1]
base=Path(sys.argv[1]).resolve()/'WARLAND_RP/sounds'
dst=root/'packs/resource_packs'
def signal(p):
 return np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(p),'-ac','2','-ar','48000','-f','f32le','-']),'<f4').reshape(-1,2)
def energy(w):
 trace=sosfilt(butter(3,[38,135],fs=48000,btype='bandpass',output='sos'),w,axis=0)
 return 10*np.log10(np.mean(trace**2)+1e-14)
def peak(p):
 v=sp.check_output(['ffmpeg','-v','error','-i',str(p),'-ar','96000','-f','f32le','-'])
 return float(abs(np.frombuffer(v,'<f4')).max())
ensure()
summary={}
for key in ['warland/past_cave_rumble','warland/past_cinema','warland/past_colossus','arrival/reverse_mixkit','arrival/drama_mixkit','arrival/impact_mixkit']:
 file=key+'.ogg'
 target=dst/('WARLAND_Lobby_RP' if key.startswith('arrival') else 'WARLAND_UmbralLoading_RP')/'sounds'/file
 old=base/file
 if not key.startswith('arrival'):
  sp.run(['ffmpeg','-v','error','-y','-i',str(old),'-af','bass=f=108:g=4.8:w=0.65:t=q,alimiter=limit=.82:attack=4:release=75:level=false:latency=1','-c:a','libvorbis','-q:a','6','-fflags','+bitexact',str(target)],check=True)
 a=signal(old);b=signal(target)
 summary[key]=dict(seconds=round(len(b)/48000,3),durationDiffMs=round((len(b)-len(a))/48,3),gainDb=round(energy(b)-energy(a),2),peak=round(peak(target),4))
 print(key,summary[key])
(root/'.local/bass-31.json').write_text(json.dumps(summary,indent=2)+'\n')
assert all(d['peak']<1 and abs(d['durationDiffMs'])<10 and d['gainDb']>.4 for d in summary.values())