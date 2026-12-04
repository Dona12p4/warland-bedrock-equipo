"""Evaluate the real clip clock in Bedrock's behavior animation engine.

The fixture is disposable. This tests Molang/time events, NOT client rendering.
Never deploy this modified probe pack or copy its world to a player world.
"""
from pathlib import Path
import argparse,json,shutil
from verify_unified_native import run,read,write

def verify(candidate,source,out,port):
    candidate=candidate.resolve();out=out.resolve()
    if out.exists():raise RuntimeError('Use a fresh disposable directory')
    fixture=out/'probe-pack';fixture.mkdir(parents=True)
    for name in ['WARLAND_BP','WARLAND_RP']:shutil.copytree(candidate/name,fixture/name)
    bp=fixture/'WARLAND_BP'
    original=read(bp/'entities/pasado_coloso.json')
    desc=original['minecraft:entity']['description'];desc['identifier']='warland:colossus_clock_probe'
    desc['animations']={'clock':'animation.warland.colossus_clock_probe'}
    desc['scripts']={'animate':[{'clock':"query.property('warland:performance')"}]}
    write(bp/'entities/colossus_clock_probe.json',original)
    expression=read(fixture/'WARLAND_RP/animations/pasado_coloso.animation.json')['animations']['animation.warland.pasado.performance']['anim_time_update']
    (bp/'animations').mkdir(exist_ok=True)
    write(bp/'animations/colossus_clock_probe.json',{'format_version':'1.8.0','animations':{
        'animation.warland.colossus_clock_probe':{'animation_length':2,'loop':'hold_on_last_frame',
        'anim_time_update':expression,'timeline':{'0.25':['/tag @s add wl_clock_quarter'],'1.0':['/tag @s add wl_clock_one']}}}})
    probe="""import {world,system} from '@minecraft/server';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
system.runTimeout(async()=>{let actor;const checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name)};
try{
 const d=world.getDimension('overworld');d.runCommand('tickingarea add circle 8000 120 8000 1 clock_probe true');await wait(20);
 actor=d.spawnEntity('warland:colossus_clock_probe',{x:8000,y:120,z:8000});await wait(10);
 check('inactive clock has no timeline events',!actor.hasTag('wl_clock_quarter'));
 actor.setProperty('warland:performance',true);
 for(let n=0;n<32;n++){actor.setProperty('warland:performance_time',n/20);await wait(1)}
 check('native Molang crosses quarter second',actor.hasTag('wl_clock_quarter'),actor.getTags());
 check('native Molang crosses one second',actor.hasTag('wl_clock_one'),actor.getTags());
 console.warn('[COLOSSUS_MOLANG_RESULT] '+JSON.stringify({passed:true,checks}));
}catch(e){console.warn('[COLOSSUS_MOLANG_RESULT] '+JSON.stringify({passed:false,error:String(e),checks}));}
finally{try{actor?.remove();world.getDimension('overworld').runCommand('tickingarea remove clock_probe')}catch{}}
},20);
"""
    (bp/'scripts/colossus-clock-probe.js').write_text(probe,encoding='utf-8')
    with (bp/'scripts/main.js').open('a',encoding='utf-8') as f:f.write("\nimport './colossus-clock-probe.js';\n")
    run(fixture,source,out/'native',port=port)
    native=read(out/'native/native.json')
    log=(out/'native/native.log').read_text(encoding='utf-8')
    rows=[json.loads(line.split('[COLOSSUS_MOLANG_RESULT] ',1)[1]) for line in log.splitlines() if '[COLOSSUS_MOLANG_RESULT] ' in line]
    report={'passed':native['passed'] and len(rows)==1 and rows[0]['passed'],'molang':rows,
            'expression':expression,'quitCorrectly':native['quitCorrectly'],'errors':native['errors'],
            'clientVisualVerified':False,'purpose':'Native Molang execution only; not visual playback'}
    write(out/'report.json',report)
    print(json.dumps(report))
    if not report['passed']:raise RuntimeError('Native Molang probe did not pass')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for name in ['candidate','source','out']:p.add_argument('--'+name,required=True,type=Path)
    p.add_argument('--port',type=int,default=19186);a=p.parse_args();verify(a.candidate,a.source,a.out,a.port)
