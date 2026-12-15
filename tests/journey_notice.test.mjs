import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root=new URL('../packs/',import.meta.url);
const code=file=>readFileSync(new URL('behavior_packs/WARLAND_BP/scripts/'+file+'.js',root),'utf8')
 .replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
function setup(){
 const forms=[],start=[],messages=[],callbacks={},travel=[],fallback=[];
 const ctx=vm.createContext({
  InputPermissionCategory:{Movement:2,Camera:1},GameMode:{Spectator:'spec'},HudVisibility:{},warmPastIntro(){},FormCancelationReason:{UserBusy:'busy'},PAST:{filmTag:'film'},
  world:{getDynamicProperty:()=>true,afterEvents:{playerLeave:{subscribe:f=>callbacks.leave=f}}},
  system:{currentTick:0,runInterval(f){callbacks.tick=f}},
  ActionFormData:class {
   title(t){this.name=t;return this}
   body(t){this.text=t;return this}
   button(t){(this.buttons??=[]).push(t);return this}
   show(p){assert.equal(p.waiting,true);return new Promise((ok,fail)=>forms.push({id:p.id,form:this,ok,fail}))}
  },
  inPast:p=>p.past,away:()=>false,waitingInPast:p=>p.waiting===true,
  async waitingRoom(p,valid){if(!valid())return false;p.waiting=true;return true},saveOrigin(){},releaseRoom(){},

  async enterPast(p){travel.push(p.id);p.past=true;return true},
  async startPastFilm(p,first,archive,bridge,load){
   if(load){assert.equal(p.mode,'spec');assert.equal(load.debug().phase,'fading');load.handoff()}
   start.push(p.id);return true
  }
 });
 for(const file of ['journey-loading','journey-notice','first-journey'])vm.runInContext(code(file),ctx);
 function player(id,stage){
  const state=new Map([['warland:first_journey_v1',stage]]);
  return {id,name:id,isValid:true,mode:'survival',getGameMode(){return this.mode},setGameMode(mode){this.mode=mode},
    inputPermissions:{isPermissionCategoryEnabled:()=>true,setPermissionCategory(){}},removeTag(){},hasTag:()=>false,getComponent:()=>({currentValue:20}),camera:{fade(){}},
    getDynamicProperty:k=>state.get(k),setDynamicProperty:(k,v)=>state.set(k,v),
    onScreenDisplay:{getHiddenHudElements:()=>[],setHudVisibility(){},setActionBar:text=>messages.push(text)},sendMessage:text=>fallback.push(text)};
 }
 async function tick(t=0){ctx.system.currentTick+=t;callbacks.tick();await new Promise(resolve=>setImmediate(resolve))}
 return {forms,start,travel,messages,fallback,player,tick,request:ctx.requestFirstJourney,leave:callbacks.leave};
}
test('the first story waits, a busy client retries, dismissing is never consent',async()=>{
 const f=setup(),p=f.player('new');
 f.request(p,true);f.request(p);
 await f.tick(30);
 assert.equal(f.forms.length,1);
 let {form}=f.forms[0];
 assert.match(form.text,/Brillo al 100 %/);
 assert.match(form.text,/Audio ambiental, Efectos de sonido, Clima y Jugadores/);
 assert.deepEqual([...form.buttons],['Empezar','Ajustar primero']);
 await f.tick(2000);assert.deepEqual(f.travel,[]);
 f.forms[0].ok({canceled:true,cancelationReason:'busy'});await f.tick();
 await f.tick(40);assert.equal(f.forms.length,2);assert.deepEqual(f.messages,[]);
 f.forms[1].ok({canceled:true});await f.tick();
 await f.tick(150);assert.deepEqual(f.start,[]);assert.equal(f.forms.length,2);
 await f.tick(10);assert.equal(f.forms.length,3);assert.equal(f.messages.length,1);
 f.forms[2].ok({canceled:false,selection:0});await f.tick();await f.tick(200);
 assert.deepEqual(f.start,['new']);assert.deepEqual(f.travel,[]);
});
test('leaving and joining with the same id invalidates a late confirmation',async()=>{
 const f=setup();f.request(f.player('same'),true);await f.tick(40);
 f.leave({playerId:'same'});f.request(f.player('same'),true);
 f.forms[0].ok({selection:0,canceled:false});await f.tick(40);
 assert.deepEqual(f.start,[]);assert.deepEqual(f.travel,[]);assert.equal(f.forms.length,2);
 f.forms[1].ok({selection:0,canceled:false});await f.tick();
 assert.deepEqual(f.start,['same']);
});
test('completed accounts, saved film and walking checkpoints skip setup',async()=>{
 const f=setup();
 for(const state of ['film','guide','complete'])f.request(f.player(state,state),true);
 await f.tick(50);assert.equal(f.forms.length,0);assert.deepEqual(f.start,['film']);
 assert.deepEqual(f.travel,['film','guide']);
});
test('a broken form falls back to the recommendations without stranding the player',async()=>{
 const f=setup();f.request(f.player('guest'),true);await f.tick(40);
 f.forms[0].fail(Error('fault'));await f.tick();await f.tick(40);
 f.forms[1].fail(Error('fault'));await f.tick();
 assert.match(f.fallback[0],/100 %/);await f.tick(230);assert.equal(f.start.length,0);
 await f.tick(10);assert.deepEqual(f.start,['guest']);
});
test('the RP only replaces this exact form and maps the correct native indices',async()=>{
 const f=setup();f.request(f.player('guest'),true);await f.tick(40);
 const ui=JSON.parse(readFileSync(new URL('resource_packs/WARLAND_Cajero_RP/ui/warland_book.json',root)));
 const {form}=f.forms[0],routes=Object.assign({},...ui.route.controls);
 const show="(#title_text = '"+form.name+"')";
 assert.equal(routes['notice@warland_book.notice'].bindings.at(-1).source_property_name,show);
 assert(routes['normal@server_form.long_form'].bindings.at(-1).source_property_name.includes('(not '+show+')'));
 const rows=ui.notice.controls.map(row=>Object.values(row)[0].text).filter(Boolean);
 assert(rows.slice(1).every(text=>form.text.includes(text)));
 const slots=ui.notice_choice.controls;
 assert.equal(slots.length,2);
 for(const [i,row] of slots.entries()){
  const entry=Object.values(row)[0];
  assert.equal(entry.offset[1],i===0?0:-1);
  assert.equal(entry.bindings.at(-1).source_property_name,"(#form_button_text = '"+form.buttons[i]+"')");
  assert(entry.controls[0].press.button_mappings.every(b=>b.to_button_id==='button.form_button_click'));
 }
});
function soundtrack(){
 const actions=[],state=new Map(),perms=new Map([[1,true],[2,true]]);
 const ctx=vm.createContext({
  InputPermissionCategory:{Camera:1,Movement:2},GameMode:{Spectator:'spec'},
  system:{currentTick:10},time:123,Date:{now:()=>ctx.time}
 });
 vm.runInContext(code('journey-loading').replace('const LOCAL_CUE=false;','const LOCAL_CUE=true;'),ctx);
 const p={isValid:true,mode:'survival',getGameMode(){return this.mode},setGameMode(mode){this.mode=mode},
  getDynamicProperty:k=>state.get(k),setDynamicProperty:(k,v)=>state.set(k,v),
  onScreenDisplay:{getHiddenHudElements:()=>[]},
  inputPermissions:{isPermissionCategoryEnabled:k=>perms.get(k),setPermissionCategory:(k,v)=>perms.set(k,v)},
  camera:{fade:options=>actions.push(['black',options.fadeTime.holdTime])},
  runCommand:cmd=>actions.push([cmd]),
  playSound:(sound,o)=>{actions.push([sound,o.loopCount]);return {id:'abc',stop:()=>actions.push(['stop']),fade:(s,v)=>actions.push(['fade',s,v])}}
 };
 return {ctx,p,actions,perms,state};
}
test('one private loop, one four-second fade and no early reveal on a slow clock',()=>{
 const {ctx,p,actions,perms}=soundtrack(),load=ctx.openLoading(p);
 assert.equal(p.mode,'spec');assert.equal(perms.get(2),false);assert.equal(perms.get(1),true);
 assert.equal(load.settled(),false);ctx.system.currentTick+=30;ctx.time+=1500;
 assert.equal(load.settled(),true);load.prompt();
 assert.equal(load.ready(),false);load.start();load.start();load.cover();
 assert.deepEqual(actions,[['warland.past.loading',-1],['black',2],['fade',4,0]]);
 ctx.system.currentTick+=80;assert.equal(load.ready(),false);
 ctx.time+=4000;ctx.system.currentTick--;assert.equal(load.ready(),false);
 ctx.system.currentTick++;assert.equal(load.ready(),true);
 load.cover();load.finish(true);load.finish(true);
 assert.deepEqual(actions.slice(3),[['black',2],['stop'],['black',0]]);
});
test('an interrupted notice restores the original game mode and movement on recovery',()=>{
 const {ctx,p,perms,actions}=soundtrack();
 p.mode='creative';perms.set(1,false);ctx.openLoading(p);
 const saved=ctx.restoreLoading(p);assert.equal(saved.mode,'creative');
 assert.equal(p.mode,'creative');assert.equal(perms.get(1),false);assert.equal(perms.get(2),true);
 assert.deepEqual(actions.at(-1),['stopsound @s warland.past.loading']);
 assert.equal(ctx.restoreLoading(p),undefined);
});

