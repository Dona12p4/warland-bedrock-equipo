import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

// Leer los mismos exportados que se empaquetan, nunca una segunda silueta escrita a mano.
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const geoText=fs.readFileSync(path.join(root,'resource_packs/models/entity/meteorito_astral.geo.json'),'utf8');
const animText=fs.readFileSync(path.join(root,'resource_packs/animations/meteorito_astral.animation.json'),'utf8');
const geometry=JSON.parse(geoText)['minecraft:geometry'][0];
const animation=JSON.parse(animText).animations['animation.warland_meteor.caida'];
const bones=new Map(geometry.bones.map(b=>[b.name,b]));
const fail=message=>{throw new Error(`ContactGeometry: ${message}`);};
const vector=value=>{
 const result=value.map(Number);
 if(result.length!==3||result.some(n=>!Number.isFinite(n)))fail('canal no numérico');
 return result;
};
const rounded=n=>Number(n.toFixed(8));
for(const [name,channels] of Object.entries(animation.bones)){
 if(name==='raiz'){
  if(Object.keys(channels).some(k=>k!=='position'))fail('la raíz contiene algo más que traslación');
 }else if(name!=='cuerpo')fail(`transformación animada no soportada: ${name}`);
}
const pivot=vector(bones.get('cuerpo').pivot).map(n=>n/16);
const prisms=[];
for(const bone of geometry.bones){
 if(bone.rotation?.some(n=>Number(n)!==0)||bone.scale?.some(n=>Number(n)!==1))fail(`transformación estática no soportada: ${bone.name}`);
 for(const cube of bone.cubes??[]){
  let ancestor=bone;let reachesBody=false;
  while(ancestor){if(ancestor.name==='cuerpo')reachesBody=true;ancestor=bones.get(ancestor.parent);}
  if(!reachesBody)fail(`cubo fuera de cuerpo: ${bone.name}`);
  if(cube.rotation?.some(n=>Number(n)!==0)||cube.inflate)fail('cubo girado/inflado no soportado');
  const min=vector(cube.origin).map(n=>n/16),size=vector(cube.size).map(n=>n/16);
  if(size.some(n=>n<=0))fail('cubo sin volumen');
  // Una fila de varios bloques no se convierte en una gran caja al girar.
  const count=size.map(n=>Math.ceil(n));
  for(let x=0;x<count[0];x++)for(let y=0;y<count[1];y++)for(let z=0;z<count[2];z++){
   const index=[x,y,z],lo=min.map((n,i)=>rounded(n+size[i]*index[i]/count[i]));
   const hi=min.map((n,i)=>rounded(n+size[i]*(index[i]+1)/count[i]));
   prisms.push([...lo,...hi]);
  }
 }
}
const channels=animation.bones.cuerpo;
const sample=(channel,frame,fallback)=>{
 if(!channel)return fallback;
 if(Array.isArray(channel))return vector(channel);
 const keys=Object.entries(channel).map(([time,value])=>({frame:Number(time)*20,v:vector(value)})).sort((a,b)=>a.frame-b.frame);
 const end=keys.findIndex(k=>k.frame>=frame);
 if(end<0)return keys.at(-1).v;
 if(end===0)return keys[0].v;
 const a=keys[end-1],b=keys[end],t=(frame-a.frame)/(b.frame-a.frame);
 return a.v.map((n,i)=>n+(b.v[i]-n)*t);
};
const lastFrame=Math.ceil(animation.animation_length*20),poses=[];
for(let frame=0;frame<=lastFrame;frame++)poses.push([
 ...sample(channels.position,frame,[0,0,0]).map(n=>rounded(n/16)),
 ...sample(channels.rotation,frame,[0,0,0]).map(rounded),
 ...sample(channels.scale,frame,[1,1,1]).map(rounded),
]);
const hash=createHash('sha256').update(geoText).update(animText).digest('hex');
const output=`// Generado por tools/generate_contact_geometry.mjs. Geometría RP + pose local de cuerpo.\n// X/Y/Z ya son los del export Bedrock; la traslación de raiz NO se incluye.\nexport const CONTACT_SOURCE_SHA256=${JSON.stringify(hash)};\nexport const CONTACT_PIVOT=${JSON.stringify(pivot)} as const;\n// Prismas <= 1 bloque por eje: min XYZ, max XYZ.\nexport const CONTACT_PRISMS:readonly (readonly number[])[]=${JSON.stringify(prisms)};\n// Frame entero a 20 Hz: posición XYZ en bloques, rotación XYZ en grados, escala XYZ.\nexport const CONTACT_POSES:readonly (readonly number[])[]=${JSON.stringify(poses)};\n`;
fs.writeFileSync(path.join(root,'src/events/meteor/ContactGeometryData.ts'),output);
console.log(`ContactGeometry: ${prisms.length} prismas, ${poses.length} poses; ${hash.slice(0,12)}`);
