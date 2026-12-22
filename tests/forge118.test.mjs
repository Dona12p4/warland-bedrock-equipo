import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {armourMetals,metals} from '../packs/behavior_packs/WARLAND_BP/scripts/forge-metals.js';
import {guidePatterns} from '../packs/behavior_packs/WARLAND_BP/scripts/guide-recipes.js';
import {tables} from '../packs/behavior_packs/WARLAND_BP/scripts/recreation-layout.js';
import {createAccount,marketPurchase} from '../packs/behavior_packs/WARLAND_BP/scripts/warland3/domain.js';
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const dark='packs/behavior_packs/WARLAND_Dark_BP/',rp='packs/resource_packs/';
const book=json(rp+'WARLAND_Cajero_RP/ui/warland_book.json');
for(const [i,m] of armourMetals.entries())test(m.name+' costs exactly 72 local ingots and one guardian trophy',()=>{
 const k=s=>'warland:'+s;
 const craft=id=>json(dark+'recipes/'+id+'.json')['minecraft:recipe_shaped'];
 const core=craft(m.material),block=craft(m.block);
 assert.deepEqual(guidePatterns[k(m.bar)],['both',[k(['brasa_en_bruto','fulgor_crudo','nacar_cuarzo'][i])]]);
 assert.deepEqual(block.pattern,['BBB','BBB','BBB']);assert.deepEqual(block.result,{item:k(m.block),count:1});
 assert.equal(block.key.B.item,k(m.bar));assert.equal(core.key.B.item,k(m.block));
 assert.equal(core.key.C.item,k(['corazon_fragua','espina_marea','ala_nacar'][i]));
 assert.deepEqual(core.pattern,['BBB','BCB','BBB']);assert.deepEqual(core.result,{item:k(m.material),count:6});
 assert.equal(guidePatterns[k(m.material)][2],6);assert.equal(guidePatterns[k(m.material)][1][4],k(m.trophy));
 assert(guidePatterns[k('pico_'+m.id)][1].includes(k(metals[i].material)));
 assert(!guidePatterns[k('pico_'+m.id)][1].includes(k(m.material)));
 const model=json(dark+'blocks/'+m.block+'.json')['minecraft:block'];
 const loot=json(dark+model.components['minecraft:loot']);
 assert.equal(loot.pools[0].entries[0].name,k(m.block));
});
test('Repair is optional and the 3 and 6 count sprites are shipped',()=>{
 assert.deepEqual(guidePatterns['warland:remache_asta'][1].filter(Boolean),['resina_lucida','resina_lucida','asta_dorada','resina_lucida','resina_lucida'].map(k=>'warland:'+k));
 for(const n of [3,6]){
  const key='sheet_grid'+n,slot=book.recipe.controls.find(c=>c[key])[key];
  assert.ok(fs.existsSync(rp+'WARLAND_Cajero_RP/'+slot.texture+'.png'));
  assert.match(JSON.stringify(slot.bindings),new RegExp('grid'+n));
 }
});
test('Health has room for four offers plus close, and both purchases are discrete',()=>{
 const controls=Object.assign({},...book.shop.controls),list=controls.health_offers;
 assert(list.size[1]>=5*book.health_offer.size[1]);assert(list.offset[1]+list.size[1]<=book.shop.size[1]);
 assert.match(JSON.stringify(list.bindings),/WL \$ Salud/);assert.match(JSON.stringify(controls.offers.bindings),/not .*Salud/);
 const a=createAccount('119','Tester',false,68);
 for(const [k,n] of [['totem_of_undying',60],['golden_apple',8]]){
  assert.throws(()=>marketPurchase(a,k,0,Date.now(),'invalid',false));
  marketPurchase(a,k,n,Date.now(),k,false);
  assert.throws(()=>marketPurchase(a,k,n,Date.now(),k,false));
 }
 assert.equal(a.balance,0);assert.equal(a.spentShop,68);
});
test('Casino uses the three physical roulette stations without staging a form',()=>{
 const src=fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/recreation.js','utf8');
 const play=src.slice(src.indexOf('export async function play('),src.indexOf('async function choose('));
 assert.doesNotMatch(play,/ActionFormData|\.show\(|ask\(|choice\(|prompt\(/);
 assert.equal(tables.filter(t=>t.kind==='ruleta').length,3);
 assert.match(play,/locked\.get\(key\)===token&&p\.isValid/);assert.match(play,/locked\.has/);assert.doesNotMatch(play,/occupied\.has/);
});
test('No face samples a neighbouring 16px square, even after regeneration',()=>{
 for(const name of new Set(tables.map(t=>t.kind))){
  const model=json(rp+'WARLAND_UmbralLoading_RP/models/entity/eclipse_'+name+'.geo.json')['minecraft:geometry'][0];
  for(const cube of model.bones.flatMap(b=>b.cubes||[]))for(const {uv,uv_size} of Object.values(cube.uv)){
   for(let k=0;k<2;k++){assert.equal(uv[k]%16,2);assert.equal(uv_size[k],12);assert(uv[k]+uv_size[k]<=128)}
  }
 }
});
