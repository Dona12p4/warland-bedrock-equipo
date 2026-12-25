import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const read=file=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+file+'.js','utf8')
 .replace(/^import .+\r?\n/gm,'').replace(/\bexport /g,'');

for (const preview of [false,true]) test('Criaturas conserva cada ficha al volver en '+(preview?'vista previa':'día uno'),()=>{
 const book=vm.createContext({world:{getAllPlayers:()=>[]}});
 for(const file of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora'])
  vm.runInContext(read(file),book);
 const sheet=book.journal({w3:{getPlayDay:()=>1}},{getDynamicProperty:()=>undefined},{},{},
  preview?'library/preview/1':'library/open/1',preview,{});
 const items=Array.from(sheet.rows.slice(0,-1));
 const keys=items.map(x=>x.guideKey);
 assert.ok(items.length>=35 && keys.every(Boolean));
 assert.equal(new Set(keys).size,items.length);
 if(!preview) assert.ok(items.filter(i=>i.text==='???').length>1);
 for(const item of items){
  const rows=Array.from(book.paginate(sheet,item.guideKey).rows);
  assert.equal(rows.shift().text,'Volver');
  const index=rows.findIndex(row=>row.resumeHere);
  assert.ok(index>=0 && index<5);
  assert.equal(rows.filter(row=>row.resumeHere).length,1);
  const {resumeHere,...row}=rows[index];
  assert.deepEqual(row,{...item});
  const first=keys.indexOf(rows[0].guideKey);
  assert.deepEqual(rows.map(i=>i.guideKey),keys.slice(first).concat(keys.slice(0,first)));
 }
 assert.deepEqual(book.paginate(sheet,'ausente'),book.paginate(sheet));
 assert.ok(sheet.rows.every(row=>!row.resumeHere));
});

test('Paleta de equipos enlaza los 16 tonos y cuatro acciones sin cruces',()=>{
 const ui=JSON.parse(fs.readFileSync('tools/warland_api/integrado/equipos/ui/warland_team_palette.json','utf8'));
 const container=ui[ui.namespace].controls.find(row=>row.opciones).opciones;
 assert.equal(container.factory.name,'buttons');
 assert.equal(container.factory.control_ids.button,ui.namespace+'.opcion');
 assert.equal(container.collection_name,'form_buttons');
 assert.ok(!JSON.stringify(ui.opcion).includes('"collection_index"'));
 const codes=[...'0123456789ABCDEF',null,'Sin color','Editar nombre','Guardar'];
 assert.equal(ui.opcion.controls.length,codes.length);
 const bounds=[];
 for(const [i,entry] of ui.opcion.controls.entries()){
  const [slot]=Object.values(entry), hit=slot.controls[0].hit;
  const match=slot.bindings.find(b=>b.target_property_name==='#visible');
  assert.equal(match.source_property_name,i===16?"(#form_button_texture = 'textures/ui/bitacora/team')":
   "(#form_button_text = '"+codes[i]+"')");
  assert.ok(hit.button_mappings.some(b=>b.to_button_id==='button.form_button_click'));
  const [x,y]=hit.offset,[w,h]=hit.size;
  assert.equal(slot.offset[1]+i*ui.opcion.size[1],0);
  assert.ok(x>=0&&y>=0&&x+w<=280&&y+h<=172);
  for(const [l,t,r,b] of bounds)assert.ok(x>=r||x+w<=l||y>=b||y+h<=t);
  bounds.push([x,y,x+w,y+h]);
 }
 assert.match(read('inventory-menu'),/button\('Pintar · '.+art\+'team'\)\.button\('Sin color'\)\.button\('Editar nombre'\)\.button\('Guardar'\)/);
});

test('El Pasado conserva el origen y sincroniza la vista antes del cambio de dimensión',async()=>{
 const code=read('past');
 const enter=code.slice(code.indexOf('async function enterPast('),code.indexOf('const cameraReleases'));
 const intro=vm.runInNewContext(read('past-intro-policy')+'\nPAST_INTRO');
 for(const mode of ['guide','film','intacto','local','pausa']){
  const normal=mode==='intacto',local=mode==='local',events=[];
  const p={id:'test',location:{x:1,y:2,z:3},dimension:{id:local?'past':'world'},camera:{fade(){}},
   getDynamicProperty:()=>mode==='film'?'film':'guide',setDynamicProperty(){},setGameMode(){},
   teleport(at,opts){events.push([opts.dimension?.id??'local',opts.rotation.y]);this.location=at;}};
  let paused=false;
  const noop=()=>{},yes=()=>true;
  const ctx=vm.createContext({busy:new Set(),canStart:yes,storyPaused:()=>paused,pastOperator:yes,region:async()=>({id:'past'}),
   alive:yes,heart:()=>false,caveLanding:()=>intro.spawn,saveOrigin:()=>events.push('origin'),wait:async t=>{if(mode==='pausa'&&t===3)paused=true;},
   inPast:()=>local,firstKey:'first',PAST_INTRO:intro,PAST:{entrance:{}},offsetPoint:()=>({}),safeLanding:yes,
   explorationMode:noop,lastSafe:new Map(),dryGround:new Map(),dryPersistAt:new Map(),dryKey:'dry',travel:new Map(),
   fog:noop,music:{update:noop},wind:{update:noop},guide:{forget:noop},stormActive:noop,rearmBridge:noop,
   releaseRegions:noop,notice:noop,audit:(kind)=>assert.notEqual(kind,'entry_error')});
  vm.runInContext(enter,ctx);
  assert.equal(await ctx.enterPast(p,normal,true,true),mode!=='pausa');
  const expected=['origin'];
  if(mode==='guide'||mode==='pausa')expected.push(['local',90]);
  if(mode!=='pausa')expected.push(['past',normal?-90:90]);
  assert.deepEqual(events,expected,mode);
  assert.equal(ctx.busy.size,0);
 }
});
