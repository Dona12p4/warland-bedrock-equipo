import {world,system,GameMode} from '@minecraft/server';
import * as GameTest from '@minecraft/server-gametest';
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(async()=>{
 let p;const checks=[];
 try{
  p=GameTest.spawnSimulatedPlayer({dimension:world.getDimension('overworld'),x:0,y:80,z:0},'SoundAPIProbe',GameMode.Creative);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await new Promise(r=>system.runTimeout(r,40));
  const handle=p.playSound('warland.past.ambient',{volume:.8,pitch:1,loopCount:-1});
  checks.push({name:'Native SoundInstance supports uninterrupted fading',passed:!!handle&&typeof handle.fade==='function',detail:{type:typeof handle,keys:handle?Object.getOwnPropertyNames(Object.getPrototypeOf(handle)):[]}});
  if(handle){handle.fade(.1,0);await new Promise(r=>system.runTimeout(r,4));handle.stop()}
  p.playSound('warland.past.glitch',{volume:.65});p.playSound('warland.player.heart_break',{volume:1});p.playSound('ambient.weather.thunder',{volume:.85});
  await new Promise(r=>system.runTimeout(r,70));
  console.warn('[CONTINUITY_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks}));
 }catch(e){console.warn('[CONTINUITY_RESULT] '+JSON.stringify({passed:false,error:String(e),checks}));}
 finally{if(p?.isValid)p.disconnect()}
},40));
