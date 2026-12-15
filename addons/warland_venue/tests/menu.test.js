import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`export class Player {isValid=true;commandPermissionLevel=1;playerPermissionLevel=2;}export const CommandPermissionLevel={GameDirectors:1},PlayerPermissionLevel={Visitor:0,Member:1,Operator:2},CustomCommandSource={Entity:'Entity',Server:'Server'};`);
const ui=data(`export class ActionFormData {buttons=[];title(){return this;}body(){return this;}button(text){this.buttons.push(text);return this;}}export class MessageFormData extends ActionFormData {button1(text){return this.button(text);}button2(text){return this.button(text);}}`);
const forge=data('export const calls=[];export let status={state:"none"};export function setStatus(s){status=s;}export function getForgeSamplesStatus(){return status;}export function giveForgeSamples(p,options){calls.push(options);}export function openForgeLaboratory(){}export function closeForgeLaboratory(){}export function forgeStatus(){return "test";}');
const schedule=data('let searching=false;export function setSearching(v){searching=v;}export function eventSearchBusy(){return searching;}');
const forms=data('export const forms=[];export function showForm(_p,form){return new Promise(resolve=>forms.push({form,resolve}));}');
const smith=data('export const calls=[];export function previewSmithParcel(){calls.push("preview");}export function openSmithPreview(){calls.push("open");}export function closeSmithPreview(){calls.push("close");}');
registerHooks({resolve(specifier,context,next){
  if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
  if(specifier==='@minecraft/server-ui')return {url:ui,shortCircuit:true};
  if(context.parentURL?.endsWith('/src/bedrock/Menu.js')){
    const replacement={
      './VoidRift.js':data('export async function riftMenu(){}'),
      './Colossi.js':data('export async function colossiMenu(){}'),
      './Forms.js':forms,
      './ZephyrDiagnosticMenu.js':data('export async function zephyrDiagnosticMenu(){}'),
      './EventSchedule.js':schedule,
      './EventMenus.js':data('export async function programmingMenu(){}export async function smithEventMenu(){}'),
      './Forge.js':forge,
      './SmithPreview.js':smith,
      './Presentation.js':data('export function authorizeOwnCamera(){} export function hasOwnedCamera(){return false;} export function clearOwnedCamera(){}'),
      './InventoryLab.js':data('export function giveSamples(){} export function sampleReport(){} export function releaseHeldSample(){}')
    }[specifier];
    if(replacement)return {url:replacement,shortCircuit:true};
  }
  return next(specifier,context);
}});
const {Player}=await import('@minecraft/server'),{forms:queue}=await import(forms);
const {calls:sampleCalls,setStatus}=await import(forge);
const {menu,smithPreviewMenu}=await import('../src/bedrock/Menu.js');
const {calls:smithCalls}=await import(smith);
const venue=phase=>({state:{event:phase?{id:'A',phase}:undefined,settings:{}},isSearching:()=>false,menuStatus:()=>'',status:()=>'',cancels:0,retries:0,cancel(){this.cancels++;},retry(){this.retries++;}});
test('Preview herrero: coloca y retira, revalida permisos y evento al responder',async()=>{
 smithCalls.length=0;const v=venue(),p=new Player();
 let pending=smithPreviewMenu(p,v);queue.shift().resolve({selection:0});await pending;assert.deepEqual(smithCalls,['open']);
 pending=smithPreviewMenu(p,v);queue.shift().resolve({selection:1});await pending;assert.deepEqual(smithCalls,['open','close']);
 pending=smithPreviewMenu(p,v);v.state.event={id:'new',phase:'falling'};queue.shift().resolve({selection:0});await assert.rejects(pending,/Termina el meteorito/);assert.equal(smithCalls.length,2);
 v.state.event=undefined;pending=smithPreviewMenu(p,v);p.commandPermissionLevel=0;queue.shift().resolve({selection:0});await assert.rejects(pending,/administrador/);assert.equal(smithCalls.length,2);
});
test('Herrero: no iniciar la visita manual si en paralelo se está eligiendo la parcela automática',async()=>{
 const {setSearching}=await import(schedule),p=new Player(),v=venue();
 const pending=smithPreviewMenu(p,v);setSearching(true);
 try{queue.shift().resolve({selection:0});await assert.rejects(pending,/campamento está cargando/);}
 finally{setSearching(false);}
});
test('Menú real: un formulario del evento A no cancela el evento B',async()=>{
  const v=venue('sealed'),pending=menu(new Player(),v),form=queue.shift();
  assert.ok(form.form.buttons[0].includes('Cancelar'));v.state.event={id:'B',phase:'sealed'};
  form.resolve({selection:0});await assert.rejects(pending,/El evento cambió/);assert.equal(v.cancels,0);
});
test('Recuperación real: confirma que el evento sigue siendo el mostrado antes de actuar',async()=>{
  const v=venue('conflict'),pending=menu(new Player(),v);queue.shift().resolve({selection:0});
  await Promise.resolve();const form=queue.shift();assert.ok(form);
  v.state.event={id:'B',phase:'conflict'};form.resolve({selection:0});
  await assert.rejects(pending,/El evento cambió/);assert.equal(v.retries,0);
});
test('Búsqueda aleatoria: un formulario antiguo no cancela el evento que ya empezó',async()=>{
  const v=venue(),token={};
  v.searchToken=()=>token;v.isSearching=()=>!v.state.event;
  const pending=menu(new Player(),v),form=queue.shift();
  assert.ok(form.form.buttons[0].includes('Cancelar'));
  // Venue conserva la búsqueda en memoria mientras prueba el sitio, pero ya hay evento.
  const active={id:'random-A',phase:'survey'};v.state.event=active;
  form.resolve({selection:0});
  await assert.rejects(pending,/El evento cambió/);
  assert.equal(v.cancels,0);assert.equal(v.state.event,active);
});
test('Búsqueda aleatoria: un formulario de A no cancela una búsqueda B posterior',async()=>{
  const v=venue();let token={};
  v.searchToken=()=>token;v.isSearching=()=>true;
  const pending=menu(new Player(),v),form=queue.shift();
  assert.ok(form.form.buttons[0].includes('Cancelar'));
  const replacement={};token=replacement;
  form.resolve({selection:0});
  await assert.rejects(pending,/El evento cambió/);
  assert.equal(v.cancels,0);assert.equal(v.searchToken(),replacement);
  assert.equal(v.state.event,undefined);assert.equal(v.isSearching(),true);
});

