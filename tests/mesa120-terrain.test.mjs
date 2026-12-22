import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root='packs/behavior_packs/WARLAND_Dark_BP/scripts/';
const source=f=>fs.readFileSync(root+f+'.js','utf8').replace(/^import .*?;$/gm,'').replace(/\bexport /g,'');
class BlockVolume{
 constructor(min,max){this.min=min;this.max=max}
 getMin(){return this.min}
 getMax(){return this.max}
}
const pos=(x,y,z=0)=>({x:-32+x,y,z:16+z});
const idx=p=>(p.y<<8)|((p.x&15)<<4)|(p.z&15);
function sim(){
 const records=new Map(),cells=new Map(),placements=[];
 let edits=0,loaded=true,failAt=0,visitors=[],arrivalAt=Infinity,visitorMode;
 const world={getDynamicProperty:k=>records.get(k),setDynamicProperty:(k,v)=>v===undefined?records.delete(k):records.set(k,v),
  afterEvents:{playerPlaceBlock:{subscribe:f=>placements.push(f)},worldLoad:{subscribe(){}},pistonActivate:{subscribe(){}}},getDimension:()=>d};
 const ptr=i=>pos((i>>4)&15,i>>8,i&15);
 const d={id:'minecraft:the_end',getPlayers:()=>visitors,isChunkLoaded:()=>loaded,getBlock:p=>({typeId:cells.get(idx(p))??'minecraft:air',isWaterlogged:false}),
  getBlocks:(v,filter)=>({getBlockLocationIterator:()=>[...cells].filter(([,t])=>!filter.excludeTypes.includes(t)).map(([i])=>ptr(i))}),
  fillBlocks(vol,type){
   const a=vol.getMin(),b=vol.getMax();
   for(let x=a.x;x<=b.x;x++)for(let y=a.y;y<=b.y;y++)for(let z=a.z;z<=b.z;z++){
    const i=idx({x,y,z});if(type==='minecraft:air')cells.delete(i);else cells.set(i,type);
   }
   if(++edits===failAt)loaded=false;
   return {getCapacity:()=>1};
  }};
 const terrain=source('terrain');
 function reboot(){
  placements.length=0;
  const env=vm.createContext({world,BlockVolume,system:{currentTick:1},cityFilter:()=>undefined,rememberCityEdit(){},
   enqueueTerrain(g){while(!g.next().done){
    ++env.system.currentTick;
    if(edits>=arrivalAt)visitors=[{id:'guest',getGameMode:()=>visitorMode,location:{x:-27.5,y:73,z:16.5}}];
   }},cities:{complete(){},observe(){}},cfg:{biomes:{generationRevision:10}},
   relief:{invalidate(){}},mobileTerrainRevisions:new Map(),biomeAt:()=>({id:'silent'}),terrainAt:()=>({floor:70,ceiling:140}),hash:()=>0,noise(){},surfaceAt(){},
   decorate:function*(){},decorateUmbralLandmarks:function*(){},reliefBlendAt(){},BlockPermutation:{},
   caverns:{entryOverlap:()=>undefined,admit:()=>true,*draw(s,x,z,fill){for(let i=0;i<12;i++)fill(-32+i,38,16,69,'minecraft:air');}}});
  vm.runInContext(source('umbral-chunk-integrity')+'\n'+source('umbral-streaming')+
   "\nconst DIM='the_end',pending=new Map(),built=new Set();\n"+
   terrain.slice(terrain.indexOf('const key=(x,z)'),terrain.indexOf('const caverns='))+
   terrain.slice(terrain.indexOf('const drafts='),terrain.indexOf('async function prepareArrival')),env);
  return env;
 }
 const put=(x,t)=>cells.set(idx(pos(x,40)),t);
 function place(x,t){
  put(x,t);placements[0]({block:{dimension:d,location:pos(x,40),typeId:t}});
 }
 put(1,'warland:umbral_stone');put(2,'minecraft:chest');put(3,'minecraft:deepslate');
 return {cells,records,place,writes:()=>edits,visitorAfter(n,mode){visitors=[];arrivalAt=n;visitorMode=mode},failAfter(n){failAt=n},restore(){loaded=true;failAt=0},reboot,
  block:x=>d.getBlock(pos(x,40)).typeId};
}
test('Actual ensureChunk retries leave the same open shaft as uninterrupted generation, without erasing user blocks',async()=>{
 const baseline=sim();await baseline.reboot().ensureChunk(-2,1);
 for(const stop of [1,5,18,111,185]){
  const f=sim(),first=f.reboot();f.failAfter(stop);
  await assert.rejects(first.ensureChunk(-2,1),/descargado/);
  assert.ok(f.records.get('wl_umbral_c3_-2_1_partial').startsWith('v1:'));
  f.restore();f.place(7,'warland:umbral_stone');f.place(8,'minecraft:deepslate');
  const after=f.reboot();assert.equal(await after.ensureChunk(-2,1),true);
  assert.equal(f.block(0),'minecraft:air');assert.equal(f.block(1),'warland:umbral_stone');
  assert.equal(f.block(2),'minecraft:chest');assert.equal(f.block(3),'minecraft:deepslate');
  assert.equal(f.block(7),'warland:umbral_stone');assert.equal(f.block(8),'minecraft:deepslate');
  for(const x of [7,8])f.cells.delete(idx(pos(x,40)));
  assert.deepEqual(f.cells,baseline.cells);
  assert.equal(f.records.has('wl_umbral_c3_-2_1_partial'),false);
  assert.equal(f.records.get('wl_umbral_c3_-2_1'),true);
 }
});
test('Unknown partial data stops before the first terrain write',async()=>{
 const f=sim();f.records.set('wl_umbral_c3_-2_1_partial','broken');
 const prior=new Map(f.cells);
 await assert.rejects(f.reboot().ensureChunk(-2,1),/desconocido/);assert.deepEqual(f.cells,prior);
});

