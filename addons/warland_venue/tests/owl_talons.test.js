import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {ColossusCombat} from '../src/core/ColossusCombat.js';
import {ZEPHYR as Z} from '../src/config/Zephyr.js';
const api='data:text/javascript,'+encodeURIComponent(`
 export class Player {}
 export class ItemStack {}
 export const system={},EntityDamageCause={contact:'contact'},GameMode={Survival:'survival',Adventure:'adventure'},
 EquipmentSlot={Offhand:'offhand',Mainhand:'mainhand'};
`);
registerHooks({resolve(s,c,n){return s==='@minecraft/server'?{url:api,shortCircuit:true}:n(s,c);}});
const {OwlEncounter}=await import('../src/bedrock/GoldenOwl.js');

function encounter(trial=true,stage=5,setup){
  const events=[],d={
    id:'minecraft:overworld',heightRange:{max:320},isChunkLoaded:()=>true,getTopmostBlock:()=>({y:63}),getBlockFromRay(){},
    getPlayers:()=>[p],playSound(){},spawnParticle(){}
  };
  const p={
    id:'survivor',dimension:d,isValid:true,location:{x:.5,y:64,z:10.5},velocity:0,
    isOnGround:true,getGameMode(){return 'survival';},getHeadLocation(){return {...this.location,y:this.location.y+1.62};},
    getComponent(key){return key==='minecraft:health'?{currentValue:20}:undefined;},
    getEffect(){return this.effect;},addEffect(id,duration){events.push(id);return this.effect={duration};},
    applyDamage(){events.push('hit');return true;},applyKnockback(){events.push('push');},
    getVelocity(){return {x:0,y:this.velocity,z:0};},applyImpulse(v){assert.equal(v.x,0);assert.equal(v.z,0);this.velocity+=v.y;events.push('lift');}
  };
  const origin={x:.5,y:64,z:.5},mob={dimension:d,location:origin,clearVelocity(){},teleport(pos){this.location=pos;},
    triggerEvent(id){events.push(id);},getProperty(k){return k===Z.pose?this.pose??0:this.signal??0;},
    setProperty(k,value){
      if(k===Z.pose)this.pose=value;
      else {assert.equal(k,'warland_venue:reveal');this.signal=value;events.push('reveal:'+value);}
    }};
  const t={origin,position:origin,dx:0,dz:1,phase:'walk',paid:stage,due:Date.now()+60000,distance:96,start:Date.now()};
  const owl=new OwlEncounter(()=>false,()=>true,()=>{}),combat=new ColossusCombat(trial);
  const context={p,d,mob,events,t,owl,combat,attackers:[]};
  setup?.(context);
  const tick=now=>owl.tick(t,mob,now,stage,()=>{},combat,context.attackers);
  function run(from,to){
    for(let now=from;now<=to;now+=2){
      tick(now);
      for(let i=0;i<2;i++){
        p.location.y+=p.velocity;
        p.velocity=Math.max(0,p.velocity-.08);
      }
    }
  }
  run(0,40);
  return {...context,tick,run};
}
test('Búho 2.0 · un contacto físico, amortiguación previa, ascenso de seis bloques y suelta',()=>{
  const {p,mob,events,run}=encounter();
  run(42,66);
  assert.equal(events.filter(e=>e==='hit').length,1);
  assert.equal(events.includes('push'),false);
  assert.ok(events.indexOf('slow_falling')>0&&events.indexOf('slow_falling')<events.indexOf('lift'));
  assert.ok(events.includes('warland_venue:owl_talons'));
  assert.ok(p.location.y>69&&p.location.y<70.6);
  assert.equal(mob.pose,Z.poses.indexOf('planeo'));
});
test('Búho 2.0 · abandonar el centro o interponer una pared evita el contacto',()=>{
  for(const cover of [false,true]){
    const {p,d,events,run}=encounter();
    if(cover)d.getBlockFromRay=from=>({block:from,faceLocation:{x:0,y:0,z:0}});
    else p.location.x+=4.21;
    run(42,70);
    assert.ok(!events.includes('hit')&&!events.includes('lift'));
  }
});
test('Búho · cada aviso y la captura usan el mismo cilindro de 4,2 bloques incluso sobre un peldaño',()=>{
  assert.equal(Z.talons.radius,4.2);
  for(const [x,y,z,contact] of [[4.2,0,0,true],[-4.2,0,0,true],[4.19,1.25,0,true],[4.19,-1.25,0,true],
      [4.19,1.26,0,false],[4.21,0,0,false],[2.96,0,-2.96,true],[2.98,0,-2.98,false]]){
    const ring=[];
    const s=encounter(true,5,({d})=>{d.spawnParticle=(id,p)=>ring.push(p);});
    assert.equal(ring.length,7*12);
    for(const point of ring)assert.ok(Math.abs(Math.hypot(point.x-.5,point.z-10.5)-4.2)<1e-6);
    s.p.location.x+=x;s.p.location.y+=y;s.p.location.z+=z;
    s.d.getPlayers=({location,maxDistance})=>Math.hypot(s.p.location.x-location.x,
      s.p.location.y-location.y,s.p.location.z-location.z)<=maxDistance?[s.p]:[];
    s.run(42,42);
    assert.equal(s.events.includes('hit'),contact,[x,y,z].join('/'));
    assert.equal(s.t.position.x,.5);assert.equal(s.t.position.z,10.5);
  }
});
test('Búho · la trayectoria anunciada no sigue a la presa ni la atrapa a través de una pared lateral',()=>{
  const s=encounter();
  s.p.location.x+=3.9;
  let blocked=false;
  s.d.getBlockFromRay=(from,dir)=>{
    if(dir.x<.9)return;
    blocked=true;
    return {block:{x:3,y:65,z:10},faceLocation:{x:0,y:.15,z:.5}};
  };
  s.run(42,50);
  assert.ok(blocked);
  assert.equal(s.t.position.x,.5);assert.equal(s.t.position.z,10.5);
  assert.ok(!s.events.includes('hit')&&!s.events.includes('lift'));
});
test('Búho · elige una presa próxima, visible y fuera de reservas en cualquier orden',()=>{
  for(const protectedClose of [true,false])for(const reverse of [true,false]){
    const s=encounter(),struck=[];
    const p=(id,offset)=>({...s.p,id,location:{...s.p.location,x:s.p.location.x+offset},
      applyDamage(){struck.push(id);return true;}});
    const near=p('near',2.35),far=p('far',4.15);
    s.owl.excluded=x=>protectedClose&&Math.abs(x-near.location.x)<.001;
    s.d.getPlayers=()=>reverse?[near,far]:[far,near];
    s.run(42,42);
    assert.deepEqual(struck,[protectedClose?'far':'near']);
  }
});
test('Búho · un agresor en contacto tiene prioridad sobre un arquero distante',()=>{
  const s=encounter(true,5,({p,d,t,combat,attackers})=>{
    const near={...p,id:'near',location:{...p.location,z:2.5}};
    p.location.z=18.5;
    d.getPlayers=()=>[p,near];
    attackers.push(p,near);
    combat.hit(p.id,p.location,true,0,t.position);
    combat.hit(near.id,near.location,false,0,t.position);
    combat.trackGroup({...t,kind:'golden_owl',owl:'perched'},attackers,0);
    assert.equal(combat.atBody(near.id),true);
    combat.read=id=>id===p.id?'archer':'press';
    d.getEntitiesFromRay=()=>[];
  });
  assert.equal(s.owl.activeAttack,'picado');
  assert.equal(s.t.position.z,2.5);
});
test('Búho · el picado de frenesí en la fase I captura sin onda y conserva el perfil de vuelo',()=>{
  const s=encounter(true,0,({combat,p,t,attackers})=>{
    t.frenzy=true;t.duel=true;t.frenzyCycles=0;
    p.setDynamicProperty=()=>{};
    attackers.push(p);
    const f=combat.frenzy;
    f.enabled=true;f.repeat=true;
    for(const n of [-92,-84,-76])f.hit(p.id,n);
    assert.ok(f.start(-76));f.step(-46);assert.ok(f.commit(-46));
    f.finish(-14);f.step(0);
  });
  assert.equal(s.owl.special,true);
  assert.equal(s.owl.bodyProfile,'air');
  s.p.location.x+=4.12;
  const other={...s.p,id:'other',location:{...s.p.location,x:.55},applyDamage(){assert.fail('presa cambiada');}};
  s.d.getPlayers=()=>[other,s.p];
  s.run(42,42);
  assert.equal(s.owl.bodyProfile,'talons');
  assert.equal(s.events.filter(e=>e==='hit').length,1);
  assert.equal(s.events.includes('push'),false);
  assert.equal(s.mob.location.x,.5);
  s.run(44,44);
  assert.ok(s.mob.location.x>.5&&s.mob.location.x<s.p.location.x);
  s.run(46,48);
  assert.equal(s.mob.location.x,s.p.location.x);
  s.run(50,70);
  assert.equal(s.owl.bodyProfile,'air');
  assert.ok(Math.abs(s.p.location.y-74)<.6);
  assert.equal(s.p.location.x,.5+4.12);
  assert.equal(s.p.location.z,10.5);
});
test('Búho 2.0 · sin protección, sin ascenso. Cambiar de modo, salir o cancelar interrumpe el agarre',()=>{
  const failed=encounter();
  failed.p.addEffect=()=>undefined;
  failed.run(42,70);
  assert.ok(!failed.events.includes('lift'));
  for(const end of [s=>s.p.isValid=false,s=>s.p.getGameMode=()=>'creative',s=>s.t.due=0,s=>s.p.location.x+=2]){
    const s=encounter();
    s.run(42,46);
    assert.equal(s.events.at(-1),'lift');
    const before=s.events.length;
    end(s);s.tick(48);
    assert.ok(!s.events.slice(before).includes('lift'));
    assert.equal(s.p.effect.duration,Z.talons.safeTicks);
  }
});
test('Búho · primera fase y recorrido clásico conservan la onda del picado normal',()=>{
  for(const scenario of [encounter(false,5),encounter(true,0)]){
    scenario.run(42,64);
    assert.deepEqual(scenario.events,['hit','push','slowness']);
  }
});

