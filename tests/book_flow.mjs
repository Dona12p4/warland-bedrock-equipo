import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context=vm.createContext({plotZones:()=>[],teamFor:(teams,id)=>teams.find(t=>t.members.includes(id)),CONFIG:{chunksPerMember:4},world:{getAllPlayers:()=>[]}});
const source=file=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+file+'.js','utf8').replace(/^import .+\r?\n/gm,'').replace(/\bexport /g,'');
for(const file of ['warland3/domain','forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links','bitacora'])vm.runInContext(source(file),context);
const t=Date.now(),acct=context.createAccount('player','uno',false),today=context.localDay(t),defs={easy:{id:'e',target:600000},medium:{id:'m',target:8},hard:{id:'h',target:16}};
context.assignDailyMissions(acct,t,defs);
const day=acct.days[today];
const ctx={teams:[],w3:{sync(){},repo:{get:()=>acct}},records:new Map()},r={id:'player',playMs:1234,kills:9,deaths:2,mobs:91};
let pin;
const p={name:'uno',getDynamicProperty:()=>pin,setDynamicProperty:(_,v)=>pin=v};
const page=(key,adm=false)=>context.journal(ctx,p,r,acct,key,adm,{});
const buttons=data=>Array.from(data.rows,r=>r.text);
assert(!buttons(page('main')).includes('Todas'));
assert.equal(page('main').rows[2].page,'library/open');
assert.equal(page('guide').title,'Guía');
assert.equal(page('library/open').rows.at(-1).page,'profile');
assert.deepEqual(buttons(page('library/open/0')),['Warcoins','Parcelas','Equipos','Tienda','Cajero','La Cuna','Primer Mandato','Seguro','Misiones diarias','Delimitador','Volver']);
const pageIds=id=>Array.from(page('library/open/0/'+id).rows,x=>x.id);
assert(pageIds('warcoins').includes('warland:cajero')&&pageIds('warcoins').includes('guide:insurance'));
assert(pageIds('market').includes('guide:insurance')&&!pageIds('market').includes('warland:cajero'));
assert(!buttons(page('profile')).includes('Administración'));
assert(buttons(page('main',true)).includes('Administración'));
assert.equal(context.paginate(page('profile'),0).rows.length,15);
assert.equal(page('profile').body,p.name);
assert(!buttons(page('profile')).includes('Volver'));
assert.equal(page('profile',true).rows.length,15);
assert.equal(page('profile').rows[14].text,'§5§r10');
assert.doesNotMatch(page('plots').body,/m²/);
assert(!buttons(page('progress')).some(t=>t.includes('Supervivencia')));
assert(!buttons(page('library/preview/2',true)).includes('Garra'));
page('main').rows[6].run();
assert.equal(pin,today+':easy');
context.advanceMission(acct,t,'medium','m',2);context.advanceMission(acct,t,'hard','h',9);
assert.equal(day.medium.progress+day.hard.progress,0);
day.hard.progress=16; // preserve historical progress, defer its payment
assert.throws(()=>context.claimMission(acct,t,'hard'));
context.advanceMission(acct,t,'easy','e',600000);
context.rewardCompletedMissions(acct,t);assert.equal(acct.balance,1);
assert.equal(context.activeMission(day),'medium');assert.match(page('main').body,/Enemigos/);
context.advanceMission(acct,t,'medium','m',8);context.rewardCompletedMissions(acct,t);
assert.equal(acct.balance,6);assert.equal(context.rewardCompletedMissions(acct,t).length,0);
assert.equal(context.activeMission(day),undefined);
assert(!buttons(page('library/preview')).includes('Vista de administrador'));
assert(!buttons(page('library/preview/1')).includes('Impostor'));
assert(buttons(page('library/preview/1',true)).includes('Impostor'));
const creatureIcons=page('library/preview/1',true).rows.slice(0,-1).map(r=>r.icon);
assert.equal(creatureIcons.length,39);
for(const r of page('library/preview/1',true).rows.slice(0,-1)){
 const art=page(r.page,true).rows[0].icon;
 assert.equal(art,r.icon.replace('/mob_','/motion_'));
 assert(fs.existsSync('packs/resource_packs/'+(art.includes('ui/grutas/')?'WARLAND_Dark_RP':'WARLAND_Cajero_RP')+'/'+art+'.png'));
}
for(const group of [1,2,3]){
 let rows=page('library/open/'+group).rows.slice(0,-1);
 if(group===2){
  assert.deepEqual(Array.from(rows,r=>r.text),['Armaduras','Armas','Picos','Materiales','Exploración del Umbral','Accesorios','Utilidades y decoración']);
  const items=rows.flatMap(r=>page(r.page).rows.slice(0,-1));
  assert(items.every(r=>r.guideJump));
  assert.equal(items.filter(r=>r.page.startsWith('library/open/5/')).length,31);
  rows=items.filter(r=>r.page.startsWith('library/open/2/'));
 }
 const confetti=rows.filter(row=>row.page==='library/open/2/hog:confetti_gun');
 assert.equal(confetti.length,group===2?1:0);
 if(group===2){
  const card=page(confetti[0].page);
  assert.equal(confetti[0].text,'Lanzador de confeti');
  assert.equal(confetti[0].icon,'textures/items/confetti_gun');
  assert(fs.existsSync('packs/resource_packs/WARLAND_Fireworks_RP/'+confetti[0].icon+'.png'));
  assert(card.recipe && card.body==='grid');
  assert.deepEqual(buttons(card).slice(3,8),['Tinte rojo','Tinte verde','Tinte azul','Papel','Pólvora']);
 }
 const start=new Set(['library/open/2/hog:confetti_gun','library/open/2/warland:alarma','library/open/2/plush','library/open/3/past']);
 assert.equal(rows.filter(row=>start.has(row.page)).length,[0,0,3,1][group]);
 const sealed=rows.filter(row=>!start.has(row.page));
 assert(sealed.length>0&&sealed.every(row=>row.text==='???'&&row.icon.includes('/locked_')));
 for(const row of sealed)assert(fs.existsSync('packs/resource_packs/WARLAND_Cajero_RP/'+row.icon+'.png'),row.icon);
}
context.world.getDynamicProperty=k=>k==='warland:guide_all';
assert(buttons(page('library/open/1')).includes('Impostor'));
assert(!buttons(page('library/open')).includes('Vista de administrador'));
assert(page('library/open/2/warland:peto_del_osario').recipe);
context.world.getDynamicProperty=()=>false;
assert(!page('library/open/2/warland:peto_del_osario').recipe);
assert.equal(new Set(creatureIcons).size,creatureIcons.length);
for(const icon of creatureIcons)assert(fs.existsSync('packs/resource_packs/'+(icon.includes('ui/grutas/')?'WARLAND_Dark_RP':'WARLAND_Cajero_RP')+'/'+icon+'.png'),icon);

