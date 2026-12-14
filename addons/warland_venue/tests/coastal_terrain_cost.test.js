import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import test from 'node:test';

const engine='data:text/javascript,'+encodeURIComponent(`
  export class Player {}
  export class ItemStack {}
  export const system={}, EntityDamageCause={contact:'contact'};
  export const GameMode={Survival:'survival',Adventure:'adventure'};
  export const EquipmentSlot={Offhand:'offhand',Mainhand:'mainhand'};
`);
registerHooks({resolve(name,context,next){return name==='@minecraft/server'?{url:engine,shortCircuit:true}:next(name,context);}});
const {Player}=await import('@minecraft/server');
const {CoastalEncounter}=await import('../src/bedrock/CoastalCrab.js');
const {ColossusCombat}=await import('../src/core/ColossusCombat.js');

const at=(x,y,z)=>({x,y,z});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function terrain({origin=at(.37,64,.42),pursue=false,shelf=false}={}){
  const metrics={chunk:0,top:0,block:0,inventory:0,sin:0,cos:0};
  const properties=new Map(),frames=[];
  const obstacles={active:false};
  const unloaded=new Set();
  const p=Object.assign(new Player(),{
    id:'arquero',isValid:true,location:at(14,65,3),getGameMode:()=> 'survival',
    getHeadLocation(){return {...this.location,y:this.location.y+1.62};},
    getComponent:()=>({currentValue:20,effectiveMax:20}),hits:[],
    applyDamage(amount){this.hits.push(amount);return true;},applyKnockback(){}
  });
  const ground=x=>shelf&&x>=3?64:63;
  const block=(x,y,z)=>{
    const obstruction=obstacles.active&&x>=0&&x<=2&&Math.abs(z)<=1&&y>=64&&y<=66;
    const solid=y<=ground(x)||obstruction;
    return {x,y,z,isAir:!solid,isLiquid:false,typeId:solid?'minecraft:sand':'minecraft:air',
      getComponent(){metrics.inventory++;},
      above:()=>block(x,y+1,z),below:(n=1)=>block(x,y-n,z)};
  };
  const d={
    getTopmostBlock({x,z}){metrics.top++;return block(x,ground(x),z);},
    getBlock({x,y,z}){metrics.block++;return block(x,y,z);},
    isChunkLoaded({x,z}){metrics.chunk++;return !unloaded.has(Math.floor(x/16)+','+Math.floor(z/16));},
    getBlockFromRay(){},spawnParticle(){},playSound(){},
    getPlayers({location,maxDistance}){return pursue&&distance(p.location,location)<=maxDistance?[p]:[];}
  };
  const mob={dimension:d,location:origin,
    getProperty:key=>properties.get(key),setProperty:(key,value)=>properties.set(key,value),
    setRotation(){},teleport(point){this.location=point;},clearVelocity(){},
    getComponent:()=>({currentValue:100,effectiveMax:100})};
  const journey={origin,position:origin,token:'prueba',start:Date.now(),due:Date.now()+60_000,
    distance:96,dx:0,dz:1,paid:0,phase:'walk'};
  const coastal=new CoastalEncounter(()=>false,()=>true,()=>{});
  const combat=new ColossusCombat();
  const step=now=>{
    if(pursue&&now%16===0)combat.hit(p.id,p.location,true,now,journey.position);
    if(pursue)combat.observe(now,[p]);
    coastal.tick(journey,mob,now,pursue?combat:undefined,pursue?[p]:undefined);
    frames.push([journey.position,journey.dx,journey.dz,[...properties]]);
  };
  return {step,journey,obstacles,unloaded,metrics,frames,p};
}

function sample(fixture,ticks){
  const {metrics}=fixture,sin=Math.sin,cos=Math.cos;
  Math.sin=value=>{metrics.sin++;return sin(value);};
  Math.cos=value=>{metrics.cos++;return cos(value);};
  try{for(const tick of ticks)fixture.step(tick);}
  finally{Math.sin=sin;Math.cos=cos;}
}

