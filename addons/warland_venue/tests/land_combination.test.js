import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {turn} from '../src/core/ColossusSummon.js';
import {ambushStride,chargePlan,landCombo,shoulderTurn,viableFinish,wantsSequence} from '../src/core/LandCombination.js';
import {ColossusCombat} from '../src/core/ColossusCombat.js';

const engine='data:text/javascript,'+encodeURIComponent(`
 export class Player {}
 export const EntityDamageCause={contact:'contact'},GameMode={Survival:'survival',Adventure:'adventure'},
 EquipmentSlot={Offhand:'offhand',Mainhand:'mainhand'},world={},system={currentTick:0};
`);
registerHooks({resolve(s,c,n){return s==='@minecraft/server'?{url:engine,shortCircuit:true}:n(s,c);}});
const {LandCombination}=await import('../src/bedrock/LandCombination.js');
const {ColossusAbilities}=await import('../src/bedrock/ColossusAbilities.js');
const geo='geode_colossus',cent='astral_centipede';
const at=(x,z,y=65)=>({x,y,z});
const north={dx:0,dz:1};
function setup(kind=geo){
  const chain=new LandCombination(),combat=new ColossusCombat(true);
  combat.cue(5,0);
  const party=[],hits=[],casts=[],recovery=[],steps=[],signals=[];
  const p={id:'x',isValid:true,getComponent:()=>({currentValue:20}),location:at(0,5),getGameMode:()=> 'survival',getHeadLocation(){return {...this.location,y:66.6};},
    applyDamage(amount){hits.push([amount,c.now]);return true;}};
  party.push(p);
  const mob={dimension:{getPlayers:()=>party,isChunkLoaded:()=>true,spawnParticle:(name)=>signals.push(name),getBlockFromRay(){}}};
  const t={kind,duel:true,phase:'walk',position:at(0,0),...north};
  const c={t,mob,combat,attackers:party,now:0,allowed:()=>true,pose(){},recovery:hit=>recovery.push(hit),
    step(angle,move){
      steps.push({angle,move,now:this.now});
      Object.assign(t,turn(t,angle));t.position.x+=move*t.dx;t.position.z+=move*t.dz;
      return true;
    },cast:(name,point)=>{casts.push({name,tick:c.now,point});return true;}};
  const through=end=>{while(c.now<end&&chain.occupied){c.now+=2;chain.tick(c);}};
  return {party,p,c,t,chain,through,hits,casts,steps,recovery,signals};
}
test('Carga de Geoda avisa, respeta rumbo, conecta una vez y gira antes del único desplome',()=>{
  const {chain,c,through,hits,steps,signals,casts}=setup();
  assert.ok(chain.start(c));through(22);
  assert.equal(hits.length,0);assert.ok(signals.length);assert.equal(steps.length,0);
  through(100);
  assert.equal(hits.length,1);
  assert.deepEqual(casts.map(c=>c.name),['desplome']);
  const end=steps.filter(s=>s.move>0).at(-1);
  assert.ok(casts[0].tick-end.now>=landCombo.pause);
  assert.ok(steps.some(s=>s.angle!==0));
  assert.ok(steps.every(s=>Math.abs(s.angle)<=landCombo.turnStep&&s.move<=landCombo.chargeStep));
  assert.equal(chain.occupied,false);assert.equal(chain.start(c),false);
});
test('Geoda no dobla durante la carrera, no impacta tras cobertura y cancela al perder suelo u objetivo',()=>{
  for(const mode of ['esquiva','muro','suelo','sale','proteccion']){
    const {chain,c,through,hits,p,casts,recovery,t}=setup();
    assert.ok(chain.start(c));
    if(mode==='esquiva')p.location=at(8,5);
    if(mode==='muro')c.mob.dimension.getBlockFromRay=()=>{throw Error('chunk descargado');};
    if(mode==='suelo')c.step=()=>false;
    if(mode==='sale')c.attackers=[];
    if(mode==='proteccion'){c.allowed=()=>false;c.attackers=[];}
    through(100);
    assert.equal(t.position.x,0);
    assert.deepEqual(hits,[]);assert.deepEqual(casts,[]);assert.deepEqual(recovery,[false]);
  }
});
test('Los ataques encadenados requieren ensayo, fase II y adversario visible',()=>{
  for(const kind of [geo,cent]){
    const {t,c,chain}=setup(kind);
    t.duel=false;assert.equal(chain.start(c),false);
    t.duel=true;c.combat=new ColossusCombat(true);assert.equal(chain.start(c),false);
    c.combat.cue(5,4);c.attackers=[];assert.equal(chain.start(c),false);
    assert.equal(wantsSequence(kind,false,undefined),false);
    assert.ok(wantsSequence(kind,true,undefined));assert.ok(wantsSequence(kind,false,'orbit'));
  }
});
test('Ciempiés termina de emerger, pausa y exige alcance actual antes del latigazo',()=>{
  for(const escape of [false,true]){
    const {chain,through,c,p,casts,recovery}=setup(cent);
    assert.ok(chain.start(c));through(108);
    assert.equal(casts.length,1);assert.equal(casts[0].name,'emboscada');
    assert.ok(chain.afterAmbush(c.now,true));
    through(120);assert.equal(casts.length,1);
    if(escape)p.location=at(7,1);
    through(140);
    assert.equal(chain.occupied,false);
    if(escape){assert.deepEqual(recovery,[true]);assert.equal(casts.length,1);}
    else assert.deepEqual(casts.map(x=>[x.name,x.tick]),[['emboscada',0],['latigazo',122]]);
  }
});
test('Solo se comprometen remates posibles. No se sustituyen por fractura o mortero',()=>{
  for(const kind of [geo,cent]){
    const {c,t}=setup(kind);
    const skills=new ColossusAbilities(0,5);
    const name=kind===geo?'desplome':'latigazo';
    const cast=skills.sequence(t,c.mob,50,()=>65,name,at(2,0),c.combat);
    assert.equal(cast.kind,name);assert.ok(!cast.fracture&&!cast.tail&&cast.counter);
    assert.equal(skills.sequence(t,c.mob,50,()=>65,name==='latigazo'?'desplome':'latigazo',at(2,0),c.combat),undefined);
  }
});
test('Trayectoria limitada en desniveles, alcance y giro a ambos lados del cuerpo',()=>{
  const o=at(0,0);
  assert.equal(chargePlan(o,north,at(0,20)),undefined);
  assert.equal(chargePlan(o,north,at(0,5,70)),undefined);
  assert.ok(chargePlan(o,north,at(0,-4)).windup>landCombo.chargeWindup);
  assert.equal(ambushStride(o,north,at(0,14),4),4);
  assert.equal(ambushStride(o,north,at(0,-3),4),0);
  for(const q of [at(2,2),at(-2,2),at(-2,-2),at(2,-2)]){
    const {side,angle}=shoulderTurn(o,north,q);
    assert.ok(viableFinish(geo,q,o,turn(north,angle),side));
  }
});