assert(page('library/preview/2/warland:peto_del_osario',true).recipe);
assert(!page('library/preview/2/warland:peto_del_osario').recipe);
assert.equal(context.available(7,{umbral:[2,1]}).length,4);
assert.equal(context.available(8,{umbral:[2,1]}).length,5);
{
 const early=['past','warland:alarma','plush'];
 const later=['umbral','warland:peto_del_osario','warland:espada_espectral_prueba','warland:vision_umbral','warland:brujula_umbral_prueba','warland:claridad_umbral_i','warland:claridad_umbral'];
 const ids=(day,visits)=>new Set(context.available(day,undefined,new Set(visits)).map(r=>r[0]));
 for(const id of early)assert.ok(ids(1).has(id),id);
 for(const id of later){
  assert(!ids(14,['atlas_bosque_amatista']).has(id),id);
  assert(ids(15).has(id)&&ids(2,['atlas_pool']).has(id),id);
 }
 assert(!ids(30).has('atlas_pool')&&!ids(30).has('warland:astado'));
 const past=page('library/open/3/past/info').body;
 assert.match(past,/Resta los 2 WC/);
 assert.match(past,/horario de Colombia/);
 for(const key of ['claridad_umbral_i','claridad_umbral']){
  const entry=page('library/preview/2/warland:'+key+'/info',true);
  assert.match(entry.body,/ceguera y la oscuridad/);
 }
 const arcade=page('library/open/2/guide:arcade/info');
 assert.equal(arcade.rows[0].icon,'textures/items/claw_machine');
 assert(page('library/open/2/plush/build').rows.some(r=>r.page?.endsWith('/guide:arcade/info')));
 for(const id of ['nacar_cuarzo','resina_lucida','fulgor_crudo']){
  const cells=page('library/preview/2/warland:'+id+'/build',true).rows;
  assert.equal(cells[2].icon,'textures/ui/bitacora/diagram/hand',id);
 }
 const rooms=()=>Array.from(page('library/open/3').rows,x=>x.page);
 const old=p.getDynamicProperty;
 p.getDynamicProperty=k=>k==='warland:biomas_1'?'atlas_garden':undefined;
 assert(rooms().includes('library/open/3/guide:garden'));
 assert(!rooms().includes('library/open/3/guide:hollow'));
 assert.equal(page('library/open/3/umbral').title,'El Umbral');
 p.getDynamicProperty=old;
 assert(!rooms().includes('library/open/3/guide:garden'));
 assert.equal(page('library/preview/3',true).rows.length,9);
}
for(let i=0;i<=6;i++){
 const data=page('library/preview/'+i,true);
 assert(!buttons(data).some(t=>t.includes('Viajar')));
 const sheet=context.paginate(data,0);
 assert(sheet.footer && sheet.rows[0].text==='Volver');
 const selected=[];
 for(let index=0;index<20;index++){
  const slice=context.paginate(data,index);
  assert.equal(slice.rows.length,data.rows.length);
  assert(!slice.rows.some(r=>r.offset||['Anterior','Siguiente'].includes(r.text)));
  selected.push(...Array.from(slice.rows.slice(1).filter(r=>!r.offset),r=>r.text));
  if(!slice.rows.some(r=>r.offset===1))break;
 }
 assert.deepEqual(selected,Array.from(buttons(data).slice(0,-1)));

}
assert.deepEqual(buttons(page('library/open')),['Fundamentos','Criaturas','Biomas','Objetos','Mundos','Eventos','Forja astral','Deportes','Volver']);
const unlocked=()=>buttons(page('library/open/1')).filter(t=>t!=='???'&&t!=='Volver');
assert.deepEqual(unlocked(),[]);
const sealedCreatures=page('library/open/1').rows.slice(0,-1);
const recordsForSeal=[...context.guideIndex().byId.values()].filter(r=>r.chapter===1);
assert.equal(sealedCreatures.length,39);
const reasons={};
for(const [i,row] of sealedCreatures.entries()){
 const key=recordsForSeal[i].id,route=context.lockedRoute(1,key);
 assert.ok(row.page.endsWith('/'+route),key);
 const hint=page(row.page).body;
 assert.ok(hint&&!hint.includes('avanzar la línea'),key);
 reasons[route]=(reasons[route]||0)+1;
}
assert.deepEqual(reasons,{'locked-week':12,'locked-guardian':2,'locked-beast':5,'locked-rift':6,'locked-sighting':12,'locked-future':2});
assert.ok(!context.guideIndex().read('warland:thermal_creeper_prototype').runs.some(([msg,id])=>msg==='calor'&&id==='warland:coraza_eco'));
const props=new Map();
p.getDynamicProperty=k=>props.get(k);
context.world.getDynamicProperty=k=>props.get(k);
props.set('warland_venue:observed_geode_colossus',true);
assert.deepEqual(unlocked(),['Coloso de Geoda']);
props.set('warland_venue:rift_session','{');
assert.equal(unlocked().length,1);
for(const phase of ['building','open','reward','closing']){
 props.set('warland_venue:rift_session',JSON.stringify({phase}));
 assert.equal(unlocked().length,['open','reward'].includes(phase)?7:1);
}
props.clear();
props.set('warland:wildlife_1','warland_venue:rift_stalker');
assert.equal(unlocked().length,0,'Safari keeps the sighting, but the entry still follows the rift phase');
props.clear();
assert.equal(unlocked().length,0);
for(const [id,title,offering,reward] of [
 ['astado','El Astado','resina_lucida','corona_resina'],
 ['quebramareas','Quebramareas','fulgor_crudo','perla_tormenta']
]){
 const boss='warland:'+id,prize='warland:'+reward;
 const path='library/open/1/'+boss,drop='library/open/2/'+prize;
 assert(!page(path).guide&&!page(drop).guide);
 props.set('warland:wildlife_1',boss);
 assert.deepEqual(unlocked(),[title]);
 assert.equal(page(path).title,title);
 assert(page(path).rows.some(r=>r.page===drop));
 assert(page('library/open/2/section-umbral').rows.some(r=>r.page===drop));
 assert(page(drop).rows.some(r=>r.page===path));
 assert(page(drop).visual.cells.some(r=>r.slot==='origin'&&r.page===path+'/info'));
 assert(page('library/preview/1/'+boss,true).rows.some(r=>r.id==='warland:'+offering));
 assert.equal(page('library/open/2/section-umbral').rows.filter(r=>r.page===drop).length,1);
 props.clear();
}
const eventHelp=['warland_meteor:core',...['chest','crystal','astral_siphon','kinetic_leap','counter_aegis','hook_reach','hook_reel','zephyr_current','zephyr_burst'].map(s=>'guide:'+s)];
const eventIndex=()=>page('library/open/4').rows.slice(0,-1);
assert.equal(eventIndex().length,19);
assert.equal(new Set(eventIndex().map(r=>r.icon)).size,19);
for(const key of eventHelp)assert(eventIndex().some(row=>row.page==='library/open/4/'+key),key);
const booksCard=page('library/open/4/event_books');
for(const key of eventHelp.slice(3)){
 assert(booksCard.runs.some(([word,target])=>target===key),key+' inline');
 const current=page('library/open/4/'+key);
 assert(current.runs.some(([word,target])=>target==='event_books'),key+' back link');
}
assert.match(booksCard.body,/agáchate/i);
assert.match(booksCard.body,/piedra/i);
assert.doesNotMatch(booksCard.body,/yunque/i);
assert.match(page('library/open/4/warland_meteor:astral_repair_core').body,/yunque/i);
assert.match(page('library/open/4/guide:chest').body,/25 PV.*30 s/);
const ids=new Set();
const resourceRoot='packs/resource_packs/';
const book=JSON.parse(fs.readFileSync(resourceRoot+'WARLAND_Cajero_RP/ui/warland_book.json','utf8'));
const grids=book.diagram_entry.controls.filter(o=>/^g[0-8]$/.test(Object.keys(o)[0]));
const texture=path=>fs.readdirSync(resourceRoot).some(pack=>fs.existsSync(resourceRoot+pack+'/'+path+'.png'));
for(let i=0;i<8;i++){
 let sections=page('library/preview/'+i,true).rows.slice(0,-1);
 if(i===2){
  const all=sections.flatMap(r=>{
   assert(texture(r.icon),r.icon);
   const group=page(r.page,true);
   assert.equal(group.rows.at(-1).page,'library/preview/2');
   assert.equal(group.title,r.text);
   if(r.text==='Picos')assert.deepEqual(Array.from(group.rows.slice(0,-1),r=>r.text),['Pico de Raíz','Pico de Brasa','Pico de Eco','Pico de Corona']);
   if(r.text==='Armas')assert.equal(group.rows.length,8);
   if(r.text==='Armaduras')assert.equal(group.rows.length,34);
   return group.rows.slice(0,-1);
  });
  assert.equal(new Set(all.map(r=>r.page)).size,84);
  sections=all.filter(r=>r.page.startsWith('library/preview/2/'));
 }
 if(i===7){assert.equal(sections.length,18);assert.deepEqual(buttons(page('library/open/7')),[...Array(18).fill('???'),'Volver'])}else if(i>3)assert.deepEqual(buttons(page('library/open/'+i)),[...sections.map(row=>row.text),'Volver']);
 for(const row of sections){
  const id=row.page.split('/').at(-1),data=page(row.page,true);
  assert(!ids.has(id),id);ids.add(id);
  assert.equal(data.title,row.text);
  assert(texture(row.icon),row.icon);
  assert.equal(data.rows[0].page,'library/preview/'+i);
  if(data.recipe)assert(data.rows[1].slot==='out'&&data.rows[1].text===row.text);
 }
}
const forgeHelp=['warland_venue:molt_claw',...['colossus_fragment','centipede_fragment','zephyr_feather','raw_light_ingot','raw_dark_ingot','raw_resonant_geode_alloy','raw_tempered_chitin_alloy'].map(s=>'warland_meteor:'+s)];
const support=[...forgeHelp,'warland:cajero'];
for(const [i,count] of [[0,10],[5,40],[6,7]]){
 const section=page('library/open/'+i).rows.slice(0,-1);
 assert.equal(section.length,count);
 assert.equal(new Set(section.map(row=>row.icon)).size,count);
 if(i===5)for(const locale of ['es_ES','es_MX']){
  const names=new Map(fs.readFileSync(resourceRoot+'WARLAND_Venue_RP/texts/'+locale+'.lang','utf8').split(/\r?\n/).map(line=>line.split('=')));
  for(const {page:url,text} of section){
   const id=url.split('/').at(-1);
   if(id!=='guide:forge')assert.equal(text,names.get('item.'+id+'.name'),locale+' '+id);
  }
 }
}
const indexNotes=[...eventHelp,...support,...['lobby','missions','mandate','insurance','claim_tool','locker','forge','ash','garden','hollow','mist','roots','vault'].map(s=>'guide:'+s)];
assert.deepEqual([...ids].filter(id=>id.startsWith('guide:')||id==='warland_meteor:core'||support.includes(id)).sort(),indexNotes.sort());
assert.deepEqual(new Set([...ids].filter(id=>!indexNotes.includes(id))),new Set(vm.runInContext('entries.map(r=>r[0])',context)));
assert.equal(grids.length,9);
assert.equal(vm.runInContext('entries.filter(row=>row[4]).length',context),38);
ctx.teams.push({name:'Test',members:['player'],owner:'player',claims:[],invites:{}});
assert(!buttons(page('team-manage')).some(s=>/parcela|límites/i.test(s)));
assert(!buttons(page('land')).some(s=>/equipo|invitar/i.test(s)));
const pace=source('past').split('const paceKey=')[1].split('world.afterEvents.playerSpawn')[0];
vm.runInContext('const paceKey='+pace,context);
const movement={currentValue:0.15,setCurrentValue(n){this.currentValue=n}};
const walker={id:1,isSprinting:true,getComponent:()=>movement,getDynamicProperty:()=>pin,setDynamicProperty:(_,v)=>pin=v};
pin=undefined;context.walkingPace(walker,true);context.walkingPace(walker,true);
assert(Math.abs(movement.currentValue*1.3-.075)<.00001);
movement.currentValue=.15;context.walkingPace(walker,true);
assert(Math.abs(movement.currentValue*1.3-.075)<.00001);
walker.isSprinting=false;context.walkingPace(walker,true);
assert.equal(movement.currentValue,.075);
context.walkingPace(walker,false);assert.equal(movement.currentValue,.15);assert.equal(pin,undefined);
console.log('PASS: journal navigation, mission order, access, calendar, payments, pace and restoration');

