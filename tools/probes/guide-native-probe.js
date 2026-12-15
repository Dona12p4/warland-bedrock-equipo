// Disposable BDS. The menu, native form objects and command are real. Only the
// response of the absent graphical client is simulated.
import {world,system,GameMode,ItemStack,EnchantmentTypes} from '@minecraft/server';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {journal,guideIndex,paginate} from './components/warland_bp/bitacora.js';
import {observe,goals} from './components/warland_bp/global-goals.js';
import {bookChoices,executeBookChoice} from './components/warland_venue_bp/bedrock/RiftAnvilTransaction.js';
import {RIFT_ENCHANTMENTS,readRiftRank} from './components/warland_venue_bp/core/RiftEnchantments.js';
import {materializeRiftLoot} from './components/warland_venue_bp/bedrock/RiftLoot.js';
import {readRiftBook} from './components/warland_venue_bp/bedrock/RiftBooks.js';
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
  world.setDynamicProperty(all,false);
  const readAt=(day,path)=>journal({teams:[],w3:{getPlayDay:()=>day},records:new Map()},p,{id:p.id},{},'library/open/'+path,false,{});
  const regionsBefore=p.getDynamicProperty('warland:biomas_1');
  try{
   p.setDynamicProperty('warland:biomas_1',undefined);
   check('first day articles and plush source',readAt(1,'3/past').title==='El Pasado'&&readAt(1,'2/warland:alarma').recipe&&readAt(1,'2/plush/build').rows.some(r=>r.page?.endsWith('/guide:arcade/info'))&&readAt(1,'2/guide:arcade/info').rows[0].icon==='textures/items/claw_machine');
   const later=['3/umbral',...['peto_del_osario','espada_espectral_prueba','vision_umbral','brujula_umbral_prueba','claridad_umbral_i','claridad_umbral'].map(x=>'2/warland:'+x)];
   check('third week opens the seven reference pages only',later.every(k=>!readAt(14,k+'/info').runs&&readAt(15,k+'/info').runs)&&!readAt(30,'3/guide:hollow/info').runs);
   p.setDynamicProperty('warland:biomas_1','atlas_garden');
   const rooms=readAt(1,'3').rows;
   check('early biome visit unlocks reading and one field note',later.every(k=>readAt(1,k+'/info').runs)&&rooms.some(x=>x.page==='library/open/3/guide:garden')&&!rooms.some(x=>x.page==='library/open/3/guide:hollow'));
   check('three unrestricted harvest diagrams show hand',['nacar_cuarzo','resina_lucida','fulgor_crudo'].every(k=>readAt(15,'2/warland:'+k+'/build').rows[2]?.icon==='textures/ui/bitacora/diagram/hand'));
  }finally{p.setDynamicProperty('warland:biomas_1',regionsBefore);}
  const creatures=read('library/preview/1',true).rows.slice(0,-1);
  const hidden=read('library/open/1').rows.slice(0,-1);
  for(const [chapter,n] of [[0,10],[4,19],[5,40],[6,7]]){
   const rows=read('library/open/'+chapter).rows.slice(0,-1);
   check('chapter index and art '+chapter,rows.length===n&&new Set(rows.map(r=>r.icon)).size===n&&rows.every(r=>read(r.page).title===r.text),rows.length);
  }
  const totemSource='library/open/5/warland_meteor:primordial_totem/build';
  check('totem does not reveal unknown gorilla',read(totemSource).rows[3].slot==='origin_static');
  check('dual mining hint',read('library/open/5/warland_meteor:fragment/build').rows[2].icon.endsWith('/meteor_picks'));
  const masks=hidden.map(r=>r.icon);
  check('all locked creatures have different masks',hidden.length===creatures.length&&new Set(masks).size===creatures.length&&
   hidden.every((r,i)=>r.text==='???'&&r.icon==='textures/ui/bitacora/locked_mob_'+creatures[i].icon.split('/').pop().replace(/^mob_/,'')),masks);
  check('nine habitat portraits',creatures.filter(row=>row.icon.startsWith('textures/ui/grutas/')).length===9);
  world.setDynamicProperty(all,true);
  check('discovered totem source',read(totemSource).rows[3].page?.endsWith('/warland_meteor:gorilla/info'));
  const shown=read('library/open/1').rows.slice(0,-1);
  check('discovery restores portraits',shown.every((r,i)=>r.icon===creatures[i].icon&&r.text===creatures[i].text));
  world.setDynamicProperty(all,previous);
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
  check('all 84 canonical item links',new Set(lists.flat().map(row=>row.page)).size===84&&lists.flat().every(r=>r.guideJump&&read(r.page,true).title===r.text));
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
  // Disposable simulated reader. Test real book metadata, debit, combining and application.
  const eventIndex=read('library/open/4').rows.slice(0,-1);
  check('events index exposes nineteen distinct portraits',eventIndex.length===19&&new Set(eventIndex.map(r=>r.icon)).size===19);
  const gearByBook={astral_siphon:'minecraft:iron_sword',kinetic_leap:'minecraft:iron_boots',counter_aegis:'minecraft:iron_chestplate',hook_reach:'warland_venue:molt_hook',hook_reel:'warland_venue:molt_hook',zephyr_current:'warland_meteor:zephyr_cloak',zephyr_burst:'warland_meteor:zephyr_cloak'};
  const hand=p.selectedSlotIndex,other=22,piece=23,slots=[hand,other,piece];
  const before=slots.map(i=>bag.getItem(i));
  const maxBook=Object.keys(RIFT_ENCHANTMENTS);
  check('every book has a compatible item fixture',maxBook.length===7&&maxBook.every(k=>gearByBook[k]));
  try {
   p.addLevels(180);
   for(const id of maxBook){
    const fromChest=()=>materializeRiftLoot({type:'minecraft:enchanted_book',quantity:1,book:id});
    const book=fromChest(),legacy=['astral_siphon','kinetic_leap','counter_aegis'].includes(id);
    const apply=(index,levels,label)=>{
     const level=p.level,choice=bookChoices(p).find(r=>r.targetSlot===index);
     check(label+' choice '+id,choice?.levels===levels,choice?.levels);
     const result=executeBookChoice(p,choice);
     check(label+' charge '+id,result.ok&&p.level===level-levels&&!bag.getItem(hand),result.message);
    };
    check('translated level one reward '+id,book.getRawLore().length===3&&readRiftBook(book)?.rank===1);
    bag.setItem(piece,new ItemStack(gearByBook[id],1));
    const changed=book.clone();changed.setLore(['changed','changed']);
    bag.setItem(hand,changed);
    check('reject altered book '+id,bookChoices(p).length===0);
    if(legacy)book.setLore(book.getLore().slice(0,2));
    bag.setItem(hand,book);
    apply(piece,5,legacy?'legacy':'first');
    check('first applied '+id,readRiftRank(bag.getItem(piece),id)===1);
    bag.setItem(hand,fromChest());bag.setItem(other,fromChest());
    apply(other,6,'merge');
    const combined=bag.getItem(other);check('second level '+id,readRiftBook(combined)?.rank===2);
    bag.setItem(other,undefined);bag.setItem(hand,combined);
    apply(piece,10,'upgrade');
    check('second applied '+id,readRiftRank(bag.getItem(piece),id)===2);
    await wait(1);
   }
  }finally{slots.forEach((slot,i)=>bag.setItem(slot,before[i]));}
  const graph=guideIndex();
  const talk=key=>paginate(read('library/preview/'+graph.byId.get(key).chapter+'/'+key+'/info',true)).rows;
  const anchor=(id,text,ref)=>talk(id).some(r=>r.text===text&&r.id===ref&&r.guideJump);
  check('new chapter line breaks and anchor',anchor('guide:insurance','Primer Mandato','guide:mandate')&&anchor('warcoins','Observatorio','past'));
  const gateLines=talk('guide:lobby');
  const offsets=['Dorado','Violeta','Azul','Verde'].map(word=>{
   const i=gateLines.findIndex(r=>r.text.startsWith(word));
   return i<1?-1:i+[...'89abcdefo'].reduce((n,k,j)=>n+(gateLines[i].token.includes('§'+k)?1<<j:0),0);
  });
  check('four distinct coloured gate lines',offsets.join(',')==='4,18,32,46',offsets);
  for(const [sport,stadium,day] of [['soccer_ball','Brasa',13],['frisbee','Fulgor',17]]){
   check('sports and daily challenge '+day,anchor('warland:'+sport,stadium,'warland:sports_menu')&&anchor('warland:'+sport,'Reto del día '+day,'warland_venue:agenda'));
  }
  for(const key of ['light','dark'])check('raw ingot '+key,anchor('warland_meteor:'+key+'_ingot','lingote sin refinar','warland_meteor:raw_'+key+'_ingot'));
  const hook=new ItemStack('warland_venue:molt_hook',1);
  const enchant=hook.getComponent('enchantable');
  const options={};
  for(const type of ['unbreaking','mending']){
   const ability={type:EnchantmentTypes.get(type),level:1};
   options[type]=enchant.canAddEnchantment(ability);
   if(options[type])enchant.addEnchantment(ability);
  }
  check('probe hook enchant eligibility',hook.getComponent('durability').maxDurability===2031&&
    ['unbreaking','mending'].every(type=>options[type]===!!enchant.getEnchantment(type)),options);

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
  const seenKey='warland:wildlife_1',previousSeen=p.getDynamicProperty(seenKey);
  try{
   for(const [id,prize] of [['astado','corona_resina'],['quebramareas','perla_tormenta']]){
    p.setDynamicProperty(seenKey,undefined);
    const boss='library/open/1/warland:'+id,drop='library/open/2/warland:'+prize;
    const before=goals(p,{}).find(r=>r[0]==='scout')[2];
    check('masked guardian '+id,!read(boss).guide&&!read(drop).guide);
    observe(p,'warland:'+id);observe(p,'warland:'+id);
    check('personal discovery and prize '+id,read(boss).rows.some(r=>r.page===drop)&&
      read(drop).visual?.cells.some(r=>r.slot==='origin'&&r.page===boss+'/info')&&
      goals(p,{}).find(r=>r[0]==='scout')[2]===before+1);
   }
  }finally{p.setDynamicProperty(seenKey,previousSeen)}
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
  check('39 recipes and ingredients',recipes===39&&clicked===130,clicked);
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
  check('native back stack',trace[4][0]==='WL ~ Núcleo del meteorito'&&trace[6][0]==='WL ^ Lingote de Luz Refinado'&&trace[7][0]==='WL ^ Lingote de Luz sin refinar'&&trace[8][0]==='WL ^ Fragmento astral'&&trace[9][0]===trace[7][0]&&trace[10][0]===trace[6][0]&&trace[12][0]==='WL ^ Lingote de Oscuridad Refinado'&&trace[14][0]==='WL ^ Fragmento astral'&&trace.at(-1)[0]==='WL > Forja astral',trace);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,links:count,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks,visualVerified:false}))}
 finally{world.setDynamicProperty(all,previous);Object.assign(proto,{title,button,show});try{p?.disconnect();d.runCommand('tickingarea remove guide_probe')}catch{}}
},180);
