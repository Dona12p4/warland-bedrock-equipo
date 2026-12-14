import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=name=>readFileSync('packs/behavior_packs/WARLAND_Venue_BP/scripts/'+name+'.js','utf8')
 .replace(/^import .*$/gm,'').replace(/export /g,'');
const policy=source('bedrock/MobilityPolicy')+'\n'+source('bedrock/EquipmentHud');
const end='minecraft:the_end', over='minecraft:overworld', nether='minecraft:nether';
function runtime(name, body, extra={}){
 const events={},players=[],listeners=new Proxy({},{get:(_,key)=>({subscribe:fn=>events[key]=fn})});
 const system={currentTick:1,runInterval:fn=>events.tick=fn};
 const env={world:{beforeEvents:listeners,afterEvents:listeners},system,tickPlayers:()=>players,
  AbilityClock:class{now(){return 0}},remainingCooldown:()=>0,GameMode:{Spectator:'s',Creative:'c'},
  EquipmentSlot:{Feet:'Feet',Chest:'Chest'},InputButton:{Jump:'jump'},ButtonState:{Released:'up'},...extra};
 const api=runInNewContext(policy+'\n'+source('bedrock/'+name)+'\n'+body,env);
 return {api,events,system,players};
}
function person(id,dim){
 const item={hasItem:()=>true,typeId:'minecraft:leather_boots',getDynamicProperty:()=>2,getItem:()=>({})};
 const equipment={getEquipment:()=>item,getEquipmentSlot:()=>item};
 return {id,isValid:true,dimension:{id:dim},location:{x:0,y:70,z:0},isSprinting:true,isOnGround:true,item,
  getComponent:name=>name.includes('equippable')?equipment:undefined,getGameMode:()=>'survival',
  getDynamicProperty:()=>undefined,getEffect(){return this.effect},removeEffect(){this.effect=undefined},
  addEffect(_,duration,opts){return this.effect={duration,...opts}},startItemCooldown(){},playAnimation(){},playSound(){},
  getRotation:()=>({y:0}),getViewDirection:()=>({x:0,y:0,z:1}),getVelocity:()=>({x:0,y:0,z:0}),inputInfo:{getMovementVector:()=>({x:0,y:1})},
  impulses:[],applyImpulse(v){this.impulses.push(v)}};
}
test('An equipped cloak folds at the border, cannot reopen and wears only outside',()=>{
 let wear=0;
 const {api,players,events}=runtime('ZephyrCloak','registerZephyrCloak(()=>true);flights',{
  cameraLease:()=>undefined,usesReducedCameraMotion:()=>false,actionBar:()=>true,
  isZephyrWing:()=>false,Z:{cloak:'warland_meteor:zephyr_cloak',glideSink:[.05]},
  wearMobilityItem:()=>{wear++;return false},readRiftRank:()=>0,
  observeGlideVelocity:(_,velocity)=>({velocity}),glideCeiling:a=>a,glideImpulse:()=>({z:.3})});
 const p=person('A',over);players.push(p);p.isOnGround=false;p.item.typeId='warland_meteor:zephyr_cloak';
 const open=()=>{for(const newButtonState of ['up','down'])events.playerButtonInput({player:p,button:'jump',newButtonState})};
 open();events.tick();assert.equal(p.impulses.length,1);assert.equal(wear,1);
 p.dimension.id=end;events.playerDimensionChange({player:p});
 for(let i=0;i<3;i++){open();events.tick()}
 assert.equal(api.size,0);assert.equal(p.impulses.length,1);assert.equal(wear,1);
 p.dimension.id=nether;open();events.tick();assert.equal(p.impulses.length,2);
});
test('Kinetic jump releases only the boot effect, preserving other effects and players',()=>{
 const {players,events}=runtime('KineticLeap','registerKineticLeap()');
 const a=person('A',nether), b=person('B',end);
 players.push(a,b);events.tick();assert.equal(a.effect.amplifier,2);assert.equal(b.effect,undefined);
 a.dimension.id=end;events.playerDimensionChange({player:a});assert.equal(a.effect,undefined);
 b.dimension.id=over;events.tick();assert.equal(b.effect.amplifier,2);
 events.effectAdd({entity:b,effectType:'minecraft:jump_boost'});b.effect={amplifier:2,duration:180};
 b.dimension.id=end;events.playerDimensionChange({player:b});events.tick();
 assert.equal(b.effect.duration,180);assert.equal(a.effect,undefined);
});
test('Primordial terrain assist is blocked for every supported material only in the Umbral',()=>{
 const terrain=runInNewContext(source('equipment/PrimordialTotem')+'\n({canopyBlocks,canopyImpulse})');
 const {api}=runtime('PrimordialTotem','canopy',terrain);
 for(const material of terrain.canopyBlocks){
  const p=person('A',end);p.dimension.getBlock=()=>({typeId:material});
  api(p);assert.equal(p.impulses.length,0);p.dimension.id=over;api(p);assert.equal(p.impulses.length,1);
 }
});
test('The quest owns the lower HUD during the walk, per player',()=>{
 const show=runInNewContext(policy+'\nshowEquipmentHint');
 const p=person('A','warland:el_pasado'),out=[];
 p.onScreenDisplay={setActionBar:s=>out.push(s)};p.hasTag=()=>false;
 p.getDynamicProperty=()=>'guide';show(p,'cooldown');assert.deepEqual(out,[]);
 p.getDynamicProperty=()=>'complete';show(p,'ok');assert.deepEqual(out,['ok']);
 p.dimension.id=end;show(p,'blocked');assert.equal(out.at(-1),'blocked');
});