ctx.teams=[{name:'Vigías',members:['player'],owner:'player',claims:[],invites:{}}];
assert.match(page('members').body,/1 miembro$/);
assert.match(page('members').rows[0].icon,/crown$/);
vm.runInContext(source('team-style'),context);
assert.equal(vm.runInContext('teamNameKey',context)('§6Dona §bAmiguitos'),'dona amiguitos');
assert.equal(context.validateTeamName('§6Dona §bAmiguitos'),'§6Dona §bAmiguitos');
for(const bad of ['§kTest','§rTest','§a§bTest','Test§','Test§a','§a Test','Test§gA','A§rBc','§0Ab','A'.repeat(21)])assert.throws(()=>context.validateTeamName(bad));
assert.equal(context.validateTeamName('§6a'.repeat(20)).length,60);
const strokes=context.teamColorRanges('Dona Amiguitos');
let colored=context.paintTeamName('Dona Amiguitos',strokes[0],6);
colored=context.paintTeamName(colored,strokes[2],11);
assert.equal(colored,'§6Dona §bAmiguitos');
assert.equal(context.paintTeamName(colored,strokes[3],12),'§cD§6ona §bAmiguitos');
assert.throws(()=>context.validateTeamName('&4Dona'));
assert.throws(()=>context.validateTeamName('§6A §b'));
assert.throws(()=>context.validateTeamName('D o  ble'));
assert.throws(()=>context.validateTeamName('Dona\nAmiguitos'));
assert.match(page('roster').body,/1 integrante\n/);
assert.equal(new Set(Array.from(page('team-manage').rows,x=>x.icon)).size,4);
ctx.teams[0].members.push('second');
assert.match(page('members').body,/2 miembros$/);
ctx.teams[0].members.shift();
ctx.teams[0].invites.player=Date.now()+10000;
assert.match(page('roster').body,/1 invitación$/);