test('Terrain queue does not strand a second chunk behind a failing generator',()=>{
 const jobs=[],errors=[];
 const create=vm.runInNewContext(source('mobile-terrain-queue')+'\ncreateTerrainQueue',{console:{warn:m=>errors.push(m)}});
 const order=[],enqueue=create({runJob:g=>jobs.push(g)});
 enqueue((function*(){order.push(1);yield;throw Error('bad chunk')})());
 enqueue((function*(){order.push(2);yield;order.push(3)})());
 assert.equal(jobs.length,1);
 while(!jobs[0].next().done){}
 assert.deepEqual(order,[1,2,3]);assert.equal(errors.length,1);
});
test('Each terrain step fills at most a section and spans each intended Y level exactly once',()=>{
 const code=source('terrain'),fills=[];
 const f=vm.runInNewContext(code.slice(code.indexOf('function* fillLayers'),code.indexOf('function ensureChunk('))+'\nfillLayers',{
  fill:(d,x,y,z,x1,y1,z1,type)=>fills.push([x,y,z,x1,y1,z1,type])});
 for(const [low,high] of [[32,191],[1,31],[192,255]]){
  const work=f({},-32,16,low,high,'stone'),ys=[];let last=fills.length;
  while(!work.next().done){
   assert.equal(fills.length-last,1);last=fills.length;
   const [x,y,z,x1,y1,z1]=fills.at(-1);assert.deepEqual([x,z,x1,z1],[-32,16,-17,31]);
   assert.ok((1+x1-x)*(1+y1-y)*(1+z1-z)<=4096);
   for(let i=y;i<=y1;i++)ys.push(i);
  }
  assert.deepEqual(ys,Array.from({length:high-low+1},(_,i)=>i+low));
 }
});
test('Startup removes only scoped End areas and the same destination serializes visitors',async()=>{
 const code=source('terrain'),actions=[],tickets=new Set(['outside','wl_ash_preview','wl_umbral_arrival','wl_cavern_preview']);
 let start,denied=false;
 const d={isChunkLoaded:()=>true,runCommand(cmd){
   const name=cmd.split(' ').at(cmd.includes(' add ')?-2:-1);
   if(cmd.includes(' remove ')){tickets.delete(name);return {successCount:1}}
   assert.ok(!tickets.has(name));tickets.add(name);actions.push('add '+name);return {successCount:denied?0:1};
  },getBlock:p=>({isAir:p.y>=71,typeId:'stone'})};
 const env={world:{afterEvents:{worldLoad:{subscribe:f=>start=f}},getDimension:()=>d},DIM:'the_end',
  cfg:{arrival:{x:8,z:8},biomes:{catalog:[{id:'ash'}]}},ensureChunk:async()=>{assert.ok(tickets.size>=2);actions.push('chunk')},
  terrainAt:()=>({floor:70}),biomeAt:()=>({id:'ash'}),surfaceAt:()=>({floor:70}),hasGeneratedRecord:()=>false,
  system:{runTimeout:f=>queueMicrotask(f)},naturalGround:()=>true};
 const f=vm.runInNewContext(code.slice(code.indexOf('function removeTicket'),code.indexOf('const streaming='))+'\n'+
   code.slice(code.indexOf('const biomeJobs='),code.indexOf('// Occupancy'))+'\n({prepareArrival,prepareBiome})',env);
 start();assert.deepEqual([...tickets],['outside']);await f.prepareArrival();
 assert.equal(actions.filter(a=>a==='chunk').length,25);
 const origin={x:0,z:0};tickets.add('wl_ash_preview');actions.length=0;
 await Promise.all([f.prepareBiome(origin,'ash'),f.prepareBiome(origin,'ash')]);
 assert.deepEqual(actions,['add wl_ash_preview',...Array(9).fill('chunk'),'add wl_ash_preview',...Array(9).fill('chunk')]);
 denied=true;await assert.rejects(f.prepareBiome(origin,'ash'),/reservar/);
 denied=false;await f.prepareBiome(origin,'ash');assert.deepEqual([...tickets],['outside']);
 env.ensureChunk=async()=>{throw Error('on terrain')};
 await assert.rejects(f.prepareArrival(),/on terrain/);assert.deepEqual([...tickets],['outside']);
});
test('Lobby inspection shares one ticket, never interpolates a name, releases only after the last callback',()=>{
 const code=fs.readFileSync('packs/behavior_packs/WARLAND_Lobby_BP/scripts/main.js','utf8');
 const callbacks=[],commands=[],visits=new Set(),d={runCommand:cmd=>commands.push(cmd)};
 const run=vm.runInNewContext(code.slice(code.indexOf("const visitArea="),code.indexOf("const admin="))+
  '\np=>{'+code.slice(code.indexOf("   const id=p.id;",code.indexOf("['lobby',")),code.indexOf('\n  }]',code.indexOf("['lobby',")))+'}',{
   d,visits,cfg:{spawn:{x:0,y:20,z:31}},system:{runTimeout:cb=>callbacks.push(cb)}});
 run({id:'a',name:'special name'});run({id:'b',name:'second'});run({id:'a'});
 assert.equal(commands.filter(s=>s.includes(' add ')).length,1);assert.ok(commands.every(s=>s.includes('wl_lobby_admin_preview')));
 callbacks.shift()();assert.equal(visits.size,1);assert.equal(commands.length,2);
 callbacks.shift()();assert.equal(visits.size,0);assert.equal(commands.length,3);
});

