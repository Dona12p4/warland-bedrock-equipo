import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusCombat} from '../src/core/ColossusCombat.js';
import {duelDamage} from '../src/core/ColossusTactics.js';
import {colossusImpactDamage,coastalImpactDamage} from '../src/core/ColossusAbilities.js';
const zero={x:0,y:64,z:0};
const point=(x,z=0,y=64)=>({x,y,z});
const shapes={
  hold:n=>point(4),press:n=>point(2),retreat:n=>point(2+n*.17),
  orbit:n=>point(4*Math.cos(n*.055),4*Math.sin(n*.055)),perch:n=>point(8,0,67),archer:n=>point(14)
};
function scenario(shape,mode=true,stage=5){
  const c=new ColossusCombat(mode);
  for(let n=0;n<=28;n+=2){
    const p=shapes[shape](n);
    c.presentation.step(stage,n,false,false);
    if(n===0||shape==='press'&&n===16)c.hit('x',p,shape==='archer',n,zero);
    c.observe(n,[{id:'x',location:p}],zero);
  }
  return c;
}
for(const shape of Object.keys(shapes)){
  test('Fase II detecta '+shape+' solo con agresor activo',()=>{
    const c=scenario(shape);
    assert.equal(c.pressure('x'),shape);
    assert.equal(c.pressure('y'),undefined);
    assert.equal(c.read('x',shapes[shape](28),160,zero),undefined);
    assert.equal(c.read('x',point(33),28,zero),undefined);
    assert.equal(scenario(shape,false).pressure('x'),undefined);
    assert.equal(scenario(shape,true,3).pressure('x'),undefined);
    c.observe(30,[],zero);
    assert.equal(c.pressure('x'),undefined);
  });
}
test('Perder contacto, un salto de posición o girar el coloso no cuentan como esquiva',()=>{
  const c=scenario('orbit');
  c.presentation.step(5,30,false,false);
  c.observe(30,[{id:'x',location:point(15)}],point(3));
  assert.equal(c.pressure('x'),undefined);
  for(let t=32;t<=52;t+=2){
    c.presentation.step(5,t,false,false);
    c.observe(t,[{id:'x',location:point(15)}],point(t/4,t/5));
  }
  assert.equal(c.pressure('x'),'hold');
});
test('Daño monotónico con mitigación, techos por ataque y escudo, sin doble impacto',()=>{
  for(const adjust of [colossusImpactDamage,coastalImpactDamage])for(const cap of [5.5,7,8,9,11,12,14,16,18]){
    let last=0;
    for(let i=0;i<=250;i++){
      const raw=adjust(i/10,cap),buff=duelDamage(raw,cap,'hold');
      assert.ok(buff>=last&&buff<=cap&&buff>=raw);
      assert.equal(duelDamage(raw,cap,'orbit'),raw);
      if(i===0)assert.equal(buff,0);
      last=buff;
    }
  }
});

import {ColossusPursuit} from '../src/core/ColossusPursuit.js';
import {ColossusTactics} from '../src/core/ColossusTactics.js';
test('Un muestreo repetido en el mismo tick no borra ni duplica la lectura de esquiva',()=>{
  const ai=new ColossusTactics();
  for(let tick=0;tick<=8;tick+=2){
    ai.sample('a',tick,point(4),zero,{x:0,z:.12});
    ai.sample('a',tick,point(4),zero,{x:0,z:-.12});
    assert.equal(ai.read('a',tick,4,false,1),tick===8?'orbit':undefined);
  }
  ai.forget('a');
  assert.equal(ai.read('a',8,4,false,1),undefined);
});

for(const kind of ['geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla']){
  test('Motor táctico de '+kind+' · 60 s, recambio de agresores y apertura individual',()=>{
    const state=new ColossusCombat(true),brain=new ColossusPursuit();
    const boss={position:zero,dx:0,dz:1,kind};
    const roster=Array.from({length:4},(_,i)=>({id:'p'+i,location:point(2)}));
    let rays=0,updates=0;
    const observed=new Set();
    for(let tick=0;tick<1200;tick+=2){
      const count=tick<960?Math.floor(tick/240)+1:0;
      const players=roster.slice(0,count);
      state.presentation.step(5,tick,false,false);
      players.forEach((p,i)=>{
        const key=['press','orbit','retreat','archer'][i];
        p.location=shapes[key](tick%60);
        if(tick%20===0)state.hit(p.id,p.location,key==='archer',tick,zero);
      });
      state.setParticipants(players.length);
      state.observe(tick,players,zero);
      for(const p of players)observed.add(state.pressure(p.id));
      if(tick%80===40&&count){
        state.connected('p0');state.openRecovery(tick,12);
        const scale=1+.25*(count-1);
        assert.equal(state.openingUntil('p0',tick),undefined);
        assert.equal(state.incomingDamage('p0',10,tick),5.5/scale);
        if(count>1){
          assert.equal(state.openingUntil('p1',tick),tick+12);
          assert.equal(state.incomingDamage('p1',10,tick),12.5/scale);
          assert.equal(state.openingUntil('p1',tick+12),undefined);
        }
      }
      const prior=rays;
      const result=brain.steer(boss,tick,state,players,()=>{rays++;return tick%100<65;});
      assert.ok(rays-prior<=count);
      if(!count||tick<state.recoveryUntil)assert.equal(result,undefined);
      if(result){assert.ok(Math.abs(result.angle)<=14);updates++;}
      if(!count)for(const p of roster)assert.equal(state.pressure(p.id),undefined);
    }
    assert.ok(updates>100&&rays>0&&rays<=160*4);
    for(const name of ['press','orbit','retreat','archer'])assert.ok(observed.has(name),name);
    assert.equal(state.incomingDamage('p0',10,1200),5.5);
    assert.deepEqual(state.recentAttackerIds(1200),[]);
  });
}
