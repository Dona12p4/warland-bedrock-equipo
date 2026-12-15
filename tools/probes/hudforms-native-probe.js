// WARLAND_HUDFORMS_PROBE=1, disposable BDS. Only the UI response is simulated.
import {world,system,GameMode} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {performAction} from './components/warland_bp/actions.js';
import {FIRST_JOURNEY} from './components/warland_bp/first-journey.js';
import {BRIDGE} from './components/warland_bp/past-encounter.js';
import {menu} from './components/warland_dark_bp/main.js';
import {operator} from './components/warland_bp/operators.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const checks=[],trace=[],players=[];
const check=(name,ok)=>{checks.push({name,passed:!!ok});if(!ok)throw Error(name)};
system.runTimeout(async()=>{
 const overworld=world.getDimension('overworld'),end=world.getDimension('the_end');
 const proto=ActionFormData.prototype,{title,button,show}=proto;
 const forms=new WeakMap(),queue=new Map();
 const plan=(p,...names)=>queue.set(p.id,names);
 const last=()=>trace[trace.length-1];
 try{
  overworld.runCommand('tickingarea add circle 10008 151 10008 2 wl_uhud true');
  end.runCommand('tickingarea add circle 8 53 8 2 wl_uhud_e true');
  await wait(50);
  overworld.runCommand('fill 10000 150 10000 10015 150 10015 stone');
  overworld.runCommand('fill 10000 151 10000 10015 156 10015 air');
  for(const [i,name] of ['HudAdmin','HudGuest'].entries()){
   const p=spawnSimulatedPlayer({dimension:overworld,x:10004.5+i*3,y:151,z:10008.5},name,GameMode.Survival);
   players.push(p);
   p.setDynamicProperty('warland:welcome_hud_107',true);
   p.setDynamicProperty(FIRST_JOURNEY,'complete');
   p.setDynamicProperty('warland:lobby_arrived_v1',true);
   p.setDynamicProperty(BRIDGE.key,true);
  }
  await wait(40);
  const [a,b]=players,op='warland:operator_'+a.id;
  world.setDynamicProperty(op,a.name);
  check('only one operator',operator(a)&&!operator(b));
  proto.title=function(t){forms.set(this,{t,rows:[]});return title.call(this,t)};
  proto.button=function(label,art){forms.get(this)?.rows.push([label,art]);return button.call(this,label,art)};
  proto.show=async function(p){
   const form=forms.get(this),answer=queue.get(p.id)?.shift();
   if(!form)return {canceled:true};
   const i=form.rows.findIndex(([text])=>text===answer);
   trace.push({t:form.t,p:p.name,rows:form.rows.map(x=>x[0]),icons:form.rows.every(x=>!!x[1]),answer,i});
   if(answer==='REVOKE'){world.setDynamicProperty(op,undefined);return {canceled:false,selection:1}}
   return i<0?{canceled:true}:{canceled:false,selection:i};
  };
  await menu(b);
  check('outside guest has no travel form',trace.length===0);
  plan(a,'Administración','Dimensiones','El Umbral','Volver');
  performAction('menu',a);await wait(25);
  const route=trace.find(q=>q.t==='WL > El Umbral');
  check('journal opens themed Umbral',route?.rows[0]==='Entrar al Umbral'&&route.icons);
  check('four original controls and back',route.rows.length===5&&route.rows[4]==='Volver');
  check('back reopens dimensions',last().t==='WL > Dimensiones'&&!queue.get(a.id).length);
  const inventory=a.getComponent('minecraft:inventory').container;
  const count=()=>Array.from({length:inventory.size},(_,i)=>inventory.getItem(i)).filter(i=>i?.typeId==='warland:vision_umbral').reduce((n,i)=>n+i.amount,0);
  const start=count();
  plan(a,'Ecolocalizador · Reutilizable');await menu(a);
  check('item selection dispatches once',count()===start+1&&a.dimension.id===overworld.id);
  plan(a,'REVOKE');const free=inventory.emptySlotsCount;await menu(a);
  check('revocation blocks stale selection',!operator(a)&&inventory.emptySlotsCount===free);
  world.setDynamicProperty(op,a.name);
  for(const [i,p]of players.entries())p.teleport({x:8.5+i*2,y:53,z:8.5},{dimension:end});
  await wait(16);
  check('two players in Umbral',players.every(p=>p.dimension.id===end.id));
  const n=trace.length;
  plan(a,'Explorar biomas','Cuevas del Vacío','Volver','Volver','Invocar criaturas','Volver','Cerrar');
  plan(b,'Cerrar');
  await Promise.all([menu(a),menu(b)]);
  const pages=trace.slice(n),host=pages.filter(x=>x.p===a.name),guest=pages.filter(x=>x.p===b.name);
  check('private guest controls',guest.length===1&&guest[0].rows.join('|')==='Brújula · Prueba|Reanudar música|Cerrar');
  check('each HUD has artwork and route',pages.every(x=>x.t.startsWith('WL > ')&&x.icons));
  check('five biomes plus caves and back',host[1]?.t==='WL > Biomas del Umbral'&&host[1].rows.length===7);
  check('three caves plus back',host[2]?.t==='WL > Cuevas del Vacío'&&host[2].rows.length===4);
  check('creature picker',host[5]?.t==='WL > Criaturas del Umbral'&&host[5].rows.length===7);
  check('all transitions consumed',host.length===7&&host.every(x=>x.i>=0)&&!queue.get(a.id).length);
  check('no unintended travel',players.every(p=>p.dimension.id===end.id));
  b.runCommand('warland:umbral');await wait(6);
  check('standalone command same HUD',last()?.p===b.name&&last().t==='WL > El Umbral'&&last().i===-1);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks,trace:trace.map(x=>[x.p,x.t,x.answer,x.i])}));}
 finally{
  Object.assign(proto,{title,button,show});
  for(const p of players)try{p.disconnect()}catch{}
  try{overworld.runCommand('tickingarea remove wl_uhud')}catch{}
  try{end.runCommand('tickingarea remove wl_uhud_e')}catch{}
 }
},120);
