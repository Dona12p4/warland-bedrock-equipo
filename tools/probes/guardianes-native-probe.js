// Laboratorio desechable, generación real de las columnas centrales y uso sobre bloques.
import {world,system,GameMode,EntityDamageCause,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {caverns,ensureChunk} from './components/warland_dark_bp/terrain.js';
import {shrine} from './components/warland_dark_bp/guardianes.js';
import {award} from './components/warland_dark_bp/guardian-relics.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);if(!ok)throw Error(name+' '+JSON.stringify(detail))};
const add=(o,x=0,y=0,z=0)=>({x:o.x+x,y:o.y+y,z:o.z+z});
const block=(o,y=-1)=>({x:Math.floor(o.x),y:Math.floor(o.y)+y,z:Math.floor(o.z)});
const mode=m=>m.getProperty('warland:gesto');
const bag=p=>p.getComponent('inventory').container;
const amount=(p,id)=>Array.from({length:bag(p).size},(_,i)=>bag(p).getItem(i)).filter(v=>v?.typeId===id).reduce((a,b)=>a+b.amount,0);
function find(kind){
 for(let i=20;i<64;i++)for(let j=10;j<48;j++){
  const s=caverns.plan(i,j,kind);if(s)return s;
 }
 throw Error('plan '+kind);
}
system.runTimeout(async()=>{
 const d=world.getDimension('the_end'),home=world.getDimension('overworld'),players=[],hits=[];
 try{
  home.runCommand('tickingarea add circle 200 92 200 1 entrant true');home.runCommand('difficulty normal');await wait(30);
  for(const name of ['DanielGamerSC','SocioGuardian']){
   const p=spawnSimulatedPlayer({dimension:home,x:200,y:92,z:200},name,GameMode.Creative);
   p.setDynamicProperty('warland:welcome_hud_107',true);
   p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
   players.push(p);
  }
  const [p,q]=players;await wait(20);
  for(const u of players)u.teleport({x:8.5,y:53,z:8.5},{dimension:d});
  await wait(55);
  // Aislar la inmunidad breve tras golpes ajenos a la prueba. No cancelar
  // daño del guardián, ni alterar sus ventanas, daño, posición o animación.
  world.beforeEvents.entityHurt.subscribe(e=>{
   if(players.some(u=>u.id===e.hurtEntity.id)&&!['warland:astado','warland:quebramareas'].includes(e.damageSource.damagingEntity?.typeId))e.cancel=true;
  });
  world.afterEvents.entityHurt.subscribe(e=>{
   const a=e.damageSource.damagingEntity;
   if(a&&['warland:astado','warland:quebramareas'].includes(a.typeId))hits.push([a.typeId,e.hurtEntity.id,mode(a),e.damage]);
  });
  const clean=system.runInterval(()=>{for(const u of players)if(u.isValid)u.getComponent('health').resetToMaxValue()},4);
  for(const wet of [false,true]){
   const kind=wet?'pool':'garden',id=wet?'warland:quebramareas':'warland:astado',site=find(kind);
   const {o,altars,key}=shrine(site,wet);
   d.runCommand('tickingarea add circle '+Math.floor(o.x)+' 64 '+Math.floor(o.z)+' 2 gp'+kind+' true');await wait(42);
   for(let i=3;i<=5;i++)for(let j=3;j<=5;j++)await ensureChunk(site.x/16+i,site.z/16+j);
   const x=site.x/16+4,z=site.z/16+4;
   check(kind+' catalogued',caverns.saved(x,z)?.kind===kind);
   const below=()=>d.getBlock(block(o)).typeId,floor=below();
   const target=altars[0];
   for(const [i,u] of players.entries()){
    u.teleport(add(target,0,.08,1.6+i),{dimension:d});u.setGameMode(GameMode.Survival);
   }
   await wait(32);
   const get=()=>d.getEntities({type:id,location:o,maxDistance:12}),m=get()[0];
   check(kind+' one dormant guardian',get().length===1&&mode(m)===0,{o,floor,a:altars.map(v=>d.getBlock(block(v)).typeId),where:p.location});
   const hp=m.getComponent('health'),life=hp.currentValue;
   const strike=(u,n)=>m.applyDamage(n,{cause:EntityDamageCause.entityAttack,damagingEntity:u});
   strike(p,2);await wait(2);check('sleep protected '+kind,life===hp.currentValue);
   const item=wet?'warland:fulgor_crudo':'warland:resina_lucida',qty=wet?1:2;
   const give=u=>{u.selectedSlotIndex=1;bag(u).setItem(1,new ItemStack(item,qty))};
   give(p);give(q);
   async function tap(b){
    p.teleport(add(b,0,.08,1.65));await wait(4);
    const pos=block(b);p.lookAtBlock(pos);await wait(3);
    const used=p.useItemInSlotOnBlock(1,pos);await wait(6);p.stopInteracting();p.stopUsingItem();
    return {used,pos,where:p.location,hand:bag(p).getItem(1)?.amount,gesture:mode(m),altar:wet?0:m.getProperty('warland:altar')};
   }
   if(!wet){
    const info=await tap(target);
    check('first mushroom reserves without spending',m.getProperty('warland:altar')===1&&info.hand===2,info);
    await tap(target);check('same side does not start',mode(m)===0&&bag(p).getItem(1).amount===2);
   }
   let detail;
   if(wet){
    p.teleport(add(target,0,.08,1.6));p.clearVelocity();await wait(3);
    p.lookAtLocation(add(target,0,9,0));await wait(5);
    detail={where:p.location,used:p.useItemInSlot(1)};
    await wait(6);p.stopUsingItem();detail.gesture=mode(m);
   }else detail=await tap(altars[altars.length-1]);
   check(kind+' starts with payment',mode(m)===1&&!bag(p).getItem(1)&&bag(q).getItem(1)?.amount===qty,detail);
   await wait(13);strike(q,27);await wait(2);
   check(kind+' two player scaling',Math.abs(hp.currentValue-life+20)<1,{life,hp:hp.currentValue});
   await wait(14);hp.setCurrentValue(life*.4);await wait(4);
   check(kind+' phase two',hp.currentValue>0&&hp.currentValue<life*.5,hp.currentValue);
   if(!wet){q.clearVelocity();q.teleport(add(o,0,.10,-3.5))}
   const samples=[];const seen=new Set();let prev=-1;const entered=new Map();
   for(let i=0;i<164;i++){
    const k=mode(m);seen.add(k);
    if(!wet&&k===1){q.clearVelocity();q.teleport(add(o,0,.1,-3.5))}
    if(k===5)break;
    if(k!==prev){
     entered.set(k,system.currentTick);
     if(k===3){
      p.clearVelocity();p.teleport(wet?add(o,0,-.65,0):add(o,.34,.03,-3.55));
      q.teleport(wet?add(target,0,.05,0):add(o,5,.05,1));
     }
     if(k===4||k===8)p.teleport(k===8?add(o,1,.05,0):wet?add(o,0,.05,-1):add(o,0,.05,-4.5));
     prev=k;
    }
    if(k===3&&system.currentTick-entered.get(k)<45){
     p.teleport(wet?add(o,0,-.65,0):add(o,.34,.03,-3.55));p.clearVelocity();
    }
    // Evita el empuje de otras especies antes del impacto del guardián.
    if(k===4||k===8){
     const age=system.currentTick-entered.get(k);
     if(k===8&&age>=40&&age<=64)samples.push([age,p.location,p.isInWater]);
     if(age<(k===8?70:60)){
      p.teleport(k===8?add(o,1,.03,0):wet?add(o,0,.03,-1):add(o,0,.03,-4.5));p.clearVelocity();
     }
    }
    await wait(4);
   }
   check(kind+' phases',mode(m)===5&&[2,3,4,wet?8:4].every(n=>seen.has(n)),[...seen]);
   const record=hits.filter(([k])=>k===id);
   check(kind+' limited damage', [3,4,8].every(k=>record.filter(e=>e[2]===k&&e[1]===p.id).length<=1),record);
   check(kind+' real impact',record.some(e=>e[2]===3&&e[1]===p.id)&&record.some(e=>e[2]===4&&e[1]===p.id),record);
   if(wet)check('crossing impact',record.some(e=>e[2]===8&&e[1]===p.id),{record,samples});
   if(wet)check('dry island',!record.some(e=>e[2]===3&&e[1]===q.id));
   q.teleport(add(o,3,.05,-3));await wait(2);
   const was=hp.currentValue;strike(q,2.7);await wait(2);
   check(kind+' exposed core',Math.abs(was-hp.currentValue-4)<.6,[was,hp.currentValue]);
   if(!wet){
    const before=m.location,from=m.getRotation().y,steps=[];
    const goal=add(o,6.6,.05,0);
    for(let i=0;i<61&&mode(m)!==3;i++){
     q.clearVelocity();q.teleport(goal);
     if(mode(m)===8)steps.push([m.location.x,m.location.z,m.getRotation().y]);
     await wait(2);
    }
    const a=m.location,after=m.getRotation().y;
    check('second cycle turns and moves across real floor',mode(m)===3&&steps.length>=18&&Math.hypot(a.x-before.x,a.z-before.z)>.45&&Math.abs(after+90)<5,{from,after,before,a,steps:steps.filter((_,i)=>i%5===0)});
    const count=hits.length;
    for(let i=0;i<26;i++){
     q.clearVelocity();q.teleport(add(a,3.55,.04,.34));await wait(3);
    }
    check('rotated roots hit after rest',hits.slice(count).some(e=>e[0]===id&&e[1]===q.id&&e[2]===3),hits.slice(count));
   }
   await wait(16);hp.setCurrentValue(3);strike(p,9);await wait(4);
   check(kind+' victory gesture',m.isValid&&mode(m)===6&&world.getDynamicProperty(key)>world.getAbsoluteTime());
   for(const u of players)check(kind+' forge trophy '+u.name,amount(u,wet?'warland:espina_marea':'warland:asta_dorada')===1);
   const drop=wet?'warland:perla_tormenta':'warland:corona_resina';
   for(const u of players){award(u,wet);check(kind+' personal reward '+u.name,amount(u,drop)===1,amount(u,drop))}
   await wait(72);
   check(kind+' no duplicate after death',!get().length&&!d.getEntities({type:'warland:oleaje_guardian',location:o,maxDistance:12}).length);
   check(kind+' unmodified floor',below()===floor);
   for(const u of players)u.setGameMode(GameMode.Creative);
   d.runCommand('tickingarea remove gp'+kind);
  }
  // El impulso solo funciona en seco, saliendo del agua, sin esquinas ni paredes.
  p.teleport({x:200.5,y:170,z:200.5},{dimension:home});await wait(24);
  home.runCommand('fill 195 169 195 208 169 208 stone');
  home.runCommand('fill 195 170 195 208 174 208 air');
  home.runCommand('setblock 200 170 200 water');
  p.setGameMode(GameMode.Survival);p.selectedSlotIndex=1;
  bag(p).setItem(1,new ItemStack('warland:perla_tormenta'));
  p.teleport({x:200.5,y:170,z:200.5});await wait(7);
  check('wet in basin',p.isInWater,p.location);
  home.runCommand('fill 200 170 200 204 170 200 air');
  p.teleport({x:201.5,y:170,z:200.5},{rotation:{x:0,y:-90}});p.clearVelocity();
  await wait(3);const at=p.location;
  const use=p.useItemInSlot(1);await wait(6);p.stopUsingItem();
  check('pearl impulse and cooldown',p.getDynamicProperty('warland:pearl_ready')>world.getAbsoluteTime()&&Math.abs(p.location.x-at.x-3)<.15,{use,at,end:p.location,water:p.isInWater});
  p.useItemInSlot(1);await wait(6);p.stopUsingItem();check('no second impulse',Math.abs(p.location.x-at.x-3)<.15);
  system.clearRun(clean);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{for(const p of players)try{p.disconnect()}catch{}for(const [dim,name] of [[d,'gpgarden'],[d,'gppool'],[home,'entrant']])try{dim.runCommand('tickingarea remove '+name)}catch{}}
},120);
