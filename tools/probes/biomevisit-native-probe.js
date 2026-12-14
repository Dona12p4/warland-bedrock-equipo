import {world,system,GameMode} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {visitLandscape,landscapes} from './components/warland_bp/biome-visits.js';
import {adminBiomeTrip} from './components/warland_dark_bp/main.js';
import {cfg} from './components/warland_dark_bp/void-config.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n));
const checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok+' '+JSON.stringify(detail))};
system.runTimeout(async()=>{
 let p;const d=world.getDimension('overworld'),initial={x:1240.5,y:123,z:-1368.5};
 try{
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
 const target=await adminBiomeTrip(p,cfg.biomes.catalog[0].id,false);
 await wait(12);check('dark visit',p.dimension.id==='minecraft:the_end'&&Math.hypot(p.location.x-target.x,p.location.z-target.z)<2,{target,actual:p.location});
 const result=await visitLandscape(p,'warland:bosque_amatista');
 check('return to normal',p.dimension.id===d.id&&Math.hypot(p.location.x-result.x,p.location.z-result.z)<2);
 }catch(e){check('dark visit',false,[String(e),e.stack])}
 console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect()}catch{}try{d.runCommand('tickingarea remove wl_atlas_test')}catch{}}
},100);