test('Búho 2.0 · al esquivar el picado deja una apertura en suelo y remonta sin otro golpe',()=>{
  const {p,t,events,run}=encounter();
  p.location.x+=4.3;
  run(42,60);
  assert.equal(t.position.y,64);
  run(62,72);
  assert.ok(t.position.y>65.5&&t.position.y<67);
  assert.ok(!events.includes('hit')&&!events.includes('lift'));
});

const {recoverOwlGrip}=await import('../src/bedrock/GoldenOwl.js');
const {monitorEncounter,encounterDamage}=await import('../src/bedrock/ColossusAudit.js');
function newTrial(){
  const s=encounter();s.t.frenzy=true;s.t.duel=true;
  const properties=new Map();
  s.p.setDynamicProperty=(key,value)=>value===undefined?properties.delete(key):properties.set(key,value);
  s.p.getDynamicProperty=key=>properties.get(key);
  return {...s,properties};
}
test('Búho · diez bloques de ascenso en ensayo sin efectos ni marca al soltar',()=>{
  const s=newTrial();
  s.run(42,70);
  assert.equal(s.events.filter(e=>e==='hit').length,1);
  assert.ok(Math.abs(s.p.location.y-74)<.6);
  assert.equal(s.p.effect,undefined);
  assert.equal(s.properties.size,0);
  assert.equal(s.mob.pose,Z.poses.indexOf('planeo'));
  assert.ok(!s.events.includes('slow_falling'));
});
test('Búho · sin altura segura cancela el picado y la elevación',()=>{
  const s=newTrial();
  s.d.heightRange.max=80;
  s.run(42,70);
  assert.ok(!s.events.includes('hit'));
  assert.equal(s.p.location.y,64);assert.equal(s.properties.size,0);
  assert.equal(s.p.effect,undefined);
});
test('Búho · aborto técnico amortigua una vez y nunca guarda un salvavidas futuro',()=>{
  for(const mode of ['disconnect','expiry','stale','ground','dimension','ceiling']){
    const s=newTrial();s.run(42,48);
    assert.equal(s.properties.size,1);
    s.p.isOnGround=mode==='ground';
    if(mode==='stale')s.p.location.x+=3;
    if(mode==='dimension')s.p.dimension={id:'minecraft:nether'};
    if(mode==='disconnect')s.p.isValid=false;
    if(mode==='ceiling')s.d.getTopmostBlock=()=>({y:78});
    else s.t.due=0;
    s.tick(50);
    s.p.isValid=true;
    recoverOwlGrip(s.p);recoverOwlGrip(s.p);
    assert.equal(s.properties.size,0,mode);
    assert.equal(s.events.filter(e=>e==='slow_falling').length,['disconnect','expiry','ceiling'].includes(mode)?1:0,mode);
  }
});
test('Frenesí · daño tras armadura y escudo se duplica solo en los dos ataques',()=>{
  const combat=new ColossusCombat(true),f=combat.frenzy;f.enabled=true;
  for(const n of [0,8,16])f.hit('a',n);
  f.start(16);
  const check=active=>monitorEncounter(undefined,()=>{
    for(const [base,pressure,cap] of [[8.7,9.4,16],[3.2,3.7,6],[18,18,18],[0,0,6]])
      assert.equal(encounterDamage(base,pressure,cap),active?base*2:pressure);
  },combat);
  check(false);f.step(46);f.commit(46);check(true);f.finish(98);check(false);
  f.step(112);f.commit(112);check(true);f.finish(180);check(false);
});
test('Búho · nunca desplaza a la presa horizontalmente y aborta si pierde el apoyo bajo sus pies',()=>{
  const s=newTrial();s.run(42,48);
  assert.equal(s.p.location.x,.5);
  assert.equal(s.p.location.z,10.5);
  s.p.isOnGround=false;
  s.d.getTopmostBlock=()=>({y:28});
  s.tick(50);
  assert.equal(s.properties.size,0);
  assert.equal(s.p.effect.duration,Z.talons.safeTicks);
});
test('Búho · gravedad y rozamiento por tick, tras 26 ticks suelta sin un impulso extra',()=>{
  const s=newTrial();let peak=0;
  for(let n=42;n<74;n++){
    if(n%2===0)s.tick(n);
    if(n===68)assert.equal(s.properties.size,0);
    const p=s.p;
    p.location.y+=p.velocity;
    p.velocity=(p.velocity-.08)*.98;
    peak=Math.max(peak,p.location.y-64);
    if(n>=68)assert.ok(p.velocity<.1);
  }
  assert.ok(peak>9.4&&peak<10.6,String(peak));
  assert.equal(s.p.effect,undefined);
});
test('Búho · una Caída Lenta infinita sobrevive al respaldo y a la interrupción',()=>{
  for(const s of [encounter(),newTrial()]){
    const prior={duration:-1,amplifier:1};s.p.effect=prior;
    s.run(42,46);s.p.isOnGround=false;s.t.due=0;s.tick(48);
    assert.equal(s.p.effect,prior);assert.ok(!s.events.includes('slow_falling'));
  }
});
test('Búho · al derivar 1,6 bloques aborta con amortiguación inmediata y sin marca',()=>{
  const s=newTrial();
  s.run(42,48);s.p.isOnGround=false;s.p.location.x+=1.6;s.tick(50);
  assert.equal(s.properties.size,0);assert.equal(s.p.effect.duration,Z.talons.safeTicks);
});

