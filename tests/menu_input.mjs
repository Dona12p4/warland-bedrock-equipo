import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../packs/behavior_packs/WARLAND_BP/scripts/',import.meta.url);
const read=n=>fs.readFileSync(new URL(n,root),'utf8').replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
function events(){const handlers={};return {handlers,proxy:new Proxy({}, {get:(_,key)=>({subscribe:f=>(handlers[key]??=[]).push(f)})}),emit:(key,e)=>{for(const f of handlers[key]??[])f(e);}};}
const before=events(),after=events(),startup=events(),jobs=[],opened=[];
const system={currentTick:1,beforeEvents:startup.proxy,run:f=>jobs.push(f)};
const c=vm.createContext({world:{beforeEvents:before.proxy,afterEvents:after.proxy},system});vm.runInContext(read('menu-input.js'),c);
const register=vm.runInContext('registerMenuInput',c);register(p=>opened.push(p.id));
let component;startup.emit('startup',{itemComponentRegistry:{registerCustomComponent(id,value){assert.equal(id,'warland:menu_use');component=value;}}});
const p={id:'a',isValid:true},q={id:'b',isValid:true},item={typeId:'warland:administracion'};
const flush=()=>{while(jobs.length)jobs.shift()();};
component.onUse({source:p,itemStack:item});after.emit('itemUse',{source:p,itemStack:item});flush();assert.deepEqual(opened,['a']);
component.onUse({source:p,itemStack:item});flush();assert.equal(opened.length,1,'one press cannot duplicate the menu');
component.onUse({source:q,itemStack:item});flush();assert.deepEqual(opened,['a','b'],'per-player debounce');
system.currentTick=10;component.onUse({source:p,itemStack:{typeId:'minecraft:apple'}});flush();assert.equal(opened.length,2);
const block={player:p,itemStack:item,cancel:false};before.emit('playerInteractWithBlock',block);assert(block.cancel);flush();assert.equal(opened.length,3);
component.onUseOn({source:p,itemStack:item});flush();assert.equal(opened.length,3,'block component shares debounce');
system.currentTick=20;const bank={player:p,itemStack:item,target:{typeId:'warland:cajero'},cancel:false};before.emit('playerInteractWithEntity',bank);flush();assert.equal(bank.cancel,false);assert.equal(opened.length,3);
const entity={...bank,target:{typeId:'minecraft:cow'}};before.emit('playerInteractWithEntity',entity);flush();assert(entity.cancel);assert.equal(opened.length,4);
system.currentTick=30;component.onUse({source:p,itemStack:item});before.emit('playerLeave',{player:p});flush();assert.equal(opened.length,4,'discard requests after disconnect');
component.onUse({source:p,itemStack:item});flush();assert.equal(opened.length,5,'reconnection clears debounce');
system.currentTick=40;component.onUse({source:p,itemStack:item});p.isValid=false;flush();assert.equal(opened.length,5,'invalid player is never called');
for(const id of ['menu','misiones','territorios','corazones']){system.currentTick+=10;component.onUse({source:q,itemStack:{typeId:'warland:'+id}});flush();assert.equal(opened.at(-1),'b');}
system.currentTick+=10;
const protectedUse={source:q,itemStack:item,cancel:true};
const prior=opened.length;
before.emit('itemUse',protectedUse);flush();
assert.equal(opened.length,prior+1,'protected air use still opens the menu');
assert.equal(protectedUse.cancel,true,'never bypass protection');
component.onUse({source:q,itemStack:item});after.emit('itemUse',{source:q,itemStack:item});flush();
assert.equal(opened.length,prior+1,'before/component/after share one debounce');
system.currentTick+=10;
const ordinaryUse={source:q,itemStack:{typeId:'minecraft:apple'},cancel:false};
before.emit('itemUse',ordinaryUse);flush();assert.equal(ordinaryUse.cancel,false);assert.equal(opened.length,prior+1);

