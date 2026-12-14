import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {ColossusCombat} from '../src/core/ColossusCombat.js';

const mock='data:text/javascript,'+encodeURIComponent('export const system={currentTick:0,runInterval(f){this.flush=f;}};');
registerHooks({resolve(id,ctx,next){return id==='@minecraft/server'?{url:mock,shortCircuit:true}:next(id,ctx);}});
const {system}=await import('@minecraft/server');
const {actionBar,registerActionBar}=await import('../src/bedrock/ActionBar.js');
const {trialSignals}=await import('../src/bedrock/TrialSignals.js');
registerActionBar();

function player(id){
  const hud=[],titles=[];
  return {id,hud,titles,isValid:true,onScreenDisplay:{setActionBar:t=>hud.push(t),setTitle:t=>titles.push(t)}};
}
function frame(c,players,stage,tick,occupied=false){
  system.currentTick=tick;
  c.setParticipants(players.length);
  c.presentation.step(stage,tick,occupied||tick<c.recoveryUntil,false);
  const cue=c.cue(stage,tick);
  if(cue)trialSignals({dimension:{getPlayers:()=>players}},'geode_colossus',players,cue,c,tick);
  system.flush();
  return cue;
}

test('50 % durante el verde: el bono acaba antes del rugido y la resistencia comienza con el título',()=>{
  const c=new ColossusCombat(true),p=player('solo');
  frame(c,[p],4,98);c.openRecovery(100,32);
  for(let tick=100;tick<=164;tick++){
    const stage=tick<110?4:5;
    const cue=frame(c,[p],stage,tick);
    assert.equal(cue==='phase',tick===132);
    assert.equal(c.enraged,tick>=132);
    assert.equal(c.phase(stage),tick<132?1:2);
    assert.equal(c.presentation.roaring,tick>=132&&tick<164);
    assert.equal(c.incomingDamage('solo',20,tick),tick<120?25:tick<132?20:11);
    assert.equal(p.hud.at(-1),tick<120?'§aContraataca ahora · +25 %':' ');
    assert.equal(p.titles.length,tick<132?0:1);
  }
  assert.deepEqual(p.hud,['§aContraataca ahora · +25 %',' ']);
  assert.deepEqual(p.titles,['§6FASE II']);
});

test('Saltar del 60 % al 20 % durante un ataque no adelanta ni la velocidad ni la armadura de fase II',()=>{
  const c=new ColossusCombat(true),p=player('salto');
  frame(c,[p],4,200);
  frame(c,[p],8,202,true);
  assert.equal(c.phase(8),1);assert.equal(c.incomingDamage(p.id,20,202),20);
  assert.equal(frame(c,[p],8,204),'phase');
  assert.equal(c.phase(8),2);assert.equal(c.incomingDamage(p.id,20,204),11);
  const reload=new ColossusCombat(true);
  assert.equal(frame(reload,[p],8,206),undefined);
  assert.equal(reload.presentation.ready,true);assert.equal(reload.incomingDamage(p.id,20,206),11);
  assert.equal(p.titles.length,1);
});

test('El grupo recibe aviso sin porcentaje absoluto y un jugador en guardia espera hasta que sea vulnerable',()=>{
  const c=new ColossusCombat(true),a=player('a'),b=player('b');
  c.counter(a.id,307);c.openRecovery(300,12);
  frame(c,[a,b],3,300);
  assert.deepEqual(a.hud,[]);assert.deepEqual(b.hud,['§aContraataca ahora']);
  frame(c,[a,b],3,308);
  assert.deepEqual(a.hud,['§aContraataca ahora']);
  frame(c,[a,b],3,312);
  assert.equal(a.hud.at(-1),' ');assert.equal(b.hud.at(-1),' ');
});

test('El vencimiento no tapa una recarga, una salida ni un mensaje posterior de la misma clase',()=>{
  const c=new ColossusCombat(true),a=player('a'),b=player('b'),d=player('d');
  c.openRecovery(400,12);frame(c,[a,b,d],3,400);
  system.currentTick=405;
  actionBar(a,'exit','salida');actionBar(d,'defense','núcleo');system.flush();
  system.currentTick=412;
  actionBar(b,'weapon','recarga');system.flush();
  assert.deepEqual([a.hud.at(-1),b.hud.at(-1),d.hud.at(-1)],['salida','recarga','núcleo']);
  assert.equal(a.hud.length+b.hud.length+d.hud.length,6);
});

test('El lote descarta avisos que vencen antes del envío y olvida al jugador desconectado',()=>{
  const a=player('temprano'),b=player('sale');
  system.currentTick=500;
  actionBar(a,'defense','vence',501);actionBar(b,'defense','corto',503);
  system.currentTick=501;system.flush();
  b.isValid=false;
  system.currentTick=503;system.flush();
  assert.deepEqual(a.hud,[]);assert.deepEqual(b.hud,['corto']);
});

test('Otra referencia del jugador conserva el mensaje nuevo al vencer el anterior',()=>{
  const a=player('igual'),other={...a};
  system.currentTick=600;
  actionBar(a,'defense','ventana',610);system.flush();
  system.currentTick=606;
  actionBar(other,'exit','retirada');system.flush();
  system.currentTick=610;system.flush();
  assert.deepEqual(a.hud,['ventana','retirada']);
});

test('Fase II · el contacto aceptado solo quita el verde de esa apertura a quien recibe el golpe',async()=>{
  const {monitorEncounter,contactDamage}=await import('../src/bedrock/ColossusAudit.js');
  const c=new ColossusCombat(true),p=player('recibe'),q=player('evita');
  frame(c,[p,q],5,300);
  monitorEncounter(undefined,()=>{
    for(const who of [p,q])contactDamage({...who,applyDamage:()=>who===p},1,{});
  },c);
  c.openRecovery(302,12);
  frame(c,[p,q],5,302);
  assert.deepEqual(p.hud,[]);
  assert.deepEqual(q.hud,['§aContraataca ahora']);
  assert.ok(c.incomingDamage(p.id,10,302)<5);
  assert.equal(c.incomingDamage(q.id,10,302),12.5/1.25);
  c.openRecovery(350,20);
  frame(c,[p,q],5,350);
  assert.equal(p.hud.at(-1),'§aContraataca ahora');
  assert.equal(c.incomingDamage(p.id,10,350),c.incomingDamage(q.id,10,350));
});

test('El primer tramo y una acción cancelada conservan el bono',()=>{
  const c=new ColossusCombat(true);
  c.cue(1,0);c.connected('a');c.openRecovery(20,20);
  assert.equal(c.incomingDamage('a',10,21),12.5);
  c.cue(5,42);c.cue(5,76);c.connected('a');c.discardCancelledAction();c.openRecovery(80,20);
  assert.equal(c.incomingDamage('a',10,80),12.5);
});
