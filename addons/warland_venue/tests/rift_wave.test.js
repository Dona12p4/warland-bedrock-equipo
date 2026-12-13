import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const api='data:text/javascript,'+encodeURIComponent(`
  export const EquipmentSlot={Offhand:'Offhand',Mainhand:'Mainhand'};
  export const world={getDifficulty:()=>'Normal',beforeEvents:{entityHurt:{subscribe(f){world.hurt=f;}}}};
  export const EntityDamageCause={entityAttack:'entityAttack',contact:'contact',override:'override',none:'none',selfDestruct:'selfDestruct',void:'void'};
  export const GameMode={Adventure:'Adventure',Survival:'Survival'};
  export const system={currentTick:0,callbacks:new Map(),sequence:0,
    get duelTick(){return [...this.callbacks.values()].at(-1);},
    runInterval(f){this.callbacks.set(++this.sequence,f);return this.sequence;},
    clearRun(id){this.callbacks.delete(id);}};
`);
registerHooks({resolve(id,context,next){
  if(id==='@minecraft/server')return {url:api,shortCircuit:true};
  return next(id,context);
}});
const {world,system}=await import('@minecraft/server');
const {RIFT_WAVE,createRiftWave,enterRiftWave,startRiftWave,tickRiftWave,clearRiftWave,registerRiftWave,recordHeraldDeath}=await import('../src/bedrock/RiftWave.js');
registerRiftWave();

test('Heraldo conserva la barra al recibir refuerzos y su resistencia persiste si todos salen',()=>{
  const f=fixture('fourth'),s=f.s;
  const modes=['Survival','Creative','Spectator','Adventure','Survival','Survival','Survival'];
  modes.forEach((mode,i)=>Object.assign(f.audience[i],{typeId:'minecraft:player',getGameMode:()=>mode}));
  enterRiftWave(s,0);startRiftWave(s,0);f.step(0,s,1);
  const boss=f.members.find(m=>m.typeId===RIFT_WAVE.herald);
  const hp=boss.health.currentValue=186;
  const damage=(amount,cause='entityAttack',cancel=false,damagingEntity=undefined)=>{
    const e={hurtEntity:boss,damage:amount,damageSource:{cause,damagingEntity},cancel};world.hurt(e);return e.damage;
  };
  for(const [count,factor] of [[3,1],[4,1.4],[5,1.8],[6,2.2],[7,2.2],[0,2.2],[1,2.2]]){
    f.step(100,s,count);
    for(const cause of ['entityAttack','projectile','magic','wither'])assert.equal(damage(20,cause),20/factor);
    for(const cause of ['override','none','selfDestruct','void'])assert.equal(damage(20,cause),20);
    assert.equal(damage(20,'override',false,f.audience[0]),20/factor);
    assert.equal(damage(0),0);assert.equal(damage(20,'magic',true),20);
    assert.equal(boss.health.currentValue,hp);
  }
  f.clear();
});

