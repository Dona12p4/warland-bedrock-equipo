import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const url=s=>'data:text/javascript,'+encodeURIComponent(s);
const api=url(`
const sig=()=>({fns:[],subscribe(f){this.fns.push(f);},emit(e){for(const f of this.fns)f(e);}});
export const system={currentTick:0,timeouts:[],runTimeout(f,d){this.timeouts.push([this.currentTick+d,f]);},advance(n){this.currentTick+=n;const due=this.timeouts.filter(t=>t[0]<=this.currentTick);this.timeouts=this.timeouts.filter(t=>t[0]>this.currentTick);for(const t of due)t[1]();}};
export const world={afterEvents:{playerSpawn:sig(),playerDimensionChange:sig()}};
export class Player{}`);
registerHooks({resolve(spec,ctx,next){return spec==='@minecraft/server'?{url:api,shortCircuit:true}:next(spec,ctx);}});
const {system,world}=await import('@minecraft/server');
const {registerCooldownResync,restoreBar,COOLDOWN_BARS}=await import('../src/bedrock/CooldownResync.js');
const {resyncTicks}=await import('../src/equipment/CooldownResync.js');
const {TOTEM}=await import('../src/config/PrimordialTotem.js');
registerCooldownResync();
const prop=(started,expires)=>JSON.stringify({schema:1,started,expires});
function player(raw,bar=0){
  const calls=[];
  return {isValid:true,calls,bar,
    getDynamicProperty:()=>raw,
    getItemCooldown(){return this.bar;},
    startItemCooldown(c,t){calls.push([c,t]);}};
}
test('resyncTicks convierte el restante a ticks con tope de 1200',()=>{
  assert.equal(resyncTicks(prop(0,18000),10000),160);
  assert.equal(resyncTicks(prop(0,60000),0),1200);
  assert.equal(resyncTicks(prop(0,18001),0),361);
});
test('resyncTicks: vencida, ausente o corrupta no restaura nada',()=>{
  assert.equal(resyncTicks(prop(0,1000),1000),0);
  assert.equal(resyncTicks(undefined,5),0);
  assert.equal(resyncTicks('{no json',5),0);
  assert.equal(resyncTicks(prop(5,1),5),0);
  assert.equal(resyncTicks(42,5),0);
});
test('registro: el Tótem enlaza su categoría vanilla con su propiedad persistida',()=>{
  assert.deepEqual(COOLDOWN_BARS.map(b=>[b.category,b.key]),[[TOTEM.cooldown,TOTEM.key]]);
});
test('reconexión con 20 s restantes reaplica ~400 ticks (el restante)',()=>{
  const now=Date.now(),p=player(prop(now-(TOTEM.cooldownMs-20000),now+20000));
  world.afterEvents.playerSpawn.emit({player:p,initialSpawn:true});
  assert.equal(p.calls.length,0);
  system.advance(2);
  assert.equal(p.calls.length,1);
  assert.equal(p.calls[0][0],TOTEM.cooldown);
  assert.ok(p.calls[0][1]>=398&&p.calls[0][1]<=400,String(p.calls[0][1]));
});
test('recarga vencida o propiedad corrupta: ninguna llamada',()=>{
  const now=Date.now(),expired=player(prop(now-20000,now-1)),bad=player('{corrupta'),none=player(undefined);
  for(const p of [expired,bad,none])world.afterEvents.playerSpawn.emit({player:p,initialSpawn:true});
  system.advance(2);
  assert.equal(expired.calls.length+bad.calls.length+none.calls.length,0);
});
test('un respawn sin initialSpawn no resincroniza y un jugador inválido se ignora',()=>{
  const now=Date.now(),a=player(prop(now,now+20000)),b=player(prop(now,now+20000));
  world.afterEvents.playerSpawn.emit({player:a,initialSpawn:false});
  world.afterEvents.playerSpawn.emit({player:b,initialSpawn:true});b.isValid=false;
  system.advance(2);
  assert.equal(a.calls.length+b.calls.length,0);
});
test('no pisa una barra vanilla igual o mayor ya activa',()=>{
  const now=Date.now(),p=player(prop(now,now+20000),500);
  world.afterEvents.playerSpawn.emit({player:p,initialSpawn:true});system.advance(2);
  assert.equal(p.calls.length,0);
});
test('cambio de dimensión resincroniza la barra con el restante',()=>{
  const now=Date.now(),p=player(prop(now-8000,now+10000));
  world.afterEvents.playerDimensionChange.emit({player:p});system.advance(2);
  assert.equal(p.calls.length,1);
  assert.ok(p.calls[0][1]>=199&&p.calls[0][1]<=200);
});
test('rechazo de la puerta tras reconectar usa el restante y nunca la duración completa',()=>{
  const now=Date.now(),p=player(prop(now-(TOTEM.cooldownMs-5000),now+5000));
  assert.equal(restoreBar(p,TOTEM.cooldown,TOTEM.key,now),true);
  assert.ok(p.calls[0][1]<=100);
  assert.notEqual(p.calls[0][1],TOTEM.cooldownMs/50);
});
