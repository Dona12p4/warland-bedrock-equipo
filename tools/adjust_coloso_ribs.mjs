// Narrow anatomy correction. Authoring only; never opens a Minecraft world.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const root=path.resolve(import.meta.dirname,'..');
const {Vector3:V,Quaternion:Q,Euler:E}=createRequire(path.resolve(process.argv[2]))('three');
const base='1c80aae4f6bfae3f73dec4cef8fba842652deeb7';
const factor=.62, rad=Math.PI/180;
const source=rel=>JSON.parse(execFileSync('git',['show',`${base}:${rel}`],{cwd:root,encoding:'utf8',maxBuffer:30e6}));
const read=rel=>JSON.parse(fs.readFileSync(path.join(root,rel),'utf8'));
const write=(rel,data)=>{const p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(data)+'\n');};
function writeGeometry(rel,data){
 let original=execFileSync('git',['show',`${base}:${rel}`],{cwd:root,encoding:'utf8',maxBuffer:30e6});
 for(const b of data['minecraft:geometry'][0].bones.filter(rib)){
  const name=original.indexOf('"name": "'+b.name+'"'),start=original.lastIndexOf('{',name);
  let depth=0,quoted=false,escaped=false,end=start;
  for(;end<original.length;end++){
   const c=original[end];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue;}
   if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){end++;break;}
  }
  const replacement=JSON.stringify(b,null,2).replaceAll('\n','\r\n        ');
  original=original.slice(0,start)+replacement+original.slice(end);
 }
 if(JSON.stringify(JSON.parse(original))!==JSON.stringify(data))throw Error('Formatting changed model data');
 fs.writeFileSync(path.join(root,rel),original);
}
const rib=b=>b.name==='left_ribs'||b.name==='right_ribs';
const point=a=>new V(-a[0],a[1],a[2]);
const xyz=v=>[-v.x,v.y,v.z].map(n=>Math.round(n*1e7)/1e7);
function adjust(geo){
 const result=structuredClone(geo), anchor=geo.bones.find(b=>b.name==='torso').pivot[1]+39;
 for(const b of result.bones.filter(rib)) for(const [index,c] of b.cubes.entries()){
  const row=Math.floor(index/6), width=[1,1.02,1.10,1.30][row], depth=[1,1,1.035,1.18][row];
  const center=point(c.origin.map((v,i)=>v+c.size[i]/2));
  if(center.distanceTo(point(c.pivot))>1e-6)throw Error('Noncentral cube pivot needs explicit review');
  const q=new Q().setFromEuler(new E(-c.rotation[0]*rad,-c.rotation[1]*rad,c.rotation[2]*rad,'ZYX'));
  const axis=new V(1,0,0).applyQuaternion(q), next=axis.clone(); next.x*=width; next.y*=factor; next.z*=depth;
  const length=next.length();next.normalize();
  // Shorten the tilted segment along its own length; keep rib thickness and UVs.
  const rotation=new Q().setFromUnitVectors(axis,next).multiply(q);
  const e=new E().setFromQuaternion(rotation,'ZYX');
  center.y=anchor+factor*(center.y-anchor);
  // Lower ribs now wrap a higher/wider section of the chest, outside its core.
  center.x*=width;center.z=5+(center.z-5)*depth;
  c.size[0]=Math.round(c.size[0]*length*1e7)/1e7;
  c.pivot=xyz(center);c.origin=c.pivot.map((v,i)=>Math.round((v-c.size[i]/2)*1e7)/1e7);
  c.rotation=[-e.x/rad,-e.y/rad,e.z/rad].map(n=>Math.round(n*1e7)/1e7);
 }
 return result;
}
const paths=['packs/resource_packs/WARLAND_UmbralLoading_RP/models/entity/pasado_coloso.geo.json','packs/resource_packs/WARLAND_ColosoPasivo_RP/models/entity/coloso_pasivo.geo.json'];
for(const rel of paths){
 const original=source(rel), expected=structuredClone(original);expected['minecraft:geometry'][0]=adjust(expected['minecraft:geometry'][0]);
 const current=read(rel);
 if(JSON.stringify(current)!==JSON.stringify(original)&&JSON.stringify(current)!==JSON.stringify(expected))throw Error('Unrelated model changes: '+rel);
 writeGeometry(rel,expected);
}
const rel='catalogo/coloso-reposo/model.json',old=source(rel),next=structuredClone(old);
next.geometry=adjust(next.geometry);
if(![old,next].some(d=>JSON.stringify(d)===JSON.stringify(read(rel))))throw Error('Unrelated preview changes');
write(rel,next);
write('catalogo/coloso-costillas/before.json',old);
write('catalogo/coloso-costillas/after.json',next);
console.log('Updated 48 rib segments per model; hierarchy, pivots, textures and animation clips preserved.');