function fixture(mode){
  const members=[],s=createRiftWave(mode),p={x:0,y:-45,z:0},id='caso';
  const d={
    spawnEntity(typeId,location){
      const tags=new Set(),props=new Map(),health={currentValue:500,setCurrentValue(hp){this.currentValue=hp;return true;}};
      const member={typeId,location,id:'test'+members.length,tags,health,isValid:true,
        getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),
        triggerEvent(name){member.group=name;},setRotation(rot){member.rotation=rot;},hasTag:t=>tags.has(t),addTag:t=>tags.add(t),getDynamicProperty:k=>props.get(k),
        setDynamicProperty:(k,v)=>props.set(k,v),getComponent:()=>health,
        remove(){member.isValid=false;}};
      members.push(member);return member;
    },
    getBlockFromRay(){},spawnParticle(){},playSound(){},setBlockType(){},
    getEntities(opts){return members.filter(m=>m.isValid&&(!opts.type||m.typeId===opts.type)&&(!opts.tags||opts.tags.every(t=>m.hasTag(t))));}
  };
  const audience=Array.from({length:8},()=>({isValid:true,location:{x:0,y:20,z:0},sendMessage(){},onScreenDisplay:{setActionBar(){}}}));
  return {s,d,p,members,audience,step:(time,target=s,players=1)=>tickRiftWave(target,d,p,id,audience.slice(0,players),time),clear:()=>clearRiftWave(d,p,id)};
}
test('Grieta: preparación desde el primer ingreso, tandas únicas y reloj que no acumula tiempo sin simular',()=>{
  const f=fixture('first'),s=f.s;f.step(1000);assert.equal(f.members.length,1);
  enterRiftWave(s,2000);enterRiftWave(s,4000);
  f.step(61999);assert.equal(s.phase,'preparing');assert.equal(f.members.length,1);
  f.step(62000);assert.equal(s.phase,'defending');assert.equal(s.spawned,1);
  const saved=JSON.parse(JSON.stringify(s));saved.spawned=0;delete saved.lastGroupMs;f.step(63000,saved);
  assert.equal(saved.spawned,1);assert.equal(f.members.length,4);
  f.step(126000,saved);assert.equal(saved.elapsedMs,2500);assert.equal(saved.spawned,1);
  for(let i=1;i<=73;i++)f.step(126000+i*1000,saved);
  assert.equal(saved.phase,'victory');assert.equal(saved.spawned,5);
});
test('Grieta: adelantar desde el altar, filtrar autor y proyectil, y derrota sin resurrección',()=>{
  const f=fixture(),s=f.s;
  f.step(0);enterRiftWave(s,1);startRiftWave(s,4);f.step(10);const [core,stalker,,archer]=f.members;
  const event=(mob,projectile)=>({hurtEntity:core,damage:1,damageSource:{damagingEntity:mob,damagingProjectile:projectile}});
  const hit=event(stalker);world.hurt(hit);assert.equal(hit.damage,RIFT_WAVE.meleeCoreDamage);
  const arrow=event(undefined,{isValid:true,getComponent:()=>({owner:archer})});world.hurt(arrow);assert.equal(arrow.damage,RIFT_WAVE.rangedCoreDamage);
  for(const other of [undefined,{typeId:'minecraft:player'}, {...stalker,getDynamicProperty:()=> 'otro'}]){
    const bad=event(other);world.hurt(bad);assert.equal(bad.cancel,true);
  }
  core.remove();assert.equal(f.step(20),'defeat');assert.equal(f.step(21),'defeat');
  const spectator=f.d.spawnEntity('minecraft:zombie',f.p);f.clear();assert.equal(spectator.isValid,true);
  assert.deepEqual(f.members.filter(m=>m.isValid),[spectator]);
});

