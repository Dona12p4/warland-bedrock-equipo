import {world,system,GameMode,EntityDamageCause,BlockVolume,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {caveTrails} from './components/warland_dark_bp/cave-trails.js';
import {caverns,prepareCavern,isGenerated,surfaceAt} from './components/warland_dark_bp/terrain.js';
import {den} from './components/warland_dark_bp/cave-life.js';
import {localToWorld} from './components/warland_dark_bp/umbral-caverns.js';
world.afterEvents.entityDie.subscribe(e=>{if(e.deadEntity.hasTag("wl_cavern"))console.warn("[DEAD] "+e.deadEntity.typeId+" "+e.damageSource.cause)});const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail))};
system.runTimeout(async()=>{
 let p;
 const d=world.getDimension('the_end'),home=world.getDimension('overworld');
 try{
  home.runCommand('tickingarea add circle 200 92 200 1 entrant true');await wait(30);
  p=spawnSimulatedPlayer({dimension:home,x:200,y:92,z:200},'DanielGamerSC',GameMode.Creative);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(10);
  const trail=caveTrails(caverns,isGenerated);
  const eye={location:{x:8.5,y:53,z:8.5},onScreenDisplay:{setActionBar(){}}};
  let firstHint;
  for(let n=0;n<9;n++){firstHint=trail(eye,system.currentTick,true);await wait(2)}
  check('first entrance in reach',firstHint?.includes('Jardín de Esporas')&&firstHint.endsWith('-152 71 149'),firstHint);
  check('exploration did not create terrain',!caverns.saved(-19,0));
  // Travel as a spectator who already entered the Umbral, not straight
  // into a remote unloaded column during the cross-dimension adapter.
  p.setGameMode(GameMode.Spectator);await wait(5);
  p.teleport({x:8.5,y:53,z:8.5},{dimension:d});await wait(30);
  check('entered as spectator',p.getGameMode()===GameMode.Spectator&&p.dimension.id===d.id,[p.getGameMode(),p.dimension.id,p.location]);
  const target={x:-295.5,y:64,z:5.5};
  p.teleport(target);await wait(18);
  const state=()=>({where:p.location,dim:p.dimension.id,mode:p.getGameMode(),loaded:d.isChunkLoaded(target),registered:world.getDynamicProperty('wl_umbral_c3_-19_0'),near:world.getAllPlayers().some(q=>q.id===p.id)});
  const initial=state();
  check('spectator stayed near the entrance',p.dimension.id===d.id&&p.getGameMode()===GameMode.Spectator&&Math.abs(p.location.x-target.x)<4,initial);
  // No probe tickets or direct generation calls. The spectator must now
  // make the visit possible even without a rendering client.
  for(let n=0;n<60&&!isGenerated(-19,0);n++)await wait(5);
  const nearest=caverns.saved(-19,0);
  check('normal streaming in spectator',nearest?.kind==='pool'&&isGenerated(-19,0),{initial,final:state(),nearest});
  check('entry step',d.getBlock({x:-296,y:56,z:5}).isSolid&&d.getBlock({x:-296,y:57,z:5}).isAir);
  const sparks=[];
  p.addEffect('night_vision',640,{amplifier:0,showParticles:false});await wait(24);
  check('vanilla night vision persists in Umbral',p.getEffect('night_vision')?.duration>550,p.getEffect('night_vision')?.duration);
  trail({location:p.location,spawnParticle(id,at){sparks.push(id);p.spawnParticle(id,at)}},system.currentTick,false);
  check('private entrance trail',sparks.length===4&&sparks.every(id=>id==='warland:chispa'),sparks);

  p.teleport({x:200,y:92,z:200},{dimension:home});p.setGameMode(GameMode.Creative);await wait(30);
  const tracking={},strikes={},pre={};
  world.beforeEvents.entityHurt.subscribe(e=>{if(e.hurtEntity.id===p.id){const id=e.damageSource.damagingEntity?.typeId+'_'+e.cancel;pre[id]=(pre[id]||0)+1}});
  world.afterEvents.entityHurt.subscribe(e=>{if(e.hurtEntity.id===p.id){const id=e.damageSource.damagingEntity?.typeId;strikes[id]=(strikes[id]||0)+e.damage}});
  home.runCommand('difficulty normal');home.runCommand('gamerule naturalregeneration false');

  const observed=new Set();
  for(const [habitat,tests] of [['garden',{pescador:8,candil:3,mordebrote:1}],['opal',{cascajo:3,sierpe:1,regente:2}],['pool',{voltaica:1}]]){
   const place=await prepareCavern({x:7210,z:-6800},habitat);
   const s=caverns.saved(Math.floor(place.location.x/16),Math.floor(place.location.z/16));
   check(habitat+' v3',s?.version===3&&s.kind===habitat,s);
   d.runCommand('tickingarea add '+s.x+' 64 '+s.z+' '+(s.x+143)+' 64 '+(s.z+143)+' cave_test true');
   await wait(44);
   let beacons=0;
   for(const v of [3,11]){
    const point=localToWorld(s,5,v),{solid,floor}=surfaceAt(point.x,point.z);
    if(!solid&&d.getBlock({...point,y:floor+(v===3?12:9)}).typeId==='warland:umbral_'+({garden:'sombrilla',pool:'lagrima',opal:'sombrilla'}[habitat]))beacons++;
    else if(habitat==='opal'&&d.getBlock({...point,y:floor+(v===3?12:9)}).typeId==='warland:nacar_drusa')beacons++;
   }
   check('entrance landmark '+habitat,s.spire&&beacons>0,beacons);
   const volume=new BlockVolume({x:s.x,y:0,z:s.z},{x:s.x+143,y:0,z:s.z+143});
   const all=Array.from(d.getBlocks(volume,{includeTypes:['minecraft:bedrock']}).getBlockLocationIterator()).length;
   check(habitat+' bedrock at y0',all===20736,all);
   const types={},obstacles={};let count=0;
   for(let i=0;i<144;i++){
    for(let j=0;j<144;j++){
     const pos=localToWorld(s,i,j),a=caverns.column(s,pos.x,pos.z);if(!a)continue;
     for(let y=a.floor-1;y<=a.ceiling;y++){const k=d.getBlock({...pos,y}).typeId;types[k]=(types[k]||0)+1}
     if(a.core)for(let h=1;h<=3;h++){const b=d.getBlock({...pos,y:a.floor+h});if(!b.isAir){count++;obstacles[b.typeId]=(obstacles[b.typeId]||0)+1;break}}
    }
    if(i%4===0)await wait(1);
   }
   check(habitat+' exclusive',!!types['warland:umbral_fulgurita']===(habitat==='pool')&&!!types['warland:nacar_drusa']===(habitat==='opal')&&!!types['warland:umbral_resina']===(habitat==='garden'),types);
   check(habitat+' headroom',count===0,{count,obstacles});
   const center=k=>({...den(s,k),y:s.y+1.1});
   const first=Object.keys(tests)[0];
   p.teleport(center(first),{dimension:d});await wait(56);
   check('safe entry '+first,Math.hypot(p.location.x-center(first).x,p.location.y-center(first).y,p.location.z-center(first).z)<3,p.location);
   const spawned=d.getEntities({families:['cave_fauna'],location:center(first),maxDistance:36});
   check('family groups '+habitat,spawned.length>Object.keys(tests).length,spawned.length);
   for(const m of spawned){observed.add(m.typeId);check(m.typeId+' valid',m.isValid&&Number.isInteger(m.getProperty('warland:maniobra')))}
   for(const [k,pose] of Object.entries(tests)){
   let m=d.getEntities({type:'warland:'+k,location:center(k),maxDistance:12}).sort((a,b)=>Math.hypot(a.location.x-center(k).x,a.location.z-center(k).z)-Math.hypot(b.location.x-center(k).x,b.location.z-center(k).z))[0];if(!m)throw Error('missing '+k+' '+JSON.stringify(d.getEntities({families:['cave_fauna']}).map(e=>[e.typeId,e.location])));
   const b=m.location;
   if(k==='pescador'){
    p.teleport({...center(k),x:b.x-5.6},{dimension:d});p.setGameMode(GameMode.Survival);
    p.addEffect('resistance',48,{amplifier:4,showParticles:false});await wait(30);
    check('hidden until close pass',m.getProperty('warland:maniobra')===4&&Math.hypot(b.x-m.location.x,b.z-m.location.z)<.1,m.location);
   }
   const loc=k==='pescador'?{...center(k),x:center(k).x-2.75}:k==='regente'?{...center(k),z:center(k).z+3.4}:k==='voltaica'?{...b,y:s.y+.1}:{...b,y:s.y+1.05,z:b.z+1.1};
   p.teleport(loc,{dimension:d});p.setGameMode(GameMode.Survival);p.addEffect('resistance',340,{amplifier:0,showParticles:false});
   p.getComponent('health').resetToMaxValue();
   if(k==='mordebrote'){
    await wait(18);
    check('flower stays disguised until mining',m.getProperty('warland:maniobra')===3,m.getProperty('warland:maniobra'));
    const pos={x:Math.floor(loc.x+1),y:Math.floor(loc.y),z:Math.floor(loc.z)};
    const ore=d.getBlock(pos);ore.setType('warland:umbral_resina');
    p.getComponent('inventory').container.setItem(p.selectedSlotIndex,new ItemStack('minecraft:netherite_pickaxe',1));
    p.lookAtBlock(pos);await wait(4);p.breakBlock(pos);
    for(let i=0;i<80&&m.getProperty('warland:maniobra')===3;i++)await wait(1);
    p.stopBreakingBlock();
    check('flower wakes to real mining',m.getProperty('warland:maniobra')!==3,{ore:ore.typeId,pos});
   }
   if(['candil','cascajo','regente'].includes(k))m.applyDamage(1,{damagingEntity:p,cause:EntityDamageCause.entityAttack});
   const poses=new Set();let minimum=20;
   for(let i=0;i<(k==='regente'?292:84);i+=4){minimum=Math.min(minimum,p.getComponent('health').currentValue);if(minimum<11)p.getComponent('health').resetToMaxValue(); poses.add(m.getProperty('warland:maniobra'));await wait(4)}
   if(k==='pescador'){
    const pose=()=>m.getProperty('warland:maniobra');
    check('roar leap grip',[6,7,8].every(q=>poses.has(q)),[...poses]);
    check('head lock',Math.abs(m.location.y-p.getHeadLocation().y)<.55,m.location);
    const hp=m.getComponent('health'),before=hp.currentValue;
    const tap=()=>p.attackEntity(m);
    p.attackEntity(m);await wait(15);
    check('player hit counts once',hp.currentValue===before-.5,[before,hp.currentValue]);
    for(let j=1;j<19;j++){p.getComponent('health').resetToMaxValue();tap();await wait(15)}
    check('nineteen not enough',pose()===8&&hp.currentValue===before-9.5,[before,hp.currentValue,pose()]);
    tap();await wait(5);
    check('twenty frees',pose()!==8&&hp.currentValue===before-10,[hp.currentValue,pose()]);
    p.setGameMode(GameMode.Creative);
    const path=new Set(),release=m.location,home=b;let prev=m.location,delta=0,run=0;
    for(let n=0;n<330;n++){
     const phase=pose(),at=m.location;path.add(phase);
     delta=Math.max(delta,Math.hypot(prev.x-at.x,prev.y-at.y,prev.z-at.z));
     if(phase===10&&d.getBlock({...at,y:at.y-.18})?.isSolid)run++;
     prev=at;if(phase===4)break;await wait(1);
    }
    check('detach, scuttle, climb, hang',[9,10,11,4].every(q=>path.has(q))&&run>=20&&delta<.84,{path:[...path],release,home,run,delta,final:m.location});
    check('back on branch',pose()===4,pose());
   }
   if(k==='regente'){
    check('boss health',m.getComponent('health').effectiveMax===300);
    const countWings=()=>{
     const bag=p.getComponent('inventory').container;
     let n=0;for(let i=0;i<bag.size;i++){const t=bag.getItem(i);if(t?.typeId==='warland:ala_nacar')n+=t.amount;}return n;
    };
    const wings=countWings();
    check('stays airborne',![0,1,2,3].includes(m.getProperty('warland:maniobra')),m.getProperty('warland:maniobra'));
    p.getComponent('health').resetToMaxValue();
    m.applyDamage(700,{damagingEntity:p,cause:EntityDamageCause.entityAttack});await wait(8);
    check('exactly one wing for regente participant',countWings()===wings+1,{wings,now:countWings()});
   }
   p.setGameMode(GameMode.Creative);await wait(10);
   tracking[k]=[...poses];
   check('action '+k,k==='regente'?[4,5,6].every(n=>poses.has(n)):poses.has(pose),{tracking,strikes,pre,minimum,hp:p.getComponent('health').currentValue,pos:p.location,b});
  }
   p.teleport({x:200,y:92,z:200},{dimension:home});await wait(30);
   d.runCommand('tickingarea remove cave_test');
  }
  check('all spawned',observed.size===7,[...observed]);
  for(const n of ['regente','sierpe','pescador','mordebrote','voltaica','cascajo'])check('damage '+n,strikes['warland:'+n]>0,strikes);
  check('Candil deals pollen damage after a direct hit',strikes['warland:candil']>0,strikes);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect()}catch{}for(const [dim,name] of [[d,'cave_test'],[home,'entrant']])try{dim.runCommand('tickingarea remove '+name)}catch{}}
},120);
