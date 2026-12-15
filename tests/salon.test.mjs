import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const load=file=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+file+'.js','utf8').replace(/^import .+$/gm,'').replace(/\bexport /g,'');
const src=load('warland3/domain')+'\n'+load('recreation-layout');
const lib=vm.createContext({});
vm.runInContext(src,lib);
const {createAccount,buyRound,slot,skillResult,completeGoal}=lib;
const stamp=Date.UTC(2026,11,14,18);
const wallet=n=>createAccount('a','Test',false,n);
test('Las 125 combinaciones tienen un solo tótem y aplican el coste una vez',()=>{
 let coins=0,items=0;
 for(let i=0;i<125;i++){
  const a=wallet(2),r=[i%5,Math.floor(i/5)%5,Math.floor(i/25)];
  const tx=buyRound(a,'rodillos',stamp,'eclipse:1',{score:slot(r),diamond:r.every(n=>!n)});
  assert.equal(tx.fee,2);assert.equal(tx.delta,tx.reward-2);assert.equal(a.balance,tx.reward);
  coins+=a.balance;
  if(a.eclipseItem){assert.equal(i,0);assert.equal(a.eclipseItem.item,'totem_of_undying');items++}
 }
 assert.equal(coins,230);assert.equal(items,1);
});
test('La ruleta y la reserva de saldo se resuelven antes de revelar el resultado',()=>{
 const a=wallet(2);
 const tx=buyRound(a,'ruleta',stamp,'one',{score:12});
 assert.equal(a.balance,16);assert.equal(tx.delta,14);
 assert.throws(()=>buyRound(a,'ruleta',stamp,'one',{score:0}),/procesada/);
 assert.equal(a.balance,16);
 assert.throws(()=>buyRound(wallet(1),'ruleta',stamp,'two',{score:12}),/Necesitas/);
 assert.throws(()=>buyRound(wallet(2147483647),'ruleta',stamp,'three',{score:12}),/rango/);
 assert.equal(buyRound(wallet(2),'ruleta',stamp,'four',{score:2}).reward,4);
 assert.equal(buyRound(wallet(2),'ruleta',stamp,'five',{score:0}).reward,0);
});
for(const [kind,goal] of [['reflejos',6]])test(kind+' · un bono por día real y una sola liquidación',()=>{
 const a=wallet(20);
 const play=(op,at,n)=>{buyRound(a,kind,at,op);return skillResult(a,kind,n,at,op)};
 assert.equal(play('a',stamp,goal-2).reward,0);
 assert.equal(play('b',stamp,goal).reward,4);
 assert.equal(a.eclipseItem.item,'golden_apple');
 assert.throws(()=>skillResult(a,kind,goal,stamp,'b'),/cerrado/);
 assert.throws(()=>buyRound(a,kind,stamp,'c'),/premio/);
 delete a.eclipseItem;
 assert.equal(play('c',stamp+1000,goal).reward,2);
 assert(!a.eclipseItem);
 assert.equal(play('d',stamp+86400000,goal).reward,4);
 assert.equal(a.balance,22);
});
test('Un objetivo global no vuelve a pagar tras rotar los últimos 128 movimientos',()=>{
 const a=wallet(350);
 completeGoal(a,'guard',10,stamp);
 for(let i=0;i<130;i++)buyRound(a,'ruleta',stamp,String(i),{score:0});
 assert(!a.recentOperations.includes('global:guard'));
 assert.throws(()=>completeGoal(a,'guard',10,stamp),/cobrada/);
 assert.equal(a.balance,100);assert.equal(a.generatedMissions,10);
 assert.equal(a.pending.reduce((sum,t)=>sum+t.delta,0),-250);
});
test('Las doce posiciones tienen pasillo, volumen libre y distribución por tipo',()=>{
 const {tables}=vm.runInContext('({tables})',lib);
 const map=new Map();
 for(const [x,y,z,X,Y,Z,id] of lib.layout('casino'))for(let i=x;i<=X;i++)for(let j=y;j<=Y;j++)for(let l=z;l<=Z;l++)map.set([i,j,l].join(),id);
 for(const t of tables){
  assert.equal(tables.filter(s=>s.kind===t.kind).length,3);
  for(const s of tables)if(t!==s)assert(Math.hypot(s.x-t.x,s.z-t.z)>=5);
  for(let i=-1;i<=1;i++)for(let z=-1;z<=2;z++)for(let y=0;y<=2;y++){
   const key=[t.x+i,y,t.z+z].join();
   assert.equal(map.get(key),!i&&!z&&!y?'warland:gruta_mando':undefined,key);
  }
 }
});
test('El inventario lleno guarda el premio y el fallo de escritura revierte la entrega',()=>{
 const a=wallet(20),row={id:'a'},bag={size:1,item:'busy',getItem(){return this.item},setItem(i,item){this.item=item}};
 const p={isValid:true,sendMessage(){},getComponent:()=>({container:bag})};
 let fail=true;
 const repo={get:()=>a,mutate(id,fn){const draft=structuredClone(a);fn(draft);if(fail)throw Error('write');delete a.eclipseItem}};
 const env=vm.createContext({ItemStack:class{constructor(type){this.type=type}},insuredItem:()=>null});
 vm.runInContext(load('rewards'),env);
 env.configureRewards({ready:()=>true,w3:{ensure:()=>row,repo}});
 buyRound(a,'rodillos',stamp,'item',{diamond:true,score:12});
 assert(env.collectPrize(p));assert(a.eclipseItem);assert.equal(bag.item,'busy');
 bag.item=undefined;assert.throws(()=>env.collectPrize(p),/write/);
 assert.equal(bag.item,undefined);assert(a.eclipseItem);
 fail=false;assert(env.collectPrize(p));assert.equal(bag.item.type,'minecraft:totem_of_undying');
 assert(!a.eclipseItem);assert.equal(env.collectPrize(p),false);
});

test('Suerte de nácar se liquida una vez al empezar',()=>{
 for(let n=0;n<4;n++){
  const a=wallet(10);
  const tx=buyRound(a,'memoria',stamp,'suerte',{score:n===0?8:0});
  assert.equal(tx.reward,n===0?6:0);
  assert.equal(a.balance,n===0?14:8);
  assert.throws(()=>skillResult(a,'memoria',8,stamp,'suerte'),/cerrado/);
 }
});

test('Pulso pendiente conserva el turno al girar otras dos máquinas y se paga una vez',()=>{
 const a=wallet(40);
 buyRound(a,'reflejos',stamp,'skillA');
 buyRound(a,'rodillos',stamp,'A',{score:12,diamond:true},true);
 buyRound(a,'reflejos',stamp,'skillB',undefined,true);
 buyRound(a,'ruleta',stamp,'B',{score:2},true);
 assert.equal(skillResult(a,'reflejos',6,stamp,'skillA').reward,4);
 assert.throws(()=>skillResult(a,'reflejos',6,stamp,'skillA'),/cerrado/);
 assert.equal(skillResult(a,'reflejos',6,stamp,'skillB').reward,2);
 assert.equal(a.eclipseItem.item,'totem_of_undying');assert.equal(a.eclipseQueue[0].item,'golden_apple');
 assert.equal(a.balance,40-8+10+4+4+2);assert.equal(a.eclipseActive,undefined);
});