test('Secuencia de dos oleadas conserva el núcleo, limita tiradores y vence tras otros 90 s',()=>{
  const f=fixture('both'),s=f.s;
  f.step(0);enterRiftWave(s,1);startRiftWave(s,2);f.step(3);
  f.members[0].health.currentValue=320;s.elapsedMs=75000;f.step(4);
  assert.equal(s.round,2);assert.equal(s.elapsedMs,0);
  assert.equal(f.members[0].health.currentValue,350);
  const actors=f.members.filter(m=>m.isValid), archers=actors.filter(m=>m.typeId===RIFT_WAVE.archer);
  assert.equal(actors.length,4);assert.equal(archers.length,2);
  assert.ok(archers.every(m=>m.location.y>f.p.y+5&&m.group==='warland_venue:hold_perch'));
  const retry=JSON.parse(JSON.stringify(s));retry.spawned=0;delete retry.lastGroupMs;f.step(5,retry);
  assert.equal(f.members.filter(m=>m.isValid).length,4);
  archers[0].remove();s.elapsedMs=30000;f.step(6);
  assert.equal(f.members.filter(m=>m.isValid&&m.typeId===RIFT_WAVE.archer).length,2);
  assert.equal(f.members.filter(m=>m.isValid&&m.typeId===RIFT_WAVE.invoker).length,2);
  s.elapsedMs=90000;assert.equal(f.step(7),'victory');
});
test('Ensayo directo: Oscuridad I durante 40 ticks solo cerca del invocador, sin renovar cada tick',()=>{
  const f=fixture('second'),s=f.s;
  f.step(0);enterRiftWave(s,1);startRiftWave(s,2);f.step(3);
  const caster=f.members.find(m=>m.typeId===RIFT_WAVE.invoker);
  const gestures=[];caster.triggerEvent=name=>gestures.push(name);
  const makePlayer=(location,existing)=>({location,isValid:true,getEffect:()=>existing,
    onScreenDisplay:{setActionBar(){}},calls:[],addEffect(...args){this.calls.push(args);}});
  const near=makePlayer(caster.location),far=makePlayer({...caster.location,x:100});
  const teammate=makePlayer(caster.location);
  const potion=makePlayer(caster.location,{amplifier:0,duration:300});
  s.elapsedMs=11999;
  for(const t of [5,6])tickRiftWave(s,f.d,f.p,'caso',[near,far,potion,teammate],t);
  assert.deepEqual(near.calls,[['darkness',40,{amplifier:0,showParticles:true}]]);
  assert.deepEqual(gestures,['warland_venue:show_cast']);assert.deepEqual(teammate.calls,near.calls);
  assert.equal(far.calls.length,0);assert.equal(potion.calls.length,0);
});

test('Ritmo adaptativo de las tres oleadas al entrar, salir, vaciar la sala y superar el tope',()=>{
  for(const [mode,solo,duo,max,baseGroup,soloCap] of [
    ['first',16,14,10,3,8],['second',24,21,15,1,6],['third',26,23,17,2,5]
  ]){
    const f=fixture(mode),s=f.s,alive=()=>f.members.filter(m=>m.isValid&&m.typeId!==RIFT_WAVE.core);
    const empty=()=>alive().forEach(m=>m.remove());
    const perches=mode==='second'?2:0;
    enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
    assert.equal(alive().length,baseGroup+perches);empty();
    s.elapsedMs=duo*1000;f.step(0);
    assert.equal(alive().length,0);f.step(0,s,2);
    assert.equal(alive().length,baseGroup+1+perches);empty();
    s.elapsedMs+=max*1000;f.step(0,s,8);
    assert.equal(alive().length,baseGroup+3+perches);
    const stamp=s.elapsedMs;f.step(90000,s,0);
    assert.equal(s.elapsedMs,stamp);
    for(let i=0;i<3;i++){s.elapsedMs+=max*1000;f.step(90000,s,6);}
    assert.ok(alive().length<=soloCap+9);
    const n=alive().length;s.elapsedMs+=solo*1000;f.step(90000,s,1);
    assert.equal(alive().length,n);
  }
});
test('El recorrido completo conserva la vida, limpia los flancos y presenta ambos Rompedores',()=>{
  const f=fixture(),s=f.s;enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  s.elapsedMs=75000;f.step(0);const core=f.members[0];core.health.currentValue=241;
  s.elapsedMs=90000;f.step(0);
  assert.equal(s.round,3);assert.equal(core.health.currentValue,271);
  const living=f.members.filter(m=>m.isValid&&m!==core);
  assert.deepEqual(living.map(m=>m.typeId),[RIFT_WAVE.ravager,RIFT_WAVE.brute]);
  for(const [m,damage] of [[living[0],15],[living[1],11]]){
    const event={hurtEntity:core,damageSource:{damagingEntity:m}};world.hurt(event);
    assert.equal(event.damage,damage);
  }
  s.repairSpent=100;core.health.currentValue=1;
  s.elapsedMs=90000;assert.equal(f.step(0),undefined);assert.equal(s.round,4);
  assert.equal(core.health.currentValue,500);assert.equal(s.repairSpent??0,0);
  assert.ok(living.every(e=>!e.isValid));
  const vanguard=f.members.filter(e=>e.isValid&&e!==core);
  assert.equal(vanguard.filter(e=>e.typeId==='warland_venue:rift_herald').length,1);
  assert.equal(vanguard.length,1,'la presentación comienza antes de los refuerzos');
  core.health.currentValue=440;
  const saved=JSON.parse(JSON.stringify(s));
  f.step(0,saved);assert.equal(core.health.currentValue,440);
  assert.deepEqual(f.members.filter(e=>e.isValid&&e!==core),vanguard);
  f.clear();assert.ok(f.members.every(m=>!m.isValid));
});

