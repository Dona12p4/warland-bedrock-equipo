import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const js=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=js('export class Player{};export const PlayerPermissionLevel={Operator:2},CommandPermissionLevel={GameDirectors:1},CustomCommandSource={};export const system={runTimeout:f=>queueMicrotask(f)};');
const ui=js('export class ActionFormData{title(){return this;}body(){return this;}button(){return this;}}');
const forms=js('export const showForm=p=>p.answer()');
registerHooks({resolve(name,context,next){
 if(name==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(name==='@minecraft/server-ui')return {url:ui,shortCircuit:true};
 if(context.parentURL?.endsWith('/PlacementPreview.js')&&name==='./Forms.js')return {url:forms,shortCircuit:true};
 return next(name,context);
}});
const {confirmPlacement,outline}=await import('../src/bedrock/PlacementPreview.js');
const {smithSiteIssue}=await import('../src/core/SmithPreviewPlacement.js');
const center={x:0,y:70,z:0},bounds={x:3,y:70,z:3};
const player=()=>({id:'op',isValid:true,commandPermissionLevel:1,playerPermissionLevel:2,location:center,dimension:{id:'minecraft:overworld'},marks:[],spawnParticle(id,p){this.marks.push({id,p});},sendMessage(){},answer:()=>({selection:0})});

test('Parcela: marcas en las cuatro esquinas y en el perímetro exterior de los bloques',()=>{
 const edge=outline(center,bounds,()=>70),corners=new Set(edge.map(p=>p.x+','+p.z));
 for(const key of ['0,0','0,4','4,0','4,4'])assert.ok(corners.has(key));
 assert.equal(edge.length,corners.size);assert.ok(edge.every(p=>p.y===70.28&&(p.x===0||p.z===0||p.x===4||p.z===4)));
});
test('Parcela: cancelar, cerrar, caducar permisos o alejarse nunca confirma; otro operador tiene su sesión',async()=>{
 const p=player(),q={...player(),id:'otro'},edge=[center];
 p.answer=()=>({selection:1});
 const reading=confirmPlacement(p,'Herrero',center,edge);
 await assert.rejects(confirmPlacement(p,'Otra',center,edge),/revisando/);
 assert.deepEqual(await Promise.all([reading,confirmPlacement(q,'Grieta',center,edge,bounds)]),[false,true]);
 assert.equal(p.marks.length,5);assert.equal(q.marks.filter(m=>m.id.endsWith('exit')).length,30);
 p.answer=()=>({canceled:true});assert.equal(await confirmPlacement(p,'Herrero',center,edge),false);
 p.answer=()=>{p.commandPermissionLevel=0;return {selection:0};};
 await assert.rejects(confirmPlacement(p,'Herrero',center,edge),/administrador/);
 p.commandPermissionLevel=1;p.location={...center,x:100};
 await assert.rejects(confirmPlacement(p,'Herrero',center,edge),/cerca de la parcela/);
});
test('Herrero: la inspección identifica el bloque y las coordenadas del obstáculo',()=>{
 const read=p=>({isLiquid:false,isAir:p.y>=70,typeId:p.y<70?'minecraft:stone':p.x===1&&p.z===0&&p.y===70?'minecraft:chest':'minecraft:air'});
 assert.match(smithSiteIssue(center,read),/1, 70, 0.*minecraft:chest/);
});
