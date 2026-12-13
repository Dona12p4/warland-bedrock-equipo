// Propuesta estática. Solo escribe revision_08 y sus vistas de estudio.
// No modifica addon, geometría instalada, textura ni correspondencias persistidas.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const out=import.meta.dirname,venue=path.resolve(out,'../../../..'),addon=path.join(venue,'addon');
const templatePath=path.resolve(out,'../revision_07/cuerpo_material_legible.bbmodel');
const template=JSON.parse(fs.readFileSync(templatePath,'utf8'));
const {surfaceUV}=await import(pathToFileURL(path.join(addon,'tools/meteor_surface.mjs')));
const shapeText=fs.readFileSync(path.join(addon,'src/events/meteor/ShapeData.ts'),'utf8');
const sources=JSON.parse(shapeText.match(/= (.*) as const/)[1]).map((p,i)=>({...p,y:p.y+6,index:i+1}));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const uuid=s=>{const h=sha(s);return`${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;};
const key=p=>`${p.x},${p.y},${p.z}`;
const cores=new Map(template.elements.filter(e=>e.name.startsWith('core_')).map(e=>{const [x,y,z]=e.name.slice(5).split('_').map(Number);return[key({x,y,z}),e];}));
// Alturas de una masa ancha y desigual; no es una esfera escalada ni una pirámide.
const rows=[
 [-4,-2,[4,4,4,3,2]],
 [-3,-4,[3,6,6,6,6,4,4,3]],
 [-2,-5,[3,6,6,6,6,6,4,4,3,3]],
 [-1,-5,[4,6,6,6,6,6,4,4,4,3]],
 [ 0,-5,[4,6,6,6,6,4,4,4,4,3,2]],
 [ 1,-5,[3,4,6,6,4,4,4,4,4,3]],
 [ 2,-4,[3,4,4,4,4,4,3,3,2]],
 [ 3,-3,[3,3,4,3,3,3,2]],
 [ 4,-2,[2,3,3,2]],
];
// La abertura avanza por tramos de una o dos celdas; su fondo cambia de altura.
const cuts=new Map([[-4,{xs:[1,2],floor:1}],[-3,{xs:[1,2],floor:1}],[-2,{xs:[1,2],floor:1}],[-1,{xs:[2,3],floor:2}],[0,{xs:[2],floor:2}],[1,{xs:[2,3],floor:3}]]);
const cells=[],removed=[];
for(const [z,x0,heights] of rows)for(let i=0;i<heights.length;i++)for(let y=0;y<heights[i];y++){
 const p={x:x0+i,y,z},cut=cuts.get(z);
 if((p.x>=4&&(z===0||z===1))||(p.x===-5&&z===1))continue; // Dejar una celda de separación a los fragmentos laterales.
 if(cut&&cut.xs.includes(p.x)&&y>=cut.floor){removed.push(p);continue;}
 cells.push({p,part:'masa',core:false});
}
const fragments=[
 [[0,0,-6],[1,0,-6],[2,0,-6],[1,1,-6],[2,1,-6]],
 [[5,0,0],[5,0,1],[5,1,0]],
 [[-4,0,-5],[-3,0,-5],[-4,1,-5]],
];
fragments.forEach((points,i)=>points.forEach(([x,y,z])=>cells.push({p:{x,y,z},part:`fragmento_${i+1}`,core:false})));
const keys=new Set(cells.map(c=>key(c.p)));
if(keys.size!==cells.length)throw Error('Celdas solapadas');
const neighbor=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
// Tres testigos bajos y21interiores con seis vecinos sólidos. Coordenadas nuevas
// propuestas: no se trasladan los núcleos de un evento ya persistido.
const exposed=['0,2,-2','2,1,-1','-3,1,3'];
const enclosed=cells.filter(c=>c.part==='masa'&&neighbor.every(d=>keys.has(key({x:c.p.x+d.x,y:c.p.y+d.y,z:c.p.z+d.z}))));
enclosed.sort((a,b)=>((a.p.x+1.5)**2+(a.p.y-2)**2+(a.p.z+.5)**2)-((b.p.x+1.5)**2+(b.p.y-2)**2+(b.p.z+.5)**2)||key(a.p).localeCompare(key(b.p)));
const selected=[...exposed,...enclosed.slice(0,21).map(c=>key(c.p))];
if(new Set(selected).size!==24)throw Error('Selección de núcleos inválida');
const oldCores=[...cores.keys()];
selected.forEach((k,i)=>{const c=cells.find(c=>key(c.p)===k);if(!c)throw Error('Núcleo fuera del cuerpo '+k);c.core=true;c.coreSourceKey=oldCores[i];});
if(cells.filter(c=>c.core).length!==24)throw Error('Cantidad de núcleos');
const visible=cells.filter(c=>c.core&&neighbor.some(d=>!keys.has(key({x:c.p.x+d.x,y:c.p.y+d.y,z:c.p.z+d.z})))).map(c=>c.p);
if(visible.length!==3)throw Error('Debe haber tres núcleos exteriores');
for(const c of cells){
 let s=sources.find(s=>key(s)===(c.core?c.coreSourceKey:key(c.p)));
 if(!c.core){
  const q={x:c.p.x*.66,y:c.p.y*1.38,z:c.p.z*.76};
  s=[...sources].sort((a,b)=>((a.x-q.x)**2+(a.y-q.y)**2+(a.z-q.z)**2)-((b.x-q.x)**2+(b.y-q.y)**2+(b.z-q.z)**2)||a.index-b.index)[0];
 }
 if(!s)throw Error('Falta índice material');
 c.surfaceIndex=s.index;c.sourcePosition={x:s.x,y:s.y,z:s.z};
 c.surfaceStates={'warland_meteor:surface_a':s.index%16,'warland_meteor:surface_b':Math.floor(s.index/16)%7,'warland_meteor:surface_c':Math.floor(s.index/112),'warland_meteor:readable':true};
}
const groups=[...new Set(cells.map(c=>c.part))].map(name=>({uuid:uuid('r8group:'+name),name,origin:[0,0,0],rotation:[0,0,0],export:true,visibility:true,shade:true}));
function facesFor(c){
 if(c.core)return structuredClone(cores.get(c.coreSourceKey).faces);
 return Object.fromEntries(Object.entries(surfaceUV(c.sourcePosition)).map(([face,value])=>{
  const a=value.uv,b=a.map((n,i)=>n+value.uv_size[i]);
  return[face,{uv:face==='up'||face==='down'?[...b,...a]:[...a,...b],texture:0}];
 }));
}
const elements=cells.map(c=>({uuid:uuid('r8cube:'+key(c.p)),name:`${c.core?'core':'rock'}_${key(c.p).replaceAll(',','_')}`,type:'cube',from:[-(c.p.x+1)*16,c.p.y*16,c.p.z*16],to:[-c.p.x*16,(c.p.y+1)*16,(c.p.z+1)*16],origin:[0,0,0],box_uv:false,faces:facesFor(c)}));
const model={...template,name:'R8 · masa fracturada · estudio sin integrar',model_identifier:'warland_meteor.fractured_study',visible_box:[16,12,0],animations:[],elements,groups,
 outliner:groups.map(g=>({uuid:g.uuid,isOpen:false,children:cells.flatMap((c,i)=>c.part===g.name?[elements[i].uuid]:[])}))};
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'cuerpo_fracturado.bbmodel'),JSON.stringify(model,null,2)+'\n');
const terrain=(x,z)=>Math.floor((x+2)*.24+z*.1);
const slope=cells.map(c=>({...c,p:{...c.p}}));
for(const fragment of groups.filter(g=>g.name!=='masa')){
 const group=slope.filter(c=>c.part===fragment.name),base=group.filter(c=>c.p.y===0),lift=Math.max(...base.map(c=>terrain(c.p.x,c.p.z)));
 for(const c of group)c.p.y+=lift;
}
// La corteza, no el terreno, completa el apoyo local: extender solo las columnas
// inferiores hasta la ladera. Son celdas de estudio adicionales, jamás mineral.
const columnBases=new Map();
for(const c of slope){const column=`${c.p.x},${c.p.z}`;if(!columnBases.has(column)||c.p.y<columnBases.get(column).p.y)columnBases.set(column,c);}
for(const c of columnBases.values())for(let y=terrain(c.p.x,c.p.z);y<c.p.y;y++)slope.push({...c,core:false,p:{...c.p,y},supportExtension:true});
// Terreno esquemático conservado: roca de la masa bajo su superficie queda enterrada.
const slopeVisible=slope.filter(c=>c.p.y>=terrain(c.p.x,c.p.z));
if(slopeVisible.filter(c=>c.core).length!==24)throw Error('Pendiente oculta un núcleo del candidato: revisar la escena');
const slopeElements=slopeVisible.map(c=>({uuid:uuid('r8slope:'+key(c.p)),name:`${c.core?'core':'rock'}_${key(c.p).replaceAll(',','_')}`,type:'cube',from:[-(c.p.x+1)*16,c.p.y*16,c.p.z*16],to:[-c.p.x*16,(c.p.y+1)*16,(c.p.z+1)*16],origin:[0,0,0],box_uv:false,faces:facesFor(c)}));
const slopeModel={...model,name:'R8 · apoyo sobre pendiente esquemática',elements:slopeElements,outliner:groups.map(g=>({uuid:g.uuid,isOpen:false,children:slopeVisible.flatMap((c,i)=>c.part===g.name?[slopeElements[i].uuid]:[])}))};
fs.writeFileSync(path.join(out,'cuerpo_pendiente.bbmodel'),JSON.stringify(slopeModel,null,2)+'\n');
const textureHashes=model.textures.map(t=>({name:t.name,sha256:sha(Buffer.from(t.source.split(',')[1],'base64')),mode:t.render_mode}));
const summary={status:'Propuesta de estudio; no integra ni valida Bedrock',cells:cells.length,main:cells.filter(c=>c.part==='masa').length,fragmentCells:fragments.map(f=>f.length),cores:24,corePositions:'24 coordenadas nuevas solo para el candidato:3 exteriores bajos y21 interiores con6vecinos; registros anteriores intactos',visibleCores:visible,removedFracture:removed,
 textures:textureHashes,maximumFragmentRadius:Math.max(...cells.filter(c=>c.part!=='masa').flatMap(c=>[0,1].flatMap(dx=>[0,1].map(dz=>Math.hypot(c.p.x+dx,c.p.z+dz))))),
 sourceModel:templatePath,sourceModelSha256:sha(fs.readFileSync(templatePath)),materialRule:'PNG exactos. Cada celda referencia un índice1..335 existente; no renumerar esos índices al integrar.',
 slope:'Pendiente esquemática conservada; la corteza se prolonga hacia abajo hasta el apoyo local, sin rellenar ni aplanar el terreno. No representa el sondeo actual.',
 limits:['No captura Bedrock','Sin bloom ni emisivo de estudio; el shader no acredita emisión8 o cierre negro','24 núcleos,3exteriores y21interiores; coordenadas solo del nuevo candidato','Celdas/UV constituyen propuesta; no migrar registros existentes'],cellsMap:cells,slopeMap:slopeVisible};
fs.writeFileSync(path.join(out,'estudio.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({cells:summary.cells,main:summary.main,fragments:summary.fragmentCells,cores:24,visibleCores:visible,textureHashes,maximumFragmentRadius:summary.maximumFragmentRadius}));
