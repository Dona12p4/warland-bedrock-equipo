import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const engine='data:text/javascript,'+encodeURIComponent(`
const signal=()=>({listeners:[],subscribe(f){this.listeners.push(f);},emit(e){this.listeners.forEach(fn=>fn(e));}});
export const EasingType={Linear:'linear'},InputButton={Jump:'jump'},ButtonState={Pressed:'pressed',Released:'released'},GameMode={Creative:'creative'},InputPermissionCategory={Camera:'view',Jump:6,Movement:2,LateralMovement:4,MoveForward:9,MoveBackward:10,MoveLeft:11,MoveRight:12};
export const system={currentTick:0,q:[],run(f){this.q.push(f);},runInterval(f,every){this.job={f,every};},
 advance(t){for(let i=0;i<t;i++){this.currentTick++;this.q.splice(0).forEach(f=>f());if(this.currentTick%this.job.every===0)this.job.f();}}};
export const dim={id:'minecraft:overworld',getPlayers({location:p,maxDistance}){return world.players.filter(m=>m.dimension===this&&Math.hypot(m.location.x-p.x,m.location.y-p.y,m.location.z-p.z)<=maxDistance);},
 isChunkLoaded(){return true;},getBlock(p){return {isAir:!this.occluded||p.z>0};},getBlockFromRay(){return undefined;}};
export const world={players:[],getAllPlayers(){return this.players;},afterEvents:Object.fromEntries(['playerSpawn','playerLeave','playerDimensionChange','entityHurt','entityDie'].map(k=>[k,signal()]))};
export class Player {
 isValid=true; props=new Map(); calls=[];events=[];clientFree=false; lastSet=-1;dimension=dim;controls=true; health=20;isSneaking=false;
 constructor(id,x=2){this.id=id;this.location={x,y:65,z:0};}
 blocked=new Set();writes=[];
 inputInfo={getButtonState:()=>this.jumping?'pressed':'released'};
 inputPermissions={setPermissionCategory:(k,v)=>{this.writes.push([k,v]);if(v)this.blocked.delete(k);else this.blocked.add(k);},isPermissionCategoryEnabled:k=>k==='view'?this.controls:!this.blocked.has(k)};
 camera={setCamera:(preset,options)=>{this.calls.push({preset,options});this.lastSet=system.currentTick;this.clientFree=true;},
 clear:()=>{if(this.failClear){this.failClear--;throw Error('ocupada');}this.recordClear('clear');}};
 recordClear(method){this.calls.push(method);this.events.push(system.currentTick);
   // Simular el caso de paquetes coalescidos y una devolución aceptada en el servidor
   // que el cliente no aplicó. Nunca representa confirmación visual de Bedrock.
   if(system.currentTick===this.lastSet)return;
   if(this.dropClear){this.dropClear--;return;}
   this.clientFree=false;
 }
 getDynamicProperty(k){return this.props.get(k);}setDynamicProperty(k,v){if(v===undefined)this.props.delete(k);else this.props.set(k,v);}
 getComponent(k){if(k==='minecraft:health')return {currentValue:this.health};}getHeadLocation(){return {...this.location,y:this.location.y+1.6};}
 runCommand(command){if(this.failCommand)return {successCount:0};this.recordClear(command);return {successCount:1};}
}
`);
registerHooks({resolve(id,context,next){if(id==='@minecraft/server')return {url:engine,shortCircuit:true};return next(id,context);}});
const {Player,dim,world,system}=await import('@minecraft/server');
const {registerCoastalCamera,startCoastalCamera,stopCoastalCamera}=await import('../src/bedrock/CoastalCamera.js');
const {hasVenueCamera,registerVenueCamera,tickVenueCamera}=await import('../src/bedrock/VenueCamera.js');
const hasCoastalCamera=p=>hasVenueCamera(p,'coast');
const mob={id:'crab',dimension:dim,location:{x:0,y:62,z:0},isValid:true};
const anchor={x:7,y:65,z:0},marker='warland_venue:coast_camera';
const stale=new Player('old');
stale.setDynamicProperty(marker,'interrumpido');
world.players=[stale];
registerVenueCamera();
registerCoastalCamera();
const advance=system.advance.bind(system);
system.advance=ticks=>{
  for(let tick=0;tick<ticks;tick++){
    advance(1);
    for(const p of world.players)tickVenueCamera(p);
  }
};
system.advance(18);