test('Already loaded, verified arrival does not consume an area; an incomplete shell still needs it',async()=>{
 const code=source('terrain');let attempts=0,partial=false,unloaded=false;
 const d={runCommand(cmd){if(cmd.includes(' add '))attempts++;return {successCount:0}},
   isChunkLoaded:p=>!(unloaded && Math.floor(p.x/16)===1&&Math.floor(p.z/16)===2)};
 const env={world:{afterEvents:{worldLoad:{subscribe(){}}},getDimension:()=>d},DIM:'the_end',
 cfg:{arrival:{x:-0.5,z:0}},shellPresent:(d,x,z)=>d.isChunkLoaded({x:x*16+8,z:z*16+8}),hasGeneratedRecord:(x,z)=>!(partial&&x===-3&&z===-2),
 terrainAt:()=>({floor:70}),ensureChunk:()=>{throw Error('terrain should not run')}};
 const run=vm.runInNewContext(code.slice(code.indexOf('function removeTicket'),code.indexOf('const streaming='))+'\nprepareArrival',env);
 const base=await run();assert.equal(base.y,71);assert.equal(attempts,0);
 const ready=vm.runInNewContext(code.slice(code.indexOf('function arrivalReady'),code.indexOf('async function prepareArrival'))+'\narrivalReady',env);
 const rift=source('umbral-rift-route');
 const follow=vm.runInNewContext(rift.slice(rift.indexOf('let searchSerial'),rift.indexOf('async function distantExit'))+'\nprepareRiftArrival',
  {...env,arrivalReady:ready,openRiftArea(){throw Error('no tickets')},closeRiftArea(){throw Error('unowned ticket')},surfaceAt:()=>({floor:70}),safeColumn:(d,x,z)=>({x,z,y:71})});
 assert.equal((await follow(base)).x,31.5);
 unloaded=true;await assert.rejects(follow(base),/no tickets/);unloaded=false;
 partial=true;await assert.rejects(run(),/reservar/);
 partial=false;unloaded=true;await assert.rejects(run(),/reservar/);assert.equal(attempts,2);
});

