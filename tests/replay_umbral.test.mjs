import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root=new URL('../packs/behavior_packs/',import.meta.url);
const source=(pack,file)=>readFileSync(new URL(pack+'/scripts/'+file+'.js',root),'utf8');
const moduleFrom=async file=>import('data:text/javascript;base64,'+Buffer.from(source('WARLAND_Dark_BP',file)).toString('base64'));
const {createUmbralMusicController,AMBIENT_OWNED}=await moduleFrom('umbral-music-controller');
const {musicConfig:cfg}=await moduleFrom('umbral-music-config');
function player(id){
 const props=new Map(),tags=new Set(),commands=[],sounds=[];
 return {id,name:'User '+id,isValid:true,dimension:{id:'minecraft:the_end'},health:20,tags,commands,sounds,
  getDynamicProperty:key=>props.get(key),setDynamicProperty:(key,val)=>props.set(key,val),
  getComponent(){return {currentValue:this.health}},hasTag:tag=>tags.has(tag),
  runCommand(cmd){commands.push(cmd)},
  playSound(name,opts){
   assert.equal(name,cfg.track);assert.equal(opts.loopCount,-1);
   const handle={id:id+'-'+sounds.length,stopped:false,stop(){this.stopped=true}};
   sounds.push(handle);return handle;
  }
 };
}
function listeners(){
 let tick=0;
 const a=player('a'),b=player('b');
 const audio=createUmbralMusicController(cfg,()=>tick,p=>p.loading);
 const step=t=>{tick+=t;for(const p of [a,b])audio.update(p)};
 return {a,b,step,audio};
}
test('fast host and delayed visitor start separately and loop once',()=>{
 const {a,b,step,audio}=listeners();b.loading=true;
 step(0);step(cfg.settleTicks);
 assert.equal(a.sounds.length,1);assert.equal(b.sounds.length,0);
 step(200);b.loading=false;step(cfg.settleTicks-1);assert.equal(b.sounds.length,0);step(1);
 assert.equal(b.sounds.length,1);step(25000);assert.equal(a.sounds.length,1);assert.equal(b.sounds.length,1);
 assert.equal(audio.restart(b),true);assert(b.sounds[0].stopped);assert(!a.sounds[0].stopped);
 assert.equal(b.sounds.length,2);assert.deepEqual(a.commands,[]);
});
test('rapid exit cancels start, death stops, rejoin cleans only stale local stream',()=>{
 const {a,b,step,audio}=listeners();
 step(0);b.dimension.id='minecraft:overworld';step(cfg.settleTicks);
 assert(!audio.restart(b));assert.equal(b.sounds.length,0);
 a.health=0;step(1);assert(a.sounds[0].stopped);assert(!audio.has(a.id));
 a.health=20;audio.update(a,true);step(cfg.settleTicks);assert(audio.has(a.id));
 audio.forget(a.id);assert.equal(a.getDynamicProperty(AMBIENT_OWNED),true);
 audio.update(a,true);step(cfg.settleTicks);
 assert.deepEqual(a.commands,['stopsound @s '+cfg.track]);assert.deepEqual(b.commands,[]);
 assert.equal(a.sounds.length,3);
});
test('a failed start never suppresses the next 20 minutes',()=>{
 for(const failure of ['throw','empty','invalid']){
  const {a,b,step,audio}=listeners(),play=b.playSound;
  b.playSound=()=>{if(failure==='throw')throw Error('busy');if(failure==='invalid')return {isValid:false}};
  step(0);
  if(failure==='throw')assert.throws(()=>step(cfg.settleTicks),/busy/);else step(cfg.settleTicks);
  assert(!audio.has(b.id));assert(!b.getDynamicProperty(AMBIENT_OWNED));b.playSound=play;
  step(cfg.retryTicks-1);assert(!audio.has(b.id));step(1);assert(audio.has(b.id));
  assert.equal(a.sounds.length,1);assert.equal(b.sounds.length,1);
 }
});
function fixture(){
 const a=player('a'),b=player('b'),players=[a,b],calls=[];
 const ctx=vm.createContext({originReturnState:()=>1,world:{getAllPlayers:()=>players,afterEvents:{playerLeave:{subscribe(){}},playerSpawn:{subscribe(){}}}},
  registerPastFilmRecovery(){},system:{runInterval(){}},InputPermissionCategory:{},PAST:{filmTag:'film'},
  requireAccess(p){if(!p.isValid||!p.admin)throw Error('denied')},pastDebug:()=>({film:null}),releaseRoom(){},restoreLoading(){},
  async startPastFilm(p,first){calls.push([p.id,first]);return true}
 });
 for(const file of ['first-journey','past-admin-menu'])
  vm.runInContext(source('WARLAND_BP',file).replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,''),ctx);
 a.admin=true;
 const key='warland:first_journey_v1';
 for(const p of players)p.setDynamicProperty(key,'complete');
 const pick=confirm=>ctx.journeyPlayers(a,confirm).rows.find(row=>row.text===b.name);
 return {ctx,a,b,players,calls,key,pick};
}
test('confirmation uses the selected account even if the roster is reordered',async()=>{
 const {ctx,a,b,players,calls,key,pick}=fixture();
 assert.throws(()=>ctx.journeyPlayers(b),/denied/);
 await pick(()=>{}).run();assert.equal(calls.length,0);
 a.sendMessage=()=>{};
 await pick((text,confirm)=>{assert(text.includes(b.name));players.reverse();return confirm()}).run();
 assert.deepEqual(calls,[[b.id,true]]);assert.equal(a.getDynamicProperty(key),'complete');assert.equal(b.getDynamicProperty(key),'film');
});
test('stale player, revoked access, active scene and death are guarded',async()=>{
 for(const change of ['left','revoked','scene','dead','cinema']){
  const {ctx,a,b,players,calls,key,pick}=fixture();
  const row=pick((text,confirm)=>{
   if(change==='left')players[1]={...b,id:'other'};
   if(change==='revoked')a.admin=false;
   if(change==='scene')ctx.pastDebug=()=>({film:{playing:true}});
   if(change==='dead')b.health=0;
   if(change==='cinema')b.tags.add('warland_lobby_cinematic');
   return confirm();
  });
  await assert.rejects(row.run(),/conectado|denied|en curso|reaparición/);assert.deepEqual(calls,[]);assert.equal(b.getDynamicProperty(key),'complete');
 }
});
test('failed preparation restores only the previous checkpoint and releases the lock',async()=>{
 const {ctx,a,b,key}=fixture();
 for(const previous of [undefined,'guide','complete']){
  b.setDynamicProperty(key,previous);ctx.startPastFilm=async()=>false;
  await assert.rejects(ctx.restartFirstJourney(a,b.id,b.name),/No se pudo/);assert.equal(b.getDynamicProperty(key),previous);
 }
 let release;
 ctx.startPastFilm=()=>new Promise(resolve=>{release=resolve});
 const first=ctx.restartFirstJourney(a,b.id,b.name);
 await assert.rejects(ctx.restartFirstJourney(a,b.id,b.name),/en curso/);
 release(true);await first;
});

