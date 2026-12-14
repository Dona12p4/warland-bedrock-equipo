import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {beaconDirection,beaconPosition,beaconEmblem,beamCenters,beamVisible} from '../src/core/ColossusBeacon.js';
const mock='data:text/javascript,'+encodeURIComponent(`
 export class MolangVariableMap{setFloat(k,v){this[k]=v;}}
 export const GameMode={Spectator:'Spectator'};
 export const world={players:[],getEntity(id){this.lookups++;if(this.fail)throw Error();return this.mob?.id===id?this.mob:undefined;},getAllPlayers(){return this.players;}};
 export const system={currentTick:0,runInterval(f,period){this.run=f;this.period=period;}};
 export const hasOwnedCamera=p=>p.camera;
`);
registerHooks({resolve(id,ctx,next){return id==='@minecraft/server'||id==='./Presentation.js'?{url:mock,shortCircuit:true}:next(id,ctx);}});
const {system,world}=await import('@minecraft/server');
const {registerColossusBeacon}=await import('../src/bedrock/ColossusBeacon.js');
const {actionBar}=await import('../src/bedrock/ActionBar.js');
const start=()=>({token:'trip',entityId:'actor',kind:'gorilla',phase:'walk',due:Date.now()+10000,position:{x:0,y:70,z:0}});
function player(id,x){
  const hud=[],fx=[];
  return {id,hud,fx,isValid:true,head:{x,y:72,z:0},yaw:0,dimension:{id:'minecraft:overworld',heightRange:{min:-64,max:320},
      reads:0,isChunkLoaded:()=>true,getBlockFromRay:()=>undefined,
      getTopmostBlock(){this.reads++;return {y:63};}},
    getHeadLocation(){return this.head;},getViewDirection(){return this.view??{x:0,y:0,z:1};},getRotation(){return {y:this.yaw};},spawnParticle:(name,at,vars)=>fx.push({name,at,vars}),
    getGameMode(){return this.mode;},getComponent(){return {currentValue:this.hp??20};},getDynamicProperty(){return this.flags;},onScreenDisplay:{setActionBar:t=>hud.push(t)}};
}
function setup(...players){
  world.players=players;
  const t=start();
  world.lookups=0;world.fail=false;
  world.mob={isValid:true,id:t.entityId,location:t.position,dimension:{id:'minecraft:overworld'},typeId:'warland_meteor:gorilla',
    getComponent(key){if(key==='minecraft:health')return {currentValue:this.hp??30};},
    getDynamicProperty(key){if(key==='warland_venue:colossus_token')return this.token??t.token;}};
  registerColossusBeacon(()=>t);
  assert.equal(system.period,10);
  return {t,step:now=>{system.currentTick=now;system.run();}};
}
test('Ocho sectores relativos alineados con yaw de Bedrock, sin cifras. El límite de llegada es inclusivo',()=>{
  const t=start(),head={x:0,y:74,z:-80};
  for(const [i,arrow] of [...'↑↗→↘↓↙←↖'].entries()){
    const {text}=beaconDirection(t,head,360-i*45);
    assert.ok(text.includes(arrow));assert.doesNotMatch(text.replace(/§./g,''),/\d/);
  }
  const ray=beaconDirection(t,head,0);
  assert.equal(beaconDirection(t,{...head,z:-19},0),undefined);
  assert.deepEqual(beaconPosition(head,ray),{x:0,y:75.3,z:-73});
  assert.equal(beaconPosition(head,ray,1),undefined);
});
test('Guías privadas opuestas. Rastro equivalente a la especie y aviso con renovación acotada',()=>{
  const a=player('A',80),b=player('B',-80);
  const {step,t}=setup(a,b);
  step(30);
  assert.match(a.hud[0],/→/);assert.match(b.hud[0],/←/);
  assert.equal(a.fx[0].at.x,0);assert.equal(b.fx[0].at.x,0);assert.equal(world.lookups,1);
  assert.deepEqual([...new Set(a.fx.map(x=>x.name))],['warland_venue:beacon_gorilla','warland_venue:gorilla_carga']);
  assert.deepEqual(a.fx.at(-1).at,{x:73,y:71.4,z:0});
  step(40);assert.equal(a.hud.length,1);
  step(50);assert.equal(a.hud.length,2);
  t.position.x=62;step(60);assert.equal(a.hud.at(-1),' ');assert.notEqual(b.hud.at(-1),' ');
  actionBar(b,'exit','salida');t.closing=true;step(70);assert.equal(b.hud.at(-1),'salida');
});
test('Pared, fallo de raycast y partículas, cámara, ajustes, dimensión y caducidad',()=>{
  const a=player('A',80),b=player('B',-80),c=player('C',-120);
  a.dimension.getBlockFromRay=()=>({block:{x:76,y:72,z:0},faceLocation:{x:0,y:.55,z:0}});
  b.dimension.getBlockFromRay=()=>{throw Error();};
  c.flags=8;
  const {step,t}=setup(a,b,c);step(30);
  assert.ok(a.fx.length>0&&a.fx.every(f=>f.name==='warland_venue:beacon_gorilla'&&f.at.x===0));
  assert.ok(b.fx.length>0&&b.fx.every(f=>f.name==='warland_venue:beacon_gorilla'));assert.match(b.hud[0],/←/);
  assert.ok(c.fx.length>0&&c.fx.every(f=>f.name==='warland_venue:beacon_gorilla'));
  a.camera=true;b.flags=32;c.dimension.id='minecraft:the_end';
  step(40);for(const p of [a,b,c])assert.equal(p.hud.at(-1),' ');
  a.camera=false;a.spawnParticle=()=>{throw Error();};
  step(50);assert.match(a.hud.at(-1),/→/);
  t.due=0;step(60);assert.equal(a.hud.at(-1),' ');
});
test('A 57 señala la posición real, incluso tras pared. Al alcanzar 19 se retira',()=>{
  const a=player('A',57),b=player('B',-31);
  const {step,t}=setup(a,b);step(10);
  assert.deepEqual(a.fx[0].at,{x:0,y:88,z:0});
  assert.equal(a.dimension.reads,0);
  a.dimension.getBlockFromRay=()=>({block:{x:12,y:72,z:0},faceLocation:{x:0,y:0,z:0}});
  b.dimension.getBlockFromRay=()=>({block:{x:-28,y:72,z:0},faceLocation:{x:0,y:0,z:0}});
  t.position.x=3;step(30);assert.equal(a.fx[4].at.x,3);
  b.head.x=-16;const count=b.fx.length;step(40);assert.equal(b.fx.length,count);
  assert.equal(b.hud.at(-1),' ');
  a.mode='Spectator';b.hp=0;step(50);
  assert.equal(a.hud.at(-1),' ');assert.equal(b.hud.at(-1),' ');
  a.mode='Survival';step(60);world.players=[];step(70);assert.equal(a.hud.at(-1),' ');
});
test('Suelo Y64, vuelo Y139, carrera y giro mantienen la columna; cada tramo conserva XYZ',()=>{
  const p=player('P',300),{step}=setup(p);
  p.head.y=64;step(10);
  const original=p.fx.splice(0).map(f=>f.at);
  assert.deepEqual(original.map(a=>a.y),[88,112,136]);
  p.head={x:280,y:139,z:8};p.yaw=180;
  step(20);const moved=p.fx.splice(0).map(f=>f.at);
  assert.deepEqual(moved.slice(0,original.length),original);
  assert.ok(moved.some(a=>Math.abs(a.y-139)<=12));assert.equal(p.dimension.reads,0);
  assert.match(p.hud.at(-1),/←/);
  p.head={x:266,y:139,z:0};step(30);
  assert.equal(p.dimension.reads,0);assert.equal(p.fx[0].at.x,0);
});
test('El haz y el rumbo siguen la posición viva, sin columnas de suelo ni ruta sustituta',()=>{
  const a=player('A',300),b=player('B',-90),{step,t}=setup(a,b);
  t.position={x:900,y:130,z:0};a.view=towards(90);
  world.mob.location={x:2.25,y:70,z:-1.5};step(10);
  assert.match(a.hud[0],/→/);assert.equal(world.lookups,1);
  assert.equal(emblems(a).length,1);
  const mark=emblems(a)[0];
  rightOfBeam(a.head,world.mob.location,mark.at,mark.vars['variable.icon_radius']);
  for(const p of [a,b]){
    assert.deepEqual(p.fx[0].at,{x:2.25,y:88,z:-1.5});
    assert.equal(p.dimension.reads,0);p.fx.length=0;
  }
  actionBar(a,'exit','salida');world.mob.location={x:-7,y:35,z:44};step(20);
  assert.equal(world.lookups,2);
  assert.deepEqual(b.fx.at(-1).at,{x:-7,y:149,z:44});
  assert.equal(a.hud.at(-1),'salida');
});
test('Desaparece en toda la banda muy cerca, a 48 inclusive y reaparece solo pasando 56',()=>{
  const p=player('P',90),{step}=setup(p);p.view=towards(90);
  let now=0;
  for(const [distance,active] of [[90,true],[56,true],[49,true],[48,false],[43,false],[20,false],[19,false],[40,false],[48,false],[56,false],[56.1,true]]){
    p.head.x=distance;p.fx.length=0;step(now+=10);
    assert.equal(p.fx.some(f=>f.name==='warland_venue:beacon_gorilla'),active);
    assert.equal(emblems(p).length,Number(active));
    if(distance>19&&distance<48)assert.match(p.hud.at(-1),/muy cerca/);
  }
  for(let n=0;n<=48;n++)assert.equal(beamVisible(n,true),false);
  p.head={x:25,y:195,z:0};p.fx.length=0;step(now+=10);
  assert.equal(p.fx.filter(f=>f.name.includes('beacon')).length,0);
});
test('Sin entidad viva del encuentro no hay marcador, ni siquiera si el registro tiene una posición',()=>{
  const p=player('P',300),{step,t}=setup(p);p.view=towards(90);
  const valid=world.mob;
  let now=0;
  for(const change of [{isValid:false},{id:'otra'},{token:'otra'},{typeId:'minecraft:pig'},
      {dimension:{id:'minecraft:the_end'}},{hp:0},{location:{x:NaN,y:100,z:1}}]){
    world.mob={...valid,...change};step(now+=10);
  }
  world.mob=undefined;step(now+=10);world.fail=true;step(now+=10);
  assert.equal(p.fx.length,0);assert.match(p.hud.at(-1),/→/);
  world.fail=false;world.mob=valid;
  for(const [kind,h] of Object.entries({gorilla:6,coastal_crab:4.5,golden_owl:5,geode_colossus:6,astral_centipede:3.5})){
    t.kind=kind;world.mob.typeId=(kind==='coastal_crab'?'warland_venue:':'warland_meteor:')+kind;
    p.fx.length=0;step(now+=10);
    assert.equal(p.fx[0].name,'warland_venue:beacon_'+kind);
    assert.deepEqual(p.fx[0].at,{x:0,y:70+h+12,z:0});
  }
});
test('Límite por dispositivo y chunk descargado conservan la brújula sin desplazar el haz',()=>{
  const p=player('P',300),{step}=setup(p);
  p.clientSystemInfo={maxRenderDistance:17};step(10);
  assert.equal(p.fx.length,0);assert.match(p.hud.at(-1),/→/);
  p.clientSystemInfo.maxRenderDistance=18;step(20);assert.equal(p.fx[0].at.x,0);
  p.fx.length=0;p.dimension.isChunkLoaded=at=>at.x>=260;
  step(30);assert.equal(p.fx.length,0);assert.match(p.hud.at(-1),/→/);
  assert.equal(p.dimension.reads,0);
  p.dimension.isChunkLoaded=()=>true;
  p.clientSystemInfo.maxRenderDistance=0;step(40);assert.equal(p.fx[0].at.x,0);
  p.fx.length=0;
  Object.defineProperty(p,'clientSystemInfo',{get(){throw Error();}});
  step(50);assert.equal(p.fx[0].at.x,0);
  for(const y of [-64,0,139,239,280,319]){
    const points=[...beamCenters({x:0,y:-64,z:0},y,320)];
    assert.ok(points.length<=8&&points.length>0);
    assert.ok(points.every(a=>a.y<320&&a.y>=-64&&Math.abs(a.y-y)<=96));
  }
});
test('El rastro a 150 mantiene filtros anteriores y no condiciona al haz',()=>{
  const a=player('A',150),b=player('B',151),c=player('C',32);
  const {step}=setup(a,b,c);step(30);
  const trail=p=>p.fx.filter(f=>f.name==='warland_venue:gorilla_carga');
  assert.equal(trail(a).length,1);assert.equal(trail(b).length,0);assert.equal(trail(c).length,0);
  step(40);assert.equal(trail(a).length,1);
});