function returnFixture(count,sourceCode){
 const props=new Map(),notices=[];
 const dim={id:'minecraft:overworld',runCommand:c=>({successCount:c.includes(' add ')?count:1}),getBlock:()=>({isAir:false}),getTopmostBlock:()=>undefined};
 const s={world:{getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getDimension:()=>dim,getDefaultSpawnLocation:()=>({x:1,y:40,z:1})},
  system:{runTimeout:f=>queueMicrotask(f)},routeNotice:(p,msg)=>notices.push(msg),console:{warn(){}}};
 const run=vm.runInNewContext(sourceCode+'\nreturnToSpawn',s);
 const p={dimension:{id:'minecraft:the_end'},getComponent:()=>({currentValue:20}),isValid:true,getSpawnPoint:()=>undefined,tryTeleport:()=>false};
 return run(p).then(ok=>({ok,notices,remaining:JSON.parse(props.get('warland:rift_temporary_areas_v1')??'[]')}));
}
function plinth(newGround,obstacle,visitor=false){
 const script=source('terrain'),writes=[];
 const test=vm.runInNewContext(script.slice(script.indexOf('function supportLoot'),script.indexOf('function ensureChunk'))+'\nsupportLoot',
  {surfaceAt:()=>({floor:60}),fill:(d,x,y,z,xx,yy,zz,id)=>writes.push([y,yy,id])});
 const dimension={getPlayers:()=>visitor?[{location:{x:10.5,y:64,z:11.5}}]:[],
  getBlock:({x,y,z})=>y===71?{typeId:'minecraft:chest'}:y===60?{typeId:'warland:umbral_stone'}:y===obstacle?{typeId:'minecraft:barrel'}:{isAir:true}};
 test(dimension,{}, {x:10,y:70,z:11},newGround);return writes;
}
function arch(archSource){
 const fn=vm.runInNewContext(archSource+'\ndecorateUmbralLandmarks');
 const placed=new Set(),floor=(x,z)=>Math.floor(x/2)===13&&Math.floor(z/2)===5?58:64;
 const d={getBlock:({x,y,z})=>({isAir:y>floor(x,z),setPermutation:()=>placed.add([x,y,z].join(','))})};
 for(const _ of fn(d,16,0,{surfaceAt:(x,z)=>({floor:floor(x,z),solid:false}),biomeAt:()=>({id:'sepulcher'}),hash:(_x,_z,s)=>s===430?.0625:0,blendAt:()=>1,BlockPermutation:{resolve:id=>id}})){}
 const col=[...placed].filter(v=>v.startsWith('26,')&&v.endsWith(',11')).map(s=>Number(s.split(',')[1]));
 assert.ok(col.length);
 return {floor:58,first:Math.min(...col),gap:Math.min(...col)-59};
}

test('Rift return distinguishes unavailable chunks from a physically obstructed destination',async()=>{
 const code=source('umbral-rift-return');
 const denied=await returnFixture(0,code),blocked=await returnFixture(1,code);
 assert.match(denied.notices[0],/cargar/);assert.match(blocked.notices[0],/bloqueado/);
 assert.deepEqual(denied.remaining,[]);assert.deepEqual(blocked.remaining,[]);
});
test('Both piers of the Sepulcher arch start exactly one block above their local ground',()=>{
 assert.equal(arch(source('umbral-landmarks')).gap,0);
});
test('Loot support respects existing terrain, obstacles and players in the column',()=>{
 const base=[[70,70,'warland:umbral_tile']];
 assert.deepEqual(plinth(true),[[61,69,'warland:umbral_pillar'],...base]);
 assert.deepEqual(plinth(false),base);assert.deepEqual(plinth(true,65),base);assert.deepEqual(plinth(true,0,true),[]);
});

test('Terrain and relief use the same configured revision without changing the current value',()=>{
 const code=source('terrain');
 const make=vm.runInNewContext('cfg=>{'+code.slice(code.indexOf('const relief=createUmbralRelief'),code.indexOf('const reliefBlendAt='))+';return relief.generationRevision}',
 {world:{},noise(){},legacyTerrainAt(){},createUmbralRelief:(w,c,n,l,o)=>o});
 const cfg=vm.runInNewContext(source('void-config')+';cfg');
 assert.equal(make(cfg),10);assert.equal(make({biomes:{generationRevision:11}}),11);
});

