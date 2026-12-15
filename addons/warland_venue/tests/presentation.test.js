import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {visualPosition,cameraPose,cameraReason,presentationOrder,impactTick,visualFrame,soundGainV3,visualPositionForEvent,physicalVisualPositionForEvent,lightAnchorForEvent,cameraPoseForEvent,sceneWarmupTicks,elapsedForEvent,visualSettledTick,VISUAL_SETTLED_FRAME,sameCameraPose} from '../src/events/meteor/PresentationPlan.js';
import {meteorPlan} from '../src/events/meteor/Shape.js';
import {initialState,keyOf} from '../src/core/Types.js';
import {assertState} from '../src/core/Rules.js';
import {IDS,PRESENTATION} from '../src/config/Constants.js';
import {PRESENTATION_V3,LIGHT_ANCHOR_Y} from '../src/config/PresentationV3.js';
import {CONTACT_POSES} from '../src/events/meteor/ContactGeometryData.js';
const center={x:100,y:100,z:100};
test('V2: trayectoria parte a +48, toca suelo en F32 y se asienta a -6; nunca vuelve arriba',()=>{
  assert.deepEqual(visualPosition(center,0),{x:118,y:148,z:93});
  assert.deepEqual(visualPosition(center,32),center);
  for(const f of [42,56,80,102,1000])assert.deepEqual(visualPosition(center,f),{...center,y:94});
  for(let f=1;f<=32;f++)assert.ok(visualPosition(center,f).y<visualPosition(center,f-1).y);
  assert.equal(cameraPose(center,0).facingLocation.y,152);
  assert.equal(cameraPose(center,80).facingLocation.y,98);
});
test('V2: abrir superficie primero conserva exactamente las 558 celdas y 24 núcleos',()=>{
  const before=meteorPlan(1),original=JSON.stringify(before),after=presentationOrder(before);
  assert.equal(JSON.stringify(before),original);assert.equal(after.length,558);
  assert.deepEqual([...after].sort((a,b)=>keyOf(a.p).localeCompare(keyOf(b.p))),[...before].sort((a,b)=>keyOf(a.p).localeCompare(keyOf(b.p))));
  const excavation=after.filter(c=>c.kind==='excavate');assert.equal(excavation.length,287);
  assert.equal(after[0].p.y,-1);assert.ok(after.slice(0,287).every(c=>c.kind==='excavate'));
  for(let i=1;i<287;i++)assert.ok(after[i].p.y<=after[i-1].p.y);
  assert.equal(after.filter(c=>c.after.type===IDS.core).length,24);
});
test('Compatibilidad: estado 0.1.1 sin nueva bandera sigue legible; campos corruptos se rechazan',()=>{
  const old=initialState();delete old.settings.presentationV2;assert.doesNotThrow(()=>assertState(old));
  assert.equal(old.settings.presentationV2,undefined); // validar no migra ni activa eventos antiguos.
  old.settings.presentationV2='true';assert.throws(()=>assertState(old));
});
test('Cámara: reproduce exclusión a 59.414 bloques y distingue sesión, salud y daño',()=>{
  assert.equal(cameraReason(59.414,0,true,20,false),'range');
  assert.equal(cameraReason(20,0,false,20,false),'session');
  assert.equal(cameraReason(20,0,true,11,false),'health');
  assert.equal(cameraReason(20,0,true,20,true),'damage');
  assert.equal(cameraReason(30,0,true,12,false),undefined);
});

