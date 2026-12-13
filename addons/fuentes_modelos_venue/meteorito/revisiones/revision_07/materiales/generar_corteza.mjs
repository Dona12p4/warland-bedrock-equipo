// Variante legible R7: derivación del generador nativo R6, no edición del PNG aprobado.
// Paleta y placas propias basadas en moodboard; no cambia geometría, UV ni runtime.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {deflateSync,inflateSync} from 'node:zlib';
const OUT=import.meta.dirname;
const palette={
 fissure:'#1A181F',shadow:'#29262F',low:'#34313B',slate:'#3C3944',slate2:'#48444F',edge:'#5D5864',glint:'#716A78',
 dormant:'#29262F',violetBank:'#302238',violetDark:'#4F2A70',violet:'#8B43C4',violetBright:'#B46DE4',violetLight:'#DEB5F7',
 cyanBank:'#19323D',cyanDark:'#087D7D',cyan:'#00BCA8',cyanBright:'#57E8D4',cyanLight:'#B5FFF0'
};
const rgba=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).concat(255);
const C=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,rgba(v)]));
const mod=(n,k)=>(n%k+k)%k;
const hash=(x,y,s=0)=>{let n=Math.imul(x+39,73856093)^Math.imul(y+71,19349663)^Math.imul(s+13,83492791);n=Math.imul(n^(n>>>13),1274126177);return(n>>>0)/4294967295;};
const rockLevels=[C.shadow,C.low,C.slate,C.slate2,C.edge,C.glint];
function rockColor(p,f){
 // Valor general próximo entre placas: las fronteras no dibujan paneles planos.
 let level=f.id%4===0?1:2;
 const u=Math.floor(f.u),v=Math.floor(f.v),gx=Math.floor(u/18),gy=Math.floor(v/16);
 const lx=mod(u,18),ly=mod(v,16),zone=hash(gx,gy,f.id+201);
 // Cada región aloja un plano grande y uno secundario, con bordes mordidos.
 // Ocupan cerca del40% del interior; el resto queda tranquilo. No grano2px.
 const ax=1+Math.floor(hash(gx,gy,f.id+211)*3),ay=1+Math.floor(hash(gx,gy,f.id+217)*3);
 const width=9+Math.floor(hash(gx,gy,f.id+223)*3),height=7+Math.floor(hash(gx,gy,f.id+227)*3);
 const rx=lx-ax,ry=ly-ay;
 const chamfer=ry<2||ry>=height-2?2:0;
 const nick=hash(Math.floor(ry/2),gx+gy*11,f.id+231)>.68?1:0;
 const main=ry>=0&&ry<height&&rx>=chamfer+nick&&rx<width-chamfer;
 const sx=mod(lx-11,18),sy=ly-10,second=sx<6&&sy>=0&&sy<5&&!(sx===0&&sy===0)&&!(sx>3&&sy>2);
 if(main)level=zone>.3?3:0;
 if(second)level=zone>.5?1:3;
 // Fragmento interno subordinado: no textura uniforme en cada píxel del plano.
 if(main&&zone>.76&&rx>width-5&&ry>height-4)level=2;
 let color=rockLevels[level];
 // Labio corto en una parte de los planos internos, nunca su perímetro entero.
 if(main&&zone>.62&&f.gap>3&&ry===2&&rx>2&&rx<6)color=C.edge;
 if(main&&zone>.84&&f.gap>3&&ry===height-2&&rx>3&&rx<7)color=C.shadow;
 const segment=hash(Math.floor(u/5),Math.floor(v/4),f.edge+31);
 const bite=(hash(Math.floor(u/2),Math.floor(v/3),f.edge+71)-.5)*2.8;
 const gap=f.gap+bite;
 // Desaparece la unión en parte del perímetro; mordidas de1–3px rompen la línea.
 if(segment>.46){
  if(gap<.38)color=segment>.91?C.dormant:C.fissure;
  else if(gap<.95)color=C.shadow;
  else if(gap<2.2&&f.light>.05&&segment>.61)color=segment>.88?C.edge:rockLevels[Math.min(4,level+1)];
 }
 return color;
}
const tileFragments=[
 {x:0,y:1,shade:'low',rows:['0111110','1111111','1111110','0111100','0011000']},
 {x:9,y:3,shade:'slate2',rows:['0111100','1111110','0111111','0011100']},
 {x:4,y:10,shade:'slate2',rows:['0011100','0111110','1111111','0111110','0011100']}
];
function platePixel(x,y,variant=0){
 x=mod(x,16);y=mod(y,16);if(variant%2)[x,y]=[15-y,x];if(variant%4>=2)x=15-x;
 let color=C.slate;
 for(const f of tileFragments){const dx=x-f.x,dy=y-f.y;if(dy>=0&&dy<f.rows.length&&dx>=0&&f.rows[dy][dx]==='1')color=C[f.shade];}
 // Uniones abiertas y pequeños planos astillados: no rombo cerrado ni marco.
 const cuts=[[3,5],[4,5],[5,6],[6,6],[11,8],[12,8],[13,7],[1,12],[2,12]];
 const lips=[[2,4],[3,4],[10,4],[11,4],[12,4],[5,11],[6,11],[7,11]];
 if(cuts.some(([a,b])=>a===x&&b===y))color=C.shadow;
 if(lips.some(([a,b])=>a===x&&b===y))color=C.edge;
 if((x===4&&y===5)||(x===12&&y===8))color=C.fissure;
 if((x===5&&y===6)||(x===13&&y===7))color=C.dormant;
 const grain=hash(Math.floor(x/3),Math.floor(y/2),17);
 if(color===C.slate&&grain>.86)color=C.low;
 return color;
}
const image=(w,h)=>({w,h,pixels:new Uint8Array(w*h*4)});
function put(img,x,y,col){img.pixels.set(col,(y*img.w+x)*4);}
function get(img,x,y){return img.pixels.slice((y*img.w+x)*4,(y*img.w+x)*4+4);}
const FACES=['north','east','south','west','up','down'];
const cells=[];
for(let iy=0;iy<9;iy++)for(let iz=0;iz<9;iz++)for(let ix=0;ix<9;ix++){
 const x=ix-4,y=iy-4,z=iz-4;
 if(((x-.13*Math.sin(y))/4.35)**2+((y+.07*z)/4.4)**2+((z+.14*Math.cos(y))/4.2)**2<=1)cells.push([ix,iy,iz]);
}
function surfacePoint(face,u,v){
 const a=Math.min(8,Math.floor(u/16)),b=Math.min(8,Math.floor(v/16));
 if(face==='north'||face==='south'){
  const m=cells.filter(c=>c[0]===a&&c[1]===8-b).map(c=>c[2]);
  return[u-72,144-v,m.length?((face==='north'?Math.min(...m):Math.max(...m)+1)*16-72):0];
 }
 if(face==='east'||face==='west'){
  const m=cells.filter(c=>c[2]===a&&c[1]===8-b).map(c=>c[0]);
  return[m.length?((face==='west'?Math.min(...m):Math.max(...m)+1)*16-72):0,144-v,u-72];
 }
 const m=cells.filter(c=>c[0]===a&&c[2]===b).map(c=>c[1]);
 return[u-72,m.length?((face==='down'?Math.min(...m):Math.max(...m)+1)*16):72,v-72];
}
const fractureSeeds=Array.from({length:42},(_,i)=>{const a=i*2.39996323,v=1-2*(i+.5)/42,r=Math.sqrt(1-v*v);return[62*r*Math.cos(a),72+62*v,62*r*Math.sin(a)];});
function fracture(p){
 const n=fractureSeeds.map((s,i)=>({d:s.reduce((a,q,k)=>a+(p[k]-q)**2,0),i})).sort((a,b)=>a.d-b.d);
 const a=n[0],b=n[1],sep=Math.hypot(...fractureSeeds[a.i].map((q,k)=>q-fractureSeeds[b.i][k]));
 const normal=fractureSeeds[b.i].map((q,k)=>(q-fractureSeeds[a.i][k])/sep);
 const seed=fractureSeeds[a.i],radial=[seed[0],seed[1]-72,seed[2]],length=Math.hypot(...radial),nrm=radial.map(x=>x/length);
 let tangent=[nrm[2],0,-nrm[0]],tl=Math.hypot(...tangent);if(tl<.01){tangent=[1,0,0];tl=1;}tangent=tangent.map(x=>x/tl);
 const bitangent=[nrm[1]*tangent[2]-nrm[2]*tangent[1],nrm[2]*tangent[0]-nrm[0]*tangent[2],nrm[0]*tangent[1]-nrm[1]*tangent[0]];
 return{gap:(b.d-a.d)/(2*sep),id:a.i,edge:Math.min(a.i,b.i)*47+Math.max(a.i,b.i),
  u:p.reduce((s,x,k)=>s+x*tangent[k],0),v:p.reduce((s,x,k)=>s+x*bitangent[k],0),
  light:normal[0]*-.45+normal[1]*.8-normal[2]*.5,
  cyan:[1,8].includes((Math.min(a.i,b.i)*13+Math.max(a.i,b.i)*29)%11)};
}
const atlas=image(512,512);
for(let fi=0;fi<6;fi++)for(let v=0;v<144;v++)for(let u=0;u<144;u++){
 const face=FACES[fi],ox=fi%3*144,oy=Math.floor(fi/3)*144,p=surfacePoint(face,u+.5,v+.5);
 put(atlas,ox+u,oy+v,rockColor(p,fracture(p)));
}
for(let tile=0;tile<8;tile++)for(let v=0;v<48;v++)for(let u=0;u<48;u++)
 put(atlas,tile*48+u,304+v,platePixel(u+tile*7,v+tile*11,(tile+Math.floor(u/16)+Math.floor(v/16))%4));
