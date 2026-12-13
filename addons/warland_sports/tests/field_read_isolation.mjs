// Contratos adicionales P3, separados del snapshot original de 17 escenarios.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
if(!vm.SourceTextModule)process.exit(spawnSync(process.execPath,['--experimental-vm-modules',fileURLToPath(import.meta.url)],{stdio:'inherit'}).status??1);
const context=vm.createContext({}),modules=new Map();
async function load(url){if(!modules.has(url.href)){const m=new vm.SourceTextModule(readFileSync(url,'utf8'),{context,identifier:url.href});modules.set(url.href,m);await m.link(s=>load(new URL(s,url)));}return modules.get(url.href);}
const module=await load(new URL('../behavior_packs/scripts/core/FieldMembership.js',import.meta.url));await module.evaluate();const {FieldMembership}=module.namespace;
const RAW='{"version":1,"revision":1,"members":{"p":{"id":"p","name":"P","field":{"dimension":"overworld","x":0,"y":64,"z":0},"serial":1,"team":"red","revision":1,"extra":{"values":[1]}}}}';
function setup(raw){const env={raw,reads:0,matches:0,writes:0};env.api=new FieldMembership({read(){env.reads++;return env.raw;},write(value){env.writes++;env.raw=value;}},()=>{env.matches++;env.onMatch?.();return {status:'active',serial:1};});return env;}
for(const invalid of [RAW.replace('"version":1','"version":2'),RAW.replace('"revision":1','"revision":-1'),RAW.replace('"team":"red"','"team":"green"'),RAW.replace('"serial":1','"serial":0'),'{invalid']) {
 const env=setup(invalid);let first;
 for(let attempt=0;attempt<3;attempt++) {
  let error;try{env.api.get('p');}catch(value){error=value;}
  assert.ok(error,'Cada lectura del mismo texto inválido debe fallar');
  if(attempt===0)first={name:error.name,message:error.message};else{assert.equal(error.name,first.name);assert.equal(error.message,first.message);}
 }
 assert.equal(env.reads,3);assert.equal(env.matches,0);assert.equal(env.writes,0);assert.equal(env.raw,invalid);
}
console.log('Contrato: texto inválido repetido nunca se convierte en lectura válida');
{
 const first=setup(RAW),second=setup(RAW);const a=first.api.get('p'),b=second.api.get('p');
 assert.notEqual(a,b);assert.notEqual(a.extra,b.extra);a.extra.values[0]=99;
 assert.equal(first.api.get('p').extra.values[0],1);assert.equal(second.api.get('p').extra.values[0],1);
 first.raw=RAW.replace('"name":"P"','"name":"Changed"');
 assert.equal(first.api.get('p').name,'Changed');assert.equal(second.api.get('p').name,'P');
 first.raw=RAW.replace('"team":"red"','"team":"invalid"');assert.throws(()=>first.api.get('p'),/Registro de miembros corrupto/);assert.equal(second.api.get('p').team,'red');
 second.raw=RAW.replace('"team":"red"','"team":"blue"');assert.equal(second.api.get('p').team,'blue');assert.throws(()=>first.api.get('p'),/Registro de miembros corrupto/);
 assert.equal(first.reads,5);assert.equal(second.reads,5);assert.equal(first.matches,3);assert.equal(second.matches,5);assert.equal(first.writes,0);assert.equal(second.writes,0);
}
console.log('Contrato: dos instancias conservan lecturas, errores y objetos independientes');

{
 const env=setup(RAW);env.onMatch=()=>{env.raw=RAW.replace('"name":"P"','"name":"Changed during match"');env.onMatch=null;};
 const first=env.api.get('p');assert.equal(first.name,'P');
 const second=env.api.get('p');assert.equal(second.name,'Changed during match');
 assert.equal(env.reads,2);assert.equal(env.matches,2);assert.equal(env.writes,0);
}
console.log('Contrato: cambio de store durante callback match se observa en la siguiente lectura');