test('after the welcome round, a new connection replays only the named account, never a display name or a load sweep',()=>{
 for(const previous of [undefined,'guide','complete','film']){
  const {ctx,a,b,key}=fixture();
  ctx.world.getDynamicProperty=k=>k==='warland:beta_fresh_start_v1';
  ctx.system.currentTick=20;
  let fades=0;a.camera={fade(){fades++}};
  for(const p of [a,b])p.setDynamicProperty('warland:welcome_hud_107',true);
  a.name='HaTsUdEmIkU';b.name='DanielGamerSC';b.nameTag='Hatsudemiku';
  a.setDynamicProperty('warland:lobby_arrived_v1',true);
  assert.equal(ctx.requestFirstJourney(a),false);
  assert.equal(ctx.requestFirstJourney(b,true),false);
  a.setDynamicProperty(key,previous);
  assert.equal(ctx.requestFirstJourney(a,true),true);
  assert.equal(ctx.requestFirstJourney(a,true),true);
  assert.equal(a.getDynamicProperty(key),previous===undefined?undefined:'film');
  assert.equal(b.getDynamicProperty(key),'complete');
  assert.equal(a.getDynamicProperty('warland:lobby_arrived_v1'),true);
  assert.equal(fades,1);
 }
});
test('ordinary respawn, world startup and dimension changes do not force the personal replay',()=>{
 const code=source('WARLAND_Lobby_BP','main');
 const callbacks={},calls=[];
 const ctx=vm.createContext({cfg:{},world:{getDynamicProperty:()=>true,
  afterEvents:{playerSpawn:{subscribe(f){callbacks.spawn=f}}}},system:{run:f=>f()},
  observeArrivalSpawn(){},firstJourney:(p,login)=>{calls.push([p.id,login]);return true},
  firstArrivalDecision:()=> 'keep'});
 vm.runInContext(code.slice(code.indexOf('export function arrive('),code.indexOf('export async function showGifts')).replace('export ','')+
  code.slice(code.indexOf('world.afterEvents.playerSpawn.subscribe('),code.indexOf('world.afterEvents.playerLeave.subscribe(')),ctx);
 const p=player('guest');
 callbacks.spawn({player:p,initialSpawn:false});
 assert.deepEqual(calls,[]);
 ctx.arrive(p,true);
 callbacks.spawn({player:p,initialSpawn:true});
 assert.deepEqual(calls,[['guest',false],['guest',true]]);
 assert(!code.includes('playerDimensionChange.subscribe'));
});

