// Disposable BDS. Only the modal response is simulated. Actual player,
// gates, structure placement, inventory, lights, travel and ledger are native.
import {world,system,GameMode,ItemStack,BlockPermutation} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData} from '@minecraft/server-ui';
import {oldBlocks,oldGates} from './components/warland_lobby_bp/gate-survey.js';
import {atGate} from './components/warland_lobby_bp/lobby-gates.js';
import {inPast,inMarket,MARKET as c} from './components/warland_bp/past-policy.js';
import {showStall} from './components/warland_bp/market-sales.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n)),checks=[];
function check(name,passed,detail){checks.push({name,passed:!!passed,detail});if(!passed)throw Error(name+' '+JSON.stringify(detail))}
const at=(x,y,z)=>({x:c.x+.5+x,y:c.y+y,z:c.z+.5+z});
const show=ActionFormData.prototype.show;
system.runTimeout(async()=>{
 let p,q;
 const d=world.getDimension('overworld');
 try{
  // Separate disposable fixture, outside both the market and the lobby.
  try{
 d.runCommand('tickingarea add circle 10000 190 10000 2 sirena_test true');await wait(32);
   // Let the engine finish loading the disposable fixture before placing any blocks.
   for(let time=0;time<720;time+=2){
    try{if(d.getBlock({x:9995,y:189,z:9995})&&d.getBlock({x:10011,y:190,z:10011}))break;}catch{}
    await wait(2);
   }
 d.runCommand('fill 9995 189 9995 10011 189 10011 stone');
 const list=[['north',10000,10000],['south',10000,10001],['west',10004,10004],['east',10005,10004]].map(([face,x,z])=>({face,b:d.getBlock({x,y:190,z}),power:d.getBlock({x,y:189,z})}));
 for(const {face,b} of list)b.setPermutation(BlockPermutation.resolve('warland:alarma',{'minecraft:cardinal_direction':face,'warland:activa':false}));
 for(const [phase,states] of [['rest',[0,0,0,0]],['left',[1,0,1,0]],['both',[1,1,1,1]],['right',[0,1,0,1]],['off',[0,0,0,0]]]){
  list.forEach(({power},i)=>power.setType(states[i]?'minecraft:redstone_block':'minecraft:stone'));await wait(12);
  list.forEach(({face,b},i)=>{
   check(phase+' '+face+' orientation',b.permutation.getState('minecraft:cardinal_direction')===face);
   check(phase+' '+face+' redstone',b.permutation.getState('warland:activa')===!!states[i]);
  });
 }
  }finally{try{d.runCommand('tickingarea remove sirena_test')}catch{}}
  // Only available in a disposable fixture copy of the candidate.
  const old=world.structureManager.get('warland:market_v1_lab');
  if(old){
   const isle=world.getDimension('warland:el_pasado');
   isle.runCommand('tickingarea add circle 4104 160 4104 3 legacy_shop true');await wait(32);
   world.structureManager.place('warland:market_v1_lab',isle,{x:c.x-21,y:c.y-12,z:c.z-16},{includeEntities:false});
   await wait(6);
   for(const key of ['borde','rosa','gradas','faroles','retorno','salud','moneda','provisiones','estilo','salud'])
    isle.spawnEntity('warland:mercado_'+key,at(0,2,2));
   isle.getBlock(at(-6,3,-7)).setType('minecraft:diamond_block');
   isle.getBlock(at(-4,10,7)).setType('minecraft:emerald_block');
   isle.getBlock(at(-18,9,30)).setType('minecraft:emerald_block');
   world.setDynamicProperty('warland:market_built_v1',true);
   world.setDynamicProperty('warland:market_blocks_v2',undefined);
   check('legacy installed',isle.getBlock(at(-6,2,-7)).typeId==='minecraft:barrier',isle.getBlock(at(-6,2,-7)).typeId);
   await wait(4);
  }
  const center=atGate(0,0,37,80);center.x+=.5;center.z+=.5;
  d.runCommand('tickingarea add circle 1240 72 -1368 4 market_test true');await wait(28);
  // Standalone Bedrock fixtures do not contain the hand-built floor of La Cuna.
  for(let n=0;n<220&&!d.isChunkLoaded(center);n++)await wait(4);
  for(let x=1239;x<=1241;x++)for(let z=-1369;z<=-1367;z++){
   const b=d.getBlock({x,y:71,z});if(b.isAir)b.setType('minecraft:stone_bricks');
  }
  // The original golden arch was carved into stairs, not air. Seed those
  // surveyed cells on this empty laboratory map so buildGates can migrate them.
  if(!world.getDynamicProperty('warland:gate_v1_0'))for(let u=-3;u<=3;u++)for(let y=80;y<=85;y++){
   const b=d.getBlock(atGate(0,u,37,y)),prior=oldBlocks[oldGates[0][1][y-79].charCodeAt(u+5)-65];
   if(b.isAir&&prior!=='minecraft:air')b.setType(prior);
  }
  const spawn=name=>{
   const t=spawnSimulatedPlayer({dimension:d,x:1240.5,y:72,z:-1367.5},name,GameMode.Survival);
   t.setDynamicProperty('warland:first_journey_v1','complete');t.setDynamicProperty('warland:lobby_arrived_v1',true);
   t.setDynamicProperty('warland:welcome_hud_107',true);return t;
  };
  p=spawn('MarketBuyer');q=spawn('MarketGuest');
  for(let i=0;i<55&&!world.getDynamicProperty('warland:gate_v1_0');i++)await wait(4);
  await wait(20);
  check('physical golden portal',d.getBlock(center).typeId==='warland:umbral_lobby_tienda',d.getBlock(center).typeId);
  for(const dx of [-1,0,1])for(const dz of [-1,0,1,2]){
   const b=d.getBlock({x:Math.floor(center.x)+dx,y:79,z:Math.floor(center.z)+dz});
   if(b.isAir)b.setType('minecraft:stone_bricks');
  }
  p.teleport(center);
  await wait(20);
  check('golden gate charges in La Cuna',p.dimension.id===d.id&&p.hasTag('warland_lobby_gate')&&!!p.getEffect('nausea'),{location:p.location,center,tags:p.getTags(),dim:p.dimension.id});
  p.teleport({...center,z:center.z+1.5});await wait(30);
  check('walking away cancels departure',p.dimension.id===d.id&&!p.hasTag('warland_lobby_gate')&&!p.getEffect('nausea'));
  p.teleport(center);q.teleport(center);
  const first=system.currentTick;
  await wait(39);
  check('both visitors still charging before 40 ticks',p.dimension.id===d.id&&q.dimension.id===d.id);
  for(let i=0;i<57&&!(inMarket(p)&&inMarket(q));i++)await wait(4);
  check('both visitors arrived',inMarket(p)&&inMarket(q),[p.location,q.location]);
  check('departure after two seconds',system.currentTick-first>=40,system.currentTick-first);
  const market=p.dimension;
  await wait(28);
  check('no cinematic or stale trigger',!inPast(p)&&!p.hasTag('warland_past_film')&&!p.hasTag('warland_lobby_gate')&&p.getGameMode()===GameMode.Survival,p.getGameMode());
  check('two journeys untouched',p.getDynamicProperty('warland:first_journey_v1')==='complete'&&!q.getDynamicProperty('warland:past_bridge_seen_v1'));
  const stock=()=>market.getEntities({families:['wl_market_set'],location:at(0,0,0),maxDistance:40});
  check('three vendors and one sign',stock().length===4&&new Set(stock().map(e=>e.typeId)).size===4,stock().map(e=>e.typeId));
  check('island v2',world.getDynamicProperty('warland:market_blocks_v2')===true);
  const block=(x,y,z)=>market.getBlock(at(x,y,z)).typeId;
  for(let i=0;i<70&&!world.getDynamicProperty('warland:market_sky_v1');i++)await wait(3);
  check('sky persisted',world.getDynamicProperty('warland:market_sky_v1')===true);
  check('airship nose, gondola and striped envelope',block(-17,33,-27)==='minecraft:gold_block'&&block(-26,27,-26)==='minecraft:shroomlight'&&block(-26,36,-27)==='minecraft:white_wool');
  check('pavilion across the stalls',block(28,32,-25)==='minecraft:shroomlight'&&block(28,21,-25)==='minecraft:sea_lantern');
  check('outlying islands and paper lantern',block(-36,13,-37)==='minecraft:tuff'&&block(11,34,-36)==='minecraft:shroomlight'&&block(36,6,-9)==='minecraft:tuff');
  if(old){
   check('occupied sky prop skipped entirely',block(-18,9,30)==='minecraft:emerald_block'&&block(-18,8,30)==='minecraft:air');
   check('protected edits',block(-6,3,-7)==='minecraft:diamond_block'&&block(-4,10,7)==='minecraft:emerald_block');
   market.runCommand('tickingarea remove legacy_shop');
  }
  const gate='warland:umbral_lobby_tienda';
  let hidden=[],tiles=0,obstacles=[],torch=0;
  for(let x=-21;x<=21;x++)for(let z=-16;z<=16;z++)for(let y=0;y<=12;y++){
   const t=block(x,y,z);
   if(t==='minecraft:barrier'||t==='minecraft:unknown'||t.includes('light_block_'))hidden.push([x,y,z,t]);
   if(t==='minecraft:lantern')torch++;
   if(t===gate)tiles++;
   if(x>=17&&x<=19&&y>=1&&y<=5&&z>=-3&&z<=-1&&t!==(z===-2?gate:'minecraft:air'))obstacles.push([x,y,z,t]);
  }
  check('clear from front and back',!obstacles.length&&tiles===15,[tiles,obstacles.slice(0,5)]);
  check('no barriers, hidden lights or unknown blocks',!hidden.length,[hidden.length,hidden.slice(0,5)]);
  check('real lamps',torch>=30,torch);
  check('three lowered shop bays',[-11,0,11].every(x=>block(x,1,-3)==='minecraft:air'&&block(x,1,-4)==='minecraft:chiseled_sandstone'&&block(x,2,-4)==='minecraft:air'&&block(x,1,-5)==='minecraft:air'&&market.getBlock(at(x,0,-5)).isSolid),[-11,0,11].map(x=>[block(x,1,-3),block(x,1,-4),block(x,2,-4),block(x,1,-5)]));
  const vendors=stock().filter(e=>e.typeId!=='warland:mercado_moneda');
  check('three sellers at buyer floor',vendors.length===3&&vendors.every(e=>Math.abs(e.location.y-c.y-1)<.1),vendors.map(e=>e.location));
  check('six lights lowered',[-13,-9,-5,5,9,13].every(x=>block(x,2,-4)==='minecraft:lantern'&&block(x,3,-4)==='minecraft:air'));
  check('all stalls furnished',[-11,0,11].every((x,i)=>[1,-1].some(s=>['minecraft:pearlescent_froglight','minecraft:bookshelf','minecraft:white_wool'].includes(block(x+s*(i===1?5:2),4,-7))||block(x+s,5,-3)==='minecraft:white_wool')));
  check('three awnings',block(-11,6,-3)==='minecraft:red_wool'&&block(0,7,-3)==='minecraft:warped_planks'&&block(11,6,-3)==='minecraft:purple_wool');
  check('four corners of arch',[-1,1].every(side=>[1,6].every(y=>market.getBlock(at(18+side*2,y,-2)).isSolid)));
  check('flat path on both sides',[-1,-3].every(z=>[17,18,19].every(x=>market.getBlock(at(x,0,z)).isSolid)));
  let floor=0,bad=[],barriers=0;
  for(let x=-21;x<=21;x++)for(let z=-16;z<=16;z++){
   if(Math.abs(x)+Math.abs(z)>31)continue;
   const ground=market.getBlock(at(x,-1,z)),b=market.getBlock(at(x,0,z));
   if(ground.isSolid)floor++;
   if(!ground.isSolid||ground.typeId==='minecraft:unknown')bad.push([x,z,ground.typeId]);
   if(['minecraft:dark_oak_fence','minecraft:polished_blackstone_bricks'].includes(b.typeId))barriers++;
  }
  check('complete floor',!bad.length&&floor>1200,{floor,bad:bad.slice(0,4)});
  check('protected perimeter',barriers>=124,barriers);
  check('three solid steps and safe entry',[-1,-2,-3].every(z=>!market.getBlock(at(0,0,z)).isAir)&&p.isOnGround,p.location);
  const inv=p.getComponent('minecraft:inventory').container;
  const aid=()=>p.getDynamicProperty('warland:player_id'),account=()=>JSON.parse(world.getDynamicProperty('warland3:account_'+aid()));
  const total=id=>Array.from({length:inv.size},(_,i)=>inv.getItem(i)).reduce((v,i)=>v+(i?.typeId==='minecraft:'+id?i.amount:0),0);
  const responses=[];let requests=0;
  ActionFormData.prototype.show=async function(){requests++;return responses.length?{canceled:false,selection:responses.shift()}:{canceled:true}};
  const choose=async(n,...args)=>{responses.push(...args);await showStall(p,n,()=>inMarket(p));responses.length=0};
  p.teleport(at(0,1.5,-2.8));await wait(4);
  world.setDynamicProperty('warland:beta',true);world.setDynamicProperty('warland:beta_free_shop',false);
  world.scoreboard.getObjective('warcoins').setScore(p,180);await wait(22);
  p.isSneaking=true;await wait(6);p.isSneaking=false;await wait(4);
  check('sneak at physical counter opens one menu',requests===1,requests);
  const original=total('bread');
  await choose(1,0,1);const before=account().balance;
  check('cancel retains inventory and coins',total('bread')===original&&before>=60,before);
  await choose(1,0,0);check('eight bread for four',total('bread')===original+8&&account().balance===before-4,account().balance);
  const light=total('torch');
  await choose(1,1,0);check('16 torches for three',total('torch')===light+16&&account().balance===before-7);
  for(let i=0;i<inv.size;i++)if(!inv.getItem(i))inv.setItem(i,new ItemStack('minecraft:stone',64));
  let prev=inv.getItem(1);for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId==='minecraft:bread')inv.setItem(i,new ItemStack('minecraft:bread',64));
  await choose(1,0,0);check('no charge with full inventory',account().balance===before-7);
  inv.setItem(1,prev);
  p.teleport(at(10.6,1.5,-2.8));await wait(4);
  await choose(2,0,0);await choose(2,1,0);await choose(2,1,0);
  check('unique style items',account().market?.trail&&account().market?.badge&&account().balance===before-47,account().balance);
  await choose(2,0,0);check('owned trail can switch off for free',p.getDynamicProperty('warland:trail_hidden')&&account().balance===before-47);
  await choose(2,0,0);check('owned trail can switch on for free',!p.getDynamicProperty('warland:trail_hidden')&&account().balance===before-47);
  world.setDynamicProperty('warland:beta_free_shop',true);
  p.teleport(at(-10.6,1.5,-2.8));await wait(4);
  await choose(0,0,0);check('beta insurance without debit',account().insurance&&account().balance===before-47);
  const current=account();current.maximumHealth=18;world.setDynamicProperty('warland3:account_'+aid(),JSON.stringify(current));
  await choose(0,1,0);check('beta health capped',account().maximumHealth===20&&account().balance===before-47);
  await choose(0,1,0);check('full health refuses another heart',account().maximumHealth===20&&account().balance===before-47);
  for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId==='minecraft:stone')inv.setItem(i,undefined);
  const gold=total('golden_apple'),totems=total('totem_of_undying');
  await choose(0,3,0);
  check('ordinary apple free in beta',total('golden_apple')===gold+1&&account().balance===before-47);
  world.setDynamicProperty('warland:beta_free_shop',false);
  await choose(0,4,0);await choose(0,2,1);
  check('exit and cancel do not buy',total('totem_of_undying')===totems&&account().balance===before-47);
  await choose(0,2,0);
  check('totem paid once',total('totem_of_undying')===totems+1&&account().balance===before-107,account().balance);
  await choose(0,3,0);
  check('golden apple paid once',total('golden_apple')===gold+2&&account().balance===before-115,account().balance);
  world.setDynamicProperty('warland:beta_free_shop',true);
  check('neighbor retains original balance and inventory',q.getComponent('minecraft:inventory').container.getItem(9)===undefined&&q.getDynamicProperty('warland:player_id')!==aid());
  // A real creative interaction from each player, before and after grant.
  const where={x:c.x+2,y:c.y+1,z:c.z-4};
  const hit=async who=>{
   who.setGameMode(GameMode.Creative);
   who.teleport(at(2,1,-2));who.lookAtBlock(where);await wait(6);
   who.breakBlock(where);await wait(5);who.stopBreakingBlock();
   const result=market.getBlock(where).typeId;
   who.teleport(at(0,0,10));who.setGameMode(GameMode.Survival);
   return result;
  };
  check('guest creative cannot break counter',await hit(q)==='minecraft:spruce_planks');
  world.setDynamicProperty('warland:operator_'+p.id,p.name);
  check('creative operator can break counter',await hit(p)==='minecraft:air');
  market.getBlock(where).setType('minecraft:emerald_block');
  world.setDynamicProperty('warland:operator_'+p.id,undefined);
  p.teleport(at(0,-4,10));await wait(6);
  check('void recovery',p.location.y>=c.y&&inMarket(p),p.location);
  p.teleport(at(18,1,-3));await wait(8);
  check('north approach is clear and outside the trigger',inMarket(p)&&!p.hasTag('warland_lobby_gate'));
  p.teleport(at(17.75,1,-2.05));await wait(24);
  check('golden overlay active on return',inMarket(p)&&p.hasTag('warland_lobby_gate')&&!!p.getEffect('nausea')&&!q.hasTag('warland_lobby_gate'));
  p.teleport(at(0,0,10));await wait(25);
  check('leaving store arch clears overlay and cancels',inMarket(p)&&!p.hasTag('warland_lobby_gate')&&!p.getEffect('nausea'));
  p.teleport(at(17.75,1,-2.05));const start=system.currentTick;
  await wait(39);check('return still charging at 39 ticks',inMarket(p));
  for(let i=0;i<55&&inMarket(p);i++)await wait(4);
  check('return faces La Cuna while guest stays',p.dimension.id===d.id&&inMarket(q),[p.location,q.location]);
  check('return timing',system.currentTick-start>=40,system.currentTick-start);
  await wait(20);check('no portal loop',p.dimension.id===d.id&&!p.hasTag('warland_lobby_gate'));
  p.teleport(center);for(let i=0;i<55&&!inMarket(p);i++)await wait(4);
  await wait(10);check('second trip without duplicates',inMarket(p)&&stock().length===4&&account().market.badge);
  check('operator change survives revisit',block(2,1,-4)==='minecraft:emerald_block');
  check('scenery still present on return',block(-17,33,-27)==='minecraft:gold_block'&&world.getDynamicProperty('warland:market_sky_v1')===true);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}))}
 finally{ActionFormData.prototype.show=show;try{p?.disconnect();q?.disconnect();d.runCommand('tickingarea remove market_test')}catch{}}
},130);
