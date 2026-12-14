import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {ColossusCombat} from '../src/core/ColossusCombat.js';
import {GORILLA,gorillaRockImpact} from '../src/core/Gorilla.js';

const engine='data:text/javascript,'+encodeURIComponent(`
 export class Player {}
 export const EntityDamageCause={contact:'contact'}, GameMode={Survival:'survival',Adventure:'adventure'},
 EquipmentSlot={Offhand:'offhand',Mainhand:'mainhand'};
`);
registerHooks({resolve(s,c,n){return s==='@minecraft/server'?{url:engine,shortCircuit:true}:n(s,c);}});
const {Player}=await import('@minecraft/server');
const {GorillaEncounter}=await import('../src/bedrock/Gorilla.js');

const at=(x,y,z)=>({x,y,z});
class Participant extends Player {
  isValid=true;
  hits=[];
  constructor(id,location){super();this.id=id;this.location=location;}
  getGameMode(){return 'survival';}
  getComponent(){return {currentValue:20};}
  boxes=0;
  getAABB(){this.boxes++;const {x,y,z}=this.location;return {center:at(x,y+.9,z),extent:at(.3,.9,.3)};}
  getHeadLocation(){const {x,y,z}=this.location;return at(x,y+1.62,z);}
  applyDamage(damage){this.hits.push(damage);return true;}
}

function encounter({position=at(0,63,10),enraged=false,provoked=true,ranged=true,stage=0}={}){
  const start=at(0,66,0),archer=new Participant('arquero',position);
  const spectator=new Participant('espectador',at(0,66.4,7.3));
  const participants=[spectator,archer],fx=[];
  let wall,roof,unloaded,terrainProbes=0,pose;
  const d={
    isChunkLoaded(p){return !unloaded||p.z<unloaded[0]||p.z>unloaded[1];},
    getPlayers({location,maxDistance}){
      return participants.filter(p=>Math.hypot(location.x-p.location.x,location.y-p.location.y,location.z-p.location.z)<=maxDistance);
    },
    getBlockFromRay(from,dir,{maxDistance}){
      const wallAt=wall!==undefined&&dir.z>0?(wall-from.z)/dir.z:Infinity;
      const roofAt=roof!==undefined&&dir.y>0?(roof-from.y)/dir.y:Infinity;
      const distance=Math.min(wallAt>=0?wallAt:Infinity,roofAt>=0?roofAt:Infinity);
      if(distance>maxDistance)return;
      return {block:at(0,0,0),faceLocation:at(from.x+dir.x*distance,from.y+dir.y*distance,from.z+dir.z*distance)};
    },
    spawnParticle(id,p){fx.push([id,p]);},playSound(){},
  };
  const mob={location:start,dimension:d,getProperty(){return pose;},setProperty(_key,value){pose=value;},teleport(p){this.location=p;},clearVelocity(){},getEffect(){}};
  const t={position:start,dx:0,dz:1,start:Date.now(),due:Date.now()+60000,distance:96,paid:0};
  const rules=new ColossusCombat(),actor=new GorillaEncounter(()=>true,()=>{},0);
  if(provoked)for(const tick of [100,115,130])rules.hit(archer.id,archer.location,ranged,tick,start);
  const terrain=(x,z)=>{
    terrainProbes++;
    return x===0&&z===0?start:undefined;
  };
  return {archer,spectator,fx,rules,mob,blockAt(z){wall=z;},roofAt(y){roof=y;},unload(from,to){unloaded=[from,to];},
    terrainProbes(){return terrainProbes;},currentPose(){return pose;},
    step(age){actor.tick(t,mob,140+age,stage,()=>{},terrain,rules,[archer],enraged);}};
}

test('Una piedra golpea el cuerpo del arquero durante el vuelo aunque esté fuera de la marca',()=>{
 const scene=encounter();scene.step(0);
 assert.ok(scene.fx.some(([id,p])=>id.endsWith('gorilla_salto')&&p.z>10));
 for(let i=2;i<=32;i+=2)scene.step(i);
 // The archer steps onto a raised bank that crosses the visible descending trajectory.
 scene.archer.location=at(0,66.4,7.5);
 for(let i=34;i<=46;i+=2)scene.step(i);
 assert.deepEqual(scene.archer.hits,[GORILLA.attacks.manotazo.power]);
 assert.deepEqual(scene.spectator.hits,[]);
 assert.ok(scene.archer.boxes>0&&scene.archer.boxes<=13);
 assert.equal(scene.spectator.boxes,0);
 assert.ok(scene.terrainProbes()<=12);
});

test('El primer sólido termina la piedra y salir de su trayectoria y marca sigue siendo esquiva',()=>{
 for(const solid of [true,false]){
  const scene=encounter();scene.step(0);
  for(let i=2;i<=32;i+=2)scene.step(i);
  if(solid){
   scene.archer.location=at(0,66.4,7.5);scene.blockAt(7.05);
  }else scene.archer.location=at(2.1,63,10);
  for(let i=34;i<=46;i+=2)scene.step(i);
  assert.deepEqual(scene.archer.hits,[]);
  assert.deepEqual(scene.spectator.hits,[]);
 }
});

