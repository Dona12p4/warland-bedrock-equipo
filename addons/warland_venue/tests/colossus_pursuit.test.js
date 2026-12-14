import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusPursuit} from '../src/core/ColossusPursuit.js';
import {ColossusCombat} from '../src/core/ColossusCombat.js';

const point=(x,z)=>({x,y:65,z});
const actor=kind=>({kind,position:point(0,0),dx:0,dz:1});
const enemy=(x,z,id='a')=>({id,location:point(x,z)});
const clear=()=>true;
function duel(players,stage=5,trial=true){
  const combat=new ColossusCombat(trial);
  combat.cue(stage,0);combat.presentation.step(stage,0,false,false);
  for(const p of players)combat.hit(p.id,p.location,true,0);
  return combat;
}

test('Persecución solo en segunda fase de ensayo y fuera de recuperación',()=>{
  const mob=actor('gorilla'),players=[enemy(13,5)],ai=new ColossusPursuit();
  for(const fight of [duel(players,5,false),duel(players,4),duel([])]){
    assert.equal(ai.steer(mob,0,fight,players,clear),undefined);
  }
  const fight=duel(players);
  fight.openRecovery(6,32);
  assert.equal(ai.steer(mob,12,fight,players,clear),undefined);
  assert.ok(ai.steer(mob,38,fight,players,clear));
  assert.equal(ai.steer(mob,40,fight,[],clear),undefined);
  assert.equal(ai.steer(mob,130,fight,players,clear),undefined);
});
test('Cada criatura persigue al arquero, conserva el flanco y limita la rotación',()=>{
  for(const [kind,max] of Object.entries({geode_colossus:6,astral_centipede:5,gorilla:12,coastal_crab:14,golden_owl:8})){
    const mob=actor(kind),players=[enemy(0,28)],fight=duel(players),ai=new ColossusPursuit();
    assert.equal(ai.steer(mob,0,fight,players,clear).angle,0);
    players[0].location=point(0,3);
    for(let now=6;now<=48;now+=6){
      const result=ai.steer(mob,now,fight,players,clear);
      assert.equal(result.angle,now===48?-max:max);
      assert.ok(Math.abs(Math.hypot(result.heading.dx,result.heading.dz)-1)<1e-6);
    }
  }
});
test('La cobertura conserva solo el último punto visto hasta 24 ticks, con una consulta cada seis',()=>{
  const mob=actor('geode_colossus'),players=[enemy(0,18)],fight=duel(players),ai=new ColossusPursuit();
  let probes=0;
  for(let now=0;now<=30;now+=2){
    const result=ai.steer(mob,now,fight,players,()=>++probes===1);
    players[0].location.x=8;
    if(now>=6&&now<=24)assert.equal(result.angle,6);
    if(now>24)assert.equal(result,undefined);
  }
  assert.equal(probes,6);
});
test('Un agresor oculto no impide seleccionar a otro visible. Se excluyen los que superan el límite',()=>{
  const mob=actor('astral_centipede'),players=[enemy(0,34,'lejano'),enemy(0,3),enemy(8,0,'b')];
  const fight=duel(players),ai=new ColossusPursuit();
  const visible=p=>p.id==='b';
  assert.ok(ai.steer(mob,0,fight,players,visible));
  assert.ok(ai.steer(mob,6,fight,players,visible));
  assert.equal(ai.steer(mob,12,fight,[players[0]],clear),undefined);
});

test('Reposicionamiento · máximo tres apoyos, memoriza solo el lado viable y no sigue al jugador oculto',()=>{
  const mob=actor('gorilla'),players=[enemy(0,2)],fight=duel(players),ai=new ColossusPursuit();
  const candidates=[];
  const step=(ok,seen=true,now=12)=>ai.reposition(mob,now,fight,players,()=>seen,(face,move)=>{
    candidates.push(move);
    assert.ok(Math.abs(face.dx)<.22);
    return ok(move);
  });
  assert.equal(ai.recover(fight,0,true),24);
  assert.equal(step(()=>true,true,10),false);
  assert.equal(candidates.length,0);
  assert.equal(step(move=>move.dx>0),true);
  assert.equal(candidates.length,2);
  assert.equal(step(()=>true,true,14),true);
  assert.ok(candidates.at(-1).dx>0);
  assert.equal(step(()=>true,false,18),false);
  assert.equal(candidates.length,3);
  assert.equal(step(()=>true,true,24),false);
  assert.equal(ai.recover(fight,54,false),86);
  assert.equal(step(()=>false,true,74),false);
  assert.equal(candidates.length,6);
  assert.ok(candidates[3].dx>0);
  assert.ok(candidates[5].dz<0);
  assert.equal(step(()=>true,true,76),true);
  assert.ok(candidates.at(-1).dx>0);
  assert.equal(ai.reposition(mob,78,fight,[],clear,()=>true),false);
});

test('Geoda abre espacio solo ante un agresor visible bajo la cabeza',()=>{
  for(const z of [2.5,4,-2.5]){
    const mob=actor('geode_colossus'),players=[enemy(0,z)],fight=duel(players);
    const ai=new ColossusPursuit();
    assert.equal(!!ai.steer(mob,0,fight,players,clear)?.reverse,z===2.5);
    assert.equal(!!ai.steer(mob,6,fight,players,()=>false)?.reverse,false);
  }
});

test('La zancada táctica aumenta ante presión cuerpo a cuerpo repetida y próxima',()=>{
  for(const kind of ['gorilla','coastal_crab'])for(const repeated of [false,true]){
    const mob=actor(kind),players=[enemy(0,2)],combat=duel(players),ai=new ColossusPursuit();
    combat.hit('a',players[0].location,false,2,mob.position);
    if(repeated)combat.hit('a',players[0].location,false,10,mob.position);
    ai.recover(combat,12,true);
    let stride;
    ai.reposition(mob,24,combat,players,clear,(_,move,scale)=>{stride=scale;return true;});
    assert.equal(stride,repeated?1.75:1);
  }
});
