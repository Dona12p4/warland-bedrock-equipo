"""Prepare licensed Mixkit effects locally; do not publish standalone source audio.

Sources remain in ignored .local. Only the complete WARLAND game addon may
redistribute the incorporated assets. Requires FFmpeg; no microphone or mixer.
"""
from pathlib import Path
import argparse, hashlib, json, shutil, subprocess, urllib.request

ROOT=Path(__file__).resolve().parents[1]
ASSETS={
 'reverse':(784,'reverse-cinematic-impact-trailer-784.wav'),
 'impact':(2900,'movie-logo-intro-impact-2900.wav'),
 'wind_saved':(1177,'deep-cinematic-wind-hum-1177.wav'),
 'drama':(632,'cinematic-drama-riser-632.wav'),
}
FILTERS={
 'reverse':'atempo=1.259625875,atrim=duration=8,afade=t=in:d=0.025,afade=t=out:st=7.85:d=0.15,volume=0.70,bass=f=108:g=4.8:w=0.65:t=q,alimiter=limit=0.82:level=false',
 'impact':'atrim=start=4.45:end=7.55,asetpts=PTS-STARTPTS,afade=t=in:d=0.008,afade=t=out:st=2.45:d=0.65,volume=0.60,bass=f=108:g=4.8:w=0.65:t=q,alimiter=limit=0.82:level=false',
 'drama':'atrim=start=11.75:end=29.05,asetpts=PTS-STARTPTS,afade=t=in:d=0.3,afade=t=out:st=16.4:d=0.9,volume=0.40,bass=f=108:g=4.8:w=0.65:t=q,alimiter=limit=0.82:level=false',
}
SOURCE_HASHES={
 'reverse':'a6a4ef9386147b409e38bac1a94c1feac9d9a32fd366dc8d6cafa774c3431843',
 'impact':'97ccd5a712c1390caa2ba121ca449a10c21bcbc78f0c4ba0dcacdbfab1e9628e',
 'wind_saved':'385ee63dc94817297bc9d20f362078cd2cbfa11de76263fb50290bf36677729c',
 'drama':'6802fbd3cfcedc7dca08e5e1824bdb2146d254b0e2c1f117d9cb6ccc23166a39',
}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def prepare(source=None,download=False):
 cache=ROOT/'.local/arrival-audio';cache.mkdir(parents=True,exist_ok=True)
 output=ROOT/'packs/resource_packs/WARLAND_Lobby_RP/sounds/arrival'
 ffmpeg=shutil.which('ffmpeg')
 if not ffmpeg:raise RuntimeError('FFmpeg required for licensed arrival audio')
 report={'license':'https://mixkit.co/license/#sfxFree','originalsNotRedistributed':True,'assets':{},'landingSeconds':{'reverse':8,'drama':14.2},'logoSeconds':6.2,'musicCategory':False}
 for key,(ident,name) in ASSETS.items():
  raw=cache/name;url=f'https://assets.mixkit.co/active_storage/sfx/{ident}/{ident}.wav'
  if source and (source/name).is_file():shutil.copy2(source/name,raw)
  if not raw.exists():
   if not download:raise RuntimeError('Missing licensed source; run prepare_arrival_audio.py --download')
   with urllib.request.urlopen(url,timeout=40) as r:raw.write_bytes(r.read())
  if sha(raw)!=SOURCE_HASHES[key]:raise RuntimeError('Mixkit source changed; review before using '+name)
  info={'name':name,'source':url,'sourceSha256':sha(raw),'savedOnly':key=='wind_saved'}
  if key in FILTERS:
   dest=output/(key+'_mixkit.ogg');output.mkdir(parents=True,exist_ok=True)
   subprocess.run([ffmpeg,'-hide_banner','-loglevel','error','-y','-i',str(raw),'-af',FILTERS[key],'-ar','44100','-ac','2','-c:a','libvorbis','-q:a','5','-fflags','+bitexact',str(dest)],check=True)
   info.update(output=dest.relative_to(ROOT).as_posix(),sha256=sha(dest),bytes=dest.stat().st_size,filter=FILTERS[key])
  report['assets'][key]=info
 (cache/'preparation.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
 return report
def ensure():
 output=ROOT/'packs/resource_packs/WARLAND_Lobby_RP/sounds/arrival'
 report=ROOT/'.local/arrival-audio/preparation.json'
 try:
  data=json.loads(report.read_text(encoding='utf8'))['assets']
  valid=all(data[key]['filter']==FILTERS[key] and sha(output/(key+'_mixkit.ogg'))==data[key]['sha256'] for key in FILTERS)
 except (OSError,KeyError,ValueError):valid=False
 if not valid:prepare(download=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path);p.add_argument('--download',action='store_true');a=p.parse_args()
 print(json.dumps(prepare(a.source,a.download),indent=2))