test('Player arriving between first-generation writes stops that chunk only, including a native End island',async()=>{
 const f=sim(),k='wl_umbral_c3_-2_1',p=idx(pos(4,72));
 f.cells.set(p,'minecraft:end_stone');f.visitorAfter(1);
 const runtime=f.reboot();
 await assert.rejects(runtime.ensureChunk(-2,1),/ocupado/);
 assert.equal(f.cells.get(p),'minecraft:end_stone');assert.equal(f.records.has(k),false);
 f.visitorAfter(Infinity);await runtime.ensureChunk(-2,1);
 assert.equal(f.records.get(k),true);assert.equal(f.records.has(k+'_partial'),false);assert.equal(f.cells.has(p),false);
});
test('Adopting a physical shell does not invent a revision or a biome, or repaint when storage fails',async()=>{
 const k='wl_umbral_c3_-2_1';
 for(const mode of ['unknown','prior','failed']){
  const f=sim();
  for(const x of [0,7,15])for(const z of [0,7,15])for(const y of [0,255])f.cells.set(idx(pos(x,y,z)),'minecraft:bedrock');
  if(mode==='prior'){f.records.set(k+'_revision',8);f.records.set(k+'_biome','roots')}
  const runtime=f.reboot(),before=new Map(f.cells);
  if(mode==='failed'){
   const write=runtime.world.setDynamicProperty;
   runtime.world.setDynamicProperty=(key,v)=>{if(key===k)throw Error('metadata unavailable');write(key,v)};
   await assert.rejects(runtime.ensureChunk(-2,1),/metadata unavailable/);
   assert.equal(f.records.has(k),false);
  }else{
   await runtime.ensureChunk(-2,1);
   assert.equal(f.records.get(k+'_revision'),mode==='prior'?8:0);
   assert.equal(f.records.get(k+'_biome'),mode==='prior'?'roots':undefined);
   assert.equal(f.records.get(k),true);
  }
  assert.deepEqual(f.cells,before);assert.equal(f.writes(),0);
 }
});
test('Adoption invalidates warm relief and neighbour caches without changing already stored revisions',()=>{
 const factory=vm.runInNewContext(source('umbral-relief')+'\ncreateUmbralRelief');
 const data=new Map(),r=factory({getDynamicProperty:k=>data.get(k)},{arrival:{x:0,z:0}},()=>.7,()=>({floor:52,ceiling:160,solid:false}),
 {generationRevision:10,arrivalQuietRadius:24,arrivalBlendBlocks:40,transitionBlocks:32});
 assert.equal(r.blendAt(320,320),1);assert.equal(r.blendAt(336,320),1);
 data.set('wl_umbral_c3_20_20',true);data.set('wl_umbral_c3_20_20_revision',0);
 r.invalidate(20,20);assert.equal(r.blendAt(320,320),0);assert.ok(r.blendAt(336,320)<0.01);assert.equal(r.blendAt(420,320),1);
});
test('New cavern layout marker survives reload and never retrofits previously saved entrances',()=>{
 const env={store:{getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v)},hash:()=>.66,arrival:{x:-800,z:-500},recorded:()=>false,surfaceAt:()=>({floor:72,solid:false})};
 const data=new Map(),api=vm.runInNewContext(source('umbral-caverns')+'\n({createCaverns,localToWorld})');
 const first=api.createCaverns(env),site=first.admit(0,0);
 assert.equal(site.clearMouth,true);const key='warland:crater3_0_0',saved=data.get(key);
 assert.equal(api.createCaverns(env).saved(8,8).clearMouth,true);
 for(const rot of [0,1,2,3]){
  site.r=rot;
  const region=first.entryOverlap(site);
  const point=(u,v)=>api.localToWorld(site,u,v);
  assert.equal(region(point(5,3),point(5,6)),true);
  assert.equal(region(point(18,8),point(21,9)),true);
  assert.equal(region(point(45,1),point(46,10)),false);
 }
 data.set(key,saved.split(',').slice(0,6).join(','));
 const old=api.createCaverns(env);assert.equal(old.entryOverlap(old.admit(1,1)),undefined);
 assert.equal(data.get(key),saved.split(',').slice(0,6).join(','));
});
test('Cold arrival at command area quota acquires only its own script area and releases it on error too',async()=>{
 const code=source('terrain'),held=new Set(['another']),opts=[];
 const manager={hasTickingArea:k=>held.has(k),removeTickingArea:k=>held.delete(k),hasCapacity:()=>true,
  createTickingArea:async(k,o)=>{held.add(k);opts.push(o)}};
 const d={isChunkLoaded:()=>true,runCommand(){return {successCount:0}}};
 const env={world:{afterEvents:{worldLoad:{subscribe(){}}},getDimension:()=>d,tickingAreaManager:manager},DIM:'the_end',
 cfg:{arrival:{x:-0.5,z:0}},hasGeneratedRecord:()=>false,terrainAt:()=>({floor:70}),system:{runTimeout:f=>queueMicrotask(f)},
 ensureChunk:async()=>assert.equal(held.size,2)};
 const prepare=vm.runInNewContext(code.slice(code.indexOf('function removeTicket'),code.indexOf('const streaming='))+'\nprepareArrival',env);
 assert.equal((await prepare()).y,71);assert.deepEqual([...held],['another']);
 assert.deepEqual([opts[0].from.x,opts[0].to.x,opts[0].from.z,opts[0].to.z],[-48,31,-32,47]);
 env.ensureChunk=async()=>{throw Error('preparation failed')};await assert.rejects(prepare(),/preparation failed/);
 assert.deepEqual([...held],['another']);manager.hasCapacity=()=>false;
 await assert.rejects(prepare(),/reservar/);assert.deepEqual([...held],['another']);
});

