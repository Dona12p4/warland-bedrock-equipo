"""Local build input for first entry. No standalone recording in Git or the web catalogue."""
from pathlib import Path
import hashlib,json,os,shutil,subprocess
ROOT=Path(__file__).resolve().parents[1]
LOCAL=ROOT/'.local/circle'
RAW_SHA='57a9ca8397d0268e5e421bbf3963d2751be42bc82457ef4de8ba4f1f43701d2e'
EVENT='warland.past.loading'
CREDIT='Circle of Life — Whitesand (Martynas Lau)\nhttps://www.youtube.com/watch?v=xLD7nFdwYlk\nhttps://whitesand.bandcamp.com/track/circle-of-life\nhttps://whitesandcomposer.com/\n'
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def prepare():
 src=LOCAL/'whitesand.mp3'
 if digest(src)!=RAW_SHA:raise ValueError('Unexpected recording')
 # Omit the initial near-silence. The leading and trailing ramps soften the
 # loop if the player spends longer than a minute in the settings screen.
 target=LOCAL/'circle.ogg'
 subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(src),
    '-map','0:a:0','-map_metadata','-1','-af','atrim=start=2.25:duration=60,asetpts=PTS-STARTPTS,loudnorm=I=-20:TP=-2:LRA=9,aresample=44100,afade=t=in:d=0.18,afade=t=out:st=57.8:d=2.2',
    '-ac','2','-fflags','+bitexact','-flags:a','+bitexact','-c:a','libvorbis','-q:a','3','-metadata','artist=Whitesand','-metadata','title=Circle of Life',str(target)],check=True,timeout=90)
 print(target,digest(target))
def include(stages,report):
 # Only a local build with an explicitly materialized private file carries
 # this recording. A clean clone has no orphaned sound or public download.
 src=Path(os.environ.get('WARLAND_CIRCLE_OGG',LOCAL/'circle.ogg'))
 if not src.is_file():
  if 'WARLAND_CIRCLE_OGG' in os.environ:raise FileNotFoundError(src)
  return
 if digest(src)!='75e36241c9fe3543804da14b61ee7745dd7ca3b2f0831848c5aeb813becffa6b':raise ValueError('Verify the local Circle of Life cue')
 rp=stages['resource_packs'];bp=stages['behavior_packs']
 cue='sounds/warland/circle_of_life'
 dest=rp/(cue+'.ogg')
 shutil.copyfile(src,dest)
 (rp/(cue+'.txt')).write_text(CREDIT,encoding='utf8',newline='\n')
 sounds=rp/'sounds/sound_definitions.json'
 table=json.loads(sounds.read_text(encoding='utf8'))
 if EVENT in table['sound_definitions']:raise ValueError(EVENT)
 table['sound_definitions'][EVENT]=dict(category='ambient',sounds=[dict(name=cue,stream=True,is3D=False,volume=1)])
 sounds.write_text(json.dumps(table,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
 script=bp/'scripts/components/warland_bp/journey-loading.js'
 text=script.read_bytes()
 key=b'const LOCAL_CUE=false;'
 if text.count(key)!=1:raise ValueError(script)
 script.write_bytes(text.replace(key,b'const LOCAL_CUE=true;'))
 report['privateLoadingCue']={'title':'Circle of Life','author':'Whitesand','sha256':digest(dest)}
if __name__=='__main__':prepare()
