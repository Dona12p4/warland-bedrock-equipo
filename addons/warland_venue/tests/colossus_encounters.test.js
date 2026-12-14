import test from 'node:test';
import {enoughFrenzyTime as roomForFrenzy} from '../src/core/FrenzyReserve.js';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {ColossusCombat} from '../src/core/ColossusCombat.js';
import {GORILLA as G} from '../src/core/Gorilla.js';
import {COAST} from '../src/core/CoastalCrab.js';
import {ZEPHYR as Z} from '../src/config/Zephyr.js';
const engine='data:text/javascript,'+encodeURIComponent(`
 export class Player {}
 export class ItemStack {}
 export const world={},system={currentTick:0}, EntityDamageCause={contact:'contact'}, GameMode={Survival:'survival',Adventure:'adventure'},
 EquipmentSlot={Offhand:'offhand',Mainhand:'mainhand'};
`);
registerHooks({resolve(s,c,n){return s==='@minecraft/server'?{url:engine,shortCircuit:true}:n(s,c);}});
const {Player}=await import('@minecraft/server');
const {GorillaEncounter}=await import('../src/bedrock/Gorilla.js');
const {CoastalEncounter}=await import('../src/bedrock/CoastalCrab.js');
const {OwlEncounter}=await import('../src/bedrock/GoldenOwl.js');

const at=(x,z,y=64)=>({x,y,z});
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
class Participant extends Player {
  hits=[];
  isValid=true;
  constructor(id,location){super();this.id=id;this.location=location;}
  getGameMode(){return 'survival';}
  getAABB(){const {x,y,z}=this.location;return {center:at(x,z,y+.9),extent:at(.3,.3,.9)};}
  getHeadLocation(){return {...this.location,y:this.location.y+1.62};}
  getComponent(){return {currentValue:20};}
  getDynamicProperty(){return true;}
  applyDamage(d){this.hits.push(d);return true;}
  applyKnockback(){}
  addEffect(){}
}
function block(x,y,z){
  const isAir=y>=64;
  return {x,y,z,isAir,isLiquid:false,typeId:isAir?'minecraft:air':'minecraft:stone',getComponent(){},above(){return block(x,y+1,z);}};
}
function encounter(players,source=at(0,0)){
  const poses=new Map(),particles=[],sounds=[];
  const d={
    heightRange:{max:320},getPlayers({location,maxDistance}){return players.filter(p=>dist(location,p.location)<=maxDistance);},
    getTopmostBlock({x,z}){return block(x,63,z);},getBlock({x,y,z}){return block(x,y,z);},isChunkLoaded:()=>true,
    getBlockFromRay(){},getEntitiesFromRay(){return [];},spawnParticle(id,p){particles.push({id,p});},playSound(id){sounds.push(id);},
  };
  const mob={
    dimension:d,location:source,getDynamicProperty(){return undefined;},getProperty(key){return poses.get(key);},setProperty(key,value){poses.set(key,value);},
    teleport(p){this.location=p;},getEffect(){},clearVelocity(){},setRotation(){},
    getComponent(){return {currentValue:100,effectiveMax:100};},
  };
  const trip={origin:source,position:source,dx:0,dz:1,start:Date.now(),due:Date.now()+60000,distance:96,paid:0,phase:'walk'};
  return {d,mob,trip,particles,sounds,pose(key){return poses.get(key);}};
}

test('Gorila selecciona una carga alcanzable, golpea una vez y conserva el enfriamiento',()=>{
  const p=new Participant('media distancia',at(0,6.55));
  const q=new Participant('fuera',at(0,6.61));
  const {mob,trip,pose}=encounter([p,q]);
  const combat=new GorillaEncounter(()=>true,()=>{},0);
  const support=(x,z)=>at(x,z);
  for(let now=140;now<=196;now+=2)combat.tick(trip,mob,now,0,()=>{},support);
  assert.equal(p.hits.length,1);
  assert.deepEqual(q.hits,[]);
  assert.equal(trip.position.z,4);
  assert.equal(pose(G.pose),0);
  combat.tick(trip,mob,198,0,()=>{},support);
  assert.notEqual(pose(G.pose),G.attacks.carga.pose);
});

test('Costero escoge salmuera a media distancia y aplica un impacto solo durante el paso del chorro',()=>{
  const p=new Participant('objetivo',at(0,8.4));
  const q=new Participant('fuera',at(0,8.51));
  const {mob,trip,pose,particles}=encounter([p,q]);
  const combat=new CoastalEncounter(()=>false,()=>true,()=>{});
  combat.tick(trip,mob,0);
  assert.equal(pose('warland_venue:coast_pose'),COAST.poses.charge);
  p.location=at(0,20);q.location=at(0,21);
  for(let now=2;now<=88;now+=2)combat.tick(trip,mob,now);
  const atZ=trip.position.z;
  p.location=at(trip.position.x,atZ+8.4);q.location=at(trip.position.x,atZ+8.51);
  combat.tick(trip,mob,120);
  assert.equal(pose('warland_venue:coast_pose'),COAST.poses.brine);
  for(let now=122;now<=175;now+=2)combat.tick(trip,mob,now);
  assert.deepEqual(p.hits,[COAST.strikes.brine]);
  assert.deepEqual(q.hits,[]);
  assert.ok(particles.some(({id,p})=>id.endsWith('coast_foam')&&p.z>=atZ+8.4));
});

test('Búho alcanza a un arquero a 30 bloques con la andanada y la pared absorbe las plumas',()=>{
  const simulate=(wall)=>{
    let cover=wall==='before';
    const p=new Participant('arquero',at(0,30));
    const {d,mob,trip,pose}=encounter([p],at(0,0,68));
    d.getBlockFromRay=(origin,v,{maxDistance})=>{
      const cross=(20-origin.z)/v.z;
      if(cover&&cross>0&&cross<=maxDistance)return {block:{x:origin.x,y:origin.y,z:20},faceLocation:{x:0,y:0,z:0}};
    };
    d.getEntitiesFromRay=(origin,v,{maxDistance})=>{
      const travel=(p.location.z-origin.z)/v.z;
      const x=origin.x+v.x*travel,y=origin.y+v.y*travel;
      return travel>=0&&travel<=maxDistance&&Math.abs(x-p.location.x)<.3&&y>=64&&y<=65.62?[{entity:p,distance:travel}]:[];
    };
    const combat=new OwlEncounter(()=>false,()=>true,()=>{});
    combat.ranged(18);combat.ranged(20);combat.tick(trip,mob,20,0,()=>{});
    if(cover)assert.notEqual(pose(Z.pose),Z.poses.indexOf('andanada'));
    else assert.equal(pose(Z.pose),Z.poses.indexOf('andanada'));
    cover=!!wall;
    for(let now=22;now<=80;now+=2)combat.tick(trip,mob,now,0,()=>{});
    return p.hits.length;
  };
  assert.equal(simulate(false),1);
  assert.equal(simulate('before'),0);
  assert.equal(simulate('after'),0);
});


test('Gorila contesta a un jugador que repite golpes, marca la caída y se expone si esquiva',()=>{
  const p=new Participant('solo',at(0,-2));
  const {mob,trip,pose,particles}=encounter([p]);
  const combat=new ColossusCombat(),gorilla=new GorillaEncounter(()=>true,()=>{},0);
  const support=(x,z)=>at(x,z);
  for(const now of [100,120,138])combat.hit(p.id,p.location,false,now,trip.position);
  gorilla.tick(trip,mob,140,0,()=>{},support,combat);
  assert.equal(pose(G.pose),G.attacks.salto.pose);
  assert.ok(trip.dz<-.99);
  assert.equal(particles.filter(p=>p.id.endsWith('gorilla_salto')).length,8);
  assert.equal(combat.incomingDamage(p.id,10,172),6.5);
  assert.equal(combat.incomingDamage(p.id,10,174),10);
  p.location=at(0,6);
  for(let now=142;now<=230;now+=2)gorilla.tick(trip,mob,now,0,()=>{},support,combat);
  assert.deepEqual(p.hits,[]);
  assert.equal(combat.recoveryUntil,232);
  assert.equal(pose(G.pose),0);
  assert.equal(trip.position.z,-1);
});

test('El costero gira hacia su cola antes de avisar, deja esquivar por detrás y no vuelve a girar',()=>{
  const p=new Participant('solo',at(0,3));
  const {mob,trip,pose,particles}=encounter([p]);
  const rules=new ColossusCombat(),combat=new CoastalEncounter(()=>false,()=>true,()=>{});
  combat.tick(trip,mob,0,rules);
  assert.equal(pose('warland_venue:coast_pose'),COAST.poses.sweep);
  p.location=at(0,-3);
  for(const now of [40,62,80])rules.hit(p.id,p.location,false,now,trip.position);
  for(let now=2;now<=88;now+=2)combat.tick(trip,mob,now,rules);
  assert.equal(pose('warland_venue:coast_pose'),COAST.poses.sweep);
  assert.ok(trip.dz<-.99);
  assert.ok(particles.some(p=>p.id.endsWith('coast_sand')&&p.p.z<-4));
  p.location=at(0,3);
  for(let now=90;now<=146;now+=2)combat.tick(trip,mob,now,rules);
  assert.ok(trip.dz<-.99);
  assert.deepEqual(p.hits,[]);
  assert.equal(rules.incomingDamage(p.id,10,110),10);
  assert.equal(rules.recoveryUntil,176);
});