test('Cámara de costa · recupera su concesión después de reinicio y respawn, sin limpiar cámaras ajenas',()=>{
  assert.deepEqual(stale.calls,['clear','camera @s clear']);assert.equal(hasCoastalCamera(stale),false);
  const p=new Player('reconecta');
  p.setDynamicProperty(marker,'guardada');
  p.setDynamicProperty('warland_venue:chitin_dive_camera',true);
  world.players=[p];
  world.afterEvents.playerSpawn.emit({player:p});system.advance(16);
  assert.deepEqual(p.calls,['clear','camera @s clear']);assert.equal(hasCoastalCamera(p),false);
  assert.equal(p.getDynamicProperty('warland_venue:chitin_dive_camera'),undefined);
});

test('Cámara de costa · encuadre lateral y ancla real, encuadre alternativo con obstáculos, sin captar espectadores ajenos',()=>{
  const p=new Player('cerca'),far=new Player('lejos',70),gear=new Player('quitina'),herald=new Player('heraldo'),meteor=new Player('meteorito'),claw=new Player('máquina'),other=new Player('otra dimensión');
  gear.setDynamicProperty('warland_venue:chitin_dive_camera',true);
  herald.setDynamicProperty('warland_venue:herald_camera','gate');
  meteor.setDynamicProperty('warland_venue:camera_until',Date.now()+5000);
  claw.controls=false;other.dimension={id:'minecraft:nether'};
  world.players=[p,far,gear,herald,meteor,claw,other];
  dim.occluded=true;startCoastalCamera('costera',mob,anchor);dim.occluded=false;
  assert.equal(p.calls.length,1);assert.ok(p.calls[0].options.location.z>0);
  for(const bystander of world.players.slice(1))assert.deepEqual(bystander.calls,[]);
  const focus=p.calls[0].options.facingLocation;
  assert.ok(focus.x>mob.location.x&&focus.x<anchor.x);
  mob.location.x=2;system.advance(4);
  assert.ok(p.calls[1].options.facingLocation.x>focus.x);assert.equal(p.calls[1].options.easeOptions.easeTime,.2);
  stopCoastalCamera('vieja');assert.ok(hasCoastalCamera(p));
  stopCoastalCamera('costera');system.advance(16);assert.equal(p.calls.at(-1),'camera @s clear');assert.equal(hasCoastalCamera(p),false);
  mob.location.x=0;
});

test('Cámara de costa · agacharse, daño, dimensión y fin de sesión devuelven la vista',()=>{
  for(const reason of ['sneak','hurt','dimension','leave','deadline']){
    const p=new Player(reason);world.players=[p];startCoastalCamera(reason,mob,anchor);
    if(reason==='sneak'){p.isSneaking=true;system.advance(4);}
    if(reason==='hurt')world.afterEvents.entityHurt.emit({hurtEntity:p});
    if(reason==='dimension')world.afterEvents.playerDimensionChange.emit({player:p});
    if(reason==='leave'){
      world.afterEvents.playerLeave.emit({playerId:p.id});stopCoastalCamera(reason);
      world.afterEvents.playerSpawn.emit({player:p});system.advance(2);
    }
    if(reason==='deadline')system.advance(128);
    system.advance(16);assert.equal(hasCoastalCamera(p),false,reason);assert.equal(p.clientFree,false,reason);
    stopCoastalCamera(reason);
  }
});
test('Cámara de costa · no limpiar por encima de un bloqueo temporal ni borrar la concesión antes de recuperar el control',()=>{
  const p=new Player('cesión');world.players=[p];startCoastalCamera('t1',mob,anchor);
  p.controls=false;system.advance(16);assert.ok(hasCoastalCamera(p));assert.equal(p.calls.length,1);
  p.controls=true;system.advance(24);assert.equal(hasCoastalCamera(p),false);assert.equal(p.clientFree,false);
  startCoastalCamera('t2',mob,anchor);p.failClear=2;stopCoastalCamera('t2');
  assert.ok(hasCoastalCamera(p));system.advance(44);
  assert.equal(hasCoastalCamera(p),false);assert.equal(p.clientFree,false);
});
test('Crustáceo vídeo 1:21–3:23 · segundo desembarco: un clear perdido o simultáneo al último set no deja la vista fija',()=>{
  const p=new Player('dos-visitas');world.players=[p];
  for(const token of ['primera','segunda']){
    startCoastalCamera(token,mob,anchor);assert.ok(p.clientFree);
    const holding=p.calls.length;system.advance(4);assert.equal(p.calls.length,holding);
    mob.location.x+=.5;system.advance(4); // Último envío de seguimiento, todavía con ease de 4 ticks.
    p.dropClear=1;
    stopCoastalCamera(token);
    const held=p.calls.length,oldReturns=p.events.length;
    system.advance(16);
    assert.deepEqual(p.calls.slice(held),['clear','camera @s clear']);
    const [api,command]=p.events.slice(oldReturns);
    assert.ok(api>p.lastSet&&command-api>4);
    assert.equal(hasCoastalCamera(p),false);assert.equal(p.clientFree,false);
  }
  mob.location.x=0;
});
test('Cámara de costa · si aparece un dueño explícito entre los reintentos, no borra su nueva vista',()=>{
  const p=new Player('nuevo-dueño');world.players=[p];startCoastalCamera('t3',mob,anchor);
  stopCoastalCamera('t3');system.advance(4);
  const issued=p.calls.length;p.setDynamicProperty('warland_venue:herald_camera','otro');system.advance(16);
  assert.equal(p.calls.length,issued);assert.equal(hasCoastalCamera(p),false);
});
test('Cámara de costa · comando denegado a un miembro usa clear de API en otros ticks',()=>{
  const p=new Player('miembro');p.failCommand=true;p.dropClear=1;world.players=[p];
  startCoastalCamera('t4',mob,anchor);stopCoastalCamera('t4');system.advance(30);
  assert.equal(p.clientFree,false);assert.deepEqual(p.calls.slice(-2),['clear','clear']);assert.equal(hasCoastalCamera(p),false);
});