test('Reparar con cuatro defensores suma los pulsos y comparte cupo; el daño real reinicia la canalización',()=>{
  const f=fixture(),s=f.s;enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  const core=f.members[0];core.health.currentValue=100;
  for(const [i,p] of f.audience.slice(0,4).entries())Object.assign(p,{id:String(i),isSneaking:true,location:core.location});
  const step=t=>f.step(t,s,4);
  step(0);step(1000);step(2000);step(3000);
  core.health.currentValue-=10;step(4000);
  assert.equal(core.health.currentValue,90);
  for(const [until,expected] of [[8000,170],[12000,190],[16000,190],[24000,190]]){
    for(let t=s.lastUpdate+1000;t<=until;t+=1000)step(t);
    assert.equal(core.health.currentValue,expected);
  }
  assert.equal(core.health.currentValue,190);assert.equal(s.repairSpent,100);
  s.elapsedMs=75000;step(24500);assert.equal(s.round,2);assert.equal(s.repairSpent,undefined);
  for(let t=25500;t<=28500;t+=1000)step(t);
  assert.equal(core.health.currentValue,300);
  for(let t=29500;t<=32500;t+=1000)step(t);
  assert.equal(core.health.currentValue,320);assert.equal(s.repairSpent,100);
});
test('Curación limitada a la vida que falta; salir, levantarse y cambiar de sanador interrumpen',()=>{
  const f=fixture(),s=f.s;enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  const core=f.members[0];core.health.currentValue=495;
  const [a,b]=f.audience;
  for(const [i,p] of [a,b].entries())Object.assign(p,{id:String(i),location:core.location,isSneaking:true});
  const step=(t,n=2)=>f.step(t,s,n);
  step(0);step(1000);a.isSneaking=false;step(2000);
  assert.deepEqual(Object.keys(s.channel.starts),[b.id]);
  assert.equal(s.channel.starts[b.id],0);
  b.location={...core.location,x:core.location.x+4};step(3000);assert.equal(s.channel,undefined);
  b.location=core.location;step(4000);step(5000);step(6000,0);assert.equal(s.channel,undefined);
  for(let t=7000;t<=11000;t+=1000)step(t);
  assert.equal(core.health.currentValue,500);assert.equal(s.repairSpent,5);
  core.health.currentValue=0;assert.equal(step(12000),'defeat');
});

test('Cada incorporación espera cuatro segundos; salir y volver no acelera a ninguno',()=>{
  const f=fixture(),s=f.s;enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  const core=f.members[0];core.health.currentValue=100;
  const [a,b]=f.audience;
  Object.assign(a,{id:'a',location:core.location,isSneaking:true});
  Object.assign(b,{id:'b',location:core.location,isSneaking:false});
  const step=t=>f.step(t,s,2);
  step(0);step(1000);b.isSneaking=true;step(2000);step(3000);step(4000);
  assert.equal(core.health.currentValue,120);
  a.isSneaking=false;step(5000);a.isSneaking=true;step(6000);
  assert.equal(core.health.currentValue,140);
  step(7000);step(8000);step(9000);assert.equal(core.health.currentValue,140);
  step(10000);assert.equal(core.health.currentValue,180);
});

