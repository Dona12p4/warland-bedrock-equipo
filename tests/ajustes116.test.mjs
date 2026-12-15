import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root='packs/resource_packs/WARLAND_Impostor_RP/';
const json=n=>JSON.parse(fs.readFileSync(root+n+'.json'));
const rig=json('models/entity/impostor.geo')['minecraft:geometry'];
const clips=json('animations/impostor.animation').animations;
test('Ambos modelos pisan con lados contrarios y los bucles son continuos',()=>{
 for(const geo of rig)for(const name of ['walk','run','jump']){
  const clip=clips['animation.warland.impostor.'+name],bones=clip.bones;
  for(const [n,part] of Object.entries(bones)){
   assert(geo.bones.some(b=>b.name===n));
   const track=part.rotation??part.position;
   assert.deepEqual(track['0']??track['0.0'],track[String(clip.animation_length)]??track[clip.animation_length.toFixed(1)]);
  }
  const angle=(n,t)=>bones[n].rotation[t][0];
  const phases=Object.keys(bones.leftarm.rotation);
  for(const k of phases){
   assert.equal(angle('rightarm',k)+angle('leftarm',k),0);
   assert(angle('leftarm',k)*angle('leftleg',k)<=0);
   assert(angle('rightarm',k)*angle('rightleg',k)<=0);
  }
  assert(phases.some(k=>angle('leftleg',k)>12)&&phases.some(k=>angle('leftleg',k)<-12));
  if(name!=='jump')assert.equal(clip.anim_time_update,'variable.wl_cycle');
 }
 const scripts=json('entity/impostor.entity')['minecraft:client_entity'].description.scripts;
 assert.match(scripts.pre_animation.join(''),/query\.delta_time.*query\.ground_speed.*stride_speed.*variable\.wl_cycle/);
 const controls=json('animation_controllers/impostor.animation_controllers');
 assert.doesNotMatch(JSON.stringify([controls,clips]),/modified_move_speed|modified_distance_moved/);
});
test('Caminata sincronizada por distancia, sin envíos quieto ni paso falso tras TP',()=>{
 const src=fs.readFileSync('packs/behavior_packs/WARLAND_Impostor_BP/scripts/movement.js','utf8');
 const sample=vm.runInNewContext(src.slice(src.indexOf('export function sampleStride'),src.indexOf('system.runInterval(')).replace('export ','')+';sampleStride');
 const state={},sent={},e={location:{x:0,z:0},dimension:{id:'test'},isOnGround:true,getVelocity:()=>({y:.3}),getProperty:()=>false,setProperty:(k,v)=>{sent[k]=v;writes++}};
 let writes=0;
 for(let i=0;i<100;i+=2)sample(e,state,i);
 assert.equal(writes,2);
 e.location.x=.4;sample(e,state,100);assert.equal(sent['warland:stride_speed'],8);
 e.isOnGround=false;sample(e,state,102);assert.equal(sent['warland:airborne'],true);
 e.isOnGround=true;e.location.x=60;sample(e,state,104);assert.equal(sent['warland:stride_speed'],0);assert.equal(sent['warland:airborne'],false);
});
test('Los 53 retratos de los logros existen y tienen un PNG con dimensiones válidas',()=>{
 const doc=JSON.parse(fs.readFileSync('packs/resource_packs/WARLAND_UmbralLoading_RP/ui/hud_screen.json'));
 const cards=Object.entries(Object.assign({},...doc.root_panel.modifications[0].value)).filter(([key])=>key.startsWith('wl_discovery_')).map(([,a])=>Object.assign({},...a.controls[0].plate.controls).portrait);
 assert.equal(cards.length,53);
 const packs='packs/resource_packs/';
 for(const c of cards){
  const png=fs.readdirSync(packs).map(f=>packs+f+'/'+c.texture+'.png').find(f=>fs.existsSync(f));
  assert(png,c.texture);
  const b=fs.readFileSync(png);assert.equal(b.toString('ascii',1,4),'PNG');assert(b.readUInt32BE(16)>0&&b.readUInt32BE(20)>0);
 }
});

test('Solo el golpe acotado a las grutas compensa equipo vanilla conservando resistencia, bloqueo y autoría',()=>{
 let before,damage,cause='entityAttack',block=false;
 const vmContext={world:{beforeEvents:{entityHurt:{subscribe:f=>before=f}}},
   EntityDamageCause:{entityAttack:cause},EquipmentSlot:{Head:0,Chest:1,Legs:2,Feet:3}};
 const src=fs.readFileSync('packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-impact.js','utf8');
 const {caveHit,residual}=vm.runInNewContext(src.replace(/^import .*$/gm,'').replace(/\bexport /g,'')+';({caveHit,residual})',vmContext);
 const set=['helmet','chestplate','leggings','boots'].map(kind=>({typeId:'minecraft:netherite_'+kind,getComponent:()=>({getEnchantment:()=>({level:4})})}));
 const mob={id:'a'},player={id:'p',getComponent:()=>({getEquipment:i=>set[i]}),applyDamage(amount,ds){
  const e={hurtEntity:player,damageSource:ds,damage:amount*residual(amount,20,12,16)*.8,cancel:block};
  before(e);damage=e.damage;return !e.cancel;
 }};
 for(const n of [2,3,5,6,7]){
  assert(caveHit(mob,player,n));assert(Math.abs(damage-n*.8)<.00001);
  player.applyDamage(n,{cause,damagingEntity:mob});assert(damage<n*.2);
 }
 block=true;assert(!caveHit(mob,player,7));assert(damage<1);
 block=false;set[0].typeId='warland:custom_armor';assert(caveHit(mob,player,7));assert(damage<1);
});