test('Costa · coste de terreno durante la patrulla y la persecución',()=>{
  const ticks=Array.from({length:101},(_,i)=>2*i);
  const walk=terrain({shelf:true});
  const chase=terrain({origin:at(.37,64,2.42),pursue:true,shelf:true});
  const detour=terrain({origin:at(-1.15,64,.42),pursue:true,shelf:true});
  detour.obstacles.active=true;
  for(const [name,fixture] of [['patrulla',walk],['persecución',chase],['rodeo',detour]]){
    sample(fixture,ticks);
    if(process.env.VENUE_COAST_METRICS)console.log(name,fixture.metrics,
      createHash('sha256').update(JSON.stringify([fixture.frames,fixture.p.hits])).digest('hex'));
  }
  assert.ok(distance(walk.journey.position,walk.journey.origin)>1);
  assert.ok(walk.metrics.chunk<=4*ticks.length,'La patrulla comprueba sectores, en vez de repetir la consulta por cada columna');
  assert.ok(chase.journey.position.x>3);
  assert.ok(detour.journey.position.x>3);
});

test('Costa · en el siguiente muestreo vuelve a comprobar un paso que estaba bloqueado',()=>{
  const fixture=terrain({pursue:true});
  fixture.obstacles.active=true;
  fixture.step(0);
  assert.deepEqual(fixture.journey.position,fixture.journey.origin);
  fixture.obstacles.active=false;
  fixture.step(4);
  assert.ok(fixture.journey.position.x>fixture.journey.origin.x);
});

test('Costa · distingue el límite de un sector negativo y vuelve a comprobarlo al cargar',()=>{
  const fixture=terrain({origin:at(-.42,64,15.75),pursue:true});
  fixture.unloaded.add('-1,0');
  fixture.step(0);
  assert.deepEqual(fixture.journey.position,fixture.journey.origin);
  fixture.unloaded.clear();
  fixture.step(4);
  assert.ok(fixture.journey.position.x>fixture.journey.origin.x);
});

