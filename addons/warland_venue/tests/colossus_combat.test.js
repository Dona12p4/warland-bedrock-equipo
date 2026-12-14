import test from 'node:test';
import assert from 'node:assert/strict';
import {ColossusCombat,combatPhase,landCounterAttack} from '../src/core/ColossusCombat.js';

const at=(x,z,y=64)=>({x,y,z});
const origin=at(0,0),heading={dx:0,dz:1},stomp={base:origin,tip:at(0,1.0625)};

test('Fases de salud a 70% y 30%, sin mezclar patrones entre jugadores',()=>{
  assert.deepEqual([0,2,3,6,7,9].map(combatPhase),[0,0,1,1,2,2]);
  const fight=new ColossusCombat(),flank=at(2,0);
  for(const tick of [0,10])fight.hit('un jugador',flank,false,tick);
  fight.hit('otra persona',flank,false,11);
  assert.equal(fight.pattern('un jugador',flank,11,1),undefined);
  assert.equal(fight.pattern('un jugador',flank,11,2),'melee');
  assert.equal(fight.pattern('otra persona',flank,11,2),undefined);
  fight.hit('un jugador',flank,false,20);
  assert.equal(fight.pattern('un jugador',flank,20,0),'melee');
  assert.equal(fight.pattern('un jugador',flank,121,0),undefined);
});

test('Cuenta ráfagas sin duplicar eventos y responde al atacante que sigue el flanco en marcha',()=>{
  const fight=new ColossusCombat();
  for(const tick of [0,2,4,6,8]){
    const moving=tick/2;
    fight.hit('lateral',at(2,moving),false,tick,at(0,moving));
  }
  assert.equal(fight.pattern('lateral',at(2,4),8,0,at(0,4)),'melee');
  assert.equal(fight.pattern('lateral',at(-2,4),8,0,at(0,4)),undefined);
  assert.equal(fight.pattern('lateral',at(2,4,67),8,0,at(0,4)),undefined);
});

test('Moverse cambia el patrón y el aviso devuelve a tiempo todo el daño entrante',()=>{
  const fight=new ColossusCombat();
  for(const tick of [1,10])fight.hit('arquero',at(0,12),true,tick);
  fight.hit('arquero',at(4,12),true,20);
  assert.equal(fight.pattern('arquero',at(4,12),20,2),undefined);
  for(const tick of [30,40])fight.hit('arquero',at(4,12),true,tick);
  assert.equal(fight.pattern('arquero',at(4,12),40,0),'ranged');
  fight.counter('arquero',70);
  assert.equal(fight.pattern('arquero',at(4,12),40,2),undefined);
  assert.equal(fight.incomingDamage('arquero',10,69),6.5);
  assert.equal(fight.incomingDamage('otro',10,69),10);
  assert.equal(fight.incomingDamage('arquero',10,70),10);
  fight.counter('arquero',100);fight.endGuard();
  assert.equal(fight.incomingDamage('arquero',10,71),10);
});

test('Defensas ante un solo jugador junto a cola, flanco y debajo del cuerpo',()=>{
  assert.equal(landCounterAttack('melee',at(1,-4),origin,heading),'latigazo');
  assert.equal(landCounterAttack('melee',at(0,0),origin,heading,stomp),'stomp');
  assert.equal(landCounterAttack('melee',at(-3,2),origin,heading,stomp),'desplome');
  assert.equal(landCounterAttack('melee',at(-3,2,68),origin,heading,stomp),undefined);
  assert.equal(landCounterAttack('ranged',at(0,17),origin,heading),'emboscada');
  assert.equal(landCounterAttack('ranged',at(0,16),origin,heading,stomp),'mortero');
  assert.equal(landCounterAttack('ranged',at(0,16.01),origin,heading,stomp),undefined);
});

test('El historial detecta golpes durante una órbita y anticipa sobre el círculo',()=>{
  const rules=new ColossusCombat(),radius=3;
  const onOrbit=angle=>at(radius*Math.cos(angle),radius*Math.sin(angle));
  for(let tick=0;tick<=30;tick+=2){
    const location=onOrbit(tick/15);
    rules.observe(tick,[{id:'orbita',location}]);
    if(tick%10===0)rules.hit('orbita',location,false,tick,origin);
  }
  const current=onOrbit(2),projected=rules.lead('orbita',current,30,20,6,origin),future=onOrbit(2+20/15);
  assert.equal(rules.pattern('orbita',current,30,0,origin),'melee');
  assert.ok(Math.hypot(projected.x-future.x,projected.z-future.z)<.1);
  assert.ok(Math.abs(Math.hypot(projected.x,projected.z)-radius)<.001);
});

test('Giros bruscos, saltos y teletransportes descartan la predicción anterior',()=>{
  const simulate=middle=>{
    const rules=new ColossusCombat();
    for(const [tick,location] of [[0,at(0,0)],[2,at(.4,0)],[4,at(.8,0)],...middle]){
      rules.observe(tick,[{id:'p',location}]);
    }
    const [tick,position]=middle.at(-1);
    assert.deepEqual(rules.lead('p',position,tick,30,10),position);
    return rules;
  };
  simulate([[6,at(.4,0)]]);
  simulate([[6,at(1.2,0,65)]]);
  const teleported=simulate([[6,at(10,0)]]);
  assert.equal(teleported.contact('p',at(10,0),6,4,p=>p.x<1?p:undefined),undefined);
});

test('La trayectoria de contacto conserva el cruce entre muestras sólo en la ventana real',()=>{
  const rules=new ColossusCombat();
  rules.observe(20,[{id:'p',location:at(-.2,0)}]);
  rules.observe(22,[{id:'p',location:at(.2,0)}]);
  const check=(position,tick)=>Math.abs(position.x)<.05?tick:undefined;
  assert.equal(rules.contact('p',at(.2,0),22,20,check),21);
  assert.equal(rules.contact('p',at(.2,0),22,22,check),undefined);
});

test('La Geoda contesta a distancia de espada por detrás y usa mortero más allá de la pisada',()=>{
  assert.equal(landCounterAttack('melee',at(0,-5.8),origin,heading,stomp),'stomp');
  assert.equal(landCounterAttack('melee',at(0,-6.2),origin,heading,stomp),'mortero');
  assert.equal(landCounterAttack('melee',at(0,-7,5+origin.y),origin,heading,stomp),undefined);
});

test('La respuesta a un agresor validado amplía búsqueda y altura sin cambiar las técnicas normales',()=>{
  assert.equal(landCounterAttack('ranged',at(0,17),origin,heading,stomp),undefined);
  assert.equal(landCounterAttack('ranged',at(0,17),origin,heading,stomp,true),'mortero');
  assert.equal(landCounterAttack('ranged',at(0,19),origin,heading,undefined,true),'emboscada');
  assert.equal(landCounterAttack('ranged',at(0,32.1),origin,heading,undefined,true),undefined);
  for(const y of [66.51,66.8])assert.equal(landCounterAttack('melee',at(0,2.2,y),origin,heading,stomp,true),'mortero');
  assert.equal(landCounterAttack('melee',at(0,2.2,68),origin,heading,stomp,true),undefined);
});

test('El seguimiento sólo retiene ocho atacantes recientes y caduca sin golpes nuevos',()=>{
  const combat=new ColossusCombat();
  for(let i=0;i<9;i++)combat.hit('a'+i,at(14,0),true,i*5);
  assert.deepEqual(combat.recentAttackerIds(40),Array.from({length:8},(_,i)=>'a'+(i+1)));
  assert.deepEqual(combat.recentAttackerIds(161),[]);
});
