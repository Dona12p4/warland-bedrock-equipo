import {world,system,EquipmentSlot,ItemStack,GameMode,BlockPermutation,EnchantmentTypes} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {rootAdapter} from './components/warland_bp/root-runtime.js';
import {pieces,infuse} from './components/warland_bp/root-forge.js';
import {mix,ROCK,ORE,BRAID,LEAVES,TIP,LOG,MOSS,findGrotto,up} from './components/warland_bp/root-grotto.js';
import {available} from './components/warland_bp/bitacora-guide.js';
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
system.runTimeout(async()=>{
 const checks=[],d=world.getDimension('overworld'),x=625,z=625,errors=[];
 let player,day=7,salt=7;
 const check=(label,v)=>{checks.push({label,ok:!!v});if(!v)throw Error(label)};
 const out=(passed,error)=>console.warn('[ROOT_RESULT] '+JSON.stringify({passed,error,checks,errors}));
 try{
  d.runCommand('tickingarea add circle 10008 100 10008 2 wl_raices true');
  for(let i=0;i<110&&!d.isChunkLoaded({x:10008,y:-24,z:10008});i++)await wait(1);
  const samples=[[625,625],[107,-221],[-127,245],[388,51]];
  for(let k=1;k<samples.length;k++){
   const [i,j]=samples[k];d.runCommand('tickingarea add circle '+(i*16+8)+' 58 '+(j*16+8)+' 2 wl_amber'+k+' true');
  }
  for(let i=0;i<270&&!samples.every(([i,j])=>d.isChunkLoaded({x:i*16+8,y:-24,z:j*16+8}));i++)await wait(1);
  check('loaded below zero',d.isChunkLoaded({x:10008,y:-24,z:10008}));
  let sampled=0,hits=0,reads=0,air=0,example;
  for(const [x,z] of samples)
  for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++){
   const cx=x+dx,cz=z+dz;
   if(!d.isChunkLoaded({x:16*cx+8,y:-28,z:16*cz+8}))continue;
   const walk=findGrotto(cx,cz,mix(cx,cz,2341),pos=>{reads++;const t=d.getBlock(pos).typeId;if(t==='minecraft:air')air++;return t;},()=>false);
   let s=walk.next();while(!s.done)s=walk.next();
   if(s.value.length){hits++;if(!example&&cx!==625)example={cx,cz};}sampled++;
   if(sampled%16===0)await wait(1);
  }
  check('natural rock sample '+hits+' suitable / '+sampled+' tested with '+reads+' reads, '+air+' air before rarity filter',sampled>0);
  while(mix(x,z,salt)%3!==0)salt++;
  const teams=[],init=()=>rootAdapter(d,world,teams,()=>day,it=>{for(const step of it){}},e=>errors.push(String(e)),salt);
  if(example){
   const {cx,cz}=example;
   while(mix(cx,cz,salt)%3)salt++;
   // Reproduce the sampled layout with a salt that also passes eligibility.
   for(let k=0;k<64;k++){
    const it=findGrotto(cx,cz,mix(cx,cz,salt),p=>d.getBlock(p).typeId,()=>false);
    let t=it.next();while(!t.done)t=it.next();
    if(t.value.length){
     const nat=init();
     check('natural cave day seven',!nat.request(cx,cz));
     day=8;
     check('natural cave at chunk '+cx+','+cz+' generated '+t.value.length+' cells',nat.request(cx,cz)&&t.value.every(c=>d.getBlock(c.p).typeId===c.id));
     day=7;break;
    }
    do{salt++;}while(mix(cx,cz,salt)%3);
   }
   salt=7;while(mix(x,z,salt)%3!==0)salt++;
  }
  for(let k=1;k<samples.length;k++)d.runCommand('tickingarea remove wl_amber'+k);
  const a=init();
  // Existing rock around a dry cave, all work confined to a disposable world.
  d.runCommand('fill 10000 -54 10000 10015 -6 10015 deepslate');
  d.runCommand('fill 10002 -48 10002 10013 -12 10013 air');
  check('week one untouched',!a.request(x,z)&&!a.book.done(x,z));
  const p={x:10001,y:-22,z:10004};a.place(p);
  day=8;
  check('guide unlock',['warland:botas_raiz','warland:ambar_ancestral'].every(id=>available(8).some(a=>a[0]===id)&&!available(7).some(a=>a[0]===id)));
  check('placed column on reload',init().book.edited(x,z)(p));
  check('old chunk processed',a.request(x,z)&&a.book.done(x,z)&&!errors.length);
  await wait(3);
  let ore,nodes=0,logs=0,amber=0,twig,solid=0,valid=true;
  const axes=new Set();
  for(let i=0;i<16;i++)for(let j=0;j<16;j++)for(let y=-52;y<=-8;y++){
   const b=d.getBlock({x:10000+i,y,z:10000+j});
   if(b.typeId===MOSS)valid=valid&&d.getBlock(up(b.location,-1)).typeId===LOG;
   if(b.typeId===LOG){logs++;axes.add(b.permutation.getState('pillar_axis'));}
   if(b.typeId===ORE){ore=b.location;amber++;}
   if(b.typeId===ROCK)solid++;
   if([TIP,BRAID,LEAVES,ORE].includes(b.typeId)){
    const a=d.getBlock(up(b.location)).typeId;
    valid=valid&&[LOG,BRAID].includes(a);
    if(b.typeId===TIP)twig=b.location;
    nodes++;
   }
  }
  check('original ceiling, walls and floor preserved',solid===16*16*45-12*12*37);
  check('dark oak logs '+logs+' with orientations '+[...axes],logs>=11&&axes.has('y')&&axes.size>=2);
  check('hanging roots '+nodes+', amber '+amber,valid&&amber>=2&&amber<=3&&nodes>amber);
  d.runCommand('fill 10003 150 10003 10012 150 10012 stone');
  for(const [tool,total] of [['wooden',0],['stone',0],['iron',0],['golden',0],['diamond',0],['netherite',1]]){
   d.runCommand('loot spawn 10007 152 10007 mine '+ore.x+' '+ore.y+' '+ore.z+' '+tool+'_pickaxe');
   await wait(2);
   const count=d.getEntities({type:'minecraft:item',location:{x:10007,y:152,z:10007},maxDistance:6}).map(e=>e.getComponent('minecraft:item')?.itemStack).reduce((n,s)=>n+(s?.typeId==='warland:ambar_ancestral'?s.amount:0),0);
   check(tool+' pickaxe loot '+count,count===total);
  }
  check('placed block preserved',d.getBlock(p).typeId===ROCK);
  d.getBlock(ore).setType('minecraft:air');
  check('mined vein not respawned',!init().request(x,z)&&d.getBlock(ore).isAir);
  check('tip exists',!!twig);
  d.getBlock(up(twig)).setType('minecraft:air');
  await wait(4);
  check('no floating tip after support cut',d.getBlock(twig).isAir);
  teams.push({claims:[{dimension:d.id,x:x+1,z}]});
  while(mix(x+1,z,salt)%3!==0)salt++;
  const protectedPass=init();
  check('protected claim processed',protectedPass.request(x+1,z)&&protectedPass.book.done(x+1,z));
  player=spawnSimulatedPlayer({dimension:d,x:10007.5,y:151,z:10007.5},'Raiz Prueba',GameMode.Survival);
  player.setDynamicProperty('warland:first_journey_v1','complete');player.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(19);
  const e=player.getComponent('minecraft:equippable'),bag=player.getComponent('minecraft:inventory').container;
  const sel=player.selectedSlotIndex;bag.setItem(sel,new ItemStack('warland:ambar_ancestral',6));
  for(const part of pieces){
   const [slot,name,kind]=part;
   const prev=new ItemStack('minecraft:netherite_'+name);prev.nameTag='Cuna';
   prev.getComponent('minecraft:durability').damage=17;
   prev.getComponent('minecraft:enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:2});
   e.setEquipment(slot,prev);
   const item=e.getEquipment(slot);
   const sig=JSON.stringify([item.typeId,item.nameTag,item.getLore(),17,item.getComponent('minecraft:enchantable').getEnchantments().map(e=>[e.type.id,e.level])]);
   check(kind+' day 7',!infuse(player,part,sig,7));
   check(kind+' signature',!infuse(player,part,'stale',8));
   check(kind+' day 8',infuse(player,part,sig,8));
   const after=e.getEquipment(slot);
   check(kind+' equipped',after.typeId==='warland:'+kind+'_raiz'&&after.nameTag==='Cuna'&&after.getComponent('minecraft:durability').damage===17&&after.getComponent('minecraft:enchantable').getEnchantments()[0].level===2);
  }
  check('cost six',bag.getItem(sel)===undefined);
  check('feet recognized by tracker',e.getEquipment('Feet')?.typeId==='warland:botas_raiz');
  check('no adapter errors',errors.length===0);
  out(true);
 }catch(e){out(false,String(e)+' '+e.stack);}
 finally{try{player?.disconnect();}catch{}try{d.runCommand('tickingarea remove wl_raices');}catch{}}
},42);