test('La bonificación de 30 respeta 500 PV y se aplica una vez en el modo de dos oleadas',()=>{
  const f=fixture('both'),s=f.s;enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  const hp=f.members[0].health;
  hp.currentValue=491;s.elapsedMs=75000;f.step(0);
  assert.equal(hp.currentValue,500);
  hp.currentValue=300;
  const resumed=JSON.parse(JSON.stringify(s));
  f.step(0,resumed);assert.equal(hp.currentValue,300);
  resumed.elapsedMs=90000;assert.equal(f.step(0,resumed),'victory');
  assert.equal(hp.currentValue,330);
  assert.equal(f.step(1000,JSON.parse(JSON.stringify(resumed))),'victory');
  assert.equal(hp.currentValue,330);
});

test('Cuarta directa: 105 segundos de defensa con participantes; la ausencia del Heraldo no concede victoria',()=>{
  const f=fixture('fourth'),s=f.s;
  enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  assert.equal(s.round,4);assert.equal(s.lastRound,4);
  const herald=f.members.find(m=>m.typeId==='warland_venue:rift_herald');
  assert.ok(herald);herald.remove();
  assert.equal(f.step(1000),undefined);
  s.elapsedMs=104000;f.step(90000,s,0);assert.equal(s.elapsedMs,104000);
  assert.equal(f.step(90999),undefined);assert.equal(f.step(91000),'victory');
});
test('La pérdida del núcleo prevalece incluso en el último instante de la purificación',()=>{
  const f=fixture('fourth'),s=f.s;
  enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  const herald=f.members.find(m=>m.typeId==='warland_venue:rift_herald');
  assert.equal(recordHeraldDeath(s,herald.id),true);
  s.elapsedMs=105000;f.members[0].health.currentValue=0;
  assert.equal(f.step(0),'defeat');assert.equal(f.members[0].health.currentValue,0);
});

test('El portón abre al bajar la hoja; cancelar la entrada anula toda escritura pendiente',()=>{
  for(const cancel of [true,false]){
    system.currentTick=0;
    const f=fixture('fourth'),blocks=new Map(),sounds=[];
    f.d.getBlock=at=>{
      const key=[at.x,at.y,at.z].join(',');
      if(!blocks.has(key))blocks.set(key,{typeId:'minecraft:cracked_deepslate_bricks',setType(id){this.typeId=id;}});
      return blocks.get(key);
    };
    f.d.playSound=id=>sounds.push([system.currentTick,id]);
    enterRiftWave(f.s,0);startRiftWave(f.s,0);f.step(0);
    for(let tick=1;tick<=68;tick++){
      system.currentTick=tick;
      if(cancel&&tick===31)f.clear();
      for(const run of system.callbacks.values())run();
      if(tick<38 || cancel)assert.equal(blocks.size,0);
    }
    if(!cancel){
      assert.equal(blocks.size,12);
      assert.ok([...blocks.values()].every(b=>b.typeId==='minecraft:air'));
      assert.ok(sounds.some(([t,id])=>t===38&&id==='dig.deepslate'));
      f.clear();
    }else assert.ok(sounds.every(([t])=>t<31));
    assert.deepEqual(sounds.slice(0,2),[[12,'random.anvil_land'],[30,'hit.deepslate']]);
  }
});

test('Solo la muerte confirmada del Heraldo propio permite una victoria temprana',()=>{
  const f=fixture('fourth'),s=f.s;
  enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  const herald=f.members.find(m=>m.typeId==='warland_venue:rift_herald');
  assert.equal(recordHeraldDeath(s,'otro'),false);
  assert.equal(f.step(1000),undefined);
  assert.equal(recordHeraldDeath(s,herald.id),true);
  const resumed=JSON.parse(JSON.stringify(s));herald.remove();
  assert.equal(f.step(2000,resumed),'victory');
  assert.equal(f.step(3000,resumed),'victory');
});