test('El preaviso del vórtice permite salir corriendo desde el centro y la guardia empieza con el clip',()=>{
  const p=new Participant('solo',at(0,0));
  const {mob,trip,pose,particles}=encounter([p]);
  const rules=new ColossusCombat(),owl=new OwlEncounter(()=>false,()=>true,()=>{});
  for(const now of [0,10,20])rules.hit(p.id,p.location,false,now,trip.position);
  owl.tick(trip,mob,24,0,()=>{},rules);
  assert.notEqual(pose(Z.pose),Z.poses.indexOf('vortice'));
  assert.ok(particles.some(p=>p.id.endsWith('owl_wind')));
  for(let now=26;now<=132;now+=2){
    if(now<=68)p.location=at(0,(now-24)*.24);
    owl.tick(trip,mob,now,0,()=>{},rules);
    if(now<42)assert.equal(rules.incomingDamage(p.id,10,now),10);
    if(now===42){
      assert.equal(pose(Z.pose),Z.poses.indexOf('vortice'));
      assert.equal(rules.incomingDamage(p.id,10,now),6.5);
    }
  }
  assert.deepEqual(p.hits,[]);
  assert.equal(rules.incomingDamage(p.id,10,68),10);
  assert.equal(rules.recoveryUntil,134);
  assert.equal(trip.position.z,0);
});

test('La salmuera anticipa marcha lateral de 0,20 bloques por tick y deja esquivar al invertir',()=>{
  function simulate(reverse){
    const p=new Participant('móvil',at(-3.4,5.6)),rules=new ColossusCombat();
    const {mob,trip,pose}=encounter([p]),crab=new CoastalEncounter(()=>false,()=>true,()=>{});
    crab.attackIndex=2;
    let bearing;
    for(let tick=-8;tick<=54;tick+=2){
      p.location=at(-3.4+.2*(reverse&&tick>16?32-tick:tick),5.6);
      rules.observe(tick,[p]);
      if(tick<0)continue;
      crab.tick(trip,mob,tick,rules);
      assert.equal(pose('warland_venue:coast_pose'),COAST.poses.brine);
      if(tick===0)bearing=[trip.dx,trip.dz];else assert.deepEqual([trip.dx,trip.dz],bearing);
    }
    assert.ok(bearing[0]>.5);
    return p.hits;
  }
  assert.deepEqual(simulate(false),[COAST.strikes.brine]);
  assert.deepEqual(simulate(true),[]);
});

test('El picado avisa la intercepción futura; correr igual entra y cambiar de rumbo sale',()=>{
  function simulate(reverse){
    const p=new Participant('móvil',at(-4.2,11)),rules=new ColossusCombat();
    const {mob,trip,pose,particles}=encounter([p]),owl=new OwlEncounter(()=>false,()=>true,()=>{});
    for(let tick=-8;tick<=56;tick+=2){
      p.location=at(-4.2+.2*(reverse&&tick>16?32-tick:tick),11);
      rules.observe(tick,[p]);
      if(tick<0)continue;
      owl.tick(trip,mob,tick,0,()=>{},rules);
      assert.equal(pose(Z.pose),Z.poses.indexOf('picado'));
    }
    assert.ok(Math.abs(trip.position.x-4.2)<.01);
    assert.ok(particles.some(({p})=>p.x>8.69&&Math.abs(p.z-11)<.01));
    return p.hits.length;
  }
  assert.equal(simulate(false),1);
  assert.equal(simulate(true),0);
});

test('El gorila gira antes del manotazo hacia el cruce y mantiene la orientación durante el golpe',()=>{
  function simulate(reverse){
    const p=new Participant('móvil',at(-2.9,2.2)),rules=new ColossusCombat();
    const {mob,trip,pose}=encounter([p]),gorilla=new GorillaEncounter(()=>true,()=>{},0);
    let heading;
    for(let age=-8;age<=30;age+=2){
      p.location=at(-2.9+.2*(reverse&&age>6?12-age:age),2.2);
      rules.observe(140+age,[p]);
      if(age<0)continue;
      gorilla.tick(trip,mob,140+age,0,()=>{},(x,z)=>at(x,z),rules);
      assert.equal(pose(G.pose),G.attacks.manotazo.pose);
      if(age===0)heading=[trip.dx,trip.dz];else assert.deepEqual([trip.dx,trip.dz],heading);
    }
    assert.ok(heading[0]>0);
    return p.hits.length;
  }
  assert.equal(simulate(false),1);
  assert.equal(simulate(true),0);
});

test('Gorila se reancla, baja al caducar un salto interrumpido y despeja la pose con vida mínima',()=>{
  const p=new Participant('patrón',at(0,3));
  const {mob,trip,pose}=encounter([p]);
  mob.location=at(0,0,66);
  const combat=new ColossusCombat(),gorilla=new GorillaEncounter(()=>true,()=>{},0);
  const support=(x,z)=>at(x,z);
  gorilla.tick(trip,mob,0,0,()=>{},support,combat);
  assert.equal(mob.location.y,64);
  gorilla.request='salto';gorilla.tick(trip,mob,140,0,()=>{},support,combat);
  gorilla.tick(trip,mob,164,0,()=>{},support,combat);
  assert.ok(mob.location.y>65);
  assert.equal(pose(G.pose),G.attacks.salto.pose);
  const changed=(x,z)=>z>.6?undefined:at(x,z);
  gorilla.tick(trip,mob,200,9,()=>{},changed,combat);
  assert.equal(mob.location.y,64);
  assert.equal(pose(G.pose),0);
  assert.equal(combat.recoveryUntil,0); // El ensayo manual conserva su recuperación previa.
  assert.equal(gorilla.tick(trip,mob,202,10,()=>{},changed,combat),true);
  assert.equal(mob.location.y,64);
});

test('Gorila encajonado responde con círculo visible a x5,5, deja esquivar y respeta muros',()=>{
  function simulate({dodge=false,wall=false,near=false}={}){
    const p=new Participant('agresor',at(near?2.7:5.5,0,65)),combat=new ColossusCombat();
    const {d,mob,trip,pose,particles}=encounter([p]),gorilla=new GorillaEncounter(()=>true,()=>{},0);
    let calls=0;
    const trapped=(x,z,h)=>{calls++;return x===0&&z===0&&h.dx===0&&h.dz===1?at(0,0):undefined;};
    if(wall)d.getBlockFromRay=()=>({block:{x:1,y:65,z:0},faceLocation:at(0,0,0)});
    for(const now of [96,108,120])combat.hit(p.id,p.location,false,now,trip.position);
    for(let now=140;now<=206;now+=2){
      if(now===156&&dodge)p.location=at(6,3.7,65);
      combat.observe(now,[p]);
      gorilla.tick(trip,mob,now,0,()=>{},trapped,combat);
      if(now===140&&!wall){
        assert.equal(pose(G.pose),G.attacks.salto.pose);
        assert.ok(particles.some(({id,p})=>id.endsWith('gorilla_salto')&&p.x>(near?3:4.5)));
      }
    }
    assert.equal(trip.position.x,0);
    assert.equal(mob.location.y,64);
    assert.ok(calls<165);
    return p.hits;
  }
  assert.deepEqual(simulate(),[G.attacks.salto.power]);
  assert.deepEqual(simulate({near:true}),[G.attacks.salto.power]);
  assert.deepEqual(simulate({dodge:true}),[]);
  assert.deepEqual(simulate({wall:true}),[]);
});

test('Costero responde a la terraza con un chorro inclinado y mantiene una pared como cobertura',()=>{
  function simulate(blocked){
    const p=new Participant('terraza',at(0,5.6,65)),combat=new ColossusCombat();
    const {d,mob,trip,pose,particles}=encounter([p]),crab=new CoastalEncounter(()=>false,()=>true,()=>{});
    crab.attackIndex=2;
    if(blocked)d.getBlockFromRay=(from,h,options)=>{
      if(h.z>.9&&from.z<3&&options.maxDistance>=3-from.z)return {block:{x:0,y:65,z:3},faceLocation:at(0,0,0)};
    };
    for(const now of [0,12,24])combat.hit(p.id,p.location,false,now,trip.position);
    for(let now=24;now<=66;now+=2){
      combat.observe(now,[p]);crab.tick(trip,mob,now,combat);
      if(now===24&&!blocked)assert.equal(pose('warland_venue:coast_pose'),COAST.poses.brine);
    }
    if(!blocked)assert.ok(particles.some(({id,p})=>id.endsWith('coast_foam')&&p.y>65.3&&p.z>=5.5));
    return p.hits;
  }
  assert.deepEqual(simulate(false),[COAST.strikes.brine]);
  assert.deepEqual(simulate(true),[]);
});

test('Búho bajo presión al terminar la espera se reancla y defiende con el aviso completo',()=>{
  const p=new Participant('bajo el ala',at(0,2)),combat=new ColossusCombat();
  const {mob,trip,pose,particles}=encounter([p],at(0,0,68)),owl=new OwlEncounter(()=>false,()=>true,()=>{});
  mob.location=at(0,0,70);
  owl.nextAttack=100;
  for(const now of [46,58,70])combat.hit(p.id,p.location,false,now,trip.position);
  owl.tick(trip,mob,78,0,()=>{},combat);
  assert.equal(mob.location.y,68);
  assert.ok(particles.some(({id})=>id.endsWith('owl_wind')));
  assert.notEqual(pose(Z.pose),Z.poses.indexOf('vortice'));
  for(let now=80;now<=124;now+=2)owl.tick(trip,mob,now,0,()=>{},combat);
  assert.equal(pose(Z.pose),Z.poses.indexOf('vortice'));
  assert.deepEqual(p.hits,[Z.attacks.vortice.power]);
});


