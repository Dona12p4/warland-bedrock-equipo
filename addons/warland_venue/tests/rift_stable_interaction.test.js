import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const memory=code=>'data:text/javascript,'+encodeURIComponent(code);
const api=memory(`
  const signal=()=>({listeners:[],subscribe(f){this.listeners.push(f);return f;},unsubscribe(f){this.listeners=this.listeners.filter(l=>l!==f);},fire(e){for(const f of this.listeners)f(e);}});
  export const world={beforeEvents:{playerInteractWithBlock:signal(),playerBreakBlock:signal(),explosion:signal()},afterEvents:{
    blockContainerOpened:signal(),blockContainerClosed:signal(),playerLeave:signal()},props:new Map(),getDynamicProperty(k){return this.props.get(k);},setDynamicProperty(k,v){this.props.set(k,v);},
    dimension:{id:'minecraft:overworld',isChunkLoaded:()=>true,getPlayers:()=>[],getBlock(){return this.block;}},getDimension(){return this.dimension;}};
  export const GameMode={Spectator:'spectator'},Direction={},system={run:f=>f(),runInterval(f){this.sweep=f;return 1;},clearRun(){this.sweep=undefined;}},ItemStack=class{},Player=class{};
`);
const dep={
  '@minecraft/server':api,'@minecraft/server-ui':memory('export class ActionFormData{buttons=[];title(){return this;}body(){return this;}button(text){this.buttons.push(text);return this;}show(p){return p.show(this);}};export const FormCancelationReason={UserBusy: "busy"};'),
  './Forms.js':memory('export function showForm(){}'),'./Permissions.js':memory('export function requireVenueOperator(){}'),
  './Forge.js':memory('export function canDescribeArmor(){return true;}'),
  './RiftAnvilTransaction.js':memory('export const bookChoices=p=>p.choices??[],executeBookChoice=()=>({ok:true,message:"ok"}),isBookSample=i=>i?.sample===true,markBookSample=i=>i,recoverRiftAnvil=()=>{};'),
  './RiftBooks.js':memory('export const makeRiftBook=()=>{},readRiftBook=i=>i?.book;')
};
registerHooks({resolve(spec,context,next){return dep[spec]?{url:dep[spec],shortCircuit:true}:next(spec,context);}});
const {world,system}=await import(api);
const {retireLegacyTrialChests}=await import('../src/bedrock/RiftTrialChestRetirement.js');
const {registerTrialBooks,openHeldRiftBook}=await import('../src/bedrock/RiftBookTrial.js');
world.props.set('warland_venue:rift_chest_trials',JSON.stringify([{owner:'A',x:12,y:70,z:5}]));
retireLegacyTrialChests();registerTrialBooks();
const dimension={id:'minecraft:overworld'};
const block=(x,typeId='minecraft:chest',size=27)=>({x,y:70,z:5,typeId,dimension,offset:()=>block(x+1),getComponent:()=>({container:{size}})});
function touch(id,b,settings={}){
  const player={id,isValid:true,isSneaking:false,getGameMode:()=> 'survival',sendMessage(){}};
  const e={player,block:b,blockFace:'East',cancel:false,isFirstEvent:true,...settings};
  world.beforeEvents.playerInteractWithBlock.fire(e);return e.cancel;
}
test('Solo el dueño recupera el contenido de una antigua reserva',()=>{
  assert.equal(touch('A',block(12)),false);
  assert.equal(touch('B',block(12)),true);
  assert.equal(touch('A',block(12,'minecraft:chest',54)),true);
  assert.equal(touch('B',block(16)),false);
  assert.equal(touch('A',block(12),{cancel:true}),true);
  assert.equal(touch('A',{...block(12),dimension:{id:'minecraft:nether'}}),false);
  assert.equal(touch('B',block(10,'minecraft:stone'),{itemStack:{}}),true);
});
test('El libro especial deja pasar yunques, cofres ajenos al ensayo, clic normal y gestos ya cancelados',()=>{
  const player={id:'B',isValid:true,isSneaking:true,sendMessage(){}},book={book:{id:'astral_siphon',rank:1}};
  for(const type of ['anvil','chipped_anvil','damaged_anvil','chest','barrel','crafting_table'])
    assert.equal(touch('B',block(24,'minecraft:'+type),{player,itemStack:book}),false);
  assert.equal(touch('B',block(24,'minecraft:stone'),{itemStack:book}),false);
  assert.equal(touch('B',block(24,'minecraft:stone'),{player,itemStack:{}}),false);
  assert.equal(touch('B',block(24,'minecraft:stone'),{player,itemStack:book}),true);
  world.props.set('warland_venue:rift_book_trial','off');
  assert.equal(touch('B',block(24,'minecraft:stone'),{player,itemStack:book}),false);
});

test('La migración retira solo el cofre vacío registrado sin jugadores cerca y termina sus suscripciones',()=>{
  const chest=block(12),bag={size:27,emptySlotsCount:26};
  chest.below=()=>({typeId:'minecraft:stone'});chest.setType=t=>{chest.typeId=t;};chest.getComponent=()=>({container:bag});
  world.dimension.block=chest;system.sweep();
  assert.equal(chest.typeId,'minecraft:chest');assert.equal(touch('B',chest),true);
  bag.emptySlotsCount=27;world.dimension.getPlayers=()=>[{}];system.sweep();assert.equal(chest.typeId,'minecraft:chest');
  world.dimension.getPlayers=()=>[];system.sweep();assert.equal(chest.typeId,'minecraft:air');
  assert.equal(system.sweep,undefined);assert.equal(world.getDynamicProperty('warland_venue:rift_chest_trials'),undefined);
  assert.equal(touch('B',block(12)),false);retireLegacyTrialChests();assert.equal(system.sweep,undefined);
});

test('Antes de cobrar, cada botón empieza por el nombre traducible y distingue dos petos iguales',async()=>{
  world.props.delete('warland_venue:rift_book_trial');
  const key='item.warland_meteor:astral_light_chestplate.name';
  const items=[{book:{id:'counter_aegis',rank:1}},{localizationKey:key,nameTag:'Aurora'},{localizationKey:key,nameTag:'Alba'}];
  const p={id:'lector',isValid:true,selectedSlotIndex:0,level:15,getGameMode:()=> 'survival',getComponent:()=>({container:{getItem:i=>items[i]}}),
    choices:[1,2].map(targetSlot=>({kind:'apply',id:'counter_aegis',rank:targetSlot,upgrading:targetSlot===2,targetSlot,levels:targetSlot===2?10:5})),sendMessage(m){this.notice=m;},
    show(f){
      for(const i of [0,1]){
        const parts=f.buttons[i].rawtext;
        assert.deepEqual(parts[0],{translate:key});assert.match(parts[1].text,new RegExp('ranura '+(i+2)));
        assert.ok(parts[2].text.includes(items[i+1].nameTag));assert.match(parts.at(-1).text,i===0?/Aplicar Égida de Contraataque I · 5 niveles/:/Mejorar Égida de Contraataque I → II · 10 niveles/);
      }
      return {selection:1};
    }};
  await openHeldRiftBook(p);assert.ok(p.notice.rawtext.some(x=>x.translate===key));
  assert.ok(p.notice.rawtext.some(x=>x.text?.includes('Alba')));
});
