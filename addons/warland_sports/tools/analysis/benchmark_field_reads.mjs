// Microbenchmark sintético Node. No representa ticks, jugadores ni CPU Bedrock.
import vm from 'node:vm';
import {readFileSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
const context=vm.createContext({}), modules=new Map();
async function load(url){if(!modules.has(url.href)){const m=new vm.SourceTextModule(readFileSync(url,'utf8'),{context,identifier:url.href});modules.set(url.href,m);await m.link(s=>load(new URL(s,url)));}return modules.get(url.href);}
const memberships=await load(new URL('../../behavior_packs/scripts/core/FieldMembership.js',import.meta.url));
const matches=await load(new URL('../../behavior_packs/scripts/core/FieldMatch.js',import.meta.url));await memberships.evaluate();await matches.evaluate();
const {FieldMembership}=memberships.namespace,{FieldMatchStore}=matches.namespace;
const parse=vm.runInContext('(raw)=>JSON.parse(raw)',context);
const field={dimension:'overworld',x:0,y:64,z:0}, matchRaw='{"version":1,"serial":1,"status":"active","red":0,"blue":0,"redPositive":true,"pull":null}';
const iterations=5000,rounds=5,rows=[];let sink;
function measure(fn){const times=[];for(let r=0;r<rounds;r++){const start=performance.now();for(let i=0;i<iterations;i++)sink=fn();times.push(performance.now()-start);}const sorted=[...times].sort((a,b)=>a-b);return {milliseconds:times,median_ms:sorted[Math.floor(rounds/2)],us_per_read:sorted[Math.floor(rounds/2)]*1000/iterations};}
for(const count of [1,4,16,64]) {
 const raw=JSON.stringify({version:1,revision:count,members:Object.fromEntries(Array.from({length:count},(_,i)=>['p'+i,{id:'p'+i,name:'Player '+i,field,serial:1,team:i%2?'blue':'red',revision:i+1}]))});
 let memberReads=0,matchReads=0;
 const match=new FieldMatchStore({string(){matchReads++;return matchRaw;},set(){throw Error('benchmark read only');}});
 const store=new FieldMembership({read(){memberReads++;return raw;},write(){throw Error('benchmark read only');}},f=>match.read(f,'soccer'));
 for(let i=0;i<1000;i++)sink=store.get('p0');memberReads=0;matchReads=0;
 const total=measure(()=>store.get('p0'));const reads={membership:memberReads,match:matchReads};
 const parseOnly=measure(()=>parse(raw));
 rows.push({members:count,raw_bytes:Buffer.byteLength(raw),iterations_per_round:iterations,rounds,total_get:total,parse_only:parseOnly,storage_reads:reads});
}
const result={runtime:process.version,platform:process.platform,rows,limits:['Sintético: roster inmutable, lectura repetida del primer miembro y partido activo constante.','JSON.parse-only es una referencia de coste, no una implementación equivalente ni un ahorro medido.','No mide Bedrock ni garantiza mejora con jugadores reales.']};
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');else console.log(JSON.stringify(result,null,2));
if(!sink)throw Error('missing benchmark sink');
