import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
if(!vm.SourceTextModule)process.exit(spawnSync(process.execPath,['--experimental-vm-modules',fileURLToPath(import.meta.url)],{stdio:'inherit'}).status??1);
const root=new URL('../behavior_packs/scripts/',import.meta.url),props=new Map();
const dim={id:'minecraft:overworld'},centers=[{x:218,y:139,z:420},{x:101,y:129,z:310}];
const centerKey=d=>'warland:soccer_centers_'+d.id.replace(/[^a-z0-9_]/gi,'_');
const stadiumKey=(d,c)=>'warland:stadium_v1_'+[d.id.replace(/[^a-z0-9_]/gi,'_'),c.x,c.y,c.z].join('_');
props.set(centerKey(dim),JSON.stringify(centers));for(const c of centers)props.set(stadiumKey(dim,c),JSON.stringify({phase:'installed',side:'north',ground:{}}));
async function boot(){
 const context=vm.createContext({console}),modules=new Map();let handler;
 function shim(id,obj){if(!modules.has(id))modules.set(id,new vm.SyntheticModule(Object.keys(obj),function(){for(const[k,v]of Object.entries(obj))this.setExport(k,v);},{context,identifier:id}));return modules.get(id);}
 function src(id){if(!modules.has(id))modules.set(id,new vm.SourceTextModule(readFileSync(new URL(id,root),'utf8'),{context,identifier:id}));return modules.get(id);}
 const world={getDynamicProperty:k=>props.get(k),getAllPlayers:()=>[],afterEvents:{playerSpawn:{subscribe(){}},playerLeave:{subscribe(){}}},beforeEvents:{explosion:{subscribe:fn=>handler=fn}}};
 await src('bedrock/PitchProtection.js').link((id,parent)=>{
  if(id==='@minecraft/server')return shim(id,{world,system:{currentTick:0,runInterval(){}},EquipmentSlot:{},BlockTypes:{},LiquidType:{Water:'Water'}});
  const path=new URL(id,new URL(parent.identifier,root)).href.slice(root.href.length);
  if(path==='soccer/SoccerField.js')return shim(path,{FIELD_TILES:new Set(['warland:pitch_block']),isProtectedPitchBlock:(_d,p)=>p.x===999,pitchExitCandidates:()=>[]});
  if(path==='bedrock/WorldStateAdapter.js')return shim(path,{sportsWorldState:{string:(k,f)=>props.get(k)??f}});
  return src(path);
 });await src('bedrock/PitchProtection.js').evaluate();return handler;
}
let handler=await boot();
const block=(p,id='minecraft:white_wool')=>({location:p,typeId:id});
function run(blocks,options={}){
 let list=blocks,calls=0;
 const e={dimension:options.dim??dim,source:options.source,cancel:false,getImpactedBlocks(){if(options.readFails)throw Error('read failed');return list;},setImpactedBlocks(next){calls++;if(options.writeFails)throw Error('write failed');if(!options.ignore)list=next;}};
 handler(e);return{cancel:e.cancel,blocks:list,calls};
}
for(const c of centers){
 const at=(x,y,z)=>({x:c.x+x,y:c.y+y,z:c.z+z});
 for(const relative of [[36,1,0],[-36,1,0],[0,10,0],[0,0,0],[0,1,29],[0,1,-29],[37,1,0],[-37,1,0],[0,11,0],[0,-1,0],[0,1,30]]){
  const inside=block(at(...relative)),outside=block(at(38,1,0));
  const result=run([outside,inside]);assert.equal(result.blocks.length,0);assert.equal(result.cancel,false);assert.equal(result.calls,1);
  assert.equal(run([outside,inside],{ignore:true}).cancel,true,'API ignoring list fails closed');
  assert.equal(run([outside,inside],{writeFails:true}).cancel,true,'write failure fails closed');
 }
 const exterior=[block(at(38,1,0)),block(at(0,12,0)),block(at(0,-2,0)),block(at(37,1,30))];
 const result=run(exterior);assert.equal(result.calls,0);assert.equal(result.blocks,exterior,'unrelated impact retains its blocks');
 const other=run([block(at(36,1,0))],{dim:{id:'minecraft:the_end'}});assert.equal(other.calls,0,'dimension has no registry');
}
// Pending registry and script reload retain protection, independent of centre availability.
props.set(stadiumKey(dim,centers[1]),JSON.stringify({phase:'pending'}));handler=await boot();
assert.equal(run([block({x:137,y:130,z:310})]).blocks.length,0);
// Empty native candidate list: no new candidates or invented explosion position.
const emptyNear=run([],{source:{typeId:'minecraft:tnt',location:{x:255.5,y:140,z:420.5}}});assert.equal(emptyNear.calls,1);assert.equal(emptyNear.cancel,false);
const remoteBlocks=[block({x:500,y:140,z:420})];
for(const typeId of ['minecraft:player','minecraft:skeleton','minecraft:arrow']){
 const remote=run(remoteBlocks,{source:{typeId,location:{x:218.5,y:140,z:420.5}}});assert.equal(remote.calls,0);assert.equal(remote.blocks,remoteBlocks);assert.equal(remote.cancel,false);
}
const empty=run([]);assert.equal(empty.cancel,false);assert.equal(empty.calls,0);
assert.equal(run([],{readFails:true}).cancel,true);
// Original loose-pitch filter and global sports-tile protection retain their behavior.
const loose=block({x:999,y:1,z:0}),tile=block({x:1000,y:1,z:0},'warland:pitch_block'),outside=block({x:1001,y:1,z:0});
const old=run([loose,tile,outside]);assert.deepEqual([...old.blocks],[outside]);assert.equal(old.cancel,false);
console.log('Stadium explosion policy passes: entire-impact preservation, vertical/horizontal bounds, both centres, dimensions, pending/reload, empty lists, ignored/failed filtering and unchanged loose pitch policy.');
