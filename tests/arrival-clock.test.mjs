import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as policy from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-policy.js';
import * as audio from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-audio-policy.js';
import {lobbyConfig as cfg} from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-config.js';
const source=fs.readFileSync(new URL('../packs/behavior_packs/WARLAND_Lobby_BP/scripts/arrival-runtime.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
for(const parity of [0,1])for(const variant of ['reverse','drama']){
 const loops=[],camera=[],effects=[],sounds=[],props=new Map(),tags=new Set(),permissions=new Map();
 const system={currentTick:parity,runInterval(fn){loops.push(fn)},runTimeout(){}};
 const p={id:'test',name:'Visitor',isValid:true,location:{...cfg.spawn},dimension:{id:'minecraft:overworld'},
  getComponent:()=>({currentValue:20}),getGameMode:()=> 'survival',hasTag:t=>tags.has(t),addTag:t=>tags.add(t),removeTag:t=>tags.delete(t),
  getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>v===undefined?props.delete(k):props.set(k,v),
  inputPermissions:{isPermissionCategoryEnabled:k=>permissions.get(k)!==false,setPermissionCategory:(k,v)=>permissions.set(k,v)},
  playAnimation(){},onScreenDisplay:{setActionBar(){},setTitle(){}},teleport(at){this.location={...at}},
  camera:{setCamera:(id,frame)=>camera.push({tick:system.currentTick,frame}),clear(){},fade(){}},
  spawnParticle:(id)=>effects.push({id,tick:system.currentTick}),playSound:(id)=>sounds.push({id,tick:system.currentTick}),runCommand(){},
 };
 const c=vm.createContext({...policy,...audio,cfg,safeArrival:()=>true,system,
  world:{getDynamicProperty(){},beforeEvents:new Proxy({}, {get:()=>({subscribe(){}})}),afterEvents:{entityDie:{subscribe(){}},playerLeave:{subscribe(){}}}},
  GameMode:{Spectator:'spectator'},InputPermissionCategory:{Camera:'camera',Movement:'movement'},EasingType:{Linear:'linear'},
  MolangVariableMap:class{setFloat(){}},console:{warn(){}}});
 vm.runInContext(source,c);const start=vm.runInContext('startArrival',c),debug=vm.runInContext('arrivalDebug',c);
 assert(start(p,'preview',variant));const begin=parity+audio.ARRIVAL_AUDIO[variant].intro;
 for(let tick=parity+1;tick<=begin+64;tick++){system.currentTick=tick;if(tick%2===0)loops.forEach(fn=>fn());}
 assert(debug().active[0].spiralBursts>=5,`${variant} parity ${parity}: sparks cannot depend on global tick alignment`);
 assert(camera.length>=30,`${variant} parity ${parity}: camera must keep moving`);
 assert(new Set(camera.map(c=>JSON.stringify(c.frame.location))).size>=25);
 for(let tick=system.currentTick+1;tick<=begin+policy.ARRIVAL.ticks+3;tick++){system.currentTick=tick;if(tick%2===0)loops.forEach(fn=>fn());}
 assert.equal(debug().active.length,0);assert(!tags.has(policy.CINEMATIC_TAG));assert(!props.has(policy.RECOVERY));
 assert([...permissions.values()].every(Boolean));
 const impact=sounds.find(s=>s.id===audio.ARRIVAL_IMPACT);assert(impact&&impact.tick-begin>=policy.ARRIVAL.impact&&impact.tick-begin<=policy.ARRIVAL.impact+1);
 assert(effects.filter(e=>e.id==='warland:arrival_vortex_sparks').length<=9,'No catch-up burst storm');
}
console.log('PASS: both arrival variants move and emit on either starting tick, keep impact timing and restore controls.');