// Conserva el canal alfa R6 también en una franja no referenciada por bloques.
for(let v=0;v<16;v++)for(let u=0;u<64;u++)put(atlas,u,368+v,C.slate);
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1;}return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),body=Buffer.concat([t,data]),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([size,body,crc]);}
function png(img){const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(img.w,0);ihdr.writeUInt32BE(img.h,4);ihdr[8]=8;ihdr[9]=6;
 const rows=Buffer.alloc((img.w*4+1)*img.h);for(let y=0;y<img.h;y++)rows.set(img.pixels.slice(y*img.w*4,(y+1)*img.w*4),y*(img.w*4+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);}
function readPNG(filename){
 const b=fs.readFileSync(filename),idat=[];let w,h,type;
 for(let at=8;at<b.length;){const len=b.readUInt32BE(at),kind=b.toString('ascii',at+4,at+8),d=b.subarray(at+8,at+8+len);if(kind==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);type=d[9];if(d[8]!==8||d[12]!==0)throw Error('PNG requiere8bit nointerlaced');}if(kind==='IDAT')idat.push(d);at+=len+12;}
 if(type!==6)throw Error('PNG requiere RGBA');const raw=inflateSync(Buffer.concat(idat)),out=image(w,h),stride=w*4;
 for(let y=0;y<h;y++)for(let x=0;x<stride;x++){
  const f=raw[y*(stride+1)],v=raw[y*(stride+1)+1+x],l=x>=4?out.pixels[y*stride+x-4]:0,u=y?out.pixels[(y-1)*stride+x]:0,ul=y&&x>=4?out.pixels[(y-1)*stride+x-4]:0;
  const p=l+u-ul,pa=Math.abs(p-l),pb=Math.abs(p-u),pc=Math.abs(p-ul),pr=pa<=pb&&pa<=pc?l:pb<=pc?u:ul;
  out.pixels[y*stride+x]=(v+[0,l,u,Math.floor((l+u)/2),pr][f])&255;
 }return out;
}
const original=readPNG(path.resolve(OUT,'../../revision_06/materiales/meteorito_astral.png'));
if(original.w!==atlas.w||original.h!==atlas.h)throw Error('Cambió la resolución del atlas');
for(let i=3;i<atlas.pixels.length;i+=4)if(atlas.pixels[i]!==original.pixels[i])throw Error('Cambió el canal alfa aprobado');
const destination=path.join(OUT,'meteorito_corteza.png');fs.writeFileSync(destination,png(atlas));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
fs.writeFileSync(path.join(OUT,'materiales.json'),JSON.stringify({status:'Candidato R7 para material legible; no validado en Bedrock',
 source:'../../revision_06/materiales/generar_materiales.mjs',source_png_sha256:sha(fs.readFileSync(path.resolve(OUT,'../../revision_06/materiales/meteorito_astral.png'))),
 rock_png_sha256:sha(fs.readFileSync(destination)),palette,dimensions:[512,512],alpha:'idéntico a R6',
 rules:['Mismos planos, escala, fracturas y geometría; ventanas lilas sustituidas por corteza de su campo original',
 'La entidad mantiene su PNG R6; esta variante sólo se usa en roca de bloques con readable=true',
 'Núcleo utiliza recortes claros del atlas R6 original; no usa tiles rechazados',
 'Sin cambios de forma, posición de mineral, cantidad24, herramienta, sello ni loot']},null,2)+'\n');
console.log('Corteza legible generada sólo en '+OUT);
