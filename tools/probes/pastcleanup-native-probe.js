// Palette and loaded positions on a disposable Bedrock copy only.
import {world,system,BlockTypes} from '@minecraft/server';
const {names,spots,cleaned}=__PAST_CHECK__;
const checks=[],samples={},wait=t=>new Promise(r=>system.runTimeout(r,t));
function check(name,passed,detail){checks.push({name,passed:!!passed,detail});if(!passed)throw Error(name+': '+JSON.stringify(detail))}
system.runTimeout(async()=>{
 const d=world.getDimension('warland:el_pasado');
 const free=()=>{try{d.runCommand('tickingarea remove wl_past_sample')}catch{}};
 try{
  const missing=names.filter(n=>{try{return !BlockTypes.get(n)}catch{return true}});
  check('Unregistered palette names isolated',missing.length>0&&!missing.some(n=>n.startsWith('warland:')),missing);
  for(const [name,[x,y,z]] of Object.entries(spots)){
   free();await wait(2);
   d.runCommand('tickingarea add circle '+x+' '+y+' '+z+' 1 wl_past_sample true');
   let id;
   for(let i=0;i<50&&!id;i++){await wait(2);try{id=d.getBlock({x,y,z})?.typeId}catch{}}
   samples[name]=id;
   check('sample '+name,cleaned?id==='minecraft:air':!!id,{x,y,z,id});
  }
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,samples,missing}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,checks,samples,error:String(e)}))}
 finally{free()}
},100);