const towards=(yaw,pitch=0,multiplier=1)=>{
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
  return {x:-Math.sin(a)*Math.cos(b)*multiplier,y:Math.sin(b)*multiplier,z:Math.cos(a)*Math.cos(b)*multiplier};
};
const emblems=p=>p.fx.filter(f=>f.name.startsWith('warland_venue:beacon_emblem_'));
function rightOfBeam(head,base,at,radius){
  const dx=base.x-head.x,dz=base.z-head.z,r=Math.hypot(dx,dz);
  const x=at.x-base.x,z=at.z-base.z;
  assert.ok(Math.abs((dx*x+dz*z)/r)<1e-9,'sin adelantar el glifo hacia la cámara');
  assert.ok(Math.abs((dx*z-dz*x)/r-2-radius-.8)<1e-9,'margen lateral a la derecha');
}
test('Emblema · separación estable al rodear el haz, a distintas alturas y mirando en diagonal',()=>{
  const base={x:-185.5,y:71,z:226.5};
  for(const yaw of [0,35,90,137,180,222,270,315]){
    const dir=towards(yaw);
    for(const [distance,height,pitch] of [[49,70,5],[70,139,-15],[212,38,14],[308,252,-10]]){
      const head={x:base.x-distance*dir.x,y:height,z:base.z-distance*dir.z};
      const m=beaconEmblem(base,head,towards(yaw,pitch),320);
      assert.ok(m);
      rightOfBeam(head,base,m.at,m.radius);
      assert.equal(m.at.y,base.y+3*m.level);
      for(const turn of [-11,11])assert.deepEqual(beaconEmblem(base,head,towards(yaw+turn,pitch),320,m.level),m);
    }
  }
});
test('Emblema · cono horizontal de 8° y retención de 12°, orientación opuesta y vertical descartadas',()=>{
  const base={x:0,y:64,z:50},head={x:0,y:64,z:0};
  const find=(yaw,level)=>beaconEmblem(base,head,towards(yaw,0,7),320,level);
  const first=find(0);
  assert.equal(first.at.y,70);assert.equal(first.at.z,50);assert.ok(first.at.x<0);
  assert.ok(first.radius>1.59&&first.radius<1.63);
  for(const sign of [-1,1]){
    assert.deepEqual(find(sign*8),first);assert.equal(find(sign*8.01),undefined);
    assert.deepEqual(find(sign*12,first.level),first);assert.equal(find(sign*12.01,first.level),undefined);
  }
  for(const v of [towards(180),towards(0,90),towards(0,-80),towards(0,0,0),{x:0,y:NaN,z:1}])
    assert.equal(beaconEmblem(base,head,v,320,first.level),undefined);
});
test('Emblema · anclaje vertical estable desde tierra, salto, altura de vuelo y cambio deliberado de nivel',()=>{
  const base={x:0,y:64,z:50},head={x:0,y:64,z:0};
  const first=beaconEmblem(base,head,towards(0),320);
  head.y=67;
  const jumped=beaconEmblem(base,head,towards(3,10),320,first.level);
  assert.equal(jumped.at.y,first.at.y);
  head.y=139;
  const high=beaconEmblem(base,head,towards(0),320,first.level);
  assert.equal(high.at.y,142);assert.equal((high.at.y-base.y-6)%12,0);
  const pan=beaconEmblem(base,head,towards(0,16),320,high.level);
  assert.deepEqual(pan,high);
  const raised=beaconEmblem(base,head,towards(0,36),320,high.level);
  assert.ok(raised.at.y>high.at.y);
  assert.equal(beaconEmblem({...base,y:318},head,towards(0),320),undefined);
  head.y=70;
  assert.equal(beaconEmblem(base,head,towards(0),320).at.y,82);
  assert.equal(beaconEmblem({...base,z:20},head,towards(0),320).at.y,76);
});
test('Emblema · una emisión privada por jugador alineado, retirada al girar sin afectar haz, rastro ni brújula',()=>{
  const a=player('A',300),b=player('B',-300),{step,t}=setup(a,b);
  a.view=towards(90);b.view=towards(90);step(10);
  assert.equal(emblems(a).length,1);assert.equal(emblems(b).length,0);
  const mark=emblems(a)[0];assert.equal(mark.name,'warland_venue:beacon_emblem_gorilla');
  assert.ok(mark.vars['variable.icon_radius']>1.5);
  rightOfBeam(a.head,t.position,mark.at,mark.vars['variable.icon_radius']);
  a.view=towards(-90);b.view=towards(-90);b.head.y=139;step(20);
  assert.equal(emblems(a).length,1);assert.equal(emblems(b).length,1);
  rightOfBeam(b.head,t.position,emblems(b)[0].at,emblems(b)[0].vars['variable.icon_radius']);
  assert.equal(emblems(b)[0].at.y,178);assert.equal(a.hud.length,1);assert.equal(b.hud.length,1);
  assert.equal(a.fx.filter(f=>f.name==='warland_venue:beacon_gorilla').length,8);
  b.view=towards(-80);step(30);assert.equal(emblems(b).length,2);
  t.token='fresh';step(40);assert.equal(emblems(b).length,2);
  b.flags=32;step(50);assert.equal(emblems(b).length,2);
  b.flags=0;b.view=towards(-90);b.camera=true;step(60);assert.equal(emblems(b).length,2);
});