test('La carga cancela el remate con oclusión tardía y no reanuda una secuencia descartada',()=>{
  const {chain,c,through,hits,casts,recovery}=setup();
  assert.ok(chain.start(c));through(46);
  assert.equal(hits.length,1);
  c.mob.dimension.getBlockFromRay=()=>{throw Error('muro');};
  through(88);assert.equal(casts.length,0);assert.deepEqual(recovery,[true]);
  c.mob.dimension.getBlockFromRay=()=>undefined;
  c.now=landCombo.interval;
  assert.equal(chain.start(c),false);
  c.combat.read=()=> 'press';
  assert.ok(chain.start(c));chain.cancel();through(400);
  assert.equal(casts.length,0);assert.equal(hits.length,1);
});

test('Rechazo de túnel conserva limpio el estado. La siguiente decisión puede elegir otra acción',()=>{
  const {chain,c}=setup(cent);
  c.cast=()=>false;
  assert.equal(chain.start(c),false);
  assert.equal(chain.occupied,false);
  assert.equal(chain.afterAmbush(112,true),false);
});

test('Recarga o cancelación no hereda un segundo contacto ni un remate pendiente',()=>{
  for(const kind of [geo,cent])for(const before of [true,false]){
    const {chain,c,through,casts,hits}=setup(kind);
    assert.ok(chain.start(c));
    through(before?14:kind===geo?46:108);
    if(kind===cent&&!before)assert.ok(chain.afterAmbush(c.now,true));
    const expected=[casts.length,hits.length];
    chain.cancel();chain.tick(c);
    assert.equal(chain.occupied,false);
    const resumed=new LandCombination();
    for(;c.now<=200;c.now+=2)resumed.tick(c);
    assert.equal(resumed.afterAmbush(c.now,true),false);
    assert.deepEqual([casts.length,hits.length],expected);
    assert.equal(hits.length,!before&&kind===geo?1:0);
  }
});

