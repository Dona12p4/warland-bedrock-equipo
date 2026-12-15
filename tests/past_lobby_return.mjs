import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const file=new URL('../packs/behavior_packs/WARLAND_Lobby_BP/scripts/past-return.js',import.meta.url);
function fixture(){
 const timers=[],commands=[],plays=[],props=new Map();let floor=true,capacity=0,startOK=true,poll,skies=0;const visitors=[];
 const cfg={spawn:{x:1240.5,y:72,z:-1367.5}},past={id:'warland:el_pasado'},over={id:'minecraft:overworld',runCommand(c){commands.push(c);return{successCount:1}}};
 const world={getAllPlayers:()=>visitors,getDimension:()=>over,getDynamicProperty:k=>props.get(k),afterEvents:{worldLoad:{subscribe(){}}}};
 const ctx=vm.createContext({world,clearArrivalSky:()=>skies++,system:{runTimeout:f=>timers.push(f),runInterval(f){poll=f}},cfg,GameMode:{Spectator:'spectator'},InputPermissionCategory:{Camera:'camera',Movement:'movement'},ARRIVED:'arrived',HEART_TAG:'heart',ARRIVAL:{settle:4,maxConcurrent:8},safeArrival:()=>floor,distance:(a,b)=>Math.hypot(...['x','y','z'].map(k=>a[k]-b[k])),arrivalDebug:()=>({active:Array(capacity)}),selectedArrivalVariant:()=>props.get('variant')??'reverse',startArrival:(p,reason,variant)=>{plays.push({p,reason,variant});return startOK},console});
 vm.runInContext(fs.readFileSync(file,'utf8').replace(/^import .*;\r?\n/gm,'').replace(/export /g,''),ctx);
 const transfer=vm.runInContext('returnFromPast',ctx),preview=vm.runInContext('previewArrival',ctx);
 function player(id){return{id,isValid:true,health:20,dimension:past,location:{x:245.5,y:63,z:-782.5},mode:'adventure',tags:new Set(),properties:new Map(),camera:{fade(){}},inputPermissions:{isPermissionCategoryEnabled:()=>true},getComponent(){return{currentValue:this.health}},getDynamicProperty(k){return this.properties.get(k)},setDynamicProperty(k,v){this.properties.set(k,v)},hasTag(k){return this.tags.has(k)},getRotation(){return{x:0,y:90}},getGameMode(){return this.mode},setGameMode(m){this.mode=m},teleport(at,o){this.location={...at};this.dimension=o.dimension}}}
 async function pump(p){let done=false,value,error;p.then(v=>{done=true;value=v},e=>{done=true;error=e});for(let i=0;i<150&&!done;i++){for(const f of timers.splice(0))f();await Promise.resolve()}assert(done);if(error)throw error;return value}
 return{transfer,preview,player,pump,timers,commands,plays,props,past,over,cfg,poll,visitors,skies:()=>skies,setFloor:v=>floor=v,setCapacity:v=>capacity=v,setStart:v=>startOK=v};
}
{
 const f=fixture(),p=f.player('one');assert(await f.pump(f.transfer(p,'survival',()=>true)));assert.deepEqual(p.location,f.cfg.spawn);assert.equal(p.dimension,f.over);assert.equal(p.mode,'survival');assert.equal(f.plays[0].reason,'past');assert(p.getDynamicProperty('arrived'));assert(f.commands.at(-1).startsWith('tickingarea remove'));
}
for(const kind of ['blocked floor','cancelled','capacity','failed start','dead','locked input']){
 const f=fixture(),p=f.player(kind),original={...p.location};let valid=()=>true;
 if(kind==='blocked floor')f.setFloor(false);
 if(kind==='cancelled')valid=()=>false;
 if(kind==='capacity')f.setCapacity(8);
 if(kind==='failed start')f.setStart(false);
 if(kind==='dead')p.health=0;
 if(kind==='locked input')p.inputPermissions.isPermissionCategoryEnabled=()=>false;
 assert.equal(await f.pump(f.transfer(p,'survival',valid)),false,kind);assert.deepEqual(p.location,original,kind+' moved the player');assert.equal(p.mode,'adventure');assert(!p.getDynamicProperty('arrived'));
}
{
 const f=fixture(),a=f.player('a'),b=f.player('b');f.setFloor(false);
 const first=f.transfer(a,'survival',()=>true),second=f.transfer(b,'creative',()=>true);
 for(const fn of f.timers.splice(0))fn();await Promise.resolve();
 assert.equal(f.commands.filter(c=>c.startsWith('tickingarea add')).length,1,'concurrent transfer duplicated loading area');
 assert.equal(await f.transfer(a,'survival',()=>true),false,'same player entered twice');
 f.setFloor(true);assert.deepEqual(await f.pump(Promise.all([first,second])),[true,true]);
 assert.equal(f.commands.filter(c=>c.startsWith('tickingarea remove')).length,1,'released shared area early');assert.equal(f.plays.length,2);
}
console.log('PASS: Past gate to Lobby, cinematic trigger, failed transfer rollback, cancellation, safety, concurrency and area cleanup.');
{
 const f=fixture();f.props.set('variant','drama');const p=f.player('drama');let fade;p.camera.fade=v=>fade=v;
 assert(await f.pump(f.transfer(p,'survival',()=>true)));assert.equal(f.plays[0].variant,'drama');assert.equal(fade.fadeColor.red,1);assert.equal(fade.fadeColor.blue,1);
}

