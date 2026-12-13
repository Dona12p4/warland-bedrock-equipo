// Caso sin aciertos: alterna dos textos válidos por lectura. No mide Bedrock.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {cpus, loadavg} from 'node:os';

const [baseArg, candidateArg, output] = process.argv.slice(2);
if (!baseArg || !candidateArg || !output) throw Error('Uso: node --experimental-vm-modules compare_field_reads.mjs BASE CANDIDATO OUTPUT.json');
const roots = {base: resolve(baseArg), candidate: resolve(candidateArg)};
const implementations = {};
for (const [label, root] of Object.entries(roots)) {
  const context = vm.createContext({}), modules = new Map();
  async function load(url) {
    if (!modules.has(url.href)) {
      const module = new vm.SourceTextModule(readFileSync(url, 'utf8'), {context, identifier: url.href});
      modules.set(url.href, module);
      await module.link(specifier => load(new URL(specifier, url)));
    }
    return modules.get(url.href);
  }
  const membership = await load(pathToFileURL(join(root, 'behavior_packs/scripts/core/FieldMembership.js')));
  const match = await load(pathToFileURL(join(root, 'behavior_packs/scripts/core/FieldMatch.js')));
  await membership.evaluate(); await match.evaluate();
  implementations[label] = {FieldMembership: membership.namespace.FieldMembership, FieldMatchStore: match.namespace.FieldMatchStore};
}

const field = {dimension: 'overworld', x: 0, y: 64, z: 0};
const matchRaw = '{"version":1,"serial":1,"status":"active","red":0,"blue":0,"redPositive":true,"pull":null}';
const iterations = 5000, warmup = 2000;
const sequence = Array.from({length: 3}, () => ['base', 'candidate', 'candidate', 'base']).flat();
const rows = [], loadBefore = loadavg(); let sink;
function median(values) {
  const sorted = [...values].sort((a,b) => a-b), midpoint = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(midpoint)] : (sorted[midpoint-1] + sorted[midpoint]) / 2;
}
for (const count of [1,4,16,64]) {
  const raw = JSON.stringify({version:1, revision:count, members:Object.fromEntries(Array.from({length:count}, (_,i) => ['p'+i, {id:'p'+i, name:'Player '+i, field, serial:1, team:i%2?'blue':'red', revision:i+1}]))});
  const alternate = JSON.stringify({...JSON.parse(raw), revision: count+1});
  assert.notEqual(raw, alternate);
  const stores = {};
  for (const [label, {FieldMembership, FieldMatchStore}] of Object.entries(implementations)) {
    const effects = {membership_reads:0, match_reads:0, match_callbacks:0, writes:0};
    const match = new FieldMatchStore({string(){effects.match_reads++;return matchRaw;}, set(){effects.writes++;throw Error('Solo lectura');}});
    const membership = new FieldMembership({read(){effects.membership_reads++;return effects.membership_reads % 2 ? raw : alternate;}, write(){effects.writes++;throw Error('Solo lectura');}}, f => {effects.match_callbacks++;return match.read(f,'soccer');});
    stores[label] = {membership, effects};
    for (let i=0;i<warmup;i++) sink=membership.get('p0');
  }
  const trials = [];
  for (const label of sequence) {
    const {membership,effects} = stores[label];
    for (const key of Object.keys(effects)) effects[key]=0;
    const start = performance.now();
    for (let i=0;i<iterations;i++) sink=membership.get('p0');
    const milliseconds = performance.now()-start;
    assert.equal(sink.id,'p0'); assert.equal(sink.name,'Player 0');
    assert.deepEqual(effects,{membership_reads:iterations,match_reads:iterations,match_callbacks:iterations,writes:0});
    trials.push({implementation:label,milliseconds,us_per_get:milliseconds*1000/iterations,effects:{...effects}});
  }
  const timings = {};
  for (const label of Object.keys(stores)) {
    const samples = trials.filter(trial=>trial.implementation===label).map(trial=>trial.us_per_get);
    timings[label]={median_us_per_get:median(samples),min_us_per_get:Math.min(...samples),max_us_per_get:Math.max(...samples),samples};
  }
  rows.push({members:count,raw_bytes:Buffer.byteLength(raw),timings,median_reduction_percent:100*(1-timings.candidate.median_us_per_get/timings.base.median_us_per_get),trials});
}
const hashes = {};
for (const [label, root] of Object.entries(roots)) hashes[label] = Object.fromEntries(['src/core/FieldMembership.ts','src/core/FieldMatch.ts','behavior_packs/scripts/core/FieldMembership.js','behavior_packs/scripts/core/FieldMatch.js','tests/field_read_characterization.mjs','tests/field_read_isolation.mjs'].map(file=>[file,createHash('sha256').update(readFileSync(join(root,file))).digest('hex')]));
const result = {regime:'alternating_valid_raw_zero_hits',runtime:process.version,v8:process.versions.v8,platform:process.platform,arch:process.arch,cpu:cpus()[0]?.model,roots,hashes,iterations_per_trial:iterations,warmup_per_implementation_and_size:warmup,sequence,rows,load_average_before:loadBefore,load_average_after:loadavg(),limits:[
  'Node/VM en un mismo proceso; secuencia ABBA repetida tres veces por tamaño, seis muestras por implementación.',
  'Alternan dos textos válidos con distinta revision en cada lectura: cero aciertos esperados de la caché; mismos miembros y partido activo. No estima frecuencia real de cambios.',
  'Cada get incluye lectura de afiliación, callback match y lectura/parsing de FieldMatch. Contadores idénticos dentro del tiempo medido.',
  'No hay colector forzado ni aislamiento del sistema operativo; la dispersión incluye GC y ruido del host.',
  'No mide Bedrock, FPS ni CPU de juego y no constituye validación con jugadores reales.'
]};
writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({runtime:result.runtime,rows:rows.map(row=>({members:row.members,base_us:row.timings.base.median_us_per_get,candidate_us:row.timings.candidate.median_us_per_get,reduction_percent:row.median_reduction_percent}))},null,2));
