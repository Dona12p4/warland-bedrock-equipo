import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';

const engine='data:text/javascript,'+encodeURIComponent(`
  const event=()=>({callbacks:[],subscribe(fn){this.callbacks.push(fn);},emit(payload){for(const cb of this.callbacks)cb(payload);}});
  export const world={players:[],getEntity(id){return this.actor?.id===id?this.actor:undefined;},getAllPlayers(){return this.players;},afterEvents:Object.fromEntries(
    ['playerSpawn','playerLeave','playerDimensionChange','playerButtonInput','entityHurt','playerSwingStart','itemReleaseUse'].map(key=>[key,event()])
  )};
  export const system={currentTick:0,queue:[],runInterval(fn){this.watchdog=fn;},run(fn){this.queue.push(fn);}};
  export const EasingType={Linear:'linear'},GameMode={Survival:'survival',Adventure:'adventure',Creative:'creative',Spectator:'spectator'},EntitySwingSource={Attack:'attack'};
  export const InputButton={Jump:'jump'},ButtonState={Pressed:'pressed',Released:'released'},InputPermissionCategory={Camera:'view',Jump:6,Movement:2,LateralMovement:4,MoveForward:9,MoveBackward:10,MoveLeft:11,MoveRight:12};
  export function revealFX(t,mob,p,entry,elapsed,air){p.fx.push([entry,elapsed,air]);}
  export class Player {
    sounds=[];fx=[];gestures=[];
    setPropertyOverrideForEntity(mob,prop,value){this.gestures.push([mob.id,prop,value]);}
    removePropertyOverrideForEntity(mob,prop){this.gestures.push([mob.id,prop]);}
    playSound(id){const sound={id,stop(){this.stopped=true;}};this.sounds.push(sound);return sound;}
    constructor(id,d){this.id=id;this.dimension=d;}
    isValid=true;isOnGround=true;location={x:0,y:64,z:8};props=new Map();calls=[];messages=[];
    blocked=new Set();writes=[];
 inputInfo={getButtonState:()=>this.jumping?'pressed':'released'};
 inputPermissions={setPermissionCategory:(k,v)=>{this.writes.push([k,v]);if(v)this.blocked.delete(k);else this.blocked.add(k);},isPermissionCategoryEnabled:k=>!this.blocked.has(k)};
    camera={setCamera:(_preset,pose)=>this.calls.push(pose),clear:()=>this.calls.push('clear')};
    getGameMode(){return 'survival';}getComponent(k){if(k==='minecraft:health')return {currentValue:20};}
    getVelocity(){return {x:0,y:0,z:0};}
    getHeadLocation(){return {...this.location,y:this.location.y+1.62};}
    getViewDirection(){return {x:0,y:0,z:-1};}
    getDynamicProperty(k){return this.props.get(k);}setDynamicProperty(k,v){this.props.set(k,v);}
    runCommand(){return {successCount:0};}sendMessage(text){this.messages.push(text);}
  }
`);
registerHooks({resolve(name,context,next){return name==='@minecraft/server'||name==='./RevealFX.js'?{url:engine,shortCircuit:true}:next(name,context);}});
const {Player,system,world}=await import('@minecraft/server');
const {holdDiscovery,beginColossusExit,holdColossusExit,registerColossusExits,stopColossusExit,tickColossusExit,trackColossusExitCombat}=await import('../src/bedrock/ColossusExit.js');
const {claimVenueCamera,hasVenueCamera,registerVenueCamera,setReducedCameraMotion,tickVenueCamera}=await import('../src/bedrock/VenueCamera.js');
const {togglePreference}=await import('../src/bedrock/VenuePreferences.js');
registerVenueCamera();
registerColossusExits('resumed');

function fixture(token,kind='gorilla'){
  const d={id:'minecraft:overworld',isChunkLoaded:()=>true,getBlock:()=>({isAir:true}),getBlockFromRay(){},
    getPlayers(){return world.players;}};
  const mob={id:token,isValid:true,dimension:d,location:{x:0,y:64,z:0},
    yaw:[],velocity:0,pose:1,clearVelocity(){this.velocity++;},setRotation(r){this.yaw.push(r);},
    getProperty(){return this.pose;},setProperty(prop,value){this.pose=value;}};
  world.actor=mob;
  const t={token,kind,duel:true,dx:0,dz:1};
  const player=id=>{const p=new Player(id,d);world.players.push(p);return p;};
  world.players=[];
  return {t,mob,d,player};
}
function advance(ticks,work){
  for(let tick=0;tick<ticks;tick++){
    system.currentTick++;
    for(const fn of system.queue.splice(0))fn();
    work?.();
    for(const p of world.players)tickVenueCamera(p);
  }
}

