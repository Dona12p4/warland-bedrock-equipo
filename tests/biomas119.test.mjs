import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {regionPages} from '../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js';
const base='packs/behavior_packs/WARLAND_BP/scripts/';
const read=f=>fs.readFileSync(f,'utf8');
function setup(){
 const badges=[];
 const ctx=vm.createContext({GameMode:{Spectator:'spectator'},regionPages,enqueueDiscovery:(p,id,name)=>badges.push([p.id,id,name])});
 vm.runInContext(read(base+'region-discovery.js').replace(/^import .*$/gm,'').replaceAll('export ',''),ctx);
 const dim={id:'minecraft:overworld',getBiome:()=>({id:'warland:bosque_amatista'})};
 const make=id=>({id,props:new Map(),dimension:dim,location:{x:1,y:65,z:2},isValid:true,getGameMode(){return this.mode||'survival'},getComponent(){return {currentValue:this.dead?0:12}},hasTag(){return this.film},getDynamicProperty(k){return this.props.get(k)},setDynamicProperty(k,v){this.props.set(k,v)}});
 const [a,b]=[make('a'),make('b')],tracker=ctx.createRegionTracker({});
 const ticks=(player,start,end)=>{for(let t=start;t<=end;t++)tracker.sample(player,t)};
 return {a,b,tracker,ticks,dim,badges,fn:ctx.regionHere};
}
test('All 18 entries map to the real WARLAND regions, including legacy cave floors and surface',()=>{
 const {dim,fn}=setup();
 assert.equal(regionPages.length,18);
 for(const [id]of regionPages.slice(0,10)){
  const key=id.slice(6);
  dim.getBiome=({y})=>({id:y===63?'warland:'+key:'minecraft:plains'});
  assert.equal(fn(dim,1,64,2),id);
  assert.equal(fn(dim,1,65,2),undefined)
 }
 dim.id='minecraft:the_end';
 for(const [id]of regionPages.slice(10,15))for(const [room]of regionPages.slice(15)){
  const terrain={ready:()=>true,caves:{saved:()=>({}),column:()=>({floor:14,ceiling:30,kind:room.slice(6)})},habitat:(x,z)=>{assert.equal(x,-1.5);assert.equal(z,2.5);return id.slice(6)}};
  assert.equal(fn(dim,-1,15,3,terrain),room);assert.equal(fn(dim,-1,75,3,terrain),id);
  terrain.caves.column=()=>({floor:10,ceiling:20,kind:'stair'});assert.equal(fn(dim,-1,15,3,terrain),undefined);
  terrain.ready=()=>false;assert.equal(fn(dim,-1,75,3,terrain),undefined)
 }
});
test('Players wait 200 full ticks independently, no repeated lookups while still or rewards from walking inside',()=>{
 const {a,b,ticks,dim,badges}=setup();let hits=0;dim.getBiome=()=>{hits++;return {id:'warland:bosque_amatista'}};
 ticks(a,10,209);ticks(b,130,209);assert.equal(badges.length,0);assert.ok(hits<=14);
 a.location.x+=1;ticks(a,210,390);assert.equal(badges.length,1);ticks(b,210,330);assert.equal(badges.length,2);
 assert.equal(a.props.get('warland:biomas_1'),'atlas_bosque_amatista');
 assert.equal(badges[1][0],'b');
});
test('No carryover through a one-tick border crossing, disconnect, death, teleport, spectating or film',()=>{
 for(const mode of ['border','disconnect','dead','teleport','spectator','film','error']){
  const {a,ticks,tracker,badges,dim}=setup();ticks(a,1,192);a.location.x+=1;
  const prev=dim.getBiome;
  if(mode==='border')dim.getBiome=()=>({id:'minecraft:plains'});
  if(mode==='dead')a.dead=true;if(mode==='spectator')a.mode=mode;if(mode==='film')a.film=true;
  if(mode==='teleport')a.location.x=170;
  if(mode==='error')dim.getBiome=()=>{throw Error('unloaded')};
  if(mode==='disconnect')tracker.reset(a.id);else ticks(a,193,193);
  a.location.x+=1;dim.getBiome=prev;a.mode='adventure';a.dead=false;a.film=false;
  ticks(a,194,392);assert.equal(badges.length,0,mode);ticks(a,393,394);assert.equal(badges.length,1,mode)
 }
});
test('Impostor retry honors the old ledger, exactly one new title per player',()=>{
 const labels=[],props=new Map([['warland:discovery_medals_1','warland:impostor|warland:astado']]);
 const p={id:'one',isValid:true,getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),hasTag:()=>false,getComponent:()=>({currentValue:20}),onScreenDisplay:{setTitle:s=>labels.push(s)}};
 const ctx=vm.createContext({system:{currentTick:10},world:{getDynamicProperty(){}},combatVisualActive:()=>false});
 vm.runInContext((read(base+'hud-timing.js')+'\n'+read(base+'discovery-hud.js')).replace(/^import .*$/gm,'').replaceAll('export ',''),ctx);
 const send=()=>{ctx.enqueueDiscovery(p,'warland:astado','El Astado');ctx.enqueueDiscovery(p,'warland:impostor','Impostor');ctx.updateDiscoveries()};
 send();ctx.system.currentTick=100;send();ctx.system.currentTick=200;send();
 assert.deepEqual(labels,['WL_BADGE|Impostor','WL_BADGE|OFF']);
 assert.ok(props.get('warland:discovery_medals_1').includes('warland:astado'))
});
