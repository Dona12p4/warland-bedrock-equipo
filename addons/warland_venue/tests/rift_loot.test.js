import assert from 'node:assert/strict';
import test from 'node:test';
import {rollExplorationLoot,rollRiftLoot,placeLoot} from '../src/core/RiftLoot.js';
import {VOID_RIFT_CONFIG} from '../src/core/RiftLayout.js';

test('Grieta ofrece cinco tiradas independientes con cantidades, encantamientos y frecuencias del §3',()=>{
  let seed=97;
  const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};
  const count=[0,0,0,0,0],vanilla=new Set(),warland=new Set(),alternatives=new Set(),total=20000;
  for(let i=0;i<total;i++){
    const loot=rollRiftLoot(rand);
    for(const d of loot){
      if(d.book){warland.add(d.book);count[4]++;}
      else if(d.vanilla){vanilla.add(d.vanilla.id+' '+d.vanilla.level);count[3]++;}
      else if(d.type==='warland_meteor:astral_repair_core'){assert.equal(d.quantity,1);count[0]++;}
      else if(['minecraft:wither_rose','minecraft:echo_shard'].includes(d.type)){
        assert.ok(d.quantity===2||d.quantity===3);alternatives.add(d.type);count[1]++;
      }else{
        assert.ok(['minecraft:amethyst_shard','minecraft:blaze_powder'].includes(d.type));
        assert.ok(d.quantity>=6&&d.quantity<=10);alternatives.add(d.type);count[2]++;
      }
    }
  }
  assert.deepEqual(Object.values(VOID_RIFT_CONFIG.loot).map(r=>r.chance),[.75,.85,1,1,.6]);
  [.75,.85,1,1,.6].forEach((value,i)=>assert.ok(Math.abs(count[i]/total-value)<.015));
  assert.deepEqual(vanilla,new Set(['protection 4','unbreaking 3','sharpness 4','sharpness 5','power 4','power 5','looting 3']));
  assert.deepEqual(warland,new Set(['astral_siphon','kinetic_leap','counter_aegis','hook_reach','hook_reel','zephyr_current','zephyr_burst']));assert.equal(alternatives.size,4);
});
test('Cofre combina pilas compatibles y rechaza el lote si falta sitio para un solo libro',()=>{
  const drops=[{quantity:8,max:64},{quantity:1,max:1}],inventory=[59,32,0,0];
  const matches=(slot,index)=>slot===0&&index===0;
  assert.deepEqual(placeLoot(drops,inventory,matches),[
    {reward:0,slot:0,before:59,after:64},{reward:0,slot:2,before:0,after:3},
    {reward:1,slot:3,before:0,after:1},
  ]);
  assert.equal(placeLoot(drops,[59,32,0,1],matches),undefined);
  assert.deepEqual(inventory,[59,32,0,0]);
});

test('Los cofres ocultos ofrecen dos pilas de sus tablas; se comprueban los extremos de peso y cantidad',()=>{
  for(const [kind,samples,expect] of [
    ['provisions',[0,0,0,0],[['cooked_beef',3],['arrow',8]]],
    ['provisions',[.69999,.999,.4,.999],[['cooked_beef',5],['arrow',16]]],
    ['provisions',[.70,0,.4,.999],[['golden_apple',1],['arrow',16]]],
    ['materials',[.499,0,.599,0],[['amethyst_shard',4],['gold_ingot',2]]],
    ['materials',[.5,.999,.60,.999],[['blaze_powder',7],['emerald',3]]],
  ])assert.deepEqual(rollExplorationLoot(kind,()=>samples.shift()),expect.map(([id,quantity])=>({type:'minecraft:'+id,quantity})));
});