test('Cinco planos terminales, sin mover al jugador ni volver a abrir un encuentro al recargar',()=>{
  const {t,mob,player}=fixture('resumed');
  const restored=player('restored');
  assert.equal(holdColossusExit(t,mob),false);assert.deepEqual(restored.calls,[]);
  for(const kind of ['geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla']){
    const {t,mob,player}=fixture(kind,kind),p=player(kind);
    const original={...p.location};
    assert.equal(holdColossusExit(t,mob),true);
    assert.match(p.messages[0],/Saltar/);
    advance(90,()=>tickColossusExit(t,mob));
    assert.deepEqual(p.location,original);
    assert.deepEqual(p.calls.slice(-2),['clear','clear']);
    assert.equal(hasVenueCamera(p),false);
    assert.equal(holdColossusExit(t,mob),false);
  }
});

test('Solo espectadores seguros y con visión reciben cámara de un ensayo 2.0',()=>{
  const {t,mob,d,player}=fixture('eligibility');
  const idle=player('idle'),disabled=player('disabled'),reduced=player('reduced'),fighting=player('fighting');
  const moving=player('moving'),covered=player('covered'),owned=player('owned'),away=player('away');
  togglePreference(disabled,'cinematics');setReducedCameraMotion(reduced,true);
  moving.getVelocity=()=>({x:.32,z:0});away.location.x=40;covered.location.x=1;
  d.getBlockFromRay=eye=>eye.x===1?{}:undefined;
  claimVenueCamera(owned,'herald','private',Date.now()+10000);
  const safe=player('safe');
  trackColossusExitCombat(t,mob);
  world.afterEvents.entityHurt.emit({hurtEntity:idle,damageSource:{damagingEntity:fighting}});
  world.afterEvents.entityHurt.emit({hurtEntity:mob,damageSource:{damagingEntity:safe}});
  beginColossusExit({...t,duel:undefined},mob);
  assert.deepEqual(safe.calls,[]);
  beginColossusExit(t,mob);
  assert.equal(safe.calls.length,1);
  for(const skipped of [idle,disabled,reduced,fighting,moving,covered,owned,away])assert.deepEqual(skipped.calls,[],skipped.id);
  stopColossusExit(t.token);
  advance(8);
  assert.deepEqual(safe.calls.slice(1),['clear','clear']);
  assert.deepEqual(owned.calls,[]);
});

test('Salto, daño, cambio de dimensión y reentrada liberan la concesión propia',()=>{
  const {t,mob,player}=fixture('cleanup');
  const jump=player('jump'),hurt=player('hurt'),cross=player('cross'),leave=player('leave');
  assert.equal(holdColossusExit(t,mob),true);
  advance(7);
  world.afterEvents.playerButtonInput.emit({player:jump,button:'jump',newButtonState:'pressed'});
  world.afterEvents.entityHurt.emit({hurtEntity:hurt,damageSource:{}});
  cross.dimension={id:'other'};
  world.afterEvents.playerDimensionChange.emit({player:cross});
  world.afterEvents.playerLeave.emit({playerId:leave.id});
  const saved=leave.props;
  world.players.splice(world.players.indexOf(leave),1);
  const returned=player('leave');returned.props=saved;
  world.afterEvents.playerSpawn.emit({player:returned});
  advance(21,()=>tickColossusExit(t,mob));
  for(const p of [jump,hurt,cross,returned]){
    assert.equal(hasVenueCamera(p),false);
    assert.deepEqual(p.calls.slice(-2),['clear','clear']);
  }
  assert.equal(holdColossusExit(t,mob),false);
});

test('El plano busca espacio para la lente y se cancela si una pared aparece durante la salida',()=>{
  const {t,mob,d,player}=fixture('lens','geode_colossus'),p=player('lens');
  d.getBlock=({x})=>({isAir:x<0});
  assert.equal(holdColossusExit(t,mob),true);
  assert.ok(p.calls[0].location.x<0);
  d.getBlock=()=>({isAir:false});
  advance(12,()=>tickColossusExit(t,mob));
  assert.equal(hasVenueCamera(p),false);
  assert.ok(p.calls.includes('clear'));
});