test('Desarrollo real: cuatro ajustes y cada botón conserva su acción tras retirar versiones',async()=>{
 const v=venue();v.state.settings={enabled:false,reduced:false,camera:true,knockback:true,diagnostics:false};const calls=[];
 v.setFlag=(key,on)=>{calls.push([key,on]);v.state.settings[key]=on;};
 const pending=menu(new Player(),v),hub=queue.shift();
 assert.deepEqual(hub.form.buttons,['Meteorito','Herrero y campamento','Colosos errantes','Grietas del Vacío','Programación de eventos','Diagnóstico de capa (Céfiro)']);
 hub.resolve({selection:0});
 const first=await nextForm();assert.ok(first.form.buttons.includes('Ensayo de inventario 0A'));
 assert.ok(!first.form.buttons.some(text=>text.includes('Laboratorio del Herrero')));
 assert.equal(first.form.buttons.some(text=>/Empuje|respaldo|Relevo|Cráter|Excavación|Formación|adaptado|Despeje/.test(text)),false);
 const i=first.form.buttons.findIndex(text=>text.startsWith('Diagnóstico:'));assert.ok(i>=0);
 first.resolve({selection:i});await Promise.resolve();
 const refreshed=queue.shift();assert.ok(refreshed);assert.deepEqual(calls,[['diagnostics',true]]);
 assert.ok(refreshed.form.buttons.includes('Diagnóstico: ON'));refreshed.resolve({canceled:true});await pending;
});

const nextForm=async()=>{await new Promise(resolve=>setImmediate(resolve));return queue.shift();};
test('Herrero: repetir exige confirmación y lleva el recibo mostrado; cancelar no entrega',async()=>{
 setStatus({state:'delivered',repeatToken:'receipt-A'});sampleCalls.length=0;
 const v=venue(),p=new Player();
 let pending=smithPreviewMenu(p,v),form=queue.shift();
 assert.equal(form.form.buttons[2],'Repetir muestras');form.resolve({selection:2});
 (await nextForm()).resolve({selection:0});await pending;assert.equal(sampleCalls.length,0);
 pending=smithPreviewMenu(p,v);queue.shift().resolve({selection:2});
 (await nextForm()).resolve({selection:1});await pending;
 assert.deepEqual(sampleCalls,[{repeatCompleted:true,expectedReceiptId:'receipt-A'}]);
 setStatus({state:'none'});
});
test('Herrero: un evento iniciado durante la confirmación impide repetir',async()=>{
 setStatus({state:'delivered',repeatToken:'receipt-B'});sampleCalls.length=0;
 const v=venue(),pending=smithPreviewMenu(new Player(),v);queue.shift().resolve({selection:2});
 const confirmation=await nextForm();v.state.event={id:'new',phase:'falling'};
 confirmation.resolve({selection:1});await assert.rejects(pending);assert.equal(sampleCalls.length,0);
 setStatus({state:'none'});
});
test('Herrero unificado: muestras en la misma ventana; revalida permiso y evento',async()=>{
 setStatus({state:'none'});sampleCalls.length=0;
 const v=venue(),p=new Player();
 let pending=smithPreviewMenu(p,v),form=queue.shift();assert.equal(form.form.buttons.length,6);form.resolve({selection:2});await pending;assert.equal(sampleCalls.length,1);
 pending=smithPreviewMenu(p,v);p.commandPermissionLevel=0;queue.shift().resolve({selection:2});await assert.rejects(pending,/administrador/);assert.equal(sampleCalls.length,1);
 p.commandPermissionLevel=1;pending=smithPreviewMenu(p,v);v.state.event={id:'test',phase:'falling'};queue.shift().resolve({selection:2});await assert.rejects(pending);assert.equal(sampleCalls.length,1);
});
