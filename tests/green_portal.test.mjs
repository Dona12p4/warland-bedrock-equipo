import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const script=name=>fs.readFileSync(new URL('../packs/behavior_packs/'+name+'.js',import.meta.url),'utf8');
const asModule=source=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const {withinRange,draw,safeLanding}=await asModule(script('WARLAND_BP/scripts/wild-destination'));
const {frameStages,frameAt,gateTitles}=await asModule(script('WARLAND_Lobby_BP/scripts/gate-stages'));
const source=script('WARLAND_Lobby_BP/scripts/lobby-gates');
const {pattern}=await asModule("const gates=['tienda','juegos','mundo','reserva'];"+source.slice(source.indexOf('export function pattern'),source.indexOf('const xyz=')));
test('Green gate bounds and distribution',()=>{
 let n=72;const rand=()=>((n=1664525*n+1013904223>>>0)/4294967296);
 let squares=0;
 for(let i=0;i<10000;i++){
  const {x,z}=draw(rand),r2=(x-1240)**2+(z+1368)**2;
  assert.ok(r2<=1001**2&&r2>=159**2);
  assert.equal(withinRange(x,z),r2<=1000**2&&r2>=160**2);
  squares+=r2;
 }
 assert.ok(Math.abs(squares/10000-512800)<12000);
 assert.equal(withinRange(2240,-1368),true);
 assert.equal(withinRange(2241,-1368),false);
 assert.equal(withinRange(1240,-1368),false);
});
test('Safe landings require a dry flat clear patch outside claims',()=>{
 const x=1900,z=-1400;
 const block=name=>({typeId:'minecraft:'+name,isAir:name==='air'});
 let hazard;
 const d={getTopmostBlock:()=>({y:66}),getBlock:p=>p.x===x+1&&p.z===z-1&&hazard?.y===p.y?hazard:block(p.y===64?'grass_block':'air')};
 const land=()=>safeLanding(d,x,z,()=>false);
 assert.deepEqual(land(),{x:x+.5,y:65,z:z+.5});
 assert.equal(safeLanding(d,x,z,()=>true),undefined);
 for(const [y,name] of [[64,'air'],[64,'oak_leaves'],[64,'lava'],[65,'water'],[65,'cactus'],[66,'stone']]){
  hazard={...block(name),y};assert.equal(land(),undefined);
 }
 hazard={...block('stone'),y:64,isWaterlogged:true};assert.equal(land(),undefined);
 d.getBlock=()=>{throw Error('unloaded')};assert.equal(land(),undefined);
});
test('Four symmetrical arch frames, reversible ageing and clear openings',()=>{
 assert.equal(new Set(gateTitles).size,4);
 let previous;
 for(let day=1;day<=30;day++){
  let changed=0,stages=0,faces=0;
  for(let v=36;v<=37;v++)for(let y=79;y<=89;y++)for(let u=-5;u<=5;u++){
   const base=pattern(0,u,v,y),f=frameStages(base,u,v,y);
   if(!f){if(base!=='air'){assert.ok(base.startsWith('warland:'));faces++}continue}
   for(let s=0;s<4;s++)assert.equal(pattern(s,-u,v,y),base);
   const material=frameAt(f,day);
   assert.equal(frameAt(frameStages(base,-u,v,y),day),material);
   assert.equal(frameAt(f,1),'minecraft:'+base);
   assert.ok(!material.endsWith(':air'));
   stages+=f.stages.indexOf(material);
   if(material!=='minecraft:'+base)changed++;
  }
  assert.equal(faces,47);
  if(day===1)assert.equal(changed,0);
  if(day>=7)assert.equal(changed,113);
  if(day>1)assert.ok(stages>=previous);
  if(day===30)assert.equal(stages,452);
  previous=stages;
 }
});

test('Concurrent travel uses one area, cancels, and cleans up on logout or timeout',async()=>{
 const {runInNewContext}=await import('node:vm');
 let tick,send,logout,held=0,high=0,calls=0;
 const system={
  currentTick:0,runInterval(f){tick=f;return 1},clearRun(){tick=null},
  afterEvents:{scriptEventReceive:{subscribe(fn){send=fn}}}
 };
 const world={afterEvents:{playerLeave:{subscribe(fn){logout=fn}},worldLoad:{subscribe(){}}}};
 const d={
  id:'minecraft:overworld',isChunkLoaded:()=>true,getBlock:()=>({typeId:'warland:umbral_lobby_mundo'}),
  runCommand(command){
   if(command.startsWith('tickingarea add')){held++;calls++}else held--;
   high=Math.max(high,held);assert.ok(held>=0&&held<=1);return {successCount:1};
  }
 };
 const make=id=>({
  id,dimension:d,isValid:true,charge:true,typeId:'minecraft:player',location:{x:1240.5,y:80,z:-1330.5},
  hasTag(k){return k==='warland_lobby_gate'||(k==='warland_green_charge'&&this.charge)},
  getDynamicProperty(){},getComponent(){return {currentValue:20}},removeTag(){this.charge=false},
  destinations:[],tryTeleport(p){this.destinations.push(p);return true},playSound(){},onScreenDisplay:{setActionBar(){}}
 });
 const raw=script('WARLAND_BP/scripts/wild-portal').replace(/^import .*$/gm,'').replace('export function','function');
 runInNewContext(raw+'\nregisterWildGate(()=>false);',{system,world,console,draw:()=>({x:2070,z:-1300}),safeLanding:()=>({x:2070.5,y:68,z:-1299.5})});
 const charge=p=>send({id:'warland:green_gate',sourceEntity:p});
 const step=n=>{for(let k=0;k<n;k++){system.currentTick+=2;tick?.()}};
 const a=make('a'),b=make('b'),c=make('c'),e=make('e');
 charge(a);charge(a);charge(b);charge(c);charge(e);step(1);
 a.location.x+=10;logout({playerId:c.id});step(40);
 assert.deepEqual([a,b,c,e].map(p=>p.destinations.length),[0,1,0,1]);
 assert.equal(high,1);assert.equal(held,0);assert.equal(tick,null);
 const f=make('f'),previous=calls;d.isChunkLoaded=()=>false;charge(f);step(300);
 assert.equal(f.destinations.length,0);assert.equal(calls-previous,6);
 assert.equal(held,0);assert.equal(tick,null);
});