const {FrenzySession}=await import('../src/bedrock/FrenzySession.js');
const {frenzyVisual}=await import('../src/core/FrenzyReserve.js');
const {monitorEncounter}=await import('../src/bedrock/ColossusAudit.js');
const {ColossusAudit}=await import('../src/core/ColossusAudit.js');
const {actionBar}=await import('../src/bedrock/ActionBar.js');
const {Player,system}=await import('@minecraft/server');
test('Frenesí · el segundo golpe durante la fase I prepara un aviso al rugir y solo el tercero en fase II activa',()=>{
  const {c,t,p}=setup(geo);
  Object.assign(t,{frenzy:true,due:Date.now()+60000});
  const combat=new ColossusCombat(true),session=new FrenzySession(t,combat,0),audit=new ColossusAudit(0);
  combat.presentation.step(4,0,false,false);
  for(const n of [0,12,24])session.hit(p.id,n,audit);
  assert.equal(combat.frenzy.state,'idle');assert.equal(session.signal(c.mob,24),0);
  combat.presentation.step(5,26,false,false);
  session.prepare(t,c.mob,{},[p],26,c.allowed,assert.fail,audit);
  assert.equal(session.signal(c.mob,26),1);
  assert.ok(audit.report(true).frenesi.eventos.some(x=>x.event==='dos golpes recientes al rugir'));
  session.hit(p.id,28,audit);
  assert.equal(combat.frenzy.state,'pending');assert.equal(session.signal(c.mob,28),1);
});
function rhythm(kind,cycles){
 const rig=setup(kind),{p,t,c}=rig;
 Object.assign(t,{frenzy:true,due:Date.now()+60000,paid:3,owed:5});
 if(cycles!==undefined){
   Object.assign(t,{frenzyCycles:cycles,...(cycles?{frenzyStage:2,frenzyReadyAt:Date.now()-1}:{})});
   c.combat=new ColossusCombat(true);c.combat.presentation.step(2,0,false,false);
 }
 const messages=[];
 Object.setPrototypeOf(p,Player.prototype);
 Object.assign(p,{getComponent:()=>({currentValue:20}),getHeadLocation(){return {...this.location,y:66.6};},
   dimension:c.mob.dimension,onScreenDisplay:{setActionBar:text=>messages.push(text)},applyKnockback(){},addEffect(){}});
 c.mob.dimension.id='overworld';c.mob.location=t.position;
 const session=new FrenzySession(t,c.combat,0),audit=new ColossusAudit(0);
 const hp={currentValue:242,effectiveMax:500,setCurrentValue(n){this.currentValue=n;return true;}};
 const prepare=(n,save=()=>{})=>{
   c.now=system.currentTick=n;
   c.combat.observe(n,[p],t.position);
   session.prepare(t,c.mob,hp,c.attackers,n,c.allowed,save,audit);
 };
 const signal=()=>session.signal(c.mob,c.now,audit);
 for(let n=24;n<=48;n+=12){
   prepare(n);session.hit(p.id,n,audit);
   if(n===36)assert.equal(signal(),1);
 }
 session.hit('otro',48,audit);
 assert.equal(audit.report(true).frenesi.eventos.filter(x=>x.event==='umbral').length,1);
 prepare(48);assert.ok(rig.chain.announce(c));assert.equal(signal(),2);
 return {...rig,session,prepare,signal,hp,messages,f:c.combat.frenzy};
}
for(const kind of [geo,cent])for(const dodge of [true,false]){
 test('Frenesí terrestre · '+kind+' · '+(dodge?'esquiva completa':'contacto sin ruptura'),()=>{
   const {c,f,chain,prepare,signal,p,hp,messages,hits,t}=rhythm(kind);
   const skills=new ColossusAbilities(0,5);
   let cast,firstEnd=0,secondStart=0,reservations=0;
   c.cast=(name,aim,commit)=>{
     const move=skills.sequence(t,c.mob,c.now,()=>65,name,aim,c.combat);
     if(!move||!commit?.())return false;
     cast=move;skills.start(move,c.now);
     if(f.action===2)secondStart=c.now;
     return true;
   };
   for(let n=50;n<=340;n+=2){
     prepare(n,()=>reservations++);
     monitorEncounter(undefined,()=>{
       if(n<78)assert.equal(f.state,'warning');
       if(n===78)assert.ok(chain.start(c));
       if(f.state==='attack'&&dodge)p.location=f.action===1?(kind===geo?at(3,6):at(4,2)):at(8,2);
       if(cast){
         skills.render(cast,c.mob,n,c.allowed,c.combat);
         if(n>=cast.started+cast.duration){
           skills.complete(cast);
           if(!chain.afterAmbush(n,!!cast.connected,c.combat))f.finish(n);
           cast=undefined;
         }
       }else if(chain.occupied)chain.tick(c);
     },c.combat);
     const eyes=frenzyVisual(t,2,signal())>=20;
     assert.equal(eyes,['warning','ready','attack','pause'].includes(f.state));
     if(f.state==='pause')firstEnd||=n;
     if(f.state==='broken'||f.state==='spent')break;
   }
   assert.equal(reservations,1);
   assert.equal(t.frenzyStage,5);assert.equal(hp.currentValue,250);
   assert.ok(firstEnd>78&&secondStart>=firstEnd+14);
   assert.equal(f.state,dodge?'broken':'spent');
   assert.equal(hits.length>0,!dodge);
   assert.deepEqual(messages,['FRENESÍ · Esquiva los dos ataques',dodge?'POSTURA ROTA · Contraataca':'Frenesí terminado']);
   if(dodge)assert.equal(c.combat.openingUntil(p.id,c.now),c.now+60);
   const restored=new ColossusCombat(true);
   const after=new FrenzySession(structuredClone(t),restored,500);
   assert.equal(frenzyVisual(t,2,after.signal(c.mob,500)),2);
   restored.presentation.step(5,500,false,false);
   assert.ok(restored.presentation.ready&&restored.frenzy.used);
   assert.equal(restored.recoveryUntil,520);
 });
}
test('Frenesí · desconexión o reserva fallida despejan solo su propio aviso',()=>{
 for(const mode of ['health','dimension','different','save','native']){
   const {prepare,p,signal,hp,t,f,messages}=rhythm(geo);
   if(mode==='health')p.getComponent=()=>undefined;
   if(mode==='dimension')Object.defineProperty(p,'dimension',{get(){throw Error('offline');}});
   if(mode==='different'){actionBar(p,'exit','salir');p.isValid=true;p.getComponent=()=>undefined;}
   if(mode==='native')hp.setCurrentValue=()=>{throw Error('native');};
   prepare(78,()=>{if(mode==='save')throw Error('save');});
   if(f.state==='ready')assert.equal(f.commit(78),false);
   signal();
   assert.equal(f.used,mode==='native');assert.equal(t.frenzyStage!==undefined,mode==='native');
   assert.equal(messages.at(-1),mode==='different'?'salir':mode==='native'?'Frenesí terminado':' ');
 }
});