test('El encuadre se detiene al terminar el ensayo o cambiar el coloso de dimensión',()=>{
  for(const reason of ['duel','dimension']){
    const {t,mob,player}=fixture('seguridad-'+reason),p=player(reason);
    assert.ok(holdColossusExit(t,mob));
    if(reason==='duel')t.duel=false;else mob.dimension={id:'minecraft:the_end'};
    tickColossusExit(t,mob);advance(8);
    assert.equal(hasVenueCamera(p),false);
  }
});

const {discoverColossus,discoveringColossus,holdingDiscovery,colossusCameraView}=await import('../src/bedrock/ColossusExit.js');
const {rememberDiscovery}=await import('../src/bedrock/ColossusCameraSpace.js');

test('Descubrimiento a 32 bloques de la criatura que ya estaba viva, individual y sin repetirse al reconectar',()=>{
  for(const kind of ['geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla']){
    const {t,mob,player}=fixture('remote-'+kind,kind),p=player('late-'+kind);
    Object.assign(t,{phase:'walk',due:Date.now()+60000});
    const scan=()=>{discoverColossus(t,mob,false);tickColossusExit(t,mob);};
    p.location.z=32.01;
    advance(17,scan);assert.equal(p.calls.length,0);
    p.getViewDirection=()=>({x:0,y:0,z:1});p.location.z=32;p.getVelocity=()=>({x:.18,y:0,z:0});
    advance(15,scan);assert.ok(discoveringColossus(t.token));assert.ok(colossusCameraView(p,mob));
    assert.ok(p.calls.length>=2);assert.notDeepEqual(p.calls[0].location,p.calls.at(-1).location);
    const q=player('creative-'+kind);q.getGameMode=()=>'creative';q.isOnGround=false;q.isFlying=true;
    advance(16,scan);assert.equal(q.messages.length,1);assert.ok(colossusCameraView(q,mob));
    advance(230,scan);assert.equal(q.messages.length,1);
    advance(90,scan);assert.equal(discoveringColossus(t.token),false);
    assert.ok(!hasVenueCamera(p)&&!hasVenueCamera(q));
    stopColossusExit(t.token);advance(12,scan);
    for(const actor of [p,q])assert.equal(actor.messages.length,1);
    stopColossusExit(t.token);
  }
});
test('No duplicar el desembarco costero ni dejar la entrada activa al empezar un combate, un frenesí o una cancelación',()=>{
  for(const cancel of [true,false]){
    const {t,mob,player}=fixture('landing-'+cancel,'coastal_crab');
    Object.assign(t,{phase:'walk',coastLanding:true,due:Date.now()+60000});
    const watched=player('watched'),late=player('late');
    rememberDiscovery(watched,t.token);
    const scan=()=>{discoverColossus(t,mob,false);tickColossusExit(t,mob);};
    advance(20,scan);assert.deepEqual(late.calls,[]);assert.deepEqual(watched.calls,[]);
    delete t.coastLanding;
    advance(12,()=>discoverColossus(t,mob,true));
    assert.deepEqual(late.calls,[]);
    advance(12,scan);assert.ok(discoveringColossus(t.token));assert.deepEqual(watched.calls,[]);
    if(cancel)stopColossusExit(t.token);else discoverColossus(t,mob,true);
    assert.equal(discoveringColossus(t.token),false);
    advance(14,scan);assert.equal(hasVenueCamera(late),false);assert.equal(late.messages.length,1);
    stopColossusExit(t.token);
  }
});
test('La despedida reintenta con visión recuperada, incluye al atacante final y nunca reclama una toma omitida',()=>{
  const {t,mob,d,player}=fixture('farewell-retry','coastal_crab');
  const last=player('last'),runner=player('runner'),pvp=player('pvp');
  runner.isSprinting=true;d.getBlockFromRay=eye=>eye.y<66?{}:undefined;
  trackColossusExitCombat(t,mob);
  world.afterEvents.entityHurt.emit({hurtEntity:pvp,damageSource:{damagingEntity:player('rival')}});
  for(const p of [last,pvp])world.afterEvents.entityHurt.emit({hurtEntity:mob,damageSource:{damagingEntity:p}});
  assert.equal(holdColossusExit(t,mob),true);assert.deepEqual(last.calls,[]);
  d.getBlockFromRay=()=>undefined;
  const watch=()=>holdColossusExit(t,mob);
  advance(4,watch);assert.equal(last.messages.length,1);assert.deepEqual(runner.calls,[]);assert.deepEqual(pvp.calls,[]);
  runner.isSprinting=false;last.isSneaking=true;advance(4,watch);last.isSneaking=false;
  assert.equal(runner.messages.length,1);
  advance(8,watch);assert.equal(last.messages.length,1);assert.ok(!hasVenueCamera(last));
  advance(84,watch);assert.ok(!hasVenueCamera(runner));assert.deepEqual(pvp.calls,[]);assert.equal(watch(),false);
  stopColossusExit(t.token);
});