test('Biome preview renews a stale ticket only before any writes, waits for all nine chunks, and cleans up after timeout',async()=>{
 const code=source('terrain');let tick=0,tickets=0,active=false,delay=45,attemptStart=0,attempts=0,calls=0;
 const dim={runCommand(s){active=s.includes(' add ');if(active){attemptStart=tick;tickets++}return {successCount:1}},
  isChunkLoaded:p=>!(p.x===8&&p.z===-24)||tickets>1&&(tick-attemptStart>=delay)};
 const lease=vm.runInNewContext(code.slice(code.indexOf('function removeTicket'),code.indexOf('const streaming='))+'\nleaseTerrain',
 {world:{afterEvents:{worldLoad:{subscribe(){}}}},system:{runTimeout(f,t){tick+=t;queueMicrotask(f)}}});
 const go=()=>lease(dim,'wl_ash_preview',-0.5,-8,2,async()=>{calls++;assert.equal(active,true);return 'safe'});
 assert.equal(await go(),'safe');assert.equal(tickets,2);assert.equal(calls,1);assert.equal(active,false);
 delay=Infinity;await assert.rejects(go(),/cargar/);assert.equal(active,false);assert.equal(calls,1);assert.ok(tickets<=5);
 delay=0;await assert.rejects(lease(dim,'wl_ash_preview',-0.5,-8,2,async()=>{attempts++;throw Error('inside')}),/inside/);
 assert.equal(attempts,1);assert.equal(active,false);
});
test('Only simultaneous Umbral entries share a landing check and a later trip revalidates after unload or failure',async()=>{
 const code=source('main');let n=0;
 const fn=vm.runInNewContext('let ready=null;'+code.slice(code.indexOf('function ensureRealm()'),code.indexOf('function clearFog('))+'\nensureRealm',
 {prepareRiftArrival(){},prepareArrival:async()=>{if(++n===2)throw Error('busy');return n}});
 const a=fn(),b=fn();assert.equal(a,b);assert.equal(await a,1);await assert.rejects(fn(),/busy/);assert.equal(await fn(),3);
});
test('Only a true spectator can remain in a chunk being populated; adventure, survival and creative all keep their floor',async()=>{
 for(const mode of ['Spectator','survival','Creative','adventure']){
  const f=sim(),k='wl_umbral_c3_-2_1',p=idx(pos(4,72));
  f.cells.set(p,'minecraft:end_stone');f.visitorAfter(1,mode);
  const runtime=f.reboot();
  if(mode==='Spectator'){
   await runtime.ensureChunk(-2,1);assert.equal(f.records.get(k),true);assert.equal(f.cells.has(p),false);
  }else{
   await assert.rejects(runtime.ensureChunk(-2,1),/ocupado/);
   assert.equal(f.cells.get(p),'minecraft:end_stone');assert.equal(f.records.has(k),false);
  }
 }
});

