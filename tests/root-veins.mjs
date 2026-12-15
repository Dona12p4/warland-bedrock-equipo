import fs from 'node:fs';
import assert from 'node:assert/strict';
const scripts='packs/behavior_packs/WARLAND_BP/scripts/';
const source=file=>import('data:text/javascript;base64,'+fs.readFileSync(scripts+file).toString('base64'));
const {mix,canopy,findGrotto,LOG,ORE,BRAID,MOSS,ROCK,VOID,up}=await source('root-grotto.js');
const uri='data:text/javascript;base64,'+fs.readFileSync(scripts+'root-grotto.js').toString('base64');
const vs=fs.readFileSync(scripts+'root-veins.js','utf8').replace('./root-grotto.js',uri);
const {ledger,createAwakening}=await import('data:text/javascript;base64,'+Buffer.from(vs).toString('base64'));
const {seasonDay}=await source('warland3/domain.js');
const metalsUri='data:text/javascript;base64,'+fs.readFileSync(scripts+'forge-metals.js').toString('base64');
const eventUri='data:text/javascript;base64,'+fs.readFileSync(scripts+'guide-events.js').toString('base64');
const {available}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(scripts+'bitacora-guide.js','utf8').replace('./forge-metals.js',metalsUri).replace('./guide-events.js',eventUri)).toString('base64'));
const season={startedAt:Date.parse('2026-12-01T18:00:00-05:00')};
for(const [timestamp,expected] of [['2026-12-08T04:59:59Z',7],['2026-12-08T05:00:00Z',8],['2026-12-15T05:00:00Z',15]]){
 const n=seasonDay(season,Date.parse(timestamp));assert.equal(n,expected);assert.equal(available(n).some(([id])=>id==='warland:ambar_ancestral'),n>=8);
}
const data=new Map();
const store={getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>v===undefined?data.delete(k):data.set(k,v)};
const l=ledger(store);
for(let x=-35;x<36;x++)for(let z=-33;z<=33;z++)if((x+z)%2)l.close(x,z);
const l2=ledger(store);
for(let x=-35;x<36;x++)for(let z=-33;z<=33;z++)assert.equal(l2.done(x,z),!!((x+z)%2));
data.clear();
const key=p=>[p.x,p.y,p.z].join(',');
let occupied=false,loaded=true,blocked=false,day=7,queue=[],writes=[],errors=[],salt=0;
while(mix(-2,-3,salt)%3)salt++;
const cave=p=>p.x%16<-1&&p.x%16>-14&&p.z%16<-1&&p.z%16>-14&&p.y<=-13&&p.y>=-45?VOID:ROCK;
const make=()=>createAwakening({store,occupied:()=>occupied,loaded:()=>loaded,blocked:()=>blocked,day:()=>day,salt,enqueue:g=>queue.push(g),read:cave,write:c=>writes.push(c),onError:e=>errors.push(e)});
const flush=()=>{while(queue.length)for(const step of queue.shift()){}};
const root=make();
assert.equal(root.request(-2,-3),false);
day=8;
for(let i=0;i<40;i++)root.request(-2,-3);
assert.equal(queue.length,1);
queue[0].next();loaded=false;flush();assert.equal(writes.length,0);assert.equal(root.book.done(-2,-3),false);
loaded=true;occupied=true;root.request(-2,-3);flush();
assert(!writes.length&&!root.book.done(-2,-3));
occupied=false;root.request(-2,-3);flush();
const first=writes[0];assert.equal(make().request(-2,-3),false);
function validate(plan){
 const map=new Map(),origin=plan[0].p;
 assert(plan.filter(c=>c.id===LOG).length>=11);
 assert([2,3].includes(plan.filter(c=>c.id===ORE).length));
 assert(plan.length<=110);
 for(const {p,id} of plan){
  assert(!map.has(key(p)));
  if(id===LOG){
   if(p!==origin)assert([[1,0,0],[-1,0,0],[0,-1,0],[0,1,0],[0,0,1],[0,0,-1]].some(([x,y,z])=>
    map.get(key({x:x+p.x,y:y+p.y,z:z+p.z}))===LOG));
  }else if(id===MOSS)assert.equal(map.get(key(up(p,-1))),LOG);
  else assert([LOG,BRAID].includes(map.get(key(up(p)))));
  map.set(key(p),id);
 }
}
validate(writes);
assert.equal(cave(up(first.p)),ROCK);
for(const {p} of writes){
 assert.equal(cave(p),VOID);
 assert.equal(Math.floor(p.x/16),-2);assert.equal(Math.floor(p.z/16),-3);
}
writes=[];data.clear();
const edited=make();edited.place(first.p);edited.request(-2,-3);flush();
assert(!writes.some(c=>c.p.x===first.p.x&&c.p.z===first.p.z));
writes=[];data.clear();
const claimed=make();claimed.request(-2,-3);queue[0].next();blocked=true;flush();assert.equal(writes.length,0);
assert.equal(errors.length,0);
for(let seed=0;seed<512;seed++){
 const plant=()=>canopy({x:7,y:-32,z:7},seed,()=>true);
 const plan=plant();
 validate(plan);assert.deepEqual(plan,plant());
}
for(const kind of ['minecraft:stone','minecraft:water','minecraft:chest','minecraft:cobbled_deepslate','minecraft:deepslate_diamond_ore',VOID]){
 const g=findGrotto(-2,-3,123,p=>cave(p)===VOID?VOID:kind,()=>false);
 let s=g.next();while(!s.done)s=g.next();assert.equal(s.value.length,0);
}
for(const read of [p=>p.y>=-20&&p.y<=-18?VOID:ROCK,p=>p.x===-25?VOID:ROCK,p=>p.y< -14?'minecraft:water':ROCK]){
 const g=findGrotto(-2,-3,123,read,()=>false);
 let s=g.next();while(!s.done)s=g.next();assert.equal(s.value.length,0);
}
console.log('Raices OK');
