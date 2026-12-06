"""Read-only encounter layout audit against an already closed terrain export."""
from pathlib import Path
import argparse, hashlib, json, math, subprocess
from past_escape_routes import Terrain, AIR

ROOT=Path(__file__).resolve().parents[1]

def run(source,out):
    source=source.resolve()
    if source.suffix!='.zip':raise ValueError('Use a closed terrain ZIP, never a live world')
    t=Terrain(source)
    data=json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {BRIDGE,bridgeFrame} from './packs/behavior_packs/WARLAND_BP/scripts/past-encounter.js';"
        "import {BRIDGE_LIGHTS} from './.local/encounter-replay/light-layout.mjs';"
        "console.log(JSON.stringify({bridge:BRIDGE,lights:BRIDGE_LIGHTS,frames:Array.from({length:191},(_,i)=>bridgeFrame(i/10))}));"],cwd=ROOT,text=True))
    def block(p):return t.name(*map(math.floor,p))
    def clear(p):return block(p) in AIR or block(p).startswith('minecraft:light_block')
    def ray(a,b):
        n=max(1,math.ceil(math.dist(a,b)/.15))
        return [dict(at=p,block=block(p)) for i in range(n+1) if not clear(p:=[a[k]+(b[k]-a[k])*i/n for k in range(3)])]
    a=data['bridge']['at'];actor=[a[k]for k in ('x','y','z')]
    assert actor==[275,62,-782] and data['bridge']['yaw']==90
    assert not clear([actor[0],actor[1]-1,actor[2]])
    assert all(clear([actor[0],actor[1]+h,actor[2]]) for h in range(10))
    checks=[]
    for i,c in enumerate(data['frames']):
        blocked=ray(c['position'],[actor[0],actor[1]+4.3,actor[2]])
        assert not blocked,('camera',i,blocked[:3])
        checks.append({'time':i/10,'camera':c['position'],'clear':True})
    approach=[292.5,63.62,-781.5]
    blocked=ray(approach,[actor[0],actor[1]+4.3,actor[2]])
    assert not blocked,('approach',blocked[:3])
    for light in data['lights']:assert clear([light[k]for k in ('x','y','z')]),light
    out.parent.mkdir(parents=True,exist_ok=True)
    report={'passed':True,'terrainSource':str(source),'terrainSha256':hashlib.sha256(source.read_bytes()).hexdigest(),
        'actor':a,'yaw':90,'approach':approach,'frames':checks,'lights':data['lights'],'worldOpened':False,'terrainEdited':False,'clientVisualVerified':False}
    out.write_text(json.dumps(report,indent=2),encoding='utf8')
    print(json.dumps({k:v for k,v in report.items() if k not in ('frames','lights')}))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--terrain',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    # The light list is pure data, but its game module imports the native API.
    import re
    text=(ROOT/'packs/behavior_packs/WARLAND_BP/scripts/past-path-lighting.js').read_text(encoding='utf8')
    module=ROOT/'.local/encounter-replay/light-layout.mjs';module.parent.mkdir(parents=True,exist_ok=True)
    module.write_text(re.search(r'export const BRIDGE_LIGHTS=\[.*?\];',text).group(0),encoding='utf8')
    run(a.terrain,a.out)