test('Frenesí · el acompañante alcanzado recibe el doble y solo la presa decide la ruptura',async()=>{
  const {contactDamage}=await import('../src/bedrock/ColossusAudit.js');
  const c=new ColossusCombat(true),f=c.frenzy;f.enabled=true;c.setParticipants(2);
  c.presentation.step(5,0,false,false);
  const damage=[],other={id:'other',applyDamage(){damage.push(encounterDamage(7,8,14));return true;}};
  for(const tick of [0,8,16])f.hit('locked',tick);
  f.start(16);
  for(const n of [46,108]){
    f.step(n);assert.ok(f.commit(n));
    monitorEncounter(undefined,()=>{
      assert.ok(contactDamage(other,21,{cause:'contact'}));
      assert.equal(contactDamage(other,21,{cause:'contact'}),false);
    },c);
    f.finish(n+48);
  }
  assert.deepEqual(damage,[14,14]);assert.equal(f.state,'broken');
  assert.equal(c.openingUntil('other',160),216);
});

test('Búho · vuelo visible sin cámara al terminar ensayo o recorrido por vida y por tiempo',()=>{
  for(const quick of [true,false])for(const stage of [0,10]){
    const start=Date.now();
    const {t,mob,events,tick}=encounter(true,stage,({t,d})=>{
      t.quick=quick;t.duel=true;
      if(stage===0)t.due=start;
      d.getPlayers=()=>[];
    });
    assert.equal(t.phase,'ending');assert.notEqual(mob.pose,7);
    assert.ok(t.endAt>=start+4050&&t.endAt<=Date.now()+4050);
    assert.equal(mob.signal,2);
    assert.equal(tick(80),false);assert.equal(tick(82),true);
    assert.equal(events.filter(e=>e==='reveal:2').length,1);
  }
});
test('Búho · aterrizaje y pago antes del vuelo, sin repetirlo al reanudar ni al migrar una estatua',()=>{
  const {t,mob,events,owl,combat}=encounter(true,5,({t,d})=>{t.duel=true;d.getPlayers=()=>[];});
  t.position={...t.position,y:72};mob.location=t.position;
  const pay=()=>{t.paid++;};
  const step=tick=>owl.tick(t,mob,tick,10,pay,combat,[]);
  for(let n=42;n<50;n+=2)assert.equal(step(n),false);
  assert.equal(t.paid,9);assert.equal(mob.signal,undefined);
  step(50);assert.equal(t.paid,10);assert.equal(mob.pose,Z.poses.indexOf('aterrizaje'));
  for(let n=52;n<=106;n+=2)step(n);
  assert.equal(t.position.y,64);assert.equal(mob.signal,2);assert.equal(t.paid,10);
  assert.equal(events.filter(e=>e==='reveal:2').length,1);
  const resume=new OwlEncounter(()=>false,()=>true,()=>{});
  assert.equal(resume.tick(t,mob,108,10,pay,combat),false);
  assert.equal(events.filter(e=>e==='reveal:2').length,1);
  t.endAt=0;
  assert.equal(resume.tick(t,mob,110,10,pay,combat),true);assert.equal(t.paid,10);
  t.endAt=Date.now()+119000;mob.pose=7;mob.signal=0;
  const legacy=new OwlEncounter(()=>false,()=>true,()=>{});
  assert.equal(legacy.tick(t,mob,0,10,pay,combat),false);
  assert.equal(mob.pose,0);assert.equal(mob.signal,2);assert.equal(t.paid,10);
  assert.equal(legacy.tick(t,mob,82,10,pay,combat),true);
});