const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
export const EasingType={Linear:'Linear'};export class MolangVariableMap{setFloat(){}setVector3(){}}
export const CommandPermissionLevel={GameDirectors:1},PlayerPermissionLevel={Visitor:0,Member:1,Operator:2};
export const CustomCommandSource={Entity:'Entity',Server:'Server'};
export const InputButton={Jump:'jump'},ButtonState={Pressed:'pressed',Released:'released'};
export const BlockPermutation={resolve:(type,states)=>({type,states})};
export class Player {
  constructor(id,x=120){this.id=id;this.isValid=true;this.location={x,y:100,z:100};this.dimension={id:'minecraft:overworld'};this.props=new Map();this.messages=[];this.sounds=[];this.commands=[];this.poses=[];this.cameraCalls=[];this.fades=[];this.commandPermissionLevel=1;this.playerPermissionLevel=2;this.camera={fade:options=>{this.fades.push({tick:system.currentTick,options});},setCamera:(_id,pose)=>{this.poses.push(pose);this.cameraCalls.push({kind:'set',tick:system.currentTick});},clear:()=>{this.poses.push('clear');this.cameraCalls.push({kind:'clear',tick:system.currentTick});}};}
  getDynamicProperty(k){return this.props.get(k);} setDynamicProperty(k,v){this.props.set(k,v);}
  getComponent(){return {currentValue:20};} sendMessage(m){this.messages.push(m);}
  getHeadLocation(){return {...this.location,y:this.location.y+1.6};}
  playSound(id,opts){this.sounds.push({id,opts});} runCommand(command){this.commands.push(command);if(command==='camera @s clear'){this.poses.push('clear');this.cameraCalls.push({kind:'clear',tick:system.currentTick,command:true});}return {successCount:1};}
}
const entities=new Map();
export const dim={particles:[],heightRange:{min:-64,max:320},isChunkLoaded:()=>true,getBlock:()=>({isAir:true}),getTopmostBlock:p=>({location:{...p,y:99}}),getBlockFromRay:()=>undefined,
 spawnEntity(typeId,location){const entity={id:'e'+entities.size,typeId,location,isValid:true,teleports:[],propertyCalls:[],addTag(){},setProperty(k,v){this[k]=v;this.propertyCalls.push({k,v});},teleport(p){this.teleports.push(p);this.location=p;},remove(){this.isValid=false;}};entities.set(entity.id,entity);return entity;},
 getEntities(options){return [...entities.values()].filter(e=>e.isValid&&(!options.type||e.typeId===options.type)&&(!options.maxDistance||Math.hypot(e.location.x-options.location.x,e.location.y-options.location.y,e.location.z-options.location.z)<=options.maxDistance));},spawnParticle(id,point){this.particles.push({id,point,tick:system.currentTick});}
};
const signal=()=>({listeners:[],subscribe(fn){this.listeners.push(fn);}});
export const world={afterEvents:{entityHurt:signal(),playerSpawn:signal(),playerLeave:signal(),playerButtonInput:signal()},players:[],getAllPlayers(){return this.players;},getDimension:()=>dim,getEntity:id=>entities.get(id)};
export const system={currentTick:0,run:f=>queueMicrotask(f),runTimeout:f=>queueMicrotask(f)};
`);
registerHooks({resolve(specifier,context,next){
  if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
  if(specifier==='@minecraft/server-ui')return {url:data('export const FormCancelationReason={UserBusy:"UserBusy",UserClosed:"UserClosed"};'),shortCircuit:true};
  return next(specifier,context);
}});
const {Player,world,system,dim}=await import('@minecraft/server');
const {spawnVisual,tickVisual,tickCameras,clearCameras,clearOwnedCamera,authorizeOwnCamera,impactSound,completeVisual,registerPresentation,isCameraActive,stopPresentation,finishSceneCamera,visualSettled,prepareFormationVisual}=await import('../src/bedrock/Presentation.js');
const {claimVenueCamera,followsCamera,releaseVenueCamera,setReducedCameraMotion}=await import('../src/bedrock/VenueCamera.js');
const {WorldPort}=await import('../src/bedrock/WorldPort.js');
const {showForm}=await import('../src/bedrock/Forms.js');
const event=()=>({id:'test',center,dimension:'minecraft:overworld',phase:'falling',visualTick:0,presentationV2:true});
test('Regresión de cámara: terminar construcción en tick par nunca mezcla set y clear en el mismo tick',()=>{
  const p=new Player('return-order');world.players=[p];system.currentTick=0;authorizeOwnCamera(p);
  const e=event(),entity=spawnVisual(e,true);e.visualId=entity.id;
  system.currentTick=102;tickCameras();e.phase='sealed';clearCameras();
  assert.equal(p.cameraCalls.some(c=>c.kind==='clear'&&c.tick===102),false);
  for(let t=103;t<=112;t++){system.currentTick=t;tickCameras();}
  assert.ok(p.cameraCalls.filter(c=>c.kind==='clear').length>=2);
  assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
  new WorldPort().removeVisual(e);world.players=[];
});
test('Adaptador real: entidad nace arriba, cruza zona sin autoocupación y se retira incluso sin ID guardado',()=>{
  world.players=[];system.currentTick=0;const e=event(),entity=spawnVisual(e,false),port=new WorldPort();
  assert.equal(entity.location.y,148);assert.equal(port.occupied(e),false);
  e.visualId=entity.id;system.currentTick=32;tickVisual(e);assert.equal(entity.location.y,100);
  system.currentTick=42;tickVisual(e);assert.equal(entity.location.y,94);assert.equal(entity[IDS.frame],42);
  entity.location.y=148;system.currentTick=101;tickVisual(e);assert.equal(entity.location.y,94);assert.equal(entity[IDS.frame],80);
  port.removeVisual(e);assert.equal(entity.isValid,false);
  const orphan=spawnVisual(event(),false);port.removeVisual(event());assert.equal(orphan.isValid,false);
});
test('Cámara y audio reales con dobles: sigue caída, informa distancia, aísla espectador desconectado y devuelve control',()=>{
  system.currentTick=0;const p=new Player('a'),far=new Player('b',159.414),gone=new Player('c');
  world.players=[gone,p,far];authorizeOwnCamera(p);authorizeOwnCamera(far);
  gone.getDynamicProperty=()=>{throw Error('desconectado');};gone.playSound=()=>{throw Error('desconectado');};
  const e=event(),entity=spawnVisual(e,true);e.visualId=entity.id;
  assert.equal(p.poses[0].facingLocation.y,152);assert.equal(p.sounds.length,1);assert.equal(far.sounds.length,0);
  assert.ok(far.messages[0].includes('59 bloques'));
  system.currentTick=40;tickCameras();assert.ok(p.poses.at(-1).facingLocation.y<100);
  impactSound(e);assert.equal(p.sounds.length,3);assert.equal(p.sounds[1].id,'warland_meteor.impact');assert.equal(p.sounds[2].id,'random.explode');
  assert.deepEqual(p.sounds[1].opts.location,cameraPose(center,40).location);
  e.phase='sealed';tickCameras();system.currentTick=41;tickCameras();system.currentTick=43;tickCameras();assert.equal(p.poses.at(-1),'clear');
  new WorldPort().removeVisual(e);clearCameras();world.players=[];
});
test('Cámara: reintentos agotados conservan propiedad, no afectan a otros y permiten devolución explícita',()=>{
  const p=new Player('retry-camera'),other=new Player('unowned');world.players=[p,other];system.currentTick=0;
  p.setDynamicProperty('warland_venue:camera_until',0);
  const clear=p.camera.clear,command=p.runCommand;let failures=0;
  p.camera.clear=()=>{failures++;throw Error('cámara temporalmente inválida');};p.runCommand=()=>{failures++;throw Error('comando temporalmente inválido');};
  for(let tick=0;tick<30;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(failures,6);assert.equal(other.cameraCalls.length,0);
  assert.notEqual(p.getDynamicProperty('warland_venue:camera_until'),undefined);assert.ok(p.messages.at(-1).includes('/warland:venue_camara'));
  p.camera.clear=clear;p.runCommand=command;clearOwnedCamera(p,true);
  for(let tick=30;tick<35;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);world.players=[];
});
test('Comando de cámara: deja intacta la vista sin una marca de Venue',()=>{
  const p=new Player('sin-marca'),other=new Player('espectador-ajeno');world.players=[p,other];system.currentTick=40;
  assert.equal(clearOwnedCamera(p,true),false);
  for(let tick=41;tick<=55;tick++){system.currentTick=tick;tickCameras();}
  assert.deepEqual(p.cameraCalls,[]);assert.deepEqual(other.cameraCalls,[]);
  assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);world.players=[];
});
test('Las cuatro tomas son excluyentes y una devolución antigua no alcanza a una toma posterior',()=>{
  const p=new Player('camera-exclusive');world.players=[p];system.currentTick=0;
  const expiry=Date.now()+10_000;
  const herald=claimVenueCamera(p,'herald','uno',expiry);
  assert.ok(herald);
  assert.equal(claimVenueCamera(p,'coast','dos',expiry),undefined);
  assert.equal(claimVenueCamera(p,'dive',true,expiry),undefined);
  const e={...event(),impactV3:true},entity=spawnVisual(e,true);e.visualId=entity.id;
  assert.equal(p.poses.length,0,'El meteorito no sustituye la vista del Heraldo');
  clearCameras();assert.ok(followsCamera(p,herald));
  assert.equal(clearOwnedCamera(p,true),true);
  for(let tick=1;tick<=4;tick++){system.currentTick=tick;tickCameras();}
  const dive=claimVenueCamera(p,'dive',true,expiry);
  assert.ok(dive);
  const count=p.cameraCalls.length;
  releaseVenueCamera(p,herald);
  for(let tick=5;tick<=8;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(p.cameraCalls.length,count);assert.ok(followsCamera(p,dive));
  releaseVenueCamera(p,dive);entity.remove();
  for(let tick=9;tick<=12;tick++){system.currentTick=tick;tickCameras();}
  world.players=[];
});
test('Saltar mantenido abandona la toma propia; una pulsación corta conserva la vista',()=>{
  const p=new Player('camera-touch'),other=new Player('camera-touch-other');
  world.players=[];registerPresentation();
  world.players=[p,other];system.currentTick=0;
  const e={...event(),impactV3:true},entity=spawnVisual(e,true);e.visualId=entity.id;
  const button=(newButtonState,tick)=>{
    system.currentTick=tick;
    for(const fn of world.afterEvents.playerButtonInput.listeners)fn({player:p,button:'jump',newButtonState});
  };
  button('pressed',1);button('released',6);
  system.currentTick=14;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),true);
  button('pressed',15);
  for(let tick=16;tick<=31;tick++){system.currentTick=tick;tickVisual(e);tickCameras();}
  assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
  assert.equal(p.cameraCalls.filter(call=>call.kind==='clear').length,2);
  assert.equal(other.cameraCalls.filter(call=>call.kind==='clear').length,0);
  assert.equal(isCameraActive(other),true);
  stopPresentation(e);entity.remove();world.players=[];
});
test('Movimiento reducido conserva toma global y audio y omite fundido y sacudida',()=>{
  const standard=new Player('camera-standard',10_000),reduced=new Player('camera-reduced',10_000);
  setReducedCameraMotion(reduced,true);
  world.players=[standard,reduced];system.currentTick=0;
  const e={...event(),impactV3:true,sceneWarmupTicks:40},entity=spawnVisual(e,true);e.visualId=entity.id;
  for(const tick of [20,40]){system.currentTick=tick;tickVisual(e);tickCameras();}
  impactSound(e);
  assert.ok(standard.poses.length>=1);assert.deepEqual(reduced.poses,standard.poses);
  assert.deepEqual(reduced.sounds,standard.sounds);assert.ok(reduced.sounds.length>0);
  assert.equal(standard.fades.length,1);assert.equal(reduced.fades.length,0);
  assert.ok(standard.commands.some(c=>c.startsWith('camerashake ')));
  assert.equal(reduced.commands.some(c=>c.startsWith('camerashake ')),false);
  stopPresentation(e);entity.remove();
  for(let tick=41;tick<=45;tick++){system.currentTick=tick;tickCameras();}
  world.players=[];
});
test('Estela: emisiones limitadas a 16 por tipo, solo durante caída y sin duplicar por tick',()=>{
  world.players=[];dim.particles=[];system.currentTick=0;const e=event(),entity=spawnVisual(e,false);e.visualId=entity.id;
  for(let tick=0;tick<=100;tick++){system.currentTick=tick;tickVisual(e);tickVisual(e);}
  const smoke=dim.particles.filter(p=>p.id==='warland_meteor:estela_humo_v2');
  assert.equal(smoke.length,16);assert.equal(dim.particles.filter(p=>p.id==='warland_meteor:estela_chispas_v2').length,16);
  assert.ok(smoke.every(p=>p.tick<32));assert.ok(smoke[0].point.y>smoke.at(-1).point.y);
  new WorldPort().removeVisual(e);
});
test('Relevo: no elimina modelo al completar bloques, mezcla diez ticks y espera sincronización final',()=>{
  world.players=[];dim.particles=[];system.currentTick=102;const e=event(),entity=spawnVisual(e,false);e.visualId=entity.id;
  assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0);
  system.currentTick=107;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],5);
  system.currentTick=112;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
  system.currentTick=114;assert.equal(completeVisual(e),true);
  assert.equal(dim.particles.filter(p=>p.id==='warland_meteor:cobertura_relevo').length,1);
  assert.equal(completeVisual({...event(),presentationV2:false}),true);
  new WorldPort().removeVisual(e);
});
test('Forms: UserBusy se reintenta con acuse, UserClosed se respeta sin reabrir',async()=>{
  const p=new Player('forms1');let calls=0;
  const form={async show(){return ++calls<3?{canceled:true,cancelationReason:'UserBusy'}:{canceled:true,cancelationReason:'UserClosed'};}};
  const result=await showForm(p,form);assert.equal(calls,3);assert.equal(result.cancelationReason,'UserClosed');assert.equal(p.messages.length,1);
});
test('Forms: ocho intentos como máximo y explicación al agotarlos',async()=>{
  const p=new Player('forms2');let calls=0;
  assert.equal(await showForm(p,{async show(){calls++;return {canceled:true,cancelationReason:'UserBusy'};}}),undefined);
  assert.equal(calls,8);assert.ok(p.messages.at(-1).includes('sigue ocupada'));
});
test('Forms: revocar permiso entre reintentos impide una nueva apertura',async()=>{
  const p=new Player('forms3');let calls=0;
  await assert.rejects(showForm(p,{async show(){calls++;p.commandPermissionLevel=0;return {canceled:true,cancelationReason:'UserBusy'};}}));assert.equal(calls,1);
});
test('Forms: una sola apertura pendiente por jugador, sin duplicar formularios',async()=>{
  const p=new Player('forms4');let finish;
  const first=showForm(p,{show(){return new Promise(resolve=>{finish=resolve;});}});
  assert.equal(await showForm(p,{show(){throw Error('No debe abrir');}}),undefined);
  finish({canceled:true,cancelationReason:'UserClosed'});await first;
});


test('V3: caída +120/contacto F60; altura limitada conserva contacto y clip entero',()=>{
  const e={impactV3:true};
  assert.equal(impactTick(e),60);assert.equal(impactTick({}),32);
  assert.deepEqual(visualPosition(center,0,true),{x:118,y:220,z:93});
  assert.deepEqual(visualPosition(center,60,true),center);
  for(const tick of [70,108,1000])assert.deepEqual(visualPosition(center,tick,true),{...center,y:94});
  for(let tick=1;tick<=60;tick++)assert.ok(visualPosition(center,tick,true).y<visualPosition(center,tick-1,true).y);
  for(let tick=-1;tick<=150;tick++)assert.ok(Number.isInteger(visualFrame(e,tick))&&visualFrame(e,tick)>=0&&visualFrame(e,tick)<=80);
  assert.equal(visualFrame(e,60),32);assert.equal(visualFrame(e,108),80);
  assert.equal(visualPositionForEvent({...e,center,fallHeight:70},0).y,170);
  assert.deepEqual(visualPositionForEvent({...e,center,fallHeight:70},60),center);
});
test('V3: cámara global sin sesión o mínimo de salud; interpolación y salida sin reenganchar',()=>{
  system.currentTick=0;const far=new Player('v3-far',1_000_100),low=new Player('v3-low'),nether=new Player('v3-nether'),dead=new Player('v3-dead');
  low.getComponent=()=>({currentValue:2});dead.getComponent=()=>({currentValue:0});nether.dimension={id:'minecraft:nether'};
  world.players=[far,low,nether,dead];const e={...event(),impactV3:true},entity=spawnVisual(e,true);e.visualId=entity.id;
  assert.equal(entity.location.y,220);assert.equal(far.poses.length,1);assert.equal(low.poses.length,1);assert.equal(isCameraActive(far),true);
  assert.equal(nether.poses.length,0);assert.equal(dead.poses.length,0);assert.equal(far.poses[0].facingLocation.y,224);
  assert.ok(!far.messages.some(m=>m.includes('autoriza')||m.includes('alcance')));
  for(let tick=1;tick<=20;tick++){system.currentTick=tick;tickCameras();}
  const following=far.poses.slice(1);assert.equal(following.length,5);
  assert.ok(following.every(p=>p.easeOptions.easeTime===.2&&p.easeOptions.easeType==='Linear'));
  for(let i=1;i<following.length;i++)assert.ok(following[i].facingLocation.y<following[i-1].facingLocation.y);
  clearOwnedCamera(far,true);assert.equal(isCameraActive(far),false);const sets=far.cameraCalls.filter(c=>c.kind==='set').length;
  for(let tick=21;tick<=30;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(far.cameraCalls.filter(c=>c.kind==='set').length,sets);assert.equal(far.poses.at(-1),'clear');
  e.phase='sealed';tickCameras();for(let tick=31;tick<=35;tick++){system.currentTick=tick;tickCameras();}
  entity.remove();world.players=[];
});
test('V3: recibir daño o cambiar dimensión devuelve cámara global',()=>{
  registerPresentation();system.currentTick=0;const hurt=new Player('v3-hurt'),moved=new Player('v3-dimension');world.players=[hurt,moved];
  const e={...event(),impactV3:true},entity=spawnVisual(e,true);e.visualId=entity.id;
  world.afterEvents.entityHurt.listeners.forEach(fn=>fn({hurtEntity:hurt}));moved.dimension={id:'minecraft:nether'};
  for(let tick=1;tick<=7;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(hurt.poses.at(-1),'clear');assert.equal(moved.poses.at(-1),'clear');
  assert.equal(hurt.cameraCalls.filter(c=>c.kind==='set').length,1);assert.equal(moved.cameraCalls.filter(c=>c.kind==='set').length,1);
  entity.remove();world.players=[];
});
test('V3: audio global conserva la distancia física y no corta a160 ni10.000 bloques',()=>{
  system.currentTick=0;const near=new Player('v3-audio-near',100),mid=new Player('v3-audio-mid',180),edge=new Player('v3-audio-edge',260),high=new Player('v3-audio-high',100),remote=new Player('v3-audio-remote',10100);
  high.location.y=180;world.players=[near,mid,edge,high,remote];
  const e={...event(),impactV3:true},entity=spawnVisual(e,true);e.visualId=entity.id;system.currentTick=60;impactSound(e);
  assert.equal(near.sounds.length,3);assert.equal(near.sounds[0].id,'warland_meteor.fall_v3');
  for(const p of [mid,edge,high,remote])assert.equal(p.sounds.length,3);
  assert.ok(Math.abs(edge.sounds[1].opts.volume-.4425)<1e-12);
  assert.equal(high.sounds[1].opts.volume,mid.sounds[1].opts.volume);
  assert.ok(near.sounds[1].opts.volume>mid.sounds[1].opts.volume&&mid.sounds[1].opts.volume>edge.sounds[1].opts.volume);
  assert.ok(edge.sounds[1].opts.volume>remote.sounds[1].opts.volume&&remote.sounds[1].opts.volume>=.135);
  for(const p of [near,mid,edge,high,remote])for(const sound of p.sounds)assert.deepEqual(sound.opts.location,p.poses[0].location);
  assert.equal(remote.poses.length,1);
  e.phase='sealed';tickCameras();for(let tick=61;tick<=65;tick++){system.currentTick=tick;tickCameras();}
  entity.remove();world.players=[];
});
test('V3: ganancia continua, monótona y finita con piso18%; sin discontinuidad en160',()=>{
  const examples=[[0,1],[80,.7266666666666666],[160,.59],[256,.49538461538461537],[1000,.2931034482758621],[10000,.19291338582677164]];
  for(const [distance,gain] of examples)assert.ok(Math.abs(soundGainV3(distance)-gain)<1e-12);
  for(let distance=1;distance<=10000;distance++){
    const gain=soundGainV3(distance);assert.ok(gain>=.18&&gain<=1&&gain<soundGainV3(distance-1));
  }
  assert.ok(Math.abs(soundGainV3(160-.001)-soundGainV3(160+.001))<.00001);
  assert.equal(soundGainV3(-20),1);assert.equal(soundGainV3(Number.MAX_VALUE),.18);
  for(const invalid of [NaN,Infinity,-Infinity])assert.equal(soundGainV3(invalid),0);
});
test('V3: cámara apagada mantiene audio privado lejano, sin location ni sonido entre dimensiones',()=>{
  system.currentTick=0;const near=new Player('audio-no-camera-near',100),far=new Player('audio-no-camera-far',10100),nether=new Player('audio-nether'),end=new Player('audio-end'),gone=new Player('audio-gone');
  nether.dimension={id:'minecraft:nether'};end.dimension={id:'minecraft:the_end'};
  let disconnectedAttempts=0;gone.playSound=()=>{disconnectedAttempts++;throw Error('desconectado');};
  world.players=[gone,near,nether,far,end];const e={...event(),impactV3:true},entity=spawnVisual(e,false);e.visualId=entity.id;
  system.currentTick=60;impactSound(e);
  assert.equal(disconnectedAttempts,3);assert.equal(near.sounds.length,3);assert.equal(far.sounds.length,3);
  assert.equal(nether.sounds.length,0);assert.equal(end.sounds.length,0);
  for(const p of [near,far]){assert.equal(p.poses.length,0);for(const sound of p.sounds)assert.equal('location' in sound.opts,false);}
  assert.ok(far.sounds.every((sound,i)=>sound.opts.volume>0&&sound.opts.volume<near.sounds[i].opts.volume));
  entity.remove();world.players=[];
});
test('V3: liberar la cámara conserva ganancia por distancia y devuelve emisión local',()=>{
  system.currentTick=0;const p=new Player('audio-after-clear',10100);world.players=[p];
  const e={...event(),impactV3:true},entity=spawnVisual(e,true);e.visualId=entity.id;
  assert.deepEqual(p.sounds[0].opts.location,p.poses[0].location);
  clearOwnedCamera(p);for(let tick=1;tick<=5;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(p.poses.at(-1),'clear');system.currentTick=60;impactSound(e);
  assert.equal(p.sounds.length,3);assert.equal('location' in p.sounds[1].opts,false);assert.equal('location' in p.sounds[2].opts,false);
  assert.ok(Math.abs(p.sounds[1].opts.volume/p.sounds[0].opts.volume-.75/.8)<1e-12);
  entity.remove();world.players=[];
});
test('V3: estela de 30 ráfagas por tipo hasta F60, sin duplicados ni recuperar ticks perdidos',()=>{
  system.currentTick=0;world.players=[];dim.particles=[];const e={...event(),impactV3:true},entity=spawnVisual(e,false);e.visualId=entity.id;
  for(let tick=0;tick<=120;tick++){system.currentTick=tick;tickVisual(e);tickVisual(e);}
  for(const name of ['estela_humo_v2','estela_chispas_v2']){
    const particles=dim.particles.filter(p=>p.id==='warland_meteor:'+name);assert.equal(particles.length,30);assert.ok(particles.every(p=>p.tick<60));
  }
  assert.equal(entity[IDS.frame],80);assert.equal(entity.location.y,94);entity.remove();
  dim.particles=[];system.currentTick=0;const late={...event(),impactV3:true},lateEntity=spawnVisual(late,false);late.visualId=lateEntity.id;
  tickVisual(late);system.currentTick=59;tickVisual(late);assert.equal(dim.particles.filter(p=>p.id==='warland_meteor:estela_humo_v2').length,2);lateEntity.remove();
});


test('Escena nueva: precarga con cuerpo F0, corte en20 y caída/audio/estela juntos desde40',()=>{
  system.currentTick=0;dim.particles=[];const near=new Player('intro-near'),far=new Player('intro-far',1_000_100);world.players=[near,far];
  const e={...event(),impactV3:true,sceneWarmupTicks:40},entity=spawnVisual(e,true);e.visualId=entity.id;
  const initial={...entity.location},body={...far.location};
  assert.equal(impactTick(e),100);assert.equal(sceneWarmupTicks(e),40);assert.equal(near.sounds.length,0);assert.equal(far.poses.length,0);
  for(let tick=1;tick<40;tick++){
    system.currentTick=tick;tickCameras();tickVisual(e);
    assert.deepEqual(entity.location,initial);assert.equal(entity[IDS.frame],0);assert.equal(near.sounds.length,0);
    assert.equal(far.poses.length,tick<20?0:1);
  }
  assert.equal(dim.particles.length,0);assert.equal(far.fades.length,1);assert.equal(far.fades[0].tick,20);
  assert.deepEqual(far.fades[0].options.fadeTime,{fadeInTime:0,holdTime:.5,fadeOutTime:.3});
  assert.equal(far.poses[0].location.y,initial.y+4);assert.deepEqual(far.location,body);
  system.currentTick=40;tickCameras();tickVisual(e);tickVisual(e);
  assert.equal(near.sounds.length,1);assert.equal(near.sounds[0].id,'warland_meteor.fall_v3');
  assert.equal(dim.particles.filter(p=>p.id==='warland_meteor:estela_humo_v2').length,1);
  system.currentTick=41;tickCameras();tickVisual(e);assert.ok(entity.location.y<initial.y);
  system.currentTick=100;tickVisual(e);assert.deepEqual(entity.location,center);assert.equal(entity[IDS.frame],32);assert.equal(near.sounds.length,1);
  stopPresentation(e);for(let tick=101;tick<=105;tick++){system.currentTick=tick;tickCameras();}entity.remove();world.players=[];
});
test('Escena nueva: cámara permanece cerca del cuerpo alto y termina en encuadre de relevo',()=>{
  const e={...event(),impactV3:true,sceneWarmupTicks:40};let previousY=Infinity;
  for(let tick=0;tick<=148;tick++){
    const pose=cameraPoseForEvent(e,tick),position=visualPositionForEvent(e,tick);
    assert.ok(Math.hypot(pose.location.x-position.x,pose.location.y-position.y,pose.location.z-position.z)<43);
    assert.ok(pose.location.y<=previousY+1e-9);previousY=pose.location.y;
  }
  assert.deepEqual(cameraPoseForEvent(e,148),cameraPose(center,80,true));
  const legacy={...event(),impactV3:true};assert.equal(impactTick(legacy),60);assert.deepEqual(cameraPoseForEvent(legacy,0),cameraPose(center,0,true));
  assert.equal(visualPositionForEvent({...e,fallHeight:48},0).y,148);assert.equal(cameraPoseForEvent({...e,fallHeight:48},0).location.y,152);
});
test('Escena nueva: cancelar precarga no deja una adquisición de cámara o audio aplazada',()=>{
  const p=new Player('intro-cancel');world.players=[p];system.currentTick=0;
  const e={...event(),impactV3:true,sceneWarmupTicks:40},entity=spawnVisual(e,true);e.visualId=entity.id;
  system.currentTick=10;tickVisual(e);stopPresentation(e);e.phase='rollback';
  for(let tick=11;tick<=105;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(p.poses.length,0);assert.equal(p.sounds.length,0);assert.equal(p.fades.length,0);entity.remove();world.players=[];
});
test('Escena nueva: sondeo compartido y retorno si también se bloquea el último punto seguro',()=>{
  system.currentTick=0;const a=new Player('intro-a'),b=new Player('intro-b');world.players=[a,b];
  const getBlock=dim.getBlock;let reads=0,blocked=false;dim.getBlock=()=>{reads++;return {isAir:!blocked};};
  const e={...event(),impactV3:true,sceneWarmupTicks:40},entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    system.currentTick=20;tickVisual(e);assert.equal(reads,2);assert.equal(a.poses.length,1);assert.equal(b.poses.length,1);
    system.currentTick=40;tickCameras();assert.equal(reads,4);
    blocked=true;system.currentTick=44;tickCameras();assert.equal(reads,6);
    for(let tick=45;tick<=49;tick++){system.currentTick=tick;tickCameras();}
    assert.equal(a.poses.at(-1),'clear');assert.equal(b.poses.at(-1),'clear');assert.equal(isCameraActive(a),false);
    stopPresentation(e);
  }finally{dim.getBlock=getBlock;entity.remove();world.players=[];}
});

test('Escena líquida: cámara queda sobre la superficie con lecho profundo y conserva sincronía de caída',()=>{
  // Mismo cálculo geométrico para agua y lava: material/ocultación los decide el motor.
  for(const sample of [{bed:-20,surface:64,height:204},{bed:-50,surface:40,height:210}]){
    const e={...event(),center:{...center,y:sample.bed},impactV3:true,sceneWarmupTicks:40,fluidSurfaceY:sample.surface,fallHeight:sample.height};
    assert.equal(visualPositionForEvent(e,0).y,sample.bed+sample.height);
    assert.equal(visualFrame(e,39),0);assert.equal(impactTick(e),100);assert.equal(visualFrame(e,100),32);
    for(let tick=0;tick<=148;tick++){
      const pose=cameraPoseForEvent(e,tick),meteor=visualPositionForEvent(e,tick);
      assert.ok(pose.location.y>=sample.surface+18);
      assert.ok(pose.facingLocation.y>=sample.surface);
      if(meteor.y>=sample.surface+14)assert.ok(Math.hypot(pose.location.x-meteor.x,pose.location.y-meteor.y,pose.location.z-meteor.z)<43);
    }
    assert.equal(cameraPoseForEvent(e,148).location.y,sample.surface+18);
    assert.equal(cameraPoseForEvent(e,148).facingLocation.y,sample.surface);
    assert.equal(visualPositionForEvent(e,148).y,sample.bed-6);
  }
});

test('V3: progreso lento mantiene cámara más allá de 24 segundos hasta el relevo real',()=>{
  const now=Date.now;let clock=1000;Date.now=()=>clock;
  system.currentTick=0;const p=new Player('progress-camera');world.players=[p];
  const e={...event(),impactV3:true,cursor:0},entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    for(let tick=1;tick<=80;tick++){
      system.currentTick=tick;clock+=1000;
      if(tick>=60){e.phase='building';e.cursor++;}
      tickCameras();tickVisual(e); // Orden real de Venue.tick: cámara antes de actualizar la entidad.
      assert.equal(isCameraActive(p),true,`Corte prematuro con progreso en tick ${tick}`);
    }
    assert.equal(completeVisual(e),false);e.phase='sealed';clearCameras();
    for(let tick=81;tick<=85;tick++){system.currentTick=tick;tickCameras();}
    assert.equal(p.poses.at(-1),'clear');assert.equal(isCameraActive(p),false);
  }finally{Date.now=now;stopPresentation(e);entity.remove();world.players=[];}
});

test('Formación V2: la cámara vuelve tras impacto y asentamiento aunque la cola siga avanzando',()=>{
  system.currentTick=0;const p=new Player('formation-return');world.players=[p];
  const e={...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40,visualOffsetY:6,cursor:0};
  const entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    for(let tick=1;tick<=240;tick++){
      system.currentTick=tick;
      if(tick>=100){e.phase='building';e.cursor++;}
      tickCameras();tickVisual(e);
      if(tick===179)assert.equal(isCameraActive(p),true);
      if(tick===180)assert.equal(isCameraActive(p),false,'Cuatro segundos tras contacto; no espera toda la cola');
    }
    assert.equal(p.poses.at(-1),'clear');assert.equal(p.fades.length,1);
    assert.equal(p.cameraCalls.some(c=>c.kind==='set'&&c.tick>=180),false,'La formación tardía no recupera la cámara');
    assert.deepEqual(p.messages,['[Venue] Salir de la toma: mantén pulsado Saltar.']);
    assert.equal(e.phase,'building');assert.equal(entity.isValid,true,'La transición de entidad sigue pendiente');
    assert.equal(entity[IDS.handoff],0,'Devolver cámara no oculta prematuramente el modelo');
    assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
  }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Formación V2: un salto tardío antes del primer corte no inicia una cámara que ya terminó',()=>{
  system.currentTick=0;const p=new Player('formation-late-cut');world.players=[p];
  const e={...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40},entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    system.currentTick=200;tickVisual(e);tickCameras();
    system.currentTick=201;tickVisual(e);tickCameras();
    assert.equal(p.cameraCalls.length,0);assert.equal(p.fades.length,0);
    assert.equal(isCameraActive(p),false);assert.equal(entity.isValid,true);
  }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Formación V2: salir explícitamente conserva el acuse aunque el retorno automático sea silencioso',()=>{
 system.currentTick=0;const p=new Player('formation-explicit');world.players=[p];
 const e={...event(),impactV3:true,formationV2:true},entity=spawnVisual(e,true);e.visualId=entity.id;
 try{
  assert.equal(p.messages.length,1);assert.match(p.messages[0],/Saltar/);clearOwnedCamera(p,true);
  for(let tick=1;tick<=8;tick++){system.currentTick=tick;tickCameras();}
  assert.equal(p.messages.length,2);assert.match(p.messages[1],/cámara/i);
  assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
 }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Formación V2: devolver un evento no retira una cámara ajena todavía activa',()=>{
  system.currentTick=0;const first=new Player('formation-owner'),other=new Player('other-event');world.players=[first];
  const e={...event(),impactV3:true,formationV2:true},entity=spawnVisual(e,true);e.visualId=entity.id;
  system.currentTick=100;world.players=[other];
  const old={...event(),id:'old-camera',impactV3:true,visualTick:100},oldEntity=spawnVisual(old,true);old.visualId=oldEntity.id;
  try{
    world.players=[first,other];system.currentTick=140;e.phase='building';tickVisual(e);tickVisual(old);tickCameras();
    assert.equal(isCameraActive(first),false);assert.equal(isCameraActive(other),true);
    for(let tick=141;tick<=145;tick++){system.currentTick=tick;tickCameras();tickVisual(e);tickVisual(old);}
    assert.equal(first.poses.at(-1),'clear');assert.equal(other.poses.includes('clear'),false);
  }finally{stopPresentation(e);stopPresentation(old);entity.remove();oldEntity.remove();world.players=[];}
});

test('Relevo con salto de ticks: el frame final se envía antes de esperar dos ticks adicionales',()=>{
  world.players=[];system.currentTick=100;
  const e={...event(),impactV3:true},entity=spawnVisual(e,false);e.visualId=entity.id;
  try{
    assert.equal(completeVisual(e),false);
    system.currentTick=200;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
    system.currentTick=201;assert.equal(completeVisual(e),false);
    system.currentTick=202;assert.equal(completeVisual(e),true);
  }finally{entity.remove();}
});

test('V3: watchdog devuelve la cámara tras 30 segundos sin progreso, aunque tickVisual siga ejecutándose',()=>{
  const now=Date.now;let clock=1000;Date.now=()=>clock;
  system.currentTick=0;const p=new Player('stalled-camera');world.players=[p];
  const e={...event(),impactV3:true,cursor:3},entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    e.phase='building';system.currentTick=200;tickVisual(e);tickCameras();
    clock=30999;system.currentTick=201;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),true);
    clock=31000;system.currentTick=202;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),false);
    assert.ok(p.messages.some(m=>m.includes('dejó de avanzar')));
    for(let tick=203;tick<=207;tick++){system.currentTick=tick;tickCameras();}
    assert.equal(p.poses.at(-1),'clear');assert.equal(entity.isValid,true);
  }finally{Date.now=now;stopPresentation(e);entity.remove();world.players=[];}
});

test('Acantilado: cámara desciende solo hasta encima del terreno de su columna, sin multiplicar consultas',()=>{
  const topmost=dim.getTopmostBlock,getBlock=dim.getBlock;let tops=0,reads=0;
  dim.getTopmostBlock=p=>{tops++;return {location:{...p,y:150}};};
  dim.getBlock=p=>{reads++;return {isAir:p.y>150};};
  system.currentTick=0;const a=new Player('cliff-a'),b=new Player('cliff-b');world.players=[a,b];
  const e={...event(),impactV3:true,sceneWarmupTicks:40},entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    for(let tick=1;tick<=148;tick++){system.currentTick=tick;tickCameras();tickVisual(e);}
    assert.equal(tops,1);assert.equal(isCameraActive(a),true);assert.equal(isCameraActive(b),true);
    assert.ok(a.poses.every(p=>p.location.y>=152));assert.equal(a.poses.at(-1).location.y,152);
    assert.equal(reads,a.poses.length*2,'Las dos lecturas por paso se comparten entre jugadores');
  }finally{stopPresentation(e);dim.getTopmostBlock=topmost;dim.getBlock=getBlock;entity.remove();world.players=[];}
});

test('Obstrucción nueva: mantiene posición anterior y orientación al meteorito si el punto anterior sigue libre',()=>{
  const getBlock=dim.getBlock;let reads=0,blocked=false;
  dim.getBlock=p=>{reads++;return {isAir:!blocked||p.y>=224};};
  system.currentTick=0;const a=new Player('hold-a'),b=new Player('hold-b');world.players=[a,b];
  const e={...event(),impactV3:true,sceneWarmupTicks:40},entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    system.currentTick=20;tickVisual(e);assert.equal(reads,2);
    const original=a.poses[0];blocked=true;system.currentTick=40;tickCameras();
    assert.equal(reads,5);assert.equal(isCameraActive(a),true);assert.equal(isCameraActive(b),true);
    assert.deepEqual(a.poses.at(-1).location,original.location);
    assert.ok(a.poses.at(-1).facingLocation.y<original.facingLocation.y);
    assert.equal(a.poses.some(p=>p==='clear'),false);
  }finally{stopPresentation(e);dim.getBlock=getBlock;entity.remove();world.players=[];}
});

test('Cuerpo sobre superficie: offset solo compensa asentamiento; contacto y cámara siguen la raíz física',()=>{
  const e={...event(),impactV3:true,sceneWarmupTicks:40,visualOffsetY:6};
  assert.deepEqual(visualPositionForEvent(e,0),visualPositionForEvent({...e,visualOffsetY:0},0));
  assert.deepEqual(visualPositionForEvent(e,impactTick(e)),center);
  for(let tick=impactTick(e);tick<=148;tick++)assert.ok(visualPositionForEvent(e,tick).y>=center.y-1e-9);
  assert.deepEqual(visualPositionForEvent(e,148),center);
  assert.equal(cameraPoseForEvent(e,148).facingLocation.y,center.y+4);
  assert.equal(visualPositionForEvent({...e,visualOffsetY:0},148).y,center.y-6);
});

test('Entidad asentada: no repite teleport ni propiedad idéntica, pero corrige un desplazamiento externo',()=>{
  system.currentTick=0;world.players=[];
  const e={...event(),impactV3:true,sceneWarmupTicks:40,visualOffsetY:6},entity=spawnVisual(e,false);e.visualId=entity.id;
  try{
    system.currentTick=148;tickVisual(e);
    const teleports=entity.teleports.length,properties=entity.propertyCalls.length;
    for(let tick=149;tick<=200;tick++){system.currentTick=tick;tickVisual(e);}
    assert.equal(entity.teleports.length,teleports);assert.equal(entity.propertyCalls.length,properties);
    entity.location={...entity.location,y:250};system.currentTick=201;tickVisual(e);
    assert.deepEqual(entity.location,center);assert.equal(entity.teleports.length,teleports+1);
    assert.equal(entity.propertyCalls.length,properties);
  }finally{entity.remove();}
});

test('V3: protección corporal usa progreso reciente incluso entre renovaciones de la propiedad persistente',()=>{
  const now=Date.now;let clock=1000;Date.now=()=>clock;
  system.currentTick=0;const p=new Player('camera-protection-lease');world.players=[p];
  const e={...event(),impactV3:true,cursor:0},entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    clock=2000;e.phase='building';system.currentTick=200;tickVisual(e);tickCameras();
    assert.equal(p.getDynamicProperty('warland_venue:camera_until'),31000);
    clock=31500;assert.equal(isCameraActive(p),true);tickCameras();
    assert.equal(p.getDynamicProperty('warland_venue:camera_until'),32000);
    clock=32000;assert.equal(isCameraActive(p),false);tickCameras();
  }finally{Date.now=now;stopPresentation(e);entity.remove();world.players=[];}
});

test('Despeje al paso: reloj efectivo aislado, cero conservador y reloj previo intacto',()=>{
  assert.equal(elapsedForEvent({},1000),1000);
  assert.equal(elapsedForEvent({contactDestruction:false,sceneElapsed:20},1000),1000);
  assert.equal(elapsedForEvent({contactDestruction:true},1000),0);
  assert.equal(elapsedForEvent({contactDestruction:true,sceneElapsed:0},1000),0);
  assert.equal(elapsedForEvent({contactDestruction:true,sceneElapsed:63},1000),63);
});

test('Despeje al paso: precarga, cuerpo, cámara, audio y partículas esperan el mismo avance confirmado',()=>{
  system.currentTick=0;dim.particles=[];const p=new Player('contact-clock');world.players=[p];
  const e={...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40,visualOffsetY:6,contactDestruction:true,sceneElapsed:0,cursor:0};
  const entity=spawnVisual(e,true);e.visualId=entity.id;const start={...entity.location};
  try{
    system.currentTick=200;tickCameras();tickVisual(e);
    assert.deepEqual(entity.location,start);assert.equal(p.poses.length,0);assert.equal(p.sounds.length,0);assert.equal(dim.particles.length,0);
    e.sceneElapsed=20;system.currentTick=201;tickVisual(e);tickCameras();
    assert.equal(p.poses.length,1);assert.equal(p.fades.length,1);assert.equal(p.sounds.length,0);
    e.sceneElapsed=39;system.currentTick=250;tickCameras();tickVisual(e);
    assert.deepEqual(entity.location,start);assert.equal(p.sounds.length,0);assert.equal(entity[IDS.frame],0);
    e.sceneElapsed=40;system.currentTick=251;tickCameras();tickVisual(e);tickVisual(e);
    assert.equal(p.sounds.length,1);assert.equal(p.sounds[0].id,'warland_meteor.fall_v3');
    assert.equal(dim.particles.filter(x=>x.id==='warland_meteor:estela_humo_v2').length,1);
    e.sceneElapsed=60;system.currentTick=260;tickCameras();tickVisual(e);
    assert.deepEqual(entity.location,visualPositionForEvent(e,60));
    assert.deepEqual(p.poses.at(-1).facingLocation,cameraPoseForEvent(e,60).facingLocation,'No anticipa cuatro ticks aún sin despejar');
    const particles=dim.particles.length,teleports=entity.teleports.length,properties=entity.propertyCalls.length;
    for(let tick=261;tick<=400;tick++){
      system.currentTick=tick;e.cursor++;tickCameras();tickVisual(e);
      assert.equal(isCameraActive(p),true,'El tiempo real no libera una escena detenida con progreso de celdas');
    }
    assert.equal(dim.particles.length,particles);assert.equal(entity.teleports.length,teleports);assert.equal(entity.propertyCalls.length,properties);
    assert.equal(p.sounds.length,1);assert.equal(entity[IDS.handoff],0);
    assert.deepEqual(p.poses.at(-1).facingLocation,cameraPoseForEvent(e,60).facingLocation);
    e.sceneElapsed=100;e.phase='building';system.currentTick=401;tickVisual(e);assert.deepEqual(entity.location,center);
    for(const [elapsed,count] of [[119,0],[120,1],[120,1],[140,2],[160,3]]){
      e.sceneElapsed=elapsed;system.currentTick++;tickVisual(e);
      assert.equal(dim.particles.filter(x=>x.id==='warland_meteor:polvo_relevo').length,count);
    }
  }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Despeje al paso: devuelve cámara cuatro segundos efectivos tras contacto sin esperar la cola exterior',()=>{
  system.currentTick=0;const p=new Player('contact-release');world.players=[p];
  const e={...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40,contactDestruction:true,sceneElapsed:0,cursor:0};
  const entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    system.currentTick=20;e.sceneElapsed=20;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),true);
    system.currentTick=1000;e.sceneElapsed=179;e.phase='building';e.cursor=335;tickVisual(e);tickCameras();
    assert.equal(isCameraActive(p),true);assert.equal(entity.isValid,true);
    system.currentTick=1001;e.sceneElapsed=180;tickCameras();tickVisual(e);assert.equal(isCameraActive(p),false);
    for(let tick=1002;tick<=1008;tick++){system.currentTick=tick;tickCameras();tickVisual(e);}
    assert.equal(p.poses.at(-1),'clear');assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
    assert.equal(p.cameraCalls.some(c=>c.kind==='set'&&c.tick>=1001),false);assert.deepEqual(p.messages,['[Venue] Salir de la toma: mantén pulsado Saltar.']);
    assert.equal(e.phase,'building');assert.equal(entity.isValid,true);
  }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Despeje al paso: cuerpo completo permite relevo y retiro antes de terminar el exterior',()=>{
  system.currentTick=0;dim.particles=[];const p=new Player('contact-body-ready');world.players=[p];
  const e={...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40,contactDestruction:true,sceneElapsed:0,cursor:0,cells:Array(509)};
  const entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    system.currentTick=20;e.sceneElapsed=20;tickVisual(e);tickCameras();
    system.currentTick=200;e.sceneElapsed=148;e.phase='building';e.cursor=335;tickVisual(e);tickCameras();
    assert.equal(e.cursor<e.cells.length,true);assert.equal(completeVisual(e),false);
    for(let tick=201;tick<=211;tick++){system.currentTick=tick;tickCameras();tickVisual(e);assert.equal(completeVisual(e),false);}
    assert.equal(entity[IDS.handoff],10);system.currentTick=212;assert.equal(completeVisual(e),true);
    e.visualComplete=true;entity.remove();
    const particles=dim.particles.length,properties=entity.propertyCalls.length;
    for(let tick=213;tick<=225;tick++){
      system.currentTick=tick;e.cursor++;tickCameras();assert.doesNotThrow(()=>tickVisual(e));assert.equal(completeVisual(e),true);
    }
    assert.equal(e.phase,'building');assert.ok(e.cursor<e.cells.length);assert.equal(entity.isValid,false);
    assert.equal(p.poses.at(-1),'clear');assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
    assert.equal(dim.particles.length,particles,'No emite polvo ni cobertura después de retirar la entidad');
    assert.equal(entity.propertyCalls.length,properties);assert.deepEqual(p.messages,['[Venue] Salir de la toma: mantén pulsado Saltar.']);
  }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Despeje al paso: una entidad perdida sin retiro confirmado sigue exigiendo recuperación',()=>{
  world.players=[];system.currentTick=0;
  const e={...event(),impactV3:true,contactDestruction:true,sceneElapsed:60},entity=spawnVisual(e,false);e.visualId=entity.id;entity.remove();
  assert.throws(()=>tickVisual(e),/Falta la entidad visual/);assert.throws(()=>completeVisual(e),/Falta la entidad visual/);
  e.visualComplete=true;assert.doesNotThrow(()=>tickVisual(e));assert.equal(completeVisual(e),true);
});

test('Despeje al paso: el watchdog de 30 segundos sin progreso sigue devolviendo control',()=>{
  const now=Date.now;let clock=1000;Date.now=()=>clock;
  system.currentTick=0;const p=new Player('contact-stall');world.players=[p];
  const e={...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40,contactDestruction:true,sceneElapsed:0,cursor:3};
  const entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    system.currentTick=20;e.sceneElapsed=20;tickVisual(e);tickCameras();
    system.currentTick=60;e.sceneElapsed=60;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),true);
    clock=30999;system.currentTick=1000;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),true);
    clock=31000;system.currentTick=1001;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),false);
    assert.ok(p.messages.some(m=>m.includes('dejó de avanzar')));
    for(let tick=1002;tick<=1008;tick++){system.currentTick=tick;tickCameras();tickVisual(e);}
    assert.equal(p.poses.at(-1),'clear');assert.equal(entity.isValid,true);
  }finally{Date.now=now;stopPresentation(e);entity.remove();world.players=[];}
});

test('Despeje al paso: cancelar durante una espera no vuelve a adquirir cámara',()=>{
  system.currentTick=0;const p=new Player('contact-cancel');world.players=[p];
  const e={...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40,contactDestruction:true,sceneElapsed:0,cursor:10};
  const entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
    system.currentTick=20;e.sceneElapsed=20;tickVisual(e);tickCameras();
    system.currentTick=60;e.sceneElapsed=60;tickVisual(e);tickCameras();
    const sets=p.cameraCalls.filter(c=>c.kind==='set').length;
    e.phase='rollback';stopPresentation(e);entity.remove();
    for(let tick=61;tick<=200;tick++){system.currentTick=tick;tickCameras();}
    assert.equal(p.cameraCalls.filter(c=>c.kind==='set').length,sets);assert.equal(p.poses.at(-1),'clear');
    assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);assert.equal(isCameraActive(p),false);
  }finally{stopPresentation(e);entity.remove();world.players=[];}
});

const fluidEvent=()=>({...event(),impactV3:true,formationV2:true,sceneWarmupTicks:40,visualOffsetY:6,
 contactDestruction:true,fluidHandoff:true,sceneElapsed:0,cursor:0,clearCursor:0});

test('Ancla de luz: compensar origen conserva trayectoria visible y cámara; legado permanece en cero',()=>{
 assert.equal(LIGHT_ANCHOR_Y,10);assert.equal(IDS.lightAnchor,'warland_venue:light_anchor_y');
 for(const fallHeight of [48,120,250])for(const sceneWarmupTicks of [0,40]){
  const e={...fluidEvent(),groupedClear:true,fallHeight,sceneWarmupTicks},original=structuredClone(e);
  const legacy={...e,groupedClear:false};
  for(const elapsed of [0,1,20,40,41,59,70,90,100,110,112,200,1000]){
   const visual=visualPositionForEvent(e,elapsed),physical=physicalVisualPositionForEvent(e,elapsed);
   assert.deepEqual({x:physical.x,z:physical.z},{x:visual.x,z:visual.z});
   assert.ok(Math.abs(physical.y-LIGHT_ANCHOR_Y-visual.y)<1e-9);
   assert.deepEqual(physicalVisualPositionForEvent(legacy,elapsed),visual);
   assert.deepEqual(cameraPoseForEvent(e,elapsed),cameraPoseForEvent(legacy,elapsed));
  }
  assert.equal(lightAnchorForEvent(e),10);assert.equal(lightAnchorForEvent(legacy),0);
  assert.equal(lightAnchorForEvent({}),0);assert.deepEqual(e,original);
 }
});

test('Ancla de luz: propiedad enviada al nacer, cámara y estela permanecen en coordenadas visibles',()=>{
 system.currentTick=0;dim.particles=[];const p=new Player('light-anchor-camera');world.players=[p];
 const e={...fluidEvent(),groupedClear:true,fallHeight:120},entity=spawnVisual(e,true);e.visualId=entity.id;
 try{
  assert.deepEqual(entity.location,{x:118,y:230,z:93});
  assert.equal(entity[IDS.lightAnchor],10);assert.deepEqual(entity.propertyCalls[0],{k:IDS.lightAnchor,v:10});
  assert.equal(p.poses.length,0,'El envío de propiedad precede a la solicitud de escena');
  system.currentTick=1;e.sceneElapsed=1;tickVisual(e);
  assert.equal(p.poses.length,1);assert.equal(p.poses[0].facingLocation.y,224);
  system.currentTick=40;e.sceneElapsed=40;tickVisual(e);
  const trail=dim.particles.filter(p=>p.id==='warland_meteor:estela_humo_v2');
  assert.equal(trail.length,1);
  const visual=visualPositionForEvent(e,40);
  assert.deepEqual(trail[0].point,{x:visual.x+PRESENTATION.trailOffset.x,y:visual.y+PRESENTATION.trailOffset.y,z:visual.z+PRESENTATION.trailOffset.z});
  assert.equal(entity.propertyCalls.filter(x=>x.k===IDS.lightAnchor).length,1);
 }finally{stopPresentation(e);entity.remove();world.players=[];}
 for(const legacy of [event(),fluidEvent()]){
  system.currentTick=0;const entity=spawnVisual(legacy,false);
  try{assert.equal(entity[IDS.lightAnchor],0);assert.deepEqual(entity.location,visualPositionForEvent(legacy,0));}
  finally{stopPresentation(legacy);entity.remove();}
 }
});

test('Ancla de luz: pausa no mueve ni reenvía; carga tardía aplica pose física final y confirma asentamiento',()=>{
 system.currentTick=0;world.players=[];const e={...fluidEvent(),groupedClear:true,fallHeight:120};
 const entity=spawnVisual(e,false);e.visualId=entity.id;
 try{
  system.currentTick=65;e.sceneElapsed=65;tickVisual(e);
  const position=structuredClone(entity.location),teleports=entity.teleports.length,properties=entity.propertyCalls.length;
  for(const realTick of [66,80,100,200]){system.currentTick=realTick;tickVisual(e);assert.deepEqual(entity.location,position);}
  assert.equal(entity.teleports.length,teleports);assert.equal(entity.propertyCalls.length,properties);
  system.currentTick=300;e.sceneElapsed=200;e.phase='building';tickVisual(e);
  assert.deepEqual(entity.location,{...center,y:center.y+10});assert.equal(entity[IDS.frame],80);
  assert.equal(visualSettled(e),false);assert.equal(completeVisual(e),false);
  system.currentTick=302;tickVisual(e);assert.equal(visualSettled(e),true);
  assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0);
  system.currentTick=306;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
  system.currentTick=308;assert.equal(completeVisual(e),true);
  entity.location={...center};system.currentTick=309;tickVisual(e);
  assert.deepEqual(entity.location,{...center,y:center.y+10});assert.equal(visualSettled(e),false);
  system.currentTick=311;assert.equal(visualSettled(e),true);
 }finally{stopPresentation(e);entity.remove();}
});

test('Ancla de luz: límites de altura/carga y retirada sin ID abarcan toda la trayectoria física',()=>{
 const getEntities=dim.getEntities;let volumeQueries=0;
 dim.getEntities=function(options){
  const candidates=getEntities.call(this,options);
  if(!options.volume)return candidates;
  volumeQueries++;
  return candidates.filter(entity=>['x','y','z'].every(axis=>entity.location[axis]>=options.location[axis]&&entity.location[axis]<=options.location[axis]+options.volume[axis]));
 };
 world.players=[];
 try{
  for(const y of [-51,64,200,259])for(const desiredHeight of [120,280]){
   const fallHeight=Math.min(desiredHeight,dim.heightRange.max-y-12);
   const e={...fluidEvent(),center:{...center,y},groupedClear:true,fallHeight};
   for(let elapsed=0;elapsed<=200;elapsed++){
    const p=physicalVisualPositionForEvent(e,elapsed);
    assert.ok(p.y<=dim.heightRange.max-2);assert.ok(p.y>=dim.heightRange.min);
    assert.ok(p.y<=Math.min(dim.heightRange.max-1,y+fallHeight+10));
    assert.ok(p.y>=y-14&&p.y<=y+fallHeight+14);
   }
   system.currentTick=0;const orphan=spawnVisual(e,false);
   assert.equal(e.visualId,undefined);new WorldPort().removeVisual(e);
   assert.equal(orphan.isValid,false,`Retirada sin ID, centerY=${y}, caída=${fallHeight}`);
   stopPresentation(e);
  }
  assert.equal(volumeQueries,16);
 }finally{dim.getEntities=getEntities;}
});

test('Relevo fluido: asentamiento derivadoF42 y comparación exacta de encuadre',()=>{
 const e=fluidEvent();assert.equal(VISUAL_SETTLED_FRAME,42);assert.equal(visualSettledTick(e),110);
 assert.equal(visualSettledTick({...e,sceneWarmupTicks:0}),70);
 assert.ok(CONTACT_POSES.slice(VISUAL_SETTLED_FRAME).every(p=>p.every((n,i)=>n===[0,0,0,0,0,0,1,1,1][i])));
 assert.notDeepEqual(CONTACT_POSES[41],CONTACT_POSES[42]);
 const a=cameraPoseForEvent(e,60),b=structuredClone(a);
 assert.equal(sameCameraPose(a,b),true);b.facingLocation.y-=.01;assert.equal(sameCameraPose(a,b),false);
 assert.equal(sameCameraPose(undefined,a),false);
});

test('Relevo fluido: cámara solicita escena en tick1, abre antes de caída y no reenvía poses inmóviles',()=>{
 system.currentTick=0;dim.particles=[];const p=new Player('fluid-intro');world.players=[p];
 const e=fluidEvent(),entity=spawnVisual(e,true);e.visualId=entity.id;
 try{
  for(let tick=1;tick<=40;tick++){
   system.currentTick=tick;e.sceneElapsed=tick;tickCameras();tickVisual(e);
   assert.equal(p.poses.length,1,'Una sola pose durante preparación');
   if(tick<40)assert.equal(p.sounds.length,0);
  }
  assert.equal(p.fades[0].tick,1);assert.deepEqual(p.fades[0].options.fadeTime,PRESENTATION_V3.fluidHandoff.introFade);
  assert.equal(p.sounds.length,1);assert.equal(dim.particles.filter(x=>x.id==='warland_meteor:estela_humo_v2').length,1);
  system.currentTick=60;e.sceneElapsed=60;tickVisual(e);tickCameras();const poses=p.poses.length,particles=dim.particles.length;
  for(let tick=61;tick<=120;tick++){system.currentTick=tick;e.clearCursor++;tickCameras();tickVisual(e);}
  assert.equal(p.poses.length,poses);assert.equal(dim.particles.length,particles);
  system.currentTick=121;e.sceneElapsed=70;tickVisual(e);tickCameras();system.currentTick=124;tickCameras();
  assert.equal(p.poses.length,poses+1);assert.equal(p.cameraCalls.filter(c=>c.kind==='set').some((c,i,a)=>i&&c.tick-a[i-1].tick<4),false);
 }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Relevo fluido: tres encuadres como máximo, comparten sondeo y mantienen la columna elegida',()=>{
 const top=dim.getTopmostBlock,ray=dim.getBlockFromRay;let tops=0,rays=0;
 dim.getTopmostBlock=p=>{tops++;return {location:{...p,y:110}};};
 dim.getBlockFromRay=(p,_d,opts)=>{rays++;assert.ok(opts.maxDistance<=64);return p.x>center.x?{block:{typeId:'minecraft:oak_leaves'}}:undefined;};
 system.currentTick=0;const a=new Player('fluid-frame-a'),b=new Player('fluid-frame-b');world.players=[a,b];
 const e=fluidEvent(),entity=spawnVisual(e,true);e.visualId=entity.id;
 try{
  system.currentTick=1;e.sceneElapsed=1;tickVisual(e);assert.equal(tops,2);assert.equal(rays,2);
  assert.equal(a.poses[0].location.x,82);assert.deepEqual(a.poses[0],b.poses[0]);
  for(let tick=40;tick<=150;tick++){system.currentTick=tick;e.sceneElapsed=tick;tickCameras();tickVisual(e);}
  assert.equal(tops,2);assert.equal(rays,2);assert.ok(a.poses.every(p=>p.location.x===82&&p.location.z===118));
  assert.ok(a.poses.every(p=>p.location.y>=122));
 }finally{stopPresentation(e);dim.getTopmostBlock=top;dim.getBlockFromRay=ray;entity.remove();world.players=[];}
});

test('Relevo fluido: vistas laterales tapadas usan punto elevado seguro, sin mover al jugador',()=>{
 const ray=dim.getBlockFromRay;let rays=0;dim.getBlockFromRay=()=>{rays++;return {block:{typeId:'minecraft:oak_leaves'}};};
 system.currentTick=0;const p=new Player('fluid-overhead');world.players=[p];const body=structuredClone(p.location);
 const e=fluidEvent(),entity=spawnVisual(e,true);e.visualId=entity.id;
 try{
  system.currentTick=1;e.sceneElapsed=1;tickVisual(e);assert.equal(rays,3);assert.equal(p.poses[0].location.x,100);assert.equal(p.poses[0].location.z,102);
  assert.deepEqual(p.location,body);assert.equal(p.messages.length,1);assert.match(p.messages[0],/Saltar/);
 }finally{stopPresentation(e);dim.getBlockFromRay=ray;entity.remove();world.players=[];}
});

test('Relevo fluido: exige pose asentada aplicada y dos ticks antes de iniciar handoff',()=>{
 system.currentTick=0;world.players=[];dim.particles=[];
 const e=fluidEvent(),entity=spawnVisual(e,false);e.visualId=entity.id;e.phase='building';
 try{
  system.currentTick=100;e.sceneElapsed=100;tickVisual(e);assert.equal(completeVisual(e),false);assert.equal(visualSettled(e),false);
  system.currentTick=110;e.sceneElapsed=110;tickVisual(e);assert.equal(entity[IDS.frame],42);assert.equal(completeVisual(e),false);
  system.currentTick=111;e.sceneElapsed=111;tickVisual(e);assert.equal(completeVisual(e),false);
  assert.equal(dim.particles.filter(x=>x.id==='warland_meteor:cobertura_relevo').length,0);
  system.currentTick=112;e.sceneElapsed=112;tickVisual(e);assert.equal(visualSettled(e),true);assert.equal(completeVisual(e),false);
  assert.equal(dim.particles.filter(x=>x.id==='warland_meteor:cobertura_relevo').length,1);
  system.currentTick=122;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
  system.currentTick=124;assert.equal(completeVisual(e),true);
  entity.location={...entity.location,y:250};system.currentTick=125;e.sceneElapsed=125;tickVisual(e);
  assert.equal(visualSettled(e),false,'Corregir una pose externa vuelve a esperar envío');
  system.currentTick=127;assert.equal(visualSettled(e),true);
 }finally{entity.remove();}
});

test('Relevo agrupado: polvo precede al cambio opaco, sin alpha intermedia ni ráfagas repetidas',()=>{
 system.currentTick=0;world.players=[];dim.particles=[];
 const e={...fluidEvent(),groupedClear:true,cursor:1,cells:Array(100),contactPlan:{bodyEnd:1,gates:[]}},entity=spawnVisual(e,false);e.visualId=entity.id;e.phase='building';
 try{
  system.currentTick=110;e.sceneElapsed=110;tickVisual(e);
  assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0,'No ocultar antes de confirmar pose asentada');
  system.currentTick=112;e.sceneElapsed=112;tickVisual(e);
  assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0);
  assert.equal(dim.particles.filter(x=>x.id==='warland_meteor:polvo_fractura').length,1);
  for(let t=113;t<=115;t++){system.currentTick=t;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0);}
  system.currentTick=116;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
  system.currentTick=117;assert.equal(completeVisual(e),false,'Conservar envío del estado final antes de retirar');
  system.currentTick=118;assert.equal(completeVisual(e),true);
  assert.equal(e.cursor,1,'El exterior sigue pendiente y detenido: no condiciona completar el relevo');
  assert.equal(dim.particles.filter(x=>x.id==='warland_meteor:polvo_fractura').length,1);
  assert.deepEqual(entity.propertyCalls.filter(x=>x.k===IDS.handoff).map(x=>x.v),[0,10]);
 }finally{entity.remove();}
});

test('Relevo fluido: retorno normal breve, fundido antes de clear y dos envíos separados',()=>{
 system.currentTick=0;const p=new Player('fluid-return');world.players=[p];const original=structuredClone(p.location);
 const e=fluidEvent(),entity=spawnVisual(e,true);e.visualId=entity.id;
 try{
  system.currentTick=1;e.sceneElapsed=1;tickVisual(e);tickCameras();
  system.currentTick=200;e.sceneElapsed=200;e.phase='building';tickVisual(e);tickCameras();
  assert.equal(isCameraActive(p),true,'No corta aimpact+80 mientras la masa está pendiente');
  e.visualComplete=true;entity.remove();finishSceneCamera(e);e.phase='sealed';
  const sets=p.cameraCalls.filter(c=>c.kind==='set').length;
  for(let tick=201;tick<=211;tick++){
   system.currentTick=tick;tickCameras();
   if(tick<206)assert.equal(p.fades.length,1);
   if(tick<209)assert.equal(p.cameraCalls.some(c=>c.kind==='clear'),false);
  }
  assert.equal(p.fades.length,2);assert.equal(p.fades[1].tick,206);assert.deepEqual(p.fades[1].options.fadeTime,PRESENTATION_V3.fluidHandoff.returnFade);
  assert.deepEqual(p.cameraCalls.filter(c=>c.kind==='clear').map(c=>c.tick),[209,211]);
  assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);assert.equal(p.cameraCalls.filter(c=>c.kind==='set').length,sets);
  assert.deepEqual(p.location,original);assert.deepEqual(p.messages,['[Venue] Salir de la toma: mantén pulsado Saltar.']);
 }finally{stopPresentation(e);entity.remove();world.players=[];}
});

test('Relevo fluido: daño, cancelación y cambio de dimensión abortan retorno decorativo sin esperar su vista final',()=>{
 for(const reason of ['damage','cancel','dimension']){
  system.currentTick=0;const p=new Player('fluid-emergency-'+reason);world.players=[p];
  const e=fluidEvent(),entity=spawnVisual(e,true);e.visualId=entity.id;
  try{
   system.currentTick=1;e.sceneElapsed=1;tickVisual(e);tickCameras();
   system.currentTick=100;e.phase='building';e.visualComplete=true;entity.remove();finishSceneCamera(e);
   if(reason==='damage')world.afterEvents.entityHurt.listeners.forEach(fn=>fn({hurtEntity:p}));
   else if(reason==='cancel'){e.phase='rollback';stopPresentation(e);}
   else p.dimension={id:'minecraft:nether'};
   for(let tick=101;tick<=105;tick++){system.currentTick=tick;tickCameras();}
   assert.equal(p.poses.at(-1),'clear');assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
   assert.equal(p.fades.length,1,'No empieza el fundido de cierre tras una emergencia');
  }finally{stopPresentation(e);entity.remove();world.players=[];}
 }
});

test('Relevo fluido: fallo de fade y límite real de retorno nunca retienen cámara',()=>{
 const now=Date.now;let clock=1000;Date.now=()=>clock;
 try{
  for(const reason of ['fade_failure','deadline']){
   clock=1000;system.currentTick=0;const p=new Player('fluid-return-'+reason);world.players=[p];
   const e=fluidEvent(),entity=spawnVisual(e,true);e.visualId=entity.id;
   system.currentTick=1;e.sceneElapsed=1;tickVisual(e);
   system.currentTick=100;e.phase='building';e.visualComplete=true;entity.remove();finishSceneCamera(e);
   if(reason==='fade_failure'){p.camera.fade=()=>{throw Error('fade unavailable');};clock=1300;}
   else clock=2500;
   for(let tick=101;tick<=105;tick++){system.currentTick=tick;tickCameras();}
   assert.equal(p.poses.at(-1),'clear');assert.equal(p.getDynamicProperty('warland_venue:camera_until'),undefined);
   stopPresentation(e);world.players=[];
  }
 }finally{Date.now=now;world.players=[];}
});

test('Relevo fluido: clearCursor cuenta como progreso durante un gate retenido y no elimina el watchdog',()=>{
 const now=Date.now;let clock=1000;Date.now=()=>clock;
 system.currentTick=0;const p=new Player('fluid-clear-progress');world.players=[p];
 const e=fluidEvent(),entity=spawnVisual(e,true);e.visualId=entity.id;
 try{
  e.sceneElapsed=60;system.currentTick=60;tickVisual(e);tickCameras();
  for(let step=1;step<=4;step++){clock+=20000;system.currentTick++;e.clearCursor++;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),true);}
  assert.equal(e.cursor,0);clock+=30000;system.currentTick++;tickVisual(e);tickCameras();assert.equal(isCameraActive(p),false);
  assert.ok(p.messages.some(m=>m.includes('dejó de avanzar')));
 }finally{Date.now=now;stopPresentation(e);entity.remove();world.players=[];}
});

test('Fractura: contacto y relevo emiten dos ráfagas finitas, sin polvo por reloj durante una espera larga',()=>{
 system.currentTick=0;world.players=[];dim.particles=[];
 const e={...fluidEvent(),groupedClear:true},entity=spawnVisual(e,false);e.visualId=entity.id;
 try{
  system.currentTick=100;e.sceneElapsed=100;e.phase='building';impactSound(e);tickVisual(e);
  for(let t=101;t<=300;t++){system.currentTick=t;e.sceneElapsed=t;tickVisual(e);}
  assert.equal(dim.particles.filter(p=>p.id==='warland_meteor:polvo_fractura').length,1);
  assert.equal(dim.particles.filter(p=>p.id==='warland_meteor:polvo_relevo').length,0);
  assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0);
  system.currentTick=310;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
  system.currentTick=312;assert.equal(completeVisual(e),true);
  const bursts=dim.particles.filter(p=>p.id==='warland_meteor:polvo_fractura');
  assert.deepEqual(bursts.map(p=>p.tick),[100,300]);
  assert.equal(dim.particles.filter(p=>p.id==='warland_meteor:cobertura_relevo').length,0);
 }finally{stopPresentation(e);entity.remove();}
});

test('Polvo del relevo: rodea altura visible asentada, conserva offsets antiguos y no sigue el anclaje físico ni el agua',()=>{
 for(const [visualOffsetY,fluidSurfaceY,expectedY] of [[0,undefined,center.y-1.5],[6,undefined,center.y+4.5],[6,center.y+12,center.y+4.5]]){
  system.currentTick=0;world.players=[];dim.particles=[];
  const e={...fluidEvent(),groupedClear:true,visualOffsetY,fluidSurfaceY},entity=spawnVisual(e,false);e.visualId=entity.id;e.phase='building';
  try{
   system.currentTick=200;e.sceneElapsed=200;tickVisual(e);impactSound(e);
   system.currentTick=202;e.sceneElapsed=202;tickVisual(e);assert.equal(completeVisual(e),false);
   const bursts=dim.particles.filter(p=>p.id==='warland_meteor:polvo_fractura');
   assert.equal(bursts.length,2);
   for(const burst of bursts)assert.deepEqual(burst.point,{x:center.x,y:expectedY,z:center.z});
   assert.equal(entity.location.y,expectedY-4.5+10,'La raíz física sigue elevada; el polvo no hereda esos diez bloques');
   system.currentTick=206;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
   system.currentTick=208;assert.equal(completeVisual(e),true);
  }finally{stopPresentation(e);entity.remove();}
 }
});

test('Cobertura: antecede al primer bloque y no se repite al progresar ni durante atasco',()=>{
 system.currentTick=0;dim.particles=[];
 const e={...fluidEvent(),groupedClear:true,phase:'building',cursor:0,cells:Array(100).fill({}),contactPlan:{bodyEnd:100}};
 const start=visualSettledTick(e)-PRESENTATION.fractureDustLeadTicks;
 system.currentTick=start-1;e.sceneElapsed=start-1;assert.equal(prepareFormationVisual(e),false);assert.equal(dim.particles.length,0);
 system.currentTick=start;e.sceneElapsed=start;assert.equal(prepareFormationVisual(e),false);
 assert.equal(dim.particles.length,1);
 for(let t=start+1;t<start+4;t++){system.currentTick=t;e.sceneElapsed=t;assert.equal(prepareFormationVisual(e),false);}
 system.currentTick=start+4;e.sceneElapsed=start+4;assert.equal(prepareFormationVisual(e),true);
 for(let t=start+5;t<start+60;t++){system.currentTick=t;e.sceneElapsed=t;assert.equal(prepareFormationVisual(e),true);}
 assert.equal(dim.particles.length,1,'Un atasco no repite polvo');
 e.cursor=16;assert.equal(prepareFormationVisual(e),true);assert.equal(dim.particles.length,1);
 for(let t=start+60;t<start+500;t++){system.currentTick=t;e.sceneElapsed=t;e.cursor++;prepareFormationVisual(e);}
 assert.equal(dim.particles.length,1,'Sin segunda nube durante la colocación');
});
test('Cobertura: recuperación tardía conserva anticipo, ruta antigua y escena terminada no esperan',()=>{
 system.currentTick=900;dim.particles=[];
 const e={...fluidEvent(),groupedClear:true,phase:'building',sceneElapsed:600,cursor:10};
 assert.equal(prepareFormationVisual(e),false);assert.equal(dim.particles.length,1);
 system.currentTick=903;assert.equal(prepareFormationVisual(e),false);
 system.currentTick=904;assert.equal(prepareFormationVisual(e),true);
 assert.equal(prepareFormationVisual({...e,groupedClear:false}),true);
 assert.equal(prepareFormationVisual({...e,visualComplete:true}),true);
 assert.equal(dim.particles.length,1);
});


test('Cobertura preparada: no reaparece al completar la masa ni cambia el envío final 4+2',()=>{
 system.currentTick=0;world.players=[];dim.particles=[];
 const e={...fluidEvent(),groupedClear:true,cursor:0,cells:Array(100),contactPlan:{bodyEnd:100,gates:[]}},entity=spawnVisual(e,false);e.visualId=entity.id;e.phase='building';
 try{
  system.currentTick=100;e.sceneElapsed=100;impactSound(e);
  for(let t=101;t<=170;t++){
   system.currentTick=t;e.sceneElapsed=t;tickVisual(e);prepareFormationVisual(e);
   if(t>=112)e.cursor=Math.min(100,e.cursor+4);
  }
  assert.equal(e.cursor,100);const before=dim.particles.filter(p=>p.id==='warland_meteor:polvo_fractura');
  assert.deepEqual(before.map(p=>p.tick),[100,106]);
  assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0);
  for(let t=171;t<174;t++){system.currentTick=t;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],0);}
  system.currentTick=174;assert.equal(completeVisual(e),false);assert.equal(entity[IDS.handoff],10);
  system.currentTick=176;assert.equal(completeVisual(e),true);
  assert.deepEqual(dim.particles.filter(p=>p.id==='warland_meteor:polvo_fractura'),before);
  assert.equal(dim.particles.some(p=>p.id==='warland_meteor:cobertura_relevo'),false);
 }finally{stopPresentation(e);entity.remove();}
});
