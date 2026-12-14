import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusCombat,maxRecentAttackers} from '../src/core/ColossusCombat.js';

function eligible(){
  const c=new ColossusCombat(true);
  c.presentation.step(5,0,false,false);c.frenzy.enabled=true;return c;
}
function provoke(f,tick=0){
  for(let i=0;i<3;i++)assert.equal(f.hit('a',tick+i*24),i===1);
  assert.equal(f.state,'pending');
}

test('Frenesí · aislado por jugador, cadencia mínima de 4 ticks y ventana móvil de 80 ticks',()=>{
  const c=eligible(),f=c.frenzy;
  for(let i=0;i<5;i++)f.hit('a',i%2);
  f.hit('b',0);f.hit('b',40);
  assert.equal(f.state,'idle');
  f.hit('b',81);assert.equal(f.state,'idle');
  f.hit('b',85);assert.equal(f.state,'pending');assert.equal(f.target,'b');
  f.hit('a',85);assert.equal(f.target,'b');
  f.step(165);assert.equal(f.state,'pending');
  f.step(166);assert.equal(f.state,'idle');assert.equal(f.used,false);
  for(const t of [170,174,255,259])f.hit('a',t);
  assert.equal(f.state,'idle');
  for(let i=0;i<100;i++)f.hit('p'+i,220+i);
  assert.equal(f.cadence.size,maxRecentAttackers);
});

test('Frenesí · 2.3 desactivado y reinicio conservan el bloqueo de nuevos disparos',()=>{
  for(const trial of [false,true]){
    const f=new ColossusCombat(trial).frenzy;
    for(let i=0;i<5;i++)f.hit('a',i*12);
    assert.equal(f.state,'idle');
    f.enabled=true;f.used=true;
    for(let i=0;i<10;i++)f.hit('a',100+i*12);
    assert.equal(f.state,'idle');assert.equal(f.start(230),false);
  }
});

test('Frenesí · reserva rechazada antes del primer ataque sin gastar ni abrir',()=>{
  const c=eligible(),f=c.frenzy;provoke(f);
  assert.ok(f.start(48));f.step(78);
  f.reserve=()=>false;
  assert.equal(f.commit(78),false);assert.equal(f.used,false);
  assert.equal(f.state,'idle');assert.equal(c.openingUntil('a',79),undefined);
  provoke(f,100);
});

for(const struck of [false,true])test('Frenesí · '+(struck?'el escudo evita el daño pero impide romper':'la apertura es grupal aunque un aliado sea alcanzado'),()=>{
  const c=eligible(),f=c.frenzy;
  c.setParticipants(4);provoke(f);
  let reserves=0;f.reserve=()=>++reserves===1;
  assert.ok(f.start(48));
  assert.equal(f.contact('a'),false);f.step(77);assert.equal(f.commit(77),false);
  f.step(78);assert.ok(f.commit(78));assert.equal(f.used,true);
  assert.ok(f.contact('b'));c.connected('b');assert.equal(f.contact('b'),false);
  if(struck)assert.ok(f.contact('a'));
  f.finish(138);assert.equal(f.state,'pause');assert.equal(c.openingUntil('a',138),undefined);
  c.discardCancelledAction();
  f.step(151);assert.equal(f.commit(151),false);
  f.step(152);assert.ok(f.commit(152));assert.ok(f.contact('b'));assert.equal(reserves,1);
  f.finish(212);
  if(struck){
    assert.equal(f.state,'spent');assert.equal(c.openingUntil('a',212),undefined);
    assert.equal(c.openingUntil('d',212),224);
    assert.equal(c.openingUntil('b',212),undefined);
  }else{
    assert.equal(f.state,'broken');assert.equal(c.recoveryUntil,272);
    for(const id of ['a','b','c','d']){
      assert.equal(c.incomingDamage(id,10,271),12.5/1.75);
      assert.equal(c.openingUntil(id,272),undefined);
    }
    f.step(272);assert.equal(f.state,'spent');
  }
  for(let i=0;i<10;i++)f.hit('a',300+i*12);
  assert.equal(f.state,'spent');
});

test('Frenesí · 40 ticks de retirada sin trayectoria y sin apertura compensatoria',()=>{
  const c=eligible(),f=c.frenzy;provoke(f);
  f.start(48);f.step(78);f.commit(78);f.finish(138);
  f.step(152);f.step(191);assert.equal(f.state,'ready');
  f.step(192);assert.equal(f.state,'spent');assert.equal(f.commit(192),false);
  assert.equal(c.openingUntil('a',192),undefined);
  assert.equal(c.recoveryUntil,212);
});