test('Costero busca un paso lateral hacia el agresor que queda fuera del alcance de sus ataques',()=>{
  const p=new Participant('agresor',at(10.8,0)),combat=new ColossusCombat();
  const {d,mob,trip}=encounter([p]),crab=new CoastalEncounter(()=>false,()=>true,()=>{});
  const rock=(x,y,z)=>x===1&&z===0&&y>=64&&y<=65?
    {...block(x,y,z),isAir:false,typeId:'minecraft:stone'}:block(x,y,z);
  d.getBlock=({x,y,z})=>rock(x,y,z);
  d.getTopmostBlock=({x,z})=>x===1&&z===0?rock(x,65,z):block(x,63,z);
  for(const now of [0,10,20])combat.hit(p.id,p.location,false,now,trip.position);
  for(let now=20;now<=40;now+=2)crab.tick(trip,mob,now,combat);
  assert.ok(trip.position.x>.5&&Math.abs(trip.position.z)>.07);
  assert.ok(Math.floor(trip.position.x)!==1||Math.floor(trip.position.z)!==0||trip.position.y>=66);
});

test('Gorila a 13 y Costero a 13 o 14 cierran distancia y atacan a quien insiste con el arco',()=>{
  for(const [name,distance] of [['gorilla',13],['coast',13],['coast',14]]){
    for(const provoke of [true,false]){
      const p=new Participant('arquero',at(distance,0)),combat=new ColossusCombat();
      const {mob,trip}=encounter([p]);
      const actor=name==='gorilla'?new GorillaEncounter(()=>true,()=>{},0):new CoastalEncounter(()=>false,()=>true,()=>{});
      for(let now=0;now<=280;now+=2){
        if(provoke&&now%16===0)combat.hit(p.id,p.location,true,now,trip.position);
        combat.observe(now,[p]);
        const attackers=provoke?[p]:[];
        if(name==='gorilla')actor.tick(trip,mob,now,0,()=>{},(x,z)=>at(x,z),combat,attackers);
        else actor.tick(trip,mob,now,combat,attackers);
        if(p.hits.length)break;
      }
      assert.equal(p.hits.length>0,provoke,name+' '+distance);
      if(provoke)assert.ok(trip.position.x>=4);
    }
  }
});

test('Gorila contesta a +2,6 con apoyo fijo y sin atravesar un muro',()=>{
  for(const wall of [false,true]){
    const p=new Participant('terraza',at(2.2,0,66.6)),combat=new ColossusCombat();
    const {d,mob,trip,particles}=encounter([p]),actor=new GorillaEncounter(()=>true,()=>{},0);
    if(wall)d.getBlockFromRay=()=>({block:{x:1,y:66,z:0},faceLocation:at(0,0,0)});
    for(const now of [110,120,130])combat.hit(p.id,p.location,false,now,trip.position);
    for(let now=140;now<=176;now+=2){
      combat.observe(now,[p]);
      actor.tick(trip,mob,now,0,()=>{},(x,z)=>x===0&&z===0?at(0,0):undefined,combat,[p]);
      if(now===140&&!wall)assert.ok(particles.some(({id,p})=>id.endsWith('gorilla_salto')&&p.y>66.6));
    }
    assert.equal(p.hits.length,wall?0:1);
  }
});

test('La salmuera reactiva llega a +2,4 desde suelo bajo solamente con línea libre',()=>{
  for(const wall of [false,true]){
    const p=new Participant('terraza',at(0,2.5,66.4)),combat=new ColossusCombat();
    const {d,mob,trip,pose}=encounter([p]),actor=new CoastalEncounter(()=>false,()=>true,()=>{});
    if(wall)d.getBlockFromRay=()=>({block:{x:0,y:65,z:2},faceLocation:at(0,0,0)});
    for(const now of [0,10,20])combat.hit(p.id,p.location,true,now,trip.position);
    for(let now=24;now<=64;now+=2){
      combat.observe(now,[p]);actor.tick(trip,mob,now,combat,[p]);
      if(now===24&&!wall)assert.equal(pose('warland_venue:coast_pose'),COAST.poses.brine);
    }
    assert.deepEqual(p.hits,wall?[]:[COAST.strikes.brine]);
  }
});

test('Salmuera ante arquero sobre la playa a +4 y 6 bloques, sin cambiar el alcance pasivo',()=>{
  for(const mode of ['visible','wall','dodge','passive','beyond']){
    const p=new Participant('acantilado',at(0,6,mode==='beyond'?69:68)),combat=new ColossusCombat();
    const {d,mob,trip,pose}=encounter([p]),actor=new CoastalEncounter(()=>false,()=>true,()=>{});
    if(mode==='wall')d.getBlockFromRay=()=>({block:{x:0,y:65,z:2},faceLocation:at(0,0,0)});
    if(mode!=='passive')combat.hit(p.id,p.location,true,20,trip.position);
    for(let now=24;now<=68;now+=2){
      if(mode==='dodge'&&now===48)p.location=at(3,6,68);
      combat.observe(now,[p]);actor.tick(trip,mob,now,combat,[p]);
      if(now===24&&mode==='visible')assert.equal(pose('warland_venue:coast_pose'),COAST.poses.brine);
    }
    assert.deepEqual(p.hits,mode==='visible'?[COAST.strikes.brine]:[],mode);
  }
});

test('Gorila anuncia la carga en dos bordes y recorta las hojas ante la pared',()=>{
  const p=new Participant('agresor',at(0,5)),{d,mob,trip,particles,sounds}=encounter([p]);
  const actor=new GorillaEncounter(()=>true,()=>{},0);
  actor.request='carga';
  d.getBlockFromRay=(from,ray,{maxDistance})=>{
    const t=(1-from.z)/ray.z;
    if(t>0&&t<=maxDistance)return {block:{x:0,y:64,z:1},faceLocation:at(0,0,0)};
  };
  actor.tick(trip,mob,140,0,()=>{},(x,z)=>z<1?at(x,z):undefined);
  const leaves=particles.filter(({id})=>id.endsWith('gorilla_carga'));
  assert.ok(leaves.some(({p})=>p.x>2.5));
  assert.ok(leaves.some(({p})=>p.x<-2.5));
  assert.ok(leaves.every(({p})=>p.z<1));
  assert.deepEqual(sounds,['warland_venue.gorilla_carga']);
  assert.deepEqual(p.hits,[]);
});

test('Gorila contra el arquero bajo el borde sin ruta conserva el aviso, la pared y la esquiva',()=>{
  function simulate({shoot=true,dodge=false,wall=false}={}){
    const p=new Participant('arquero',at(0,10,63)),nearby=new Participant('espectador',at(.5,10,63));
    const {d,mob,trip,particles,sounds}=encounter([p,nearby],at(0,0,66));
    const actor=new GorillaEncounter(()=>true,()=>{},0),combat=new ColossusCombat();
    const support=(x,z)=>x===0&&z===0?at(0,0,66):undefined;
    let hurtAt,announced;
    if(shoot)for(const tick of [100,120,136])combat.hit(p.id,p.location,true,tick,trip.position);
    for(let now=136;now<=186;now+=2){
      if(now===154&&dodge)p.location=at(2.2,10,63);
      if(now===160&&wall)d.getBlockFromRay=(from,v,{maxDistance})=>{
        const time=(3-from.z)/v.z;
        if(time<=0||time>maxDistance)return;
        const x=from.x+time*v.x,y=from.y+time*v.y;
        return {block:at(Math.floor(x),3,Math.floor(y)),faceLocation:at(x-Math.floor(x),0,y-Math.floor(y))};
      };
      combat.observe(now,[p,nearby]);actor.tick(trip,mob,now,0,()=>{},support,combat,[p]);
      if(sounds.length&&announced===undefined)announced=now;
      if(p.hits.length&&hurtAt===undefined)hurtAt=now;
    }
    assert.deepEqual(nearby.hits,[]);
    if(shoot){
      assert.equal(sounds[0],'warland_venue.gorilla_manotazo');
      assert.ok(particles.some(({id,p})=>id.endsWith('gorilla_salto')&&p.z>10.5));
      assert.ok(particles.some(({id,p})=>id.endsWith('gorilla_roca')&&p.y>67));
    }else assert.deepEqual(sounds,[]);
    assert.equal(trip.position.z,0);
    return hurtAt===undefined?undefined:hurtAt-announced;
  }
  assert.equal(simulate(),42);
  assert.equal(simulate({dodge:true}),undefined);
  assert.equal(simulate({wall:true}),undefined);
  assert.equal(simulate({shoot:false}),undefined);
});

test('Salmuera reactiva a corta distancia con un escalón de dos bloques en ambos sentidos',()=>{
 for(const dy of [-2,2]){
  const p=new Participant('pendiente',at(0,2.5,64+dy)),combat=new ColossusCombat();
  const {mob,trip,pose}=encounter([p]),actor=new CoastalEncounter(()=>false,()=>true,()=>{});
  for(const now of [0,10,20])combat.hit(p.id,p.location,true,now,trip.position);
  for(let now=24;now<=68;now+=2){
   combat.observe(now,[p]);actor.tick(trip,mob,now,combat,[p]);
   if(now===24)assert.equal(pose('warland_venue:coast_pose'),COAST.poses.brine);
  }
  assert.deepEqual(p.hits,[COAST.strikes.brine],String(dy));
 }
});