// Every new contribution is managed as a single, permission-checked zone.
const fields=vm.createContext({});
vm.runInContext(source('core')+'\nthis.zoneKey=zoneKey',fields);
const cells=(id,at)=>Array.from({length:4},(_,i)=>({dimension:'overworld',contributor:id,x:at+i%2,z:-7+(i>>1)}));
const group={members:['u','v'],owner:'u',claims:[...cells('u',8),...cells('v',10)]};
const zones=fields.plotZones(group), [home,other]=zones;
assert.equal(zones.length,2);assert.equal(home.length*256,1024);
const sig=fields.zoneKey(home),theirs=fields.zoneKey(other);
assert.throws(()=>fields.releaseZone(group,'v',home[0],sig,()=>{}),/titular/);
assert.throws(()=>fields.releaseZone(group,'u',other[2],sig,()=>{}),/cambió/);
assert.throws(()=>fields.releaseZone(group,'v',other[3],theirs,()=>{throw Error('save')}),/save/);
assert.equal(group.claims.length,8);
let writes=0;
assert.equal(fields.releaseZone(group,'v',other[3],theirs,t=>{writes++;assert.equal(t.claims.length,4)}).length,4);
assert.equal(fields.zoneKey(group.claims),sig);
assert.throws(()=>fields.releaseZone(group,'v',other[3],theirs,()=>writes++),/cambió/);
assert.equal(writes,1);
const graph=context.guideIndex();
const sample=page('library/open/5/warland_meteor:fragment');
assert.deepEqual(buttons(sample).slice(0,4),['Volver','Núcleo del meteorito','Lingote de Luz Refinado','Lingote de Oscuridad Refinado']);
assert(context.paginate(sample).rows.some(r=>r.token?.endsWith('§l§rnúcleos del meteorito')&&r.page.endsWith('/warland_meteor:core')));
const decode=(value,keys)=>[...keys].reduce((n,k,i)=>value.includes('§'+k)?n+(1<<i):n,0);
let maxHeight=0,orphan=[];
const pages=[...graph.byId.values()];
assert.equal(new Set(pages.map(row=>row.icon)).size,pages.length);
const textLink=(id,phrase,dest)=>{
 const row=graph.byId.get(id),article=page('library/preview/'+row.chapter+'/'+id+'/info',true);
 assert.ok(context.paginate(article).rows.some(r=>r.text===phrase&&r.guideJump&&r.id===dest),id+' → '+phrase+' → '+dest);
};
textLink('warcoins','Observatorio','past');
textLink('guide:insurance','Primer Mandato','guide:mandate');
textLink('guide:lobby','Observatorio','past');
for(const [sport,stadium,day] of [['soccer_ball','Brasa',13],['frisbee','Fulgor',17]]){
 textLink('warland:'+sport,stadium,'warland:sports_menu');
 textLink('warland:'+sport,'Reto del día '+day,'warland_venue:agenda');
}
for(const prefix of ['light','dark'])textLink('warland_meteor:'+prefix+'_ingot','lingote sin refinar','warland_meteor:raw_'+prefix+'_ingot');
// R251. Test advances from the Windows client's Mojangles and the space available in the real controls.
{
 const measure=context.textWidth;
 assert.equal(measure(' '),5);
 assert.equal(measure('su fondo sin perder de vista el'),168);
 assert.equal(measure('flkí'),19);
 const header=book.illustrated.controls.find(x=>x.name_sheet).name_sheet;
 const ordinary=book.entry.controls.find(x=>x.ordinary).ordinary;
 const caption=ordinary.controls.find(x=>x.hit).hit.controls.find(x=>x.caption).caption;
 const fits=(text,box)=>{
  const scale=box.font_scale_factor??1;let lines=1,row='';
  for(const word of text.split(' ')){
   assert(measure(word)*scale<=box.size[0],text);
   const next=row?row+' '+word:word;
   if(measure(next)*scale>box.size[0]){lines++;row=word}else row=next;
  }
  assert(lines*10*scale<=box.size[1],text+' needs '+lines+' lines');
 };
 for(const card of graph.byId.values())fits(card.title,caption);
 for(const id of ['warland_meteor:raw_dark_ingot','warland_meteor:centipede_fragment'])fits(graph.byId.get(id).title,header);
 assert(caption.offset[1]+caption.size[1]<=ordinary.size[1]);
 const sample=context.inlinePage({rows:[{}],runs:[['su fondo sin perder de vista el']]}).rows;
 assert.equal(sample.length,3);
 assert.equal(sample[2].text,'el');
}


