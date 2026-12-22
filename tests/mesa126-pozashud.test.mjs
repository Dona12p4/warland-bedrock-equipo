import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const co='packs/behavior_packs/WARLAND_BP/scripts/';
const ui='packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json';
const panels=JSON.parse(fs.readFileSync(ui,'utf8')).root_panel.modifications[0].value;
const rp='packs/resource_packs/WARLAND_Dark_RP/';
const lookup=JSON.parse(fs.readFileSync(rp+'textures/item_texture.json','utf8')).texture_data;
const labels=Object.fromEntries(fs.readFileSync(rp+'texts/es_ES.lang','utf8').split(/\r?\n/).map(s=>s.split('=')));
const ids=['sapo_voltio','trepabasalto','zancuda','colmillo'];
const species=ids.map(k=>'warland:'+k);
const code=name=>fs.readFileSync(co+name+'.js','utf8').replace(/^import .+\r?\n/gm,'').replace(/\bexport /g,'');
const creative='Creative',survival='Survival';
const world={getDynamicProperty(){}},GameMode={Creative:creative,Survival:survival,Adventure:'Adventure'};
const context=vm.createContext({world,GameMode});
for(const name of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora'])
 vm.runInContext(code(name),context);
const log=[],safari=vm.runInNewContext(code('global-goals')+'\n;({observe,goals})',{world,GameMode,category:vm.runInContext('category',context),entries:vm.runInContext('entries',context),eventDiscoveries:()=>new Set(),enqueueDiscovery(p,id,label,preview){log.push({p:p.id,id,label,preview})}});
function player(id,gameMode=survival,props=new Map()){
 return {id,isValid:true,typeId:'minecraft:player',getGameMode:()=>gameMode,getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),props};
}
const page=(p,day=1,view='open',detail='')=>context.journal({teams:[],w3:{getPlayDay:()=>day},records:new Map()},p,{id:p.id},{},'library/'+view+'/1'+detail,view==='preview',{});
const all=page(player('admin'),1,'preview').rows.slice(0,-1);
for(const k of ids){
 const id='warland:'+k,label=labels['entity.'+id+'.name'],portrait='textures/ui/grutas/'+k;
 test(k+' personal, persistent and bounded to one species',()=>{
  const a=player('A'),b=player('B'),c=player('C',creative);
  const i=all.findIndex(e=>e.page.endsWith('/'+id));
  assert.ok(i>=0,id);assert.equal(all[i].text,label);assert.equal(all[i].icon,portrait);
  const sealed=page(a,7).rows[i];
  assert.equal(sealed.text,'???');assert.equal(sealed.icon,'textures/ui/bitacora/locked_mob_'+k);
  assert.ok(sealed.page.endsWith('/locked-week'));assert.ok(!page(a,7,'open','/'+id).guide);
  assert.equal(page(a,8).rows[i].text,label);
  safari.observe(c,id);assert.equal(safari.goals(c,{})[0][2],0);assert.equal(page(c).rows[i].text,'???');
  safari.observe(a,id);safari.observe(a,id);
  assert.equal(a.props.get('warland:wildlife_1'),id);
  assert.equal(safari.goals(a,{})[0][2],1);
  const rejoined=player('A',survival,a.props);
  assert.equal(page(rejoined).rows[i].text,label);assert.equal(page(b).rows[i].text,'???');
  assert.equal(page(rejoined,1,'open','/'+id).rows[0].icon,portrait);
  assert.equal(page(a).rows.filter(e=>e.icon?.startsWith('textures/ui/grutas/')).length,1);
  assert.equal(log.at(-1).label,label);
 });
 test(k+' consistent HUD / egg mapping',()=>{
  const badge=panels.filter(e=>'wl_discovery_'+k in e);
  assert.equal(badge.length,1);
  const panel=badge[0]['wl_discovery_'+k],controls=panel.controls[0].plate.controls;
  assert.equal(controls[3].species.text,label);assert.equal(controls[1].portrait.texture,portrait);
  assert.equal(panel.bindings[0].source_property_name,"(#wl_badge_saved = 'WL_BADGE|"+label+"')");
  assert.ok(fs.existsSync(rp+portrait+'.png'));
  const egg=JSON.parse(fs.readFileSync(rp+'entity/'+k+'.entity.json','utf8'))['minecraft:client_entity'].description.spawn_egg;
  assert.equal(egg.texture,'wl_egg_'+k);assert.equal(egg.texture_index,0);
  assert.equal(lookup[egg.texture].textures,'textures/items/warland_eggs/'+k);
  assert.ok(fs.existsSync(rp+lookup[egg.texture].textures+'.png'));
 });
}
test('all 39 creatures and 37 reachable species, preserve prior sightings',()=>{
 const p=player('legacy');
 p.setDynamicProperty('warland:wildlife_1','warland:cascajo|warland:voltaica');
 for(const id of species)safari.observe(p,id);
 assert.equal(all.length,39);assert.equal(new Set(all.map(r=>r.icon)).size,39);
 const list=safari.goals(p,{});
 assert.equal(list[1][3],37);assert.equal(list[1][2],6);
 assert.equal(p.getDynamicProperty('warland:wildlife_1').split('|').length,6);
});