test('Costero avisa la salmuera desde la orilla cuando la predicción sale de alcance y deja esquivar',()=>{
  function simulate(mode){
    const p=new Participant('arquero de la playa',at(0,5.8)),combat=new ColossusCombat();
    const {d,mob,trip,pose}=encounter([p]),actor=new CoastalEncounter(()=>false,()=>true,()=>{});
    if(mode==='wall')d.getBlockFromRay=(from,v,{maxDistance})=>{
      const tick=(3-from.z)/v.z;
      if(tick>0&&tick<=maxDistance)return {block:{x:0,y:64,z:3},faceLocation:at(0,0,0)};
    };
    if(mode!=='passive')for(const tick of [0,10,20])combat.hit(p.id,p.location,true,tick,trip.position);
    for(const tick of [20,22,24]){
      p.location=at(0,5.8+(tick-24)*.20);
      combat.observe(tick,[p]);
    }
    actor.tick(trip,mob,24,combat,mode==='passive'?[]:[p]);
    const warning=pose('warland_venue:coast_pose');
    for(let tick=26;tick<=66;tick+=2){
      if(mode==='dodge')p.location=at(0,5.8+(tick-24)*.20);
      combat.observe(tick,[p]);actor.tick(trip,mob,tick,combat,mode==='passive'?[]:[p]);
    }
    return {warning,hits:p.hits};
  }
  assert.deepEqual(simulate('stop'),{warning:COAST.poses.brine,hits:[COAST.strikes.brine]});
  assert.deepEqual(simulate('dodge'),{warning:COAST.poses.brine,hits:[]});
  const blocked=simulate('wall');
  assert.notEqual(blocked.warning,COAST.poses.brine);
  assert.deepEqual(blocked.hits,[]);
  assert.notEqual(simulate('passive').warning,COAST.poses.brine);
});

test('Costero persigue al arquero de agua a arena por un desnivel de un bloque',()=>{
  const p=new Participant('arquero de la orilla',at(10,0,65)),combat=new ColossusCombat();
  const {d,mob,trip,pose}=encounter([p],at(-4,0,63.35)),actor=new CoastalEncounter(()=>false,()=>true,()=>{});
  const column=(x,y,z)=>{
    const bank=x>=0,sand=y<=(bank?64:62),water=!bank&&y===63;
    return {x,y,z,typeId:sand?'minecraft:sand':water?'minecraft:water':'minecraft:air',isAir:!water&&!sand,isLiquid:water,
      above:()=>column(x,y+1,z),below:(n=1)=>column(x,y-n,z),getComponent(){}};
  };
  d.getTopmostBlock=({x,z})=>column(x,x>=0?64:63,z);
  d.getBlock=({x,y,z})=>column(Math.floor(x),Math.floor(y),Math.floor(z));
  d.getBlockFromRay=(from,ray,{maxDistance})=>{
    for(let distance=0;distance<=maxDistance;distance+=.05){
      const point=at(from.x+ray.x*distance,from.z+ray.z*distance,from.y+ray.y*distance),block=d.getBlock(point);
      if(!block.isAir&&!block.isLiquid)return {block,faceLocation:at(point.x-block.x,point.z-block.z,point.y-block.y)};
    }
  };
  for(let tick=0;tick<=320&&!p.hits.length;tick+=2){
    if(tick%16===0)combat.hit(p.id,p.location,true,tick,trip.position);
    combat.observe(tick,[p]);actor.tick(trip,mob,tick,combat,[p]);
  }
  assert.ok(trip.position.x>=0,'Se apoyó en la arena');
  assert.ok(trip.position.y>=64.8,'Subió el escalón sin quedarse en el agua');
  assert.equal(pose('warland_venue:coast_pose'),COAST.poses.charge);
  assert.deepEqual(p.hits,[COAST.strikes.charge]);
});

test('Costero ajusta un único contacto tras Protección IV y deja intacto el siguiente daño ambiental',async()=>{
  const {capColossusContact}=await import('../src/bedrock/ColossusAbilities.js');
  // Daño residual de cuatro piezas con Protección IV en la sonda estable 1.26.70.3.
  for(const [kind,z,geode,netherite] of [['brine',6,.864,1.2787],['sweep',2,1.152,1.8893],['charge',6,2.016,2.592]]){
    const power=COAST.strikes[kind];
    for(const residual of [0,geode,netherite,power]){
      const p=new Participant('costero',at(0,z)),{mob,trip}=encounter([p]);
      const actor=new CoastalEncounter(()=>false,()=>true,()=>{});
      actor.request=kind;
      const hurt=()=>({hurtEntity:p,damageSource:{cause:'contact'},damage:residual});
      p.applyDamage=(amount,options)=>{
        assert.equal(options.cause,'contact');
        assert.equal(amount,power);
        const e=hurt();capColossusContact(e);p.hits.push(e.damage);
        return e.damage>0;
      };
      for(let tick=0;tick<=COAST.lengths[kind];tick+=2)actor.tick(trip,mob,tick);
      assert.equal(p.hits.length,1,kind);
      const [hit]=p.hits;
      if(residual===power||!residual)assert.equal(hit,residual);
      else assert.ok(hit>=4&&hit<=6,kind+' '+hit);
      const ambient=hurt();capColossusContact(ambient);
      assert.equal(ambient.damage,residual);
    }
  }
});

test('Marea · dos flancos, un golpe por jugador, pared y espalda protegidas',()=>{
  for(const wall of [true,false]){
    const players=[at(0,3.7),at(-2,5.5),at(2,5.5),at(0,-4),at(4.5,5)].map((p,i)=>new Participant(String(i),p));
    const {mob,trip,d}=encounter(players);
    const rules=new ColossusCombat(true),crab=new CoastalEncounter(()=>false,()=>true,()=>{});
    rules.cue(5,0);crab.attackIndex=2;
    const yaw=[];
    for(let tick=0;tick<=78;tick+=2){
      if(tick===2&&wall)d.getBlockFromRay=()=>({block:at(0,1),faceLocation:at(0,0,0)});
      crab.tick(trip,mob,tick,rules);
      yaw.push(trip.dx);
    }
    assert.ok(Math.max(...yaw)>.38&&Math.min(...yaw)<-.38);
    assert.equal(trip.dx,0);
    assert.deepEqual(players.map(p=>p.hits.length),wall?[0,0,0,0,0]:[1,1,1,0,0]);
  }
});
test('Gorila · tras un salto real solo encadena manotazo si el jugador permanece a su alcance',()=>{
  for(const dodge of [false,true]){
    const p=new Participant('a',at(0,3.4)),{mob,trip}=encounter([p]);
    const rules=new ColossusCombat(true),g=new GorillaEncounter(()=>true,()=>{},0);
    rules.cue(5,0);g.sequence=2;
    for(let now=140;now<=228;now+=2){
      if(now===180&&dodge)p.location=at(0,10);
      g.tick(trip,mob,now,5,()=>{},(x,z)=>at(x,z),rules,[p],true);
    }
    assert.equal(p.hits.length,dodge?1:2);
  }
});

test('Memoria del Gorila · no encadena saltos repetidos si hay alternativa, respeta ensayo manual y fase I',()=>{
  for(const mode of ['duelo','manual','clásico','inicio']){
    const p=new Participant('a',at(0,3)),{mob,trip}=encounter([p]);
    const rules=new ColossusCombat(mode!=='clásico'),g=new GorillaEncounter(()=>true,()=>{},0);
    const stage=mode==='inicio'?2:7;
    rules.cue(stage,0);
    for(const tick of [108,120,132])rules.hit(p.id,p.location,false,tick);
    g.attacks.remember('salto');g.attacks.remember('manotazo');
    if(mode==='manual')g.request='salto';
    g.tick(trip,mob,140,stage,()=>{},(x,z)=>at(x,z),rules,[p],rules.enraged);
    assert.equal(g.cast.kind,mode==='duelo'?'carga':'salto');
    assert.equal(g.attacks.rank('carga'),mode==='duelo'?2:0);
  }
});

test('Memoria del Crustáceo · alterna en llano, repite salmuera si es la única opción válida',()=>{
  for(const ledge of [true,false]){
    const p=new Participant('archer',at(0,3,ledge?68:64)),{mob,trip}=encounter([p]);
    const rules=new ColossusCombat(true),crab=new CoastalEncounter(()=>false,()=>true,()=>{});
    rules.cue(5,0);
    for(const tick of [2,10,18])rules.hit(p.id,p.location,true,tick);
    crab.attacks.remember('brine');crab.attackIndex=2;
    crab.tick(trip,mob,22,rules,[p]);
    assert.equal(crab.cast.kind,ledge?'brine':'sweep');
    assert.equal(crab.attacks.rank(crab.cast.kind),2);
  }
});

test('Memoria del Búho · abre con picado, rota la presa y usa vórtice si se agolpan',()=>{
  for(const last of [undefined,'picado']){
    const a=new Participant('a',at(0,3)),b=new Participant('b',at(0,5)),{mob,trip}=encounter([a,b]);
    mob.triggerEvent=()=>{};
    const rules=new ColossusCombat(true),owl=new OwlEncounter(()=>false,()=>true,()=>{});
    rules.cue(5,0);rules.focus(a.id);
    if(last)owl.attacks.remember(last);
    owl.tick(trip,mob,12,5,()=>{},rules);
    assert.equal(owl.cast.name,last?'vortice':'picado');
    if(!last)assert.equal(owl.cast.target.z,5);
    assert.equal(owl.attacks.rank(owl.cast.name),2);
  }
});

