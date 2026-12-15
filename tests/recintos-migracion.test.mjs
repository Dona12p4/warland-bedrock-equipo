import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=file=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+file+'.js','utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const air='minecraft:air';
const yes=()=>true,no=()=>false;
function scene(decorated){
 const ctx=vm.createContext({system:{runTimeout:fn=>fn()},world:{getDynamicProperty:key=>key.startsWith('warland:taller03_')?decorated===3:decorated===true},BlockPermutation:{resolve:id=>id}});
 vm.runInContext(read('recreation-layout')+'\nconst old=(()=>{\n'+read('recreation-architecture')+'\nreturn {legacyLayout,architecture};})();\nconst {legacyLayout,architecture}=old;\n'+read('recreation').split('const instructions=')[0]+'\nObject.assign(globalThis,{islands,layout,legacyLayout,architecture,upgrade,surface});',ctx);
 return ctx;
}
for(const decorated of [false,true,3]){
 const {islands,layout,legacyLayout,architecture,upgrade,surface}=scene(decorated);
 for(const [k,c] of Object.entries(islands).filter(([k])=>decorated!==3||k==="casino"||k==="paseo"))test(k+' · migrar '+(decorated===3?'desde la 104':decorated?'con decoración':'sin decoración')+', preservar edición y repetir',async()=>{
  const previous=surface(decorated===3?layout(k,true):legacyLayout(k)),next=surface(layout(k));
  if(decorated===true)for(const [key,v] of architecture(k))previous.set(key,v);
  const cells=new Map([...previous].map(([key,v])=>[key,v[3]]));
  const keys=new Set([...cells.keys(),...next.keys()]);
  const changes=[...keys].filter(key=>(cells.get(key)??air)!==(next.get(key)?.[3]??air));
  assert(changes.length>100);
  const edit=changes[5];
  cells.set(edit,'minecraft:emerald_ore');
  let writes=0;
  const dimension={getBlock(p){
   const key=[p.x-c.x,p.y-c.y,p.z-c.z].join();
   return {typeId:cells.get(key)??air,setPermutation(id){cells.set(key,id);writes++}};
  }};
  await upgrade(dimension,c,k);
  for(const key of keys)assert.equal(cells.get(key)??air,key===edit?'minecraft:emerald_ore':next.get(key)?.[3]??air,k+' '+key);
  assert.equal(writes,changes.length-1);
  writes=0;
  await upgrade(dimension,c,k);
  assert.equal(writes,0);
 });
}
test('El aviso privado del agua usa [!] al rescatar, sin voz de Dios ni spam',()=>{
 const src=read('past'),events=[],messages=[];
 const p={location:{x:0},id:'visitante',hasTag:no,teleport:q=>events.push(q),clearVelocity(){},sendMessage:m=>messages.push(m)};
 let tick,water=false;
 const system={currentTick:10,runInterval:fn=>{tick=fn}};
 const point={x:5,y:62,z:6};
 const fake={world:{afterEvents:{playerLeave:{subscribe(){}}},getAllPlayers:()=>[p]},system,
  loaded:true,inPast:yes,alive:yes,heart:no,PAST:{spawn:point},pastArrivalActive:no,busy:new Set(),creativeEditor:no,away:no,
  shoreProbe:()=>({water}),dryGround:new Map(),read:no,dryKey:'saved',offsetPoint:q=>q,normalPast:no,
  safeLanding:yes,inPastBounds:yes,caveLanding:()=>point,lastSafe:new Map(),travel:new Map(),audit:(_,p,e)=>assert.fail(e.error)};
 const rescue=src.slice(src.indexOf('function escapeLanding('),src.indexOf('function recoverFirstOrigin('));
 vm.runInNewContext(rescue,fake);
 const start=src.indexOf('const shoreNotices=');
 assert(start>=0);
 vm.runInNewContext(src.slice(start,src.indexOf('},2);',start)+5),fake);
 tick();assert.equal(events.length,0);assert.equal(messages.length,0);
 water=true;tick();system.currentTick+=5;tick();
 assert.deepEqual(events.map(q=>({...q})),[point,point]);
 assert.deepEqual(messages.map(m=>m.replace(/§./g,'')),['[!] No toques el agua.']);
 system.currentTick+=155;tick();assert.equal(messages.length,2);
 // No safe route, stale saved cell and an unsafe fountain. No teleport or
 // false message claiming the player has been rescued.
 fake.safeLanding=no;fake.caveLanding=()=>undefined;fake.BRIDGE_ROUTE=[];
 fake.PAST.entrance=point;system.currentTick+=180;tick();
 assert.equal(events.length,3);assert.equal(messages.length,2);
});
