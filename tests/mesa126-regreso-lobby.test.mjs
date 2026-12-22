import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=name=>fs.readFileSync(name,'utf8').replaceAll('\r','');
const file='packs/behavior_packs/WARLAND_Lobby_BP/scripts/past-return.js';
const fresh=read('tests/past_lobby_return.mjs');
const fixture=vm.runInNewContext(fresh.slice(fresh.indexOf('function fixture()'),fresh.indexOf('\n}\n{')+2)+'\nfixture',{fs,vm,assert,file,console});
const visitors='warland:past_bridge_seen_v1';
function commands(f){
 const owned='wl_lobby_past_return',book=new Set(['external']),record=[],cfg={};
 f.over.runCommand=text=>{
  const name=text.match(/wl_lobby_\w+/)?.[0];
  assert.equal(name,owned);record.push(text);
  if(text.includes(' add ')){
   if(book.has(name))return {successCount:0};
   book.add(name);return {successCount:1}
  }
  if(cfg.fail){cfg.fail--;throw Error('busy')}
  if(cfg.zero){cfg.zero--;return {successCount:0}}
  return {successCount:+book.delete(name)};
 };
 return {cfg,book,record,owned};
}
test('TK-2b · limpia el nombre de regreso antiguo al cargar, sin tocar nombres vecinos',()=>{
 const captured=[],events=new Proxy({},{get:(_,k)=>({subscribe:fn=>{if(k==='worldLoad')captured.push(fn)}})});
 const calls=[];
 const world={getDimension:id=>({runCommand:s=>calls.push([id,s])}),beforeEvents:events,afterEvents:events};
 const src=read('packs/behavior_packs/WARLAND_BP/scripts/recreation.js').replace(/^import .*;$/gm,'').replaceAll('export ','');
 vm.runInNewContext(src+'\nregisterRecreation(()=>{})',{world,system:{runInterval(){}},PAST:{dimension:'past'},tables:[],islands:{paseo:{},casino:{}},console});
 assert.equal(captured.length,1);captured[0]();
 assert.deepEqual(calls.filter(([id])=>id==='overworld').map(([,s])=>s).sort(),['casino','paseo','undefined'].map(a=>'tickingarea remove wl_atlas_home_'+a));
 assert.equal(calls.length,5);
});
for(const action of ['exit','offline','remove failure','zero']){
 test('AR-3 · retira el área tras '+action+' aunque otro jugador muera',()=>{
  const f=fixture(),l=commands(f),p=f.player('A'),q=f.player('B');
  p.location.x=850;p.setDynamicProperty(visitors,true);f.visitors.push(p,q);
  f.poll();q.health=0;f.props.set('warland:heart_overlay_v1',true);
  for(let i=0;i<10;i++)f.poll();
  assert.equal(l.record.length,1);assert(l.book.has(l.owned));
  if(action==='offline')f.visitors.shift();else p.location.x=950;
  if(action==='remove failure')l.cfg.fail=1;
  if(action==='zero')l.cfg.zero=1;
  for(let i=0;i<16;i++)f.poll();
  assert.deepEqual([...l.book],['external']);assert.equal(l.record.length,action==='offline'||action==='exit'?2:3);
 });
}
test('AR-3 · no relanzar una retirada en cada consulta si el comando sigue fallando',()=>{
 const f=fixture(),l=commands(f),p=f.player('A');p.setDynamicProperty(visitors,true);f.visitors.push(p);f.poll();
 l.cfg.fail=100;f.visitors.length=0;
 for(let i=0;i<50;i++)f.poll();
 assert(l.record.length>2&&l.record.length<9);assert(l.book.has(l.owned));
 l.cfg.fail=0;
 for(let i=0;i<100;i++)f.poll();
 assert.deepEqual([...l.book],['external']);
});
test('AR-3 · la retirada en espera no interfiere con el siguiente visitante',()=>{
 const f=fixture(),l=commands(f),p=f.player('A');p.setDynamicProperty(visitors,true);f.visitors.push(p);f.poll();
 l.cfg.fail=1;f.visitors.length=0;f.poll();f.visitors.push(p);
 for(let i=0;i<15;i++)f.poll();
 assert(l.book.has(l.owned));assert(l.record.length<=4);
 f.visitors.length=0;for(let i=0;i<10;i++)f.poll();assert.deepEqual([...l.book],['external']);
});
for(const delay of [119,120,121]){
 test('RB-2 · acuse del cruce en el tick '+delay,async()=>{
  const f=fixture(),l=commands(f),p=f.player('A'),notices=[];
  let moves=0,clock=0;const move=p.teleport.bind(p);
  p.teleport=(at,opt)=>{moves++;function pending(){if(++clock===delay)move(at,opt);else f.timers.push(pending)}f.timers.push(pending)};
  const ok=await f.pump(f.transfer(p,'survival',()=>p.dimension===f.past,{onHold:s=>notices.push(s)}));
  assert.equal(ok,delay<=120);assert.equal(moves,1);
  assert.equal(notices.length,ok?0:1);assert.equal(f.plays.length,+ok);
  for(const fn of f.timers.splice(0))fn();
  assert.equal(p.dimension,f.over);assert.equal(p.mode,ok?'survival':'adventure');
  assert.deepEqual([...l.book],['external']);
 });
}
test('RB-1 · la muerte de otro jugador durante 135 ticks no devuelve a quien llegó',async()=>{
 const f=fixture(),p=f.player('A');let moves=0,count=0;
 const move=p.teleport.bind(p);
 p.teleport=(at,opt)=>{moves++;move(at,opt);f.props.set('warland:heart_overlay_v1',true);function pop(){if(++count===135)f.props.delete('warland:heart_overlay_v1');else f.timers.push(pop)}f.timers.push(pop)};
 assert(await f.pump(f.transfer(p,'survival',()=>p.dimension===f.past)));assert.equal(moves,1);assert.equal(f.plays.length,1);
});
test('RB-4 · el aviso de espectador distingue el origen del modo aventura actual',async()=>{
 const f=fixture(),p=f.player('A'),reasons=[];
 assert.equal(await f.transfer(p,'spectator',()=>true,{onHold:s=>reasons.push(s)}),false);
 assert.match(reasons[0],/origen.*espectador/i);assert.equal(p.mode,'adventure');assert.equal(f.commands.length,0);
});
