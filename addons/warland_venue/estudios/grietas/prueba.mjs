// Ejecutar con node prueba.mjs. Compila solamente en el directorio temporal.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root=path.resolve(import.meta.dirname,'../..'),temp=await mkdtemp(path.join(tmpdir(),'venue-kinetic-'));
try{
  execFileSync(path.join(root,'node_modules/.bin/tsc'),['--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','--strict','--skipLibCheck','--rootDir',root,'--outDir',temp,path.join(import.meta.dirname,'KineticLeap.ts')]);
  await writeFile(path.join(temp,'package.json'),'{"type":"module"}');
  const compiled=path.join(temp,'src/bedrock/KineticLeap.js');
  const callbacks={};let loop;
  const signal=name=>({subscribe:fn=>{callbacks[name]=fn;}});
  class Player{}
  const system={currentTick:0,runInterval:fn=>{loop=fn;}};
  const p=Object.assign(new Player(),{id:'estudio',dimension:{id:'overworld'},location:{y:64},isOnGround:true,isSprinting:true,isJumping:false,isSneaking:false,
    boots:1,props:new Map(),vy:.62,getGameMode:()=>'survival',getVelocity(){return {y:this.vy};},
    getComponent(key){if(key==='minecraft:equippable')return {getEquipmentSlot:()=>this.slot,getEquipment:()=>({typeId:'minecraft:iron_boots',getDynamicProperty:()=>this.boots})};},
    getDynamicProperty(k){return this.props.get(k);},setDynamicProperty(k,v){this.props.set(k,v);},
    getEffect(){return this.effect;},removeEffect(){delete this.effect;},
    addEffect(type,duration,{amplifier}){callbacks.effectAdd({entity:this,effectType:'minecraft:'+type});
      return this.effect={amplifier,duration};}});
  const world={getAllPlayers:()=>[p],afterEvents:{playerLeave:signal('leave'),playerDimensionChange:signal('dimension'),entityDie:signal('die')},
    beforeEvents:{effectAdd:signal('effectAdd'),entityHurt:signal('hurt')}};
  globalThis.kineticHarness={Player,system,world,EquipmentSlot:{Feet:'Feet'},GameMode:{Spectator:'spectator'},EntityDamageCause:{fall:'fall'}};
  const stub='data:text/javascript,'+encodeURIComponent('export const {Player,system,world,EquipmentSlot,GameMode,EntityDamageCause,ItemStack}=globalThis.kineticHarness;');
  await writeFile(compiled,(await readFile(compiled,'utf8')).replace('@minecraft/server',stub));
  const {registerKineticLeap,KINETIC,landingDamage}=await import(pathToFileURL(compiled));registerKineticLeap();
  const tick=()=>{system.currentTick++;if(p.effect&&--p.effect.duration===0)delete p.effect;loop();};
  function ground(){p.location.y=64;p.isOnGround=true;p.isJumping=false;tick();}
  function air(vy){p.vy=vy;p.location.y=64+vy;p.isOnGround=false;p.isJumping=true;tick();}
  const other={translate:'custom.example'};
  p.slot={typeId:'minecraft:leather_boots',nameTag:'§bBotas de prueba · Impulso Cinético II',hasItem:()=>true,
    getDynamicProperty:()=>2,lore:[{text:'§7Altura 3,5 bloques · Recarga 5 s'},other],
    getRawLore(){return this.lore.map(l=>typeof l==='string'?{text:l}:l);},getLore(){return this.lore.map(l=>typeof l==='string'?l:l.text??JSON.stringify(l));},setLore(lore){this.lore=lore;}};
  ground();assert.equal(p.effect.amplifier,1);
  for(let i=0;i<30;i++){tick();assert.equal(p.effect.amplifier,1);}
  assert.deepEqual(p.slot.lore,['§7Salto mejorado III · Recarga 5 s',other]);
  assert.equal(p.props.size,0);
  air(.62);assert.equal(p.effect,undefined);
  const cd=JSON.parse(p.props.get(KINETIC.cooldown));assert.equal(cd.expires-cd.started,5000);
  ground();assert.equal(p.effect,undefined);air(.42);assert.equal(JSON.parse(p.props.get(KINETIC.cooldown)).started,cd.started);
  p.props.clear();p.isSneaking=true;ground();assert.equal(p.effect,undefined);
  p.isSneaking=false;p.isSprinting=false;ground();assert.equal(p.effect,undefined);
  p.isSprinting=true;p.boots=undefined;ground();assert.equal(p.effect,undefined);
  p.boots=2;ground();assert.equal(p.effect.amplifier,2);
  p.boots=undefined;tick();assert.equal(p.effect,undefined);
  p.boots=2;ground();p.isSprinting=false;tick();assert.equal(p.effect,undefined);
  p.isSprinting=true;ground();p.addEffect('jump_boost',200,{amplifier:2});p.isSprinting=false;tick();
  assert.equal(p.effect.amplifier,2);assert.equal(p.effect.duration,199);
  p.isSprinting=true;ground();air(.72);assert.equal(p.effect.amplifier,2);assert.equal(p.props.size,0);
  delete p.effect;p.addEffect('jump_boost',200,{amplifier:0});ground();assert.equal(p.effect.amplifier,0);
  air(.52);assert.equal(p.effect.amplifier,0);assert.equal(p.props.size,0);delete p.effect;
  ground();air(.72);assert.ok(p.props.has(KINETIC.cooldown));
  for(const h of KINETIC.fallAllowance){
    assert.equal(landingDamage(1,64,64+h,64,h),0);
    assert.ok(landingDamage(8,64,64+h,56,h)>0);
  }
  p.location.y=66;tick();p.location.y=67.36;tick();ground();
  const e={hurtEntity:p,damage:1,damageSource:{cause:'fall'}};callbacks.hurt(e);assert.equal(e.cancel,true);
  const again={...e,cancel:false};callbacks.hurt(again);assert.equal(again.cancel,false);
  console.log('Impulso Cinético · carga en suelo, despegue, recarga, pociones ajenas y caída comprobados.');

}finally{await rm(temp,{recursive:true,force:true});}
