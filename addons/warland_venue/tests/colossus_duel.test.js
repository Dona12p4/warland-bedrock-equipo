import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {beyondRetaliation,ColossusCombat} from '../src/core/ColossusCombat.js';
import {damageStage,validateColossi} from '../src/core/Colossi.js';
import {togglePreference,venuePreferences} from '../src/bedrock/VenuePreferences.js';

const mock='data:text/javascript,'+encodeURIComponent('export class Player {}');
registerHooks({resolve(spec,ctx,next){
  return spec==='@minecraft/server'?{url:mock,shortCircuit:true}:next(spec,ctx);
}});
const {Player}=await import('@minecraft/server');
const {ColossusAttackers}=await import('../src/bedrock/ColossusAttackers.js');

const point=(x=0,y=64,z=0)=>({x,y,z});
const closeTo=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} ≈ ${expected}`);

test('El modo clásico conserva las fases, la guardia personal y el daño original',()=>{
  const combat=new ColossusCombat();
  combat.setParticipants(4);
  assert.deepEqual([0,2,3,5,6,7,9].map(stage=>combat.phase(stage)),[0,0,1,1,1,2,2]);
  combat.openRecovery(100,32);
  assert.equal(combat.recoveryUntil,132);
  assert.equal(combat.cue(5,100),undefined);
  assert.equal(combat.incomingDamage('A',20,100,true),20);
  combat.hit('A',point(),false,100);
  combat.counter('A',110);
  assert.equal(combat.recentHit('A',109),false);
  assert.equal(combat.incomingDamage('A',20,109,true),13);
  assert.equal(combat.incomingDamage('B',20,109),20);
  assert.equal(combat.incomingDamage('A',20,110),20);
});

test('La fase del duelo cruza exactamente el 50 % y el aviso no se repite al recargar',()=>{
  const combat=new ColossusCombat(true),justAbove=damageStage(101,200),atHalf=damageStage(100,200);
  assert.equal(justAbove,4);
  assert.equal(atHalf,5);
  assert.equal(combat.phase(justAbove),1);
  assert.equal(combat.phase(atHalf),2);
  assert.equal(combat.cue(justAbove,10),undefined);
  assert.equal(combat.cue(atHalf,12),'phase');
  assert.equal(combat.cue(atHalf,14),undefined);
  assert.equal(combat.cue(justAbove,16),undefined);
  assert.equal(combat.cue(atHalf,18),undefined);

  const reloaded=new ColossusCombat(true);
  assert.equal(reloaded.phase(atHalf),2);
  assert.equal(reloaded.cue(atHalf,200),undefined);
  assert.equal(reloaded.cue(6,202),undefined);
  assert.equal(reloaded.cue(10,204),undefined);
  assert.equal(reloaded.incomingDamage('A',20,202),11);
});

test('La recuperación marca 0, 8 y 16, y pierde la bonificación exactamente en 20',()=>{
  const combat=new ColossusCombat(true),start=100;
  combat.openRecovery(start,32);
  const ticks=[0,1,7,8,9,15,16,17,19,20,31,32];
  assert.deepEqual(ticks.map(tick=>combat.cue(3,start+tick)),[
    'opening',undefined,undefined,'opening',undefined,undefined,'opening',undefined,undefined,undefined,undefined,undefined,
  ]);
  for(const tick of [0,8,16,19])assert.equal(combat.incomingDamage('A',20,start+tick),25);
  for(const tick of [20,31,32])assert.equal(combat.incomingDamage('A',20,start+tick),20);
  assert.equal(combat.recoveryUntil,132);
});

test('Cancelar corta la guardia sin abrir vulnerabilidad, y una recuperación corta limita la ventana',()=>{
  const combat=new ColossusCombat(true);
  combat.counter('A',40);
  assert.equal(combat.incomingDamage('A',20,15),13);
  combat.endGuard();
  combat.recoveryUntil=47;
  assert.equal(combat.incomingDamage('A',20,16),20);
  assert.equal(combat.cue(3,16),undefined);
  assert.equal(combat.cue(3,46),undefined);
  combat.openRecovery(50,9);
  assert.equal(combat.cue(3,50),'opening');
  assert.equal(combat.cue(3,58),'opening');
  assert.equal(combat.cue(3,59),undefined);
  assert.equal(combat.incomingDamage('A',20,58),25);
  assert.equal(combat.incomingDamage('A',20,59),20);
});

test('La presión del grupo se acota de uno a cuatro y escala el daño recibido',()=>{
  const combat=new ColossusCombat(true);
  for(const [players,denominator,phase] of [[0,1,0],[1,1,0],[2,1.25,1],[3,1.50,1],[4,1.75,1],[9,1.75,1]]){
    combat.setParticipants(players);
    assert.equal(combat.phase(0),phase);
    assert.equal(combat.phase(5),2);
    closeTo(combat.incomingDamage('A',20,0),20/denominator);
  }
  combat.setParticipants(1);
  assert.equal(combat.phase(0),0);
  assert.equal(combat.incomingDamage('A',20,0),20);
});

test('La guardia solo reduce el daño del provocador y consume el patrón sin olvidar su participación',()=>{
  const combat=new ColossusCombat(true),target=point(1);
  for(const tick of [0,4])combat.hit('A',target,false,tick);
  assert.equal(combat.pattern('A',target,4,2),'melee');
  assert.equal(combat.pattern('A',target,4,1),undefined);
  combat.hit('B',target,true,5);
  combat.counter('A',24);
  assert.deepEqual(combat.recentAttackerIds(6),['A','B']);
  assert.equal(combat.recentHit('A',6,'melee'),true);
  assert.equal(combat.pattern('A',target,6,2),undefined);

  combat.setParticipants(combat.recentAttackerIds(6).length);
  combat.openRecovery(16,32);
  closeTo(combat.incomingDamage('A',20,23),13/1.25);
  closeTo(combat.incomingDamage('B',20,23),25/1.25);
  closeTo(combat.incomingDamage('A',20,24),25/1.25);
  closeTo(combat.incomingDamage('A',20,23,true),4/1.25);
});

test('El límite de represalia de proyectiles es esférico e incluye exactamente 32 bloques',()=>{
  const origin=point(10,64,-5),combat=new ColossusCombat(true);
  for(const [target,far] of [[point(42,64,-5),false],[point(42.01,64,-5),true],
    [point(10,96,-5),false],[point(10,96.01,-5),true],[point(34,83,3),false],[point(34,84,3),true]]){
    assert.equal(beyondRetaliation(target,origin),far);
    assert.equal(combat.incomingDamage('arquero',20,0,far),far?4:20);
    assert.equal(combat.incomingDamage('melee',20,0),20);
  }
});

test('La atribución de proyectiles sobrevive al impacto y caduca después de dos ticks',()=>{
  const shooters=new ColossusAttackers(),first=new Player(),second=new Player();
  const arrow=(id,owner)=>({id,isValid:true,getComponent(type){
    assert.equal(type,'minecraft:projectile');
    return {owner};
  }});
  const a=arrow('a',first),b=arrow('b',second),c=arrow('c',first);
  assert.equal(shooters.owner({damagingEntity:second,damagingProjectile:a}),second);
  for(const [projectile,owner] of [[a,first],[b,second],[c,first]]){
    assert.equal(shooters.owner({damagingProjectile:projectile}),owner);
    shooters.remember(projectile,owner,10);
    projectile.isValid=false;
  }
  assert.equal(shooters.resolve({damagingProjectile:a},12),first);
  assert.equal(shooters.resolve({damagingProjectile:b},12),second);
  assert.equal(shooters.resolve({damagingProjectile:a},12),undefined);
  assert.equal(shooters.resolve({damagingProjectile:c},13),undefined);
});

test('Cada participante permanece hasta el tick 120 inclusive',()=>{
  const combat=new ColossusCombat(true),target=point();
  combat.hit('A',target,true,10);
  combat.hit('B',target,false,11);
  assert.deepEqual(combat.recentAttackerIds(130),['A','B']);
  assert.equal(combat.recentHit('A',130,'ranged'),true);
  assert.equal(combat.recentHit('A',131,'ranged'),false);
  assert.deepEqual(combat.recentAttackerIds(131),['B']);
});

test('El noveno participante desplaza al más antiguo de los ocho vigentes',()=>{
  const combat=new ColossusCombat(true),target=point();
  for(let i=0;i<8;i++)combat.hit(`P${i}`,target,i%2===0,10+i);
  const current=Array.from({length:8},(_,i)=>`P${i}`);
  assert.deepEqual(combat.recentAttackerIds(17),current);
  combat.hit('P0',target,false,18);
  combat.hit('P8',target,false,19);
  assert.deepEqual(combat.recentAttackerIds(19),['P0',...current.slice(2),'P8']);
  assert.equal(combat.recentHit('P1',19),false);
});

test('Alternar cuerpo a cuerpo y arco conserva un solo participante sin sumar rachas mixtas',()=>{
  const combat=new ColossusCombat(true),target=point(2);
  combat.hit('A',target,false,0);
  combat.hit('A',target,true,4);
  assert.equal(combat.recentHit('A',4,'melee'),false);
  assert.equal(combat.recentHit('A',4,'ranged'),true);
  assert.equal(combat.pattern('A',target,4,2),undefined);
  combat.hit('A',target,true,6);
  assert.equal(combat.pattern('A',target,6,2),undefined);
  combat.hit('A',target,true,8);
  assert.equal(combat.pattern('A',target,8,2),'ranged');
  assert.deepEqual(combat.recentAttackerIds(8),['A']);
  combat.hit('A',target,false,12);
  assert.equal(combat.pattern('A',target,12,2),undefined);
  assert.equal(combat.recentHit('A',12,'melee'),true);
});

test('El registro admite salidas clásicas existentes y exige un ensayo corto para activar duelo',()=>{
  const trip={kind:'gorilla',token:'trial',entityId:'gorilla',origin:point(),position:point(1),
    dx:1,dz:0,distance:30,start:1,due:60001,quick:true,phase:'walk',endAt:0,paid:0,rewards:[1],rocks:[],cursor:0};
  const load=overrides=>validateColossi(JSON.parse(JSON.stringify({schema:1,trip:{...trip,...overrides}})));
  assert.doesNotThrow(()=>load({}));
  assert.doesNotThrow(()=>load({quick:false}));
  assert.doesNotThrow(()=>load({duel:true}));
  assert.throws(()=>load({quick:false,duel:true}));
  for(const duel of [false,0,1,'true',null,{}])assert.throws(()=>load({duel}));
});

test('Las preferencias del duelo se guardan por jugador y cada opción conserva las demás',()=>{
  function player(properties=new Map()){
    return {properties,getDynamicProperty:key=>properties.get(key),setDynamicProperty(key,value){
      if(value===undefined)properties.delete(key);
      else properties.set(key,value);
    }};
  }
  const first=player(),second=player();
  const defaults={cinematics:true,ambient:true,music:true,particles:true,trail:false,beacon:true};
  assert.deepEqual(venuePreferences(first),defaults);
  for(const [option,enabled] of [['cinematics',false],['ambient',false],['music',false],['particles',false],['trail',true],['beacon',false]]){
    assert.equal(togglePreference(first,option),enabled);
  }
  const reconnected=player(first.properties);
  assert.deepEqual(venuePreferences(reconnected),{cinematics:false,ambient:false,music:false,particles:false,trail:true,beacon:false});
  assert.deepEqual(venuePreferences(second),defaults);
  assert.equal(togglePreference(reconnected,'music'),true);
  assert.deepEqual(venuePreferences(reconnected),{cinematics:false,ambient:false,music:true,particles:false,trail:true,beacon:false});
  for(const option of ['cinematics','ambient','particles','trail','beacon'])togglePreference(reconnected,option);
  assert.deepEqual(venuePreferences(reconnected),defaults);
  assert.equal(first.properties.size,0);
});
