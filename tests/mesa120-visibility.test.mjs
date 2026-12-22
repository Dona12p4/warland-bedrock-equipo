import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const base='packs/behavior_packs/WARLAND_BP/scripts/';
const read=name=>fs.readFileSync(base+name+'.js','utf8').replace(/^import .+\r?\n/gm,'').replace(/\bexport /g,'');
const ctx=vm.createContext({CONFIG:{chunksPerMember:4},world:{getAllPlayers:()=>[]}});
for(const file of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora'])vm.runInContext(read(file),ctx);
const acct=ctx.createAccount('pl','reader',false);
const player={name:'reader',getDynamicProperty:()=>undefined},state={id:'pl',playMs:0,kills:0,deaths:0,mobs:0};
const page=key=>ctx.journal({teams:[],w3:{sync(){},repo:{get:()=>acct}},records:new Map()},player,state,acct,key,true,{});
const graph=ctx.guideIndex();
const decode=(value,keys)=>[...keys].reduce((n,k,i)=>value.includes('§'+k)?n+(1<<i):n,0);
test('Where discovery permissions hide references, every article fits and links only to allowed destinations',()=>{
 let tally=0,tallest=0;const coverage=[],bad=[];
 for(const r of graph.byId.values()){
  const src=page('library/preview/'+r.chapter+'/'+r.id+'/info'),p=src.article??src;
  const [back,...links]=p.rows;
  const n=links.length,keys=new Set([0,2**n-1]);
  if(n<=9)for(let i=0;i<2**n;i++)keys.add(i);
  else for(let i=0;i<n;i++){keys.add(2**i);keys.add(2**n-1-2**i)}
  let count=0,max=0;
  for(const mask of keys)for(const visual of p.visual?[p.visual,null]:[null]){
   const allowed=links.filter((row,i)=>mask&2**i),seen=new Set();
   const view=ctx.paginate({...p,rows:[back,...allowed],visual});
   let y0=0,last=0;
   for(const [i,run] of view.rows.entries()){
    if(!i||run.slot)continue;
    const x=decode(run.token,'01234567'),y=i+decode(run.token,'89abcdefo');
    if(y!==y0){
     if(y0&&y-y0<13)bad.push([r.id,'stride',mask,y]);
     if(/^[.,;:!?]/.test(run.text))bad.push([r.id,'punctuation',mask,y]);
     y0=y;last=0;
    }
    if(x<last||y>=512)bad.push([r.id,'overlap',mask,x,y]);
    last=x+ctx.textWidth(run.text);
    if(last>166)bad.push([r.id,'overflow',mask,last]);
    if(run.guideJump&&run.id)seen.add(run.id);
    assert.equal(decode(run.token,'ghijmnpq'),run.guideJump?ctx.textWidth(run.text):0);
   }
   const height=view.rows.length+decode(view.displayBody,'012345678');
   assert.equal(height,y0+14);
   assert.deepEqual([...seen].sort(),Array.from(allowed,a=>a.id).sort(),r.id);
   max=Math.max(max,height);count++;
  }
  coverage.push({id:r.id,n,count,max});tally+=count;tallest=Math.max(tallest,max);
 }
 console.log('Visibility',coverage.length,tally,tallest,'issues',bad.length,JSON.stringify(bad.slice(0,6)));
 if(process.env.MESA_PAGE_AUDIT)fs.writeFileSync(process.env.MESA_PAGE_AUDIT,JSON.stringify({coverage,tally,tallest,bad},null,2));
 assert.equal(coverage.length,198);assert.ok(tallest<512);assert.equal(bad.length,0);
});
test('Locked event hint uses the actual sight radius for all five creatures and Back preserves region history',()=>{
 const locked=page('library/open/1/locked-beast');
 assert.match(locked.body,/criatura/);assert.match(locked.body,/40 bloques o menos/);
 assert.ok(page('library/open/7/locked-region').rows[0].guideBack);
});
const coast='warland:costa_tropical',spot={x:584,y:70,z:-152};
function trip({warm=false,capacity=true,zero=false,canopy=false,obstacle,stale=false,fail=false}={}){
 const own='wl_admin_biome_search',lease=own+'_script',live=new Set(['other']),calls=[],moves=[];
 if(stale){live.add(own);live.add(lease)}
 const d={id:'minecraft:overworld',heightRange:{min:-64,max:320},
  calculateClosestBiomeFromSeed:()=>spot,
  runCommand(cmd){
   calls.push(cmd);
   if(cmd.startsWith('tickingarea remove '))return {successCount:+live.delete(cmd.split(' ').at(-1))};
   if(zero)return {successCount:0};throw Error('command quota');
  },
  isChunkLoaded(p){return warm||live.has(lease)},
  getBiome(p){assert.ok(d.isChunkLoaded(p));return {id:coast}},
  getBlock(p){
   assert.ok(d.isChunkLoaded(p));
   const id=obstacle?.(p)??(canopy&&p.y===75?'oak_leaves':p.y<=64?'stone':'air');
   return {location:p,y:p.y,typeId:'minecraft:'+id,isAir:id==='air',isSolid:!['air','water','lava','flowing_lava'].includes(id)};
  },
  getTopmostBlock:p=>d.getBlock({...p,y:canopy?75:64})};
 const m={hasTickingArea:n=>live.has(n),removeTickingArea:n=>{live.delete(n)},hasCapacity:()=>capacity,
  async createTickingArea(n,opts){
   assert.equal(n,lease);assert.equal(opts.dimension,d);assert.ok(opts.from.z<=spot.z-24&&opts.to.z>=spot.z+24);
   calls.push('lease');live.add(n);if(fail)throw Error('full');
  }};
 const p={dimension:d,location:spot,tryTeleport(dest,opts){assert.equal(opts.checkForBlocks,true);moves.push(dest);return true}};
 const ctx=vm.runInNewContext(read('biome-visits')+'\n({landing,visitLandscape,arrival})',{requireAccess(){},world:{getDimension:()=>d,tickingAreaManager:m},system:{runTimeout:(f,t)=>t>=100?setImmediate(f):queueMicrotask(f),clearRun:clearImmediate}});
 return {d,m,p,live,calls,moves,visit:()=>ctx.visitLandscape(p,coast),land:y=>ctx.landing(d,spot.x,y,spot.z,coast)};
}
test('An already loaded coast remains usable at both quotas, clearing only stale search tickets',async()=>{
 const t=trip({warm:true,stale:true,capacity:false});
 assert.equal((await t.visit()).y,65);assert.equal(t.moves.length,1);assert.deepEqual([...t.live],['other']);assert.ok(!t.calls.includes('lease'));
});
test('Both forms of command quota failure use a bounded lease when cold, releasing it after success or failure',async()=>{
 for(const zero of [true,false]){
  const t=trip({zero});assert.equal((await t.visit()).y,65);assert.equal(t.moves.length,1);assert.ok(t.calls.includes('lease'));assert.deepEqual([...t.live],['other']);
  for(const fail of [true,false]){
   const f=trip({zero,fail,capacity:fail});await assert.rejects(f.visit(),/zona de carga/);
   assert.equal(f.moves.length,0);assert.deepEqual([...f.live],['other']);
  }
 }
});
test('An exposed spill at the head, side, foot or ceiling blocks the landing even in a valid biome',()=>{
 for(const [dx,dy,dz] of [[0,2,0],[1,1,0],[0,0,-1],[-1,-1,0],[1,0,1]]){
  const t=trip({warm:true,obstacle:p=>p.x===spot.x+dx&&p.z===spot.z+dz&&p.y===65+dy?'flowing_lava':undefined});
  assert.equal(t.land(65),undefined);
 }
});
test('A forest visit descends through foliage to safe ground, without putting the visitor on leaves or trunks',async()=>{
 const t=trip({warm:true,canopy:true});assert.equal(t.land(76),undefined);assert.equal((await t.visit()).y,65);
 for(const id of ['cherry_leaves','leaves2','azalea_leaves_flowered','oak_log','log2','mangrove_roots']){
  const u=trip({warm:true,obstacle:p=>p.y===64?id:undefined});assert.equal(u.land(65),undefined);
 }
});

test('Lava on the higher adjacent ring is unsafe, without probing above max height',()=>{
 const hi=trip({warm:true,obstacle:p=>p.y===67&&p.x===spot.x-1&&p.z===spot.z+1?'lava':undefined});
 assert.equal(hi.land(65),undefined);
 const limit=trip({warm:true,obstacle:p=>{if(p.y>=320)throw Error('out of bounds');return p.y===317?'stone':undefined}});
 assert.equal(limit.land(318)?.y,318);
});
test('Admin previews leave room for the 25 chunk cold Umbral arrival on a shared limited script budget',async()=>{
 const t=trip();
 const room=({from,to})=>(Math.floor(to.x/16)-Math.floor(from.x/16)+1)*(Math.floor(to.z/16)-Math.floor(from.z/16)+1);
 t.m.hasCapacity=opts=>room(opts)<=49;
 await assert.rejects(t.visit(),/zona de carga/);
 assert.ok(!t.calls.includes('lease'));assert.equal(t.moves.length,0);
 t.m.hasCapacity=opts=>room(opts)<=50;
 assert.equal((await t.visit()).y,65);
});
test('A stalled reservation releases the admin lock. Late completion never removes another command or script area',async()=>{
 const t=trip();let resume;
 t.m.createTickingArea=id=>new Promise(resolve=>{resume=()=>{t.live.add(id);resolve()}});
 const timeout=new Promise(resolve=>{setImmediate(()=>setImmediate(()=>resolve('blocked')))});
 const attempt=t.visit().then(()=> 'wrong move',e=>e.message);
 assert.match(await Promise.race([attempt,timeout]),/zona de carga/);
 assert.equal(t.moves.length,0);
 t.d.isChunkLoaded=()=>true;
 assert.equal((await t.visit()).y,65);
 const commands=t.calls.length;t.live.add('unrelated');resume();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual([...t.live],['other','unrelated']);assert.equal(t.calls.length,commands);
 t.d.isChunkLoaded=()=>t.live.has('wl_admin_biome_search_script');
 t.m.createTickingArea=async id=>{t.live.add(id)};
 assert.equal((await t.visit()).y,65);
});
function observationFixture(){
 const source=fs.readFileSync('packs/behavior_packs/WARLAND_Venue_BP/scripts/bedrock/ColossusObservation.js','utf8').replace(/^import .*$/gm,'').replace(/export /g,'');
 const badges=[],observations=[],players=[];
 const mode={Spectator:'spectator',Adventure:'adventure',Survival:'survival',Creative:'creative'};
 const ctx=vm.createContext({console,GameMode:mode,observationKey:k=>k,coastalCameraView(){},colossusCameraView(){},isColossusTarget:p=>[mode.Adventure,mode.Survival].includes(p.getGameMode()),recordColossusObservation:(p,k,t,shared)=>observations.push([p.id,shared])});
 vm.runInContext(source,ctx);
 ctx.registerDiscoveryListener(p=>badges.push(p.id));
 const mob={dimension:{getPlayers:()=>players,getBlockFromRay(){}},getDynamicProperty:()=>'single'};
 for(const id of Object.values(mode)){
  const found=new Map();
  players.push({id,isValid:true,current:id,getGameMode(){return this.current},getComponent:()=>({currentValue:20}),getDynamicProperty:k=>found.get(k),setDynamicProperty:(k,v)=>found.set(k,v),getHeadLocation:()=>({x:0,y:1,z:0}),getViewDirection:()=>({x:0,y:0,z:1})});
 }
 return {badges,observations,players,run:t=>ctx.observeColossus('owl',mob,{x:0,y:1,z:2},t)};
}
test('Spectators cannot record the event. A first real sight after leaving spectator still works exactly once',()=>{
 const f=observationFixture();f.run(1);f.run(8);
 assert.equal(f.players[0].getDynamicProperty('owl'),undefined);
 assert.deepEqual(f.badges,['adventure','survival','creative']);
 assert.deepEqual(f.observations,[['adventure',true],['survival',true]]);
 f.players[0].current='survival';f.run(15);f.run(22);
 assert.equal(f.players[0].getDynamicProperty('owl'),true);
 assert.deepEqual(f.badges,['adventure','survival','creative','spectator']);
 assert.equal(f.observations.length,3);
});

test('Safari keeps undiscovered names hidden and one ray can look past loose pickups, never a solid creature or another player',()=>{
 const tasks=new Map(),props=new Map(),notices=[];
 let ids=[];
 const p={id:'pl',typeId:'minecraft:player',isValid:true,getGameMode:()=>'s',getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),getEntitiesFromViewDirection(opts){
  assert.equal(opts.maxDistance,36);return ids.map(typeId=>({entity:{typeId}}));
 }};
 const noop=()=>{},event={subscribe:noop};
 const gc=vm.createContext({world:{getAllPlayers:()=>[p],afterEvents:{entityHitEntity:event,playerLeave:event,entityDie:event,playerDimensionChange:event,playerSpawn:event}},system:{runInterval:(f,n)=>tasks.set(n,f)},GameMode:{Survival:'s',Creative:'c',Adventure:'a'},enqueueDiscovery:(p,id)=>notices.push(id),updateDiscoveries:noop});
 for(const f of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora','global-goals'])vm.runInContext(read(f),gc);
 const missing=()=>gc.goalsPage({},p,{},{},'wildlife').rows.slice(0,-1);
 assert.ok(missing().length>30);assert.ok(missing().every(row=>row.text==='???'));
 gc.registerGoals();
 const see=(...types)=>{ids=types;tasks.get(20)();tasks.get(2)()};
 p.getComponent=()=>({currentValue:0});
 see('warland:candil');see('warland_meteor:golden_owl');
 assert.equal(notices.length,0);
 assert.equal(props.has('warland:wildlife_1'),false);
 assert.equal(props.has('warland:colossi_seen_1'),false);
 p.getComponent=()=>({currentValue:20});
 see('minecraft:player','warland:candil');see('minecraft:cow','warland:candil');assert.equal(notices.length,0);
 see('minecraft:item','minecraft:arrow','warland:candil','warland:cascajo');assert.deepEqual(notices,['warland:candil']);
 see('minecraft:item','warland_meteor:golden_owl');
 assert.equal(missing().filter(row=>row.text.includes('Visto')).length,1);
 assert.equal(gc.goals(p,{})[0][2],1);
 assert.ok(!read('guide-events').includes('menos de 40 bloques'));
 const before=notices.length;
 for(const id of ['warland:rastreador_remains','warland:garganta_remains','warland:heat_marker','minecraft:xp_orb','minecraft:thrown_trident','minecraft:snowball','minecraft:ender_pearl','minecraft:fireworks_rocket'])
  see(id,'warland:thermal_creeper_prototype');
 assert.equal(notices.length,before+8);
 assert.ok(notices.slice(-8).every(id=>id==='warland:thermal_creeper_prototype'));
});

test('The coin total in Progreso covers both missions and global achievements',()=>{
 ctx.teamFor=()=>undefined;
 const user=ctx.createAccount('coin-reader','Reader',false);
 ctx.completeGoal(user,'scout',5,100);
 const progress=ctx.journal({teams:[],w3:{},records:new Map()},player,state,user,'progress',false,{});
 assert.match(progress.rows[2].text,/Misiones y logros.*5 WC/);
});
