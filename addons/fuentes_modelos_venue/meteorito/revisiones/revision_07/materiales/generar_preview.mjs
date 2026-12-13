// Maqueta del material nuevo, con selección de núcleos del plan compilado instalado.
// No cambia ese plan, ni compila/empaqueta el addon.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const out=import.meta.dirname,venue=path.resolve(out,'../../../../..'),addon=path.join(venue,'addon');
const {surfaceUV,coreUV}=await import(pathToFileURL(path.join(addon,'tools/meteor_surface.mjs')));
const {roundedBodyPlan}=await import(pathToFileURL(path.join(addon,'behavior_packs/scripts/events/meteor/RoundedBodyPlan.js')));
const {craterSurveyCells}=await import(pathToFileURL(path.join(addon,'behavior_packs/scripts/events/meteor/CraterSurvey.js')));
const samples=new Map([...craterSurveyCells()].map(p=>[`${p.x},${p.y},${p.z}`,{type:p.y<0?'minecraft:stone':'minecraft:air',states:{}}]));
const cells=roundedBodyPlan(1,samples,undefined,craterSurveyCells(),true).cells.filter(c=>c.kind==='meteor');
const shapeText=fs.readFileSync(path.join(addon,'src/events/meteor/ShapeData.ts'),'utf8'),shape=JSON.parse(shapeText.match(/= (.*) as const/)[1]);
const indexes=new Map(shape.map((p,i)=>[`${p.x},${p.y+6},${p.z}`,i+1]));
const old=fs.readFileSync(path.resolve(out,'../../revision_06/materiales/meteorito_astral.png'));
const clean=fs.readFileSync(path.join(out,'meteorito_corteza.png'));
const template=JSON.parse(fs.readFileSync(path.resolve(out,'../../revision_06/meteorito_astral.bbmodel'),'utf8'));
const uuid=seed=>{const h=createHash('sha256').update(seed).digest('hex');return`${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;};
const model={...template,name:'R7 · vetas sólo en núcleos reales',model_identifier:'warland_meteor.readable_preview',animations:[]};
const group=uuid('readable_preview');
model.elements=cells.map(({p,after})=>{
 const core=after.type==='warland_meteor:core',index=indexes.get(`${p.x},${p.y},${p.z}`);
 if(index===undefined)throw Error('Posición de superficie no reconocida');
 const uv=core?coreUV(index%8,true):surfaceUV(p);
 const faces=Object.fromEntries(Object.entries(uv).map(([face,value])=>{
  const a=value.uv,b=a.map((n,i)=>n+value.uv_size[i]);
  return[face,{uv:face==='up'||face==='down'?[...b,...a]:[...a,...b],texture:core?1:0}];
 }));
 return{uuid:uuid(`readable:${p.x},${p.y},${p.z}`),name:`${core?'core':'rock'}_${p.x}_${p.y}_${p.z}`,type:'cube',
  from:[-(p.x+1)*16,p.y*16,p.z*16],to:[-p.x*16,(p.y+1)*16,(p.z+1)*16],origin:[0,0,0],box_uv:false,faces};
});
model.groups=[{uuid:group,name:'cuerpo',origin:[0,72,0],rotation:[0,0,0],export:true,visibility:true,shade:true}];
model.outliner=[{uuid:group,isOpen:false,children:model.elements.map(e=>e.uuid)}];
model.textures=[clean,old].map((bytes,i)=>({...template.textures[0],uuid:uuid('readable_texture'+i),id:String(i),name:i?'Núcleos: atlas R6':'Corteza legible',path:'',relative_path:'',source:'data:image/png;base64,'+bytes.toString('base64'),render_mode:'default',width:512,height:512,uv_width:512,uv_height:512}));
fs.writeFileSync(path.resolve(out,'../cuerpo_material_legible.bbmodel'),JSON.stringify(model,null,2)+'\n');
const keys=new Set(cells.map(c=>`${c.p.x},${c.p.y},${c.p.z}`));
const sides=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const cores=cells.filter(c=>c.after.type==='warland_meteor:core'),visible=cores.filter(c=>sides.some(d=>!keys.has(`${c.p.x+d.x},${c.p.y+d.y},${c.p.z+d.z}`)));
fs.writeFileSync(path.join(out,'preview.json'),JSON.stringify({status:'Render de estudio; no valida Bedrock',blocks:cells.length,cores:cores.length,visible_cores:visible.map(c=>c.p),sealed_and_open:'Mismo material; sello y herramienta siguen siendo mecánicas existentes',entity:'R6 intacta; el relevo revela vetas reales'},null,2)+'\n');
console.log(JSON.stringify({blocks:cells.length,cores:cores.length,visible:visible.map(c=>c.p)}));
