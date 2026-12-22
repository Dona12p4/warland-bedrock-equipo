import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {weeklyIndex,accents,stageLight} from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-timeline-policy.js';
const load=f=>fs.readFileSync(f,'utf8');
const bp='packs/behavior_packs/',rp='packs/resource_packs/';
test('One thumbnail variant per guide route, independently of text codes',()=>{
 const u=JSON.parse(load(rp+'WARLAND_Cajero_RP/ui/warland_book.json'));
 for(const [k,factory] of [['reference','reference_art'],['illustrated','sheet_art']]){
  const nodes=Object.assign({},...u[k].controls);
  assert.equal(nodes.artwork.factory.control_ids.button,'warland_book.'+factory);
  assert.equal(+!!nodes.name_plain + +!!nodes.name_sheet,1);
  assert.ok(nodes['reading@common.scrolling_panel']);
 }
 const plain=JSON.stringify(u.reference_art),sheet=JSON.stringify(u.sheet_art);
 assert(!plain.includes('"picture"')&&plain.includes('"creature"'));
 assert(!sheet.includes('"creature"')&&sheet.includes('"picture"'));
 assert(!sheet.includes('"illustration"'));
});
test('New palette has no gold and still understands previous saves',()=>{
 let replaced=0,oldGold=0;
 for(let x=-300;x<300;x++){
  const params=['oakroot__dark',x,70,-236,30,0,1];
  const fine=weeklyIndex(...params),old=weeklyIndex(...params,true);
  if(fine)replaced++;
  assert(!/gold|gilded/.test(accents[fine-1]||''));
  if(/gold|gilded/.test(accents[old-1]||''))oldGold++;
 }
 assert(replaced>500&&oldGold>150);
 assert(stageLight(30)<stageLight(22));
});
test('A new discovery belongs to each viewer; repeats stay quiet',()=>{
 const file=bp+'WARLAND_Venue_BP/scripts/bedrock/ColossusObservation.js';
 const context=vm.createContext({console,GameMode:{Spectator:'spectator'},creatures:{owl:{name:'Owl'}},observationKey:k=>k,coastalCameraView(){},colossusCameraView(){},isColossusTarget(){return false}});
 const reach=load(bp+'WARLAND_Venue_BP/scripts/bedrock/ColossusReach.js').replace(/^import .*$/gm,'').replace(/export /g,'');
 context.traceColossusPath=vm.runInNewContext(reach+'\ntraceColossusPath;');
 vm.runInContext(load(file).replace(/^import .*$/gm,'').replace(/export /g,''),context);
 const make=id=>{
  const found=new Map(),visible=[];
  return {id,visible,getComponent:()=>({currentValue:20}),getGameMode:()=>'survival',onScreenDisplay:{setActionBar:m=>visible.push(m)},playSound(){},sendMessage(){},getDynamicProperty:k=>found.get(k),setDynamicProperty:(k,v)=>found.set(k,v),getHeadLocation:()=>({x:0,y:1,z:0}),getViewDirection:()=>({x:0,y:0,z:1})};
 };
 const a=make('a'),b=make('b'),players=[a];
 const mob={dimension:{getPlayers:()=>players,getBlockFromRay(){}},getDynamicProperty:()=>undefined};
 const run=t=>context.observeColossus('owl',mob,{x:0,y:1,z:2},t);
 run(8);assert.equal(a.visible.length,1);assert.equal(b.visible.length,0);
 players.push(b);run(18);run(30);
 for(const p of players){assert.equal(p.visible.length,1);assert.match(p.visible[0],/Owl/)}
});
