import {motionMap} from './support/gestures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=file=>fs.readFileSync('packs/behavior_packs/WARLAND_BP/scripts/'+file+'.js','utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const scope=vm.createContext({});
vm.runInContext(read('recreation-layout')+'\n'+read('season-days'),scope);
const {islands,tables,symbols,days,labels}=vm.runInContext('({islands,tables,symbols,days,labels})',scope);
test('Las cuatro islas son disjuntas y nada sale del volumen reservado',()=>{
 for(const [k,c]of Object.entries(islands)){
  for(const [n,d] of Object.entries(islands))if(n!==k)assert(Math.abs(c.x-d.x)>c.w+d.w+8);
  const cells=new Map();
  for(const [x,y,z,X,Y,Z,id] of scope.layout(k)){
   assert(x<=X&&y<=Y&&z<=Z&&y>=-4&&Y<=25&&x>=-c.w&&X<=c.w&&z>=-c.h&&Z<=c.h,id);
   for(let i=x;i<=X;i++)for(let j=y;j<=Y;j++)for(let l=z;l<=Z;l++)cells.set([i,j,l].join(),id)
  }
  for(let i=-c.w;i<=c.w;i++)for(let j=-c.h;j<=c.h;j++)assert(cells.has([i,-1,j].join()));
  if(k==='casino')for(const t of tables)assert.equal(cells.get([t.x,0,t.z].join()),'warland:gruta_mando');
 }
});
test('125 resultados de rodillos y doce posiciones de ruleta',()=>{
 let n=[0,0,0];
 for(const a of symbols)for(const b of symbols)for(const c of symbols)n[[0,3,12].indexOf(scope.slot([a,b,c]))]++;
 assert.deepEqual(n,[60,60,5]);
 const colors=Array.from({length:12},(_,i)=>scope.roulette(i));
 assert.deepEqual(['Verde','Rojo','Negro'].map(k=>colors.filter(t=>t===k).length),[1,6,5]);
 assert.equal(tables.length,12);assert.equal(new Set(tables.map(t=>[t.x,t.z].join())).size,12);
});
test('La agenda abarca 30 días, avanza y no duplica premios si se retrocede',()=>{
 let current=1;
 const data=new Map(),gifts=[],events={subscribe(){}},bag={emptySlotsCount:10,addItem(i){gifts.push(i)}};
 const player={isValid:true,getDynamicProperty:k=>data.get(k),setDynamicProperty:(k,v)=>data.set(k,v),getComponent:()=>({container:bag})};
 const ctx=vm.createContext({notifyPlayer(){},world:{getDynamicProperty:()=>undefined,afterEvents:{playerBreakBlock:events,playerPlaceBlock:events,playerLeave:events,entityDie:events}},system:{runInterval(){}},ItemStack:class {constructor(id,n){this.id=id;this.n=n}}});
 vm.runInContext(read('season-days')+'\n'+read('season'),ctx);
 ctx.registerSeason(()=>current,()=>{},()=>{});
 assert.equal(days.length,30);
 assert.equal(new Set(days.map(a=>a[0])).size,30);
 for(const [index,[name,action,total,goal,item,n]]of days.entries()){
  current=index+1;
  assert(labels[item]&&goal&&n>0&&total>=1,name);
  for(let i=0;i<total+3;i++)ctx.advance(player,action);
  const row=JSON.parse([...data.values()][0]);
  assert.equal(row.claimed[current],true,name);assert.equal(row.count[current],total);
 }
 assert.equal(gifts.length,30);
 for(let i=29;i>=0;i--){current=i+1;ctx.advance(player,days[i][1],999)}
 assert.equal(gifts.length,30);assert.equal(gifts.filter(g=>g.id.endsWith('totem_of_undying')).length,3);
});
test('Se reconocen los bloques de los retos',()=>{
 for(const [k,id]of Object.entries({resin:'warland:umbral_resina',rock:'warland:umbral_lutita',metal:'warland:veta_corona',lagoon:'warland:umbral_fulgurita',deep:'minecraft:deepslate',iron:'minecraft:deepslate_iron_ore',log:'minecraft:oak_log',stone:'minecraft:stone',coal:'minecraft:coal_ore',nether:'minecraft:netherrack'}))assert.equal(scope.mining(id),k);
 for(const [k,id]of Object.entries({light:'minecraft:torch',tree:'minecraft:spruce_sapling',wood:'minecraft:oak_planks'}))assert.equal(scope.building(id),k);
});
test('Modelos, poses, materiales y sonidos del subsuelo se resuelven localmente',()=>{
 const rp='packs/resource_packs/WARLAND_Dark_RP/';
 const data=uri=>JSON.parse(fs.readFileSync(rp+uri+'.json','utf8'));
 const ids=['candil','cascajo','pescador','regente','sierpe','mordebrote','voltaica'];
 for(const id of ids){
  const f=id==='regente'?'regente_visor':id;
  const a=data('entity/'+f+'.entity')['minecraft:client_entity'].description;
  assert(fs.existsSync(rp+a.textures.default+'.tga'),id);
  assert.equal(a.identifier,'warland:'+id);
  const geo=data('models/entity/'+f+'.geo')['minecraft:geometry'][0];
  assert.equal(geo.description.identifier,a.geometry.default);
  const animations=data('animations/'+f+'.animation').animations;
  for(const n of motionMap(f).clips)assert(animations[n]?.bones,n);
 }
 const bank=data('sounds/sound_definitions').sound_definitions;
 const files=new Set();
 for(const [key,rec]of Object.entries(bank))if(/^warland\.(gruta|regente)\./.test(key))for(const q of rec.sounds){
  const name=q.name||q;assert(fs.existsSync(rp+name+'.ogg'),key);files.add(name);
 }
 assert(files.has('sounds/warland/gruta/pescador_rugido'));
 for(const cue of ['pescador_suelo','pescador_mordida'])assert(files.has('sounds/warland/gruta/'+cue));
 assert.equal(files.size,32);
});
