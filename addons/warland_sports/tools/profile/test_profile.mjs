import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createProfiler} from './helper.mjs';
import {instrument} from './instrument.mjs';

const source = `
const trace=[]; let thrown;
const marker={identity:'error'};
const receiver={value:7,get getEntities(){trace.push('getter');return function(arg){trace.push(['call',this.value,arg]);return [this.value];}}};
function target(){trace.push('target');return receiver;}
function arg(){trace.push('arg');return 9;}
const result=target().getEntities(arg());
let absent; const skipped=absent?.getPlayers(arg()).length;
const nullable={};const skippedMethod=nullable.getDynamicProperty?.(arg());
try { ({setDynamicProperty(){trace.push('throws');throw marker;}}).setDynamicProperty('key',3); }catch(e){thrown=e;}
const callbacks=[];const system={runInterval(cb,n){trace.push(['register',n]);callbacks.push(cb);}};
system.runInterval(function(value){trace.push(['callback',this.value,value]);return this.value;},5);
const callbackValue=callbacks[0].call(receiver,11);
globalThis.result={trace,result,skipped,skippedMethod,sameError:thrown===marker,callbackValue};
`;
const plain={};vm.runInNewContext(source,plain);
for(const enabled of [false,true]) {
  const ctx={};vm.runInNewContext(instrument(source,'test.js',{initialEnabled:enabled}).code,ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.result)),JSON.parse(JSON.stringify(plain.result)));
  assert.equal(ctx.__warlandProfileV1.snapshot().enabled,enabled);
  if(enabled) {
    const rows=ctx.__warlandProfileV1.snapshot().rows;
    assert.ok(rows.some(r=>r.label.includes('getEntities')&&r.calls===1&&r.returnedItems===1));
    assert.ok(rows.some(r=>r.label.includes('setDynamicProperty')&&r.errors===1));
    assert.ok(rows.some(r=>r.label.includes('interval')&&r.calls===1));
  } else assert.equal(ctx.__warlandProfileV1.snapshot().rows.length,0);
}
let calls=0;const error={};
const profiler=createProfiler({enabled:true,clock(){throw Error('clock unavailable');}});
assert.equal(profiler.call('x',()=>{calls++;return 42;}),42);
assert.equal(calls,1);
assert.throws(()=>profiler.call('x',()=>{throw error;}),e=>e===error);
const bounded=createProfiler({enabled:true,maxLabels:2});
for(let i=0;i<10;i++)bounded.call('site'+i,()=>undefined);
assert.equal(bounded.snapshot().rows.length,2);
assert.equal(bounded.snapshot().droppedLabels,8);
const failing=createProfiler({enabled:true,beforeRecord(){throw Error('counter failed');}});
assert.equal(failing.call('x',()=>17),17);
assert.throws(()=>failing.call('x',()=>{throw error;}),e=>e===error);
const helperText=createProfiler.toString();
const transformed=instrument('JSON.parse("{}")','sample.js');
assert.equal(transformed.code.split(helperText).length-1,1,'el bootstrap no debe instrumentarse a sí mismo');
assert.throws(()=>instrument(transformed.code,'sample.js'),/instrumentado/);
assert.equal(instrument(source,'test.js').skippedOptional,2,'cadenas opcionales se conservan sin contarlas como API invocada');
const suspendingSource=`
const trace=[];
const receiver={getEntities(value){trace.push(['call',value]);return [value];}};
async function work(){
  receiver.getEntities(await Promise.resolve('argument'));
  (await Promise.resolve(receiver)).getEntities('receiver');
  const nested=receiver.getEntities(async()=>await Promise.resolve('nested'));
  trace.push(await nested[0]());
  function* generator(){return receiver.getEntities(yield 'pause');}
  const iterator=generator();trace.push(iterator.next());trace.push(iterator.next('resume'));
  function* receiverGenerator(){return (yield 'receiver pause').getPlayers('receiver resume');}
  const byReceiver=receiverGenerator();trace.push(byReceiver.next());
  trace.push(byReceiver.next({getPlayers(value){trace.push(value);return [value];}}));
  const nestedGenerator=receiver.getEntities(function*(){yield 'nested generator';});
  trace.push(nestedGenerator[0]().next());
  return trace;
}
work();`;
const expectedSuspensions=JSON.stringify(await vm.runInNewContext(suspendingSource,{}));
for(const enabled of [false,true]){
  const result=instrument(suspendingSource,'suspending.js',{initialEnabled:enabled});
  assert.equal(result.skippedSuspension,4,'await/yield en contexto de llamada deben excluirse explícitamente');
  assert.equal(result.sites,2,'await/yield dentro de función anidada no excluye la llamada exterior');
  const actual=await vm.runInNewContext(result.code,{});
  assert.equal(JSON.stringify(actual),expectedSuspensions,'suspensiones conservan resultados y orden de efectos');
}
console.log('Profile contract passed: efectos, this, args, errores, cortocircuito, fallos del contador, límite y no recursión');