test('Costero · parar tras 2 golpes solo añade 16 ticks de espera tras el rugido',()=>{
 const {c,p,t}=setup(geo);
 Object.assign(t,{frenzy:true,kind:'coastal_crab',due:Date.now()+30000});
 const rules=new ColossusCombat(true),session=new FrenzySession(t,rules,0);
 rules.presentation.step(4,0,false,false);
 for(let n=2;n<=150;n+=2){
   rules.presentation.step(5,n,false,false);
   if([14,26].includes(n))session.hit(p.id,n);
   session.prepare(t,c.mob,{},[p],n,c.allowed,assert.fail);
   assert.equal(rules.recoveryUntil,n<34?0:50);
   assert.equal(rules.frenzy.state,'idle');
 }
});
test('Geoda · un escape lateral tras la embestida compromete la fractura con rumbo fijo',()=>{
 const {c,chain,p,f,t,prepare,signal}=rhythm(geo);
 const skills=new ColossusAbilities(0,5);
 let final;
 c.cast=(kind,aim,commit)=>{
   const move=skills.sequence(t,c.mob,c.now,()=>65,kind,aim,c.combat);
   if(!move||!commit())return false;
   final=move;return true;
 };
 prepare(78);assert.ok(chain.start(c));
 p.location=at(7,5);
 for(let n=80;n<=168&&chain.occupied;n+=2){prepare(n);chain.tick(c);signal();}
 assert.ok(final?.fracture?.length>4);
 assert.equal(f.action,2);assert.equal(f.state,'attack');
 const path=structuredClone(final.fracture);
 p.location=at(10,7);prepare(c.now+2);
 assert.deepEqual(final.fracture,path);
});