test('Fase II · ambos pilotos reservan doce ticks de flanqueo sin daño tras el verde, más breve al acertar',()=>{
  for(const species of ['gorilla','coastal_crab'])for(const result of ['acierto','esquiva','inmune','bloqueado']){
    const gorilla=species==='gorilla',p=new Participant('a',at(0,2.5)),{trip,mob}=encounter([p]);
    trip.kind=species;trip.duel=true;trip.paid=1;
    const rules=new ColossusCombat(true),actor=gorilla?new GorillaEncounter(()=>true,()=>{},0):new CoastalEncounter((x,z,radius)=>radius===3&&x<0,()=>true,()=>{});
    rules.cue(5,0);
    const start=140,end=start+(gorilla?G.attacks.manotazo.ticks:COAST.lengths.sweep);
    const lock=end+(['acierto','bloqueado'].includes(result)?12:20);
    rules.hit(p.id,p.location,false,start);
    if(result==='inmune')p.applyDamage=()=>false;
    const run=now=>{
      rules.observe(now,[p]);
      if(gorilla)actor.tick(trip,mob,now,5,()=>{},(x,z)=>x<0?undefined:at(x,z),rules,[p],true);
      else actor.tick(trip,mob,now,rules,[p],{currentValue:49,effectiveMax:100});
    };
    run(start);
    assert.equal(actor.activeAttack,gorilla?'manotazo':'sweep');
    if(result==='esquiva')p.location=at(0,-2.5);
    for(let now=start+2;now<=end;now+=2)run(now);
    p.location=at(0,2.5);
    assert.equal(rules.recoveryUntil,lock);
    assert.equal(actor.activeAttack,undefined);
    assert.equal(rules.incomingDamage('a',10,lock-1),12.5);
    assert.equal(rules.incomingDamage('a',10,lock),5.5);
    const before={...trip.position};
    if(result==='bloqueado')mob.dimension.getBlockFromRay=()=>({block:at(0,1,65),faceLocation:at(0,0,0)});
    for(let now=end+2;now<lock+12;now+=2){
      run(now);
      if(now<lock)assert.deepEqual(trip.position,before);
      assert.equal(actor.activeAttack,undefined);
      assert.ok(trip.position.x>=0);
    }
    assert.equal(p.hits.length,result==='esquiva'||result==='inmune'?0:1);
    if(result==='bloqueado')assert.deepEqual(trip.position,before);
    else {
      assert.ok(trip.position.x>.4,species+' elige el lado viable tras '+result);
      assert.ok(dist(trip.position,before)<=.721);
      run(lock+12);
      assert.ok(actor.activeAttack);
    }
  }
});

test('Gorila · carga y salto esquivados dejan paso lateral antes de decidir otro ataque',()=>{
  for(const [sequence,attack] of [[1,'carga'],[2,'salto']]){
    const p=new Participant('flanco',at(0,attack==='carga'?6:3)),{trip,mob}=encounter([p]);
    trip.kind='gorilla';trip.duel=true;
    const rules=new ColossusCombat(true),g=new GorillaEncounter(()=>true,()=>{},0);
    g.sequence=sequence;
    rules.cue(5,0);
    rules.hit(p.id,p.location,false,140);
    const run=now=>g.tick(trip,mob,now,5,()=>{},(x,z)=>at(x,z),rules,[p],true);
    run(140);
    assert.equal(g.activeAttack,attack);
    p.location=at(8,-3);
    const end=140+G.attacks[attack].ticks;
    for(let tick=142;tick<=end;tick+=2)run(tick);
    assert.equal(rules.recoveryUntil,end+20);
    const settled={...trip.position};
    p.location=at(settled.x,settled.z+2);
    for(let tick=end+2;tick<end+32;tick+=2){
      run(tick);
      assert.equal(g.activeAttack,undefined);
      if(tick<end+20)assert.deepEqual(trip.position,settled);
    }
    assert.ok(Math.abs(trip.position.x-settled.x)>.4);
    assert.equal(p.hits.length,0);
    run(end+32);
    assert.ok(g.activeAttack);
  }
});

test('Búho · tras vórtice recupera distancia sin contacto y puede lanzar plumas ante presión cercana',()=>{
  for(const wall of [false,true]){
    const p=new Participant('a',at(0,2)),{trip,mob,d}=encounter([p]);
    mob.triggerEvent=()=>{};
    trip.kind='golden_owl';trip.duel=true;trip.paid=5;
    const rules=new ColossusCombat(true),owl=new OwlEncounter(()=>false,()=>true,()=>{});
    rules.cue(5,0);owl.nextDive=500;owl.talonPhase=true;
    const run=now=>{
      if(now%10===0)rules.hit(p.id,p.location,false,now,trip.position);
      owl.tick(trip,mob,now,5,()=>{},rules,[p]);
    };
    run(0);assert.equal(owl.activeAttack,'vortice');
    for(let now=2;now<=78;now+=2)run(now);
    const hits=p.hits.length;
    if(wall)d.getTopmostBlock=({z})=>({y:z<-2?78:63});
    for(let now=80;now<=118;now+=2)run(now);
    assert.equal(p.hits.length,hits);
    if(wall){assert.ok(trip.position.z>=-2);return;}
    assert.ok(trip.position.z< -4&&trip.position.y>67);
    for(let now=120;now<=128;now+=2)run(now);
    assert.equal(owl.activeAttack,'andanada');
  }
});

test('Combinaciones de fase II · la persecución no hiere y cada impacto exige un ataque anunciado',()=>{
  for(const gorilla of [true,false])for(const mode of ['completa','muro','retirada','salida','sin apoyo','esquiva final']){
    const p=new Participant('archer',at(0,6.5)),players=[p],{d,mob,trip}=encounter(players);
    trip.kind=gorilla?'gorilla':'coastal_crab';trip.duel=true;trip.paid=1;
    const rules=new ColossusCombat(true),starts=[],hits=[];
    let blocked=false,now,previous;
    const g=new GorillaEncounter(()=>true,()=>{},0),crab=new CoastalEncounter(()=>blocked,()=>true,()=>{});
    const actor=gorilla?g:crab;
    p.applyDamage=()=>{hits.push([actor.activeAttack,now]);return true;};
    rules.cue(5,0);rules.hit(p.id,p.location,true,140);
    const firstEnd=140+(gorilla?G.attacks.manotazo.ticks:COAST.lengths.brine);
    for(now=140;now<=410;now+=2){
      if(now===firstEnd+2){
        if(mode==='muro')d.getBlockFromRay=()=>({block:at(0,1,65),faceLocation:at(0,0,0)});
        if(mode==='retirada')p.location=at(0,15);
        if(mode==='sin apoyo')blocked=true;
        if(mode==='salida')players.splice(0,1,new Participant('sustituto',p.location));
      }
      if(mode==='esquiva final'&&starts.length===(gorilla?4:2))p.location=at(10,-2);
      rules.observe(now,players,trip.position);
      const before={...trip.position};
      if(gorilla)g.tick(trip,mob,now,5,()=>{},(x,z)=>blocked?undefined:at(x,z),rules,players,true);
      else crab.tick(trip,mob,now,rules,players,{currentValue:49,effectiveMax:100});
      if(!actor.activeAttack&&now>firstEnd)assert.ok(dist(before,trip.position)<=.241);
      if(actor.activeAttack&&actor.activeAttack!==previous)starts.push([actor.activeAttack,now]);
      previous=actor.activeAttack;
      if(!actor.occupied&&rules.recoveryUntil>now)break;
    }
    const full=mode==='completa'||mode==='esquiva final';
    const chain=gorilla?['roca','salto','manotazo','manotazo']:['brine','sweep'];
    assert.deepEqual(starts.map(x=>x[0]),full?chain:chain.slice(0,1),trip.kind+' '+mode);
    assert.equal(actor.occupied,false);
    assert.ok(rules.recoveryUntil>now);
    assert.equal(rules.recoveryUntil-now,mode==='esquiva final'?20:12);
    const expected=chain.slice(0,mode==='completa'?chain.length:full?-1:1);
    assert.deepEqual(hits.map(x=>x[0]),expected,trip.kind+' '+mode);
    if(full){
      assert.ok(starts[1][1]>=firstEnd+8);
      assert.ok(trip.position.z>.5);
      if(gorilla){
        assert.equal(starts[2][1]-starts[1][1],G.attacks.salto.ticks+4);
        assert.equal(starts[3][1]-starts[2][1],G.attacks.manotazo.ticks+8);
      }
      for(let i=1;i<hits.length;i++)assert.ok(hits[i][1]-starts[i][1]>=18);
    }else assert.deepEqual(trip.position,at(0,0));
  }
});

test('Gorila · el contacto con un tercero no arma otro manotazo contra quien esquivó',()=>{
  const primary=new Participant('a',at(0,3.4)),other=new Participant('b',at(0,3.1));
  const players=[primary],{trip,mob}=encounter(players);
  trip.kind='gorilla';trip.duel=true;
  const actor=new GorillaEncounter(()=>true,()=>{},0),rules=new ColossusCombat(true);
  actor.sequence=2;rules.cue(5,0);
  for(let now=140;now<=248;now+=2){
    if(now===206){players.push(other);primary.location=at(8,3);}
    if(now===230)primary.location=at(0,3);
    actor.tick(trip,mob,now,5,()=>{},(x,z)=>at(x,z),rules,players,true);
    if(now===204)assert.equal(actor.activeAttack,'manotazo');
  }
  assert.deepEqual(primary.hits,[G.attacks.salto.power]);
  assert.deepEqual(other.hits,[G.attacks.manotazo.power]);
  assert.equal(actor.occupied,false);
  assert.equal(rules.recoveryUntil,260);
});