{
 const f=fixture(),p=f.player('immediate');const flashes=[];p.camera.fade=o=>flashes.push(o);const transfer=f.transfer(p,'creative',()=>true);assert.equal(f.plays.length,0);assert.equal(flashes[0].fadeColor.blue,1);assert.equal(p.dimension,f.past);assert(await f.pump(transfer));assert.equal(f.plays.length,1);assert.equal(p.dimension,f.over);assert.equal(flashes.length,2);
 const q=f.player('remote');q.dimension=f.over;q.location={x:999,y:99,z:999};assert(await f.preview(q,'drama'));assert.equal(f.plays.at(-1).reason,'preview');assert.equal(f.plays.at(-1).variant,'drama');assert(!q.getDynamicProperty('arrived'),'Preview must not complete first-entry progress');
}

{
 // A full minute with nobody visiting must not keep issuing remove commands.
 const f=fixture();
 for(let i=0;i<60;i++)f.poll();
 assert.equal(f.commands.length,0);
 const p=f.player('bridge');p.setDynamicProperty('warland:past_bridge_seen_v1',true);
 f.over.getWeather=()=>'Rain';f.visitors.push(p);
 for(let i=0;i<15;i++)f.poll();
 assert.equal(f.skies(),0,'a visitor must not change Overworld weather before choosing to cross');
 assert.equal(f.commands.length,1);
 f.visitors.length=0;for(let i=0;i<15;i++)f.poll();
 assert.equal(f.commands.length,2);assert.match(f.commands[1],/remove/);
}
{
 const f=fixture(),p=f.player('late transfer');
 const now=p.teleport.bind(p);
 p.teleport=(at,o)=>{let n=5;function cross(){if(--n)f.timers.push(cross);else now(at,o)}f.timers.push(cross)};
 assert.equal(await f.pump(f.transfer(p,'survival',()=>p.dimension===f.past)),true);
 assert.equal(p.dimension,f.over);assert.equal(f.plays.length,1);assert(p.getDynamicProperty('arrived'));
}
{
 const f=fixture(),p=f.player('input changed during fade');
 let moves=0;p.teleport=()=>moves++;
 const transfer=f.transfer(p,'survival',()=>true);
 p.inputPermissions.isPermissionCategoryEnabled=()=>false;
 assert.equal(await f.pump(transfer),false);assert.equal(moves,0);
}

for(const cause of ['capacity','floor','camera','spectator']){
 const f=fixture(),p=f.player('feedback'),why=[];
 if(cause==='capacity')f.setCapacity(8);
 if(cause==='floor')f.setFloor(false);
 if(cause==='camera')p.inputPermissions.isPermissionCategoryEnabled=()=>false;
 assert.equal(await f.pump(f.transfer(p,cause==='spectator'?cause:'survival',()=>true,{onHold:s=>why.push(s)})),false);
 assert.equal(why.length,1);
 assert.match(why[0],{capacity:/ocupadas/,floor:/suelo/,camera:/cámara/,spectator:/espectador/}[cause]);
 assert.equal(p.dimension,f.past);assert.equal(f.skies(),0);
}
{
 const f=fixture(),p=f.player('rollback cannot steal a new transfer');
 f.setStart(false);
 const move=p.teleport.bind(p),third={id:'elsewhere'};
 p.teleport=(at,options)=>{move(at,options);f.timers.push(()=>{p.dimension=third})};
 assert.equal(await f.pump(f.transfer(p,'survival',()=>true)),false);
 assert.equal(p.dimension,third);
}

{
 const f=fixture(),p=f.player('different guest dies');
 const move=p.teleport.bind(p);
 p.teleport=(at,options)=>{
  move(at,options);f.props.set('warland:heart_overlay_v1',true);
  f.timers.push(()=>f.timers.push(()=>f.props.delete('warland:heart_overlay_v1')));
 };
 assert.equal(await f.pump(f.transfer(p,'survival',()=>p.dimension===f.past)),true);
 assert.equal(p.dimension,f.over);assert.equal(f.plays.length,1);
}
