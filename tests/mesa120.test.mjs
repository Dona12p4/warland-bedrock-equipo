import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const base='packs/behavior_packs/WARLAND_BP/scripts';
const read=(f,root=base)=>fs.readFileSync(path.join(root,f+'.js'),'utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
function measure(root,n){
 const score=new Map(),props=new Map(),records=new Map(),traces=[];
 const obj={getScore:p=>score.get(p),setScore:(p,v)=>score.set(p,v)};
 let m={lists:0,ids:0,reads:0,parses:0},beta=true;
 const players=Array.from({length:n},(_,i)=>({name:'Test'+i,id:'p'+i,getDynamicProperty(k){assert.equal(k,'warland:player_id');m.ids++;return 'w'+i}}));
 const world={scoreboard:{getObjective:()=>obj},getAllPlayers:()=>{m.lists++;return players;},getDynamicProperty:k=>{if(k.startsWith('warland3:account_'))m.reads++;return props.get(k)},setDynamicProperty:(k,v)=>props.set(k,v)};
 const ctx=vm.createContext({records,world,operator:()=>false,teamFor:()=>null,isBeta:()=>beta,JSON:{stringify:JSON.stringify,parse(s){m.parses++;return JSON.parse(s)}},system:{runInterval(){}},ready:true,warn:x=>{throw Error(x)},log:(...x)=>traces.push(x)});
 for(const f of ['warland3/domain','warland3/bedrock-store','warland3/repository','warcoins-sidebar'])vm.runInContext(read(f,root),ctx,{filename:f});
 const runtime=read('warland3/runtime',root),main=read('main',root);
 const body=runtime.slice(runtime.indexOf('function createWarland3'),runtime.indexOf('    function definitions('));
 const record=main.slice(main.indexOf('function recordFor('),main.indexOf('function account('));
 vm.runInContext(record+'\n'+body+'\nreturn {ensure,repo,importScoreboard};}\nconst warland3=createWarland3({recordFor,audit:log,persistPlayer(){}});globalThis.app=warland3;',ctx);
 const last=main.match(/system\.runInterval\(\(\) => \{ if \(ready\)\s+for \(const p of world\.getAllPlayers\(\)\)\s+try \{\s+warland3\.ensure\(p\);[\s\S]*?\}, 1\);/);
 assert.ok(last);
 ctx.system.runInterval=fn=>{ctx.tick=fn};vm.runInContext(last[0],ctx);
 for(let i=0;i<n;i++){
  const id='w'+i;
  records.set(id,{id,name:players[i].name,coins:13+i,playMs:15});
  ctx.app.ensure(players[i]);ctx.updateWarcoinSidebar(records.get(id));
 }
 m={lists:0,ids:0,reads:0,parses:0};
 for(let i=0;i<100;i++)ctx.tick();
 const result={n,ticks:100,...m};
 const p=players[0],r=records.get('w0');
 score.set(p,17);ctx.tick();ctx.tick();
 assert.equal(ctx.app.repo.get(r.id).balance,17);assert.equal(traces.length,1);
 score.set(p,7);ctx.tick();ctx.tick();
 assert.equal(r.coins,7);assert.equal(traces.length,2);
 beta=false;score.set(p,900);ctx.tick();assert.equal(r.coins,7);
 beta=true;score.set(p,7);ctx.app.importScoreboard(r,2);assert.equal(r.coins,9);assert.equal(traces.length,3);
 assert.equal(score.get(p),9);ctx.tick();assert.equal(r.coins,9);
 return result;
}
test('100 ticks de cuentas activas · lecturas lineales y ajuste beta único con saldo real',()=>{
 const result=[1,6,20].map(n=>measure(base,n));
 if(process.env.MESA_ORIGINAL)console.log('Antes',JSON.stringify([1,6,20].map(n=>measure(process.env.MESA_ORIGINAL,n))));
 console.log('Candidato',JSON.stringify(result));
 for(const {n,lists,ids,reads,parses} of result){
  assert.equal(lists,100);assert.equal(ids,n*100);assert.equal(reads,n*100);assert.equal(parses,n*100);
 }
});
test('Cinco errantes, vistas parciales, aviso, cobro único, legado y siluetas',()=>{
 const props=new Map(),badges=[];
 const ctx=vm.createContext({world:{getDynamicProperty(){}},GameMode:{Survival:'s',Creative:'c',Adventure:'a'},enqueueDiscovery:(p,id)=>badges.push(id)});
 for(const f of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora','global-goals'])vm.runInContext(read(f),ctx);
 const p={id:'p',typeId:'minecraft:player',isValid:true,getGameMode:()=>'s',getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};
 const ids=['warland_meteor:geode_colossus','warland_meteor:astral_centipede','warland_venue:coastal_crab','warland_meteor:golden_owl','warland_meteor:gorilla'];
 const missing=()=>ctx.goalsPage({},p,{}, {},'wildlife').rows.slice(0,-1);
 const count=()=>ctx.goals(p,{})[0][2],n=missing().length;
 assert.match(ctx.goalsPage({},p,{},{},'wildlife').body,/Mira de frente/);
 const art=missing().map(a=>a.icon);
 assert.equal(new Set(art).size,n);
 for(const f of art)assert.ok(fs.readdirSync('packs/resource_packs').some(m=>fs.existsSync('packs/resource_packs/'+m+'/'+f+'.png')),f);
 for(const k of ids){ctx.observe(p,k);ctx.observe(p,k)}
 assert.equal(count(),0);assert.equal(badges.length,0);
 assert.equal(missing().filter(x=>x.text.includes('Visto')).length,5);
 assert.match(ctx.goalsPage({},p,{},{},'wildlife').body,/Observa su conducta/);
 props.set('warland:wildlife_1',ids[0]);assert.equal(count(),1);
 for(const k of ids)props.set('warland_venue:observed_'+k.split(':')[1],true);
 assert.equal(count(),5);assert.equal(missing().length,n-5);
 const a=ctx.createAccount('a','Test',false);
 ctx.completeGoal(a,'scout',5,100);assert.throws(()=>ctx.completeGoal(a,'scout',5,101));
 assert.equal(a.balance,5);
 props.clear();p.getGameMode=()=>'c';for(const k of ids)ctx.observe(p,k);assert.equal(props.size,0);
});

import {createHash} from 'node:crypto';
const rp='packs/resource_packs/';
function portrait(key){
 const candidates=fs.readdirSync(rp).map(m=>rp+m+'/'+key+'.png').filter(f=>fs.existsSync(f));
 assert.equal(candidates.length,1,key);
 const b=fs.readFileSync(candidates[0]);
 assert.equal(b.toString('hex',0,8),'89504e470d0a1a0a');
 return {digest:createHash('sha256').update(b).digest('hex'),size:[b.readUInt32BE(16),b.readUInt32BE(20)]};
}
test('53 ilustraciones propias, 18 paisajes 1:1 y 54 iconos bloqueados distintos',()=>{
 const h=JSON.parse(fs.readFileSync(rp+'WARLAND_UmbralLoading_RP/ui/hud_screen.json','utf8'));
 const plates=Object.entries(Object.assign({},...h.root_panel.modifications[0].value)).filter(([key])=>key.startsWith('wl_discovery_'));
 const images=new Set(),locks=new Set();
 let regions=0;
 for(const [key,b] of plates){
  const {frame,portrait:pic,headline,species}=Object.assign({},...b.controls[0].plate.controls);
  const source=portrait(pic.texture);
  assert.equal(images.has(source.digest),false,key);images.add(source.digest);
  assert.deepEqual(frame.size,portrait(frame.texture).size);assert.deepEqual(b.size,frame.size);
  if(key.startsWith('wl_discovery_atlas_')){
   ++regions;
   assert.deepEqual(pic.size,[32,32]);assert.deepEqual(pic.size,source.size);
   assert.deepEqual(pic.offset,[4,4]);
   assert.equal(pic.offset[1]*2+pic.size[1],frame.size[1]);
   for(const text of [headline,species])assert.ok(text.offset[0]>pic.offset[0]+pic.size[0]);
   const hidden=portrait(pic.texture.replace('/atlas_','/locked_atlas_'));
   assert.deepEqual(hidden.size,source.size);locks.add(hidden.digest);
  }
 }
 assert.equal(images.size,53);assert.equal(regions,18);assert.equal(locks.size,18);
 const dir='textures/ui/bitacora/';
 for(const f of fs.readdirSync(rp+'WARLAND_Cajero_RP/'+dir).filter(f=>f.startsWith('locked_mob_')&&f.endsWith('.png')))locks.add(portrait(dir+f.slice(0,-4)).digest);
 assert.equal(locks.size,54);
});
test('La minería distingue la fecha, el mundo y la herramienta y limita el aviso por persona',()=>{
 const msgs=[],ctx=vm.createContext({AMBER:'warland:ambar',ORES:['warland:veta_brasa','warland:veta_eco','warland:veta_corona'],HOME:'home',START:8,system:{currentTick:2,run:fn=>fn()}});
 vm.runInContext(read('forge-runtime').split('function wearPick')[0],ctx);
 const player={id:'a',isValid:true,onScreenDisplay:{setActionBar:x=>msgs.push(x)}};
 function dig(day,dim,tool){
  const e={player,block:{typeId:'warland:veta_eco',dimension:{id:dim}},itemStack:{typeId:tool},cancel:false};
  ctx.protectDeposit(e,()=>day);return e.cancel;
 }
 assert.equal(dig(7,'end','warland:pico_corona'),true);assert.match(msgs[0],/día 8/);
 assert.equal(dig(7,'end','warland:pico_corona'),true);assert.equal(msgs.length,1);
 ctx.system.currentTick+=25;assert.equal(dig(8,'home','warland:pico_corona'),true);assert.match(msgs[1],/Umbral/);
 ctx.system.currentTick+=25;assert.equal(dig(8,'end','warland:pico_raiz'),true);assert.match(msgs[2],/Brasa/);
 assert.equal(dig(8,'end','warland:pico_brasa'),false);assert.equal(msgs.length,3);
});

test('Aviso de logro se cierra a los 76 ticks durante combate, en ambos órdenes y paridades',()=>{
 for(const offset of [1,2])for(const combatFirst of [true,false])for(const interval of [10,12,16]){
  const system={currentTick:0},messages=[],tags=new Set(),props=new Map();
  const p={id:'p',isValid:true,hasTag:t=>tags.has(t),getGameMode:()=>1,getComponent:()=>({currentValue:20}),
   getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),playSound(){},
   onScreenDisplay:{setTitle:v=>messages.push([system.currentTick,v])}};
  const ctx=vm.createContext({system,world:{getDynamicProperty(){}},GameMode:{Survival:1}});
  for(const f of ['hud-timing','java-combat-rules','java-combat-visuals','discovery-hud'])vm.runInContext(read(f),ctx);
  const combat=ctx.createCombatVisuals(),state={s:{last:-50,lastReset:-50},weapon:{speed:1.6}};
  combat.update(p,state,true);
  ctx.enqueueDiscovery(p,'warland:impostor','Impostor');
  for(let i=0;i<250;i++){
   system.currentTick=i+offset;
   if(i>=4&&(i-4)%interval===0)state.s.last=state.s.lastReset=system.currentTick;
   if(combatFirst)combat.update(p,state,true);
   if(i%2===0)ctx.updateDiscoveries();
   if(!combatFirst)combat.update(p,state,true);
  }
  const badges=messages.filter(([,t])=>t.startsWith('WL_BADGE|'));
  assert.deepEqual(badges,[[offset,'WL_BADGE|Impostor'],[offset+76,'WL_BADGE|OFF']]);
  assert.equal(ctx.discoveryStatus('p'),undefined);
  assert(messages.some(([t,msg])=>t>offset+78&&msg.startsWith('WL_ATK|')));
  assert(!messages.some(([t,msg])=>t>=offset+75&&t<=offset+78&&msg.startsWith('WL_ATK|')));
 }
});
test('Todas las protecciones propias del cálculo coinciden con las 36 definiciones instalables',()=>{
 const ctx=vm.createContext({world:{beforeEvents:{entityHurt:{subscribe(){}}}}});
 const code=read('cave-impact','packs/behavior_packs/WARLAND_Dark_BP/scripts');
 const table=vm.runInContext(code+'\nspecial',ctx);
 const found=new Set();
 for(const pack of fs.readdirSync('packs/behavior_packs')){
  const dir=path.join('packs/behavior_packs',pack,'items');if(!fs.existsSync(dir))continue;
  for(const rel of fs.readdirSync(dir,{recursive:true}).filter(k=>k.endsWith('.json'))){
   const j=JSON.parse(fs.readFileSync(path.join(dir,rel),'utf8').replace(/^\uFEFF/,''))['minecraft:item'];
   const w=j?.components?.['minecraft:wearable'];if(!w)continue;
   const id=j.description.identifier;
   assert.equal(table.get(id),w.protection??0,id);found.add(id);
  }
 }
 assert.equal(found.size,36);assert.equal(table.size,found.size);
});
test('Pasos de las botas de Raíz · caminar, correr, saltar, ruido y conjunto de Eco',()=>{
 let callback;const triggers={},world={afterEvents:{entityHurt:{subscribe(){}},entityDie:{subscribe(){}},playerPlaceBlock:{subscribe:f=>triggers.place=f},playerBreakBlock:{subscribe:f=>triggers.break=f}}};
 const system={currentTick:0,runInterval:f=>callback=f};
 const tags=new Set(),p={id:'p',typeId:'minecraft:player',location:{x:0,y:0,z:0},getVelocity:()=>({x:.08,y:0,z:0}),getGameMode:()=>'survival',isOnGround:true,
  getProperty:()=>p.echo,getComponent:()=>({getEquipment:()=>p.boots?{typeId:'warland:botas_raiz'}:undefined}),
  addTag:t=>tags.add(t),removeTag:t=>tags.delete(t)};
 world.getDimension=id=>({id,getEntities:args=>id==='the_end'&&args.families?[p]:[]});
 const ctx=vm.createContext({world,system,registerRetaliation(){}});
 vm.runInContext(read('main','packs/behavior_packs/WARLAND_Rastreador_BP/scripts'),ctx);
 function step(soft,loud=!soft){
  system.currentTick+=2;p.location.x+=.1;callback();
  assert.equal(tags.has('wl_rastreador_soft'),soft);assert.equal(tags.has('wl_rastreador_loud'),loud);
 }
 callback();step(false);p.boots=true;step(true);p.isSprinting=true;step(false);p.isSprinting=false;
 p.isOnGround=false;step(false);p.isOnGround=true;
 triggers.break({player:p});step(true,true);p.boots=false;p.echo=true;step(true);
});