test('Búho · andanada y picado con destino fijo, cobertura comprobada y captura solo al contacto',()=>{
  for(const mode of ['contacto','paso lateral','fuera de radio','muro','retirada','salida','zona protegida','reloj']){
    const p=new Participant('arquero',at(0,13)),players=[p],{trip,mob,d}=encounter(players,at(0,0,68));
    trip.duel=true;trip.kind='golden_owl';trip.paid=5;mob.triggerEvent=()=>{};
    const combat=new ColossusCombat(true);
    let blocked=false;
    const owl=new OwlEncounter(()=>blocked,()=>true,()=>{});
    owl.nextDive=500;owl.nextFlight=500;
    const cast=[];
    let previous;
    for(let tick=0;tick<146;tick+=2){
      if(tick===62){
        if(mode==='muro')d.getBlockFromRay=()=>({block:at(0,1,69),faceLocation:at(0,0,0)});
        if(mode==='salida')players.length=0;
        if(mode==='retirada')p.location=at(0,38);
        if(mode==='zona protegida')blocked=true;
        if(mode==='reloj')trip.due=Date.now()-1;
      }
      if(tick===108&&mode==='paso lateral')p.location=at(4,13);
      if(tick===108&&mode==='fuera de radio')p.location=at(Z.talons.radius+.05,13);
      if(!players.length&&mode==='salida')p.isValid=false;
      combat.presentation.step(5,tick,false,false);
      if(tick%20===0&&tick<=60)combat.hit(p.id,p.location,true,tick,trip.position);
      combat.observe(tick,players,trip.position);
      owl.tick(trip,mob,tick,5,()=>{},combat,players);
      if(owl.activeAttack&&previous!==owl.activeAttack)cast.push([owl.activeAttack,tick]);
      previous=owl.activeAttack;
    }
    const contact=mode==='contacto'||mode==='paso lateral';
    const reaches=contact||mode==='fuera de radio';
    assert.deepEqual(cast.map(x=>x[0]),reaches?['andanada','picado']:['andanada'],mode);
    if(reaches)assert.ok(cast[1][1]>=80&&cast[1][1]<=100);
    assert.equal(p.hits.length,contact?1:0,mode);
  }
});

test('Búho · una pluma a 32 bloques resuelve el ataque una sola vez, incluso si viaja más que el clip',()=>{
  for(const wall of [false,true]){
    const p=new Participant('a',at(0,32)),{trip,mob,d}=encounter([p],at(0,0,68));
    trip.duel=true;trip.paid=5;trip.kind='golden_owl';mob.triggerEvent=()=>{};
    const owl=new OwlEncounter(()=>false,()=>true,()=>{}),combat=new ColossusCombat(true);
    const reports=[];
    const outcome=owl.attacks.outcome.bind(owl.attacks);
    owl.attacks.outcome=(name,hit)=>{reports.push([name,hit]);outcome(name,hit);};
    let tick=0;
    owl.ranged(-4);owl.ranged(-2);
    d.getBlockFromRay=(from,v,{maxDistance})=>{
      const t=(31.8-from.z)/v.z;
      if(wall&&tick>=26&&t>0&&t<=maxDistance)return {block:at(from.x+v.x*t,31.8,from.y+v.y*t),faceLocation:at(0,0,0)};
    };
    d.getEntitiesFromRay=(from,v,{maxDistance})=>{
      const t=(32-from.z)/v.z;
      return t>=0&&t<=maxDistance&&Math.abs(from.x+v.x*t)<.3?[{entity:p,distance:t}]:[];
    };
    for(;tick<=78;tick+=2){
      combat.presentation.step(5,tick,owl.occupied,false);
      owl.tick(trip,mob,tick,5,()=>{},combat,[p]);
      if(tick===60)assert.deepEqual(reports,[]);
    }
    assert.deepEqual(reports,[['andanada',!wall]]);
    assert.equal(p.hits.length,wall?0:1);
    assert.ok(combat.recoveryUntil>60);
  }
});

test('Búho · ventana al alejarse habilita solo andanada, sin adelantar el vórtice',()=>{
  for(const z of [2,8]){
    const p=new Participant('a',at(0,z)),{trip,mob}=encounter([p],at(0,0,68));
    trip.duel=true;trip.paid=5;trip.kind='golden_owl';mob.triggerEvent=()=>{};
    const owl=new OwlEncounter(()=>false,()=>true,()=>{}),combat=new ColossusCombat(true);
    owl.nextFlight=500;owl.featherOpportunity=54;owl.nextAttack=100;
    combat.hit(p.id,p.location,false,8);combat.hit(p.id,p.location,false,16);
    for(let tick=18;tick<=78;tick+=2){
      combat.presentation.step(5,tick,owl.occupied,false);
      owl.tick(trip,mob,tick,5,()=>{},combat,[p]);
      if(tick===18)assert.equal(owl.activeAttack,z===8?'andanada':undefined);
      if(z===2)assert.equal(owl.activeAttack,undefined);
    }
  }
});

test('Búho · no atraviesa un muro colocado en la vía fijada durante el picado',()=>{
  const p=new Participant('a',at(0,12)),{trip,mob,d}=encounter([p],at(0,0,68));
  trip.duel=true;trip.paid=5;trip.kind='golden_owl';mob.triggerEvent=()=>{};
  const owl=new OwlEncounter(()=>false,()=>true,()=>{}),combat=new ColossusCombat(true);
  for(let tick=0;tick<=42;tick+=2){
    if(tick===10)d.getBlockFromRay=()=>({block:at(0,8,66),faceLocation:at(0,0,0)});
    combat.presentation.step(5,tick,owl.occupied,false);
    owl.tick(trip,mob,tick,5,()=>{},combat,[p]);
    if(tick===0)assert.equal(owl.activeAttack,'picado');
  }
  assert.equal(owl.occupied,false);assert.equal(p.hits.length,0);
  assert.ok(trip.position.z<8);
});

const {monitorEncounter}=await import('../src/bedrock/ColossusAudit.js');
for(const species of ['gorilla','coastal_crab','golden_owl'])for(const pattern of ['press','orbit','retreat','archer']){
  test('Ensayo de 60 s con relevo 1→4→0 · '+species+' · '+pattern,()=>{
    const roster=Array.from({length:4},(_,i)=>new Participant('u'+i,at(0,2)));
    const players=[],{trip,mob,d}=encounter(players);
    trip.kind=species;trip.duel=true;trip.paid=5;mob.triggerEvent=()=>{};
    const combat=new ColossusCombat(true);
    const actor=species==='gorilla'?new GorillaEncounter(()=>true,()=>{},0):
      species==='coastal_crab'?new CoastalEncounter(()=>false,()=>true,()=>{}):new OwlEncounter(()=>false,()=>true,()=>{});
    const counts={},peaks={},totals={};
    for(const key of ['getPlayers','getBlockFromRay','getEntitiesFromRay','getTopmostBlock','getBlock']){
      const original=d[key];counts[key]=peaks[key]=totals[key]=0;
      d[key]=(...args)=>{counts[key]++;totals[key]++;return original(...args);};
    }
    let prev,streak=0,longest=0,actions=0,recoveries=0;
    for(let tick=0;tick<1200;tick+=2){
      for(const key of Object.keys(counts))counts[key]=0;
      const number=tick<960?1+Math.floor(tick/240):0;
      players.splice(0,players.length,...roster.slice(0,number));
      combat.presentation.step(5,tick,actor.occupied,false);
      players.forEach((p,i)=>{
        const angle=i*1.7+(pattern==='orbit'?tick*.044:0);
        const radius=pattern==='press'?2:pattern==='orbit'?3.5:pattern==='retreat'?2+tick%72*.14:7;
        p.location=at(radius*Math.sin(angle),radius*Math.cos(angle));
        if(tick%20===0)combat.hit(p.id,p.location,pattern==='archer',tick,trip.position);
      });
      combat.setParticipants(number);
      combat.observe(tick,players,trip.position);
      const prior=combat.recoveryUntil;
      monitorEncounter(undefined,()=>{
        if(species==='gorilla')actor.tick(trip,mob,tick,5,()=>{},(x,z)=>at(x,z),combat,players,true);
        else if(species==='coastal_crab')actor.tick(trip,mob,tick,combat,players,{currentValue:48,effectiveMax:100});
        else actor.tick(trip,mob,tick,5,()=>{},combat,players);
      },combat);
      if(actor.activeAttack&&prev!==actor.activeAttack){
        assert.ok(tick>=prior);
        actions++;longest=Math.max(longest,++streak);
      }
      if(combat.recoveryUntil>prior){
        assert.ok(combat.recoveryUntil-tick>=12);
        recoveries++;streak=0;
      }
      if(!number)for(const p of roster)assert.equal(combat.pressure(p.id),undefined);
      for(const key of Object.keys(counts))peaks[key]=Math.max(peaks[key],counts[key]);
      prev=actor.activeAttack;
    }
    assert.ok(actions>=3&&recoveries>=2);
    assert.ok(longest<=(species==='gorilla'?4:species==='coastal_crab'?2:1));
    assert.equal(actor.activeAttack,undefined);
    assert.deepEqual(combat.recentAttackerIds(1200),[]);
    assert.ok(peaks.getPlayers<=4&&peaks.getEntitiesFromRay<=5);
    assert.ok(peaks.getBlockFromRay<=24&&totals.getBlockFromRay<=600);
    assert.ok(peaks.getTopmostBlock<=80&&peaks.getBlock<=60);
  });
}

test('Costero en ensayo cancela el barrido al cerrar y respeta la única muda aun tras recarga',()=>{
 for(const earned of [false,true]){
   const p=new Participant('orilla',at(0,3)),rules=new ColossusCombat(true);
   const {d,mob,trip}=encounter([p]),crab=new CoastalEncounter(()=>false,()=>true,()=>{});
   trip.duel=true;
   let drops=0;
   d.spawnItem=()=>{drops++;return {setDynamicProperty(){}};};
   crab.tick(trip,mob,0,rules,[p]);
   assert.equal(crab.activeAttack,'sweep');
   if(!earned)trip.due=Date.now()-1;
   const health={currentValue:earned?1:100,effectiveMax:100};
   for(let now=2;now<=80;now+=2){
     if(crab.tick(trip,mob,now,rules,[p],health))break;
   }
   assert.equal(crab.activeAttack,undefined);
   assert.equal(trip.closing,true);
   assert.equal(drops,Number(earned));
   assert.deepEqual(p.hits,[]);
   const fresh=new CoastalEncounter(()=>false,()=>true,()=>{});
   assert.equal(fresh.tick(trip,mob,82,new ColossusCombat(true),[p],health),true);
   assert.equal(drops,Number(earned));
 }
});