test('Heraldo R8 fija la orientación al armar el ataque; esquivarlo evita el daño y un contacto cobra una sola vez',()=>{
  system.currentTick=0;
  const f=fixture('fourth'),s=f.s;
  enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
  const boss=f.members.find(m=>m.typeId===RIFT_WAVE.herald),core=f.members[0];
  const p=f.audience[0],hits=[];
  boss.dimension=f.d;boss.setProperty('warland_venue:combat_ready',true);
  boss.getVelocity=()=>({x:0,y:0,z:0});boss.applyImpulse=()=>{};
  const west={x:core.location.x-2.2,y:core.location.y-2.5,z:core.location.z-3.5};
  boss.location=west;
  Object.assign(p,{typeId:'minecraft:player',dimension:f.d,id:'defensor',getGameMode:()=>'Survival',
    location:{...west,z:west.z+2},applyDamage:(n,source)=>{hits.push([n,source.damagingEntity]);return true;}});
  const run=t=>{for(let tick=system.currentTick+1;tick<=t;tick++){
    system.currentTick=tick;
    if(tick%10===0)f.step(tick*50);
    system.duelTick();
  }};
  run(20);assert.equal(boss.getProperty('warland_venue:duel_attack'),1);
  run(61);assert.deepEqual(hits,[]);
  p.location={...west,z:west.z-2};run(62);assert.deepEqual(hits,[]);
  run(84);assert.equal(boss.getProperty('warland_venue:duel_attack'),0);
  boss.location={...west,x:core.location.x+2.2};p.location={...boss.location,z:west.z+2};
  run(114);assert.equal(boss.getProperty('warland_venue:duel_attack'),2);
  run(141);assert.deepEqual(hits,[]);
  run(169);assert.deepEqual(hits,[[20,boss]]);
  f.clear();assert.equal(system.duelTick,undefined);
});

test('Pacífico: un único contacto de combate, el escudo activo intercepta de frente y protege la armadura nativa',()=>{
  system.currentTick=0;
  const original=world.getDifficulty;world.getDifficulty=()=>'Peaceful';
  const f=fixture('fourth'),s=f.s,p=f.audience[0],hits=[];
  try{
    enterRiftWave(s,0);startRiftWave(s,0);f.step(0);
    const boss=f.members.find(m=>m.typeId===RIFT_WAVE.herald),core=f.members[0];
    boss.dimension=f.d;boss.setProperty('warland_venue:combat_ready',true);
    boss.getVelocity=()=>({x:0,y:0,z:0});boss.applyImpulse=()=>{};
    const post={x:core.location.x-2.2,y:core.location.y-2.5,z:core.location.z-3.5};
    boss.location=post;
    Object.assign(p,{typeId:'minecraft:player',id:'escudo',dimension:f.d,getGameMode:()=>'Survival',
      location:{...post,z:post.z+2},isSneaking:true,getItemCooldown:()=>0,
      getComponent:()=>({getEquipment:()=>({typeId:'minecraft:shield'})}),getViewDirection:()=>({x:0,z:-1}),
      applyDamage:(amount,source)=>{hits.push([amount,source]);return true;}});
    for(let tick=1;tick<=160;tick++){
      system.currentTick=tick;
      if(tick===90){
        boss.location={...post,x:core.location.x+2.2};
        p.location={...boss.location,z:post.z+2};p.getViewDirection=()=>({x:0,z:1});
      }
      if(tick%10===0)f.step(tick*50);
      system.duelTick();
      if(tick===62)assert.deepEqual(hits,[]);
    }
    assert.deepEqual(hits,[[20,{cause:'contact'}]]);
  }finally{
    f.clear();world.getDifficulty=original;
  }
});