const motionKey='warland_venue:colossus_walk_lock_v1';
const jumpEdge=(player,down)=>world.afterEvents.playerButtonInput.emit({player,button:'jump',newButtonState:down?'pressed':'released'});
const watchdog=()=>{if(system.currentTick%2===0)system.watchdog();};
test('Llegada en creativo · el ascenso o salto mantenido no corta la toma, soltar y volver a saltar sí',()=>{
  const {t,mob,player}=fixture('arrival'),p=player('arrival');
  Object.assign(t,{phase:'walk',due:Date.now()+60000});
  p.isFlying=p.jumping=true;p.isOnGround=false;p.getGameMode=()=>'creative';
  p.getVelocity=()=>({x:.43,y:.6,z:0});
  const scan=()=>{discoverColossus(t,mob,false);tickColossusExit(t,mob);};
  scan();
  assert.equal(p.getDynamicProperty(motionKey),15);
  assert.deepEqual([...p.blocked],[9,10,11,12]);
  assert.equal(p.messages[0],'[Venue] Para salir de la toma, suelta Saltar y vuelve a pulsarlo.');
  jumpEdge(p,true);p.isSprinting=true;
  advance(14,scan);jumpEdge(p,true);assert.ok(colossusCameraView(p,mob));
  jumpEdge(p,false);jumpEdge(p,true);
  assert.equal(p.blocked.size,0);assert.equal(p.getDynamicProperty(motionKey),undefined);
  advance(8,scan);assert.equal(hasVenueCamera(p),false);
  assert.ok(p.writes.every(([k])=>[9,10,11,12].includes(k)));
  assert.equal(p.isFlying,true);
  stopColossusExit(t.token);
});

test('Cámara · los permisos previos de otro sistema impiden adquirir la toma; no se toca su estado',()=>{
  for(const key of [2,4,6,9,10,11,12,'view']){
    const {t,mob,player}=fixture('external'+key),p=player('other'+key);
    p.blocked.add(key);
    beginColossusExit(t,mob);
    assert.deepEqual(p.calls,[]);assert.deepEqual(p.writes,[]);
    assert.deepEqual([...p.blocked],[key]);
    stopColossusExit(t.token);
  }
});
test('Cámara · reproducción y reanudación limpian permisos aunque fallen setter, clear o cambie el dueño',()=>{
  for(const reason of ['disable','restore','set','expired','foreign','lost','clear']){
    const {t,mob,player}=fixture('control-'+reason),p=player(reason);
    const write=p.inputPermissions.setPermissionCategory;
    let failed=false;
    p.inputPermissions.setPermissionCategory=(key,value)=>{
      if(!failed&&key===11&&reason===(value?'restore':'disable')){failed=true;throw Error('input');}
      write(key,value);
    };
    if(reason==='set')p.camera.setCamera=()=>{throw Error('cámara bloqueada');};
    beginColossusExit(t,mob);
    if(reason==='disable')assert.equal(hasVenueCamera(p),false);
    if(reason==='foreign')p.setDynamicProperty('warland_venue:herald_camera','foreign');
    if(reason==='lost')p.setDynamicProperty('warland_venue:colossus_exit_camera',undefined);
    if(reason==='clear'){
      const normal=p.camera.clear;
      p.camera.clear=()=>{throw Error('ocupada');};
      stopColossusExit(t.token);advance(84,watchdog);
      assert.equal(p.blocked.size,0);assert.ok(hasVenueCamera(p));
      p.camera.clear=normal;
      jumpEdge(p,true);
    }
    if(reason==='restore')stopColossusExit(t.token);
    advance(94,watchdog);
    assert.equal(p.blocked.size,0,reason);assert.equal(p.getDynamicProperty(motionKey),undefined);
    assert.equal(hasVenueCamera(p,'colossusExit'),false,reason);
    if(reason==='foreign'||reason==='lost')assert.equal(p.calls.includes('clear'),false);
    stopColossusExit(t.token);
  }
});
test('Al reconectar restaura solo los ejes marcados aun sin cámara, sin cambiar otros permisos',()=>{
  const {player}=fixture('reloaded'),p=player('reloaded');
  p.blocked=new Set([9,10,11,12,'view']);p.setDynamicProperty(motionKey,5);
  world.afterEvents.playerSpawn.emit({player:p});advance(4,watchdog);
  assert.deepEqual([...p.blocked],[10,12,'view']);
  assert.equal(p.getDynamicProperty(motionKey),undefined);
  assert.deepEqual(p.calls,[]);
});
test('Si el zoom entra entre árboles mantiene la posición anterior hasta que deja de ser segura',()=>{
  const {t,mob,d,player}=fixture('stationary','geode_colossus'),p=player('trees');
  Object.assign(t,{phase:'walk',due:Date.now()+60000});
  discoverColossus(t,mob,false);
  const pose=p.calls[0];
  d.getBlock=({x})=>({isAir:x<=5});
  advance(18,()=>tickColossusExit(t,mob));
  assert.ok(colossusCameraView(p,mob));assert.ok(p.calls.at(-1).location.x<5.68);
  d.getBlock=()=>({isAir:false});
  advance(7,()=>tickColossusExit(t,mob));assert.equal(p.blocked.size,0);
  assert.ok(p.calls.includes('clear'));assert.ok(pose);stopColossusExit(t.token);
});