// Match the encounter clock at 50% in the 0.1.160 recording. The molt and
// roar have their full durations. Accepted direct hits arrive 12 ticks apart.
function frenzyRun(species,mode,range=3){
  const p=new Participant('presa',at(0,range)),players=[p];
  const {trip,mob,d}=encounter(players);
  trip.kind=species;trip.duel=true;trip.paid=species==='coastal_crab'?0:5;
  let drops=0,reserves=0;
  d.spawnItem=()=>{drops++;return {setDynamicProperty(){}};};
  mob.triggerEvent=()=>{};
  const combat=new ColossusCombat(true),f=combat.frenzy;
  f.enabled=true;f.reserve=()=>++reserves===1;
  const actor=species==='gorilla'?new GorillaEncounter(()=>true,()=>{},0):
    species==='coastal_crab'?new CoastalEncounter(()=>false,()=>true,()=>{}):new OwlEncounter(()=>false,()=>true,()=>{});
  const cross={gorilla:336,coastal_crab:782,golden_owl:372}[species];
  const actions=[],record={};
  combat.presentation.step(4,cross-2,false,false);
  for(let tick=cross;tick<1200;tick+=2){
    combat.presentation.step(5,tick,actor.occupied,false);
    if((tick-cross)%12===0&&tick-cross<=24){
      combat.hit(p.id,p.location,false,tick,trip.position);f.hit(p.id,tick);
    }
    if(f.state==='pending'&&!roomForFrenzy(trip,trip.start+tick*50))f.cancel(tick);
    f.step(tick);
    if(combat.presentation.roaring)continue;
    if(f.state==='attack'&&mode==='cancel'&&tick>=f.since+6)f.cancel(tick);
    if(f.state==='pause'&&mode==='escape')p.location=at(0,38);
    if(f.state==='attack'&&mode==='dodge')p.location=at(f.action===1?6:-6,0);
    if(f.state==='attack'&&mode==='missing'&&f.action===2&&tick>f.since+14)d.getTopmostBlock=()=>undefined;
    combat.observe(tick,players,trip.position);
    const prev=f.state;
    monitorEncounter(undefined,()=>{
      if(species==='gorilla')actor.tick(trip,mob,tick,5,()=>{},(x,z)=>at(x,z),combat,players,true);
      else if(species==='coastal_crab')actor.tick(trip,mob,tick,combat,players,{currentValue:48,effectiveMax:100});
      else actor.tick(trip,mob,tick,5,()=>{},combat,players);
    },combat);
    if(f.state==='warning'&&prev!=='warning')p.hits.length=0;
    if(f.state==='attack'&&prev!=='attack'){
      assert.equal(f.target,p.id);
      actions.push(actor.activeAttack);
    }
    if(f.state==='warning'||f.state==='pause'){
      assert.equal(actor.activeAttack,undefined);
      assert.equal(combat.openingUntil(p.id,tick),undefined);
    }
    if(f.state==='broken'){
      assert.equal(actor.activeAttack,undefined);assert.equal(trip.position.y,64);
      assert.equal(combat.openingUntil(p.id,tick),f.since+60);
      record.broken=f.since;
    }
    if(f.state==='spent'){
      if(!record.broken)assert.equal(actor.activeAttack,undefined);
      record.spent=tick;break;
    }
  }
  return {actions,reserves,drops,hits:p.hits.length,...record};
}

for(const [species,first,second] of [['gorilla','manotazo','salto'],['coastal_crab','brine','charge'],['golden_owl','andanada','picado']]){
  test('Frenesí real · '+species+' · aviso, dos esquivas, ruptura completa con suelo',()=>{
    const result=frenzyRun(species,'dodge');
    assert.deepEqual(result.actions,[first,second]);
    assert.equal(result.drops,species==='coastal_crab'?1:0);
    assert.equal(result.reserves,1);assert.equal(result.hits,0);
    assert.ok(result.broken>0&&result.spent===result.broken+60&&result.spent<1200,JSON.stringify(result));
  });
  test('Frenesí real · '+species+' · presa inmóvil recibe contacto y pierde la ruptura',()=>{
    const result=frenzyRun(species,'stand');
    assert.deepEqual(result.actions,[first,species==='coastal_crab'?'sweep':second]);
    assert.equal(result.reserves,1);assert.ok(result.hits>=1&&result.hits<=2);
    assert.equal(result.broken,undefined);assert.ok(result.spent<1200);
  });
  for(const mode of ['cancel','escape'])test('Frenesí real · '+species+' · '+mode+' sin ataque residual',()=>{
    const result=frenzyRun(species,mode);
    assert.deepEqual(result.actions,[first]);assert.equal(result.reserves,1);
    assert.equal(result.broken,undefined);assert.ok(result.spent<1200);
    if(mode==='cancel')assert.equal(result.hits,0);
  });
}
test('Frenesí real · Gorila a media distancia arroja roca y remata solo con salto',()=>{
  assert.deepEqual(frenzyRun('gorilla','dodge',10).actions,['roca','salto']);
});
test('Frenesí real · Búho sin soporte durante el picado nunca rompe postura en el aire',()=>{
  const result=frenzyRun('golden_owl','missing');
  assert.deepEqual(result.actions,['andanada','picado']);assert.equal(result.broken,undefined);
  assert.equal(result.hits,0);assert.ok(result.spent<1200);
});

test('Costero · umbral 782 con 20 ticks de barrido pendientes, muda, rugido y 3 golpes a 12 ticks',async()=>{
 const {FrenzySession}=await import('../src/bedrock/FrenzySession.js');
 const p=new Participant('costero',at(0,3)),players=[p],{mob,trip,d}=encounter(players);
 Object.assign(trip,{kind:'coastal_crab',duel:true,frenzy:true});
 const rules=new ColossusCombat(true),session=new FrenzySession(trip,rules,746),f=rules.frenzy;
 const crab=new CoastalEncounter(()=>false,()=>true,()=>{});
 let drops=0,saved=0,roar,warning;
 const hp={currentValue:270,effectiveMax:500,setCurrentValue(n){this.currentValue=n;return true;}};
 d.id='overworld';p.dimension=d;
 d.spawnItem=()=>{drops++;return {setDynamicProperty(){}};};
 const actions=[];
 for(let tick=746;tick<=1200;tick+=2){
   if(tick===782)hp.currentValue=242;
   const stage=tick<782?4:5;
   trip.due=Date.now()+50*(1200-tick);
   rules.presentation.step(stage,tick,crab.occupied||tick<rules.recoveryUntil,tick>=1200);
   if(rules.presentation.beginning)roar=tick;
   if(roar&&tick-roar<=24&&(tick-roar)%12===0)session.hit(p.id,tick);
   session.prepare(trip,mob,hp,players,tick,()=>true,()=>saved++);
   if(rules.presentation.roaring)continue;
   const prev=f.state;
   if(prev==='attack')p.location=at(3,0);
   rules.observe(tick,players,trip.position);
   monitorEncounter(undefined,()=>crab.tick(trip,mob,tick,rules,players,hp),rules);
   if(tick===782)assert.equal(crab.activeAttack,'sweep');
   if(f.state==='warning')warning??=tick;
   if(f.state==='attack'&&prev!=='attack')actions.push(crab.activeAttack);
   if(f.state==='spent')break;
 }
 assert.deepEqual({roar,warning,drops,saved,actions,hp:hp.currentValue},
   {roar:858,warning:890,drops:1,saved:1,actions:['brine','sweep'],hp:250});
});