test('Un salto breve del reloj termina el vuelo; una interrupción larga no causa daño retrasado',()=>{
 for(const delay of [44,46]){
  const scene=encounter();scene.step(0);
  for(let i=2;i<=40;i+=2)scene.step(i);
  assert.deepEqual(scene.archer.hits,[]);
  scene.step(delay);scene.step(52);
  assert.deepEqual(scene.archer.hits,delay===44?[GORILLA.attacks.manotazo.power]:[]);
 }
});

test('Un tramo de 0,6 bloques detecta pared y cuerpo sin ampliar la zona de impacto',async()=>{
 const {traceColossusPath}=await import('../src/bedrock/ColossusReach.js');
 const {segmentEntry}=await import('../src/core/Collision.js');
 const box={center:at(0,1,1.1),extent:at(.3,.9,.3)};
 const d={getBlockFromRay(from,dir,{maxDistance}){
   if(Math.floor(maxDistance)>=1)return {block:at(0,1,1),faceLocation:at(0,0,0)};
 }};
 const start=at(0,1,.6);
 assert.ok(traceColossusPath(d,start,at(0,1,1.2)));
 assert.equal(traceColossusPath(d,start,at(0,1,.99)),undefined);
 assert.ok(Math.abs(segmentEntry(start,at(0,1,1.2),box)-1/3)<.0001);
 assert.equal(segmentEntry(start,at(0,1,.75),box),undefined);
 assert.equal(segmentEntry(at(.31,1,1),at(.31,1,1.4),box),undefined);
 assert.equal(segmentEntry(at(0,1,1.1),start,box),0);
 assert.ok(Math.abs(segmentEntry(at(0,1,2),at(0,1,1),box)-.6)<.0001);
});


test('Furia permite la pedrada sólo al arquero real dentro de 32 bloques, incluido en una torre',()=>{
 for(const [position,enraged,provoked,ranged,expected] of [
  [at(0,66,32),true,true,true,true],
  [at(0,82,9),true,true,true,true],
  [at(0,66,22),false,true,true,false],
  [at(0,66,22),true,false,true,false],
  [at(0,66,22),true,true,false,false],
  [at(0,66,32.1),true,true,true,false],
  [at(0,94,17),true,true,true,false],
 ]){
  const scene=encounter({position,enraged,provoked,ranged,stage:5});
  scene.step(0);assert.equal(scene.currentPose()===GORILLA.attacks.manotazo.pose,expected);
  const target=scene.archer.location;
  if(expected)assert.ok(scene.fx.some(([id,p])=>id.endsWith('gorilla_salto')&&Math.hypot(p.x-target.x,p.z-target.z)<2.25&&p.y>target.y));
  for(let age=2;age<=72;age+=2)scene.step(age);
  assert.deepEqual(scene.archer.hits,expected?[GORILLA.attacks.manotazo.power]:[]);
  assert.deepEqual(scene.spectator.hits,[]);
 }
});

test('La pedrada extendida conserva el punto tras el aviso, deja esquivar y baja el brazo al acabar el clip',()=>{
 const position=at(0,66,31),scene=encounter({position,enraged:true});
 scene.step(0);
 const impact=gorillaRockImpact(at(0,68.6,0),position,true);
 assert.ok(impact>44);
 for(let age=2;age<=impact+4;age+=2){
  if(age===14)scene.archer.location=at(2.8,66,31);
  scene.step(age);
  if(age===44){
   assert.equal(scene.currentPose(),0);
   assert.equal(scene.rules.recoveryUntil,0);
  }
 }
 assert.deepEqual(scene.archer.hits,[]);
 assert.deepEqual(scene.spectator.hits,[]);
 assert.ok(scene.rules.recoveryUntil>=140+impact+32);
 assert.ok(scene.fx.some(([id,p])=>id.endsWith('gorilla_roca')&&p.z>24));
 // The lit circle remains centered before the defender moves.
 assert.ok(scene.fx.filter(([id,p])=>id.endsWith('gorilla_salto')&&p.z>28).every(([,p])=>Math.abs(p.x)<2.3));
});

test('La pedrada de furia respeta el techo inicial, paredes sobrevenidas y chunks descargados',()=>{
 for(const obstruction of ['techo','pared','tramo descargado','descarga durante el vuelo']){
  const scene=encounter({position:at(0,66,28),enraged:true});
  if(obstruction==='techo')scene.roofAt(70);
  if(obstruction==='tramo descargado')scene.unload(11,19);
  scene.step(0);
  const blockedAtStart=obstruction==='techo'||obstruction==='tramo descargado';
  assert.equal(scene.currentPose()===GORILLA.attacks.manotazo.pose,!blockedAtStart);
  if(obstruction==='pared')scene.blockAt(9);
  if(obstruction==='descarga durante el vuelo')scene.unload(10,18);
  for(let age=2;age<=72;age+=2)scene.step(age);
  assert.deepEqual(scene.archer.hits,[]);
 }
});

test('Gorila · un salto sin apoyo interrumpe la guardia, con pausa pero sin premio de contraataque',()=>{
  const {mob}=encounter(),t={position:mob.location,dx:0,dz:1};
  const actor=new GorillaEncounter(()=>true,()=>{},0),combat=new ColossusCombat(true);
  combat.counter('a',100);
  actor.warn=()=>{};
  actor.action(t,mob,{kind:'salto',start:0,hop:3,distance:0,origin:mob.location},30,()=>undefined,combat);
  assert.equal(combat.recoveryUntil,62);
  assert.equal(combat.incomingDamage('a',10,31),10);
  assert.equal(combat.cue(5,31),undefined);
});