function bankScenario(mode,depth=4){
  const diag=mode==='diagonal',combat=mode==='combate'?new ColossusCombat(true):undefined,waterTop=62;
  const base=(x,z)=>diag?x+z>=0:x>=0;
  const shelf=(x,z)=>{
    if(!base(x,z))return waterTop;
    if(mode==='wall'||mode==='detour'&&x===0&&Math.abs(z)<=2)return 66;
    return 63;
  };
  const block=(x,y,z)=>{
    const chest=mode==='container'&&x===0&&y===shelf(x,z);
    const sea=!base(x,z)&&y>waterTop-depth&&y<=waterTop;
    const solid=y<=shelf(x,z)&&!sea;
    return {x,y,z,isAir:!solid&&!sea,isLiquid:sea,
      typeId:'minecraft:'+(chest?'chest':sea?'water':solid?combat?'stone':'sand':'air'),
      above:()=>block(x,y+1,z),below:(n=1)=>block(x,y-n,z),
      getComponent:key=>chest&&key==='minecraft:inventory'?{}:undefined};
  };
  const sounds=[],frames=[],props=new Map();
  const target=Object.assign(new Player(),{
    id:'agresor',isValid:true,location:at(14,64,4.5),getGameMode:()=> 'survival',
    getHeadLocation(){return {...this.location,y:this.location.y+1.62};},
    getComponent:()=>({currentValue:20,effectiveMax:20}),applyDamage(){return true;},applyKnockback(){}
  });
  let tick=0;
  const dimension={
    getBlock:({x,y,z})=>block(Math.floor(x),Math.floor(y),Math.floor(z)),getTopmostBlock:({x,z})=>block(x,shelf(x,z),z),
    getPlayers:({location,maxDistance})=>combat&&distance(target.location,location)<=maxDistance?[target]:[],getBlockFromRay(){},isChunkLoaded:()=>true,spawnParticle(){},
    playSound:(id,p)=>sounds.push({id,p,tick}),
  };
  const origin=at(-3.5,62.35,diag?-3.5:.5);
  const mob={location:origin,dimension,getProperty:key=>props.get(key),setProperty:(k,v)=>props.set(k,v),
    teleport:p=>{mob.location=p;},clearVelocity(){},setRotation(){},getComponent:()=>({currentValue:100,effectiveMax:100})};
  const t={kind:'coastal_crab',duel:true,position:origin,origin,phase:'walk',dx:diag?Math.SQRT1_2:1,dz:diag?Math.SQRT1_2:0,
    paid:0,due:Date.now()+60000,start:Date.now(),distance:96};
  if(combat){t.dx=Math.cos(.22);t.dz=Math.sin(.22);}
  const excluded=(x,z,r)=>mode==='protected'&&x+r>1||mode==='locked'&&(x!==origin.x||z!==origin.z);
  const actor=new CoastalEncounter(excluded,()=>true,()=>{});
  for(;tick<=480;tick+=2){
    const before=t.position;
    if(mode==='locked')mob.location={...before,y:before.y-.04};
    if(combat){
      if(tick%16===0)combat.hit(target.id,target.location,true,tick,t.position);
      combat.observe(tick,[target]);
    }
    actor.tick(t,mob,tick,combat,combat?[target]:[]);
    const p=t.position;
    if(mode==='locked')assert.equal(mob.location.y,p.y,'sin hundimiento durante el reposo');
    if(combat&&actor.activeAttack)break;
    assert.ok(Math.hypot(p.x-before.x,p.z-before.z)<=(combat?.25:.08),'paso sin saltos en XZ');
    assert.ok(p.y-before.y<=.260001,'ascenso suave en la orilla: '+(p.y-before.y));
    frames.push({...p,pose:props.get('warland_venue:coast_pose')});
    if(mode==='detour'&&p.x>=-1&&p.x<2)assert.ok(Math.abs(p.z)>3,'evita el muro con el cuerpo');
  }
  return {frames,sounds,base};
}
for(const mode of ['recta','diagonal','detour','wall','container','protected','combate'])test('Costa · cambio de superficie · '+mode,()=>{
  const {frames,sounds,base}=bankScenario(mode);
  if(process.env.VENUE_COAST_METRICS)console.log(mode,frames.filter((_,i)=>i%20===0).map(f=>[f.x,f.y,f.z].map(v=>v.toFixed(1)).join(',')),sounds.length);
  if(['recta','diagonal','detour','combate'].includes(mode)){
    assert.ok(frames.some(p=>base(p.x,p.z)&&p.y>63.75),'llega a la playa');
    assert.ok(sounds.some(s=>s.id.endsWith('pisada')));
  }else{
    assert.ok(frames.every(p=>p.x<0&&p.y<63.5));
    assert.ok(frames.some(p=>Math.abs(p.z)>2),'desvío lateral');
    assert.equal(sounds.some(s=>s.id.endsWith('pisada')),false);
  }
  assert.ok(sounds.some(s=>s.id.endsWith('nado_breve')));
  for(const [i,s] of sounds.entries()){
    const prev=frames[s.tick/2-1];
    assert.ok(prev&&Math.hypot(s.p.x-prev.x,s.p.z-prev.z)>.001,'solo si avanza');
    if(i)assert.ok(s.tick-sounds[i-1].tick>=12,'sin repetición rápida');
  }
});
test('Costa · el Crustáceo completamente encerrado no genera bucle de pisadas',()=>{
  const {frames,sounds}=bankScenario('locked');
  assert.ok(frames.every(f=>f.x===-3.5&&f.z===.5));assert.deepEqual(sounds,[]);
});
