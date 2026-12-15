import {world,system,GameMode} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {visitLandscape,landscapes} from './components/warland_bp/biome-visits.js';
import {prepareArrival,arrivalReady} from './components/warland_dark_bp/terrain.js';
import {prepareRiftArrival} from './components/warland_dark_bp/umbral-rift-route.js';
import {adminBiomeTrip} from './components/warland_dark_bp/main.js';
import {cfg} from './components/warland_dark_bp/void-config.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n));
const checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok+' '+JSON.stringify(detail))};
system.runTimeout(async()=>{
 let p;const d=world.getDimension('overworld'),initial={x:1240.5,y:123,z:-1368.5};
 try{
 const dark=world.getDimension('the_end'),ticket='wl_station_duplicate_probe';
 try{
  const cmd='tickingarea add circle 80 80 80 1 '+ticket+' true';
  const first=dark.runCommand(cmd);
  let duplicate;
  try{duplicate=dark.runCommand(cmd).successCount}catch{duplicate='exception'}
  check('duplicate area measured in engine',first.successCount>0&&(duplicate==='exception'||typeof duplicate==='number'),duplicate);
 }finally{try{dark.runCommand('tickingarea remove '+ticket)}catch{}}
 d.runCommand('tickingarea add circle 1240 100 -1368 1 wl_atlas_test true');await wait(40);
 p=spawnSimulatedPlayer({dimension:d,...initial},'DanielGamerSC',GameMode.Creative);
 p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
 await wait(12);
 // Real admin accounts and commands, only client responses are simulated.
 const proto=ActionFormData.prototype,{title,button,show}=proto;
 const seen=new WeakMap(),options=new WeakMap();
 try{
  proto.title=function(name){seen.set(this,name);return title.call(this,name)};
  proto.button=function(name,...extra){if(!options.has(this))options.set(this,[]);options.get(this).push(name);return button.call(this,name,...extra)};
  for(const [path,last,needle] of [
   [['Administración','Dimensiones','Biomas','WARLAND'],'WL > WARLAND','Océano de musgo'],
   [['Administración','Dimensiones','Biomas','Umbral'],'WL > Umbral',cfg.biomes.catalog[0].name],
   [['Administración','Dimensiones','Biomas','Cuevas del Umbral'],'WL > Cuevas','Pozas de Fulgor'],
   [['Administración','Línea del tiempo'],'WL > Línea del tiempo','Ventajas'],
   [['Administración','Eventos','Activar eventos'],'WL > Activar eventos','Programación de eventos']
  ]){
   const trace=[];
   proto.show=async function(){
    const choices=options.get(this)||[],index=choices.indexOf(path[trace.length]);
    trace.push([seen.get(this),choices]);
    return index<0?{canceled:true}:{canceled:false,selection:index};
   };
   p.runCommand('warland:menu');await wait(12);
   check(last,trace.at(-1)?.[0]===last&&trace.at(-1)[1].includes(needle),trace);
  }
 }finally{Object.assign(proto,{title,button,show})}
 const guest={isValid:true,name:'Visitor',id:'guest'};
 try{await visitLandscape(guest,landscapes[0].id);check('guest denied',false)}catch(e){check('guest denied',/admin/.test(e.message),String(e))}
 check('only WARLAND',landscapes.length===10&&landscapes.every(row=>row.id.startsWith('warland:')));
 const residual=d.runCommand('tickingarea add circle 1240 80 -1368 1 wl_admin_biome_search true');
 check('stale overworld search area seeded',residual.successCount>0);
 for(const {id} of landscapes){
  p.teleport(initial,{dimension:d});await wait(3);
  try{
   const pos=await visitLandscape(p,id),actual=p.location;
   if(id==='warland:oceano_musgo')check('surface clear above water',d.getBlock({...pos,y:pos.y-1}).typeId==='minecraft:water',pos);
   const here=d.getBiome(pos).id,below=d.getBiome({...pos,y:pos.y-1}).id;
   check('visit '+id,(here===id||below===id)&&p.dimension.id===d.id&&Math.hypot(actual.x-pos.x,actual.z-pos.z)<1,{pos,here,below,actual});
   check('headroom '+id,d.getBlock(pos)?.isAir&&d.getBlock({...pos,y:pos.y+1})?.isAir);
  }catch(e){check('visit '+id,false,[String(e),e.stack])}
 }
 p.teleport(initial,{dimension:d});await wait(6);
 try{
 const held=[];
 try{
  const base=cfg.arrival,add=(x,z,r,name)=>{
   const result=dark.runCommand('tickingarea add circle '+Math.floor(x)+' 80 '+Math.floor(z)+' '+r+' '+name+' true');
   if(result.successCount>0){held.push(name);return true;}
   return false;
  };
  check('keep landing site independently loaded',add(base.x,base.z,3,'wl_lab_loaded_25'));
  await wait(40);
  await prepareArrival();
  check('25 live arrival shells before pressure',arrivalReady(dark,base));
  let full=false;
  for(let i=0;i<12;i++){
   try{if(!add(1600+i*64,1840,1,'wl_lab_quota_'+i)){full=true;break;}}
   catch{full=true;break;}
  }
  check('lab cannot acquire another area',full&&held.length>1,held.length);
  const coast=await visitLandscape(p,'warland:costa_tropical');
  check('landscape at command quota',p.dimension.id===d.id&&Math.hypot(p.location.x-coast.x,p.location.z-coast.z)<2&&[coast,{...coast,y:coast.y-1}].some(q=>d.getBiome(q).id==='warland:costa_tropical'),coast);
  check('overworld script ticket released',!world.tickingAreaManager.hasTickingArea('wl_admin_biome_search_script'));
  p.teleport(initial,{dimension:d});await wait(6);
  const result=await prepareRiftArrival(await prepareArrival());
  check('both arrival passes with area limit reached',!!result&&Number.isFinite(result.y)&&arrivalReady(dark,base),result);
  // Drop only the fixture that loaded the End. Keep the command quota
  // saturated and confirm that the entire journey can start cold.
  const old=held.shift();
  dark.runCommand('tickingarea remove '+old);
  check('replace laboratory area away from arrival',add(3968,1896,1,'wl_lab_replacement'));
  for(let i=0;i<60&&arrivalReady(dark,base);i++)await wait(4);
  check('arrival physically unloaded before trip',!arrivalReady(dark,base));
  let saturated=false;
  try{saturated=!add(4288,1896,1,'wl_lab_overflow')}catch{saturated=true;}
  check('quota still full without landing area',saturated);
  let inspected=false;
  const cold=await prepareArrival(async pos=>{
   inspected=world.tickingAreaManager.hasTickingArea('wl_umbral_landing_script') && arrivalReady(dark,base);
   return prepareRiftArrival(pos);
  });
  check('script lease validates ground before release',inspected&&Number.isFinite(cold.y),cold);
  check('no outstanding script lease',!world.tickingAreaManager.hasTickingArea('wl_umbral_landing_script'));
 }finally{
  for(const area of held.reverse())try{dark.runCommand('tickingarea remove '+area)}catch{}
 }
 const stale='wl_'+cfg.biomes.catalog[0].id+'_preview';
 const staleAdded=dark.runCommand('tickingarea add circle 24 80 24 1 '+stale+' true');
 check('stale area before real trip',staleAdded.successCount>0);
 const target=await adminBiomeTrip(p,cfg.biomes.catalog[0].id,false);
 await wait(12);check('dark visit',p.dimension.id==='minecraft:the_end'&&Math.hypot(p.location.x-target.x,p.location.z-target.z)<2,{target,actual:p.location});
 const result=await visitLandscape(p,'warland:bosque_amatista');
 check('return to normal',p.dimension.id===d.id&&Math.hypot(p.location.x-result.x,p.location.z-result.z)<2);
 }catch(e){check('dark visit',false,[String(e),e.stack])}
 console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect()}catch{}try{d.runCommand('tickingarea remove wl_atlas_test')}catch{}}
},100);