test('A vanilla island never loses its floor between clearing and writing a generated column',async()=>{
 for(const delay of [2,4,7,11,14,19,30,54,72,124,186]){
  const f=sim(),ctx=f.reboot();f.cells.clear();
  for(let y=50;y<=72;y++)f.cells.set(idx(pos(4,y)),'minecraft:end_stone');
  f.visitorAfter(delay,'survival');
  await assert.rejects(ctx.ensureChunk(-2,1),/ocupado/);
  assert.ok([70,71,72].some(y=>f.cells.has(idx(pos(4,y)))),'missing floor at '+delay);
  f.visitorAfter(Infinity);ctx.system.currentTick++;await ctx.ensureChunk(-2,1);
  assert.ok(f.cells.has(idx(pos(4,70))));assert.ok(!f.cells.has(idx(pos(4,72))));
 }
});
const bp='packs/behavior_packs/WARLAND_BP/scripts/';
const readScript=n=>fs.readFileSync(bp+n+'.js','utf8').replace(/^import .*?;$/gm,'').replace(/\bexport /g,'');
test('An unloaded neighbour is not probed when the tropical coast arrival is already usable',async()=>{
 const biome='warland:costa_tropical',d={heightRange:{min:-64,max:320},
  isChunkLoaded:p=>p.x>=0&&p.x<16&&p.z>=0&&p.z<16,
  getBiome(p){if(!d.isChunkLoaded(p))throw Error('unloaded score column');return {id:biome}},
  getTopmostBlock:p=>({...p,y:66,typeId:'minecraft:sand'}),
  getBlock:p=>({location:p,isAir:p.y>66,isSolid:p.y<=66,typeId:p.y>66?'minecraft:air':'minecraft:sand'})};
 const visit=vm.runInNewContext(readScript('biome-visits')+'\narrival',{system:{runTimeout:f=>queueMicrotask(f)}});
 const p=await visit(d,{x:8,z:8},biome,()=>{});
 assert.ok(p&&d.isChunkLoaded(p)&&p.y===67);
});
function diagramTable(){
 const g=vm.createContext({});
 for(const name of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora'])
  vm.runInContext(readScript(name),g);
 return (id,allowed)=>g.guideDiagram(id,g.guideIndex().byId,allowed,true).cells;
}
test('Astral forge uses the actual nested Bedrock item path for the vanilla base',()=>{
 const cells=diagramTable()('warland_meteor:astral_spear',()=>true);
 assert.equal(cells.find(x=>x.role==='g1').icon,'textures/items/spear/netherite_spear');
});
test('Recipes never reveal an unavailable pick, and link the right one when it is accessible',()=>{
 const make=diagramTable();
 for(const [resource,pick] of [['brasa_en_bruto','raiz'],['geoda_eco','brasa'],['opalo_corona','eco']]){
  const id='warland:'+resource,blocked=make(id,r=>r.id===id);
  assert.equal(blocked.find(s=>s.role==='method').icon,'textures/ui/bitacora/locked_help');
  assert.ok(!blocked.some(s=>s.id?.includes('pico_')));
  assert.equal(make(id,()=>true).find(s=>s.role==='pick').id,'warland:pico_'+pick);
 }
});

test('Only late adoption beside a completed modern shell leaves existing relief decisions untouched after restart',async()=>{
 const factory=vm.runInNewContext(source('umbral-relief')+'\ncreateUmbralRelief');
 for(const [name,rev,complete,dist,late] of [['new',10,true,1,true],['edge',10,true,3,true],['old',7,true,1,false],['far',10,true,4,false],['pending',10,false,1,false]]){
  const f=sim(),k='wl_umbral_c3_-2_1',other='wl_umbral_c3_'+(-2+dist)+'_1';
  for(const x of [0,7,15])for(const z of [0,7,15])for(const y of [0,255])f.cells.set(idx(pos(x,y,z)),'minecraft:bedrock');
  f.records.set(other,complete);f.records.set(other+'_revision',rev);
  const before=new Map(f.cells),runtime=f.reboot();
  const relief=()=>factory(runtime.world,{arrival:{x:1500,z:1500}},()=>.7,()=>({floor:52,ceiling:160,solid:false}),
   {generationRevision:10,arrivalQuietRadius:24,arrivalBlendBlocks:40,transitionBlocks:32});
  const hot=relief();runtime.relief=hot;
  await runtime.ensureChunk(-2,1);
  assert.equal(f.records.get(k+'_late')===true,late,name);
  assert.equal(f.records.get(k+'_revision'),0);assert.equal(f.records.get(other+'_revision'),rev);
  assert.equal(f.writes(),0);assert.deepEqual(f.cells,before);
  for(const r of [hot,relief()]){
   assert.equal(r.blendAt(-24,24),0);
   assert.equal(r.blendAt(-15,24)===1,late,name);
  }
 }
});
test('Delayed audio on removed Aulladores never reads an invalid emitter or leaves a pending cue',()=>{
 const events={subscribe(){}},calls=[],timers=[];
 const source=fs.readFileSync('packs/behavior_packs/WARLAND_GargantaAbierta_BP/scripts/garganta-dimension-audio.js','utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
 const api=vm.runInNewContext(source+'\n({scheduleCall,pending,waves})',{world:{afterEvents:{dataDrivenEntityTrigger:events,entityDie:events,playerDimensionChange:events}},system:{runTimeout:f=>timers.push(f),runInterval(){},currentTick:10}});
 const e={isValid:false,id:'audio',typeId:'warland:garganta_abierta_prototype',getProperty(k){
  if(!this.isValid)throw Error('invalid property');return k==='warland:phase'?1:2;
 },getComponent:()=>({currentValue:12}),location:{x:8,y:80,z:1},dimension:{getPlayers:()=>[{getHeadLocation:()=>({x:1,y:80,z:2}),playSound:id=>calls.push(id)}]}};
 for(const id of ['warland:scan','warland:alarm'])assert.equal(api.scheduleCall(e,id),false);
 assert.equal(api.pending.size+api.waves.size+timers.length,0);
 e.isValid=true;api.scheduleCall(e,'warland:scan');e.isValid=false;timers.shift()();
 assert.equal(api.pending.size+calls.length,0);
 e.isValid=true;api.scheduleCall(e,'warland:scan');timers.shift()();assert.deepEqual(calls,['warland.garganta.echo_02']);
});

test('Late historic columns do not change arch anchors, solidity or end heights after reload, without changing actual terrain',()=>{
 const src=source('terrain');
 const sample=src.slice(src.indexOf('const fade='),src.indexOf('const key=(x,z)=>'));
 const assemble=new vm.Script(['void-config','umbral-warden-policy','umbral-relief','umbral-landmarks'].map(source).join('\n')+'\n'+sample+
  '\n({cfg,hash,biomeAt,terrainAt,surfaceAt,relief,mobileTerrainRevisions,draw:decorateUmbralLandmarks})');
 const mark=vm.runInNewContext(src.slice(src.indexOf('function adoptionMarker('),src.indexOf('function ensureChunk('))+'\nadoptionMarker');
 for(const [x,z,turn] of [[164,-28,true],[-124,-360,false]])for(const slot of [-1,0,1]){
  const data=new Map(),world={getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v)};
  let api=assemble.runInNewContext({world});
  const cells=[-1,0,1].map(i=>[Math.floor(x/16)+(turn?0:i),Math.floor(z/16)+(turn?i:0)]);
  const slices=()=>cells.map(([cx,cz])=>{
   const blocks=new Map();
   const d={getBlock(p){assert.equal(Math.floor(p.x/16),cx);assert.equal(Math.floor(p.z/16),cz);return {isAir:true,setPermutation:id=>blocks.set([p.x,p.y,p.z].join(','),id)}}};
   for(const _ of api.draw(d,cx*16,cz*16,{hash:api.hash,biomeAt:api.biomeAt,BlockPermutation:{resolve:id=>id},
    surfaceAt:api.relief.landmarkSurfaceAt??api.surfaceAt,blendAt:api.relief.landmarkBlendAt??api.relief.blendAt})){}
   return [...blocks].sort();
  });
  const before=slices();assert.ok(before.every(v=>v.length));
  const key=(cx,cz)=>'wl_umbral_c3_'+cx+'_'+cz;
  const known=key(...cells[slot===-1?2:0]);
  data.set(known,true);data.set(known+'_revision',api.cfg.biomes.generationRevision);
  const [a,b]=cells[slot+1],old=key(a,b);
  assert.equal(mark(world,a,b,api.cfg.biomes.generationRevision),true);
  data.set(old+'_revision',0);data.set(old,true);
  api.mobileTerrainRevisions.delete(old);api.relief.invalidate(a,b);
  const raw=api.surfaceAt(a*16+2,b*16+2).floor;
  const initial=new Map(data);
  for(let attempt=0;attempt<2;attempt++){
   assert.equal(api.relief.blendAt(a*16+2,b*16+2),0);
   assert.deepEqual(slices(),before,'The same drawing must be clipped into all NEW slices');
   assert.equal(api.surfaceAt(a*16+2,b*16+2).floor,raw);
   assert.deepEqual(data,initial);
   api=assemble.runInNewContext({world});
  }
 }
 assert.equal((src.match(/decorateUmbralLandmarks\(d,x0,z0,\{surfaceAt:relief\.landmarkSurfaceAt,biomeAt,hash,blendAt:relief\.landmarkBlendAt,/g)??[]).length,2);
});
