import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {AbilityTriggers,colossusImpactDamage,arc,inCollapse,globalAttackTicks,mortarFlightTicks,mortarLaunch,mortarWarningTicks} from '../src/core/ColossusAbilities.js';
const engine='data:text/javascript,'+encodeURIComponent(`
 export const EntityDamageCause={contact:'contact'}, EquipmentSlot={Offhand:'offhand',Mainhand:'mainhand'},
 GameMode={Survival:'survival',Adventure:'adventure',Creative:'creative'};
`);
registerHooks({resolve(s,c,n){return s==='@minecraft/server'?{url:engine,shortCircuit:true}:n(s,c);}});
const {ColossusAbilities,capColossusContact}=await import('../src/bedrock/ColossusAbilities.js');
const o={x:0,y:64,z:0},h={dx:0,dz:1};
const at=(x,z,y=64)=>({x,y,z});
const site=(id,x,z)=>({id,location:at(x,z)});
const cent='astral_centipede',geo='geode_colossus';

test('Los mismos dos flanqueadores cargan más de tres segundos; salir, cambiar de persona o atacar de frente corta la carga',()=>{
 const rules=new AbilityTriggers(0,0),a=site('a',2,0),b=site('b',-2,0),c=site('c',0,-3),front=site('f',0,4.8);
 for(let t=0;t<=60;t+=4){rules.observe([a,b,front],o,h,0,t);assert.equal(rules.choose(cent,[a,b,front],o,h,t),undefined);}
 rules.observe([a,c,front],o,h,0,64);assert.equal(rules.choose(cent,[a,c,front],o,h,64),undefined);
 for(let t=68;t<=128;t+=4)rules.observe([a,c,front],o,h,0,t);
 assert.equal(rules.choose(cent,[a,c,front],o,h,128).kind,'latigazo');
 rules.spend('latigazo',128);assert.equal(rules.choose(cent,[a,c,front],o,h,128),undefined);
});
test('Emboscada queda pendiente por cada 20%, elige al atacante real más cercano y descarta los golpes a distancia caducados',()=>{
 const rules=new AbilityTriggers(0,0),near=site('cerca',3,1),observer=site('mira',1,1),far=site('lejos',9,1);
 const players=[far,near,observer];
 for(const p of [far,near])rules.noteHit(p.id,false,2);
 rules.observe(players,o,h,4,3);
 for(let i=0;i<2;i++){
   assert.deepEqual(rules.choose(cent,players,o,h,4).targets[0],near.location);
   rules.spend('emboscada',5);
 }
 assert.equal(rules.choose(cent,players,o,h,6),undefined);
 for(const t of [8,30,55])rules.noteHit(far.id,true,t);
 assert.equal(rules.choose(cent,players,o,h,56),undefined);
 assert.equal(rules.choose(cent,[far],o,h,56).kind,'emboscada');
 assert.equal(rules.choose(cent,[far],o,h,111),undefined);
 const restored=new AbilityTriggers(400,4);restored.noteHit(far.id,false,400);restored.observe([far],o,h,4,402);
 assert.equal(restored.choose(cent,[far],o,h,402),undefined);
});
test('Desplome escoge el flanco numeroso, el rectángulo 4 × 6 gira con el animal y excluye el contrario',()=>{
 const rules=new AbilityTriggers(0,0),ps=[site('a',-2,0),site('b',-3,2),site('c',3,0)];
 assert.equal(rules.choose(geo,ps,o,h,1).side,-1);
 assert.ok(inCollapse(at(-4,3),o,h,-1));
 for(const outside of [at(.01,0),at(-4.01,0),at(-1,3.01),at(-1,1,67)])assert.ok(!inCollapse(outside,o,h,-1));
 assert.ok(inCollapse(at(3,4),o,{dx:1,dz:0},-1));
});
test('Mortero espera 18–22 s y prioriza jugadores a distancia o inmóviles a retaguardia; cuatro vuelos de 30 ticks',()=>{
 const rules=new AbilityTriggers(0,0,()=>0),rear=site('r',0,-4);
 for(let t=310;t<=360;t+=2)rules.observe([rear],o,h,0,t);
 assert.equal(rules.choose(geo,[rear],o,h,359),undefined);
 assert.equal(rules.choose(geo,[rear],o,h,360).kind,'mortero');
 rules.spend('mortero',360);assert.equal(rules.choose(geo,[rear],o,h,719),undefined);
 const late=new AbilityTriggers(0,0,()=>.999),far=site('f',0,12);
 assert.equal(late.choose(geo,[far],o,h,439),undefined);
 assert.equal(late.choose(geo,[far],o,h,440).kind,'mortero');
 assert.equal(globalAttackTicks,140);assert.deepEqual([0,1,2,3].map(mortarLaunch),[28,29,29,30]);
 assert.equal(mortarFlightTicks,30);assert.equal(mortarWarningTicks,16);
 const source=at(0,0,67.45),end=at(2,5,64.2);assert.deepEqual(arc(source,end,0),source);assert.deepEqual(arc(source,end,1),end);assert.ok(arc(source,end,.5).y>source.y);
});
function player(id,pos){
 return {id,location:pos,isValid:true,isSneaking:false,mode:'survival',shield:false,hits:[],effects:[],knock:[],
   getGameMode(){return this.mode;},getViewDirection(){return {x:-1,y:0,z:0};},getItemCooldown(){return 0;},
   getComponent(key){return key==='minecraft:health'?{currentValue:20}:{getEquipment:slot=>this.shield&&slot==='offhand'?{typeId:'minecraft:shield'}:undefined};},
   applyDamage(d,opt){assert.equal(opt.cause,'contact');const event={hurtEntity:this,damageSource:opt,damage:d};capColossusContact(event);this.hits.push(event.damage);return true;},
   applyKnockback(x,y){this.knock.push({x,y});},addEffect(id,t,o){this.effects.push([id,t,o.amplifier]);}};
}
function setup(kind,attack,players,target){
 const fx=[],mob={dimension:{getPlayers:()=>players,spawnParticle:(id,p)=>fx.push([id,p])}};
 const rules=new ColossusAbilities(0,0),t={...h,kind,position:o,paid:0},safe=(m,p)=>!p.protected;
 const cast=rules.choose(t,mob,0,safe,()=>64,attack,target);
 assert.ok(cast);rules.start(cast,0);
 return {cast,fx,render(n){rules.render(cast,mob,n,safe);}};
}
test('Latigazo anuncia antes de herir, aplica una sola vez, respeta protección, creativo y escudo orientado',()=>{
 const a=player('normal',at(4,0)),b=player('defendido',at(4,0)),c=player('protegido',at(1,1)),d=player('creativo',at(3,0)),e=player('magullado',at(-4,0));
 b.shield=b.isSneaking=e.shield=e.isSneaking=true;c.protected=true;d.mode='creative';
 const scene=setup(cent,'latigazo',[a,b,c,d,e],a.location);
 for(const n of [0,12,22])scene.render(n);
 assert.deepEqual(a.hits,[]);assert.ok(scene.fx.some(([id])=>id.endsWith('latigazo_ambar')));
 for(const n of [24,24,26,32,35,36,52])scene.render(n);
 assert.deepEqual(a.hits,[14]);assert.deepEqual(b.hits,[7]);assert.deepEqual(e.hits,[14]);assert.deepEqual(c.hits,[]);assert.deepEqual(d.hits,[]);
 assert.deepEqual(a.effects,[['blindness',30,0]]);assert.ok(a.knock[0].x.x>0);
});
test('Emboscada golpea la marca original tras 1,5 s aunque el atacante se aparte y solo emite una columna',()=>{
 const a=player('escapa',at(9,0)),b=player('entra',at(14,0));
 const scene=setup(cent,'emboscada',[a,b],a.location);
 for(let n=0;n<=28;n+=2)scene.render(n);
 assert.deepEqual(a.hits,[]);a.location=at(13,0);b.location=at(9,0);
 scene.render(32);scene.render(108);
 assert.deepEqual(a.hits,[]);assert.deepEqual(b.hits,[16]);assert.ok(b.knock[0].y>.5);
 assert.equal(scene.fx.filter(([id])=>id.endsWith('emboscada_granos')).length,1);
});
test('Desplome solo alcanza el costado anunciado y despide humo y lascas en el contacto',()=>{
 const a=player('atropellado',at(-2,0)),b=player('fuera',at(2,0));
 const scene=setup(geo,'desplome',[a,b],a.location);
 scene.render(30);assert.deepEqual(a.hits,[]);scene.render(34);scene.render(59);
 assert.deepEqual(a.hits,[18]);assert.deepEqual(b.hits,[]);assert.deepEqual(a.effects,[['slowness',40,1]]);
 assert.ok(a.knock[0].x.x<0);assert.equal(scene.fx.filter(([id])=>id.endsWith('desplome_humo')).length,3);
});
test('Mortero muestra los cuatro destinos antes de herir y conserva los impactos tras un tick saltado',()=>{
 const center=at(8,3),a=player('centro',center);
 const scene=setup(geo,'mortero',[a],center);
 for(let n=0;n<=56;n+=2)scene.render(n);
 assert.deepEqual(a.hits,[]);assert.equal(scene.cast.marks.length,4);
 assert.ok(scene.fx.some(([id])=>id.endsWith('mortero_esquirla')));assert.ok(scene.fx.some(([id])=>id.endsWith('mortero_marca')));
 scene.render(62);scene.render(70);assert.deepEqual(a.hits,[11]);
 assert.equal(scene.fx.filter(([id])=>id.endsWith('mortero_impacto')).length,4);
});

test('Impacto de jefe: las defensas conservan su orden hasta la inmunidad y el escudo escala con el golpe',()=>{
 for(const cap of [11,14,16,18]){
  let previous=-1;
  for(let i=0;i<=cap*100;i++){
   const residual=i/100,hit=colossusImpactDamage(residual,cap);
   assert.ok(hit>previous&&hit>=residual&&hit<=cap);previous=hit;
   assert.equal(colossusImpactDamage(residual/2,cap/2),hit/2);
  }
  assert.equal(colossusImpactDamage(0,cap),0);
  assert.equal(colossusImpactDamage(30,cap),cap);
 }
});