test('R2 · diez tomas y variante aérea de 80 ticks con sonido, gesto privado y arcos transitables',()=>{
  for(const kind of ['geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla']){
    for(const mode of (kind==='golden_owl'?['entry','air','exit']:['entry','exit'])){
      const {t,mob,player}=fixture('films'+mode+kind,kind),p=player('viewer'+mode+kind),other=player('outside'+mode+kind);
      const entry=mode!=='exit';
      other.location.z=35;
      const initial={...p.location};
      Object.assign(t,{phase:entry?'walk':'ending',due:Date.now()+60000});
      mob.getProperty=()=>mode==='air'?2:0;
      const tick=()=>{if(entry)discoverColossus(t,mob,false);tickColossusExit(t,mob);};
      if(!entry)beginColossusExit(t,mob);
      tick();
      const id=(entry?'entry_':'exit_')+kind;
      const cent=kind==='astral_centipede';
      const prop=cent?'warland_venue:grade_rear':'warland_venue:reveal';
      const shared=kind==='golden_owl'&&!entry;
      assert.deepEqual(p.gestures,shared?[]:[[mob.id,prop,(cent?100:0)+(mode==='air'?3:entry?1:2)]]);
      assert.deepEqual(other.gestures,[]);
      assert.equal(p.sounds.length,0);
      advance(1,tick);
      assert.equal(p.sounds[0].id,'warland_venue.'+id);
      advance(78,tick);
      assert.ok(colossusCameraView(p,mob),id);
      assert.equal(p.fx.length,80);assert.equal(p.fx.at(-1)[1],79);
      assert.equal(p.calls.length,40);
      for(let i=1;i<p.calls.length;i++){
        const a=p.calls[i-1].location,b=p.calls[i].location;
        assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<=2.7,id);
      }
      advance(1,tick);
      assert.equal(colossusCameraView(p,mob),undefined);
      assert.deepEqual(p.location,initial);assert.equal(p.blocked.size,0);
      assert.equal(other.calls.length,0);assert.equal(other.sounds.length,0);
      assert.ok(p.sounds[0].stopped);
      assert.equal(p.gestures.length,shared?0:entry?2:1);
      stopColossusExit(t.token);
      if(!shared)assert.deepEqual(p.gestures[1],[mob.id,prop]);
      assert.equal(p.gestures.length,shared?0:2);
    }
  }
});
test('R2 · cohortes independientes, giro del actor en marcha, opción ambiental y rescate solo del afectado',()=>{
  const {t,mob,player}=fixture('moving','geode_colossus'),p=player('early');
  Object.assign(t,{phase:'walk',due:Date.now()+60000});
  const tick=()=>{discoverColossus(t,mob,false);tickColossusExit(t,mob);};
  const q=player('late');togglePreference(q,'ambient');togglePreference(q,'particles');
  tick();const start=p.calls[0];advance(8,tick);
  assert.deepEqual(q.calls[0].location,start.location);
  assert.notDeepEqual(p.calls.at(-1).location,start.location);
  world.afterEvents.entityHurt.emit({hurtEntity:p,damageSource:{}});
  assert.ok(p.sounds[0].stopped);assert.deepEqual(p.gestures.at(-1),[mob.id,'warland_venue:reveal']);
  assert.equal(q.gestures.length,1);
  assert.equal(q.sounds.length,0);assert.equal(q.fx.length,0);
  t.dx=1;t.dz=0;advance(71,()=>{mob.location.x+=.08;tick();});
  assert.ok(colossusCameraView(q,mob));assert.ok(q.calls.at(-1).location.x>mob.location.x);
  advance(1,tick);assert.equal(q.blocked.size,0);
  stopColossusExit(t.token);
});
const {colossusShot}=await import('../src/core/ColossusShot.js');
test('R2 · el espejo solo mueve la lente, la pinza y el salto quedan en el lado del actor',()=>{
  const at={x:0,y:64,z:0};
  for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]){
    const basis={dx,dz,lift:0};
    for(const [kind,entry,tick,x,z] of [['coastal_crab',true,42,18,-22],['gorilla',false,80,98,-110]]){
      const normal=colossusShot(kind,entry,tick,at,{...basis,side:1});
      const mirror=colossusShot(kind,entry,tick,at,{...basis,side:-1});
      assert.deepEqual(normal.facingLocation,mirror.facingLocation);
      assert.notDeepEqual(normal.location,mirror.location);
      assert.equal(normal.facingLocation.x,(dz*x-dx*z)/16);
      assert.equal(normal.facingLocation.z,(-dx*x-dz*z)/16);
    }
  }
});
test('R2 · interrupción antes de retirar, cambio de identidad y excepción del clip limpian sin afectar otros controles',()=>{
  for(const reason of ['abort','other','failure']){
    const {t,mob,player}=fixture('skip-'+reason,'gorilla'),p=player('skip-'+reason);
    if(reason==='failure')p.setPropertyOverrideForEntity=()=>{throw Error('override');};
    beginColossusExit(t,mob);advance(10,()=>tickColossusExit(t,mob));
    if(reason==='other')tickColossusExit(t,{...mob,id:'new'});
    else stopColossusExit(t.token);
    if(reason==='failure')assert.equal(p.sounds.length,0);
    else assert.ok(p.sounds[0].stopped);
    assert.equal(p.blocked.size,0);
    assert.deepEqual(p.gestures.at(-1),[mob.id,'warland_venue:reveal']);
    stopColossusExit(t.token);
  }
});

