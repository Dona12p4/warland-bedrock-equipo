import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root='packs/resource_packs/WARLAND_Dark_RP/';
const source=path=>fs.readFileSync(path,'utf8');
const art=name=>JSON.parse(source(root+name+'.json'));
const pos=(x,z=0,y=1)=>({x,y,z});
function cave(){
 const system={currentTick:100},events=new Proxy({},{get:()=>({subscribe(){}})});
 const ctx=vm.createContext({world:{afterEvents:events,beforeEvents:events},system,EntityDamageCause:{entityAttack:'hit'}});
 vm.runInContext((source('packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-impact.js')+'\n'+source('packs/behavior_packs/WARLAND_Dark_BP/scripts/cave-life.js'))
  .replace(/^import .*$/gm,'').replace(/\bexport /g,'')+'\nObject.assign(globalThis,{actors,hurt});',ctx);
 const players=[],hits=[],wall={x:Infinity};
 const dim={id:'minecraft:the_end',getPlayers:()=>players,getBlock:p=>{
  const solid=p.y<1||Math.floor(p.x)===wall.x;
  return {isAir:!solid,isSolid:solid};
 },spawnParticle(){},playSound(){},isChunkLoaded:()=>true};
 function player(x,mode='Survival'){
  const p={id:String(players.length),location:pos(x),dimension:dim,isValid:true,hasTag:()=>false,getGameMode:()=>mode,
   getComponent:()=>({currentValue:20}),applyDamage:n=>{hits.push([p.id,n]);return true},applyKnockback(){},addEffect(){}};
  players.push(p);return p;
 }
 function mob(name,x){
  const m={id:name+x,typeId:'warland:'+name,location:pos(x),isValid:true,setProperty:(_,q)=>m.pose=q,
   getProperty:()=>m.pose,getVelocity:()=>pos(0,0,0),setRotation(){},applyImpulse:v=>m.motion=v,
   teleport:v=>m.location=v,triggerEvent(){}};
  const s={mob:m,name,dim,a:m.location,wait:0,mode:null};
  ctx.actors.set(m.id,s);return s;
 }
 return {ctx,dim,players,hits,wall,player,mob};
}

