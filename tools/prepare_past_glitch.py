"""Four short Mixkit pulses at the existing visual flash times; private source.

Only the incorporated game asset is distributed in WARLAND.mcaddon.
"""
from pathlib import Path
import array, hashlib, json, subprocess, urllib.request, wave
ROOT=Path(__file__).resolve().parents[1]
URL='https://assets.mixkit.co/active_storage/sfx/2595/2595.wav'
SHA='a0b1fc7da700d4ee99294b242039836717a9e9e2c53ffa308b72dda7c22a7578'
OUT=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/sounds/warland/past_glitch_mixkit.ogg'
CUES=[(0,.11,0),(.14,.05,.19),(.21,.14,.30),(.38,.055,.14)]
def ensure():
 cache=ROOT/'.local/continuity-audio';cache.mkdir(parents=True,exist_ok=True)
 report=cache/'glitch.json'
 if OUT.exists() and report.exists():
  previous=json.loads(report.read_text(encoding='utf8'))
  if previous.get('segments')==[list(c) for c in CUES] and previous.get('sha256')==hashlib.sha256(OUT.read_bytes()).hexdigest():return
 raw=cache/'small-electric-glitch-2595.wav'
 if not raw.exists():
  with urllib.request.urlopen(URL,timeout=40) as r:raw.write_bytes(r.read())
 if hashlib.sha256(raw.read_bytes()).hexdigest()!=SHA:raise RuntimeError('Glitch source changed')
 with wave.open(str(raw),'rb') as w:
  rate=w.getframerate();channels=w.getnchannels();assert w.getsampwidth()==2
  source=array.array('h',w.readframes(w.getnframes()))
 data=[0.0]*(round(.45*rate)*channels)
 for at,duration,start in CUES:
  count=round(duration*rate)
  for n in range(count):
   env=min(1,n/(rate*.003),(count-1-n)/(rate*.008))
   for ch in range(channels):data[(round(at*rate)+n)*channels+ch]+=source[(round(start*rate)+n)*channels+ch]*max(0,env)
 gain=min(1,.80*32767/max(abs(x) for x in data))
 mixed=cache/'four-glitches.wav'
 with wave.open(str(mixed),'wb') as w:
  w.setnchannels(channels);w.setsampwidth(2);w.setframerate(rate);w.writeframes(array.array('h',(round(x*gain) for x in data)).tobytes())
 subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(mixed),'-c:a','libvorbis','-q:a','5',str(OUT)],check=True,timeout=30)
 report.write_text(json.dumps({'source':URL,'sourceSha256':SHA,'license':'https://mixkit.co/license/modal/sfxFree/','sourceNotRedistributed':True,'segments':CUES,'cueSeconds':[c[0] for c in CUES],'durationSeconds':.45,'sha256':hashlib.sha256(OUT.read_bytes()).hexdigest()},indent=2)+'\n',encoding='utf8')
if __name__=='__main__':ensure()
