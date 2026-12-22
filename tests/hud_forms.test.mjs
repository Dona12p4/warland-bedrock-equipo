import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
const bp='packs/behavior_packs/', rp='packs/resource_packs/';
const read=path=>readFileSync(path,'utf8');
const journal=JSON.parse(read(rp+'WARLAND_Cajero_RP/ui/warland_book.json'));
const resources=readdirSync(rp);
const exists=icon=>resources.some(dir=>existsSync(rp+dir+'/'+icon+'.png'));
const controls=node=>Object.assign({},...node.controls);
class Form {
 rows=[];
 title(title){this.heading=title;return this}
 body(t){this.detail=t;return this}
 button(text,icon){this.rows.push({text,icon});return this}
 textField(label,hint,{defaultValue}){this.defaultValue=defaultValue;return this}
 submitButton(text){this.submit=text;return this}
 show(p){return p.show(this)}
}
function loadUmbral(){
 const code=read(bp+'WARLAND_Dark_BP/scripts/main.js'),visits=[],got=[];
 const ctx=vm.createContext({ActionFormData:Form,inUmbral:p=>p.dimension.id==='end',admin:p=>p.op,
  clarityLevel:()=>2,remainingClearSight:()=>31,generatedBiomeAt:()=>({name:'Bosque de las Miradas'}),
  nearbyPopulation:()=>[],enter:()=>got.push('enter'),leave:()=>got.push('leave'),compass:{provide:()=>got.push('compass')},
  rift:{preview:()=>got.push('rift')},remainingVision:()=>0,drinkUmbralVision:()=>got.push('pulse'),
  mobs:[0,1,2,3,4,5],surfaceAt:()=>({floor:91,solid:false}),BASIC_POTION:'I',CLEAR_POTION:'II',POTION:'eco',
  ItemStack:class{constructor(item){this.id=item}},umbralMusic:{restart(){got.push('music');return true}},
  adminBiomeTrip:(_,id,cave)=>visits.push([id,cave])});
 vm.runInContext(read(bp+'WARLAND_Dark_BP/scripts/void-config.js').replaceAll('export ',''),ctx);
 const caves=read(bp+'WARLAND_Dark_BP/scripts/umbral-caverns.js');
 vm.runInContext(caves.slice(caves.indexOf('const caveHabitats'),caves.indexOf('];',caves.indexOf('const caveHabitats'))+2),ctx);
 vm.runInContext(code.slice(code.indexOf('export async function menu('),code.indexOf('// After the construction ticket')).replace('export ',''),ctx);
 async function browse(op,dim,...steps){
  const forms=[];
  const p={op,isValid:true,dimension:{id:dim,spawnEntity:(kind,pos)=>got.push([kind,pos.x,pos.y,pos.z])},
   location:{x:0,z:0},getViewDirection:()=>({x:1,z:0}),getComponent:()=>({container:{addItem:item=>{got.push(item.id)}}}),sendMessage(){},
   show(form){
    forms.push(form);
    assert.match(form.heading,/^WL > /);
    for(const {text,icon} of form.rows)assert.ok(exists(icon),text+' '+icon);
    const step=steps.shift();
    if(typeof step==='function')return step(p);
    if(!step)return {canceled:true};
    const selection=form.rows.findIndex(row=>row.text===step);
    assert.ok(selection>=0,step);
    return {selection};
   }};
  await ctx.menu(p);assert.equal(steps.length,0);return forms;
 }
 return {browse,visits,got};
}
test('Umbral · misma lista privada por comando o Bitácora y permisos al pulsar',async()=>{
 const {browse,got}=loadUmbral();
 assert.equal((await browse(false,'overworld')).length,0);
 const [outside]=await browse(true,'overworld');
 assert.deepEqual(outside.rows.map(r=>r.text),['Entrar al Umbral','Claridad I · Prueba','Claridad II · Prueba','Ecolocalizador · Reutilizable','Cerrar']);
 for(const edit of [p=>p.op=false,p=>p.isValid=false,p=>p.dimension.id='end'])await browse(true,'overworld',p=>{edit(p);return {selection:0}});
 await browse(true,'overworld',()=>({canceled:true,selection:0}));
 assert.deepEqual(got,[]);
 for(const {text} of outside.rows)await browse(true,'overworld',text);
 assert.deepEqual(got,['enter','I','II','eco']);
 const [guest]=await browse(false,'end','Reanudar música');
 assert.deepEqual(guest.rows.map(r=>r.text),['Brújula · Prueba','Reanudar música','Cerrar']);
 assert.match(guest.detail,/Claridad II · 2 s/);
 assert.equal(got.at(-1),'music');
});
test('Umbral · ocho destinos, seis invocaciones y navegación completa sin selección accidental',async()=>{
 const {browse,visits,got}=loadUmbral();
 const open='Explorar biomas',cave='Cuevas del Vacío',summon='Invocar criaturas',back='Volver';
 const frames=await browse(true,'end',open,cave,back,back,summon,back,'Cerrar');
 assert.equal(frames.length,7);
 assert.equal(visits.length+got.length,0);
 for(const [i,{text}] of frames[1].rows.slice(0,5).entries()){
  await browse(true,'end',open,text);assert.deepEqual(visits.at(-1),[['roots','ash','silent','watch','sepulcher'][i],false]);
 }
 for(const [i,{text}] of frames[2].rows.slice(0,3).entries()){
  await browse(true,'end',open,cave,text);assert.deepEqual(visits.at(-1),[['garden','opal','pool'][i],true]);
 }
 for(const [i,{text}] of frames[5].rows.slice(0,6).entries()){
  await browse(true,'end',summon,text);assert.deepEqual(got.at(-1),[i,8,92,0]);
 }
 assert.equal(got.length,6);assert.equal(visits.length,8);
});
test('Menús · lector desplazable, arte y listas sin segundo panel gris',()=>{
 const routes=controls(journal.route);
 const fallback=routes['normal@server_form.long_form'].bindings.at(-1).source_property_name;
 for(const [name,prefix] of [['list','WL > '],['reader','WL / ']]){
  assert.ok(fallback.includes(prefix));
  const active=routes[name+'@warland_book.'+name].bindings.at(-1).source_property_name;
  assert.equal(active,"(not ((#title_text - '"+prefix+"') = #title_text))");
  assert.ok(Object.keys(controls(journal[name])).some(k=>k.endsWith('@common.scrolling_panel')));
 }
 const list=Object.values(controls(journal.list));
 for(const title of ['El Umbral','Biomas del Umbral','Cuevas del Vacío','Criaturas del Umbral','Cajero','Remache de asta','Plaza de los Dos Soles']){
  const matches=list.filter(n=>n.texture&&n.bindings?.at(-1).source_property_name==="(#title_text = 'WL > "+title+"')");
  assert.equal(matches.length,1,title);assert.ok(exists(matches[0].texture));
 }
 assert.equal(controls(journal.reader_body).options.collection_name,'form_buttons');
 const venue=bp+'WARLAND_Venue_BP/scripts/bedrock/';
 assert.doesNotMatch(read(venue+'PlayerJournal.js'),/WL \/ /);
 for(const name of readdirSync(venue)){
  if(!name.endsWith('.js'))continue;
  const s=read(venue+name);
  assert.doesNotMatch(s,/new MessageFormData\(/);
  for(const [,arg] of s.matchAll(/new ActionFormData\(\)\.title\((.{5})/g))assert.match(arg,/^'WL [/>]/,name);
 }
});
function schedule(){
 const state={meteorAuto:false,meteorHours:6,smithAuto:true,visits:true,smithMode:'hours',smithHours:8,smithMeteors:2,smithMinutes:35,colossiAuto:false,colossiHours:12,colossiSpecies:'biome',riftAuto:true,riftHours:8,nextRift:100};
 const saved=[],screens=[];
 const ctx=vm.createContext({ActionFormData:Form,ModalFormData:Form,requireVenueOperator:p=>{if(!p.op)throw Error('permisos')},
  speciesLabels:new Proxy({},{get:(_,key)=>key}),showForm:(p,f)=>{screens.push(f);return p.show(f)},eventSettings:()=>state,updateSchedule:(_,patch,trial=false)=>saved.push([JSON.parse(JSON.stringify(patch)),trial])});
 const code=read(bp+'WARLAND_Venue_BP/scripts/bedrock/EventMenus.js');
 vm.runInContext(code.slice(code.indexOf('const species =')).replaceAll('export ',''),ctx);
 return {saved,state,screens,edit:(category,...steps)=>ctx.editSchedule({op:true,show(form){
   const action=steps.shift();
   if(typeof action==='function')return action(this);
   if(form.submit){assert.match(form.heading,/^WL_VALUE\|/);return {formValues:[action]}}
   assert.match(form.heading,/^WL \/ /);
   if(action===undefined)return {canceled:true};
   const selection=form.rows.findIndex(r=>r.text.startsWith(action));assert.ok(selection>=0,action);return {selection};
 }},category)};
}
test('Reloj de eventos · cuatro configuraciones, teclado, listas y guardado explícito',async()=>{
 const {edit,saved}=schedule();
 await edit(0,'Aparición','Intervalo','2,5','Guardar');
 await edit(1,'Visitas','Disparador','Meteoritos','Meteoritos por','7','Estancia','45','Guardar');
 await edit(2,'Criatura','astral_centipede','Guardar');
 await edit(3,'Ensayo','Guardar');
 assert.deepEqual(saved,[[{meteorAuto:true,meteorHours:2.5},false],[{visits:false,smithAuto:true,smithMode:'meteors',smithHours:8,smithMeteors:7,smithMinutes:45},false],[{colossiAuto:false,colossiHours:12,colossiSpecies:'astral_centipede'},false],[{riftAuto:true,riftHours:8},true]]);
});
test('Reloj de eventos · no escribe al cancelar, con valor inválido, permiso retirado o sesión obsoleta',async()=>{
 const {edit,saved,state,screens}=schedule();
 await edit(0,'Aparición','Cancelar');
 await edit(1,'Meteoritos por','2.5');
 assert.match(screens.at(-1).detail,/enteros/);
 await edit(3,'Intervalo','999');
 assert.match(screens.at(-1).detail,/720/);
 await assert.rejects(edit(1,p=>{p.op=false;return {selection:6}}),/permisos/);
 await assert.rejects(edit(3,()=>{state.nextRift++;return {selection:3}}),/cambió/);
 assert.equal(saved.length,0);
});