const sceneTick=(t,mob,held)=>()=>{
  discoverColossus(t,mob,false);
  const h=holdDiscovery(t,mob);held?.push(h);
  tickColossusExit(t,mob);
};
test('Presentación · las cinco marchas se pausan con la primera cohorte; el rezagado se une sin ampliar la pausa y sin encadenar otra',()=>{
  for(const kind of ['geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla']){
    const {t,mob,player}=fixture('cohort-'+kind,kind);
    Object.assign(t,{phase:'walk',dx:1,dz:0,due:Date.now()+60000});
    const first=player('first'),second=player('second');
    if(kind==='golden_owl')mob.pose=2;
    const held=[],tick=sceneTick(t,mob,held);
    tick();advance(8,tick);
    const late=player('late');
    advance(71,tick);
    assert.equal(held.length,80);
    assert.ok(held.every(Boolean));
    assert.equal(mob.pose,kind==='golden_owl'?2:0);
    assert.equal(mob.velocity,80);assert.deepEqual(mob.yaw,[{x:0,y:-90}]);
    assert.equal(first.gestures.length,1);assert.equal(second.gestures.length,1);
    assert.equal(late.gestures.length,1);assert.equal(late.messages.length,1);
    // The late viewer keeps the shared hold only until the cap (start + 80 + 40).
    advance(79,tick);
    assert.equal(held.length,159);
    assert.equal(held.indexOf(false),held.findIndex(h=>!h));
    assert.ok(held.lastIndexOf(true)<120,'la pausa nunca supera el tope');
    const pauses=mob.velocity;
    advance(300,tick);
    assert.equal(mob.velocity,pauses);assert.ok(!held.slice(held.lastIndexOf(true)+1).some(Boolean));
    assert.equal(late.gestures.length,2);assert.equal(hasVenueCamera(late),false);
    stopColossusExit(t.token);
  }
});
test('Presentación · el rezagado que llega con la escena viva se une, y la pausa nunca pasa del tope aunque lleguen más',()=>{
  const {t,mob,player}=fixture('join-cap');
  Object.assign(t,{phase:'walk',dx:1,dz:0,due:Date.now()+60000});
  const first=player('first'),held=[],tick=sceneTick(t,mob,held);
  tick();advance(8,tick);
  const joiner=player('joiner');
  advance(40,tick);
  assert.ok(colossusCameraView(joiner,mob));assert.equal(joiner.gestures.length,1);
  const last=player('last');
  advance(80,tick);
  assert.ok(last.calls.length>0);
  const total=held.filter(Boolean).length;
  assert.ok(total<=120,'pausa '+total);
  assert.equal(held.at(-1),false);
  assert.equal(mob.yaw.length,1);
  assert.ok(first.calls.includes('clear'));
  advance(120,tick);
  for(const p of [first,joiner,last]){assert.equal(hasVenueCamera(p),false);assert.equal(p.gestures.length,2);}
  stopColossusExit(t.token);
});
test('Presentación · tras terminar la escena, el rezagado recibe cámara y gesto sin pausar al coloso',()=>{
  const {t,mob,player}=fixture('camera-only');
  Object.assign(t,{phase:'walk',dx:1,dz:0,due:Date.now()+60000});
  const first=player('first'),held=[],tick=sceneTick(t,mob,held);
  tick();advance(200,tick);
  assert.ok(!hasVenueCamera(first));
  const yaws=mob.yaw.length,vel=mob.velocity;
  mob.pose=5;mob.setProperty=()=>assert.fail('no debe tocar la pose');
  const late=player('late');
  held.length=0;
  advance(20,tick);
  assert.ok(late.calls.length>0);assert.equal(late.gestures.length,1);assert.equal(late.messages.length,1);
  assert.ok(held.every(h=>h===false));
  const before=late.calls.at(-1).location;
  advance(20,()=>{mob.location={...mob.location,z:mob.location.z+.15};tick();});
  assert.notDeepEqual(late.calls.at(-1).location,before);
  advance(100,tick);
  assert.equal(mob.yaw.length,yaws);assert.equal(mob.velocity,vel);assert.equal(mob.pose,5);
  assert.equal(late.gestures.length,2);assert.equal(hasVenueCamera(late),false);
  stopColossusExit(t.token);
});
test('Presentación · quien ya la vio no se invita de nuevo y solo hay una pausa por encuentro',()=>{
  const {t,mob,player}=fixture('seen-once');
  Object.assign(t,{phase:'walk',dx:1,dz:0,due:Date.now()+60000});
  const first=player('first'),known=player('known'),held=[],tick=sceneTick(t,mob,held);
  rememberDiscovery(known,t.token);
  tick();advance(100,tick);
  const firstCalls=first.calls.length;
  const late=player('late');
  advance(300,tick);
  assert.deepEqual(known.calls,[]);assert.equal(first.gestures.length,2);assert.equal(first.messages.length,1);
  assert.equal(late.gestures.length,2);
  assert.equal(held.filter(Boolean).length,Math.max(0,held.lastIndexOf(true)+1));
  assert.ok(held.lastIndexOf(true)<=120);
  assert.equal(mob.yaw.length,1);
  assert.ok(first.calls.length>=firstCalls);
  stopColossusExit(t.token);
});
test('Estado privado · al reconectar y tras fallo de limpieza solo se quita la propiedad de esta criatura',()=>{
  const {t,mob,player}=fixture('recovery','astral_centipede'),p=player('disconnected');
  Object.assign(t,{phase:'walk',due:Date.now()+60_000});
  const q=player('retry');
  discoverColossus(t,mob,false);
  const marker='warland_venue:reveal_owner_v1';
  assert.equal(p.props.get(marker),'c'+mob.id);
  world.afterEvents.playerLeave.emit({playerId:p.id});
  const fresh=player(p.id);fresh.props=p.props;
  world.afterEvents.playerSpawn.emit({player:fresh});
  assert.deepEqual(fresh.gestures,[[mob.id,'warland_venue:grade_rear']]);
  assert.equal(fresh.props.get(marker),undefined);
  q.removePropertyOverrideForEntity=()=>{throw Error('offline');};
  stopColossusExit(t.token);
  delete q.removePropertyOverrideForEntity;
  advance(1);
  assert.deepEqual(q.gestures.at(-1),[mob.id,'warland_venue:grade_rear']);
  assert.equal(q.props.get(marker),undefined);
});
test('Encuadre R2 · aparición subterránea y frenado del búho enfocados desde su posición inicial',()=>{
  const axis={dx:0,dz:1,lift:0,side:1},at={x:0,y:0,z:0};
  assert.deepEqual(colossusShot('astral_centipede',true,0,at,axis).facingLocation,{x:-11/16,y:4/16,z:45/16});
  assert.deepEqual(colossusShot('golden_owl',true,0,at,axis).facingLocation,{x:-44/16,y:151/16,z:-78/16});
  assert.deepEqual(colossusShot('golden_owl',true,0,at,axis,true).facingLocation,{x:0,y:60/16,z:4/16});
});

