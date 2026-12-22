import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js','utf8');
function fixture(){
 const calls=[],dark='minecraft:the_end',mundane='minecraft:overworld';
 const id='warland:veta_corona',d={id:dark,playSound:(sound,loc)=>calls.push([sound,loc])};
 const pos={x:7,y:12,z:4};
 let hit;
 const world={afterEvents:{entityHitBlock:{subscribe(f){hit=f}}}};
 const ctx=vm.createContext({world,dark,disturbFlowers:(actor,type,p)=>calls.push([actor.typeId,type,p])});
 const part=src.slice(src.indexOf('world.afterEvents.entityHitBlock.subscribe('),src.indexOf('// The sampled rig'));
 vm.runInContext(part,ctx);
 const player={isValid:true,typeId:'minecraft:player',dimension:d};
 const block={isValid:true,typeId:id,dimension:d,center:()=>pos};
 return {hit,calls,dark,id,player,block,pos,mundane,ev:{damagingEntity:player,hitBlock:block,hitBlockPermutation:{type:{id}}}};
}
test('FA-129 · desconectado justo tras picar, sin acceso a la dimensión inválida',()=>{
 const {hit,calls,ev}=fixture();
 ev.damagingEntity={isValid:false,typeId:'minecraft:player',get dimension(){throw Error('InvalidEntityError')}};
 hit(ev);assert.deepEqual(calls,[]);
});
test('FA-129 · el atacante ya no está disponible',()=>{
 const {hit,calls,ev}=fixture();ev.damagingEntity=undefined;hit(ev);assert.deepEqual(calls,[]);
});
test('FA-129 · se descargó la zona del golpe',()=>{
 const {hit,calls,ev,block}=fixture();
 block.isValid=false;block.center=()=>{throw Error('Block unloaded')};
 hit(ev);assert.deepEqual(calls,[]);
});
test('FA-129 · jugador recién trasladado desde otra dimensión',()=>{
 const {hit,calls,ev,block,mundane}=fixture();block.dimension={id:mundane};
 hit(ev);assert.deepEqual(calls,[]);
});
test('FA-129 · fuera del Umbral no lee el bloque',()=>{
 const {hit,calls,ev,player,mundane}=fixture();player.dimension={id:mundane};
 Object.defineProperty(ev,'hitBlock',{get(){throw Error('wrong dimension')}});
 hit(ev);assert.deepEqual(calls,[]);
});
test('FA-129 · en el Umbral persisten alerta y sonido local de la veta',()=>{
 const {hit,calls,ev,pos,id}=fixture();hit(ev);assert.deepEqual(calls,[['minecraft:player',id,pos],['warland.regente.pico',pos]]);
});
test('FA-129 · otra entidad no alerta las flores y se conserva el sonido minero',()=>{
 const {hit,calls,player,ev,pos}=fixture();player.typeId='minecraft:zombie';hit(ev);assert.deepEqual(calls,[['warland.regente.pico',pos]]);
});
test('FA-129 · sin permutación del golpe no se duplica el sonido',()=>{
 const {hit,calls,ev,pos,id}=fixture();delete ev.hitBlockPermutation;hit(ev);assert.deepEqual(calls,[['minecraft:player',id,pos]]);
});
