import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptsEnchant,isRiftRepairable,enchantLabel,ENCHANT_COST} from '../src/core/RiftEnchantments.js';
import {FORGE_RECIPES,ASSEMBLY_RECIPES} from '../src/equipment/ForgePlan.js';

test('Los encantamientos distinguen armas, botas y pecheras vanilla y de Venue',()=>{
  for(const item of ['minecraft:netherite_axe','minecraft:copper_sword','minecraft:bow','warland_meteor:astral_spear','warland_meteor:void_scythe','warland_meteor:shadow_daggers','warland_meteor:chitin_staff','warland_meteor:telluric_hammer','warland_meteor:horizon_bow'])assert.ok(acceptsEnchant('astral_siphon',item),item);
  for(const item of ['minecraft:diamond_boots','minecraft:diamond_pickaxe','minecraft:crossbow','other:diamond_sword'])assert.equal(acceptsEnchant('astral_siphon',item),false,item);
  for(const [id,piece] of [['kinetic_leap','boots'],['counter_aegis','chestplate']]){
    for(const set of ['warland_meteor:astral_light','warland_meteor:astral_dark','warland_meteor:chitin','warland_meteor:geode','minecraft:leather','minecraft:chainmail','minecraft:copper','minecraft:netherite'])assert.ok(acceptsEnchant(id,set+'_'+piece),set);
    assert.equal(acceptsEnchant(id,'other:geode_'+piece),false);
    assert.equal(acceptsEnchant(id,'minecraft:diamond_leggings'),false);
  }
});
test('El núcleo solo repara piezas de forja y los tres costes corresponden al diseño',()=>{
  for(const recipe of [...Object.values(FORGE_RECIPES),...Object.values(ASSEMBLY_RECIPES)])assert.ok(isRiftRepairable(recipe.outputId),recipe.outputId);
  assert.equal(isRiftRepairable('minecraft:netherite_helmet'),false);
  assert.equal(isRiftRepairable('warland_meteor:astral_repair_core'),false);
  assert.deepEqual(ENCHANT_COST,{apply:[5,10],merge:6});
  assert.equal(enchantLabel('counter_aegis',2),'Égida de Contraataque II');
});

test('El componente de reparación vanilla admite un núcleo en las 22 piezas de la forja',async()=>{
  const {readFileSync}=await import('node:fs');
  const recipes=[...Object.values(FORGE_RECIPES),...Object.values(ASSEMBLY_RECIPES)];
  assert.equal(recipes.length,22);
  for(const {outputId} of recipes){
    const path='behavior_packs/items/'+outputId.split(':')[1]+'.json';
    const item=JSON.parse(readFileSync(path,'utf8'))['minecraft:item'];
    const rules=item.components['minecraft:repairable'].repair_items;
    assert.deepEqual(rules.filter(r=>r.items.includes('warland_meteor:astral_repair_core')),
      [{items:['warland_meteor:astral_repair_core'],repair_amount:'query.max_durability'}],outputId);
    assert.ok(rules.some(r=>r.items.includes(outputId)),outputId);
  }
});

test('Solo el gancho lee sus dos rangos independientes y ningún nivel puede proceder de su nombre o descripción',async()=>{
  const {readRiftRank,rankKey,HOOK_BOOKS}=await import('../src/core/RiftEnchantments.js');
  const hook='warland_venue:molt_hook',props=new Map(),item={typeId:hook,getDynamicProperty:k=>props.get(k)};
  for(const id of HOOK_BOOKS){
    assert.ok(acceptsEnchant(id,hook));
    for(const type of ['minecraft:iron_hook','minecraft:fishing_rod','minecraft:netherite_chestplate','warland_venue:molt_claw','warland_meteor:astral_spear'])assert.equal(acceptsEnchant(id,type),false);
    for(const bad of [undefined,-1,0,3,'1',true]){
      props.set(rankKey(id),bad);assert.equal(readRiftRank(item,id),0);
    }
  }
  props.set(rankKey('hook_reach'),1);props.set(rankKey('hook_reel'),2);
  assert.deepEqual(HOOK_BOOKS.map(id=>readRiftRank(item,id)),[1,2]);
  assert.equal(readRiftRank({...item,typeId:'minecraft:stick'},'hook_reel'),0);
  assert.equal(acceptsEnchant('astral_siphon',hook),false);assert.equal(isRiftRepairable(hook),false);
});
