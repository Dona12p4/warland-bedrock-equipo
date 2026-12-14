// Disposable BDS. The menu, native form objects and command are real. Only the
// response of the absent graphical client is simulated.
import {world,system,GameMode,ItemStack} from '@minecraft/server';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {journal,guideIndex,paginate} from './components/warland_bp/bitacora.js';
const checks=[],wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
function check(name,ok,detail){checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+': '+JSON.stringify(detail))}
system.runTimeout(async()=>{
 const d=world.getDimension('overworld'),proto=ActionFormData.prototype;
 const {title,button,show}=proto;
 let p;
 const all='warland:guide_all',previous=world.getDynamicProperty(all);
 try{
  d.runCommand('tickingarea add circle 11000 190 11000 1 guide_probe true');
  await wait(40);d.runCommand('fill 10996 189 10996 11004 189 11004 stone');
  p=spawnSimulatedPlayer({dimension:d,x:11000.5,y:190,z:11000.5},'GuideReader',GameMode.Survival);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(45);
  const read=(path,admin=false)=>journal({teams:[],w3:{},records:new Map()},p,{id:p.id},{},path,admin,{});
  for(const path of ['library/preview/1','library/preview/2/section-armor','library/preview/5']){
   const all=read(path,true),names=[];
   let max=0,pages=0;
   for(let at=0;at<20;at++){
    const page=paginate(all,at);
    const now=page.rows.filter(r=>!r.offset&&r.text!=='Volver');
    max=Math.max(now.length,max);pages++;
    names.push(...now.map(r=>r.page));
    if(!page.rows.some(r=>r.offset===1))break;
   }
   check('continuous scroll '+path,pages===1&&max===all.rows.length-1&&names.join('|')===all.rows.slice(0,-1).map(r=>r.page).join('|'),{pages,max,count:names.length});
  }
  const categories=read('library/preview/2',true).rows.slice(0,-1);
  const lists=categories.map(c=>read(c.page,true).rows.slice(0,-1));
  check('seven categories for items',categories.length===7&&lists[2].length===4&&lists[0].length===33&&lists[1].length===7,categories.map(c=>c.text));
  check('all 68 canonical item links',new Set(lists.flat().map(row=>row.page)).size===68&&lists.flat().every(r=>r.guideJump&&read(r.page,true).title===r.text));
  for(const [i,row] of lists[2].entries()){
   const recipe=read(row.page,true);
   check('pick table '+i,recipe.recipe&&recipe.body==='grid'&&recipe.rows.filter(r=>r.icon==='textures/items/stick').length===2);
   const material=read(recipe.rows.find(r=>r.slot==='g0').page,true);
   check('material route '+i,material.recipe);
  }
  for(const row of [...lists[0],...lists[1]].filter(r=>!r.page.endsWith(':peto_del_osario')&&!r.page.endsWith(':espada_espectral_prueba'))){
   const card=read(row.page,true),plan=card.visual&&read(card.visual.page,true);
   check('smith '+row.text,card.visual?.cells?.length===10&&plan?.recipe&&plan.rows.some(r=>r.slot==='station'&&r.empty)&&plan.rows.some(r=>r.slot==='out'&&r.text===row.text));
  }
  const bag=p.getComponent('minecraft:inventory').container;
  p.setGameMode(GameMode.Creative);
  for(const row of lists[1]){
   const key=row.page.split('/').at(-1),original=bag.getItem(25);
   bag.setItem(25,new ItemStack(key,1));
   check('creative stack '+key,bag.getItem(25)?.typeId===key);
   bag.setItem(25,original);
  }
  p.setGameMode(GameMode.Survival);
  const graph=guideIndex();
  let count=0;
  for(const r of graph.byId.values()){
   const card=read('library/preview/'+r.chapter+'/'+r.id+'/info',true);
   const links=card.rows.slice(1);
   const actual=paginate(card).rows.slice(1);
   if(card.visual){
    const slots=actual.filter(row=>row.slot);
    check('embedded '+r.id,slots.length===card.visual.cells.length&&slots.every(row=>row.icon&&row.text==='wl:'+row.slot)&&!actual.some(row=>row.text==='Ver receta'||row.text==='Ver origen'));
   }
   check(r.id,!r.id.startsWith('minecraft:')&&actual.every(row=>row.empty?!row.page:row.guideJump&&(row.slot?row.text==='wl:'+row.slot&&!!row.icon:row.token.endsWith('§l§r'+row.text))&&!row.page.includes('/minecraft:'))&&card.title===r.title&&card.guide&&card.rows[0].guideBack&&links.every(row=>row.guideJump&&actual.some(x=>x.page===row.page)&&read(row.page,true).title===row.text));
   count+=links.length;
   if(checks.length%10===0)await wait(1);
  }
  // The beta save may have a deliberate global unlock. Exercise both policies
  // in the disposable world, independently of the owner's live setting.
  world.setDynamicProperty(all,true);
  check('global unlock shows owl',read('library/open/1/warland_meteor:golden_owl').guide);
  world.setDynamicProperty(all,false);
  check('preview does not unlock',!read('library/preview/1/warland_meteor:golden_owl').guide);
  p.setDynamicProperty('warland_venue:observed_golden_owl',true);
  check('personal discovery',read('library/open/4/event_colossi').rows.some(r=>r.text==='Búho Áureo del Páramo'));
  let recipes=0;
  let clicked=0;
  for(const id of [...graph.byId.keys()].filter(id=>!id.startsWith('minecraft:'))){
   const v=read('library/preview/'+graph.byId.get(id).chapter+'/'+id,true);
   if(!v.recipe)continue;
   recipes++;
   if(id==='warland_meteor:raw_light_ingot'){
    const center=v.rows[7];
    check('echo center is visible without an action',center.slot==='g4_static'&&center.icon==='textures/items/echo_shard'&&center.empty&&!center.page&&!center.guideJump);
    check('all eight surrounding ingredients remain selectable',v.rows.filter(r=>/^g[0-8]$/.test(r.slot)&&r.guideJump&&r.page.includes('/warland_meteor:fragment/')).length===8);
   }
   const targets=v.rows.filter(row=>/^g[0-8]$|^input$/.test(row.slot));
   check('recipe '+id,!v.rows.some(row=>row.page?.includes('/minecraft:'))&&v.rows.filter(row=>row.slot.endsWith('_static')||['fuel','station','alternate'].includes(row.slot)).every(row=>row.empty&&!row.page)&&targets.every(t=>{const d=read(t.page,true);return d.recipe&&d.title===t.text&&d.rows[0].guideBack}));
   clicked+=targets.length;
   if(clicked%9<3)await wait(1);
  }
  check('30 recipes and ingredients',recipes===30&&clicked===69,clicked);
  const trace=[],buttons=new WeakMap(),titles=new WeakMap();
  const choices=['Guía','Forja astral','Fragmento astral','núcleos del meteorito','Volver','lingote de Luz','wl:input','wl:g0','Volver','Volver','Volver','lingote de Oscuridad','wl:input','wl:g0','Volver','Volver','Volver','Volver'];
  proto.title=function(t){titles.set(this,t);return title.call(this,t)};
  proto.button=function(...args){if(!buttons.has(this))buttons.set(this,[]);buttons.get(this).push(args[0].replace(/§./g,''));return button.apply(this,args)};
  proto.show=async function(){
   const names=buttons.get(this)||[],label=choices[trace.length],idx=names.indexOf(label);
   trace.push([titles.get(this),label,idx]);
   return idx<0?{canceled:true,cancelationReason:FormCancelationReason.UserClosed}:{canceled:false,selection:idx};
  };
  p.runCommand('warland:menu');await wait(54);
  check('command form sequence',trace.length===choices.length+1&&trace.slice(0,-1).every(a=>a[2]>=0),trace);
  check('guide in one tap',trace[1][0]==='WL > Guía'&&trace[1][1]==='Forja astral',trace);
  check('native back stack',trace[4][0]==='WL ~ Núcleo del meteorito'&&trace[6][0]==='WL ^ Lingote de Luz'&&trace[7][0]==='WL ^ Mezcla de Luz'&&trace[8][0]==='WL ^ Fragmento astral'&&trace[9][0]===trace[7][0]&&trace[10][0]===trace[6][0]&&trace[12][0]==='WL ^ Lingote de Oscuridad'&&trace[14][0]==='WL ^ Fragmento astral'&&trace.at(-1)[0]==='WL > Forja astral',trace);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,links:count,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks,visualVerified:false}))}
 finally{world.setDynamicProperty(all,previous);Object.assign(proto,{title,button,show});try{p?.disconnect();d.runCommand('tickingarea remove guide_probe')}catch{}}
},180);
