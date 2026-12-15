import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {existsSync} from 'node:fs';
import test from 'node:test';
import {clearOutfit} from '../tools/armor-clearance.mjs';
const rp=new URL('../packs/resource_packs/WARLAND_UmbralLoading_RP/',import.meta.url);
const read=path=>JSON.parse(readFileSync(new URL(path,rp),'utf8'));
test('No parallel patches within 1/16 texel, boots and leggings together',()=>{
 for(const m of ['raiz','brasa','eco','corona','astral_dark','astral_light','chitin','geode']){
  const o=clearOutfit(m);assert.ok(o.cubes>80);assert.equal(o.pairs,0,m);
 }
});
test('All 21 Java charge packets crop the original sprite under the crosshair',()=>{
 const children=read('ui/hud_screen.json').root_panel.modifications[0].value;
 const panel=children.find(c=>c.warland_attack_charge).warland_attack_charge;
 assert.equal(panel.anchor_from,'center');assert.ok(panel.offset[1]>panel.size[1]/2);
 assert.equal(panel.controls.length,22);assert.ok(panel.controls[0].empty);
 const condition=panel.bindings.at(-1).source_property_name;
 assert.ok(condition.includes('WL_ATK|OFF'));
 let prior=0;
 for(let i=0;i<=20;i++){
  const layer=panel.controls[i+1]['charge_'+i*5];
  assert.equal(layer.bindings.at(-1).source_property_name,"(#hud_title_text_string = 'WL_ATK|"+i*5+"')");
  assert.equal(layer.anchor_from,'left_middle');
  assert.ok(layer.size[0]>=prior&&layer.size[0]<=16);
  assert.equal(layer.size[0]*2,layer.uv_size[0]);assert.equal(layer.size[1],4);
  assert.equal(layer.uv_size[1],8);prior=layer.size[0];
 }
 assert.equal(prior,panel.size[0]);
});
test('Let Bedrock own the hand transform, foil and attack recovery of all seven vanilla swords',()=>{
 for(const material of ['wooden','stone','copper','iron','golden','diamond','netherite']){
  assert.equal(existsSync(new URL('attachables/wl_'+material+'_sword.json',rp)),false);
 }
 assert.equal(existsSync(new URL('models/entity/wl_sword_hand.geo.json',rp)),false);
 assert.equal(existsSync(new URL('animations/wl_sword_hand.animation.json',rp)),false);
});

test('Six astral weapons are searchable in Creative, with localized names',()=>{
 const base=new URL('../packs/',import.meta.url);
 for(const id of ['astral_spear','chitin_staff','shadow_daggers','horizon_bow','telluric_hammer','void_scythe']){
  const item=JSON.parse(readFileSync(new URL('behavior_packs/WARLAND_Venue_BP/items/'+id+'.json',base)))['minecraft:item'];
  assert.equal(item.description.menu_category.category,'equipment');
  const name=item.components['minecraft:display_name'].value;
  for(const locale of ['es_ES','es_MX']){
   const lang=readFileSync(new URL('resource_packs/WARLAND_Venue_RP/texts/'+locale+'.lang',base),'utf8');
   assert(lang.includes(name+'='),id);
  }
 }
});

test('The 120 Osario relief cubes no longer share overlapping face depth',async()=>{
 const {clearOutfit}=await import('../tools/armor-clearance.mjs');
 const result=clearOutfit('osario');
 assert.equal(result.cubes,120);assert.equal(result.pairs,0);
});
