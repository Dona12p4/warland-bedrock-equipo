import {requestTimelineAdvance,currentDay,manualDay} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {atGate} from './components/warland_lobby_bp/lobby-gates.js';
import {WeatherType as weather} from '@minecraft/server';
import {days} from './components/warland_bp/season-days.js';
import {changeGift,gifted,advance} from './components/warland_bp/season.js';
import {rootDay} from './components/warland_bp/main.js';
import {world,system,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {architecture,legacyLayout} from './components/warland_bp/recreation-architecture.js';
import {islands,tables,layout} from './components/warland_bp/recreation-layout.js';
import {ultimateByFieldEnabled} from './components/warland_sports_bp/ultimate/UltimateMode.js';
import {inPanel} from './components/warland_bp/eclipse-hud.js';
import {balance} from './components/warland_bp/rewards.js';
import {goals,observe,goalsPage} from './components/warland_bp/global-goals.js';
import {stationAt,kit,prepareIsland,visit,placeOf,play,doorway} from './components/warland_bp/recreation.js';
import {inPast,inMarket} from './components/warland_bp/past-policy.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail))};
system.runTimeout(async()=>{
 let p,q;
 const home=world.getDimension('overworld');
 try{
  home.runCommand('tickingarea add circle 1240 72 -1368 4 arcade_test true');await wait(32);
  const ground={x:1240,y:71,z:-1368};
  for(let i=0;i<220&&!home.isChunkLoaded(ground);i++)await wait(4);
  check('home floor loaded',home.isChunkLoaded(ground));
  // This stand-alone fixture has no lobby floor yet.
  for(let x=1239;x<=1241;x++)for(let z=-1369;z<=-1367;z++)home.getBlock({x,y:71,z}).setType('minecraft:stone_bricks');
  p=spawnSimulatedPlayer({dimension:home,x:1240.5,y:72,z:-1367.5},'Arco',GameMode.Survival);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  for(let i=0;i<80&&!world.getDynamicProperty('warland:gate_v1_3');i++)await wait(4);
  await wait(24);
  home.setWeather(weather.Rain,600);
  await wait(25);
  for(let j=0;j<20&&String(home.getWeather()).toLowerCase()!=='clear';j++)await wait(5);
  check('clear sky in the lobby',String(home.getWeather()).toLowerCase()==='clear',{weather:home.getWeather(),pos:p.location,dim:p.dimension.id,tags:p.getTags()});
  check('30 goals',days.length===30,rootDay());
  for(const side of [3,1]){
   const center=atGate(side,0,37,80);center.x+=.5;center.z+=.5;
   for(let j=0;j<230&&!home.getBlock(center);j++)await wait(3);
   check('physical '+side,home.getBlock(center).typeId==='warland:umbral_lobby_'+(side===3?'reserva':'juegos'),home.getBlock(center).typeId);
   // The test world has no Cuna under these floating arches. Supply the same landing as pattern().
   for(const dx of [-1,0,1]){const b=home.getBlock({x:Math.floor(center.x)+dx,y:79,z:Math.floor(center.z)});if(!b.isSolid)b.setType('minecraft:stone_bricks')}
   p.teleport(center);await wait(33);
   check('contact '+side,p.dimension.id===home.id&&p.hasTag('warland_lobby_gate'),p.location);
   const key=side===3?'casino':'paseo',c=islands[key];
   for(let j=0;j<75&&placeOf(p)!==key;j++)await wait(4);
   check('entered '+key,placeOf(p)===key,p.location);
   await wait(22);
   p.teleport({x:c.x+.5,y:c.y,z:c.z+c.h-3.5});
   for(let j=0;j<70&&p.dimension.id!==home.id;j++)await wait(4);
   check('came back '+key,p.dimension.id===home.id,p.location);
   await wait(24);
  }
  if(!rootDay()){
   requestTimelineAdvance({name:'DanielGamerSC',nameTag:'test',dimension:home,location:{x:1240,y:72,z:-1368}},1,currentDay(),false);
   for(let i=0;i<250&&!manualDay();i++)await wait(5)
  }
  check('day 1 on test world',rootDay()===1,rootDay());
  if(rootDay()===1){
   const count=id=>{const c=p.getComponent('inventory').container;let n=0;for(let i=0;i<c.size;i++)if(c.getItem(i)?.typeId==='minecraft:'+id)n+=c.getItem(i).amount;return n};
   const old=count('totem_of_undying'),bread=count('bread');
   let denied=false;
   try{changeGift(p,'apple','toggle')}catch{denied=true}
   check('no gifts without authority',denied&&!gifted('apple')&&!gifted('guard'));
   const key='warland:operator_'+p.id;world.setDynamicProperty(key,p.name);
   changeGift(p,'apple','toggle');changeGift(p,'apple','announce');
   check('independent harvest',gifted('apple')&&!gifted('guard'));
   for(let i=0;i<12;i++)advance(p,'hostile');
   check('guard still locked',count('totem_of_undying')===old);
   changeGift(p,'guard','toggle');changeGift(p,'apple','toggle');
   check('independent guard',!gifted('apple')&&gifted('guard'));
   world.setDynamicProperty(key,undefined);
   for(let i=0;i<30;i++){advance(p,'hostile');advance(p,'log')}
   check('only one totem',count('totem_of_undying')===old+1);
   check('only eight bread',count('bread')===bread+8);
  }
  for(const k of Object.keys(islands)){
   const c=islands[k],d=await prepareIsland(k);
   const get=(x,y,z)=>d.getBlock({x:x+c.x,y:y+c.y,z:z+c.z}).typeId;
   const membrane=d.getBlock({x:c.x,y:c.y+1,z:c.z+(k==='casino'||k==='paseo'?c.h-4:34)});
   check(k+' membrane faces the island',membrane.permutation.getState('warland:frontal')===true);
   check(k+' made',world.getDynamicProperty('warland:isla_'+k)==='ready',get(0,-1,0));
   const version='warland:taller04_'+k;
   check(k+' built directly from Taller',world.getDynamicProperty(version)===true&&world.getDynamicProperty('warland:architecture_95_'+k)===undefined);
   if(k==='casino'){
    check('pearl crescent, compass and open dome',get(-3,10,-12)==='minecraft:pearlescent_froglight'&&get(0,-1,0)==='minecraft:pearlescent_froglight'&&get(0,17,0)==='minecraft:air');
    // Simulate an already visited casino with an empty center, one sideways
    // cell, and a player-placed block at the edge.
    world.setDynamicProperty('warland:portal04_casino',true);
    const face=(x,y)=>d.getBlock({x:c.x+x,y:c.y+y,z:c.z+c.h-4});
    face(0,1).setType('minecraft:air');
    face(1,2).setPermutation(face(1,2).permutation.withState('warland:frontal',false));
    face(-2,4).setType('minecraft:emerald_block');
    check('old slot facade gone',get(0,3,-12)!=='minecraft:emerald_block');
   }else if(k==='paseo')check('pediment crest',get(10,18,-3)==='minecraft:smooth_quartz');
   else check('new canopy and floodlights',get(3,14,23)===(k==='disco'?'minecraft:sea_lantern':'minecraft:shroomlight')&&get(36,22,25)==='minecraft:sea_lantern');
   const old=new Map(),next=new Map();
   function flatten(rows,dest){
    for(const [a,b,f,A,B,F,id] of rows)for(let x=a;x<=A;x++)for(let y=Math.max(b,0);y<=B;y++)for(let z=f;z<=F;z++)
     dest.set(x+','+y+','+z,[x,y,z,id]);
   }
   flatten(legacyLayout(k),old);flatten(layout(k),next);
   for(const [pos,v] of architecture(k))old.set(pos,v);
   const samples=[...next].filter(([pos,[x,y,z,id]])=>y>7&&get(x,y,z)===id&&old.get(pos)?.[3]!==id).slice(0,3);
   const sample=([x,y,z])=>d.getBlock({x:c.x+x,y:c.y+y,z:c.z+z});
   check(k+' has new details',samples.length===3);
   const [pos,cell]=samples[0];
   sample(cell).setType(old.get(pos)?.[3]??'minecraft:air');
   sample(samples[1][1]).setType('minecraft:emerald_block');
   world.setDynamicProperty('warland:architecture_95_'+k,true);
   world.setDynamicProperty(version,undefined);
   // Island tickets are shared for 50 ticks. Wait for a real second visit.
   await wait(55);
   check(k+' upgrade on ready island',await prepareIsland(k)===d&&world.getDynamicProperty(version)===true);
   check(k+' restored details',sample(cell).typeId===cell[3]);
   check(k+' player edit preserved',sample(samples[1][1]).typeId==='minecraft:emerald_block');
   sample(samples[1][1]).setType(samples[1][1][3]);
   check(k+' no rebuild',await prepareIsland(k)===d);
   await wait(22);
   check(k+' trip',await visit(p,k));await wait(8);
   check(k+' landed',placeOf(p)===k&&!inPast(p)&&!inMarket(p),p.location);
   if(k!=='casino')check('left arcade '+k,!inPanel(p.id));
   if(k==='futbol'||k==='disco')check('by locker '+k,Math.abs(p.location.z-(c.z-22))<=3,p.location);
   if(k==='casino'){
    const face=(x,y)=>d.getBlock({x:c.x+x,y:c.y+y,z:c.z+c.h-4});
    check('no replacement of unrelated block in arch',face(-2,4).typeId==='minecraft:emerald_block');
    face(-2,4).setType('minecraft:air');
    await wait(110);
    let visible=0;
    for(let x=-2;x<=2;x++)for(let y=0;y<5;y++){
     const b=face(x,y);
     if(b.typeId==='warland:umbral_lobby_reserva'&&b.permutation.getState('warland:frontal')===true)visible++;
    }
    check('25 oriented membrane cells, missing and sideways cells restored',visible===25,visible);
    for(const t of tables){
     check(t.kind,get(t.x,0,t.z)==='warland:gruta_mando');
     let solid=0;
     for(let i=0;i<9;i++)for(let y=0;y<2;y++){
      if(!y&&i===4)continue;
      const part=d.getBlock({x:c.x+t.x+i%3-1,y:c.y+y,z:c.z+t.z+Math.floor(i/3)-1});
      if(part.typeId==='warland:cuerpo_eclipse'&&part.permutation.getState('warland:celda')===i&&
        part.permutation.getState('warland:base')===tables.indexOf(t)%4)solid++;
     }
     check('cabinet '+t.x+' '+t.z,solid===17,solid);
     const near=d.getEntities({type:'warland:eclipse_'+t.kind,location:{x:c.x+t.x+.5,y:c.y,z:c.z+t.z+.5},maxDistance:4});
     check('one '+t.kind,near.length===1&&Math.abs(near[0].location.y-c.y)<.05&&stationAt(near[0].typeId,near[0].location)===t,near.map(e=>e.location));
    }
    p.teleport({x:c.x-3.5,y:c.y,z:c.z+8.5});await wait(5);
    check('12 stations, 3 per game',tables.length===12&&tables.slice(0,4).every(t=>tables.filter(u=>u.kind===t.kind).length===3));
    for(const t of tables)check('position '+t.x+'/'+t.z,stationAt('warland:eclipse_'+t.kind,{x:c.x+t.x+.5,y:c.y,z:c.z+t.z+.5})===t);
    q=spawnSimulatedPlayer({dimension:home,x:1240.5,y:72,z:-1367.5},'Invitado',GameMode.Survival);
    q.setDynamicProperty('warland:first_journey_v1','complete');q.setDynamicProperty('warland:lobby_arrived_v1',true);
    await wait(30);
    const score=world.scoreboard.getObjective('warcoins');
    for(const user of [p,q]){balance(user);score.setScore(user,30)}
    await wait(22);
    const pos=t=>({x:c.x+t.x+.5,y:c.y,z:c.z+t.z+2.5});
    const move=(user,t)=>user.teleport(pos(t),{dimension:d});
    const rec=user=>JSON.parse(world.getDynamicProperty('warland3:account_'+user.getDynamicProperty('warland:player_id')));
    const yes=async()=>{throw Error('unexpected game menu')};
    move(p,tables[0]);move(q,tables[0]);await wait(8);
    check('private arcade panels',inPanel(p.id)&&inPanel(q.id));
    for(const t of tables.slice(0,4)){
     move(p,t);await wait(3);
     p.moveToLocation({...pos(t),z:c.z+t.z-2.5});await wait(20);p.stopMoving();
     check('solid walk '+t.kind,p.location.z>=c.z+t.z+1.2&&p.location.z<c.z+t.z+2.49,p.location);
    }
    move(p,tables[0]);await wait(5);
    const funds=balance(p);
    check('score and account',funds===30&&balance(q)===30,[funds,balance(q)]);
    const bet=play(p,tables[0],yes);
    const paid=balance(p);await play(p,tables[0],yes);
    check('instant payment with no menu or duplicate',rec(p).recentOperations.some(k=>k.startsWith('eclipse:'))&&paid===balance(p));
    await wait(4);await play(q,tables[0],yes);
    check('same table guarded',balance(q)===30&&!q.getDynamicProperty('warland:sala_partidas'));
    move(q,tables[4]);await wait(3);
    const second=play(q,tables[4],yes);
    await wait(4);
    check('concurrent stakes', [p,q].every(user=>rec(user).recentOperations.some(id=>id.startsWith('eclipse:'))));
    await Promise.all([bet,second]);
    for(const user of [p,q]){
     const a=rec(user);
     check('spin '+user.name,user.getDynamicProperty('warland:sala_partidas')===1&&[28,31,38].includes(a.balance)&&a.balance===score.getScore(user),a.balance);
    }
    move(p,tables[2]);await wait(3);
    const money=balance(p);let decisions=0;
    await play(p,tables[2],async()=>{decisions++;return 0});
    check('nacre direct, settled once',decisions===0&&[money-2,money+4].includes(balance(p)),[money,balance(p),decisions]);
    move(p,tables[1]);await wait(5);
    const wheelMoney=balance(p);
    await play(p,tables[1],yes);await wait(4);
    const wheel=d.getEntities({location:pos(tables[1]),maxDistance:4,type:'warland:eclipse_ruleta'})[0];
    const stop=wheel.getProperty('warland:stop');
    check('roulette payout and ball',balance(p)===wheelMoney-2+(stop===0?16:0),[wheelMoney,balance(p),stop]);
    const rounds=()=>p.getDynamicProperty('warland:sala_partidas');
    const initial=rounds(),operations=()=>rec(p).recentOperations.filter(op=>op.startsWith('eclipse:')).length;
    const beforeOps=operations();
    move(p,tables[0]);await wait(3);
    const r1=play(p,tables[0]);await wait(6);
    move(p,tables[6]);await wait(3);
    const r2=play(p,tables[6]);await wait(6);
    move(p,tables[9]);await wait(3);
    const r3=play(p,tables[9]);await wait(6);
    check('three simultaneous stakes in one account',operations()===beforeOps+3&&rounds()===initial,{initial,now:rounds(),beforeOps,after:operations()});
    const posted=balance(p);move(p,tables[3]);await Promise.all([r1,r2,r3]);await wait(4);
    check('all results arrived away from cabinets without duplicate debit',rounds()===initial+3&&operations()===beforeOps+3&&balance(p)===posted&&posted===score.getScore(p),{posted,end:balance(p),rounds:rounds()});
    p.isSneaking=false;
    const skill=play(p,tables[3]);await wait(6);move(p,tables[5]);await wait(3);
    const wheel2=play(p,tables[5]);await Promise.all([skill,wheel2]);
    check('Pulso resolves after other games',rounds()===initial+5&&operations()===beforeOps+5&&!rec(p).eclipseActive,rec(p).eclipseActive);
    const r={id:rec(p).id,mobs:0,playMs:0,broken:0,placed:0},context={recordFor:()=>r};
    for(const mob of ['candil','regente','cascajo','sierpe','voltaica','candil'])observe(p,'warland:'+mob);
    check('five species only for observer',goals(p,r)[0][2]===5&&goals(q,r)[0][2]===0,goals(p,r)[0]);
    const oldBalance=balance(p),claim=goalsPage(context,p,r,rec(p),'goals').rows[0].run;
    claim();let duplicate=false;
    try{claim()}catch{duplicate=true}
    check('single global mission credit',duplicate&&balance(p)===oldBalance+5&&rec(p).goals.scout);
    q.disconnect();q=undefined;
   }else if(k==='paseo'){
    for(const s of [-1,1])check('arch '+s,doorway(k,{x:c.x+s*10+.5,z:c.z-4.5,y:c.y})===(s<0?'futbol':'disco'));
   }else{
    const bag=p.getComponent('inventory').container,free=bag.emptySlotsCount;
    kit(p,k);kit(p,k);
    check('kit once '+k,free-bag.emptySlotsCount===(k==='futbol'?3:1),{free,after:bag.emptySlotsCount});
    if(k==='disco')check('per field mode',ultimateByFieldEnabled());
    check('lights '+k,get(0,5,0)==='minecraft:light_block_15',get(0,5,0));
    check('registered '+k,get(0,-1,0)==='warland:center_spot_block');
    check('arch '+k,get(0,0,34)==='warland:umbral_lobby_juegos');
   }
  }
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{q?.disconnect()}catch{}try{p?.disconnect()}catch{}try{home.runCommand('tickingarea remove arcade_test')}catch{}}
},120);