test('a private request waits for the room and for the busy response, then keeps the same sound',()=>{
 const {ctx,p,actions}=soundtrack(),load=ctx.openLoading(p);
 assert.deepEqual(actions,[]);
 ctx.system.currentTick+=32;
 assert(!load.settled());
 ctx.time+=1600;assert(load.settled());
 load.prompt();ctx.system.currentTick+=4;load.cover();load.busy();
 ctx.system.currentTick+=45;load.cover();assert.deepEqual(actions,[]);
 load.prompt();ctx.system.currentTick+=10;load.cover();
 assert.equal(load.debug().attempts,1);
 load.acknowledge();load.prompt();load.busy();
 for(let i=0;i<100;i++){ctx.system.currentTick+=10;load.cover()}
 assert.deepEqual(actions,[['warland.past.loading',-1]]);
 load.start();load.finish(true);
 assert.equal(actions.filter(([a])=>a==='stop').length,1);
});
test('lost requests and invalid handles recover during an open form and never during fade',()=>{
 for(const fault of ['throw','invalid','missing','lost']){
  const {ctx,p}=soundtrack(),load=ctx.openLoading(p);
  let calls=0,active=0,handle;
  p.playSound=()=>{
   calls++;
   if(calls===1&&fault==='throw')throw Error('loading');
   if(calls===1&&fault==='missing')return;
   active++;
   handle={id:'s'+calls,isValid:calls>1||fault!=='invalid',stop(){active--},fade(){}};
   return handle;
  };
  ctx.system.currentTick+=32;ctx.time+=2000;load.prompt();
  ctx.system.currentTick+=10;load.cover();
  assert.equal(calls,1);
  if(fault==='lost')handle.isValid=false;
  ctx.system.currentTick+=10;load.cover();assert.equal(calls,1);
  ctx.system.currentTick+=10;load.cover();assert.equal(calls,2);
  assert.equal(load.debug().soundId,'s2');assert.equal(active,1);
  ctx.system.currentTick+=40;load.cover();assert.equal(calls,2);
  load.start();handle.isValid=false;ctx.system.currentTick+=25;load.cover();
  load.finish(true);load.cover();assert.equal(calls,2);assert.equal(active,0);
 }
});
test('a late busy reply detaches its old handle and a closed player cannot start audio',()=>{
 const {ctx,p,actions}=soundtrack(),load=ctx.openLoading(p);
 ctx.system.currentTick+=32;ctx.time+=2000;load.prompt();
 ctx.system.currentTick+=10;load.cover();load.busy();
 assert.deepEqual(actions,[['warland.past.loading',-1],['stop']]);
 ctx.system.currentTick+=40;load.cover();load.prompt();ctx.system.currentTick+=10;load.cover();
 assert.equal(load.debug().attempts,2);
 load.finish(false);load.prompt();ctx.system.currentTick+=40;load.cover();
 assert.equal(load.debug().attempts,2);
});
test('black cover stays current for all ten click offsets during the fade',()=>{
 for(let offset=0;offset<10;offset++){
  const {ctx,p}=soundtrack(),q=ctx.openLoading(p);
  ctx.time+=2000;ctx.system.currentTick=50+offset;q.prompt();q.start();
  for(let i=0;i<80;i++){
   if(ctx.system.currentTick%10===0)q.cover();
   assert(ctx.system.currentTick-q.debug().lastCover<10);
   ctx.system.currentTick++;
  }
  q.finish(true);
 }
});
