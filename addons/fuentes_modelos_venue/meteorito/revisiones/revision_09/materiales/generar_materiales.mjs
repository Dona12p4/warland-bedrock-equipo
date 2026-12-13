// Exportación técnica R9: fuentes imagegen -> tiles16 y atlasUV histórico512.
// No genera geometría ni cambia el plan, IDs o inventarios.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {png} from './png.mjs';
const require=createRequire(import.meta.url);
const sharp=require(path.join(process.env.XDG_CACHE_HOME??path.join(os.homedir(),'.cache'),'blockbench-mcp-headless/render/node_modules/sharp'));
const OUT=import.meta.dirname;
const image=(w,h)=>({w,h,pixels:new Uint8Array(w*h*4)});
const get=(im,x,y)=>Array.from(im.pixels.slice((y*im.w+x)*4,(y*im.w+x)*4+4));
const put=(im,x,y,p)=>im.pixels.set(p,(y*im.w+x)*4);
async function read(file){const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});return{w:info.width,h:info.height,pixels:data};}
const violet=([r,g,b])=>r>85&&b>r&&b>g*1.5;
const cyan=([r,g,b])=>g>100&&g>r*1.3&&b>r*1.3;
const sources=Object.fromEntries(await Promise.all(['corteza','nucleo','fragmento'].map(async n=>[n,await read(path.join(OUT,'fuentes',n+'.png'))])));
// Paleta discreta tomada de las fuentes; evita gradientes subpíxel en el export.
const stone=[[35,33,42],[46,43,54],[57,53,66],[68,63,77],[80,74,90],[91,84,100]];
const ore=[[120,76,157],[148,93,185],[174,118,211]],teal=[[83,181,182]];
const nearest=(p,palette)=>palette.reduce((a,b)=>p.slice(0,3).reduce((v,c,i)=>v+(c-b[i])**2,0)<p.slice(0,3).reduce((v,c,i)=>v+(c-a[i])**2,0)?b:a).concat(255);
const rock=image(16,16),core=image(16,16),fragment=image(16,16);
for(let y=0;y<16;y++)for(let x=0;x<16;x++){
 const s=sources.corteza,p=get(s,Math.floor((x+.5)*s.w/16),Math.floor((y+.5)*s.h/16));
 put(rock,x,y,nearest(p,stone));
 const o=sources.nucleo,vs=[],cs=[];let count=0;
 for(let sy=Math.floor(y*o.h/16);sy<Math.floor((y+1)*o.h/16);sy++)for(let sx=Math.floor(x*o.w/16);sx<Math.floor((x+1)*o.w/16);sx++){
  const q=get(o,sx,sy);count++;if(violet(q))vs.push(q);else if(cyan(q))cs.push(q);
 }
 // Cobertura >=25% conserva las vetas finas al reducir; no añade trazos nuevos.
 const mean=a=>[0,1,2].map(i=>a.reduce((v,p)=>v+p[i],0)/a.length);
 put(core,x,y,vs.length/count>=.25?nearest(mean(vs),ore):cs.length/count>=.25?nearest(mean(cs),teal):get(rock,x,y));
}
// Recorte alfa del sprite y export nearest a14px dentro de lienzo16, margen1.
const f=sources.fragmento;let x0=f.w,y0=f.h,x1=0,y1=0;
for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++)if(get(f,x,y)[3]>=128){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
const side=Math.max(x1-x0+1,y1-y0+1),cx=(x0+x1+1)/2,cy=(y0+y1+1)/2;
for(let y=1;y<15;y++)for(let x=1;x<15;x++){
 const sx=Math.floor(cx-side/2+(x-.5)*side/14),sy=Math.floor(cy-side/2+(y-.5)*side/14);
 if(sx<0||sx>=f.w||sy<0||sy>=f.h)continue;
 const p=get(f,sx,sy);if(p[3]<128)continue;
 put(fragment,x,y,nearest(p,violet(p)?ore:cyan(p)?teal:stone));
}
const mask=await read(path.join(OUT,'../../revision_06/materiales/meteorito_astral.png'));
const atlas=image(512,512),clean=image(512,512);
const offsets=[[0,0],[144,0],[288,0],[0,144],[144,144],[288,144]];
function inner(x,y){for(let i=0;i<2;i++){const u=x-offsets[i][0],v=y-offsets[i][1];if(u>=48&&u<96&&v>=48&&v<96&&!(i===0&&v>=80&&u>=80)&&!(i===1&&v>=80&&(u<64||u>=80)))return true;}return false;}
for(let y=0;y<512;y++)for(let x=0;x<512;x++)if(get(mask,x,y)[3]){
 const r=get(rock,x%16,y%16);put(clean,x,y,r);let p=inner(x,y)?get(core,x%16,y%16):r;
 if(y>=368&&y<384&&x<64)p=(x<32?ore[(x+y)%ore.length]:teal[0]).concat(255);
 put(atlas,x,y,p);
}
const files={rock,core,fragment,meteorito_astral:atlas,meteorito_corteza:clean};
for(const [name,im]of Object.entries(files))fs.writeFileSync(path.join(OUT,name+'.png'),png(im));
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
fs.writeFileSync(path.join(OUT,'materiales.json'),JSON.stringify({revision:'09',status:'Integración aprobada; aspecto en Bedrock por validar',tile_size:16,atlas_size:512,method:'Fuentes imagegen; export cobertura25% para vetas, paleta discreta, sprite nearest y alfa128. Atlas periódico1px/texel con máscara R6.',files:Object.fromEntries(Object.keys(files).map(n=>[n+'.png',sha(path.join(OUT,n+'.png'))])),sources:Object.fromEntries(Object.keys(sources).map(n=>[n+'.png',sha(path.join(OUT,'fuentes',n+'.png'))])),fragment_crop:{x0,y0,x1,y1,side}},null,2)+'\n');
// Copias editables: mismas caras, UV, huesos y animaciones; sólo cambia el PNG.
for(const [src,name,body]of [['revision_06/meteorito_astral.bbmodel','meteorito_astral',false],['revision_08/cuerpo_fracturado.bbmodel','cuerpo_fracturado',true],['revision_08/cuerpo_pendiente.bbmodel','cuerpo_pendiente',true]]){
 const model=JSON.parse(fs.readFileSync(path.join(OUT,'../..',src),'utf8'));
 for(let i=0;i<model.textures.length;i++){const file=body&&i===0?'meteorito_corteza':'meteorito_astral';Object.assign(model.textures[i],{name:file+' R9',source:'data:image/png;base64,'+fs.readFileSync(path.join(OUT,file+'.png')).toString('base64'),path:'',relative_path:''});}
 fs.writeFileSync(path.join(OUT,'..',name+'.bbmodel'),JSON.stringify(model,null,2)+'\n');
}
console.log('R9 exportado: tiles16, atlas512, geometría conservada.');
