import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {MOLT_HOOK as C,hookDistance,hookDestination,hookExtension,hookPull,hookReach,hookTiming,hookPace,tetherPose} from '../src/equipment/MoltHook.js';

const origin={x:0,y:0,z:0};

test('Gancho R4: cuerda ausente en reposo y recogida, un solo lanzamiento y anclaje completo durante la tracción',()=>{
  const samples=Array.from({length:C.end+1},(_,t)=>hookExtension(t));
  assert.ok(samples.every(n=>Number.isFinite(n)&&n>=0&&n<=1));
  assert.ok(samples.slice(0,C.fire+1).every(n=>n===0));
  assert.ok(samples.slice(C.latch,C.retrieve+1).every(n=>n===1));
  assert.ok(samples.slice(C.seated).every(n=>n===0));
  assert.equal(samples.filter((v,i)=>v>0&&samples[i-1]===0).length,1);
  for(let t=C.fire+1;t<=C.latch;t++)assert.ok(samples[t]>samples[t-1]);
  for(let t=C.retrieve+1;t<=C.seated;t++)assert.ok(samples[t]<samples[t-1]);
});

test('Gancho R4: el extremo permanece en la cara tocada mientras gira la cámara o se acerca la muñeca',()=>{
  const anchor={x:-2.7,y:71.8,z:11.1};
  for(const wrist of [{x:0,y:65.4,z:-.8},{x:-2.7,y:65.4,z:11.1},{x:-1.7,y:74.8,z:11.1}]){
    const {position,length,yaw,pitch}=tetherPose(wrist,anchor,1);
    assert.ok(Math.abs(hookDistance(position,anchor)-C.headOutside)<1e-8);
    assert.ok(Math.abs(hookDistance(wrist,anchor)-length-C.headOutside)<1e-8);
    const radians=Math.PI/180;
    const dir={x:-Math.sin(yaw*radians)*Math.cos(pitch*radians),y:-Math.sin(pitch*radians),z:Math.cos(yaw*radians)*Math.cos(pitch*radians)};
    const start={x:position.x-dir.x*length,y:position.y-dir.y*length,z:position.z-dir.z*length};
    assert.ok(hookDistance(wrist,start)<1e-7);
    const half=tetherPose(wrist,anchor,.5);
    assert.ok(Math.abs(half.length-length/2)<1e-8);
  }
  assert.equal(tetherPose(origin,origin,1),undefined);
  assert.equal(tetherPose(origin,anchor,0),undefined);
});

test('Gancho R4: salida frente a muro o por debajo del techo, sin perseguir el interior del bloque',()=>{
  const hit={x:8,y:65.5,z:4.6};
  const wall=hookDestination(hit,{x:-1,y:0,z:0});
  assert.ok(!wall.lip&&wall.end.x<hit.x-.70);
  const ceiling=hookDestination(hit,{x:0,y:-1,z:0});
  assert.ok(!ceiling.lip&&ceiling.end.y<=hit.y-2);
  assert.deepEqual(hookPull(wall.end,origin,wall,false,false),{clearedLip:false,clearedUnder:false});
});

test('Gancho R4: la trayectoria de una cornisa alza los pies antes de cruzar y alcanza el saliente con impulsos acotados',()=>{
  const face={x:4.5,y:2.03,z:0},normal={x:-1,y:0,z:0},top={x:5,y:2.5,z:0};
  const dest=hookDestination(face,normal,top);
  assert.ok(dest.lip.x<face.x&&dest.lip.y>top.y);
  let at={...origin},v={...origin},over=false,crossed=false;
  for(let t=C.pull;t<C.stopPull;t++){
    const result=hookPull(at,v,dest,over,at.y<=0);
    over=result.clearedLip;
    const impulse=result.impulse;
    if(!impulse)break;
    assert.ok(Math.hypot(impulse.x,impulse.z)<=.338);
    assert.ok(Math.abs(impulse.y)<=.338);
    v={x:v.x*.91+impulse.x,y:(v.y+impulse.y-.08)*.98,z:v.z*.91+impulse.z};
    at={x:at.x+v.x,y:Math.max(at.y+v.y,at.x>=face.x?top.y:0),z:at.z+v.z};
    if(at.x>face.x-.30&&!crossed){assert.ok(at.y>top.y);crossed=true;}
  }
  assert.ok(crossed&&over);
  assert.ok(Math.hypot(at.x-top.x,at.z-top.z)<.45);
});