test('Ciempiés · la postura sobre terreno válido admite cola primero sin acortar la emboscada',()=>{
 for(const mode of ['legal','blocked','reserve']){
   const {c,p,chain,f,hp,prepare,signal,t}=rhythm(cent);
   let saved=0,attempts=0;
   const actions=[];
   p.location=at(0,2);
   const skills=new ColossusAbilities(0,5);
   c.supported=()=>true;
   c.cast=(kind,aim,commit)=>{
     if(kind==='emboscada'&&(f.action===1||mode==='blocked')){attempts++;return false;}
     const move=skills.sequence(t,c.mob,c.now,()=>65,kind,aim,c.combat);
     if(!move||!commit?.())return false;
     actions.push([kind,c.now,move.duration]);return true;
   };
   prepare(78,()=>{saved++;if(mode==='reserve')throw Error('sin reserva');});
   assert.equal(chain.start(c),mode!=='reserve');
   assert.equal(saved,1);
   if(mode==='reserve'){
     assert.deepEqual(actions,[]);assert.equal(f.state,'idle');assert.equal(hp.currentValue,242);continue;
   }
   for(let n=80;n<=292;n+=2){
     prepare(n);
     if(n===130)assert.ok(chain.afterAmbush(n,false,c.combat));
     if(chain.occupied)chain.tick(c);
     if(n===252&&f.state==='attack')f.finish(n);
     signal();
   }
   assert.equal(hp.currentValue,250);
   assert.ok(attempts<=11);
   if(mode==='blocked'){
     assert.deepEqual(actions,[['latigazo',78,52]]);assert.equal(f.state,'spent');
     assert.equal(c.combat.openingUntil(p.id,292),undefined);
   }else{
     assert.deepEqual(actions,[['latigazo',78,52],['emboscada',144,108]]);
     assert.equal(f.state,'broken');
   }
 }
});

test('Ciempiés · aviso reintentable sin atravesar cobertura ni exigir una salida de túnel',()=>{
 const {chain,c,p}=setup(cent),f=c.combat.frenzy;
 f.enabled=true;
 for(const n of [0,12,24])f.hit(p.id,n);
 c.now=24;p.location=at(0,3);
 c.step=()=>false;c.supported=()=>true;
 c.mob.dimension.getBlockFromRay=()=>{throw Error('descargado');};
 assert.ok(!chain.announce(c));assert.equal(f.state,'pending');
 c.mob.dimension.getBlockFromRay=()=>undefined;
 c.now=26;assert.ok(chain.announce(c));assert.equal(f.state,'warning');
});

test('Ciempiés · finaliza un ataque normal completo y cede el remate opcional a la provocación',()=>{
 const {chain,c,p,casts,recovery}=setup(cent),f=c.combat.frenzy;
 f.enabled=true;
 assert.ok(chain.start(c));
 for(const n of [72,84,96])f.hit(p.id,n);
 c.now=108;assert.ok(chain.afterAmbush(108,true,c.combat));
 chain.tick(c);
 assert.deepEqual(casts.map(x=>x.name),['emboscada']);
 assert.deepEqual(recovery,[true]);assert.equal(f.state,'pending');
 c.now=120;assert.ok(chain.announce(c));
});

