import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
let script = readFileSync(new URL('../behavior_packs/scripts/ultimate/UltimateStall.js', import.meta.url), 'utf8').replace(/^import .*;\s*$/gm, '').replace(/^export /gm, '');
script += '\nglobalThis.tick = tickUltimateStall;';
const system = { currentTick: 0, runInterval() {} }, messages = [], pivots = [];
function item(amount = 1) { return { typeId: 'warland:frisbee', amount, clone() { return item(this.amount); } }; }
function player(id, team) { const slots = [undefined, undefined]; return { id, name:id, team, joined:true, slots, selectedSlotIndex:0, location:{}, getComponent() { return { container: { size:slots.length, getItem:i=>slots[i], setItem(i,v){slots[i]=v;} } }; }, sendMessage:m=>messages.push([id,m]) }; }
const sounds=[];
const attacker=player('atacante','red'), defender=player('defensor','blue');
attacker.slots[0]=item(); attacker.dimension={getPlayers:()=>[attacker,defender],playSound:id=>sounds.push(id)}; defender.dimension=attacker.dimension;
const world={getAllPlayers:()=>[attacker,defender]};
let matchId=1, dummyEnabled=false, dummies=[];
const ctx={tickPlayers:()=>world.getAllPlayers(),ultimateMatchId:()=>matchId,ultimateByFieldEnabled:()=>false,ultimateModeGeneration:()=>0,world,system,teamOf:p=>p.team,inUltimateMatch:p=>p.joined,hasSelectedDisc:p=>p.slots[p.selectedSlotIndex]?.typeId==='warland:frisbee',ultimateTravelBlocked:()=>false,nearbyTestDummies:()=>dummyEnabled?dummies:[],clearUltimatePivot:p=>pivots.push(['clear',p.id]),establishUltimatePivot:p=>pivots.push(['set',p.id]),Map,Set,Math};
runInNewContext(script,ctx);
ctx.tick(); assert(messages.some(([id,m])=>id==='atacante' && m.includes('10 s'))); assert(messages.some(([id,m])=>id==='defensor' && m.includes('10 s')));
system.currentTick=200; ctx.tick(); assert.equal(attacker.slots[0],undefined); assert.equal(defender.slots[0].typeId,'warland:frisbee'); assert(pivots.some(([x,id])=>x==='set'&&id==='defensor'));
attacker.slots[0]=item(); defender.selectedSlotIndex=1; defender.slots[1]={ typeId:'minecraft:stone' }; system.currentTick=220; ctx.tick(); system.currentTick=420; ctx.tick(); assert(attacker.slots[0], 'full inventory must preserve original disc');
defender.slots[1]=undefined; system.currentTick=425; ctx.tick(); assert.equal(attacker.slots[0],undefined); assert(defender.slots[1]);
attacker.slots[0]=item(); attacker.joined=false; system.currentTick=450; ctx.tick(); system.currentTick=700; ctx.tick(); assert(attacker.slots[0], 'practice must not transfer disc');
attacker.joined=true; defender.joined=false; dummies=[{id:'dummy',team:'blue'}]; dummyEnabled=false; messages.length=0; system.currentTick=710; ctx.tick(); assert.equal(messages.length,0,'disabled dummies do not count');
dummyEnabled=true; system.currentTick=720; ctx.tick(); assert(messages.some(([id,m])=>id==='atacante'&&m.includes('10 s')));
system.currentTick=920; ctx.tick(); assert(attacker.slots[0], 'dummy expiry must not remove or duplicate the disc'); assert(messages.some(([id,m])=>id==='atacante'&&m.includes('no se simula la transferencia')));
messages.length=0; ctx.tick(); assert.equal(messages.length,0,'expiry warning is sent once');
dummyEnabled=false; ctx.tick(); dummyEnabled=true; system.currentTick=930; ctx.tick(); assert(messages.some(([id,m])=>id==='atacante'&&m.includes('10 s')),'re-enabling starts a new count');
// Sin partido mundial activo se descartan las cuentas; al volver empieza una nueva.
messages.length=0; matchId=0; system.currentTick=931; ctx.tick(); matchId=1;
system.currentTick=935; ctx.tick(); system.currentTick=1132; ctx.tick();
assert(!messages.some(([,m])=>m.includes('no se simula la transferencia')),'the count is cleared when there is no match');
system.currentTick=1136; ctx.tick(); assert(messages.some(([id,m])=>id==='atacante'&&m.includes('no se simula la transferencia')),'a new count expires from its own start');
assert.deepEqual(sounds,['warland.preview.foul','warland.preview.foul'],'one whistle per completed transfer, including retry after a full inventory');
console.log('Ultimate stall checks passed');