test('Frenesí · interrumpir en cada etapa borra la presa y nunca reanuda una reserva',()=>{
  for(const state of ['pending','warning','ready','attack','pause','broken']){
    const c=eligible(),f=c.frenzy;provoke(f);
    for(const step of [()=>f.start(48),()=>f.step(78),()=>f.commit(78),()=>f.finish(138),
      ()=>f.step(152),()=>f.commit(152),()=>f.finish(212)]){
      if(f.state===state)break;
      step();
    }
    assert.equal(f.state,state);
    const now=f.since+1,used=f.used;
    f.cancel(now);assert.equal(f.target,undefined);assert.equal(f.active,false);
    assert.equal(f.contact('a'),false);assert.equal(c.openingUntil('a',now),undefined);
    const reloaded=eligible().frenzy;reloaded.used=used;
    for(let i=0;i<5;i++)reloaded.hit('a',i*10);
    assert.equal(reloaded.state,used?'idle':'pending');
  }
});

test('Frenesí · umbral inclusivo a 80 ticks y desempate por orden del impacto confirmado',()=>{
  const f=eligible().frenzy;
  for(let t=0;t<=80;t+=40){
    f.hit('uno',t);f.hit('dos',t);
  }
  assert.equal(f.target,'uno');assert.equal(f.state,'pending');
});

test('Frenesí · dos impactos recientes del mismo agresor completan la preparación',()=>{
  const f=eligible().frenzy;
  f.hit('a',0);f.hit('b',12);assert.equal(f.primed(14),false);
  assert.equal(f.hit('a',24),true);
  assert.equal(f.primed(80),true);assert.equal(f.primed(81),false);
});
test('Frenesí · arrastra como máximo dos de fase I y exige un golpe nuevo en fase II',()=>{
  const f=eligible().frenzy;
  for(let tick=0;tick<=120;tick+=12)assert.equal(f.hit('a',tick,false),false);
  assert.equal(f.state,'idle');assert.equal(f.primed(120),true);
  f.hit('a',123,true);assert.equal(f.state,'idle');
  f.hit('b',124,true);assert.equal(f.state,'idle');
  f.hit('a',124,true);assert.equal(f.state,'pending');assert.equal(f.target,'a');
});
test('Frenesí · si caduca un golpe anterior, el primer ataque de fase II solo avisa',()=>{
  const f=eligible().frenzy;
  f.hit('a',0,false);f.hit('a',40,false);
  assert.equal(f.hit('a',81,true),true);assert.equal(f.state,'idle');
  f.hit('a',85,true);assert.equal(f.state,'pending');
});

test('Frenesí repetible · golpes compartidos, simultáneos y filtro individual, enfriamiento desde el fin',()=>{
 const c=new ColossusCombat(true),f=c.frenzy;
 c.presentation.step(1,0,false,false);f.enabled=f.repeat=true;
 f.hit('a',0,false);f.hit('a',0,false);f.hit('a',3,false);
 assert.equal(f.primed(3),false);
 assert.equal(f.hit('b',3,false),true);assert.equal(f.hit('a',4,false),false);
 assert.deepEqual(f.candidates,['a','b']);assert.ok(f.start(4));
 f.step(34);assert.ok(f.commit(34));assert.ok(f.contact('a'));f.finish(48);
 f.step(62);assert.ok(f.commit(62));f.finish(84);assert.equal(f.state,'spent');
 for(const n of [85,101,221,315,319,323])f.hit('a',n,false);
 assert.equal(f.state,'spent');
 f.hit('a',324,false);assert.equal(f.action,1);assert.equal(f.touched,false);
 assert.equal(f.hit('b',324,false),true);f.hit('a',328,false);assert.equal(f.state,'pending');
 assert.ok(f.start(328));f.step(358);assert.ok(f.commit(358));f.finish(399);
 f.step(413);assert.ok(f.commit(413));f.finish(459);assert.equal(f.state,'broken');
 assert.equal(c.incomingDamage('a',8,460),10);
 f.step(519);assert.equal(f.state,'spent');
 for(const n of [742,746,750,758])f.hit('a',n,false);
 assert.equal(f.state,'spent');f.step(759);assert.equal(f.state,'idle');assert.equal(f.primed(759),false);
});
