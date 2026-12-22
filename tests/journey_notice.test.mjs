import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root=new URL('../packs/',import.meta.url);
const code=file=>readFileSync(new URL('behavior_packs/WARLAND_BP/scripts/'+file+'.js',root),'utf8')
 .replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
function setup(){
 const forms=[],start=[],messages=[],callbacks={},travel=[],fallback=[];
 const ctx=vm.createContext({originReturnState:()=>1,
  registerPastFilmRecovery(){},InputPermissionCategory:{Movement:2,Camera:1},GameMode:{Spectator:'spec'},HudVisibility:{},warmPastIntro(){},FormCancelationReason:{UserBusy:'busy'},PAST:{filmTag:'film'},
  world:{getDynamicProperty:key=>key==='warland:beta_fresh_start_v1',afterEvents:{playerLeave:{subscribe:f=>callbacks.leave=f},playerSpawn:{subscribe:f=>callbacks.spawn=f}}},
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
test('a single welcome round for two existing accounts and a later visitor preserves unrelated data',async()=>{
 const f=setup(),players=['complete','film','guide'].map(st=>f.player(st,st));
 for(const player of players)player.setDynamicProperty('warland:my_progress',71);
 assert.equal(f.request(players[0],false),false);
 for(const p of players.slice(0,2)){assert(f.request(p,true));assert(f.request(p,false))}
 await f.tick(40);assert.deepEqual(f.forms.map(x=>x.id),['complete','film']);
 assert.equal(players[2].getDynamicProperty('warland:first_journey_v1'),'guide');
 for(const {ok} of f.forms)ok({canceled:false,selection:0});
 await f.tick();assert.deepEqual(f.start,['complete','film']);
 assert(f.request(players[2],true));await f.tick(40);assert.equal(f.forms.length,3);
 assert.equal(f.forms[2].id,'guide');
 for(const p of players){
  assert.equal(p.getDynamicProperty('warland:my_progress'),71);
  assert.equal(p.getDynamicProperty('warland:welcome_hud_107'),true);
 }
 const p=players[0];p.setDynamicProperty('warland:first_journey_v1','complete');
 assert.equal(f.request(p,true),false);await f.tick(60);assert.equal(f.forms.length,3);
});
test('after this round, completed accounts, saved film and walking checkpoints skip setup',async()=>{
 const f=setup();
 for(const state of ['film','guide','complete']){
  const p=f.player(state,state);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  f.request(p,true);
 }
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
 const body=form.text;
 for(const hint of ['Brillo al 100 %','HUD visible','Clima y Jugadores','Mínimo 8 chunks','Máximo 30 chunks','de 12 a 16 chunks','Pausa > Ajustes'])assert(body.includes(hint));
 const stage=ui.notice.controls.find(c=>c.fit).fit.controls[0].stage;
 const {first,review}=Object.assign({},...stage.controls);
 for(const branch of [first,review])assert.equal(branch.controls.at(-1).choices.factory.control_ids.button,'warland_book.notice_choice');
 assert(!body.includes('Revisa tus ajustes.'));
 f.forms[0].ok({canceled:false,selection:1});await f.tick();await f.tick(160);
 assert.equal(f.forms[1].form.text,'Revisa tus ajustes.\n'+body);
 assert.equal(f.forms[1].form.name,form.name);
 assert.deepEqual([...f.forms[1].form.buttons],[...form.buttons]);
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

test('WARLAND settles before the subtitle, review is static and controls arrive last',()=>{
 const path='resource_packs/WARLAND_Cajero_RP/';
 const ui=JSON.parse(readFileSync(new URL(path+'ui/warland_book.json',root)));
 const server=JSON.parse(readFileSync(new URL(path+'ui/server_form.json',root)));
 for(const layer of [server.main_screen_content,server.main_screen_content.controls[0].server_form_factory,ui.route,ui.notice])
  assert.deepEqual(layer.size,['100%','100%']);
 const {fit}=Object.assign({},...ui.notice.controls);
 const stage=fit.controls[0].stage;
 assert.deepEqual(fit.max_size,['100%','100%']);
 assert.deepEqual(stage.size,['100%','56.25%x']);
 const {first,review}=Object.assign({},...stage.controls);
 const get=panel=>Object.assign({},...panel.controls),start=get(first),end=get(review);
 assert.equal(review.bindings.at(-1).source_property_name,'(not '+first.bindings.at(-1).source_property_name+')');
 assert(!JSON.stringify(review).includes('@warland_book.notice_'));
 function chain(ref,kind){
  const seen=new Set();let t=0,previous,firstMove;
  while(ref){
   assert(!seen.has(ref));seen.add(ref);
   const step=ui[ref.split('.')[1]];
   assert.equal(step.anim_type,kind);assert(step.duration>0);
   if(t)assert.deepEqual(step.from,previous);
   if(JSON.stringify(step.from)!==JSON.stringify(step.to))firstMove??=t;
   t+=step.duration;
   previous=step.to;ref=step.next;
  }
  return {t,firstMove,previous};
 }
 for(const k of ['size','offset']){
  const move=chain(start.word[k],k);
  assert.deepEqual(move.previous,end.word[k]);
  assert(move.t<chain(start.under.alpha,'alpha').firstMove);
 }
 let last=0;
 for(const name of ['word','under','video','video_text','audio','audio_text','warning','warning_text','hint','jewel','choices']){
  const a=chain(start[name].alpha,'alpha');
  assert(a.firstMove>last);last=a.firstMove;assert.equal(a.previous,1);
 }
 const keys=chain(start.keys.alpha,'alpha'),press=chain(start.choices.alpha,'alpha');
 assert(keys.firstMove>chain(start.hint.alpha,'alpha').firstMove);
 assert(keys.firstMove<chain(start.jewel.alpha,'alpha').firstMove);
 assert.equal(keys.previous,0);assert(Math.abs(keys.t-press.t)<.00001);
 assert.equal(chain(start.jewel.alpha,'alpha').t,15);
 assert.equal(chain(start.choices.offset,'offset').previous[1],end.choices.offset[1]);
 assert(chain(start.choices.offset,'offset').firstMove>=13);
 for(const name of Object.keys(end)){
  if(name==='choices')continue;
  const images=start[name].type==='panel'?Object.values(get(start[name])):[start[name]];
  for(const r of images)assert.equal(end[name].texture,r.texture);
  const file=new URL(path+end[name].texture+'.png',root);
  assert.equal(readFileSync(file).readUInt32BE(0),0x89504e47);
 }
});
test('only the guest who opened settings skips the next animation',async()=>{
 const f=setup();
 f.request(f.player('one'),true);
 await f.tick(30);
 f.forms[0].ok({canceled:false,selection:1});await f.tick();
 f.request(f.player('two'),true);await f.tick(40);await f.tick(120);
 assert.deepEqual(f.forms.map(o=>[o.id,o.form.text.startsWith('Revisa tus ajustes.')]),[['one',false],['two',false],['one',true]]);
 assert.deepEqual(f.start,[]);
});

test('each glyph remains visible and no repeating row includes an incomplete icon',()=>{
 const path='resource_packs/WARLAND_Cajero_RP/';
 const ui=JSON.parse(readFileSync(new URL(path+'ui/warland_book.json',root)));
 const atlas=JSON.parse(readFileSync(new URL('../tools/notice-art/atlas.json',root)));
 const get=p=>Object.assign({},...p.controls);
 const {first,review}=get(get(get(ui.notice).fit).stage);
 const start=get(first),end=get(review);
 const at=ref=>ui[ref.split('.')[1]];
 const track=ref=>{
  const rows=[];
  while(ref&&!rows.includes(at(ref))){rows.push(at(ref));ref=at(ref).next}
  return {rows,loop:ref?rows.indexOf(at(ref)):-1};
 };
 const checkImage=r=>{
  if(r.type!=='image'){for(const child of Object.values(get(r)))checkImage(child);return}
  const file=readFileSync(new URL(path+r.texture+'.png',root));
  const width=file.readUInt32BE(16),height=file.readUInt32BE(20);
  assert(width<=2048&&height<=2048);
  if(!r.uv)return;
  const [w,h]=r.uv_size;
  function fits([x,y],advance=0){
   assert(x>=0&&y>=0&&x+advance+w<=width&&y+h<=height,r.texture);
  }
  if(Array.isArray(r.uv))return fits(r.uv);
  for(const row of track(r.uv).rows){
   assert.equal(row.anim_type,'flip_book');assert(row.fps>0&&row.frame_count>0);
   assert.equal(row.frame_step,w);
   fits(row.initial_uv,(row.frame_count-1)*row.frame_step);
  }
 };
 for(const set of [start,end])for(const [name,r] of Object.entries(set))if(name!=='choices')checkImage(r);
 const glyphs=get(start.word);
 assert.equal(start.word.propagate_alpha,true);
 assert.deepEqual(end.word.uv,[0,0]);
 assert.deepEqual(end.word.uv_size,[400,108]);
 let x=0;
 for(let i=0;i<7;i++){
  const base=glyphs['letter_'+i],shine=glyphs['letter_'+i+'_gleam'];
  assert.deepEqual(base.uv,[x,0]);assert.deepEqual(shine.uv,[400+x,0]);
  assert.deepEqual(base.uv_size,shine.uv_size);
  assert.deepEqual(base.size,shine.size);
  x+=base.uv_size[0];
  const {rows,loop}=track(base.alpha);
  assert.equal(loop,-1);assert.equal(rows.at(-1).to,1);
  assert(Math.abs(rows[0].duration-(.48+Math.abs(i-3)*.097))<1e-6);
  assert(rows.reduce((v,r)=>v+r.duration,0)<1.96);
  assert.deepEqual(track(base.offset).rows.at(-1).to,[shine.offset[0],'0%']);
  assert.equal(shine.offset[1],0);
  const glint=track(shine.alpha);
  assert.equal(glint.loop,1);
  assert(Math.abs(glint.rows.slice(1).reduce((v,r)=>v+r.duration,0)-7.7)<1e-6);
 }
 assert.equal(x,400);
 for(const key of ['video','audio','warning']){
  const {idle,...poses}=get(start[key]),{cols,start:delay,h,w}=atlas[key];
  assert.equal(start[key].propagate_alpha,true);
  const book=track(idle.uv);
  assert.equal(book.loop,0);assert.equal(book.rows.length,1);
  assert.deepEqual(book.rows[0].initial_uv,[0,0]);
  assert.equal(book.rows[0].frame_count,cols);
  assert.equal(track(idle.alpha).rows.at(-1).to,1);
  assert.equal(track(idle.alpha).loop,-1);
  assert.equal(end[key].uv[1],0);
  let reached=delay;
  for(const pose of Object.values(poses)){
   assert.equal(pose.uv[1],h);
   assert.deepEqual(pose.uv_size,[w,h]);
   const {rows,loop}=track(pose.alpha);
   assert.equal(loop,-1);assert.equal(rows.at(-1).to,0);
   assert(rows[0].duration<=reached+.00001);
   reached=rows.reduce((v,r)=>v+r.duration,0);
   assert(reached<delay+1);
  }
  assert(at(idle.alpha).duration<reached);
 }
 const meter=track(start.levels.uv);
 assert.equal(meter.loop,0);
 assert.equal(meter.rows.reduce((v,r)=>v+r.frame_count,0),1800);
 assert(meter.rows.every(r=>r.fps===30));
 for(const k of ['keys','dawn','nova','wave','rise','ember','gleam'])assert(Array.isArray(start[k].uv));
 const firstActive=k=>ui[start[k].alpha.split('.')[1]].duration;
 for(const k of ['video','audio','warning']){
  assert(firstActive(k)<firstActive(k+'_text'));
  assert(firstActive(k+'_text')<firstActive(k+'_line_1'));
  assert(firstActive(k+'_line_1')<firstActive(k+'_line_2'));
 }
 assert(firstActive('audio_line_2')<firstActive('audio_line_3'));
 assert.equal(firstActive('choices'),14.68);
 assert.equal(firstActive('keys'),13.13);
 assert(!end.keys);
});