test('Fase I · sexto frenesí tras recarga, sin curación, 2 acciones y ruptura antes del rugido',()=>{
 for(const kind of [geo,cent]){
   const {c,t,f,p,prepare,signal,chain,hp}=rhythm(kind,5);
   hp.currentValue=380;
   assert.equal(f.action,1);assert.equal(f.touched,false);
   prepare(78);assert.ok(f.commit(78));signal();
   assert.equal(hp.currentValue,380);assert.equal(t.frenzyCycles,6);
   assert.equal(t.frenzyReadyAt,undefined);
   c.combat.presentation.step(5,92,f.active,false);
   assert.equal(c.combat.presentation.roaring,false);
   f.finish(104);prepare(118);assert.ok(f.commit(118));f.finish(160);
   assert.equal(f.state,'broken');assert.equal(c.combat.incomingDamage(p.id,8,161),10);
   prepare(220);assert.equal(f.state,'spent');assert.ok(t.frenzyReadyAt>Date.now());
   c.combat.presentation.step(5,220,f.active,false);assert.equal(c.combat.presentation.roaring,true);
   const restored=new ColossusCombat(true);
   new FrenzySession(structuredClone(t),restored,450);
   assert.equal(restored.frenzy.state,'spent');
   restored.frenzy.step(690);assert.equal(restored.frenzy.state,'idle');
 }
});

test('Fase I · bloqueo del giro de Geoda conserva aviso, acciones completas y una sola reserva',()=>{
 const {c,t,f,p,prepare,signal,chain,hp}=rhythm(geo,0);
 hp.currentValue=405;
 const skills=new ColossusAbilities(0,0),clips=[];
 c.cast=(kind,aim,commit)=>{
   const move=skills.sequence(t,c.mob,c.now,()=>65,kind,aim,c.combat);
   if(!move||!commit?.())return false;
   clips.push([kind,c.now,move.duration]);return true;
 };
 p.location=at(2.5,0);prepare(78);assert.ok(chain.start(c));signal();
 c.step=()=>false;
 prepare(80);chain.tick(c);assert.equal(clips[0][0],'desplome');
 assert.equal(f.state,'attack');assert.equal(f.action,1);
 const end=clips[0][1]+clips[0][2];
 assert.ok(chain.afterAmbush(end,false,c.combat));
 prepare(end+12);chain.tick(c);assert.equal(clips.length,1);
 p.location=at(0,7);prepare(end+14);chain.tick(c);
 assert.equal(clips[1][0],'fracture');assert.equal(f.action,2);
 assert.equal(hp.currentValue,415);assert.equal(t.frenzyCycles,1);
});

test('Frenesí · presa entre contribuyentes visibles, puede cambiar antes del aviso pero no después',()=>{
 const {t,c,p,chain}=setup(geo);
 Object.assign(t,{frenzy:true,frenzyCycles:0,due:Date.now()+90000});
 const combat=c.combat=new ColossusCombat(true),session=new FrenzySession(t,combat,0);
 combat.presentation.step(1,0,false,false);
 c.mob.dimension.id='overworld';
 const fighter=(id,x,z,hp=20)=>{
   const pl=Object.assign(Object.create(Player.prototype),p,{id,location:at(x,z),dimension:c.mob.dimension,
     getComponent:()=>({currentValue:hp}),onScreenDisplay:{setActionBar(){}}});
   return pl;
 };
 const melee=fighter('cerca',2,0),far=fighter('lejos',0,8),dead=fighter('muerto',0,2,0),hidden=fighter('muro',-1,0),high=fighter('alto',1,0);
 high.location.y+=5;
 c.attackers.splice(0,1,melee,far,dead,hidden,high);
 c.mob.dimension.getBlockFromRay=(_pos,heading)=>{if(heading.x<0)throw Error('muro');};
 const advance=n=>{
   c.now=n;
   session.prepare(t,c.mob,{currentValue:450,effectiveMax:500},c.attackers,n,c.allowed,assert.fail);
 };
 session.hit(hidden.id,0);session.hit(far.id,0);session.hit(far.id,8);
 session.hit(dead.id,10);session.hit(high.id,10);advance(10);
 assert.equal(combat.frenzy.target,far.id);
 far.location=at(0,19);advance(11);
 assert.equal(combat.frenzy.start(11),false);
 session.hit(melee.id,11);advance(12);assert.equal(combat.frenzy.target,melee.id);
 assert.ok(chain.announce(c));session.signal(c.mob,12);
 far.location=at(1,0);melee.location=at(7,0);advance(14);
 assert.equal(combat.frenzy.target,melee.id);
});
