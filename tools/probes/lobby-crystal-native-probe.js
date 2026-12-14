import {world,system,BlockPermutation} from '@minecraft/server';
import {crystalData as data} from './components/warland_lobby_bp/crystal-data.js';
import {crystalMaterial,crystalReady,crystalStatus} from './components/warland_lobby_bp/lobby-crystal.js';
import {currentDay,timelineStatus,requestTimelineAdvance,ensureTimelineLight} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {nativePermutation} from './components/warland_lobby_bp/lobby-block-palette.js';
import {safeArrival} from './components/warland_lobby_bp/lobby-policy.js';
const checks=[],wait=t=>new Promise(r=>system.runTimeout(r,t));
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail));};
const until=async(fn,max=6000)=>{for(let t=0;t<max;t+=5){if(fn())return true;await wait(5)}return false;};
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 const d=world.getDimension('overworld');
 try{
  d.runCommand('tickingarea add circle 1240 72 -1368 2 wl_crystal_probe true');await wait(40);
  const p=data.palette.map(v=>v.source?nativePermutation(v.source):BlockPermutation.resolve(v.id,v.states));
  check('All seven stages resolve native block permutations',p.length===data.palette.length);
  check('Migration finishes on real saved lobby',await until(()=>crystalReady(currentDay()),600),crystalStatus());
  const validate=day=>{
   const glassUnderfoot=d.getBlock({x:1240,y:71,z:-1368}).typeId;
   const hue=['white','light_blue','cyan','blue','purple','gray','black','orange','magenta','red','yellow'][day<=7?day-1:7+Math.floor((day-8)/7)];
   check('Glass directly under spawn '+day,glassUnderfoot==='minecraft:'+hue+'_stained_glass',glassUnderfoot);
   check('Safe landing on tinted glass '+day,safeArrival(d,{x:1240.5,y:72,z:-1367.5}),glassUnderfoot);
   const s=crystalStatus(),edits=new Set(s.edits);let mismatch=0,glass=0;
   for(let i=0;i<data.rows.length;i++){
    if(edits.has(i))continue;const r=data.rows[i],b=d.getBlock({x:r[0]+1240,y:r[1]+64,z:r[2]-1368});
    if(b.typeId!==crystalMaterial(r,day,p).type.id)mismatch++;
    if(b.typeId==='minecraft:white_stained_glass')glass++;
   }
   check('Native glass construction agrees with day '+day,mismatch===0&&glass>200,{mismatch,glass,preserved:edits.size});
   for(const [dx,dz]of [[0,0],[0,8],[0,-8],[8,0],[-8,0]])for(let y=72;y<=74;y++){
    const b=d.getBlock({x:1240+dx,y,z:-1368+dz});check('Clear center/entry '+day+'/'+dx+'/'+dz+'/'+y,b.isAir||b.typeId.startsWith('minecraft:light_block'),b.typeId);
   }
   for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)for(let y=72;y<=76;y++){const b=d.getBlock({x:1240+x,y,z:-1368+z});check('Arrival court '+day+'/'+x+'/'+z+'/'+y,b.isAir||b.typeId.startsWith('minecraft:light_block'),b.typeId);}
   ensureTimelineLight();check('Central light remains active day '+day,d.getBlock({x:1240,y:76,z:-1368}).typeId!=='minecraft:light_block_0');
  };
  validate(currentDay());
  // A normal admin-built block within the crystal remains intact after advance.
  const r=data.rows.find(r=>p[r[10]].type.id==='minecraft:white_stained_glass'&&r[10]!==r[16]);
  const loc={x:r[0]+1240,y:r[1]+64,z:r[2]-1368};d.getBlock(loc).setType('minecraft:diamond_block');
  const outside={x:1253,y:72,z:-1355};d.getBlock(outside).setType('minecraft:emerald_block');
  const oldHistory=timelineStatus().history.length;
  if(currentDay()<7){
   requestTimelineAdvance({name:'DanielGamerSC',nameTag:'Test',dimension:d,location:{x:1240,y:72,z:-1368}},7);
   check('Timeline completes final phase with new center',await until(()=>currentDay()===7&&crystalReady(7)),{timeline:timelineStatus(),crystal:crystalStatus()});
   check('Global history advances without resetting',timelineStatus().history.length===oldHistory+1);
  }
  validate(7);
  check('Manual block within new construction preserved',d.getBlock(loc).typeId==='minecraft:diamond_block');
  check('Outside decoration untouched',d.getBlock(outside).typeId==='minecraft:emerald_block');
  console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:true,checks,status:crystalStatus(),clientVisualVerified:false}));
 }catch(e){console.warn('[CRYSTAL_RESULT] '+JSON.stringify({passed:false,checks,error:String(e),stack:e.stack,status:crystalStatus()}));}
 finally{try{d.runCommand('tickingarea remove wl_crystal_probe')}catch{}}
},40));
