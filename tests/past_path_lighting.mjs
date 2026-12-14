import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../packs/behavior_packs/WARLAND_BP/scripts/',import.meta.url);
const props=new Map(),blocks=new Map();let writes=0;
const world={getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>{writes++;props.set(k,v)}};
const BlockPermutation={resolve:id=>({type:{id}})};
const context=vm.createContext({world,BlockPermutation});
for(const name of ['past-guide-motion.js','past-path-lighting.js'])vm.runInContext(fs.readFileSync(new URL(name,root),'utf8').replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,''),context);
const {createPathLighting,PATH_LIGHT,pathLightLevel}=vm.runInContext('({createPathLighting,PATH_LIGHT,pathLightLevel})',context);
let dimensionReads=0;
createPathLighting(()=>{dimensionReads++;throw Error('dimension not imported')}).update([]);
assert.equal(dimensionReads,0,'full pack must load without an imported Past dimension');
const key=p=>`${p.x},${p.y},${p.z}`;
function block(p){
 const k=key(p);if(!blocks.has(k))blocks.set(k,{typeId:'minecraft:air',get isAir(){return this.typeId==='minecraft:air'},setPermutation(v){this.typeId=v.type.id}});
 return blocks.get(k);
}
let inaccessible=false;
const dimension={getBlock:p=>{if(inaccessible)throw Error('chunk unloaded');return block(p)}};
const route=Array.from({length:25},(_,i)=>[250+i,63,-783]);
const player={location:{x:250.5,y:63,z:-782.5}};
const entries=[{player,route}],manager=createPathLighting(()=>dimension);
block({x:251,y:64,z:-783}).typeId='minecraft:chest';
block({x:254,y:64,z:-783}).typeId='minecraft:water';
manager.update(entries);
assert.equal(block({x:251,y:64,z:-783}).typeId,'minecraft:chest');
assert.equal(block({x:254,y:64,z:-783}).typeId,'minecraft:water');
assert.equal([...blocks.values()].filter(b=>b.typeId===PATH_LIGHT.type).length,3);
const stable=writes;manager.update(entries);assert.equal(writes,stable,'stationary light must not rewrite persistence');
// Other explorers retain the shared cells; losing one player must not blink.
manager.update([...entries,...entries]);manager.update(entries);
assert.equal([...blocks.values()].filter(b=>b.typeId===PATH_LIGHT.type).length,3);
// A user replaces an owned light: cleanup must preserve their construction.
block({x:257,y:64,z:-783}).typeId='minecraft:oak_planks';
inaccessible=true;manager.update([]);assert(props.get(PATH_LIGHT.key),'unloaded cleanup stays registered');
const restarted=createPathLighting(()=>dimension);inaccessible=false;restarted.update([]);
assert.equal([...blocks.values()].filter(b=>b.typeId===PATH_LIGHT.type).length,0);
assert.equal(block({x:257,y:64,z:-783}).typeId,'minecraft:oak_planks');
assert.equal(props.get(PATH_LIGHT.key),undefined);
restarted.update(entries);assert(props.get(PATH_LIGHT.key));restarted.update([]);assert.equal(props.get(PATH_LIGHT.key),undefined);
console.log('PASS: real path lights; no chest/water overwrite; shared players; stable persistence; restart/unloaded cleanup; edits preserved.');

assert.equal(pathLightLevel(0,0),8);assert.equal(pathLightLevel(42,0),15);assert.equal(pathLightLevel(42,4),8);assert.equal(pathLightLevel(99,4),15);assert.equal(pathLightLevel(100,0),8);
restarted.update(entries,99);assert([...blocks.values()].some(b=>b.typeId==='minecraft:light_block_15'));
createPathLighting(()=>dimension).update([]);assert(![...blocks.values()].some(b=>b.typeId.startsWith('minecraft:light_block_')));
// Migrate old persisted level-8 lights, then preserve a newly placed chest.
const old={x:260,y:64,z:-783};block(old).typeId=PATH_LIGHT.type;props.set(PATH_LIGHT.key,JSON.stringify([old]));createPathLighting(()=>dimension).update([]);assert.equal(block(old).typeId,'minecraft:air');
console.log('PASS: five-second 8-to-15 sweep, shared brightness, cleanup across levels and old-version ownership.');