test('Sierpe persigue a 30 bloques, recuerda solo el último punto visible durante 3 s y respeta el límite',()=>{
 const {ctx,players,player,mob,wall}=cave(),p=player(30),s=mob('sierpe',0);
 ctx.think(s,players,100);assert.equal(s.chase,p);assert.equal(s.mob.pose,2);assert.ok(s.mob.motion.x>0);
 p.location.x=33;wall.x=18;ctx.think(s,players,110);assert.equal(s.lastSeen.x,30);assert.ok(s.searching);
 ctx.think(s,players,161);assert.equal(s.chase,null);
 wall.x=Infinity;p.location.x=48;ctx.think(s,players,171);assert.equal(s.chase,null);
});
test('Solo las flores cerca del mineral despiertan y atacan al minero. Piedra y creativo no cuentan',()=>{
 const {ctx,players,player,mob}=cave(),p=player(6),b=player(1),c=player(2,'Creative');
 const rose=mob('mordebrote',0),far=mob('mordebrote',32);
 ctx.disturbFlowers(p,'minecraft:stone',pos(5));ctx.disturbFlowers(c,'warland:veta_eco',pos(5));
 ctx.think(rose,players,100);assert.equal(rose.mob.pose,3);
 ctx.disturbFlowers(p,'warland:umbral_fulgurita',pos(5));ctx.think(rose,players,110);ctx.think(far,players,110);
 assert.equal(rose.chase,p);assert.notEqual(rose.chase,b);assert.equal(far.mob.pose,3);
 ctx.think(rose,players,360);assert.equal(rose.mob.pose,3);assert.equal(rose.chase,null);
});
test('Los dos defensores persiguen al atacante, incluso si antes estaban escondidos. La provocación caduca',()=>{
 const {ctx,players,player,mob}=cave(),attacker=player(13),witness=player(1),queen=mob('regente',0);
 const passive=mob('candil',0),neutral=mob('cascajo',-1),far=mob('cascajo',25);
 passive.hide=200;ctx.provoke(queen.mob,attacker);
 for(const s of [passive,neutral]){
  ctx.think(s,players,101);assert.equal(s.chase,attacker);assert.notEqual(s.chase,witness);assert.equal(s.hide,0);
 }
 assert.ok(!ctx.hurt.has(far.mob.id));
 ctx.system.currentTick=341;ctx.think(passive,[],341,[]);assert.ok(!ctx.hurt.has(passive.mob.id));assert.equal(passive.chase,null);
});
test('El segundo defensor no malgasta su golpe y otro atacante no hereda su turno',()=>{
 const {ctx,player,mob}=cave(),p=player(2),q=player(3),boss=mob('regente',1);
 const a=mob('candil',0),b=mob('cascajo',1);
 ctx.provoke(boss.mob,p);
 assert.ok(ctx.guardReady(a,p,100));assert.ok(!ctx.guardReady(b,p,100));
 assert.ok(!ctx.guardReady(b,p,110));assert.ok(ctx.guardReady(b,p,120));
 ctx.provoke(boss.mob,q);assert.ok(ctx.guardReady(a,q,120));
});
test('Cascajo avanza al apuntar tras un empujón, sin alargar las pinzas ni cruzar un borde',()=>{
 const {ctx,player,mob,hits,dim}=cave(),p=player(2.77),s=mob('cascajo',0);
 ctx.provoke(mob('regente',2).mob,p);ctx.warning(s,p,100);
 ctx.animate(s,3);assert.ok(s.mob.motion.x>0);
 s.mob.motion=null;
 dim.getBlock=()=>({isSolid:false,isAir:true});ctx.animate(s,8);
 assert.equal(s.mob.motion,null);
 ctx.animate(s,14);assert.equal(hits.length,0);
});
test('Onda expansiva anclada al punto de contacto, una vez por persona y sin daño tras muros o fuera de altura',()=>{
 const {ctx,player,mob,wall,hits}=cave(),s=mob('regente',0);
 const close=player(23),edge=player(31);player(14);player(33);player(21,'Creative');player(22,'Spectator');player(24).location.y=6;
 wall.x=18;const at=pos(22,0,1.4);
 ctx.shockwave(s,at,203);assert.deepEqual(hits,[[close.id,7]]);
 for(let t=204;t<=210;t++)ctx.shockwave(s,at,t);
 assert.deepEqual(hits,[[close.id,7],[edge.id,7]]);
});
test('La onda reintenta un impacto rechazado y no lo duplica si el siguiente tick repite fotograma',()=>{
 const {ctx,player,mob}=cave(),p=player(1),s=mob('regente',0);
 let calls=0;
 p.applyDamage=()=>++calls===3;
 for(const t of [203,204,205,205,206,207,208,209,210])ctx.shockwave(s,pos(0),t);
 assert.equal(calls,3);
});
test('El Pescador elige una carrera por suelo firme aun al caer justo bajo su hilo',()=>{
 const {ctx,mob}=cave(),s=mob('pescador',0);
 s.a=pos(0,0,1.5);s.mode='floor';s.start=0;s.runTo=ctx.runway(s,pos(0));s.replan=0;
 let distance=0,t=0;
 while(s.mode==='floor'&&t<150){
  const p=s.mob.location;ctx.returnToBranch(s,t++);
  const q=s.mob.location;
  if(s.mode==='floor'){assert.equal(q.y,1);distance+=Math.hypot(q.x-p.x,q.z-p.z)}
 }
 assert.equal(s.mode,'climb');assert.ok(t>30&&distance>6);
});
test('El Pescador articula ocho patas, apoya cuatro y alterna los tarsos sin atravesar el piso',()=>{
 const desc=art('entity/pescador.entity')['minecraft:client_entity'].description;
 assert.ok(desc.scripts.animate.some(t=>t.correr?.endsWith('== 10')));
 assert.ok(desc.scripts.animate.some(t=>t.plegar?.endsWith('!= 10')));
 const clips=art('animations/pescador.animation').animations;
 assert.ok(clips[desc.animations.plegar].bones.aracnido.scale.every(x=>x<.01));
 const {bones}=art('animations/pescador.animation').animations['animation.warland.pescador.correr'];
 for(const k of Object.keys(bones).filter(n=>n.startsWith('raiz_')))assert.ok(bones[k].scale.every(x=>x<.01));
 const feet=Object.keys(bones).filter(k=>k.endsWith('_tarso'));assert.equal(feet.length,8);
 const counts=[];
 for(const t of Object.keys(bones[feet[0]].rotation)){
  let contact=0;
  for(const toe of feet){
   const base=toe.slice(0,-6),side=base.includes('_izq_')?-1:1;
   const angles=['muslo','rodilla','tarso'].map(k=>-side*bones[base+'_'+k].rotation[t][2]*Math.PI/180);
   const [a,b,c]=angles;
   const y=10+8*Math.sin(a)+11*Math.sin(a+b)+3*Math.sin(a+b+c);
   assert.ok(y>=.66&&y<=3.78);if(y<.7)contact++;
  }
  counts.push(contact);
 }
 assert.ok(Math.min(...counts)>=4&&counts.includes(4));
 const gait=art('animations/sierpe.animation').animations['animation.warland.sierpe.reptar'].bones;
 for(const [k,[x,y,z]] of Object.entries(gait.pie_der.position)){
  const [otherX,otherY,otherZ]=gait.mano_izq.position[k];
  assert.ok(x+otherX===0&&y===otherY&&z===otherZ);
 }
 assert.ok(gait.mano_der.position['0.0'][1]>1.8&&gait.mano_izq.position['0.0'][1]===0);
});