for(const scenario of ['natural','protected','absent','legacy','interrupted']){
  test('Búho · percha en la ruta de aterrizaje · '+scenario,()=>{
    const {d,trip,mob}=encounter([],at(0,0,68));
    mob.triggerEvent=()=>{};trip.kind='golden_owl';trip.duel=true;trip.frenzy=scenario!=='legacy';
    const bird=new OwlEncounter((x,z)=>scenario==='protected'&&z>3,()=>true,()=>{});
    const c=new ColossusCombat(true);
    bird.nextFlight=2;bird.nextAttack=200;bird.flying=true;
    let raised=scenario!=='absent';
    d.getTopmostBlock=({x,z})=>({...block(x,63,z),y:raised&&z>=4?65:63});
    for(let tick=2;tick<=54;tick+=2){
      if(tick===20&&scenario==='interrupted')raised=false;
      bird.tick(trip,mob,tick,0,()=>{},c);
      assert.equal(bird.activeAttack,undefined);
    }
    if(scenario==='interrupted'){assert.ok(mob.location.y>=67);return;}
    assert.deepEqual(mob.location,scenario==='natural'?at(0,5,66):at(0,0));
  });
  test('Gorila · árbol con copa, impulso sin contacto · '+scenario,()=>{
    const p=new Participant('selva',at(0,9)),{d,trip,mob}=encounter([p]);
    trip.kind='gorilla';trip.duel=true;trip.frenzy=scenario!=='legacy';
    const gorilla=new GorillaEncounter(()=>true,()=>{},0),c=new ColossusCombat(true);
    c.hit(p.id,p.location,false,0,trip.position);
    d.getBlock=({x,y,z})=>z===-3&&y===65?{...block(x,y,z),typeId:'minecraft:jungle_log'}:block(x,y,z);
    d.getTopmostBlock=({x,z})=>({...block(x,69,z),typeId:scenario==='absent'?'minecraft:air':'minecraft:jungle_leaves'});
    const initial=trip.position;
    for(let tick=2;tick<=18;tick+=2){
      gorilla.tick(trip,mob,tick,0,()=>{},(x,z)=>scenario==='protected'&&z>1||scenario==='interrupted'&&tick>=10&&z>1.2?undefined:at(x,z),c,[p]);
      if(tick===2&&scenario!=='natural'&&scenario!=='interrupted'){assert.equal(gorilla.spring,undefined);break;}
      if(scenario==='interrupted'&&tick===10)break;
    }
    if(scenario==='natural')assert.deepEqual(mob.location,at(0,3));
    if(scenario==='interrupted')assert.ok(dist(initial,trip.position)<1.4&&mob.location.y===64);
    assert.deepEqual(p.hits,[]);
  });
  test('Crustáceo · inmersión lateral con salida segura · '+scenario,()=>{
    const p=new Participant('costa',at(0,6)),{d,trip,mob,particles}=encounter([p],at(0,0,63.35));
    trip.kind='coastal_crab';trip.duel=true;trip.frenzy=scenario!=='legacy';
    const crab=new CoastalEncounter((x,z)=>scenario==='protected'&&Math.abs(x)>1.5,()=>true,()=>{}),c=new ColossusCombat(true);
    c.hit(p.id,p.location,false,0,trip.position);
    let depth=scenario==='absent'?2:4;
    const sea=(x,y,z)=>y<64-depth?block(x,y,z):{...block(x,y,z),isLiquid:y<64,typeId:y<64?'minecraft:water':'minecraft:air',
      above:()=>sea(x,y+1,z),below:n=>sea(x,y-n,z)};
    d.getTopmostBlock=({x,z})=>sea(x,63,z);d.getBlock=({x,y,z})=>sea(x,y,z);
    for(let tick=2;tick<=20;tick+=2){
      if(scenario==='interrupted'&&tick===10)depth=2;
      crab.tick(trip,mob,tick,c,[p]);
      if(tick===2&&scenario!=='natural'&&scenario!=='interrupted'){assert.equal(crab.submerged,undefined);break;}
      if(scenario==='interrupted'&&tick===10)break;
      if(tick===10)assert.ok(mob.location.y<62&&trip.position.y===63.35);
    }
    if(scenario==='natural'){
      assert.equal(Math.abs(mob.location.x),3);
      assert.ok(particles.some(a=>a.id==='minecraft:basic_bubble_particle'));
    }
    if(scenario==='interrupted'||scenario==='natural')assert.deepEqual(mob.location,trip.position);
    assert.deepEqual(p.hits,[]);
  });
}

for(const species of ['gorilla','coastal_crab']){
  test(species+' · fase I mantiene la presa avisada al cruzarse el arquero',()=>{
    const prey=new Participant('presa',at(0,species==='gorilla'?2:.65)),archer=new Participant('arquero',at(0,7));
    const players=[archer,prey],{trip,mob}=encounter(players);
    Object.assign(trip,{kind:species,duel:true,frenzy:true,frenzyCycles:0});
    const c=new ColossusCombat(true),f=c.frenzy;
    const actor=species==='gorilla'?new GorillaEncounter(()=>true,()=>{},0):new CoastalEncounter(()=>false,()=>true,()=>{});
    f.enabled=f.repeat=true;
    for(const now of [0,8,16]){c.hit(prey.id,prey.location,false,now);f.hit(prey.id,now,false);}
    const actions=[];
    for(let tick=16;tick<300;tick+=2){
      c.presentation.step(1,tick,actor.occupied||f.active,false);
      f.step(tick);c.trackGroup(trip,players,tick);
      if(f.state==='warning'){archer.location=at(0,.4);c.hit(archer.id,archer.location,true,tick);}
      const before=f.state;
      monitorEncounter(undefined,()=>{
        if(species==='gorilla')actor.tick(trip,mob,tick,1,()=>{},(x,z)=>at(x,z),c,players,false);
        else actor.tick(trip,mob,tick,c,players,{currentValue:90,effectiveMax:100});
      },c);
      if(f.state==='attack'&&before!=='attack'){
        assert.equal(f.target,prey.id);actions.push(actor.activeAttack);
      }
      if(f.state==='spent'||f.state==='broken')break;
    }
    assert.equal(c.enraged,false);
    assert.equal(actions.length,2);
  });
}

const {canStartLandContact}=await import('../src/bedrock/ColossusReach.js');
const {ColossusAbilities}=await import('../src/bedrock/ColossusAbilities.js');
for(const cent of [false,true])test('El temporizador no autoriza un golpe sin contacto posible · '+(cent?'mordida':'pisotón'),()=>{
  const players=[],{d}=encounter(players),base=at(0,cent?5.4:0),tip=at(0,cent?6.6:1);
  const eligible=p=>!p.protected;
  const ready=focus=>canStartLandContact(d,base,tip,cent,eligible,focus);
  assert.equal(ready(),false);
  const p=new Participant('en el borde',at(0,cent?8.71:6.01));
  players.push(p);assert.equal(ready(),false);
  p.location.z-=.1;assert.equal(ready(),true);
  p.protected=true;assert.equal(ready(),false);
  p.protected=false;p.getGameMode=()=> 'spectator';assert.equal(ready(),false);
  p.getGameMode=()=> 'survival';p.getComponent=()=>({currentValue:0});assert.equal(ready(),false);
  p.getComponent=()=>({currentValue:20});
  d.getBlockFromRay=from=>({block:from,faceLocation:at(0,0,0)});
  assert.equal(ready(),false);
  d.getBlockFromRay=()=>undefined;
  players.push(new Participant('relevo',at(0,tip.z)));
  p.location.z+=20;assert.equal(ready(p),false);assert.equal(ready(),true);
});
for(const kind of ['geode_colossus','astral_centipede'])test('Las huellas no activan un ataque tras retirada o cobertura · '+kind,()=>{
  const p=new Participant('huella',at(0,10)),players=[p],{d,mob,trip}=encounter(players);
  trip.kind=kind;
  const rules=new ColossusAbilities(0,0),ok=()=>true;
  rules.noteHit(p.id,true,498);rules.observe(trip,mob,2,500,ok);
  players.length=0;
  assert.equal(rules.choose(trip,mob,502,ok,()=>64),undefined);
  players.push(p);d.getBlockFromRay=from=>({block:from,faceLocation:at(0,0,0)});
  assert.equal(rules.choose(trip,mob,504,ok,()=>64),undefined);
  d.getBlockFromRay=()=>undefined;
  assert.ok(rules.choose(trip,mob,506,ok,()=>64));
});
for(const kind of ['golden_owl','gorilla','coastal_crab'])test('Sin jugadores, fuera de alcance, muertos o tras un muro · '+kind,()=>{
  for(const phase of [0,5])for(const mode of ['none','dead','wall','far']){
    const p=new Participant('test',at(0,mode==='far'?65:3)),players=mode==='none'?[]:[p];
    const {mob,trip,d}=encounter(players);
    mob.triggerEvent=()=>{};trip.kind=kind;trip.duel=true;trip.frenzy=true;trip.paid=5;
    const combat=new ColossusCombat(true);combat.cue(phase,0);
    if(mode==='dead')p.getComponent=()=>({currentValue:0});
    if(mode==='wall')d.getBlockFromRay=from=>({block:from,faceLocation:at(0,0,0)});
    const actor=kind==='golden_owl'?new OwlEncounter(()=>false,()=>true,()=>{}):
      kind==='gorilla'?new GorillaEncounter(()=>true,()=>{},0):new CoastalEncounter(()=>false,()=>true,()=>{});
    for(let now=140;now<=260;now+=2){
      if(now%20===0&&players.length)combat.hit(p.id,p.location,true,now,trip.position);
      if(kind==='golden_owl')actor.tick(trip,mob,now,phase,()=>{},combat,players);
      else if(kind==='gorilla')actor.tick(trip,mob,now,phase,()=>{},(x,z)=>at(x,z),combat,players,phase===5);
      else actor.tick(trip,mob,now,combat,players,{currentValue:phase?48:100,effectiveMax:100});
      assert.equal(actor.activeAttack,undefined,mode+' '+phase+' '+now);
    }
    assert.deepEqual(p.hits,[]);
  }
});
test('Búho · la presa se retira antes del segundo aviso y no se redirige el picado al relevo',()=>{
  const p=new Participant('relevo',at(0,7)),{mob,trip}=encounter([p]);
  const owl=new OwlEncounter(()=>false,()=>true,()=>{}),combat=new ColossusCombat(true);
  mob.triggerEvent=()=>{};trip.kind='golden_owl';trip.duel=true;combat.cue(5,0);
  owl.followDive={id:'retirado',expires:150};
  owl.tick(trip,mob,140,5,()=>{},combat,[p]);
  assert.equal(owl.activeAttack,undefined);assert.equal(owl.followDive,undefined);
});
test('Gorila · fuera del manotazo, un jugador que se acerca solo habilita un ataque de mayor alcance',()=>{
  const p=new Participant('cruce',at(-3,2.2)),combat=new ColossusCombat();
  const {mob,trip}=encounter([p]),gorilla=new GorillaEncounter(()=>true,()=>{},0);
  for(let age=-8;age<=0;age+=2){
    p.location=at(-3+.2*age,2.2);combat.observe(140+age,[p]);
  }
  gorilla.tick(trip,mob,140,0,()=>{},(x,z)=>at(x,z),combat);
  assert.equal(gorilla.activeAttack,'carga');
});
