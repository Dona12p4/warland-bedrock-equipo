import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';

const base='packs/behavior_packs/WARLAND_BP/scripts/',dark='packs/behavior_packs/WARLAND_Dark_BP/scripts/';
const rp='packs/resource_packs/WARLAND_Impostor_RP/';
const read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f)),src=read(base+'biome-visits.js');
const script=json(rp+'entity/impostor.entity.json')['minecraft:client_entity'].description.scripts;
const clips=json(rp+'animations/impostor.animation.json').animations;
const math={...Object.fromEntries(['max','min'].map(k=>[k,Math[k]])),mod:(x,y)=>x%y,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),lerp:(a,b,t)=>a+(b-a)*t};
const props=(stride=0,running=false,airborne=false,inspecting=false)=>Object.fromEntries(Object.entries({stride_speed:stride,running,airborne,inspecting}).map(([k,v])=>['warland:'+k,v]));
for(const fps of [20,30,60,120])test('La marcha del Impostor conserva la fase a '+fps+' FPS incluso sin recibir velocidad del servidor',()=>{
 const variable={},query={life_time:0,delta_time:1/fps,ground_speed:0,is_on_ground:true};
 const ctx=vm.createContext({math,variable,query});
 const frame=new vm.Script(script.pre_animation.join('\n'));
 const weights=new vm.Script('['+script.animate.filter(x=>typeof x==='object').map(x=>Object.values(x)[0]).join(',')+']');
 vm.runInContext(script.initialize.join('\n'),ctx);
 function step(speed,state){
  query.life_time+=1/fps;query.ground_speed=speed;query.property=name=>state[name];
  frame.runInContext(ctx);return weights.runInContext(ctx);
 }
 for(let i=0;i<fps;i++)step(0,props());
 assert.equal(variable.wl_weight,0);
 for(const [speed,stride,run] of [[2.15,0,false],[0,4,false],[5.92,0,true],[0,12,true]]){
  const gait=run?'run':'walk',clip=clips['animation.warland.impostor.'+gait];
  const samples=[];
  for(let i=0;i<fps*2;i++){
   const blend=step(speed,props(stride,run));
   const phase=vm.runInContext(clip.anim_time_update,ctx);
   assert(phase>=0 && phase<1);
   const t=Object.keys(clip.bones.leftleg.rotation).sort((a,b)=>a-b).findLast(t=>+t<=phase);
   samples.push(blend[run?1:0]*clip.bones.leftleg.rotation[t][0]);
   assert(blend[0]+blend[1]<=1.0001);
  }
  assert(Math.max(...samples)>29&&Math.min(...samples)<-29,gait);
 }
 query.is_on_ground=false;
 for(let i=0;i<fps;i++)step(3,props(6,true,true));
 assert(variable.wl_weight<.001);assert(variable.wl_air);
 query.is_on_ground=true;
 for(let i=0;i<fps;i++)step(0,props(0,false,false,true));
 assert(variable.wl_inspect&&!variable.wl_air&&variable.wl_weight<.001);
 // A stale inspection flag must not freeze a walker.
 for(let i=0;i<fps;i++)step(2.15,props(0,false,false,true));
 assert(!variable.wl_inspect&&variable.wl_weight>.99);
});
const biomes=JSON.parse(read(dark+'void-config.js').split('=')[1].trim().replace(/;$/,'')).biomes.catalog;
const caves=vm.runInNewContext(read(dark+'umbral-caverns.js').match(/export const caveHabitats=(\[[\s\S]*?\]);/)[1]);
const art='textures/ui/bitacora/';
function mock(choices){
 const forms=[],p={isValid:true},context={p,biomes,caves,caveHabitats:caves,cfg:{biomes:{catalog:biomes}},admin:()=>true,inUmbral:()=>true,world:{afterEvents:{worldLoad:{subscribe(){}}}},requireAccess(){},system:{run:f=>f()},registerAction:(_,fn)=>context.start=fn};
 context.ActionFormData=class{
  constructor(){this.rows=[];forms.push(this)}
  title(t){this.text=t;return this}body(){return this}
  button(t,icon){this.rows.push([t,icon]);return this}
  async show(){return choices.length?{selection:choices.shift()}:{canceled:true}}
 };
 return {forms,context};
}
test('Las dos rutas de Administración muestran las 8 ubicaciones del Umbral y mantienen las 10 de WARLAND',async()=>{
 const files=new Set();
 for(let n=0;n<3;n++){
  const {forms,context}=mock([n]);
  const program=src.slice(src.indexOf('export const landscapes'),src.indexOf('const pause'))+src.slice(src.indexOf('export function registerBiomeVisits'));
  await vm.runInNewContext(program.replaceAll('export ','')+';registerBiomeVisits(biomes,caves,()=>{});start(p);',context);
  await new Promise(setImmediate); // wait for the fire-and-forget form callback
  assert.equal(forms[0].rows[1][1],art+'viaje_umbral');
  assert.equal(forms[0].rows[2][1],art+'viaje_cuevas');
  const list=forms[1].rows.slice(0,-1);
  assert.equal(list.length,[10,5,3][n]);
  if(n===0)assert(list.every(([,v])=>v.startsWith(art+'atlas_')));
  else for(const [i,[name,img]] of list.entries()){
   const b=(n===1?biomes:caves)[i];assert.equal(name,b.name);assert.equal(img,art+'viaje_'+b.id);files.add(img);
  }
 }
 // The Umbral atlas now lives inside the WARLAND menu. Follow both real buttons.
 const {forms,context}=mock([]);
 Object.assign(context,{clarityLevel:()=>0,remainingBasicSight:()=>0,generatedBiomeAt:()=>biomes[0],
  nearbyPopulation:()=>[],BASIC_POTION:'basic',CLEAR_POTION:'clear',POTION:'pulse'});
 Object.assign(context.p,{dimension:{id:'minecraft:the_end'},location:{x:0,z:0}});
 context.ActionFormData.prototype.show=async function(){
  const next={'WL > El Umbral':'Explorar biomas','WL > Biomas del Umbral':'Cuevas del Vacío'}[this.text];
  if(!next)return {canceled:true};
  const selection=this.rows.findIndex(([label])=>label===next);
  assert(selection>=0,next);return {selection};
 };
 const game=read(dark+'main.js');
 const menu=game.slice(game.indexOf('export async function menu('),game.indexOf('const atlasTickets=')).replace('export ','');
 await vm.runInNewContext(menu+';menu(p);',context);
 assert.deepEqual(forms.map(f=>f.text),['WL > El Umbral','WL > Biomas del Umbral','WL > Cuevas del Vacío']);
 for(const [n,group]of [biomes,caves].entries())
  for(const [k,b] of group.entries())assert.equal(forms[n+1].rows[k][1],art+'viaje_'+b.id);
 assert.equal(forms[1].rows[5][1],art+'viaje_cuevas');
 files.add(art+'viaje_umbral');files.add(art+'viaje_cuevas');
 const hashes=new Set([...files].map(id=>createHash('sha256').update(fs.readFileSync('packs/resource_packs/WARLAND_Cajero_RP/'+id+'.png')).digest('hex')));
 assert.equal(hashes.size,10);
});