// Exercise the actual form loop: transient busy, intentional close, persistent
// busy, and two overlapping requests. Inventory access would throw here.
const replies=[],messages=[];let shown=0,waited=0,input;
const titles=[];
class Form{title(value){titles.push(value);return this;}body(){return this;}button(){return this;}async show(){shown++;return replies.shift()??{canceled:true,cancelationReason:'closed'};}}
Object.assign(c,{ADMIN_NAMES:[],operator:()=>false,owner:()=>false,ActionFormData:Form,ModalFormData:Form,FormCancelationReason:{UserBusy:'busy'},ItemTypes:{get:()=>false},registerMenuInput:fn=>input=fn,registerAction(){},performAction(){},W3:{},seasonDay:()=>1,freeBetaShop(){},teamTag(){},localDay(){},pastAdminPage(){}});
c.world.getDynamicProperty=()=>false;c.system.runTimeout=f=>{waited+=2;f();};Object.assign(c,{activeMission:()=> 'easy',teamFor(){},localDay:()=>'',W3:{missionRewards:{easy:1,medium:2,hard:3}}});
for(const file of ['forge-metals','guide-events','bitacora-guide','guide-recipes','guide-visual','guide-links'])vm.runInContext(read(file+'.js'),c);
c.heartCount=vm.runInNewContext(read('warland3/domain.js')+'\nheartCount');
vm.runInContext(read('bitacora.js'),c);
vm.runInContext(read('inventory-menu.js'),c);
const make=vm.runInContext('createInventoryMenu',c);make({ready:()=>true,recordFor:()=>({id:'a'}),teams:[],w3:{ensure(){},sync(){},repo:{get:()=>({days:{'':{easy:{target:600000,progress:0,paid:false}}},balance:7,maximumHealth:20})},getSeason:()=>({startedAt:null})},message:(p,s)=>messages.push(s)});
const player={getDynamicProperty(){},id:'visitor',name:'Visitor',isValid:true,getComponent(){throw Error('Opening must not replace inventory');}};
replies.push({canceled:true,cancelationReason:'busy'},{canceled:true,cancelationReason:'closed'});
await input(player);assert.equal(shown,2);assert.equal(waited,2);assert.equal(messages.length,0);
shown=0;waited=0;await input(player);assert.equal(shown,1,'explicit close never reopens');assert.equal(waited,0);
shown=0;waited=0;for(let i=0;i<6;i++)replies.push({canceled:true,cancelationReason:'busy'});await input(player);assert.equal(shown,6);assert.equal(waited,10,'bounded retry');assert.equal(messages.length,1);
shown=0;await Promise.all([input(player),input(player)]);assert.equal(shown,1,'one form session per player');
console.log('PASS: menu air/block/entity dispatch, no edible behavior, duplicate suppression, disconnect, legacy IDs, bounded busy retry and no inventory mutation.');
// Exercise actual menu selection indices, including revisiting another category
// and leaving the form halfway through a trail. History belongs to one session.
titles.length=0;
const entry=c.journal({teams:[],w3:{}},player,{id:player.id},{},'library/open/5/warland_meteor:fragment',false,{});
const inlineIndex=text=>c.paginate(entry).rows.findIndex(r=>r.text===text&&r.guideJump);
const coreIndex=inlineIndex('núcleos del meteorito');
replies.push(...[coreIndex,0,inlineIndex('lingote de Luz'),0,inlineIndex('lingote de Oscuridad'),0,0].map(selection=>({selection})));
await input(player,'library/open/5/warland_meteor:fragment');
assert.deepEqual(titles,['WL ^ Fragmento astral','WL ~ Núcleo del meteorito','WL ^ Fragmento astral','WL ^ Lingote de Luz Refinado','WL ^ Fragmento astral','WL ^ Lingote de Oscuridad Refinado','WL ^ Fragmento astral','WL > Forja astral']);
titles.length=0;replies.push({selection:coreIndex});
await input(player,'library/open/5/warland_meteor:fragment');
replies.push({selection:0});await input(player,'library/open/4/warland_meteor:core');
assert.deepEqual(titles.slice(-2),['WL ~ Núcleo del meteorito','WL > Eventos']);
