import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const moduleUrl=code=>'data:text/javascript,'+encodeURIComponent(code);
const api=moduleUrl('export const system={runTimeout:fn=>fn()};');
const ui=moduleUrl(`export const FormCancelationReason={UserBusy:'busy'};
export const uiManager={closeAllForms(){}};
export class ActionFormData{
  constructor(){this.buttons=[];}
  title(s){this.name=s;return this;}
  body(s){this.hint=s;return this;}
  button(label,icon){this.buttons.push([label,icon]);return this;}
  show(p){return p.show(this);}
}`);
const loot=moduleUrl(`export const inspectRiftLoot=p=>p.rows.length?{status:'ready',rows:p.rows}:{status:'already',message:'Vacío'};
export function claimRiftLoot(p,id,source,index){p.claims.push(index);
  if(p.full)return {status:'full',message:'Lleno'};
  p.rows=p.rows.filter(r=>index!==undefined&&r.index!==index);
  return {status:'delivered',message:'Entregado'};
}`);
registerHooks({resolve(url,ctx,next){
  if(url==='@minecraft/server')return {url:api,shortCircuit:true};
  if(url==='@minecraft/server-ui')return {url:ui,shortCircuit:true};
  if(url==='./RiftLoot.js'&&ctx.parentURL?.endsWith('/bedrock/RiftChest.js'))return {url:loot,shortCircuit:true};
  return next(url,ctx);
}});
const {openRiftChest}=await import('../src/bedrock/RiftChest.js');
function fixture(){
  return {id:'member',isValid:true,rows:[
    {index:1,drop:{type:'minecraft:enchanted_book',quantity:1,vanilla:{id:'sharpness',level:5}}},
    {index:4,drop:{type:'minecraft:golden_apple',quantity:2}}],
    getComponent:()=>({container:{emptySlotsCount:0}}),claims:[],messages:[],
    playSound(){},sendMessage(s){this.messages.push(s);}};
}
test('Un miembro con bolsa llena ve el contenido y puede cerrar; la fila elegida conserva su identidad',async()=>{
  const p=fixture(),open=()=>openRiftChest(p,'visita','altar',()=>true);
  p.show=form=>{
    assert.deepEqual(form.buttons.slice(0,2),[
      ['Filo V ×1','textures/items/book_enchanted'],['Manzana de oro ×2','textures/items/apple_golden']]);
    assert.match(form.hint,/mochila: 0/);
    return {canceled:true};
  };
  await open();assert.deepEqual(p.claims,[]);
  p.full=true;let views=0;
  p.show=form=>{
    if(++views===1)return {selection:1};
    assert.match(form.hint,/Falta espacio/);return {canceled:true};
  };
  await open();assert.deepEqual(p.claims,[4]);assert.equal(p.rows.length,2);
  p.full=false;views=0;
  p.show=form=>{
    if(++views===1)return {selection:0};
    assert.match(form.hint,/Recogiste Filo V ×1/);
    assert.deepEqual(form.buttons.map(b=>b[0]),['Manzana de oro ×2','Cerrar']);
    return {selection:1}; // cerrar
  };
  await open();assert.deepEqual(p.claims,[4,1]);assert.equal(p.rows[0].index,4);
  p.show=()=>({selection:0});await open();assert.deepEqual(p.claims,[4,1,4]);
  assert.match(p.messages.at(-1),/Manzana de oro ×2/);
});
test('Una respuesta tardía fuera de la visita no cobra; recoger todo requiere tocar su botón',async()=>{
  const p=fixture();let live=true;
  p.show=()=>{live=false;return {selection:2};};
  await openRiftChest(p,'r','provisions',()=>live);assert.deepEqual(p.claims,[]);
  p.show=()=>({selection:2});
  await openRiftChest(p,'r','provisions',()=>true);assert.deepEqual(p.claims,[undefined]);
  assert.match(p.messages.at(-1),/Filo V ×1, Manzana de oro ×2/);
});
