import {readFileSync as read} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const load=async name=>import('data:text/javascript;base64,'+read('packs/behavior_packs/WARLAND_BP/scripts/'+name+'.js').toString('base64'));
const {suitAt,rootHit,stoke,sneakEdge,damageFactor}=await load('forge-powers-rules');
const {WEAPONS,chargeAt,chargedDamage}=await load('java-combat-rules');
const root='packs/behavior_packs/WARLAND_Venue_BP/items/';
for(const [set,head] of Object.entries({raiz:'capucha',eco:'yelmo',corona:'diadema',brasa:'casco'})){
 test(set+' only a complete set works',()=>{
  const gear={Feet:'botas',Head:head,Chest:'coraza',Legs:'grebas'};
  const item=k=>'warland:'+gear[k]+'_'+set;
  assert.equal(suitAt(item),set);
  for(const slot of Object.keys(gear)){
   for(const wrong of [undefined,'warland:botas_eco','minecraft:diamond_helmet']){
    if(wrong!==item(slot))assert.equal(suitAt(k=>slot===k?wrong:item(k)),undefined);
   }
  }
 });
}
test('no refresh on the boundary and one hit per tick',()=>{
 const r={hits:[],cool:0};
 for(const n of [0,0,66,100])assert.equal(rootHit(r,n),false);
 assert(rootHit(r,109));assert.equal(r.cool,1009);
 for(const n of [900,922,1008,1009,1010])assert.equal(rootHit(r,n),false);
 assert(rootHit(r,1011));
});
test('only a charged sixth hit, no chain or secondary',()=>{
 const b={cool:0,heat:0,last:-1};
 for(let i=1;i<=5;i++){assert(!stoke(b,i,1));assert(!stoke(b,i,1));assert.equal(b.heat,i);}
 assert(!stoke(b,11,.999));assert(stoke(b,15,1));assert.equal(b.heat,0);
 assert(!stoke(b,514,1));assert.equal(b.heat,0);assert(!stoke(b,515,1));assert.equal(b.heat,1);
});
test('sneak release and close taps only, 60s cooldown',()=>{
 const c={tap:-100,cool:0};
 for(const n of [1,1,12])assert(!sneakEdge(c,n));
 assert(sneakEdge(c,22));assert(!sneakEdge(c,1221));assert(!sneakEdge(c,1222));assert(sneakEdge(c,1226));
});
test('reductions stay distinct',()=>{
 assert.equal(damageFactor('raiz','fall',false),.75);
 for(const f of ['fire','fireTick','campfire','soulCampfire','magma'])assert.equal(damageFactor('brasa',f,false),.4);
 assert.equal(damageFactor('brasa','lava',false),.7);
 assert.equal(damageFactor('eco','entityAttack',true),.9);
 assert.equal(damageFactor('eco','entityAttack',false),1);
});
for(const id of ['astral_spear','shadow_daggers','chitin_staff','telluric_hammer','void_scythe']){
 test(id+' damage and fill match native',()=>{
  const c=JSON.parse(read(root+id+'.json'))['minecraft:item'].components,w=WEAPONS['warland_meteor:'+id];
  assert.equal(c['minecraft:damage'].value+1,w.damage);
  const ticks=Math.round(20/w.speed);
  assert.equal(chargeAt(ticks,w.speed),1);assert(chargeAt(ticks-1,w.speed)<1);
  if(c['minecraft:cooldown'])assert.equal(ticks,c['minecraft:cooldown'].duration*20);
  assert(chargedDamage(1,0,chargeAt(1,w.speed),false)<.4);
 });
}
test('bow and spectral blade do not feed melee',()=>{
 for(const name of ['warland_meteor:horizon_bow','warland:espada_espectral_prueba'])assert(!WEAPONS[name]);
});