test('Daño directo a una criatura escondida. Solo responde la golpeada contra su atacante',()=>{
 for(const [name,hit] of [['candil',13],['cascajo',14],['mordebrote',10]]){
  const {ctx,players,player,mob,hits}=cave(),p=player(1.8),q=player(.5),s=mob(name,0),b=mob('candil',6);
  s.hide=220;s.flee=160;
  ctx.provoke(s.mob,p);
  assert.equal(s.hide,0);assert.equal(s.flee,0);assert(!ctx.hurt.has(b.mob.id));
  ctx.disturbFlowers(q,'minecraft:iron_ore',pos(1));
  ctx.think(s,players,105);assert.equal(s.target,p);assert.equal(s.mode,'strike');
  ctx.animate(s,hit);assert.equal(hits.length,1);assert.equal(hits[0][0],p.id);assert(hits[0][1]>0);
  ctx.system.currentTick=400;ctx.animate(s,80);ctx.think(s,players,400);
  assert.ok(!ctx.hurt.has(s.mob.id));
 }
});
test('Mordebrote responde al mineral de la sala, no a las rocas comunes ni a otra planta',()=>{
 const {ctx,player,mob}=cave(),p=player(16),s=mob('mordebrote',0);
 for(const id of ['minecraft:coal_ore','minecraft:deepslate_diamond_ore','minecraft:nether_gold_ore','minecraft:quartz_ore',
 'minecraft:ancient_debris','minecraft:redstone_ore','minecraft:lit_redstone_ore','minecraft:amethyst_cluster','warland:nacar_drusa','warland:umbral_lagrima',
 'warland:umbral_fulgurita','warland:umbral_resina','warland:nacar_cuarzo','warland:veta_corona','warland:veta_brasa','warland:veta_eco','warland:ambar_en_raiz','warland_meteor:core']){
  s.miner=null;ctx.disturbFlowers(p,id,pos(17));assert.equal(s.miner,p,id);
 }
 s.miner=null;
 for(const id of ['minecraft:stone','minecraft:deepslate','minecraft:air','warland:umbral_stone','warland:umbral_sombrilla'])ctx.disturbFlowers(p,id,pos(2));
 ctx.disturbFlowers(p,'minecraft:gold_ore',pos(1,0,14));assert.equal(s.miner,null);
});
