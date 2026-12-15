import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';

// Lote 1 del equipo (0.1.180): política de movimiento, silencio del HUD en El Pasado,
// caché de jugadores por tick, categorías de creativo y balance generado.
const api='data:text/javascript,'+encodeURIComponent(`
const signal=()=>({subscribe(f){(this.fns??=[]).push(f);},emit(e){for(const f of this.fns??[])f(e);}});
export const system={currentTick:10,runInterval(){}};
export const world={all:[],calls:0,getAllPlayers(){this.calls++;return [...this.all];},afterEvents:{playerSpawn:signal(),playerLeave:signal()}};
`);
registerHooks({resolve(id,ctx,next){return id==='@minecraft/server'?{url:api,shortCircuit:true}:next(id,ctx);}});
const {system,world}=await import('@minecraft/server');
const {travelBlocked,blockedTravelHint,TRAVEL_BLOCKED_TEXT}=await import('../src/bedrock/MobilityPolicy.js');
const {showEquipmentHint}=await import('../src/bedrock/EquipmentHud.js');
const {tickPlayers}=await import('../src/bedrock/TickPlayers.js');
const bar=[];
const player=(dimension,props={},tags=[])=>({isValid:true,dimension:{id:dimension},getDynamicProperty:k=>props[k],hasTag:t=>tags.includes(t),
  onScreenDisplay:{setActionBar:t=>bar.push(t)}});

test('Política de movimiento: solo el End bloquea, con ambos identificadores, y el aviso usa el texto del equipo',()=>{
  assert.equal(travelBlocked('minecraft:the_end'),true);assert.equal(travelBlocked('the_end'),true);
  for(const id of ['minecraft:overworld','minecraft:nether','warland:el_pasado'])assert.equal(travelBlocked(id),false);
  assert.equal(TRAVEL_BLOCKED_TEXT,'§7El Umbral bloquea el desplazamiento de este objeto.');
  bar.length=0;blockedTravelHint(player('minecraft:overworld'));assert.deepEqual(bar,[]);
  const gone=player('minecraft:the_end');gone.isValid=false;blockedTravelHint(gone);assert.deepEqual(bar,[]);
  blockedTravelHint(player('minecraft:the_end'));assert.deepEqual(bar,[TRAVEL_BLOCKED_TEXT]);
});
test('HUD de equipo: callado en El Pasado con la guía o la película; normal en cualquier otro caso',()=>{
  bar.length=0;
  assert.equal(showEquipmentHint(player('warland:el_pasado',{'warland:first_journey_v1':'guide'}),'x'),false);
  assert.equal(showEquipmentHint(player('warland:el_pasado',{},['warland_past_film']),'x'),false);
  assert.deepEqual(bar,[]);
  assert.equal(showEquipmentHint(player('warland:el_pasado',{'warland:first_journey_v1':'done'}),'a'),true);
  assert.equal(showEquipmentHint(player('minecraft:overworld',{'warland:first_journey_v1':'guide'},['warland_past_film']),'b'),true);
  assert.deepEqual(bar,['a','b']);
});
test('Jugadores por tick: una lectura por tick y la reconexión la invalida',()=>{
  world.all=['a'];system.currentTick=100;world.calls=0;
  assert.deepEqual(tickPlayers(),['a']);world.all=['a','b'];assert.deepEqual(tickPlayers(),['a']);assert.equal(world.calls,1);
  world.afterEvents.playerSpawn.emit({});assert.deepEqual(tickPlayers(),['a','b']);assert.equal(world.calls,2);
  world.all=['b'];world.afterEvents.playerLeave.emit({});assert.deepEqual(tickPlayers(),['b']);
  system.currentTick++;world.all=[];assert.deepEqual(tickPlayers(),[]);
});
test('Categorías de creativo y balance: todo el equipo va en Equipamiento con su grupo y el daño sale del config',()=>{
  const read=n=>JSON.parse(fs.readFileSync('behavior_packs/items/'+n+'.json','utf8'))['minecraft:item'];
  const groups={boots:'boots',leggings:'leggings',chestplate:'chestplate',helmet:'helmet'};
  for(const set of ['astral_dark','astral_light','chitin','geode'])for(const [piece,group] of Object.entries(groups))
    assert.deepEqual(read(set+'_'+piece).description.menu_category,{category:'equipment',group:'minecraft:itemGroup.name.'+group},set+'_'+piece);
  assert.deepEqual(read('shadow_daggers').description.menu_category,{category:'equipment',group:'minecraft:itemGroup.name.sword'});
  assert.deepEqual(read('void_scythe').description.menu_category,{category:'equipment',group:'minecraft:itemGroup.name.axe'});
  assert.deepEqual(read('zephyr_cloak').description.menu_category,{category:'equipment',group:'minecraft:itemGroup.name.chestplate'});
  for(const n of ['astral_spear','chitin_staff','telluric_hammer','horizon_bow'])assert.deepEqual(read(n).description.menu_category,{category:'equipment'},n);
  assert.equal(read('shadow_daggers').components['minecraft:damage'].value,5);
  assert.equal(read('chitin_staff').components['minecraft:damage'].value,7);
});
