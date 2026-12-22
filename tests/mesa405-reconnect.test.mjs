import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const root='packs/behavior_packs/WARLAND_BP/scripts';
const raw=k=>fs.readFileSync(path.join(root,k+'.js'),'utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
function setup(route='primary'){
 const eventHub=()=>{
   const lists=new Map();
   const proxy=new Proxy({},{get(_t,k){return {subscribe(cb){const l=lists.get(k)??[];l.push(cb);lists.set(k,l)}}}});
   return {proxy,emit(name,e){for(const cb of lists.get(name)??[])cb(e)}};
 };
 const before=eventHub(),after=eventHub(),startup=eventHub(),tickets=[],messages=[],actions=[],forms=[];
 const player=(key='1')=>({id:key,isValid:true,getDynamicProperty:k=>k==='warland:first_journey_v1'?'complete':undefined,getComponent:()=>({currentValue:20})});
 const world={beforeEvents:before.proxy,afterEvents:after.proxy,getDynamicProperty:()=>false};
 const system={beforeEvents:startup.proxy,currentTick:10,run:f=>tickets.push(f),runTimeout:f=>tickets.push(f)};
 const closed={canceled:true,cancelationReason:'closed'},occupied={canceled:true,cancelationReason:'busy'};
 class Form {
   title(t){this.t=t;return this} textField(){return this} submitButton(){return this} body(){return this} button(){return this}
   show(p){return new Promise((ok,fail)=>forms.push({p,ok,fail,title:this.t}))}
 }
 const c=vm.createContext({world,system,ActionFormData:Form,ModalFormData:Form,FormCancelationReason:{UserBusy:'busy'},operator:()=>false,teamFor:(t,id)=>t.find(v=>v.members.includes(id)),
  journal:(_ctx,p,_r,_a,_page,_admin,exec)=>({title:'Perfil',rows:[{text:'acción de prueba',close:true,run:()=>route==='confirm'?exec.confirm('test',()=>actions.push(p)):route==='choose'?exec.invites():route==='palette'?exec.create():actions.push(p)}]}),performAction:()=>actions.push(1),paginate:x=>x});
 vm.runInContext(raw('team-style')+'\n'+raw('menu-input')+'\n'+raw('inventory-menu'),c);
 const menu=c.createInventoryMenu({ready:()=>true,message:(_p,t)=>messages.push(t),w3:{ensure(){},repo:{get:()=>({})},getSeason(){}},teams:[{name:'Equipo',members:[],invites:{1:Date.now()+60000}}],recordFor:p=>p});
 const leave=(p,invalidate=true)=>{before.emit('playerLeave',{player:p});if(invalidate)p.isValid=false;after.emit('playerLeave',{playerId:p.id})};
 const flush=async()=>{for(let i=0;i<8;i++){await Promise.resolve();if(tickets.length)tickets.shift()()}};
 const click=p=>before.emit('itemUse',{source:p,itemStack:{typeId:'warland:menu'}});
 return {open:menu.open,click,player,leave,forms,actions,messages,closed,occupied,flush};
}
for(const reason of ['closed','busy','error','selection','selection-stale-valid']){
 test('reconexión con la misma cuenta y respuesta anterior '+reason,async()=>{
   const h=setup(),a=h.player(),b=h.player(),other=h.player('2');
   const old=h.open(a);
   h.open(a);assert.equal(h.forms.length,1);
   const parallel=h.open(other);assert.equal(h.forms.length,2);
   h.leave(a,reason!=='selection-stale-valid');
   const fresh=h.open(b);
   assert.equal(h.forms.length,3,'la conexión antigua bloquea la apertura nueva');
   assert.equal(h.forms[2].p,b);
   if(reason==='error')h.forms[0].fail(Error('old session'));
   else h.forms[0].ok(reason==='closed'?h.closed:reason==='busy'?h.occupied:{selection:0});
   await h.flush();await old;
   assert.equal(h.actions.length,0,'se ejecutó la selección de la sesión antigua');
   assert.deepEqual(h.messages,[]);
   h.open(b);h.open(other);assert.equal(h.forms.length,3,'la respuesta anterior liberó un menú vigente');
   h.forms[1].ok(h.closed);h.forms[2].ok({selection:0});
   await Promise.all([parallel,fresh]);
   assert.deepEqual(h.actions,[b]);
   const again=h.open(b);assert.equal(h.forms.length,4);
   h.forms[3].ok(h.closed);await again;
 });
}
test('la salida durante la espera de interfaz ocupada no cancela al siguiente jugador',async()=>{
 const h=setup(),a=h.player(),b=h.player();
 const old=h.open(a);h.forms[0].ok(h.occupied);await Promise.resolve();
 h.leave(a);const fresh=h.open(b);await h.flush();await old;
 assert.equal(h.forms.length,2);assert.equal(h.forms[1].p,b);
 h.open(b);assert.equal(h.forms.length,2);
 h.forms[1].ok(h.closed);await fresh;
});
test('un toque en cada conexión y reapertura después de tres respuestas desordenadas',async()=>{
 const h=setup(),actors=[h.player(),h.player(),h.player(),h.player()];
 for(const [i,p] of actors.entries()){
  h.click(p);h.click(p);await h.flush();
  assert.equal(h.forms.length,i+1);if(i!==3)h.leave(p);
 }
 for(const i of [2,0,1]){h.forms[i].ok({selection:0});await h.flush()}
 assert.deepEqual(h.actions,[]);h.open(actors[3]);assert.equal(h.forms.length,4);
 h.forms[3].ok(h.closed);await h.flush();const last=h.open(actors[3]);
 assert.equal(h.forms.length,5);h.forms[4].ok(h.closed);await last;
});
test('el cierre normal y el mismo id simultáneo vivo mantienen una sola interfaz',async()=>{
 const h=setup(),p=h.player(),alias=h.player();
 const initial=h.open(p);h.open(alias);assert.equal(h.forms.length,1);
 h.forms[0].ok(h.closed);await initial;
 const next=h.open(p);assert.equal(h.forms.length,2);h.forms[1].ok(h.closed);await next;
});

for(const stage of ['confirm','choose','palette']){
 test('respuesta descartada al salir desde '+stage,async()=>{
   const h=setup(stage),a=h.player(),b=h.player();
   const old=h.open(a);
   h.forms[0].ok({selection:0});await h.flush();
   if(stage==='palette'){
     h.forms[1].ok({formValues:['Nubes']});
     await h.flush();
   }
   const target=h.forms.at(-1);
   assert.match(target.title,stage==='confirm'?/Confirmar/:stage==='choose'?/Invitaciones/:/Colores del equipo/);
   const n=h.forms.length;
   h.leave(a,false);
   const fresh=h.open(b);
   target.ok({selection:stage==='confirm'?1:stage==='choose'?0:19});
   await h.flush();await old;
   assert.equal(h.actions.length,0);
   assert.equal(h.messages.length,0);
   assert.equal(h.forms.length,n+1);
   h.open(b);assert.equal(h.forms.length,n+1);
   h.forms.at(-1).ok(h.closed);await fresh;
 });
}
