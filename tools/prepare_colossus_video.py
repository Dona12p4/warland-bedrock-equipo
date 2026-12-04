"""Convert only the approved final Colossus shot to a bounded HUD sequence.

The source MP4 stays local. No recording, OBS, desktop capture or world edit.
PNG decoding cost is reported honestly; this is not native MP4 playback.
"""
from pathlib import Path
import argparse,subprocess,json,hashlib,struct
ROOT=Path(__file__).resolve().parents[1]
def prepare(source,report):
    out=ROOT/'packs/resource_packs/WARLAND_UmbralLoading_RP/textures/ui/colossus_video'
    if out.exists():raise RuntimeError('Refusing to overwrite a previous conversion')
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(source)]))
    video=next(s for s in info['streams'] if s['codec_type']=='video')
    if (video['width'],video['height'])!=(1920,1080) or abs(float(info['format']['duration'])-63.5)>.1:raise RuntimeError('Unexpected film source')
    out.mkdir(parents=True)
    # Original letterbox is 132px on either side: preserve the full image,
    # removing ONLY those baked black bars so the HUD can fit any viewport.
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-ss',str(44+19/30),'-i',str(source),'-an','-vf','crop=1920:816:0:132,scale=768:326:flags=lanczos,fps=20,tpad=stop_mode=clone:stop_duration=0.15','-frames:v','379','-start_number','0','-compression_level','8',str(out/'f%03d.png')],check=True)
    files=sorted(out.glob('*.png'))
    if len(files)!=379:raise RuntimeError('Incomplete frame sequence')
    for p in files:
        if struct.unpack('>II',p.read_bytes()[16:24])!=(768,326):raise RuntimeError('Frame dimension mismatch')
    result={'passed':True,'source':str(source),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceSeconds':63.5,'startSeconds':44+19/30,'frames':379,'fps':20,'width':768,'height':326,'encodedBytes':sum(p.stat().st_size for p in files),'rgbaBytesIfAllFramesResident':768*326*4*379,'clientMemoryMeasured':False,'physicalPhoneTest':False,'output':str(out),'sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
    report.parent.mkdir(parents=True,exist_ok=True);report.write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in result.items() if k!='sha256'}))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--report',type=Path,required=True);a=p.parse_args();prepare(a.source,a.report)
