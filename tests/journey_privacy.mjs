import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const dir=new URL('../packs/behavior_packs/WARLAND_BP/scripts/',import.meta.url);
const ctx=vm.createContext({console});
for(const f of ['past-policy','journey-privacy']){
 const js=readFileSync(new URL(f+'.js',dir),'utf8').replace(/^import .+$/gm,'').replace(/\bexport /g,'');
 vm.runInContext(js,ctx);
}
const player=id=>({id,nameTag:id,isValid:true,location:{x:250,y:64,z:-782},dimension:{id:'warland:el_pasado'},stage:'guide',
 tags:new Set(),hasTag(t){return this.tags.has(t)},getDynamicProperty(){return this.stage},
 getEffect(){return this.effect},addEffect(type,duration,o){assert.equal(o.showParticles,false);assert.equal(type,'invisibility');this.effect={duration,...o}},
 removeEffect(){delete this.effect},playAnimation(n,o){this.mask=o.players.map(p=>p.id)}});
const sync=(players,t)=>ctx.syncVisitors(players,t,p=>{p.nameTag='Team '+p.id});
test('Guide and film stay anonymous to each other, not the market or an unrelated player',()=>{
 const a=player('a'),b=player('b'),c=player('c'),d=player('d');
 b.stage='film';c.location={x:4104,y:160,z:4104};d.dimension.id='minecraft:overworld';
 sync([a,b,c,d],0);
 assert.equal(a.nameTag,'§r');assert.equal(b.nameTag,'§r');assert.equal(c.nameTag,'c');assert.equal(d.nameTag,'d');
 assert.equal(a.mask.join(),'b');assert.equal(b.mask.join(),'a');assert.ok(!c.effect&&!d.effect);
 a.stage='complete';a.tags.add('warland_lobby_cinematic');a.dimension.id='minecraft:overworld';
 a.effect.duration-=5;sync([a,b],5);
 assert.ok(!a.effect);assert.equal(a.nameTag,'§r');assert.ok(b.effect);
 a.tags.clear();sync([a,b],10);assert.equal(a.nameTag,'Team a');
});
test('No removal or refresh of other potions, even if received during the tour',()=>{
 const e=player('e'),f=player('f'),potion={duration:2000,amplifier:0};
 e.effect=potion;sync([e,f],100);assert.equal(e.effect,potion);
 f.effect=potion;e.stage=f.stage='complete';sync([e,f],110);
 assert.equal(e.effect,potion);assert.equal(f.effect,potion);
});
test('Private armour mask expires even if a session stops',()=>{
 const a=JSON.parse(readFileSync(new URL('../../../resource_packs/WARLAND_Lobby_RP/animations/past_visitor.json',dir),'utf8')).animations['animation.warland.past.visitor'];
 assert.equal(a.loop,false);assert.ok(a.animation_length<1.5);
 for(const name of ['head','body','rightItem','leftItem'])assert.equal(a.bones[name].scale,0);
});