test('Cámara de ensayo · enfoca el ancla y vuelve al cuerpo, la ruta clásica conserva su plano',()=>{
  const p=new Player('prueba'),low=new Player('herido'),running=new Player('corriendo');
  world.players=[p,low,running];low.health=8;running.isSprinting=true;
  startCoastalCamera('normal',mob,anchor);
  assert.equal(p.calls[0].options.facingLocation.x,anchor.x*.42);
  system.advance(36);assert.equal(p.calls.length,1);
  stopCoastalCamera('normal');system.advance(16);
  for(const viewer of world.players)viewer.calls.length=0;
  startCoastalCamera('costa20',mob,anchor,true);
  assert.equal(low.calls.length,0);assert.equal(running.calls.length,0);
  const initial=p.calls[0].options.facingLocation;
  system.advance(32);const rock=p.calls.at(-1).options.facingLocation;
  system.advance(62);const body=p.calls.at(-1).options.facingLocation;
  assert.ok(rock.x>initial.x&&body.x<initial.x);
  p.setDynamicProperty('warland_venue:display_options_v1',1);
  system.advance(18);assert.equal(hasCoastalCamera(p),false);
  stopCoastalCamera('costa20');
});

test('Cámara de ensayo · un obstáculo entre dos posiciones seguras también devuelve el control',async()=>{
  const {clearLens,clearLensTravel}=await import('../src/bedrock/ColossusCameraSpace.js');
  const d={isChunkLoaded:()=>true,getBlock:({x})=>({isAir:x!==1})};
  const start={x:.5,y:65,z:2.5},end={x:2.5,y:65,z:2.5};
  assert.ok(clearLens(d,start)&&clearLens(d,end));assert.ok(!clearLensTravel(d,start,end));
  const p=new Player('salto-grande');world.players=[p];
  startCoastalCamera('salto-grande',mob,anchor,true);assert.ok(hasCoastalCamera(p));
  mob.location.x=12;system.advance(20);
  assert.equal(hasCoastalCamera(p),false);mob.location.x=0;
});

test('Desembarco · bloqueo direccional hasta el primer daño o fin de toma',()=>{
  const p=new Player('entrada');world.players=[p];
  startCoastalCamera('entrada',mob,anchor,true);
  assert.deepEqual([...p.blocked],[9,10,11,12]);
  world.afterEvents.entityHurt.emit({hurtEntity:p});
  assert.equal(p.blocked.size,0);system.advance(20);
  assert.equal(hasCoastalCamera(p),false);
  startCoastalCamera('siguiente',mob,anchor,true);assert.equal(p.blocked.size,4);
  stopCoastalCamera('siguiente');assert.equal(p.blocked.size,0);
});
