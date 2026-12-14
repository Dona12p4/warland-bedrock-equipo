import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initialSchedule} from '../src/core/EventSchedule.js';
import {journalEntry,journalTime,journalTitle,bestiaryTitle,chapters} from '../src/core/JournalPages.js';

test('Agenda pública: vencimientos, cuenta de meteoritos y estados activos',()=>{
 const now=500000,s=initialSchedule(now);
 const read=(id,live={},enabled=true)=>journalEntry(id,s,live,enabled,now);
 assert.equal(read('rift'),'Apertura manual.');
 s.riftAuto=true;s.nextRift=now+60000;
 assert.equal(read('rift'),'Intento en 1 min.');
 assert.equal(read('rift',{rift:'Fisura abierta.'}),'Fisura abierta.');
 s.nextRift=now;assert.equal(read('rift'),'A la espera de condiciones.');
 for(const id of ['smith','meteor','colossi'])assert.equal(read(id),'Sin fecha programada.');
 Object.assign(s,{meteorAuto:true,nextMeteor:now+3601000,colossiAuto:true,nextColossi:now-1});
 assert.equal(read('meteor'),'Intento en 1 h 1 s.');
 assert.equal(read('meteor',{},false),'Sin fecha programada.');
 assert.equal(read('colossi'),'A la espera de condiciones.');
 Object.assign(s,{smithAuto:true,smithMode:'meteors',smithMeteors:3,completed:1,nextSmith:now+60000});
 assert.equal(read('smith'),'Faltan 2 meteoritos.');
 s.completed=2;assert.equal(read('smith'),'Falta 1 meteorito.');
 s.completed=3;assert.equal(read('smith'),'Intento en 1 min.');
 s.visits=false;assert.equal(read('smith'),'Sin fecha programada.');
 assert.equal(read('smith',{smith:'Campamento abierto.'}),'Campamento abierto.');
});

test('Agenda muestra segundos reales sin redondear a un minuto; un plazo vencido no se vuelve negativo',()=>{
 assert.equal(journalTime(19_350,10_000),'10 s');
 assert.equal(journalTime(19_350,13_000),'7 s');
 assert.equal(journalTime(19_350,19_351),'0 s');
});

test('Cada título muestra una lámina distinta; los controles usan los botones nativos',()=>{
 const file=n=>JSON.parse(fs.readFileSync(n,'utf8'));
 const ui=file('resource_packs/ui/server_form.json'),panel=ui.warland_venue_agenda;
 for(const chapter of chapters){
   const art=panel.controls.find(control=>control[chapter.id])[chapter.id];
   assert.ok(art.bindings.some(b=>b.source_property_name?.includes(journalTitle+chapter.title)));
   assert.ok(fs.statSync('resource_packs/'+art.texture+'.png').size>2000);
 }
 assert.ok(ui.long_form.modifications[0].value.some(b=>b.source_property_name?.includes(journalTitle)));
 const nav=panel.controls.find(c=>c.leaves).leaves;
 assert.equal(nav.collection_name,'form_buttons');
 assert.equal(ui.warland_venue_leaf_button.controls[0]['turn@common_buttons.light_text_button'].$pressed_button_name,'button.form_button_click');
 const item=file('behavior_packs/items/event_journal.json')['minecraft:item'];
 const recipe=file('behavior_packs/recipes/event_journal.json')['minecraft:recipe_shapeless'];
 assert.equal(recipe.result.item,item.description.identifier);
 assert.ok(Object.hasOwn(item.components,'warland_venue:read_agenda'));
});

test('Agenda 3D: encuadernación en mano y transiciones direccionales acotadas',()=>{
 const read=name=>JSON.parse(fs.readFileSync('resource_packs/'+name,'utf8'));
 const a=read('attachables/event_journal.json')['minecraft:attachable'].description;
 const g=read('models/entity/event_journal.geo.json')['minecraft:geometry'][0];
 assert.equal(a.identifier,'warland_venue:agenda');
 assert.equal(a.geometry.default,g.description.identifier);
 assert.equal(g.bones[0].binding,'q.item_slot_to_bone_name(c.item_slot)');
 assert.ok(fs.existsSync('resource_packs/'+a.textures.default+'.png'));
 const poses=read('animations/event_journal.animation.json').animations;
 for(const clip of Object.values(a.animations))assert.ok(poses[clip].bones.book_pose);
 const ui=read('ui/server_form.json');
 assert.equal(ui.warland_venue_leaf_button.controls[0]['turn@common_buttons.light_text_button'].$border_visible,false);
 assert.equal(ui.warland_venue_fold_alpha.to,0);
 for(const [key,sign] of [['forward',1],['back',-1]]){
   const n='warland_venue_leaf_'+key;
   const overlay=ui.warland_venue_agenda.controls.find(c=>c[n])[n];
   const motion=ui[overlay.offset.split('.')[1]];
   assert.equal(Math.sign(motion.from[0]),sign);assert.equal(Math.sign(motion.to[0]),-sign);
   assert.equal(motion.duration,ui.warland_venue_fold_alpha.duration);
   assert.ok(fs.existsSync('resource_packs/'+overlay.texture+'.png'));
 }
});

