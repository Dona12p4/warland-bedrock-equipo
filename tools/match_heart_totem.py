"""Match the existing bass-enhanced heart to a private vanilla totem reference.

The vanilla sample is measured locally and is never included in the addon.
"""
import argparse, hashlib, json, re, subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
ASSET='packs/resource_packs/WARLAND_UmbralLoading_RP/sounds/warland/heart_break.ogg'
SOURCE='483d8c42d54af583c5834f7b332afb7d2dccb9a7'
def loudness(path):
 s=subprocess.run(['ffmpeg','-nostdin','-v','info','-i',str(path),'-af','loudnorm=I=-16:TP=-1:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True,check=True).stderr
 return json.loads(re.findall(r'\{\s*"input_i".*?\}',s,re.S)[-1])
def build(reference,out):
 out.mkdir(parents=True,exist_ok=True)
 original=out/'heart-before.ogg';original.write_bytes(subprocess.check_output(['git','show',SOURCE+':'+ASSET],cwd=ROOT))
 before=loudness(original);target=loudness(reference);gain=float(target['input_i'])-float(before['input_i'])
 dest=ROOT/ASSET
 for _ in range(4):
  filt=f'volume={gain:.4f}dB,alimiter=limit=0.92:attack=5:release=60:level=false:latency=true'
  subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(original),'-af',filt,'-ar','48000','-ac','2','-c:a','libvorbis','-q:a','7',str(dest)],check=True)
  after=loudness(dest);error=float(target['input_i'])-float(after['input_i'])
  if abs(error)<.15:break
  gain+=error
 report={'reference':'Minecraft Windows 1.26.7003.0 vanilla random.totem, decoded locally from use_totem.fsb','referenceSha256':hashlib.sha256(reference.read_bytes()).hexdigest(),'referenceNotDistributed':True,'sourceCommit':SOURCE,'before':before,'target':target,'after':after,'gainDb':gain,'filter':filt,'differenceLU':round(float(after['input_i'])-float(target['input_i']),3),'category':'player','is3D':False,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest()}
 report['passed']=abs(report['differenceLU'])<.2 and float(after['input_tp'])<0
 (out/'heart-validation.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
 if not report['passed']:raise RuntimeError(report)
 print(json.dumps(report))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--reference',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();build(a.reference,a.out)
