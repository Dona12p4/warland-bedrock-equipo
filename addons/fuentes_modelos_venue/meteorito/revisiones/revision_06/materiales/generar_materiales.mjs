// Autoría de texturas voxel R6. Escribe solo junto a este archivo.
// Paleta y placas propias basadas en moodboard; no cambia geometría, UV ni runtime.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {deflateSync,inflateSync} from 'node:zlib';
const OUT=import.meta.dirname, SOURCE=path.resolve(OUT,'../../..');
const palette={
 fissure:'#1A181F',shadow:'#29262F',low:'#34313B',slate:'#3C3944',slate2:'#48444F',edge:'#5D5864',glint:'#716A78',
 dormant:'#4B355E',violetBank:'#302238',violetDark:'#4F2A70',violet:'#8B43C4',violetBright:'#B46DE4',violetLight:'#DEB5F7',
 cyanBank:'#19323D',cyanDark:'#087D7D',cyan:'#00BCA8',cyanBright:'#57E8D4',cyanLight:'#B5FFF0'
};
const rgba=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).concat(255);
const C=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,rgba(v)]));
const mod=(n,k)=>(n%k+k)%k;
const hash=(x,y,s=0)=>{let n=Math.imul(x+39,73856093)^Math.imul(y+71,19349663)^Math.imul(s+13,83492791);n=Math.imul(n^(n>>>13),1274126177);return(n>>>0)/4294967295;};
const rockLevels=[C.shadow,C.low,C.slate,C.slate2,C.edge,C.glint];
const tileSeeds=[[2,3],[12,5],[7,13]];
function tileField(x,y,scale=1){
 const n=[];
 for(let i=0;i<3;i++)for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
  const sx=(tileSeeds[i][0]+16*dx)*scale,sy=(tileSeeds[i][1]+16*dy)*scale;
  n.push({d:(x-sx)**2+(y-sy)**2,x:sx,y:sy,id:i});
 }
 n.sort((a,b)=>a.d-b.d);const [a,b]=n,sep=Math.hypot(a.x-b.x,a.y-b.y);
 const third=n[2],thirdSep=Math.hypot(a.x-third.x,a.y-third.y);
 return{gap:(b.d-a.d)/(2*sep),junction:(third.d-a.d)/(2*thirdSep),id:a.id,edge:a.id*3+b.id,u:x,v:y,
  light:((b.x-a.x)*-.45+(b.y-a.y)*-.8)/sep,cyan:(a.id+b.id===3&&y>8*scale)};
}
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
function matrixPixel(x,y){
 const g=hash(Math.floor(x/3),Math.floor(y/3),34);
 return g>.82?[39,34,48,255]:g<.15?[22,23,31,255]:[29,29,39,255];
}
function coreColor(x,y,f){
 // Los máximos claros solo aparecen en nudos; el cauce permanece saturado.
 if(f.gap<.55&&f.junction<1.15)return f.cyan?C.cyanLight:C.violetLight;
 if(f.gap<.55)return f.cyan?C.cyanBright:C.violetBright;
 if(f.gap<1.15)return f.cyan?C.cyan:C.violet;
 if(f.gap<1.8)return f.cyan?C.cyanDark:C.violetDark;
 if(f.gap<2.5)return f.cyan?C.cyanBank:C.violetBank;
 return matrixPixel(x,y);
}
function corePixel(x,y){return coreColor(x,y,tileField(x+.5,y+.5));}
const image=(w,h)=>({w,h,pixels:new Uint8Array(w*h*4)});
function put(img,x,y,col){img.pixels.set(col,(y*img.w+x)*4);}
function get(img,x,y){return img.pixels.slice((y*img.w+x)*4,(y*img.w+x)*4+4);}
const rock=image(16,16),core=image(16,16);
for(let y=0;y<16;y++)for(let x=0;x<16;x++){
 const p=platePixel(x,y);put(rock,x,y,p);put(core,x,y,corePixel(x,y));
}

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
function inner(face,u,v){return ['north','east'].includes(face)&&u>=48&&u<96&&v>=48&&v<96&&!(face==='north'&&v>=80&&u>=80)&&!(face==='east'&&v>=80&&(u<64||u>=80));}
const atlas=image(512,512),emission=image(512,512),mer=image(512,512);
for(let y=0;y<512;y++)for(let x=0;x<512;x++)put(mer,x,y,[0,0,255,255]);
for(let fi=0;fi<6;fi++)for(let v=0;v<144;v++)for(let u=0;u<144;u++){
 const face=FACES[fi],ox=fi%3*144,oy=Math.floor(fi/3)*144,p=surfacePoint(face,u+.5,v+.5),f=fracture(p);
 // El atlas usa placas continuas a escala del cuerpo, no un sello16 repetido.
 let col=rockColor(p,f),lit=false;
 if(inner(face,u,v)){
  // 2–3 islas a escala de la ventana, con bordes de píxel nativos.
  const field=tileField(u-48+.5,v-48+.5,3);
  col=coreColor(u,v,field);lit=field.gap<1.8;
 }
 put(atlas,ox+u,oy+v,col);
 if(lit){put(emission,ox+u,oy+v,col);put(mer,ox+u,oy+v,[0,230,230,255]);}
}
for(let tile=0;tile<8;tile++)for(let v=0;v<48;v++)for(let u=0;u<48;u++){
 // Las UV de salientes extraen solo8–18px: placas secundarias de8–16px.
 put(atlas,tile*48+u,304+v,platePixel(u+tile*7,v+tile*11,(tile+Math.floor(u/16)+Math.floor(v/16))%4));
}
for(let v=0;v<16;v++)for(let u=0;u<64;u++){
 const cyan=u>=32,edge=Math.min(u%32,31-u%32,v,15-v),colors=cyan?[C.cyanDark,C.cyan,C.cyanLight]:[C.violetDark,C.violet,C.violetLight];
 const col=colors[Math.min(2,Math.floor(edge/2))];put(atlas,u,368+v,col);put(emission,u,368+v,col);put(mer,u,368+v,[0,230,230,255]);
}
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
function enlarge(src,factor){const out=image(src.w*factor,src.h*factor);for(let y=0;y<out.h;y++)for(let x=0;x<out.w;x++)put(out,x,y,get(src,Math.floor(x/factor),Math.floor(y/factor)));return out;}
for(const[name,img]of Object.entries({rock,core,meteorito_astral:atlas,meteorito_astral_emissive:emission,meteorito_astral_mer:mer,rock_16x:enlarge(rock,16),core_16x:enlarge(core,16)}))fs.writeFileSync(path.join(OUT,name+'.png'),png(img));
const previousRock=readPNG(path.resolve(OUT,'../../revision_05/materiales/rock.png'));
const previousCore=readPNG(path.resolve(OUT,'../../revision_05/materiales/core.png'));
// Contacto sin texto: fila superior R5 (roca/núcleo), fila inferior R6.
const sheet=image(536,536);for(let y=0;y<536;y++)for(let x=0;x<536;x++)put(sheet,x,y,[24,27,35,255]);
for(const [index,img]of [previousRock,previousCore,rock,core].entries())for(let y=0;y<256;y++)for(let x=0;x<256;x++)put(sheet,8+index%2*264+x,8+Math.floor(index/2)*264+y,get(img,Math.floor(x/16),Math.floor(y/16)));
fs.writeFileSync(path.join(OUT,'comparativa_2d.png'),png(sheet));
const tiling=image(48,48);for(let y=0;y<48;y++)for(let x=0;x<48;x++)put(tiling,x,y,get(rock,x%16,y%16));
fs.writeFileSync(path.join(OUT,'mosaico_roca_3x3.png'),png(enlarge(tiling,8)));
const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const metadata={status:'Propuesta R6 iteración03; no publicada ni validada',reference:'venue/referencias/referenicas.mp4',palette,
 rules:['16×16 opaco para bloques; atlas512×512 conserva layout/UV R3','Placas amplias por campo3D con bordes abiertos y mordidas; planos minerales interiores agrupados y contraste medio, sin tile16 repetido en entidad','Tile de bloque idéntico a iteración02; tres fragmentos y uniones abiertas','Núcleo idéntico a iteración02; máximos claros limitados a nudos, cauces violeta/cian saturados','Corteza no emisiva; paleta carbón/pizarra neutra; ventanas north/east conservadas','No cambia geometría, animaciones, núcleos, luz8, loot, IDs ni runtime'],
 research:['https://blockbench.net/wiki/guides/minecraft-style-guide/','https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture'],
 model_source_sha256:sha(path.join(SOURCE,'meteorito_astral.bbmodel')),original_atlas_sha256:sha(path.join(SOURCE,'textures/meteorito_astral.png')),
 files:Object.fromEntries(['rock.png','core.png','meteorito_astral.png','meteorito_astral_emissive.png','meteorito_astral_mer.png'].map(n=>[n,sha(path.join(OUT,n))])),
 comparison:'comparativa_2d.png: arribaR5, abajoR6; izquierda corteza/derecha núcleo. Escalado nearest, no render Bedrock.'};
fs.writeFileSync(path.join(OUT,'materiales.json'),JSON.stringify(metadata,null,2)+'\n');
console.log('Materiales R6 generados solo en '+OUT);