test('Bestiario: una ficha por coloso con el botín real y navegación independiente',async()=>{
 const {bestiary,turnJournal,beastEntry}=await import('../src/core/JournalPages.js');
 const {creatures}=await import('../src/core/Colossi.js');
 const from={section:'agenda',index:chapters.findIndex(c=>c.id==='colossi')};
 assert.equal(turnJournal(from,1),undefined);
 let page={section:'bestiary',index:0};
 const first=page,ui=JSON.parse(fs.readFileSync('resource_packs/ui/server_form.json','utf8'));
 const entries=ui.warland_venue_agenda.controls;
 const lang=fs.readFileSync('resource_packs/texts/es_ES.lang','utf8');
 assert.deepEqual(new Set(bestiary.map(e=>e.kind)),new Set(Object.keys(creatures)));
 for(const [i,{kind}] of bestiary.entries()){
   assert.deepEqual(page,{section:'bestiary',index:i});
   const {title,body}=beastEntry(i);
   const art=entries.find(c=>c[kind])[kind];
   assert.ok(art.bindings.some(b=>b.source_property_name?.includes(bestiaryTitle+title)));
   assert.ok(fs.statSync('resource_packs/'+art.texture+'.png').size>2000);
   const key='item.'+creatures[kind].fragment+'.name';
   assert.equal(body.rawtext[1].translate,key);
   assert.ok(lang.split('\n').some(line=>line.startsWith(key+'=')));
   const unlocked=beastEntry(i,true);
   const unlockedArt=entries.find(c=>c[kind+'_observed'])[kind+'_observed'];
   assert.ok(unlockedArt.bindings.some(b=>b.source_property_name?.includes(bestiaryTitle+unlocked.title)));
   assert.notEqual(unlocked.body.rawtext[2].text,body.rawtext[2].text);
   assert.ok(!fs.readFileSync('resource_packs/'+art.texture+'.png').equals(fs.readFileSync('resource_packs/'+unlockedArt.texture+'.png')));
   assert.equal(turnJournal(page,1),undefined);
   page=turnJournal(page,2);
 }
 assert.deepEqual(page,first);
 assert.equal(turnJournal(first,0).index,bestiary.length-1);
 assert.equal(turnJournal({section:'agenda',index:0},1),undefined);
});

test('El bestiario tiene receta, componente, icono y cubierta propios',()=>{
 const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
 const entry=read('behavior_packs/items/bestiario.json')['minecraft:item'];
 const recipe=read('behavior_packs/recipes/bestiario.json')['minecraft:recipe_shapeless'];
 const attach=read('resource_packs/attachables/bestiario.json')['minecraft:attachable'].description;
 assert.deepEqual(recipe.ingredients.map(v=>v.item).sort(),['minecraft:book','minecraft:feather']);
 assert.equal(recipe.result.count,1);
 assert.equal(recipe.result.item,'warland_venue:bestiario');
 assert.equal(entry.description.identifier,recipe.result.item);
 assert.equal(attach.identifier,recipe.result.item);
 assert.ok(Object.hasOwn(entry.components,'warland_venue:read_bestiary'));
 const atlas=read('resource_packs/textures/item_texture.json').texture_data;
 const icon=atlas[entry.components['minecraft:icon']].textures;
 assert.notEqual(icon,atlas.warland_venue_agenda.textures);
 for(const path of [icon,attach.textures.default])assert.ok(fs.existsSync('resource_packs/'+path+'.png'));
 for(const lang of ['es_ES','es_MX','en_US']){
   assert.ok(fs.readFileSync('resource_packs/texts/'+lang+'.lang','utf8').includes(entry.components['minecraft:display_name'].value+'='));
 }
});
