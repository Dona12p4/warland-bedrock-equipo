import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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
test('All vanilla swords bind the charge pose, preserve glint and recover at 12 ticks',()=>{
 const geo=read('models/entity/wl_sword_hand.geo.json')['minecraft:geometry'][0];
 const anim=read('animations/wl_sword_hand.animation.json').animations;
 assert.equal(geo.bones[0].name,'rightitem');
 assert.equal(geo.bones[0].texture_meshes[0].texture,'default');
 const grip=geo.bones[0].texture_meshes[0];
 assert.deepEqual(grip.local_pivot,[2.5,0,13.5]);assert.deepEqual(grip.position,[.5,0,0]);
 assert.deepEqual(grip.rotation,[0,45,90]);
 for(const material of ['wooden','stone','copper','iron','golden','diamond','netherite']){
  const d=read('attachables/wl_'+material+'_sword.json')['minecraft:attachable'].description;
  assert.equal(d.identifier,'minecraft:'+material+'_sword');
  assert.equal(d.geometry.default,geo.description.identifier);
  assert.ok(d.textures.enchanted&&d.materials.enchanted);
  const clip=anim[d.animations.recover].bones.rightitem;
  assert.equal(clip.scale,.64);
  assert.deepEqual(d.scripts.animate,[{recover:'c.is_first_person'}]);
  assert.equal(clip.rotation[0],'24.0 - 17.0 * v.wl_follow');
  assert.ok(clip.position[1].includes('wl_follow')&&clip.rotation[0].includes('wl_follow'));
  // Evaluate the arithmetic only. Rendering is a separate client check.
  const init=new vm.Script(d.scripts.initialize.join('\n'));
  const tick=new vm.Script(d.scripts.pre_animation.join('\n').replace('c.owning_entity->v.attack_time','input'));
  for(const fps of [20,30,60,120]){
   const s=vm.createContext({v:{},c:{is_first_person:true},t:{},q:{delta_time:1/fps},math:{min:Math.min,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))},input:0});
   init.runInContext(s);tick.runInContext(s);assert.equal(s.v.wl_follow,0);
   let peak=0;
   for(let frame=0;frame<=fps*.6;frame++){
    s.input=frame<fps*.3?(frame+.5)/(fps*.3):0;
    tick.runInContext(s);
    peak=Math.max(peak,s.v.wl_follow);
    if(frame===Math.round(.3*fps))assert.ok(s.v.wl_follow>.5);
   }
   assert.ok(peak>.95);assert.ok(s.v.wl_follow<1e-6);
   s.c.is_first_person=false;s.input=.5;tick.runInContext(s);assert.equal(s.t.wl_attack,0);
  }
 }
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