test('Todos los alcances y carretes completan una tracción frontal y una ascensión vertical con gravedad y arrastre',()=>{
  for(const reachRank of [0,1,2])for(const reelRank of [0,1,2])for(const vertical of [false,true]){
    const range=hookReach(reachRank),timing=hookTiming(reelRank);
    const dest={end:vertical?{x:0,y:range-.42,z:0}:{x:range-.77,y:0,z:0}};
    let at={...origin},v={...origin},arrival=false;
    const pace=hookPace(at,dest,timing);
    for(let age=timing.pull;age<timing.stopPull;age++){
      const {impulse}=hookPull(at,v,dest,false,at.y<=0,pace);
      if(!impulse){arrival=true;break;}
      v={x:(v.x+impulse.x)*.91,y:(v.y+impulse.y-.08)*.98,z:0};
      at={x:at.x+v.x,y:Math.max(0,at.y+v.y),z:0};
    }
    assert.ok(arrival,JSON.stringify({range,reelRank,vertical,at,dest}));
  }
});
test('Cara inferior: despeja el borde por fuera antes de elevar la cabeza y aterriza arriba',()=>{
  const hit={x:5.5,y:5,z:.5},top={x:5.5,y:6,z:.5},edge={x:4.37,y:3,z:.5};
  const dest=hookDestination(hit,{x:0,y:-1,z:0},top,edge);
  let at={x:5.5,y:0,z:.5},v={...origin},lip=false,under=false,reached=false;
  const timing=hookTiming(2),pace=hookPace(at,dest,timing);
  for(let age=timing.pull;age<timing.stopPull;age++){
    const motion=hookPull(at,v,dest,lip,at.y<=0,pace,under);under=motion.clearedUnder;lip=motion.clearedLip;
    if(!motion.impulse){reached=true;break;}
    const a=motion.impulse;
    v={x:(v.x+a.x)*.91,y:(v.y+a.y-.08)*.98,z:(v.z+a.z)*.91};
    at={x:at.x+v.x,y:at.y+v.y,z:at.z+v.z};
    const touchesXZ=at.x+.3>5&&at.x-.3<6;
    assert.ok(!touchesXZ||at.y+1.8<=5||at.y>=6,JSON.stringify(at));
  }
  assert.ok(reached&&lip&&under);
});


test('Tres ciclos: brazo y carrete usan la misma duración que el script, y la fibra renderiza todo el alcance II',()=>{
  const read=path=>JSON.parse(readFileSync(path,'utf8'));
  const anim=read('resource_packs/animations/molt_hook.animation.json').animations;
  const script=read('resource_packs/attachables/molt_hook.json')['minecraft:attachable'].description.scripts.pre_animation.join(' ');
  const tip=read('behavior_packs/entities/molt_hook_tip.json')['minecraft:entity'].description;
  const bounds=read('resource_packs/models/entity/molt_hook_tip.geo.json')['minecraft:geometry'][0].description;
  assert.ok(tip.properties['warland_venue:fiber_length'].range[1]>=hookReach(2)+2);
  assert.ok(bounds.visible_bounds_width/2>hookReach(2)&&bounds.visible_bounds_height/2>hookReach(2));
  for(const rank of [0,1,2]){
    const suffix=rank?'_'+rank:'',clip=anim['animation.warland_venue.molt_hook.cast'+suffix];
    const timing=hookTiming(rank);
    assert.equal(clip.animation_length,timing.end/20);
    assert.ok(clip.timeline['0.0'].includes('v.venue_molt_hook_rank = '+rank+';'));
    assert.ok(script.includes("q.cooldown_time_remaining('warland_venue:molt_hook_reel"+suffix+"')"));
    assert.equal(hookExtension(timing.latch,timing),1);
    assert.equal(hookExtension(timing.seated,timing),0);
  }
});
