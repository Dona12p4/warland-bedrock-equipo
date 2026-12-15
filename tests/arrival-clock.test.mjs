import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as policy from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-policy.js';
import * as audio from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-audio-policy.js';
import {lobbyConfig as cfg} from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-config.js';
const source=fs.readFileSync(new URL('../packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-runtime.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
for(const reason of ['past','preview','respawn'])for(const parity of [0,1])for(const variant of ['reverse','drama']){
 const loops=[],camera=[],effects=[],sounds=[],titles=[],props=new Map(),tags=new Set(),permissions=new Map();
 const system={currentTick:parity,runInterval(fn){loops.push(fn)},runTimeout(){}};
 const p={id:'test',name:'Visitor',isValid:true,location:{...cfg.spawn},dimension:{id:'minecraft:overworld'},
  getComponent:()=>({currentValue:20}),getGameMode:()=> 'survival',hasTag:t=>tags.has(t),addTag:t=>tags.add(t),removeTag:t=>tags.delete(t),
  getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>v===undefined?props.delete(k):props.set(k,v),
  inputPermissions:{isPermissionCategoryEnabled:k=>permissions.get(k)!==false,setPermissionCategory:(k,v)=>permissions.set(k,v)},
  playAnimation(){},onScreenDisplay:{setActionBar(){},setTitle(text,options){titles.push({text,options,tick:system.currentTick});}},teleport(at){this.location={...at}},
  camera:{setCamera:(id,frame)=>camera.push({tick:system.currentTick,frame}),clear(){},fade(){}},
  spawnParticle:(id)=>effects.push({id,tick:system.currentTick}),playSound:(id,opt)=>sounds.push({id,...opt,tick:system.currentTick}),runCommand(){},
 };
 const skies=[];
 p.dimension.setWeather=(state,ticks)=>skies.push([state,ticks]);
 const c=vm.createContext({...policy,...audio,cfg,safeArrival:()=>true,system,WeatherType:{Clear:'Clear'},
  world:{getDynamicProperty(){},beforeEvents:new Proxy({}, {get:()=>({subscribe(){}})}),afterEvents:{entityDie:{subscribe(){}},playerLeave:{subscribe(){}}}},
  GameMode:{Spectator:'spectator'},InputPermissionCategory:{Camera:'camera',Movement:'movement'},EasingType:{Linear:'linear'},
  MolangVariableMap:class{setFloat(){}},console:{warn(){}}});
 vm.runInContext(source,c);const start=vm.runInContext('startArrival',c),debug=vm.runInContext('arrivalDebug',c);
 assert(start(p,reason,variant));const begin=parity+audio.ARRIVAL_AUDIO[variant].intro;
 assert.deepEqual(skies,[['Clear',6000]]);
 for(let tick=parity+1;tick<=begin+64;tick++){system.currentTick=tick;if(tick%2===0)loops.forEach(fn=>fn());}
 assert(debug().active[0].spiralBursts>=5,`${variant} parity ${parity}: sparks cannot depend on global tick alignment`);
 assert(camera.length>=30,`${variant} parity ${parity}: camera must keep moving`);
 assert(new Set(camera.map(c=>JSON.stringify(c.frame.location))).size>=25);
 for(let tick=system.currentTick+1;tick<=begin+policy.ARRIVAL.ticks+3;tick++){system.currentTick=tick;if(tick%2===0)loops.forEach(fn=>fn());}
 assert.equal(debug().active.length,0);assert(!tags.has(policy.CINEMATIC_TAG));assert(!props.has(policy.RECOVERY));
 assert([...permissions.values()].every(Boolean));
 const endings=titles.filter(x=>x.text===policy.ARRIVAL_TITLE.packet);
 assert.equal(endings.length,1,`${variant}: final WARLAND must appear exactly once`);
 assert(endings[0].tick-begin>=policy.ARRIVAL_TITLE.tick&&endings[0].tick-begin<=policy.ARRIVAL_TITLE.tick+1);
 assert.equal(titles.at(-1).text,audio.ARRIVAL_OFF_PACKET);
 assert.equal(titles.filter(x=>x.text===audio.ARRIVAL_INTRO_PACKET).length,variant==='drama'&&reason!=='respawn'?1:0);
 assert.equal(titles.filter(x=>x.text===audio.ARRIVAL_DEATH_PACKET).length,variant==='drama'&&reason==='respawn'?1:0);
 const reprised=titles.filter(x=>[audio.ARRIVAL_INTRO_PACKET,policy.ARRIVAL_TITLE.packet].includes(x.text));
 for(const logo of reprised){
  const {fadeInDuration:a,stayDuration:b,fadeOutDuration:c}=logo.options;
  const deadline=logo.text===policy.ARRIVAL_TITLE.packet?begin+policy.ARRIVAL.returnView:begin;
  assert(a>=14&&b>=18&&c>=16,'both logos must have a readable hold and gradual fades');
  assert(logo.tick+a+b+c<=deadline,'title finishes fading before the next shot');
  assert.equal(titles.filter(t=>t.tick===logo.tick).length,1,'no other title restarts a fade');
 }
 const thunder=sounds.filter(s=>s.id==='ambient.weather.thunder');
 assert.equal(thunder.length,1);assert.equal(thunder[0].pitch,1);
 assert(!effects.some(e=>e.id.includes('lightning')),'no visible lightning at any tick');
 const impact=sounds.find(s=>s.id===audio.ARRIVAL_IMPACT);assert(impact&&impact.tick-begin>=policy.ARRIVAL.impact&&impact.tick-begin<=policy.ARRIVAL.impact+1);
 assert(effects.filter(e=>e.id==='warland:arrival_vortex_sparks').length<=9,'No catch-up burst storm');
}
console.log('PASS: both arrival variants move and emit on either starting tick, keep impact timing and restore controls.');
