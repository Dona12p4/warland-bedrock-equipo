// Contrato previo a P3. Expectativas manuales; no existe modo de captura.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
if (!vm.SourceTextModule) process.exit(spawnSync(process.execPath, ['--experimental-vm-modules', fileURLToPath(import.meta.url)], {stdio:'inherit'}).status ?? 1);
const context = vm.createContext({});
const modules = new Map();
async function load(url) {
  if (!modules.has(url.href)) {
    const mod = new vm.SourceTextModule(readFileSync(url, 'utf8'), {context, identifier:url.href});
    modules.set(url.href, mod);
    await mod.link(specifier => load(new URL(specifier, url)));
  }
  return modules.get(url.href);
}
const memberModule = await load(new URL('../behavior_packs/scripts/core/FieldMembership.js', import.meta.url));
const matchModule = await load(new URL('../behavior_packs/scripts/core/FieldMatch.js', import.meta.url));
await memberModule.evaluate(); await matchModule.evaluate();
const {FieldMembership} = memberModule.namespace;
const {FieldMatchStore, fieldMatchKey} = matchModule.namespace;
const FIELD = {dimension:'overworld',x:0,y:64,z:0};
const ACTIVE = {version:1,serial:1,status:'active',red:0,blue:0,redPositive:true,pull:null};
const RAW = '{"version":1,"revision":4,"metadata":{"nested":[1]},"members":{"a":{"id":"a","name":"A","field":{"dimension":"overworld","x":0,"y":64,"z":0,"nested":{"tag":"field"}},"serial":1,"team":"red","revision":4,"extra":{"nested":[{"value":1}],"large":1e400,"negativeZero":-0},"__proto__":{"own":true}}}}';
const MATCH_RAW = '{"version":1,"serial":1,"status":"active","red":0,"blue":0,"redPositive":true,"pull":null,"extra":{"nested":[{"value":1}],"large":1e400,"negativeZero":-0},"__proto__":{"own":true}}';
let checks = 0;
function check(name, fn) { fn(); checks++; console.log(`Contrato: ${name}`); }
function same(actual, expected) { assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected); }
function roster(raw = RAW) {
  const env = {raw,trace:[],current:{...ACTIVE},readError:null,writeError:null,applyThenThrow:false,matchError:null,matchHook:null};
  env.api = new FieldMembership({
    read() {env.trace.push(['read']);if(env.readError)throw env.readError;return env.raw;},
    write(value) {env.trace.push(['write',value]);if(!env.writeError||env.applyThenThrow)env.raw=value;if(env.writeError)throw env.writeError;}
  }, field => {env.trace.push(['match',JSON.stringify(field)]);if(env.matchError)throw env.matchError;if(env.matchHook)env.matchHook(field);return env.current;});
  return env;
}
function matchStore(raw=MATCH_RAW) {
  const env={raw,trace:[],error:null};
  env.api=new FieldMatchStore({string(key){env.trace.push(['string',key]);if(env.error)throw env.error;return env.raw;},set(key,value){env.trace.push(['set',key,value]);env.raw=value;}});
  return env;
}
check('ausencia, orden de get/list y ausencia sin match',()=>{
  const e=roster();e.raw=undefined;assert.equal(e.api.get('missing'),null);same(e.trace,[['read']]);e.trace=[];
  same(e.api.list(FIELD,1),[]);same(e.trace,[['match',JSON.stringify(FIELD)],['read']]);
  e.trace=[];e.current.status='finished';same(e.api.list(FIELD,1),[]);same(e.trace,[['match',JSON.stringify(FIELD)]]);
});
check('get devuelve extras completos y referencias nuevas entre lecturas',()=>{
  const e=roster(), a=e.api.get('a'), b=e.api.get('a');
  assert.notEqual(a,b);assert.notEqual(a.field,b.field);assert.notEqual(a.field.nested,b.field.nested);assert.notEqual(a.extra,b.extra);assert.notEqual(a.extra.nested[0],b.extra.nested[0]);
  assert.equal(a.extra.large,Infinity);assert.ok(Object.is(a.extra.negativeZero,-0));assert.equal(Object.hasOwn(a,'__proto__'),true);assert.equal(a.__proto__.own,true);
  a.extra.nested[0].value=99;a.field.nested.tag='changed';a.name='changed';a.__proto__.own=false;
  const c=e.api.get('a');assert.equal(c.name,'A');assert.equal(c.extra.nested[0].value,1);assert.equal(c.field.nested.tag,'field');assert.equal(c.__proto__.own,true);assert.equal(e.raw,RAW);
});
check('list conserva extras, aislamiento entre llamadas y respecto get',()=>{
  const e=roster(), a=e.api.list(FIELD,1), b=e.api.list(FIELD,1);assert.notEqual(a[0].extra,b[0].extra);
  a[0].extra.nested[0].value=9;a[0].field.nested.tag='changed';assert.equal(e.api.get('a').extra.nested[0].value,1);assert.equal(e.api.get('a').field.nested.tag,'field');
});
check('callback match puede mutar el field de get sin contaminar lectura siguiente',()=>{
  const e=roster();let passed;e.matchHook=field=>{passed=field;field.nested.tag='callback';field.x=5;};const first=e.api.get('a');
  assert.notEqual(first.field,passed);assert.equal(first.field.nested,passed.nested);assert.equal(first.field.x,5);assert.equal(first.field.nested.tag,'callback');
  e.matchHook=null;const second=e.api.get('a');assert.equal(second.field.x,0);assert.equal(second.field.nested.tag,'field');
});
check('excepciones read/match no se ocultan y mantienen orden',()=>{
  const e=roster(), error=Error('store unavailable');e.readError=error;assert.throws(()=>e.api.get('a'),x=>x===error);same(e.trace,[['read']]);
  e.readError=null;e.matchError=error;e.trace=[];assert.throws(()=>e.api.get('a'),x=>x===error);assert.equal(e.trace[0][0],'read');assert.equal(e.trace[1][0],'match');
  e.trace=[];assert.throws(()=>e.api.list(FIELD,1),x=>x===error);same(e.trace,[['match',JSON.stringify(FIELD)]]);
});
check('texto corrupto/esquema inválido no reutiliza lectura anterior válida',()=>{
  const e=roster();e.api.get('a');
  for(const raw of ['', '{broken','null','[]','{}','{"version":1,"revision":0,"members":[]}',RAW.replace('"team":"red"','"team":"green"')]) {
    e.raw=raw;e.trace=[];assert.throws(()=>e.api.get('a'));same(e.trace,[['read']]);assert.equal(e.raw,raw);
  }
  e.raw=RAW;assert.equal(e.api.get('a').name,'A');
});
check('miembro corrupto ajeno impide leer miembro válido',()=>{
  const e=roster();const value=JSON.parse(RAW);value.members.b={id:'b'};e.raw=JSON.stringify(value);assert.throws(()=>e.api.get('a'),/Registro de miembros corrupto/);
});
check('cambio de texto, cierre, serial y desaparición se observan cada vez',()=>{
  const e=roster();assert.equal(e.api.get('a').name,'A');e.raw=RAW.replace('"name":"A"','"name":"B"');assert.equal(e.api.get('a').name,'B');
  e.current.status='finished';assert.equal(e.api.get('a'),null);e.current.status='active';e.current.serial=2;assert.equal(e.api.get('a'),null);e.current.serial=1;assert.equal(e.api.get('a').name,'B');
  e.raw=undefined;assert.equal(e.api.get('a'),null);e.raw=RAW;assert.equal(e.api.get('a').name,'A');
});
check('__proto__/constructor se tratan como identidades propias',()=>{
  const e=roster();e.raw=undefined;assert.equal(e.api.get('__proto__'),null);assert.equal(e.api.get('constructor'),null);
  e.api.join('__proto__','Proto',FIELD,1,'red');e.api.join('constructor','Constructor',FIELD,1,'blue');assert.equal(e.api.get('__proto__').name,'Proto');assert.equal(e.api.get('constructor').name,'Constructor');
  assert.equal(Object.prototype.own,undefined);assert.equal(e.api.leave('__proto__'),true);assert.equal(e.api.get('__proto__'),null);assert.equal(e.api.get('constructor').team,'blue');
});
check('join conserva orden y JSON exacto; retorno mutable no cambia persistencia',()=>{
  const e=roster();e.raw=undefined;const input={...FIELD,nested:{value:1}};const joined=e.api.join('p','P',input,1,'red');
  const expected='{"version":1,"revision":1,"members":{"p":{"id":"p","name":"P","field":{"dimension":"overworld","x":0,"y":64,"z":0,"nested":{"value":1}},"serial":1,"team":"red","revision":1}}}';
  same(e.trace,[['match',JSON.stringify(input)],['read'],['write',expected]]);assert.equal(e.raw,expected);assert.notEqual(joined.field,input);assert.equal(joined.field.nested,input.nested);
  joined.name='mutated';joined.field.nested.value=77;assert.equal(e.raw,expected);assert.equal(e.api.get('p').name,'P');assert.equal(e.api.get('p').field.nested.value,1);
});
check('fallo de commit previo y posterior a aplicar no contamina memoria',()=>{
  for(const applyThenThrow of [false,true]) {
    const e=roster(),error=Error('write unavailable');e.writeError=error;e.applyThenThrow=applyThenThrow;assert.throws(()=>e.api.join('p','P',FIELD,1,'blue'),x=>x===error);e.writeError=null;
    if(applyThenThrow){assert.equal(e.api.get('p').name,'P');assert.equal(JSON.parse(e.raw).revision,5);}else{assert.equal(e.raw,RAW);assert.equal(e.api.get('p'),null);assert.equal(e.api.get('a').extra.large,Infinity);}
  }
});
check('refreshName conserva JSON y campos extra sin escrituras innecesarias',()=>{
  const e=roster();e.api.refreshName('a','A');same(e.trace,[['read']]);e.trace=[];e.api.refreshName('missing','M');same(e.trace,[['read']]);e.trace=[];
  e.api.refreshName('a','Renamed');const expected=RAW.replace('"name":"A"','"name":"Renamed"').replace('1e400','null').replace(':-0',':0');assert.equal(e.raw,expected);same(e.trace,[['read'],['write',expected]]);
});
check('leave/releaseFinished conservan extras y orden de efectos',()=>{
  const e=roster();assert.equal(e.api.leave('missing'),false);same(e.trace,[['read']]);e.trace=[];e.current.status='active';assert.throws(()=>e.api.releaseFinished(FIELD,1),/Cierre no confirmado/);same(e.trace,[['match',JSON.stringify(FIELD)]]);
  e.trace=[];e.current.status='finished';e.api.releaseFinished(FIELD,1);const expected='{"version":1,"revision":4,"metadata":{"nested":[1]},"members":{}}';assert.equal(e.raw,expected);same(e.trace,[['match',JSON.stringify(FIELD)],['read'],['write',expected]]);
});
check('límite revisión y tamaño no escribe ni altera estado',()=>{
  const e=roster(RAW.replace('"revision":4','"revision":9007199254740991'));assert.throws(()=>e.api.join('p','P',FIELD,1,'red'),/Límite de revisiones/);assert.equal(e.trace.some(r=>r[0]==='write'),false);
  const f=roster();assert.throws(()=>f.api.join('p','x'.repeat(16000),FIELD,1,'red'),/Registro de miembros lleno/);assert.equal(f.raw,RAW);assert.equal(f.trace.some(r=>r[0]==='write'),false);
});
check('FieldMatch lee siempre store y devuelve extras frescos con -0/Infinity',()=>{
  const e=matchStore(),a=e.api.read(FIELD,'soccer'),b=e.api.read(FIELD,'soccer');assert.notEqual(a,b);assert.notEqual(a.extra,b.extra);assert.equal(a.extra.large,Infinity);assert.ok(Object.is(a.extra.negativeZero,-0));assert.equal(Object.hasOwn(a,'__proto__'),true);
  a.extra.nested[0].value=88;a.__proto__.own=false;assert.equal(e.api.read(FIELD,'soccer').extra.nested[0].value,1);assert.equal(e.api.read(FIELD,'soccer').__proto__.own,true);assert.equal(e.trace.length,4);assert.ok(e.trace.every(row=>row[0]==='string'&&row[1]===fieldMatchKey(FIELD,'soccer')));
});
check('FieldMatch ausencia/corrupción/error no se ocultan tras lectura válida',()=>{
  const e=matchStore();e.api.read(FIELD,'soccer');for(const empty of ['',undefined]){e.raw=empty;assert.equal(e.api.read(FIELD,'soccer'),null);}
  for(const raw of ['{broken','null','[]','{}',MATCH_RAW.replace('"status":"active"','"status":"paused"')]){e.raw=raw;assert.throws(()=>e.api.read(FIELD,'soccer'));assert.equal(e.raw,raw);}
  const error=Error('read failed');e.raw=MATCH_RAW;e.error=error;assert.throws(()=>e.api.read(FIELD,'soccer'),x=>x===error);e.error=null;assert.equal(e.api.read(FIELD,'soccer').status,'active');
});
check('FieldMatch observa nuevo marcador, cierre y serial sin escrituras al leer',()=>{
  const e=matchStore();assert.equal(e.api.read(FIELD,'soccer').red,0);e.raw=MATCH_RAW.replace('"red":0','"red":7');assert.equal(e.api.read(FIELD,'soccer').red,7);e.raw=e.raw.replace('"active"','"finished"').replace('"serial":1','"serial":2');assert.equal(e.api.read(FIELD,'soccer').status,'finished');assert.equal(e.api.read(FIELD,'soccer').serial,2);assert.ok(e.trace.every(row=>row[0]==='string'));
});
console.log(`${checks} contratos de lectura satisfechos; ninguna captura de fixture.`);
