"""Rebuild the 3-second heart cue from its original Git blob, never from a boosted file."""
from pathlib import Path
import array, argparse, hashlib, json, math, subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE_COMMIT = '706b1d964ff6b3bc215df84a8bdcfcae5e79dcd8'
ASSET = 'packs/resource_packs/WARLAND_UmbralLoading_RP/sounds/warland/heart_break.ogg'
FILTER = 'bass=g=6:f=120:t=q:w=0.707,alimiter=limit=0.84:attack=5:release=60:level=false:latency=true'

def samples(path, filters='anull'):
    data = subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-af',filters,
                                   '-f','f32le','-acodec','pcm_f32le','-'])
    values = array.array('f'); values.frombytes(data)
    return values

def stats(path):
    values = samples(path)
    low = samples(path, 'highpass=f=30,lowpass=f=150')
    mid = samples(path, 'highpass=f=500,lowpass=f=4000')
    db = lambda v: 20*math.log10(max(1e-12, math.sqrt(sum(x*x for x in v)/len(v))))
    peak = max(abs(v) for v in samples(path, 'aresample=192000'))
    return {'samples':len(values), 'lowBandRmsDb':db(low), 'midBandRmsDb':db(mid),
            'truePeakDb':20*math.log10(max(peak,1e-12)), 'clippedSamples':sum(abs(x)>=1 for x in values)}

def build(out):
    out.mkdir(parents=True,exist_ok=True)
    original=out/'heart-original.ogg'; result=out/'heart-bass.ogg'
    original.write_bytes(subprocess.check_output(['git','show',SOURCE_COMMIT+':'+ASSET],cwd=ROOT))
    subprocess.run(['ffmpeg','-y','-v','error','-i',str(original),'-af',FILTER,
                    '-ar','48000','-ac','2','-c:a','libvorbis','-q:a','7',str(result)],check=True)
    before,after=stats(original),stats(result)
    report={'sourceCommit':SOURCE_COMMIT,'filter':FILTER,'before':before,'after':after,
            'lowBandGainDb':after['lowBandRmsDb']-before['lowBandRmsDb'],
            'durationSeconds':3,'sha256':hashlib.sha256(result.read_bytes()).hexdigest()}
    report['passed']=after['samples']==before['samples']==288000 and after['clippedSamples']==0 and after['truePeakDb']<-.2 and report['lowBandGainDb']>2.5
    (out/'audio-validation.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    if not report['passed']:raise RuntimeError(report)
    (ROOT/ASSET).write_bytes(result.read_bytes())
    print(json.dumps(report))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',required=True,type=Path);build(p.parse_args().out)
