// WARLAND_FORGE_PROBE=1, --menu-probe, in a disposable laboratory world only.
import {world,system,ItemStack,GameMode,BlockVolume,EnchantmentTypes} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {veinAdapter} from './components/warland_bp/forge-runtime.js';
import {mix} from './components/warland_bp/root-grotto.js';
import {ledger} from './components/warland_bp/root-veins.js';
import {oreTerrain,prepareCavern,caverns,ensureChunk,biomeAt,surfaceAt} from './components/warland_dark_bp/terrain.js';
import {localToWorld} from './components/warland_dark_bp/umbral-caverns.js';
import {pieces,infuse} from './components/warland_bp/root-forge.js';
import {ORES} from './components/warland_bp/forge-veins.js';
import {metals,armourMetals,guideMetals} from './components/warland_bp/forge-metals.js';
import {available} from './components/warland_bp/bitacora-guide.js';
import {currentDay,manualDay,timelineStatus,requestTimelineAdvance} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {crystalReady} from './components/warland_lobby_bp/lobby-crystal.js';
import {rootDay} from './components/warland_bp/main.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
system.runTimeout(async()=>{
 const checks=[],d=world.getDimension('overworld'),errors=[];
 let player,day=7,salt=1;
 const check=(name,v)=>{checks.push({name,passed:!!v});if(!v)throw Error(name)};
 const net=world.getDimension('nether'),dark=world.getDimension('the_end');
 const init=dim=>veinAdapter(dim,oreTerrain,world,()=>day,it=>{for(const step of it){}},e=>{errors.push(String(e));throw e},salt);
 const chunk=n=>Math.floor(n/16);
 const scan=(dim,x,z,l,h)=>[...dim.getBlocks(new BlockVolume({x:x*16,y:l,z:z*16},{x:x*16+15,y:h,z:z*16+15}),{includeTypes:ORES}).getBlockLocationIterator()].map(({x,y,z})=>({x,y,z}));
 async function pin(dim,cx,cz,name){
  dim.runCommand('tickingarea add circle '+(cx*16+8)+' 64 '+(cz*16+8)+' 2 '+name+' true');
  for(let i=0;i<200&&!dim.isChunkLoaded({x:cx*16+8,y:60,z:cz*16+8});i++)await wait(1);
  await wait(22);
 }
 function cycle(dim,ore,cells){
  const [p,q]=cells,cx=chunk(p.x),cz=chunk(p.z);
  dim.getBlock(p).setType('minecraft:air');
  // Exercise reload with a mined block even without an event (e.g. explosion).
  day=7;
  for(const t of [p,q])init(dim).request(chunk(t.x),chunk(t.z));
  check(ore+' hidden after rewind',dim.getBlock(q).typeId!==ore&&dim.getBlock(p).isAir);
  day=8;
  for(const t of [p,q])init(dim).request(chunk(t.x),chunk(t.z));
  check(ore+' after restart',dim.getBlock(q).typeId===ore&&dim.getBlock(p).isAir);
  check(ore+' idempotent',!init(dim).request(cx,cz));
 }
 try{
  await pin(d,625,625,'wl_forja');
  check('forge cards on day 8',guideMetals.length>30&&guideMetals.every(([id])=>available(8).some(a=>a[0]===id)&&!available(7).some(a=>a[0]===id)));
  const old=ledger({getDynamicProperty:k=>world.getDynamicProperty(k.replace('warland:raiz','warland:forja')),setDynamicProperty:(k,v)=>world.setDynamicProperty(k.replace('warland:raiz','warland:forja'),v)});
  const legacy={x:10005,y:-40,z:10006};
  old.close(625,625);
  d.getBlock(legacy).setType(ORES[2]);
  check('only previous ledger in overworld',init(d).request(625,625)&&d.getBlock(legacy).typeId==='minecraft:deepslate'&&!init(d).request(625,625));
  await pin(net,812,812,'wl_brasa');
  const N=812*16;
  net.runCommand('fill '+N+' 15 '+N+' '+(N+15)+' 96 '+(N+15)+' netherrack');
  while(mix(812,812,salt^0x6c243e25)%3!==0)salt++;
  const hot=init(net);
  check('Nether week 1',!hot.request(812,812)&&scan(net,812,812,15,96).length===0);
  const safe={x:N+4,y:55,z:N+6};hot.place(safe);
  check('edit stored',init(net).book.edited(812,812)(safe));
  day=8;check('Nether week 2',hot.request(812,812));
  const brasa=scan(net,812,812,15,96);
  check('Brasa in netherrack '+brasa.length,brasa.length>=2&&brasa.length<=4&&brasa.every(p=>net.getBlock(p).typeId===ORES[0]&&(p.x!==safe.x||p.z!==safe.z)));
  cycle(net,ORES[0],brasa);
  net.runCommand('tickingarea remove wl_brasa');
  day=7;
  const spot=await prepareCavern({x:6100,z:-7510});
  const site=caverns.saved(chunk(spot.location.x),chunk(spot.location.z));
  const cx=site.x/16,cz=site.z/16;
  await pin(dark,cx+1,cz+1,'wl_cavtest');
  const here=(u,v)=>localToWorld(site,u,v);
  const path=[];
  for(let u=5;u<=36;u++)path.push(here(u,7));
  const line=([a,b],[x,z])=>{
   const n=Math.max(Math.abs(a-x),Math.abs(b-z));
   for(let i=1;i<=n;i++)path.push(here(Math.round(a+(x-a)*i/n),Math.round(b+(z-b)*i/n)));
  };
  line([36,7],site.first);line(site.first,site.vault);line(site.vault,site.last);line(site.last,site.first);
  let prev=site.top;
  for(const {x,z} of path){
   const s=caverns.column(site,x,z),y=s.floor;
   if(Math.abs(y-prev)>1||dark.getBlock({x,y,z}).isAir||![1,2,3].every(dy=>dark.getBlock({x,y:y+dy,z}).isAir))throw Error('path '+[x,y,z,prev]);
   prev=y;
  }
  check('walkable loop '+path.length+' sampled positions '+[site.x,site.z,site.top,site.y],site.y>=24);
  const pockets=[],cols=[];
  for(let x=cx;x<cx+3;x++)for(let z=cz;z<cz+3;z++){
   pockets.push(...oreTerrain.pockets(x,z));cols.push([x,z]);
   if(init(dark).request(x,z))throw Error('early ore');
  }
  check('six ordinary rocks week 1',pockets.length===6&&pockets.every(p=>!ORES.includes(dark.getBlock(p).typeId)));
  day=8;
  for(const [x,z] of cols)init(dark).request(x,z);
  check('two veins in vault',pockets.every(p=>caverns.column(site,p.x,p.z).kind==='opal'&&dark.getBlock(p).typeId===ORES[2]));
  for(const [x,z] of cols){
   const ores=scan(dark,x,z,22,114);
   check('cave exclusivity '+x+','+z,ores.every(p=>dark.getBlock(p).typeId===ORES[2]?caverns.column(site,p.x,p.z)?.kind==='opal':oreTerrain.silent(p.x,p.z)&&dark.getBlock(p).typeId===ORES[1]));
  }
  cycle(dark,ORES[2],pockets);
  dark.runCommand('tickingarea remove wl_cavtest');
  let sx,sz;
  outer:for(let x=712;x<800;x+=3)for(let z=630;z<704;z+=3){
   if([[1,1],[14,1],[1,14],[14,14],[8,8]].every(([a,b])=>biomeAt(x*16+a,z*16+b).id==='silent'&&!surfaceAt(x*16+a,z*16+b).solid)){
    sx=x;sz=z;break outer;
   }
  }
  check('silent region',sx!==undefined);
  await pin(dark,sx,sz,'wl_siltest');
  await ensureChunk(sx,sz);
  salt=1;while(mix(sx,sz,salt^0x6c243e25)%3===0)salt++;
  day=7;
  check('silent week 1',!init(dark).request(sx,sz)&&scan(dark,sx,sz,22,114).length===0);
  day=8;
  check('silent week 2',init(dark).request(sx,sz));
  const eco=scan(dark,sx,sz,22,114).filter(p=>dark.getBlock(p).typeId===ORES[1]);
  check('Eco on silent floor '+eco.length,eco.length>=2&&eco.every(p=>oreTerrain.silent(p.x,p.z)&&surfaceAt(p.x,p.z).floor===p.y));
  cycle(dark,ORES[1],eco);
  dark.runCommand('tickingarea remove wl_siltest');
  d.runCommand('fill 10003 150 10003 10012 150 10012 stone');
  d.runCommand('setblock 10004 151 10004 blast_furnace');
  await wait(2);
  const smelter=()=>d.getBlock({x:10004,y:151,z:10004}).getComponent('minecraft:inventory').container;
  smelter().setItem(0,new ItemStack('warland:brasa_en_bruto'));
  smelter().setItem(1,new ItemStack('minecraft:coal'));
  for(const [j,m] of metals.entries()){
   const ore={x:10005,y:151,z:10006};
   d.getBlock(ore).setType(ORES[j]);
   for(const [tool,total] of [['wooden',0],['stone',0],['iron',0],['golden',0],['diamond',0],['netherite',1]]){
    d.runCommand('loot spawn 10007 152 10007 mine '+ore.x+' '+ore.y+' '+ore.z+' '+tool+'_pickaxe');
    await wait(2);
    const n=d.getEntities({type:'minecraft:item',location:{x:10007,y:152,z:10007},maxDistance:6}).map(e=>e.getComponent('minecraft:item')?.itemStack).reduce((n,s)=>n+(s?.typeId==='warland:'+m.ore?s.amount:0),0);
    check(m.id+' '+tool+' loot '+n,n===total);
   }
   d.getBlock(ore).setType('minecraft:air');

  }
  player=spawnSimulatedPlayer({dimension:d,x:10007.5,y:151,z:10007.5},'Forja Prueba',GameMode.Survival);
  player.setDynamicProperty('warland:first_journey_v1','complete');player.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(24);
  const e=player.getComponent('minecraft:equippable'),bag=player.getComponent('minecraft:inventory').container;
  const sel=player.selectedSlotIndex;
  for(const m of [...armourMetals,{id:'raiz',head:'capucha',material:'ambar_ancestral'}]){
   const mat='warland:'+m.material;
   bag.setItem(sel,new ItemStack(mat,6));
   for(const part of pieces){
    const [slot,name,kind]=part,prev=new ItemStack('minecraft:netherite_'+name);
    prev.nameTag='Cuna';prev.setLore(['Prueba']);
    prev.getComponent('minecraft:durability').damage=17;
    prev.getComponent('minecraft:enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:2});
    e.setEquipment(slot,prev);
    const item=e.getEquipment(slot);
    const sig=JSON.stringify([item.typeId,item.nameTag,item.getLore(),17,item.getComponent('minecraft:enchantable').getEnchantments().map(e=>[e.type.id,e.level])]);
    const id='warland:'+(kind==='capucha'?m.head:kind)+'_'+m.id;
    check(id+' day 7',!infuse(player,part,sig,7,mat));
    check(id+' signature',!infuse(player,part,'stale',8,mat));
    check(id+' switch',!infuse(player,part,sig,8,m.id==='eco'?'warland:sello_corona':'warland:prisma_eco'));
    check(id+' day 8',infuse(player,part,sig,8,mat));
    const after=e.getEquipment(slot);
    check(id+' equipped',after.typeId===id&&after.nameTag==='Cuna'&&after.getLore()[0]==='Prueba'&&after.getComponent('minecraft:durability').damage===17&&after.getComponent('minecraft:enchantable').getEnchantments()[0].level===2);
   }
   check('cost six '+m.id,bag.getItem(sel)===undefined);
  }
  for(let i=0;i<70&&!smelter().getItem(2);i++)await wait(2);
  check('blast furnace produces a single ingot',smelter().getItem(2)?.typeId==='warland:lingote_brasa'&&smelter().getItem(2)?.amount===1);
  // Real timeline + real player + production interval, independent of the adapter calls.
  d.runCommand('tickingarea add circle 1240 72 -1368 3 wl_ore_lobby true');
  const until=async(fn,ticks)=>{for(let i=0;i<ticks;i+=5){if(fn())return true;await wait(5);}return false;};
  check('timeline online',await until(()=>crystalReady(currentDay()),650));
  const op={name:'DanielGamerSC',nameTag:'Prueba',dimension:d,location:{x:1240,y:72,z:-1368}};
  // A new lab generates all 56 lobby chunks during the first transition.
  // Keep every production tick and check; the later moves reuse loaded terrain.
  const goto=async n=>{
   const firstLoad=timelineStatus().day===1;
   if(manualDay()!==n)requestTimelineAdvance(op,n,currentDay());
   const pass=await until(()=>{const s=timelineStatus();if(s.job?.error)throw Error(s.job.error);return !s.job&&rootDay()===n&&crystalReady(n)},firstLoad ? 8800 : 5300);
   if(!pass)throw Error('timeline '+JSON.stringify(timelineStatus())+' effective '+rootDay());
   check('effective day '+n,pass);
  };
  await goto(7);
  const key='warland:forja_salt_v2';
  if(world.getDynamicProperty(key)===undefined)world.setDynamicProperty(key,151);
  const liveSalt=world.getDynamicProperty(key);
  let ix=901;
  while(mix(ix,901,liveSalt^0x6c243e25)%3!==0)ix++;
  await pin(net,ix,901,'wl_ore_live');
  const ux=ix*16,uz=901*16;
  net.runCommand('fill '+ux+' 15 '+uz+' '+(ux+15)+' 96 '+(uz+15)+' netherrack');
  net.runCommand('fill '+(ux+5)+' 98 '+(uz+5)+' '+(ux+11)+' 103 '+(uz+11)+' air');
  net.runCommand('fill '+(ux+5)+' 97 '+(uz+5)+' '+(ux+11)+' 97 '+(uz+11)+' stone');
  player.setGameMode(GameMode.Creative);
  player.teleport({x:ux+8.5,y:98,z:uz+8.5},{dimension:net});
  // Crossing dimensions can unload the volume while the player changes dimension.
  // Only read an entirely loaded volume. Never treat missing blocks as hidden ore.
  const live=()=>scan(net,ix,901,15,96);
  const ready=()=>{
   if(!player.isValid||player.dimension.id!==net.id||!net.isChunkLoaded({x:ux+8,y:64,z:uz+8}))return false;
   try{live();return true}catch(e){if(!String(e).includes('unloaded chunk'))throw e;return false}
  };
  await wait(30);
  check('Nether ore test volume loaded',await until(ready,360));
  check('visitor before unlocking',player.dimension.id===net.id&&!live().length);
  await goto(8);
  check('automatic spawn beside stationary visitor',await until(()=>live().length>=2,135));
  const locs=live();
  await goto(7);
  check('automatic concealment',await until(()=>!live().length,135)&&locs.every(p=>net.getBlock(p).typeId==='minecraft:netherrack'));
  player.teleport({x:10007.5,y:151,z:10007.5},{dimension:d});await wait(2);
  check('no adapter errors',errors.length===0);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e)+' '+e.stack,checks,errors}));}
 finally{for(const [dim,area]of [[net,'wl_ore_live'],[d,'wl_ore_lobby'],[net,'wl_brasa'],[dark,'wl_cavtest'],[dark,'wl_siltest']])try{dim.runCommand('tickingarea remove '+area);}catch{}try{player?.disconnect();}catch{}try{d.runCommand('tickingarea remove wl_forja');}catch{}}
},135);