const encodedY=(row,i)=>i+decode(row.token,'89abcdefo');
const synthetic=context.inlinePage({rows:[{}],runs:[['A\nB\r\nC\n\nD']]}).rows;
assert.deepEqual(Array.from(synthetic,(r,i)=>i&&encodedY(r,i)),[0,4,18,32,53]);
const lobbyRows=context.paginate(page('library/open/0/guide:lobby')).rows;
for(const [n,color] of ['Dorado','Violeta','Azul','Verde'].entries()){
 const i=lobbyRows.findIndex(r=>r.text.startsWith(color));
 assert.ok(i>0,color);assert.equal(encodedY(lobbyRows[i],i),4+14*n);
}
assert.match(page('library/open/0/guide:mandate').body,/días 7 y 30.*continúa tras el día 30/);
assert.match(page('library/open/0/claims').body,/\/warland:reclamar/);
const leading=context.inlinePage({rows:[{}],runs:[['\nA']]}).rows;
assert.equal(encodedY(leading[1],1),4);
assert(!graph.read('warland:brasa_en_bruto').links.includes('warland:sports_menu'));

const forgePortrait=fs.readFileSync('packs/resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora/mob_fundidor.png');
assert.equal(forgePortrait.readUInt32BE(16),112);
assert.equal(forgePortrait.readUInt32BE(20),112);
const crabRuns=graph.read('warland_venue:coastal_crab').runs;
assert.equal(crabRuns.filter(([,id])=>id==='warland_venue:molt_claw').length,1);
assert.ok(crabRuns.some(([t,id])=>t==='pinza de muda'&&id==='warland_venue:molt_claw'));
assert.ok(!crabRuns.some(([t,id])=>t==='pinzas'&&id));
const biomeCards=pages.filter(r=>r.id.startsWith('atlas_'));
assert.equal(biomeCards.length,18);
const linking=vm.runInContext("buildReferences([...entries,['atlas_mentions','Recorrido',entries.filter(([id])=>id.startsWith('atlas_')).map(row=>row[1]).join('. '),'']],category,guideRecipes)",context);
const targets=linking.read('atlas_mentions').runs.map(x=>x[1]).filter(Boolean);
assert.deepEqual([...targets],biomeCards.map(r=>r.id));
for(const [source,expected] of Object.entries({
 atlas_ash:['thermal_creeper_prototype','magma_creeper'],
 atlas_sepulcher:['apagavelas_prototype','ghost_creeper'],
 atlas_silent:['sculk_creeper','palpador_prototype','geoda_eco'],
 atlas_opal:['opalo_corona','regente'],
 atlas_garden:['resina_lucida','astado']
})){
 const links=graph.read(source).runs.map(x=>x[1]).filter(Boolean);
 for(const key of expected)assert.ok(links.some(id=>id.split(':').at(-1)===key),source+' expects '+key+' in '+links);
}
for(const [place,detail] of Object.entries({silent:'hollow',opal:'vault',garden:'garden',roots:'roots',sepulcher:'mist',ash:'ash'})){
 const dest='guide:'+detail,id='atlas_'+place;
 assert.ok(graph.read(id).links.includes(dest));
 assert.ok(graph.read(dest).runs.some(run=>run[1]===id));
 assert.notEqual(graph.byId.get(id).title,graph.byId.get(dest).title);
}
for(const r of pages){
 const {runs,links}=graph.read(r.id);
 assert.equal(runs.map(k=>k[0]).join(''),r.body);
 assert(!r.id.startsWith('minecraft:')&&!['guide:normal','guide:nether'].includes(r.id));
 assert(new Set(links).size===links.length&&!links.includes(r.id));
 const current=page('library/preview/'+r.chapter+'/'+r.id+'/info',true);
 assert.equal(current.title,r.title,r.id);
 assert.equal(current.rows.length,links.length+1);
 assert(current.rows[0].guideBack&&texture(current.rows[0].icon));
 assert(current.rows.slice(1).every(b=>b.guideJump&&b.page.startsWith('library/preview/')&&texture(b.icon)));
 for(const [,dest] of runs)if(dest)assert(links.includes(dest));
 const native=context.paginate(current),hitTargets=new Set();
 let right=0,bottom=0;
 for(const [i,run] of native.rows.entries()){
  if(!i){assert(run.guideBack);continue}
  if(run.slot){assert(run.text==='wl:'+run.slot&&(texture(run.icon)||run.icon?.startsWith('textures/items/')||run.icon?.startsWith('textures/blocks/')));continue}
  const x=decode(run.token,'01234567'),y=i+decode(run.token,'89abcdefo');
  assert.equal(run.token.replace(/§./g,''),run.text);
  assert(run.token.includes('§l')===!!run.guideJump);
  assert.equal(decode(run.token,'ghijmnpq'),run.guideJump?context.textWidth(run.text):0,'underline width for '+run.text);
  if(run.guideJump){if(run.id)hitTargets.add(run.id);else assert(page(run.page,true).recipe)}
  else assert(run.empty&&!run.page);
  if(y!==bottom){
   if(/^[.,;:!?]/.test(run.text))orphan.push([r.id,run.text]);
   assert(y>=bottom+13||bottom===0);right=0;bottom=y;
  }
  assert(x>=right,r.id+' text overlaps');
  right=x+context.textWidth(run.text);
  assert(right<=166,r.id+' right overflow');
 }
 const h=native.rows.length+decode(native.displayBody,'012345678');
 assert.equal(h,bottom+14);
 maxHeight=Math.max(maxHeight,h);
 assert.deepEqual(hitTargets,new Set(links),r.id);
}
assert.deepEqual(orphan,[]);console.log('Reading height',maxHeight);
assert(!page('library/preview/2/minecraft:diamond/build',true).recipe);
assert.equal(pages.length,198);
assert(!context.paginate(page('library/open/4/event_colossi')).rows.some(r=>r.id==='warland_meteor:geode_colossus'));
assert(!page('library/open/4/event_colossi').rows.some(r=>r.text==='Coloso de Geoda'));
props.set('warland_venue:observed_geode_colossus',true);
assert(page('library/open/4/event_colossi').rows.some(r=>r.text==='Coloso de Geoda'));
props.clear();
assert(!page('library/open/4/event_rift').rows.some(r=>r.text==='Heraldo del Eclipse'));
assert(!page('library/open/2/warland:geoda_eco').detail);
assert(!page('library/preview/2/warland:geoda_eco').detail);
assert.equal(page('library/preview/2/warland:geoda_eco',true).title,'Geoda de Eco');
assert(book.reference.controls.some(c=>c['reading@common.scrolling_panel']));
assert(!book.recipe.controls.some(c=>c['reading@common.scrolling_panel']));
assert(!JSON.stringify(book.diagram_entry).includes('"label"'));
const patterns=vm.runInContext('guidePatterns',context);
const q=Object.keys(patterns).map(id=>'library/preview/'+graph.byId.get(id).chapter+'/'+id);
const visited=new Set();
const checked=new Set();
while(q.length){
 const key=q.pop();if(visited.has(key))continue;visited.add(key);
 const card=page(key,true);
 assert(card.recipe,key);
 assert.equal(card.rows[0].slot,'back');assert.equal(card.rows[1].slot,'out');
 const pattern=patterns[key.split('/')[3]];
 if(pattern)assert.equal(pattern[0]+(pattern[2]||''),card.body);
 if(key.split('/')[3]==='warland_meteor:raw_light_ingot'){
  const center=card.rows[7];
  assert.equal(center.icon,'textures/items/echo_shard');
  assert.equal(center.slot,'g4_static');
  assert(center.empty&&!center.page&&!center.guideJump);
  assert.equal(card.rows.filter(r=>r.guideJump&&r.page.includes('/warland_meteor:fragment/')).length,8);
 }
 for(const [n,row] of card.rows.entries()){
  if(row.icon.startsWith('textures/ui/')||row.icon.includes('warland'))assert(texture(row.icon),row.icon);
  if(row.slot==='blank'){assert(row.empty);continue}
  const node=book.diagram_entry.controls.find(r=>r[row.slot])?.[row.slot];
  assert(node,row.slot);
  assert(node.offset[1]+n>=0&&node.offset[1]+n+node.size[1]<=174);
  if(row.empty){assert.equal(node.type,'panel');assert(!row.page&&!row.guideJump);continue}
  if(row.guideBack)continue;
  assert(!row.page.includes('/minecraft:'));
  assert.equal(node.type,'button');
  const child=page(row.page,true);assert.equal(child.title,row.text,row.page);
  if(/^g[0-8]$|^input$|^fuel$/.test(row.slot)){
   assert(child.recipe,row.page);checked.add(key.split('/')[3]+'/'+row.slot);
   if(pattern&&row.slot!=='fuel')assert.equal(row.page.split('/')[3],pattern[1][n-3]);
  }
  if(child.recipe)q.push(row.page);
 }
}
assert.equal(Object.keys(patterns).length,39);
assert.equal(checked.size,130);console.log('PASS diagrams',visited.size,checked.size);
assert.equal(page('library/open/5/warland_meteor:primordial_totem/build').rows[3].slot,'origin_static');
assert.match(page('library/preview/5/warland_meteor:primordial_totem/build',true).rows[3].page,/warland_meteor:gorilla\/info$/);
assert.match(page('library/open/5/warland_meteor:fragment/build').rows[2].icon,/meteor_picks$/);
assert.equal(page('library/open/5/warland_meteor:colossus_fragment/build').rows[3].slot,'origin_static');
assert.equal(page('library/preview/5/warland_meteor:colossus_fragment/build',true).rows[3].slot,'origin');
assert(!page('library/open/2/warland:geoda_eco/build').guide);
assert.match(JSON.stringify(book.reference_entry),/button.form_button_click/);
assert.equal(book.reference_body.controls[0].links.factory.control_ids.button,'warland_book.reference_entry');
// A menu can stay open while the next tier unlocks or a new day starts.
// An old response must not replace the current pin or hide a newer one.
{
 const instant=Date.UTC(2026,11,21,4,59,59,990);
 let now=instant,marker,writes=0;
 const clock=context.Date;
 context.Date=class extends Date{static now(){return now}};
 try{
  const account=context.createAccount('p','Prueba',false);
  const state={teams:[],records:new Map(),w3:{sync(){},repo:{get:()=>account}}};
  const player={getDynamicProperty:()=>marker,setDynamicProperty:(k,v)=>{assert.equal(k,'warland:book_pin');marker=v;writes++}};
  const open=()=>context.journal(state,player,{id:'p'},account,'main',false,{}).rows[6];
  const assign=()=>context.assignDailyMissions(account,now,defs);
  const stale=row=>{
   const before=[writes,marker,JSON.stringify(account)];
   assert.throws(()=>row.run(),/misión cambió/);
   assert.deepEqual([writes,marker,JSON.stringify(account)],before);
  };
  assign();
  const d=context.localDay(now);
  const early=open();
  context.advanceMission(account,now,'easy','e',500);
  early.run();assert.equal(marker,d+':easy');
  const hide=open();
  context.advanceMission(account,now,'easy','e',600000);
  assert.equal(context.rewardCompletedMissions(account,now).length,1);
  open().run();assert.equal(marker,d+':medium');
  stale(hide);
  const last=open();
  now+=20;assign();
  assert.notEqual(context.localDay(now),d);
  open().run();stale(last);
  const replaced=open();
  account.days[context.localDay(now)].easy.id='revision';
  stale(replaced);
  open().run();assert.equal(marker,undefined);
  const late=open();
  for(const [tier,id,n] of [['easy','revision',600000],['medium','m',8],['hard','h',16]]){
   context.advanceMission(account,now,tier,id,n);
   assert.equal(context.rewardCompletedMissions(account,now).length,1);
  }
  stale(late);assert.equal(account.balance,7);
 }finally{
  if(clock===undefined)delete context.Date;else context.Date=clock;
 }
}
console.log('PASS',pages.length,'guide entries with links and discovery guards');
