// Autoría de texturas voxel R5. Escribe solo junto a este archivo.
// Paleta y placas propias basadas en moodboard; no cambia geometría, UV ni runtime.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {deflateSync,inflateSync} from 'node:zlib';
const OUT=import.meta.dirname, SOURCE=path.resolve(OUT,'../../..');
const palette={
 fissure:'#14131B',shadow:'#24222E',low:'#302D3B',slate:'#3C3947',slate2:'#4A4655',edge:'#5D5868',glint:'#746C7E',
 dormant:'#533B61',violetBank:'#35213F',violetDark:'#4D236C',violet:'#8842C6',violetBright:'#B563ED',violetLight:'#E8C5FF',
 cyanBank:'#15343C',cyanDark:'#087A7A',cyan:'#00BCA8',cyanBright:'#4DE7D5',cyanLight:'#C2FFF3'
};
const rgba=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).concat(255);
const C=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,rgba(v)]));
const mod=(n,k)=>(n%k+k)%k;
const hash=(x,y,s=0)=>{let n=Math.imul(x+39,73856093)^Math.imul(y+71,19349663)^Math.imul(s+13,83492791);n=Math.imul(n^(n>>>13),1274126177);return(n>>>0)/4294967295;};
const mineralClusters=[
 {x:1,y:1,color:'slate2',rows:['1110','1111','0110']},
 {x:7,y:0,color:'shadow',rows:['0111','1111','1100']},
 {x:11,y:2,color:'slate2',rows:['0110','1111','1100']},
 {x:0,y:7,color:'low',rows:['111','111','011']},
 {x:7,y:6,color:'slate2',rows:['011','111','110']},
 {x:3,y:10,color:'shadow',rows:['110','111','011']},
 {x:10,y:11,color:'low',rows:['0111','1111','0110']},
 {x:1,y:14,color:'slate2',rows:['1110','0111']},
 {x:14,y:8,color:'slate2',rows:['11','11','10']}
];
const cuts=[[3,5],[4,5],[5,4],[6,4],[7,4],[7,3],[10,9],[10,10],[11,11],[12,11],[13,11]];
const lips=[[2,4],[3,4],[5,3],[6,3],[9,8],[9,9],[11,10],[12,10]];
const chips=[[1,1],[2,1],[11,2],[12,2],[7,6],[8,6],[2,14],[3,14]];
function platePixel(x,y,variant=0){
 x=mod(x,16);y=mod(y,16);if(variant%2===1)[x,y]=[15-y,x];if(variant%4>=2)x=15-x;
 // Grano agrupado, con huecos tranquilos entre fragmentos; sin ruido píxel a píxel.
 let color=C.slate;
 const grain=hash(Math.floor(x/3),Math.floor(y/2),13);
 if(grain<.2)color=C.low;else if(grain>.82)color=C.slate2;
 for(const p of mineralClusters){const dx=x-p.x,dy=y-p.y;if(dy>=0&&dy<p.rows.length&&dx>=0&&p.rows[dy][dx]==='1')color=C[p.color];}
 if(cuts.some(([a,b])=>a===x&&b===y))color=C.fissure;
 if(lips.some(([a,b])=>a===x&&b===y))color=C.edge;
 if(chips.some(([a,b])=>a===x&&b===y))color=C.edge;
 if((x===12&&y===2)||(x===2&&y===14))color=C.glint;
 return color;
}
// Las caras asignadas a material emisivo necesitan una matriz realmente oscura.
// La iluminación de estudio no sustituye una máscara emisiva en runtime.
function matrixPixel(x,y){const p=platePixel(x,y);return [Math.round(p[0]*.58),Math.round(p[1]*.47),Math.round(p[2]*.67),255];}
function line(points){const pixels=[];
 for(let k=1;k<points.length;k++){
  let [x,y]=points[k-1];const [tx,ty]=points[k],dx=Math.abs(tx-x),dy=-Math.abs(ty-y),sx=x<tx?1:-1,sy=y<ty?1:-1;let err=dx+dy;
  while(true){pixels.push([x,y]);if(x===tx&&y===ty)break;const e=2*err;if(e>=dy){err+=dy;x+=sx;}if(e<=dx){err+=dx;y+=sy;}}
 }return pixels;
}
const violetPath=line([[8,0],[8,2],[6,3],[6,5],[7,7],[9,8],[9,11],[11,12],[11,15]]).concat(line([[0,6],[2,6],[4,5],[6,5]]));
const cyanPath=line([[9,9],[11,8],[12,6],[14,6],[15,5]]);
const distance=(points,x,y)=>Math.min(...points.map(p=>Math.max(Math.abs(p[0]-x),Math.abs(p[1]-y))));
function corePixel(x,y){
 const dv=distance(violetPath,x,y),dc=distance(cyanPath,x,y),cyan=dc<dv,d=Math.min(dv,dc);
 if(d===0)return cyan?((x+y)%3?C.cyanBright:C.cyanLight):((x+y)%3?C.violetLight:C.violetBright);
 if(d===1)return cyan?C.cyanDark:C.violet;
 if(d===2)return cyan?C.cyanBank:C.violetBank;
 return matrixPixel(x,y);
}
const image=(w,h)=>({w,h,pixels:new Uint8Array(w*h*4)});
function put(img,x,y,col){img.pixels.set(col,(y*img.w+x)*4);}
function get(img,x,y){return img.pixels.slice((y*img.w+x)*4,(y*img.w+x)*4+4);}
const rock=image(16,16),core=image(16,16);
for(let y=0;y<16;y++)for(let x=0;x<16;x++){
 const p=platePixel(x,y);put(rock,x,y,p);put(core,x,y,corePixel(x,y));
}
// Restos minerales tenues cerca de dos fracturas, sin emisión de corteza.
for(const [x,y]of [[5,4],[6,4],[10,10],[11,11]])put(rock,x,y,C.dormant);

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
 return{gap:(b.d-a.d)/(2*sep),cyan:[1,8].includes((Math.min(a.i,b.i)*13+Math.max(a.i,b.i)*29)%11)};
}
function inner(face,u,v){return ['north','east'].includes(face)&&u>=48&&u<96&&v>=48&&v<96&&!(face==='north'&&v>=80&&u>=80)&&!(face==='east'&&v>=80&&(u<64||u>=80));}
const atlas=image(512,512),emission=image(512,512),mer=image(512,512);
for(let y=0;y<512;y++)for(let x=0;x<512;x++)put(mer,x,y,[0,0,255,255]);
for(let fi=0;fi<6;fi++)for(let v=0;v<144;v++)for(let u=0;u<144;u++){
 const face=FACES[fi],ox=fi%3*144,oy=Math.floor(fi/3)*144,f=fracture(surfacePoint(face,u+.5,v+.5));
 // La matriz mineral rota entre regiones del atlas para romper el sello repetido;
 // el bloque individual mantiene su tile original sin añadir estados jugables.
 const variation=(Math.floor(u/16)*3+Math.floor(v/16)*7+fi)%4;
 let col=platePixel(u,v,variation),lit=false;
 if(inner(face,u,v)){
  col=matrixPixel(u,v);
  if(f.gap<.65){col=f.cyan?C.cyanLight:C.violetLight;lit=true;}
  else if(f.gap<1.45){col=f.cyan?C.cyanBright:C.violetBright;lit=true;}
  else if(f.gap<2.35){col=f.cyan?C.cyanDark:C.violet;lit=true;}
  else if(f.gap<3.3)col=f.cyan?C.cyanBank:C.violetBank;
 } else if(f.gap<.55)col=C.dormant;
 put(atlas,ox+u,oy+v,col);
 if(lit){put(emission,ox+u,oy+v,col);put(mer,ox+u,oy+v,[0,230,230,255]);}
}
for(let tile=0;tile<8;tile++)for(let v=0;v<48;v++)for(let u=0;u<48;u++)put(atlas,tile*48+u,304+v,platePixel(u,v,(tile+Math.floor(u/16)+3*Math.floor(v/16))%4));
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
const previousRock=readPNG(path.resolve(OUT,'../../revision_04/materiales/rock.png'));
const previousCore=readPNG(path.resolve(OUT,'../../revision_04/materiales/core.png'));
// Contacto sin texto: fila superior R4 (roca/núcleo), fila inferior R5.
const sheet=image(536,536);for(let y=0;y<536;y++)for(let x=0;x<536;x++)put(sheet,x,y,[24,27,35,255]);
for(const [index,img]of [previousRock,previousCore,rock,core].entries())for(let y=0;y<256;y++)for(let x=0;x<256;x++)put(sheet,8+index%2*264+x,8+Math.floor(index/2)*264+y,get(img,Math.floor(x/16),Math.floor(y/16)));
fs.writeFileSync(path.join(OUT,'comparativa_2d.png'),png(sheet));
const tiling=image(48,48);for(let y=0;y<48;y++)for(let x=0;x<48;x++)put(tiling,x,y,get(rock,x%16,y%16));
fs.writeFileSync(path.join(OUT,'mosaico_roca_3x3.png'),png(enlarge(tiling,8)));
const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const metadata={status:'Propuesta R5; no publicada ni validada',reference:'venue/referencias/moodboard.jpeg',palette,
 rules:['16×16 opaco para bloques; atlas512×512 conserva layout/UV R3','Grano agrupado, fracturas cortas, biseles selectivos y variaciones de orientación en atlas','Violeta principal y cian en ramas secundarias; sin gradientes suaves','Corteza no emisiva; matriz del núcleo oscura y mineral, ventanas north/east conservadas','No cambia geometría, animaciones, núcleos, luz8, loot, IDs ni runtime'],
 research:['https://blockbench.net/wiki/guides/minecraft-style-guide/','https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture'],
 model_source_sha256:sha(path.join(SOURCE,'meteorito_astral.bbmodel')),original_atlas_sha256:sha(path.join(SOURCE,'textures/meteorito_astral.png')),
 files:Object.fromEntries(['rock.png','core.png','meteorito_astral.png','meteorito_astral_emissive.png','meteorito_astral_mer.png'].map(n=>[n,sha(path.join(OUT,n))])),
 comparison:'comparativa_2d.png: arribaR4, abajoR5; izquierda corteza/derecha núcleo. Escalado nearest, no render Bedrock.'};
fs.writeFileSync(path.join(OUT,'materiales.json'),JSON.stringify(metadata,null,2)+'\n');
console.log('Materiales R5 generados solo en '+OUT);
