import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {beaconDirection,beaconPosition,beaconEmblem,beamCenters,beamVisible} from '../src/core/ColossusBeacon.js';
// 0.1.185: coloso, meteorito, herrero y grieta se guían con una ancla invisible por jugador (entidad de 0.1.181) cuyo cliente dibuja
// el emblema y la distancia en la dirección del objetivo, con fundidos; el servidor solo envía propiedades privadas. El haz queda solo en el núcleo.
const mock='data:text/javascript,'+encodeURIComponent(`
 export const GameMode={Spectator:'Spectator'};
 export class MolangVariableMap{constructor(){this.v={};}setFloat(k,x){this.v[k]=x;}}
 export const world={players:[],afterEvents:{playerLeave:{subscribe(f){world.leave=f;}}},getDynamicProperty(){},getEntity(id){this.lookups++;if(this.fail)throw Error();return this.mob?.id===id?this.mob:undefined;},getAllPlayers(){return this.players;}};
 export const system={currentTick:0,runInterval(f,period){this.run=f;this.period=period;}};
 export const hasOwnedCamera=p=>p.camera;
`);
registerHooks({resolve(id,ctx,next){return id==='@minecraft/server'||id==='./Presentation.js'?{url:mock,shortCircuit:true}:next(id,ctx);}});
const {system,world}=await import('@minecraft/server');
const {COAST}=await import('../src/core/CoastalCrab.js');
const {registerEventGuide}=await import('../src/bedrock/EventGuide.js');
const start=()=>({token:'trip',entityId:'actor',kind:'gorilla',phase:'walk',due:Date.now()+10000,position:{x:0,y:70,z:0}});
function player(id){
  const hud=[];
  const p={id,hud,head:{x:0,y:72,z:-40},view:{x:0,y:0,z:1},rays:[],loaded:true,blocked:false,isValid:true,
    anchors:[],overrides:[],
    dimension:{id:'minecraft:overworld',heightRange:{min:-64,max:320},spawnEntity:(type,at)=>{
      const e={type,location:at,isValid:true,props:{},events:[],setRotation(){},setProperty(k,v){e.props[k]=v;},triggerEvent(n){e.events.push(n);},remove(){e.isValid=false;}};
      p.anchors.push(e);return e;}},
    setPropertyOverrideForEntity:(e,k,v)=>p.overrides.push({e,k,v}),removePropertyOverrideForEntity:(e,k)=>p.overrides.push({e,k,v:'removed'}),
    getHeadLocation:()=>p.head,getViewDirection:()=>p.view,getRotation:()=>({y:0}),
    getGameMode:()=>'Survival',getComponent:()=>({currentValue:20}),
    hasTag:()=>false,getDynamicProperty(){},onScreenDisplay:{setActionBar:t=>hud.push(t)}};
  return p;
}
function setup(kind,yaw,...players){
  world.players=players;
  const t={...start(),kind};
  world.lookups=0;world.fail=false;
  world.mob={isValid:true,id:t.entityId,location:{...t.position},dimension:{id:'minecraft:overworld'},typeId:kind==='coastal_crab'?COAST.id:'warland_meteor:'+kind,
    getRotation:()=>({y:yaw}),getComponent(key){if(key==='minecraft:health')return {currentValue:30};},
    getDynamicProperty(key){if(key==='warland_venue:colossus_token')return t.token;}};
  registerEventGuide(()=>t);
  assert.equal(system.period,4,'muestreo cada 4 ticks');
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


const ON='warland_venue:star_on',SPECIES='warland_venue:star_species';
const live=p=>p.anchors.filter(a=>a.isValid);
const last=(p,k)=>p.overrides.filter(o=>o.k===k&&o.v!=='removed').at(-1)?.v;
const SLUGS=['gorilla','golden_owl','coastal_crab','geode_colossus','astral_centipede','meteor','smith','rift'];
test('Coloso · una ancla invisible por jugador a head+5 con la especie, el encendido y el destino por sobrescritura privada',()=>{
  for(const kind of ['gorilla','golden_owl','coastal_crab','geode_colossus','astral_centipede']){
    const p=player('P'),{step}=setup(kind,90,p);
    p.head={x:-40.3,y:72,z:0.7};
    step(4);
    assert.equal(live(p).length,1,kind);const a=live(p)[0];
    assert.equal(a.type,'warland_venue:event_star');assert.deepEqual(a.location,{x:-41+.5,y:77,z:.5});
    assert.equal(last(p,SPECIES),SLUGS.indexOf(kind),kind);assert.equal(last(p,ON),1);
    assert.deepEqual(a.props,{'warland_venue:star_seed':0,'warland_venue:star_x':0,'warland_venue:star_hx':0,'warland_venue:star_y':70,'warland_venue:star_z':0,'warland_venue:star_hz':0});
    assert.equal(a.events.length,0);assert.equal(p.hud.length,0,'sin texto en la barra');
    assert.equal(p.rays.length,0,'sin rayo de oclusión: el cliente decide qué dibuja');
  }
});
test('Coloso · el destino viaja en dos enteros por eje y se actualiza solo si cambia',()=>{
  const p=player('P'),{step}=setup('gorilla',0,p);
  world.mob.location={x:-12345.4,y:70,z:9000.6};
  step(4);const a=live(p)[0];
  assert.equal(a.props['warland_venue:star_hx']*4096+a.props['warland_venue:star_x'],-12345);
  assert.equal(a.props['warland_venue:star_hz']*4096+a.props['warland_venue:star_z'],9001);
  const before=Object.keys(a.props).length;a.props['warland_venue:star_x']='marca';
  step(8);assert.equal(a.props['warland_venue:star_x'],'marca','sin cambio de valor no se reescribe');assert.equal(Object.keys(a.props).length,before);
  world.mob.location={x:-12340,y:70,z:9001};step(12);assert.equal(a.props['warland_venue:star_x'],-12340%4096);
});
test('Coloso · histéresis 34/30: se enciende a más de 34, se apaga a 30 y la ancla vive para el fundido',()=>{
  const p=player('P'),{step}=setup('gorilla',0,p);
  let tick=0;const go=x=>{p.head={x:0,y:70,z:-x};step(tick+=4);return last(p,ON);};
  assert.equal(go(34),undefined,'a 34 aún no');assert.equal(live(p).length,0);
  assert.equal(go(35),1,'a más de 34 aparece');
  assert.equal(go(32),1,'entre 30 y 34 se conserva');
  assert.equal(go(30),0,'a 30 se apaga');assert.equal(live(p).length,1,'la ancla sigue viva para que el cliente haga el fundido');
  step(tick+=20);assert.equal(live(p).length,1);
  step(tick+=24);assert.equal(live(p).length,0,'se retira tras el fundido');
  assert.equal(go(32),0,'tras apagarse no vuelve hasta superar 34');assert.equal(live(p).length,0);
  assert.equal(go(36),1);assert.equal(live(p).length,1);
});
test('Coloso · si vuelve a alejarse durante el fundido se reutiliza la ancla',()=>{
  const p=player('P'),{step}=setup('gorilla',0,p);
  p.head={x:0,y:70,z:-40};step(4);p.head={x:0,y:70,z:-30};step(8);assert.equal(last(p,ON),0);
  p.head={x:0,y:70,z:-40};step(12);assert.equal(last(p,ON),1);assert.equal(p.anchors.length,1);
});
test('Coloso · con la ancla a más de 13 bloques se crea otra y la anterior se retira tras el relevo, sin apagar el marcador',()=>{
  const p=player('P'),{step}=setup('gorilla',0,p);
  p.head={x:0,y:70,z:-100};step(4);const first=p.anchors[0];
  p.head={x:0,y:70,z:-90};step(8);assert.equal(p.anchors.length,1,'a 10 bloques sigue la misma');
  p.head={x:0,y:70,z:-80};step(12);assert.equal(p.anchors.length,2);const second=p.anchors[1];
  assert.ok(first.isValid&&second.isValid,'la anterior sigue durante el relevo');
  assert.equal(p.overrides.filter(o=>o.e===second&&o.k===ON&&o.v===1).length>0,true);
  assert.equal(p.overrides.some(o=>o.e===first&&o.k===ON&&o.v===0),false,'la anterior no se apaga: la nueva se funde sobre ella');
  assert.equal(first.props['warland_venue:star_seed'],0,'la primera ancla es una aparición genuina');
  assert.equal(second.props['warland_venue:star_seed'],1,'el relevo nace ya visible (sin fundido de entrada)');
  step(16);assert.equal(first.isValid,true,'sigue solapada idéntica unos ticks');step(20);assert.equal(first.isValid,false,'la anterior se retira de golpe a los 8 ticks');assert.equal(second.isValid,true);
  assert.ok(p.overrides.some(o=>o.e===first&&o.v==='removed'),'se retiran sus sobrescrituras');
});
test('Coloso · las propiedades privadas se reenvían a los 8 ticks y cada 80, y la ancla renueva su arrendamiento cada 200',()=>{
  const p=player('P'),{step}=setup('gorilla',0,p);
  step(4);const n=()=>p.overrides.filter(o=>o.k===ON).length;
  assert.equal(n(),1);step(8);assert.equal(n(),1);step(12);assert.equal(n(),2,'reenvío a los 8 ticks');
  step(60);assert.equal(n(),2);step(92);assert.equal(n(),3);
  step(200);assert.equal(live(p)[0].events.length,0);step(204);assert.deepEqual(live(p)[0].events,['warland_venue:renew']);
});
test('Coloso · reglas de ocultación: preferencia, cámara, espectador, muerte, etiquetas, recuperación, Nether y corazón',()=>{
  const cases={
    cámara:p=>{p.camera=true;},espectador:p=>{p.getGameMode=()=>'Spectator';},muerto:p=>{p.getComponent=()=>({currentValue:0});},
    etiqueta:p=>{p.hasTag=t=>t==='warland_past_film';},recuperación:p=>{p.getDynamicProperty=k=>k==='warland:devour_recovery'?true:undefined;},
    nether:p=>{p.dimension.id='minecraft:nether';},guía:p=>{p.getDynamicProperty=k=>k==='warland_venue:display_options_v1'?32:undefined;}
  };
  for(const [name,mutate] of Object.entries(cases)){
    const p=player('P'),{step}=setup('gorilla',0,p);mutate(p);step(4);
    assert.equal(p.anchors.length,0,name);
  }
  const p=player('P'),{step}=setup('gorilla',0,p);
  world.getDynamicProperty=k=>k==='warland:heart_overlay_v1'?true:undefined;
  try{step(4);assert.equal(p.anchors.length,0,'corazón');}finally{world.getDynamicProperty=()=>undefined;}
  // La preferencia de partículas ya no afecta: la guía no usa partículas.
  const q=player('Q'),s2=setup('gorilla',0,q);q.getDynamicProperty=k=>k==='warland_venue:display_options_v1'?8:undefined;s2.step(4);
  assert.equal(live(q).length,1);
});
test('Coloso · si el jugador se oculta con la guía encendida se apaga con fundido',()=>{
  const p=player('P'),{step}=setup('gorilla',0,p);
  step(4);assert.equal(last(p,ON),1);p.camera=true;step(8);assert.equal(last(p,ON),0);assert.equal(live(p).length,1);step(52);assert.equal(live(p).length,0);
});
test('Coloso · cada jugador tiene su ancla y al salir se retira todo lo suyo',()=>{
  const a=player('A'),b=player('B');b.head={x:0,y:72,z:-10};
  const {step}=setup('gorilla',0,a,b);
  step(4);assert.equal(live(a).length,1);assert.equal(live(b).length,0,'B está cerca y no ve nada');
  b.head={x:0,y:72,z:-80};step(8);assert.equal(live(b).length,1);assert.notEqual(live(a)[0],live(b)[0]);
  world.leave({playerId:'A'});assert.equal(live(a).length,0);assert.equal(live(b).length,1);
  assert.ok(a.overrides.some(o=>o.v==='removed'));
});
test('Coloso · sin entidad viva o fuera de caminata no hay guía nueva; las fases ajenas guían el otro evento y al terminar se apaga',()=>{
  const p=player('P'),{t,step}=setup('gorilla',0,p);
  world.mob=undefined;step(4);assert.equal(p.anchors.length,0);
  world.fail=true;step(8);assert.equal(p.anchors.length,0);
  const q=player('Q');q.head={x:0,y:70,z:-40};world.players=[q];world.fail=false;
  registerEventGuide(()=>({...t,closing:true}),()=>({style:2,token:'rift/r',at:{x:0,y:70,z:0}}));
  system.currentTick=4;system.run();assert.equal(last(q,SPECIES),7);assert.equal(last(q,ON),1);
});
const EVENTS={1:'meteor',2:'rift',3:'smith'};
function eventSetup(style,id,...players){
  world.players=players;world.mob=undefined;
  registerEventGuide(()=>undefined,()=>({style,token:'ev/'+id,at:{x:0,y:70,z:0}}));
  return {step:now=>{system.currentTick=now;system.run();}};
}
test('Eventos · meteorito, grieta y herrero usan su propio emblema (índice 5, 7 y 6) hacia el punto real',()=>{
  for(const [style,slug] of Object.entries(EVENTS)){
    const p=player('P'),{step}=eventSetup(Number(style),slug,p);
    p.head={x:0,y:72,z:-40};step(4);
    assert.equal(live(p).length,1,slug);assert.equal(last(p,SPECIES),SLUGS.indexOf(slug),slug);assert.equal(last(p,ON),1);
    assert.equal(live(p)[0].props['warland_venue:star_y'],70);
  }
});
test('Eventos · umbrales 30/34 y reglas de ocultación como en los colosos',()=>{
  const q=player('Q'),s2=eventSetup(3,'u',q);let tick=0;
  const go=x=>{q.head={x:0,y:70,z:-x};s2.step(tick+=4);return last(q,ON);};
  assert.equal(go(34),undefined);assert.equal(go(35),1);assert.equal(go(32),1);assert.equal(go(30),0);assert.equal(go(32),0);assert.equal(go(36),1);
  const hide={cámara:x=>{x.camera=true;},espectador:x=>{x.getGameMode=()=>'Spectator';},muerto:x=>{x.getComponent=()=>({currentValue:0});},
    etiqueta:x=>{x.hasTag=t=>t==='warland_past_film';},recuperación:x=>{x.getDynamicProperty=k=>k==='warland:devour_recovery'?true:undefined;},
    nether:x=>{x.dimension.id='minecraft:nether';},guía:x=>{x.getDynamicProperty=k=>k==='warland_venue:display_options_v1'?32:undefined;}};
  for(const [name,m] of Object.entries(hide)){const h=player('H'),s4=eventSetup(2,'h'+name,h);m(h);s4.step(4);assert.equal(h.anchors.length,0,name);}
});
test('Eventos · prioridad: el coloso en caminata desplaza al otro evento y cada jugador ve solo su guía',()=>{
  const a=player('A'),b=player('B');b.head={x:0,y:72,z:-10};
  const {t}=setup('golden_owl',0,a,b);
  registerEventGuide(()=>t,()=>({style:1,token:'meteor/m',at:{x:0,y:70,z:-39}}));
  system.currentTick=4;system.run();
  assert.equal(last(a,SPECIES),1,'búho');assert.equal(b.anchors.length,0);
  // Sin coloso activo pasa el evento, con su propio token: se enciende de nuevo el mismo ancla con el emblema del meteorito.
  registerEventGuide(()=>undefined,()=>({style:1,token:'meteor/m',at:{x:0,y:70,z:0}}));
  system.currentTick=8;system.run();assert.equal(last(a,SPECIES),5);assert.ok(live(a).at(-1));
});
test('Coloso · la fuente del puente no usa texto, teletransporte, partículas ni el haz',()=>{
  const src=fs.readFileSync('src/bedrock/EventGuide.ts','utf8');
  assert.doesNotMatch(src,/teleport|setActionBar|actionBar|beamCenters|beaconEmblem|overhead|spawnParticle|getBlockFromRay/);
});
test('Mensajes · el aviso del coloso ya no habla de la estrella ni de la guía local',()=>{
  const src=fs.readFileSync('src/bedrock/Colossi.ts','utf8');
  assert.doesNotMatch(src,/estrella en el horizonte|guía local/i);
  assert.match(src,/Busca su emblema en el cielo, en dirección al coloso\./);
});
