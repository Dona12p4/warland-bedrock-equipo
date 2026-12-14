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
assert.deepEqual(buttons(page('library/open/0')),['Warcoins','Parcelas','Equipos','Tienda','Volver']);
const pageIds=id=>Array.from(page('library/open/0/'+id).rows,x=>x.id);
assert(pageIds('warcoins').includes('warland:cajero')&&!pageIds('warcoins').includes('guide:insurance'));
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
assert.equal(creatureIcons.length,32);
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
 const sealed=rows.filter(row=>!confetti.includes(row));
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
assert.deepEqual(buttons(page('library/open')),['Fundamentos','Criaturas','Objetos','Mundos','Eventos','Forja astral','Deportes','Volver']);
const unlocked=()=>buttons(page('library/open/1')).filter(t=>t!=='???'&&t!=='Volver');
assert.deepEqual(unlocked(),[]);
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
assert.equal(unlocked().length,0);
const ids=new Set();
const resourceRoot='packs/resource_packs/';
const book=JSON.parse(fs.readFileSync(resourceRoot+'WARLAND_Cajero_RP/ui/warland_book.json','utf8'));
const grids=book.diagram_entry.controls.filter(o=>/^g[0-8]$/.test(Object.keys(o)[0]));
const texture=path=>fs.readdirSync(resourceRoot).some(pack=>fs.existsSync(resourceRoot+pack+'/'+path+'.png'));
for(let i=0;i<7;i++){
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
  assert.equal(new Set(all.map(r=>r.page)).size,68);
  sections=all.filter(r=>r.page.startsWith('library/preview/2/'));
 }
 if(i>3)assert.deepEqual(buttons(page('library/open/'+i)),[...sections.map(row=>row.text),'Volver']);
 for(const row of sections){
  const id=row.page.split('/').at(-1),data=page(row.page,true);
  assert(!ids.has(id),id);ids.add(id);
  assert.equal(data.title,row.text);
  assert(texture(row.icon),row.icon);
  assert.equal(data.rows[0].page,'library/preview/'+i);
  if(data.recipe)assert(data.rows[1].slot==='out'&&data.rows[1].text===row.text);
 }
}
assert.equal(ids.size,vm.runInContext('entries.length',context));
assert.equal(grids.length,9);
assert.equal(vm.runInContext('entries.filter(row=>row[4]).length',context),23);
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
assert.throws(()=>context.validateTeamName('§6Dona §bAmiguitos'));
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
assert.deepEqual(buttons(sample).slice(0,4),['Volver','Núcleo del meteorito','Lingote de Luz','Lingote de Oscuridad']);
assert(context.paginate(sample).rows.some(r=>r.token?.endsWith('§l§rnúcleos del meteorito')&&r.page.endsWith('/warland_meteor:core')));
const decode=(value,keys)=>[...keys].reduce((n,k,i)=>value.includes('§'+k)?n+(1<<i):n,0);
let maxHeight=0,orphan=[];
const pages=[...graph.byId.values()];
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
assert.equal(pages.length,153);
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
 if(pattern)assert.equal(pattern[0],card.body);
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
assert.equal(Object.keys(patterns).length,30);
assert.equal(checked.size,69);console.log('PASS diagrams',visited.size,checked.size);
assert.equal(page('library/open/5/warland_meteor:colossus_fragment/build').rows[3].slot,'origin_static');
assert.equal(page('library/preview/5/warland_meteor:colossus_fragment/build',true).rows[3].slot,'origin');
assert(!page('library/open/2/warland:geoda_eco/build').guide);
assert.match(JSON.stringify(book.reference_entry),/button.form_button_click/);
assert.equal(book.reference_body.controls[0].links.factory.control_ids.button,'warland_book.reference_entry');
console.log('PASS',pages.length,'guide entries with links and discovery guards');
