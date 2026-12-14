import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {onRiftReturnPad,withinRepairRadius} from '../src/core/RiftLayout.js';
import {pieceLabel} from '../src/config/ForgeCatalog.js';
import {beastEntry,bestiary,chapters} from '../src/core/JournalPages.js';
const api='data:text/javascript,'+encodeURIComponent('export const system={currentTick:1,runInterval(f){this.flush=f;}};');
registerHooks({resolve(id,ctx,next){return id==='@minecraft/server'?{url:api,shortCircuit:true}:next(id,ctx);}});
const {system}=await import('@minecraft/server');
const {registerActionBar,actionBar}=await import('../src/bedrock/ActionBar.js');
registerActionBar();
function player(id){
 const log=[];return {id,log,isValid:true,onScreenDisplay:{setActionBar:t=>log.push(t)}};
}
test('Una escritura por jugador y ciclo, prioridad de salida y defensa en ambos órdenes',()=>{
 const a=player('a'),b=player('b');
 actionBar(a,'weapon','martillo');actionBar(b,'defense','núcleo');
 actionBar(a,'defense','núcleo');actionBar(b,'secondary','rugido');
 actionBar(a,'exit','salida');actionBar(a,'result','fallo');
 system.flush();assert.deepEqual(a.log,['salida']);assert.deepEqual(b.log,['núcleo']);
 system.currentTick+=9;
 assert.equal(actionBar(a,'weapon','báculo'),false);
 assert.equal(actionBar(b,'result','listo'),false);
 system.flush();system.currentTick+=4;
 actionBar(b,'secondary','listo');actionBar(b,'result','activado');
 system.flush();assert.deepEqual(b.log,['núcleo','activado']);
});
test('Renueva sin parpadear, descarta desconectados y recupera la barra tras la Grieta',()=>{
 const p=player('vivo'),q=player('sale');
 for(let i=0;i<41;i++){
  system.currentTick++;actionBar(p,'weapon','lista');system.flush();
 }
 assert.equal(p.log.length,3);
 actionBar(p,'defense','defensa');actionBar(q,'exit','regreso');q.isValid=false;system.flush();
 system.currentTick+=13;actionBar(p,'weapon','lista');system.flush();
 assert.deepEqual(p.log.slice(-2),['defensa','lista']);assert.deepEqual(q.log,[]);
});
test('Zona de reparación es esférica, la salida exige pisar la plataforma',()=>{
 const center={x:0,y:-43,z:0};
 assert.ok(withinRepairRadius({...center,x:3.5},center));
 assert.ok(!withinRepairRadius({...center,x:3.5,z:1},center));
 assert.ok(onRiftReturnPad({...center,x:1.49},center));
 assert.ok(!onRiftReturnPad({...center,y:-42},center));
});
test('Pieza con nombre largo conserva su ranura y el resumen, la Agenda explica la defensa',()=>{
 const label=pieceLabel(20,'Armadura personalizada con nombre largo',3,500,'A, B, C');
 assert.match(label,/… · ranura 21\n3\/500 desgaste · 3 enc/);
 assert.match(chapters.find(x=>x.id==='rift').activity,/Durante la defensa, agáchate/);
 for(const [i,b] of bestiary.entries()){
  assert.ok(b.description.length<=40&&b.note.length<=48);
  assert.match(beastEntry(i).body.rawtext[2].text,/actuar de cerca/);
 }
});