test('guide reentry only rescues those stranded in the old gated sectors',async()=>{
 const {ctx,a,b,key}=fixture();
 const entered=[];
 ctx.inPast=()=>true;
 ctx.away=p=>p===a;
 ctx.enterPast=async(...args)=>{entered.push(args);return true};
 for(const p of [a,b]){
  p.setDynamicProperty(key,'guide');
  await ctx.advance({p});
 }
 assert.deepEqual(entered,[[a,false,true,true]]);
 assert.equal(a.getDynamicProperty(key),'guide');
 assert.equal(b.getDynamicProperty(key),'guide');
});
test('a returning player gets exactly one journal without overwriting a newly occupied slot',()=>{
 const p=player('visitor'),slots=Array(36).fill(undefined);
 const inventory={size:slots.length,getItem:i=>slots[i],setItem:(i,item)=>slots[i]=item};
 p.getComponent=()=>({container:inventory});
 const data=source('WARLAND_BP','inventory-menu');
 const ctx=vm.createContext({world:{getDynamicProperty:()=>true},ItemLockMode:{inventory:'inventory'},
  ItemStack:class {constructor(typeId){this.typeId=typeId}}});
 vm.runInContext(data.slice(data.indexOf('export const MENU_ITEMS'),data.indexOf('    const art=')).replaceAll('export ','')+
  'return giveItems;}globalThis.give=createInventoryMenu({});',ctx);
 const journal='warland:administracion',stage='warland:first_journey_v1';
 slots[5]={typeId:journal};slots[7]={typeId:journal};slots[0]={typeId:'minecraft:emerald'};
 p.setDynamicProperty(stage,'film');ctx.give(p);
 assert.equal(slots.filter(Boolean).length,1);
 slots[5]={typeId:'minecraft:diamond'};
 p.setDynamicProperty(stage,'guide');ctx.give(p);
 p.tags.add('warland_lobby_cinematic');p.setDynamicProperty(stage,'complete');ctx.give(p);
 assert.equal(slots.filter(item=>item?.typeId===journal).length,0);
 p.tags.clear();ctx.give(p);ctx.give(p);
 assert.equal(slots.filter(item=>item?.typeId===journal).length,1);
 assert.equal(slots[1].typeId,journal);assert.equal(slots[5].typeId,'minecraft:diamond');
 assert.equal(slots[0].typeId,'minecraft:emerald');
});

test('End pillars are accepted only at a fully sealed base, never as missing terrain',async()=>{
 const {verifyChunkShell}=await moduleFrom('umbral-streaming');
 let gap=-1;
 const d={isChunkLoaded:()=>true,getBlock:({x,y,z})=>({typeId:y===gap?'minecraft:air':x%16===15&&z%16===7&&y<=31?'minecraft:obsidian':'minecraft:bedrock'})};
 assert.doesNotThrow(()=>verifyChunkShell(d,1,1));
 assert.throws(()=>verifyChunkShell(d,0,0),/incompleto/);
 for(gap of [0,16,31,255])assert.throws(()=>verifyChunkShell(d,1,1),/incompleto/);
 d.isChunkLoaded=()=>false;
 assert.throws(()=>verifyChunkShell(d,1,1),/descargo/);
});

test('Seal free water only at the bottom of new Umbral chunks and preserve recorded edits',async()=>{
 const js=source('WARLAND_Dark_BP','umbral-chunk-integrity').replace(/^import .*?;/,
  'class BlockVolume {constructor(a,b){this.a=a;this.b=b}getMin(){return this.a}getMax(){return this.b}}');
 const {preservingDimension}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
 for(const recorded of [false,true]){
  const cells=new Map(),pos=(x,y)=>({x:-368+x,y,z:-1233}),id=p=>p.x+','+p.y;
  const examples=[[0,0,'water'],[1,0,'flowing_water'],[2,0,'chest'],[3,0,'oak_slab'],[0,1,'water'],[0,54,'water']];
  for(const [x,y,b]of examples)cells.set(id(pos(x,y)),'minecraft:'+b);
  const d={isChunkLoaded:()=>true,getBlock:p=>({typeId:cells.get(id(p))}),getBlocks:()=>({
   getBlockLocationIterator:()=>examples.map(([x,y])=>pos(x,y))
  }),fillBlocks(v,type){for(let x=v.getMin().x;x<=v.getMax().x;x++)cells.set(id({x,y:v.getMin().y}),type);
   return {getCapacity:()=>1}}};
  const g=preservingDimension(d,-23,-78,{recorded});let step;
  do{step=g.next()}while(!step.done);
  const repair=step.value;
  assert.equal(repair.preserved,recorded?6:4);
  for(const y of [0,1,54])repair.dimension.fillBlocks({getMin:()=>pos(0,y),getMax:()=>pos(3,y)},'minecraft:bedrock');
  for(const [x,y,b]of examples)assert.equal(cells.get(id(pos(x,y))),'minecraft:'+(!recorded&&!y&&x<2?'bedrock':b));
 }
});

test('Administrator restart of a paused walk clears the pause only if it actually starts',async()=>{
 const {ctx,a,b,key}=fixture(),pause='warland:journey_paused_v1';
 b.setDynamicProperty(key,'guide');b.setDynamicProperty(pause,true);
 ctx.startPastFilm=async()=>false;
 await assert.rejects(ctx.restartFirstJourney(a,b.id,b.name),/No se pudo/);
 assert.equal(b.getDynamicProperty(key),'guide');assert.equal(b.getDynamicProperty(pause),true);
 ctx.startPastFilm=async()=>true;
 await ctx.restartFirstJourney(a,b.id,b.name);
 assert.equal(b.getDynamicProperty(key),'film');assert.equal(b.getDynamicProperty(pause),undefined);
});
