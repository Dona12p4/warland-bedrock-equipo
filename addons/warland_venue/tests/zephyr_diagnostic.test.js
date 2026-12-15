import test from 'node:test';
import assert from 'node:assert/strict';
import {ZEPHYR} from '../src/config/Zephyr.js';
import {brakeImpulse,glideImpulse,glideSupport,parseZephyrDiagnostic} from '../src/core/ZephyrGlide.js';

const casos=[[{x:.36,y:-.06,z:0},{x:1,y:0,z:0},0,2],[{x:.2,y:.1,z:.1},{x:.6,y:-.5,z:.2},1,1],[{x:.4,y:-.3,z:-.1},{x:.7,y:.4,z:.3},2,.5]];
test('Céfiro · el modo clásico conserva la salida vertical anterior',()=>{
  for(const [v,l,r,h] of casos){
    assert.deepEqual(glideImpulse(v,l,r,h,false,undefined,false,false),glideImpulse(v,l,r,h));
    const prev={x:.01,y:.02,z:0};
    assert.deepEqual(glideImpulse(v,l,r,h,false,prev,false,false),glideImpulse(v,l,r,h,false,prev));
    assert.notEqual(glideImpulse(v,l,r,h).y,0);
  }
});
test('Céfiro · el modo normal solo da impulso horizontal e idéntico al clásico en x y z',()=>{
  for(const [v,l,r,h] of casos)for(const launching of [false,true])for(const prev of [undefined,{x:.01,y:.02,z:0}]){
    const a=glideImpulse(v,l,r,h,launching,prev),b=glideImpulse(v,l,r,h,launching,prev,false,true);
    assert.equal(b.x,a.x);assert.equal(b.z,a.z);assert.equal(b.y,0);
    assert.equal(glideImpulse(v,l,r,h,launching,prev,true,true).y,0);
  }
});
test('Céfiro · glideSupport: caída lenta abierta, sin ella al plegar, impulsar, aterrizar o picar',()=>{
  const base={open:true,launching:false,lookY:0,onGround:false};
  assert.equal(glideSupport(base),'slow');
  assert.equal(glideSupport({...base,lookY:.8}),'slow');
  assert.equal(glideSupport({...base,lookY:-.69}),'slow');
  assert.equal(glideSupport({...base,open:false}),'none');
  assert.equal(glideSupport({...base,launching:true}),'none');
  assert.equal(glideSupport({...base,onGround:true}),'none');
  assert.equal(glideSupport({...base,lookY:-.71}),'none');
  assert.equal(glideSupport({...base,lookY:-1}),'none');
});
test('Céfiro diagnóstico · sin_vertical o un valor desconocido equivale a normal, sin_pose y clasico se aceptan',()=>{
  for(const raw of [undefined,null,5,{},'',' sin_pose','SIN_POSE','basura','sin_vertical'])assert.equal(parseZephyrDiagnostic(raw),'normal');
  assert.equal(parseZephyrDiagnostic('sin_pose'),'sin_pose');assert.equal(parseZephyrDiagnostic('clasico'),'clasico');
});
test('Céfiro · brakeImpulse: un solo freno hasta la velocidad objetivo, con enfriamiento y sin apoyo no hay freno',()=>{
  const base={support:'slow',vy:-.5,tick:100,lastBrake:-100};
  assert.equal(brakeImpulse(base),ZEPHYR.brakeTarget+.5);
  assert.equal(brakeImpulse({...base,vy:-.16}),0);
  assert.equal(brakeImpulse({...base,vy:-.1}),0);
  assert.equal(brakeImpulse({...base,vy:.2}),0);
  assert.ok(brakeImpulse({...base,vy:-.17})>0);
  assert.equal(brakeImpulse({...base,vy:-9}),ZEPHYR.brakeMax);
  assert.equal(brakeImpulse({...base,support:'none'}),0);
  assert.equal(brakeImpulse({...base,lastBrake:100-ZEPHYR.brakeCooldownTicks+1}),0);
  assert.ok(brakeImpulse({...base,lastBrake:100-ZEPHYR.brakeCooldownTicks})>0);
});
test('Céfiro · el umbral de picado es -0.70: -0.69 mantiene caída lenta y -0.71 la suspende',()=>{
  assert.equal(ZEPHYR.diveLook,-.7);
  const base={open:true,launching:false,lookY:-.69,onGround:false};
  assert.equal(glideSupport(base),'slow');assert.equal(glideSupport({...base,lookY:-.71}),'none');
  // En picado o durante el impulso (launching) no hay freno porque glideSupport ya es 'none'.
  assert.equal(brakeImpulse({support:glideSupport({...base,lookY:-.71}),vy:-1,tick:50,lastBrake:-100}),0);
  assert.equal(brakeImpulse({support:glideSupport({...base,launching:true}),vy:-1,tick:50,lastBrake:-100}),0);
});

