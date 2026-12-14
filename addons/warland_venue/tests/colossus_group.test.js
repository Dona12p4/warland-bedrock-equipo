import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ColossusCombat,colossusBodyGap} from '../src/core/ColossusCombat.js';
import {ColossusAudit} from '../src/core/ColossusAudit.js';
import {trialBoxes,owlBoxes,landBoxes} from '../src/core/ColossusBody.js';
import {landProjection} from '../src/core/LandHitbox.js';

const at=(x,z,y=64)=>({x,y,z});
const frame=kind=>({kind,position:at(0,0),dx:0,dz:1});
const roster=Array.from({length:4},(_,i)=>({id:'name-'+i,location:at(i,2)}));
test('Cuatro participantes · siete segundos entre rondas mantienen el divisor 1,75 aunque caduque la memoria',()=>{
  const c=new ColossusCombat(true),audit=new ColossusAudit(0);
  const nearby=[...roster,{id:'espectador',location:at(0,0)}];
  for(let tick=0;tick<=1400;tick+=2){
    if(tick%140===0)for(const p of roster)c.hit(p.id,p.location,true,tick);
    c.trackGroup(frame('geode_colossus'),nearby,tick,audit);
    assert.equal(c.participantIds(tick).length,4);
    assert.equal(c.recentAttackerIds(tick).length,tick%140>120?0:4);
    assert.equal(c.incomingDamage('name-1',20,tick),20/1.75);
    assert.equal(c.atBody('espectador'),false);
    assert.equal(c.atBody('name-0'),true);
    if(tick%140>120)assert.ok(c.targetCost('name-0',4)<c.targetCost('espectador',0));
  }
  assert.equal(audit.report(true).grupo.cambiosEscala,0);
  assert.equal(c.participantIds(1560).length,4);
  assert.equal(c.participantIds(1561).length,0);
  c.trackGroup(frame('gorilla'),nearby,1561,audit);
  assert.equal(c.incomingDamage('name-1',20,1561),20);
  assert.equal(audit.report(true).grupo.cambiosEscala,1);
});
test('Salir, desconectarse o quedar protegido borra participación sin esperar al siguiente golpe',()=>{
  const c=new ColossusCombat(true),audit=new ColossusAudit(0),t=frame('gorilla');
  for(const p of roster)c.hit(p.id,p.location,false,0);
  c.trackGroup(t,roster,0,audit);c.focus(roster[0].id);
  for(const p of roster.slice(1))c.forgetParticipant(p.id);
  c.trackGroup(t,roster,2,audit);
  assert.deepEqual(c.participantIds(2),['name-0']);
  assert.deepEqual(c.recentAttackerIds(2),['name-0']);
  assert.equal(c.incomingDamage('name-0',10,2),10);
  assert.equal(audit.report(true).grupo.cercanos,1);
  assert.doesNotMatch(JSON.stringify(audit.report(true)),/name-/);
});
for(const [kind,pos] of Object.entries({geode_colossus:at(0,4.5),astral_centipede:at(0,-6.8),
   coastal_crab:at(1.5,2.2),gorilla:at(1.9,1.1),golden_owl:at(.56,.1)})){
  test(kind+' · el contacto vence a la rotación y al arquero',()=>{
    const t=frame(kind),c=new ColossusCombat(true);
    const group=[{id:'cerca',location:pos},{id:'arco',location:at(4,0)}];
    c.cue(5,0);c.focus('cerca');
    for(const p of group)c.hit(p.id,p.location,p.id==='arco',0);
    c.trackGroup(t,group,2);
    assert.ok(c.atBody('cerca'));
    assert.ok(c.targetCost('cerca',pos.x**2+pos.z**2)<c.targetCost('arco',16));
    assert.ok(colossusBodyGap(t,at(pos.x,pos.z,90))>12);
  });
  test(kind+' · las dimensiones físicas coinciden con las del BP',()=>{
    const model=JSON.parse(readFileSync('behavior_packs/entities/'+kind+'.json'))['minecraft:entity'].component_groups;
    const eq=(name,cubes)=>assert.deepEqual(model['warland_venue:'+name]['minecraft:custom_hit_test'].hitboxes,cubes);
    if(kind==='golden_owl')for(const [profile,boxes] of Object.entries(owlBoxes))eq('owl_'+profile,boxes);
    else eq('duel_body',trialBoxes[kind]);
    if(kind==='astral_centipede'||kind==='geode_colossus'){
      for(const yaw of [0,90,185,273])for(const grade of [-50,-25,0,25,50]){
        const pose=landProjection(kind,yaw,grade,-grade),boxes=landBoxes(kind,pose);
        assert.equal(landBoxes(kind,pose),boxes);
        assert.deepEqual(boxes,model[pose.key]['minecraft:custom_hit_test'].hitboxes);
      }
    }
  });
}
test('Ruptura durante fase I · la ventana de 60 ticks conserva el incremento del 25 %',()=>{
  const c=new ColossusCombat(true),f=c.frenzy;
  c.cue(1,0);f.enabled=f.repeat=true;
  for(const n of [0,8,16])f.hit('a',n,false);
  assert.ok(f.start(16));f.step(46);assert.ok(f.commit(46));f.finish(70);
  f.step(84);assert.ok(f.commit(84));f.finish(100);
  assert.equal(f.state,'broken');
  for(const tick of [100,159])assert.equal(c.incomingDamage('a',10,tick),12.5);
  assert.equal(c.incomingDamage('a',10,160),10);
});