test('La lente puede esperar bajo los árboles aun cuando el arco deseado está a más de 2.7 bloques',()=>{
  const {t,mob,d,player}=fixture('jungla','gorilla'),p=player('jungla');
  Object.assign(t,{phase:'walk',due:Date.now()+60000});
  discoverColossus(t,mob,false);
  const start=p.calls[0].location;
  d.getBlock=({x})=>({isAir:x>=2});
  advance(79,()=>tickColossusExit(t,mob));
  assert.ok(colossusCameraView(p,mob));
  assert.ok(p.calls.at(-1).location.x>2.3);
  assert.ok(start.x>2.3);
  stopColossusExit(t.token);
});
test('Un observador en modo espectador no retiene la despedida',()=>{
  const {t,mob,player}=fixture('spectator-only','gorilla'),p=player('watch');
  p.getGameMode=()=>'spectator';
  assert.equal(holdColossusExit(t,mob),false);
  assert.deepEqual(p.gestures,[]);
  stopColossusExit(t.token);
});

test('Búho · despedida compartida incluso al omitir la cámara, sin duplicar el vuelo si la lente no puede retroceder',()=>{
  const {t,mob,d,player}=fixture('public-flight','golden_owl');
  const watch=player('watch'),skip=player('skip'),disabled=player('disabled');
  togglePreference(disabled,'cinematics');
  const tick=()=>tickColossusExit(t,mob);
  beginColossusExit(t,mob);advance(20,tick);
  const last=watch.calls.at(-1).location;
  d.getBlock=({x})=>({isAir:x<=Math.floor(last.x+.5)});
  jumpEdge(skip,true);
  const late=player('late');
  advance(59,tick);
  assert.ok(colossusCameraView(watch,mob));
  assert.ok(watch.calls.at(-1).facingLocation.y>81);
  assert.equal(colossusCameraView(skip,mob),undefined);
  assert.deepEqual(late.calls,[]);assert.deepEqual(disabled.calls,[]);
  advance(1,tick);
  assert.equal(colossusCameraView(watch,mob),undefined);
  stopColossusExit(t.token);
  for(const p of [watch,skip,disabled,late])assert.deepEqual(p.gestures,[]);
});
test('Presentación · holdingDiscovery solo es true con la pausa de la primera cohorte dentro del tope',()=>{
  const {t,mob,player}=fixture('holding');
  Object.assign(t,{phase:'walk',dx:1,dz:0,due:Date.now()+60000});
  const first=player('first'),tick=sceneTick(t,mob);
  assert.equal(holdingDiscovery(t.token),false);
  tick();advance(8,tick);
  const late=player('late');
  advance(40,tick);
  assert.equal(holdingDiscovery(t.token),true);
  advance(20,tick);
  const last=player('last');
  advance(20,tick);
  assert.equal(holdingDiscovery(t.token),true);
  advance(60,tick);// 'last' still watches, but the cap (start+120) has passed
  assert.ok(discoveringColossus(t.token));assert.ok(colossusCameraView(last,mob));
  assert.equal(holdingDiscovery(t.token),false);
  advance(100,tick);
  const camera=player('camera');
  advance(20,tick);
  assert.ok(discoveringColossus(t.token));assert.equal(holdingDiscovery(t.token),false);
  assert.ok(camera.calls.length>0);
  stopColossusExit(t.token);
});
