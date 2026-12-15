import {clearOutfit} from './armor-clearance.mjs';
// Original voxel armor and ores for WARLAND. Deterministic pixel tiles and inventory sprites.
// Run with Node 24 from the project. No external assets, dependencies or screenshots.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateSync,crc32} from 'node:zlib';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const BP='packs/behavior_packs/WARLAND_BP/',RP='packs/resource_packs/WARLAND_Lobby_RP/';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,v)};
const json=(p,v)=>write(p,JSON.stringify(v,null,2)+'\n');
const compact=(p,v)=>write(p,JSON.stringify(v)+'\n');
const u32=n=>{let b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
function png(p,n,f){
 const chunk=(k,v)=>{const a=Buffer.concat([Buffer.from(k),v]);return Buffer.concat([u32(v.length),a,u32(crc32(a))])};
 const bytes=[];
 for(let y=0;y<n;y++){bytes.push(0);for(let x=0;x<n;x++){const c=f(x,y);bytes.push(...(c?[...Buffer.from(c,'hex'),255]:[0,0,0,0]));}}
 write(p,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(n),u32(n),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(Buffer.from(bytes))),chunk('IEND',Buffer.alloc(0))]));
}
const suites={
 brasa:['Brasa','casco','Lingote de Brasa','Hierro de Brasa en bruto','161421 242331 383440 524958 974328 e58548 59201c 54141b e83909 ff840d ffce41 fff5cb 3d2a2e 713d30 ba5a35 f3c398'],
 eco:['Eco','yelmo','Prisma de Eco','Geoda de Eco','081224 102035 1b334b 35536b 918476 e6d0a8 544a48 004c57 008189 00bdb7 38f9ef d6fffb 0e1c30 14293e 386275 88a7ad'],
 corona:['Corona','diadema','Sello de Corona','Ópalo de Corona','170e26 251735 412b58 69577a a06627 f2be50 654120 471270 7b28b6 a950ef d38dff fbe1ff 514059 908297 d8ccbf fff3da']
};
// 16 different materials, each with four grain variations. Edges baked into UV tiles.
const faces=['north','south','west','east','up','down'];
const noise=(x,y,i)=>{let a=Math.imul(x+1,73856093)^Math.imul(y+1,19349663)^Math.imul(i+1,83492791);a=Math.imul(a^(a>>>15),0x45d9f3b);return ((a^(a>>>16))>>>0)/4294967296};
const fix=n=>+n.toFixed(4),sym=[-1,1];
const mix=(hex,f)=>Buffer.from(hex,'hex').map(x=>Math.round(Math.min(255,x*f))).toString('hex');
let seed=0,pal,tag,ember,tide,gold;
function makeAtlas(){
 for(let level=0;level<=(ember?5:0);level++)
 png(RP+'textures/models/armor/'+tag+(level?'_heat'+level:'')+'.png',128,(x,y)=>{
  const i=(x>>4)+8*(y>>4),m=i%16,a=x%16,b=y%16;
  const hot=m>=8&&m<=11;
  const grain=noise(a>>1,b>>1,i)*.32+noise(x,y,i)*.21;
  const fleck=noise(x>>2,y>>2,i);
  let v=.69+grain+(a===0||b===0?.30:0)+(fleck>.87?.14:0);
  if((a===1&&b===4)||(a===6&&b===1)||(a===3&&b===9))v+=.22;
  if((b===5&&a>2&&a<7)||(a===4&&b>9))v-=.20;
  if(m===4&&tide)v+=.10;
  if(hot)v=.95+grain*.48;
  if(level&&m>=7&&m<=11){
   const target=['ff5c08','ffa309','ffe450','fff5c6','ffffff'][m-7];
   const from=Buffer.from(pal[m],'hex'),to=Buffer.from(target,'hex');
   return mix(from.map((n,i)=>Math.round(n+(to[i]-n)*level/5)).toString('hex'),v);
  }
  return mix(pal[m],v);
 });
}
let bones;
function bone(name,pivot) {
 const cubes=[];bones.push({name,pivot,cubes});
 // x,z are center coordinates, y is the bottom. Each cuboid has a separate face map.
 return (m,x,y,z,w,h,d,rot=null)=>{
  const uv={},i=seed++,delta=(cubes.length%100)*.00061+(name.startsWith('left')?.004:0);
  for(const [k,f] of faces.entries()){
   const t=(Array.isArray(m)?m[k]??m[0]:m)+16*((i+3*k)%4);
   const a=Math.min(16,Math.max(1,Math.round((k===2||k===3?d:w)*1.6)));
   const b=Math.min(16,Math.max(1,Math.round((k>=4?d:h)*1.6)));
   const u=(t%8)*16,v=Math.floor(t/8)*16;
   uv[f]={uv:[u,v],uv_size:[a,b]};
  }
  // Leave a dark seam between independent leg plates and avoid coplanar surfaces.
  if(name.endsWith('Leg')&&cubes.length&&Math.abs(x)-w/2<.06){
   const edge=Math.abs(x)+w/2;
   w=edge-.09;x=Math.sign(x)*(.09+w/2);
  }
  const box={origin:[x-w/2-delta,y-delta,z-d/2-delta].map(fix),size:[w+2*delta,h+2*delta,d+2*delta].map(fix),uv};
  if(rot){box.pivot=[x,fix(y+h/2),z];box.rotation=rot}
  cubes.push(box);
 };
}
function head(){
 const b=bone('head',[0,24,0]);
 // Entire face plate conceals the player's skin and hat, even with a transparent outer layer.
 b(0,0,23.82,0,8.95,8.81,8.95);
 b(1,0,24.25,.18,9.18,7.93,8.73);
 b(2,0,32,-.05,8.6,1,8.65);
 b(1,0,24,-4.39,8.5,7.7,.42);
 b(0,0,24.98,-4.67,7.9,5.35,.32);
 if(ember){
  b(2,0,30.04,-4.85,9.56,1.96,1.4);
  b(3,0,30.1,-5.52,9.55,.46,.2);
  b(1,0,32.52,-.15,5.84,.94,8.24);
  b(2,0,24,-4.41,8.78,1.25,1.76);
  b(6,0,25.04,-5.16,7.6,.45,.51);
  for(const s of [-1,0,1]){
   const x=s*2.24;
   b(7,x,25.48,-4.8,1.48,4.65,.38);
   b(8,x,25.7,-5.02,1.13,4.25,.23);
   b(9,x,25.93,-5.16,.83,3.88,.12);
   b(10,x,26.25,-5.245,.61,2.43,.09);
  }
  for(const s of sym){
   b(2,s*3.94,25.2,-4.76,1.17,4.95,1.12);
   b(1,s*1.11,25.39,-5.03,.85,4.85,.82);
   b(2,s*4.44,25.5,.01,.85,5.9,7.3);
   b(4,s*4.46,30.04,-1.1,1,1.39,5.8);
   b(6,s*4.74,27.1,2.45,.5,3.8,1.2);
   b(14,s*3.7,30.68,-5.58,.46,.46,.29);
   b(3,s*3.7,31.91,.22,1.54,1.07,7.05);
   b(2,s*2.24,25.2,4.58,4.4,4.85,.65);
   b(4,s*2.24,29.6,4.7,4.45,.63,.58);
  }
 } else if(tide){
  // Sleek unbroken navy sides. All luminous ornament lives on the front.
  b(2,0,30.12,-.22,9.42,2.14,9.16);
  b(3,0,32.38,-.19,6.58,.89,8.24);
  b(1,0,24.29,-4.7,5.12,1.14,.84);
  b(2,0,30.04,-4.82,8.73,1.12,.76);
  for(const s of sym){
   b(2,s*4.04,24.5,-4.41,1.09,5.9,1.37);
   b(3,s*3.43,25.16,-4.9,.37,2.8,.47);
   b(1,s*3.18,29.48,-4.78,1.48,.78,.65);
   b(7,s*1.84,26.74,-4.86,1.54,1.85,.37);
   b(10,s*1.84,27,-5.05,1.09,1.36,.14);
   b(11,s*1.75,27.5,-5.15,.54,.67,.08);
   b(1,s*4.43,24.24,.39,.46,6.12,8.12);
   b(2,s*2.12,25.22,4.52,4.12,5.82,.48);
  }
  b(1,0,29.39,-5.11,1.87,2.5,.56);
  b(8,0,29.68,-5.4,1.26,1.37,.24,[0,0,45]);
  b(10,0,30.06,-5.55,.62,.62,.17,[0,0,45]);
 } else {
  b(13,0,30.46,.17,9.26,1.8,9.04);
  b(14,0,32.08,-.14,7.24,1.22,8.3);
  b(2,0,24.14,-4.64,6,1.09,.69);
  for(const s of sym){
   b(14,s*4.57,27.35,2.28,.98,3.61,3.12);
   b(15,s*4.6,31.46,1.88,1.18,2.07,2.5);
   b(13,s*4.18,24.51,-.31,1.14,6.58,8.96);
   b(14,s*3.82,24.92,-4.59,.97,5.74,1.27);
   b(15,s*3.29,26.06,-4.99,.36,4.09,.54);
   b(7,s*1.92,26.93,-4.84,1.88,1.37,.36);
   b(10,s*1.92,27.16,-5.03,1.38,.98,.18);
   b(11,s*1.86,27.59,-5.15,.85,.45,.09);
   b(4,s*4.67,29.61,.02,.94,1.47,9.39);
   b(5,s*4.97,29.8,0,.49,.55,9.45);
   for(const z of [-3.78,.05,3.78]){
    b(4,s*4.61,30.72,z,1.05,2.42,1.48);
    b(5,s*4.61,32.89,z,.95,1.44,.92);
   }
   b(4,s*2.95,30.72,-4.98,1.38,2.12,1.03);
   b(5,s*2.95,32.53,-5,.92,1.34,1.04);
   b(5,s*4.44,30.62,-4.84,1.24,3.64,1.17);
   b(15,s*4.44,34.14,-4.84,.68,1.07,.67);
   b(14,s*2.21,26.48,4.41,4.48,4.37,.79);
  }
  b(4,0,29.58,4.7,9.69,1.58,1.05);
  b(4,0,29.47,-4.91,9.79,1.52,1.17);
  b(5,0,29.76,-5.43,9.73,.6,.38);
  b(4,0,30.41,-5.08,2.16,3.33,1.36);
  b(5,0,33.33,-5.08,1.11,1.33,1.22);
  b(5,0,30,-5.84,1.91,1.91,.48,[0,0,45]);
  b(8,0,30.36,-6.1,1.26,1.26,.29,[0,0,45]);
  b(10,0,30.85,-6.27,.58,.68,.14,[0,0,45]);
 }
}
function torso(){
 const b=bone('body',[0,24,0]);
 b(1,0,12.04,0,8.66,11.86,4.86);
 const metal=gold?14:2,trim=ember?4:gold?5:4;
 b(2,0,18.32,0,8.88,5.39,5.61);
 b(gold?13:ember?2:3,0,22.42,0,9.45,1.56,5.98);
 b(0,0,22.91,-.02,7.27,1.15,6.26);
 // Rear mantle and its stepped hem. Shorter in the middle so that it clears the greaves.
 if(!ember){
  b(gold?12:1,0,12,2.96,8.68,11.51,1.18);
  for(let i=-3;i<=3;i++){
   const low=(gold?7.48:9.17)+[1,0,1.21,1.8,1.16,.48,1.57][i+3];
   b(gold?(i%2?2:12):(i%2?1:13),i*1.23,low,3.4,1.28,22.15-low,1.13);
   b(gold?4:3,i*1.23,low,3.95,1.27,.52,.44);
  }
  for(const s of sym){
   for(let j=0;j<3;j++){
    const low=(gold?5.87:7.26)+j*1.13,h=15-j*1.48;
    b(gold?(j===1?2:12):(j===1?1:2),s*(4.1+j*.83),low,4.58-j*.22,1.36,h,1.01,[0,0,5*s]);
    b(gold?4:3,s*(4.68+j*.83),low,4.58-j*.22,1.23,.55,1.13);
   }
   b(gold?4:3,s*3.45,11.22,4.02,.47,10.41,.29);
  }
  b(gold?14:2,0,21.51,3.49,9.24,2.24,1.52);
  b(gold?4:3,0,18.49,4.04,2.81,2.81,.68,[0,0,45]);
  b(gold?9:8,0,18.93,4.4,1.94,1.94,.26,[0,0,45]);
  b(10,0,19.42,4.55,.98,.98,.16,[0,0,45]);
 }else{
  b(2,0,18.75,2.9,7.12,4.04,1.37);
  b(4,0,18.67,3.26,5.12,3.04,1.22);
  for(let i=-1;i<=1;i++){
   b(0,1.39*i,18.89,3.89,1.05,2.6,.47);
   b(9,1.39*i,19.23,4.17,.42,1.95,.14);
  }
 }
 // Layered abdominal lames, belt and raised clasp.
 for(let i=0;i<3;i++)b(i%2?1:2,0,14.07+i*1.51,-2.57,7.9+i*.29,1.66,.46+i*.16);
 b(ember?13:0,0,12.42,0,9.12,1.91,5.86);
 b(trim,0,12.23,-2.94,2.99,2.31,.89);
 b(gold?6:0,0,12.6,-3.48,2.03,1.54,.32);
 b(gold?10:ember?14:9,0,12.91,-3.7,1.27,.84,.27);
 for(const s of sym){
  b(trim,s*3.42,12.37,-2.9,.65,1.99,.5);
  b(ember?12:gold?14:4,s*2.2,12.73,-3.01,.64,1.33,.29);
  b(metal,s*2.24,19.1,-2.88,4.16,3.68,1);
  if(ember){
   // Dark basalt plates around a branching, orange fissure.
   b(1,s*2.43,19.62,-3.38,3.57,2.47,.82);
   b(2,s*2.57,21.46,-3.58,3.46,1.42,.57);
   b(13,s*3.42,18.42,-3.22,1.43,4.75,1,[0,0,s*-12]);
   b(4,s*3.1,19.91,-3.92,1.14,1.39,.55,[0,0,s*-12]);
   b(15,s*3.16,20.34,-4.22,.46,.48,.21);
   b(8,s*2.21,18.5,-3.1,2.17,.51,1.16);
   b(9,s*1.44,18.69,-3.43,1.31,.55,.98);
   b(2,s*2.4,17.29,-3.04,3.62,1.22,.96);
   b(13,s*3.75,15.58,-2.87,1.11,1.83,.65);
   b(1,s*2.29,14.33,2.43,4.05,3.8,.92);
  } else if(tide){
   b(1,s*2.28,21.62,-3.22,4.27,1.55,.68);
   b(4,s*2.44,21.74,-3.53,3.28,.69,.85,[0,0,s*11]);
   for(let j=0;j<3;j++)b(j===1?9:8,s*(2.32+.7*j),18.84+j*.36,-3.33,.41,2.17-j*.66,.87);
   b(3,s*2.71,16.66,-2.97,2.92,.93,.69,[0,0,s*13]);
   b(4,s*3.74,14.78,-2.66,.96,1.22,.9);
   b(8,s*2.12,14.16,-3,.49,2.11,.47);
  }else{
   b(12,s*2.4,18.58,-3.19,3.64,2.02,.75);
   b(14,s*2.21,20.42,-3.43,4.38,2.38,1.1,[0,0,s*17]);
   b(15,s*2.85,22.14,-3.53,3,1,.97,[0,0,s*13]);
   b(4,s*2.43,20.11,-3.87,3.85,.7,.72,[0,0,s*20]);
   b(5,s*3.71,20.21,-4.21,.9,1.72,.53);
   b(14,s*2.81,16.64,-2.99,3.27,1.23,.82,[0,0,s*15]);
   b(4,s*2.53,15.43,-2.91,2.69,.55,.68,[0,0,s*15]);
   b(13,s*3.94,14.38,-2.54,1.03,2.66,.99);
  }
 }
 if(ember){
  b(7,0,17.24,-3.15,1.56,5.12,.72);
  b(8,0,16.25,-3.46,.76,4.33,.61);
  b(9,0,18.53,-3.75,1.74,1.87,.35,[0,0,45]);
  b(10,0,18.88,-3.99,1.06,1.11,.25,[0,0,45]);
  b(11,0,19.22,-4.14,.49,.54,.17);
  b(4,.34,15.34,-3.06,.54,1.43,.58);
 }else if(tide){
  b(1,0,17.46,-3.25,4.78,4.52,.46);
  b(7,0,17.63,-3.61,3.62,3.9,.56);
  for(const s of sym){
   b(9,s*1.47,18.36,-3.96,.67,2.42,.32);
   b(10,0,19.25+s*1.48,-3.98,2.31,.63,.32);
  }
  b(0,0,18.51,-3.99,1.99,2.1,.31);
  b(10,0,19.04,-4.2,1.08,1.05,.13);
  b(11,-.14,19.45,-4.31,.45,.48,.12);
  b(3,0,16.35,-3.07,2.07,1.27,.56);
 }else{
  b(6,0,18.02,-3.45,3.23,3.23,.99,[0,0,45]);
  b(5,0,18.25,-3.99,2.81,2.81,.56,[0,0,45]);
  b(7,0,18.49,-4.33,2.29,2.29,.29,[0,0,45]);
  b(9,0,18.71,-4.51,1.77,1.77,.19,[0,0,45]);
  b(10,0,19.21,-4.65,1.14,1.14,.15,[0,0,45]);
  b(11,-.17,19.81,-4.8,.45,.48,.21);
  b(5,0,15.42,-3.23,.64,2.43,.68);
 }
 for(const s of sym){
  const a=bone(s>0?'leftArm':'rightArm',[s*5,22,0]),x=6.02*s;
  a(1,x,12.03,0,4.43,11.83,4.5);
  a(metal,x,13.45,0,4.82,2.91,5.08);
  a(0,x,12.48,0,4.63,1.24,4.8);
  a(trim,x,15.74,.02,5.05,.78,5.39);
  a(ember?2:gold?13:2,x,17.91,0,4.84,1.87,4.93);
  a(ember?1:gold?13:2,x+s*.33,19.39,0,5.27,4.14,5.67);
  a(metal,x+s*.64,21.54,0,5.93,2.86,6.51);
  a(gold?15:ember?3:2,x+s*.58,24.05,0,4.75,1.02,5.17);
  a(metal,x+s*2.09,21.66,-.07,3.1,2.68,6.75,[0,0,-s*17]);
  a(trim,x+s*2.52,20.84,-.08,3.18,.88,6.88,[0,0,-s*17]);
  a(trim,x+s*.48,20.37,.02,5.76,1.14,6.33);
  if(ember){
   a(4,x+s*1.13,20.84,-.04,5.62,1.53,6.9);
   a(4,x+s*3.39,21.51,0,1.15,2.56,6.72);
   a(1,x+s*3.31,22.91,.06,1.33,1.04,4.03);
   a(14,x+s*1.31,21.96,-3.36,1.95,1.95,.58);
   a(6,x+s*1.31,22.26,-3.76,1.28,1.29,.34);
   a(3,x+s*1.31,22.55,-3.98,.69,.71,.23);
   for(const i of [-1,1])a(15,x+s*.99+1.92*i,21.32,-3.56,.54,.52,.34);
   a(2,x+s*2.55,18.3,.02,1.16,2.22,5.57);
   a(8,x,17.77,-2.34,2.51,.55,.52);
   a(4,x+s*2.37,13.54,0,.71,2.22,3.54);
   a(1,x,13.09,-2.52,3.29,2.5,.83);
   a(9,x,14.69,-2.97,1.93,.48,.18);
  } else if(tide){
   a(3,x+s*.41,22.84,-.06,5.49,1.47,6.69);
   a(2,x+s*2.55,19.02,.05,1.4,2.59,5.5);
   a(1,x+s*.57,20.37,-3.21,3.62,2.69,.69);
   a(4,x+s*.47,21.33,-3.52,2.64,.52,.39);
   a(10,x+s*.47,20.74,-3.77,.63,1.66,.26);
   a(3,x,14.26,-2.46,3.08,1.31,.69);
   for(let j=-1;j<=1;j++)a(j?8:10,x+j*.79,13.92+Math.abs(j)*.37,-2.91,.41,j?.94:1.7,.34);
   a(8,x+s*2.38,17.15,.02,.41,.64,3.66);
  }else{
   a(14,x+s*2.59,19.48,0,1.38,3.44,5.91);
   a(5,x+s*3.23,19.39,0,.69,1.15,5.89);
   a(4,x+s*1.64,23.73,-.06,1.35,1.7,5.84);
   a(15,x+s*.44,22.09,-3.21,2.64,1.97,.64);
   a(5,x+s*1.67,20.91,-3.42,.87,2.73,.59);
   a(7,x+s*1.61,21.45,-3.81,1.3,1.3,.22,[0,0,45]);
   a(10,x+s*1.61,21.73,-3.96,.7,.7,.21,[0,0,45]);
   a(4,x,13.27,0,4.92,.68,5.3);
   a(5,x,14.41,-2.59,1.08,1.08,.64,[0,0,45]);
   a(13,x+s*2.11,14.09,.22,1.02,1.67,4.28);
  }
 }
}
function lower(boots){
 for(const s of sym){
  const b=bone(s>0?'leftLeg':'rightLeg',[s*1.9,12,0]),x=s*2.05;
  const plate=gold?14:2,trim=gold?5:4;
  if(!boots){
   b(1,x,4.59,0,4.31,7.53,4.52);
   b(ember?2:gold?13:1,x,9.22,.03,4.58,2.65,4.89);
   b(plate,x+s*1.57,8.39,0,1.94,3.94,5.22);
   b(trim,x+s*1.95,8.43,-.12,1.36,.73,5.51);
   b(ember?1:gold?12:2,x,6.36,0,4.41,1.61,4.84);
   b(plate,x,5.09,-2.44,3.56,2.35,1.24);
   b(gold?5:ember?3:8,x,6.56,-3.03,2.82,.64,.44);
   if(gold)b(13,x+s*1.89,5.94,1.29,1.17,4.17,2.88);
   // Two halves of a split tabard, carried separately by the animated legs.
   b(ember?13:gold?2:1,s*1.04,8.02,-2.72,2.16,4.28,.87);
   b(ember?4:gold?3:2,s*1.03,7.36,-2.73,1.71,1.14,.85);
   b(ember?6:gold?4:8,s*1.63,8.46,-3.24,.44,3.53,.29);
   b(ember?14:gold?5:10,s*.52,9.34,-3.22,.52,2.37,.34);
   b(plate,x+s*2.42,8.72,.04,1.59,3.53,5.76,[0,0,14*s]);
   b(trim,x+s*2.77,8.59,-.01,1.78,.56,5.95,[0,0,14*s]);
   b(ember?12:gold?5:3,x+s*.74,10.52,-2.65,1.12,1.19,.46);
  } else{
   b(1,x,.14,0,4.48,4.92,4.85);
   b(0,x,.06,-.49,4.57,.76,6.18);
   b(plate,x,.8,-1.13,4.59,1.31,5.14);
   b(ember?1:gold?13:2,x,2.02,-.51,4.32,1.74,4.81);
   b(trim,x,3.62,.02,4.67,.83,5.31);
   b(plate,x+s*1.94,1.62,-.11,.95,2.72,4.1);
   b(0,s*.21,.3,-3.16,.38,1.74,1.25);
   b(plate,x,1.12,-3.65,2.98,.98,.54);
   b(ember?6:gold?4:0,x,1.94,-2.99,2.5,1.57,.64);
   b(ember?9:gold?10:9,x,2.41,-3.42,1.38,.54,.31);
   if(gold)b(5,x,1.05,-3.66,2.93,.46,.35);
  }
 }
}

// The left half of each sprite is mirrored on its centre seam.
const icon=[
 ['........','........','...00000','..033333','.0322222','.0211111','.0210000','.0200089','.020009a','.0200078','.0210000','.0221000','.0112000','..000...'],
 ['.0000...','032230..','02322300','02511222','01441111','00022999','..021988','..012999','..022111','..011222','..044466','..021111','..000000'],
 ['..000000','..033344','..022116','..022222','..012214','..022100','..0210..','..0420..','..0320..','..0220..','..0120..','..0210..','..0000..'],
 ['........','........','........','...00000','...03332','...04444','...02221','...02111','...02992','..032222','.0322221','.0111111','.0000000'],
 ['........','........','......00','....0033','....0322','...03228','..032489','..0249a9','.0324892','.0222022','.0129332','..011212','....0111','......00']
];
function sprite(id,j){
 const grid=icon[j]?.map(a=>a+[...a].reverse().join(''))||[];
 const swap=(y,x,s)=>{grid[y]=grid[y].slice(0,x)+s+grid[y].slice(x+s.length)};
 if(j===0){
  if(ember)for(let y=6;y<10;y++)swap(y,3,'0911aa1190');
  if(tide){swap(4,5,'223322');swap(5,6,'1aa1');swap(6,6,'0110');}
  if(gold){swap(1,0,'..55...55...55..');swap(2,2,'540055550045');swap(3,2,'e4555995554e');swap(4,2,'e4444aa4444e');}
 }
 if(j===1){
  if(ember){swap(5,4,'21199112');swap(6,3,'2899aa9982');swap(7,5,'219912');}
  if(gold){swap(5,3,'ee549945ee');swap(6,4,'e549945e');swap(7,5,'e5995e');}
  if(tide){swap(5,5,'19aa91');swap(6,5,'a0110a');swap(7,5,'19aa91');}
 }
 if(j===5){
  const material=ember?
   ['','','','','       0000000','     0033333350','   00332229aa80','  033229aa86660',' 0929aa8661160',' 0aaa86116600',' 0144616600',' 01116100','  00000']:
   tide?['','         ab','        abaa','       baa98','       a9988','   ab  a9988','  abaa a9987 ab','  a998 a9987aba9','  a988 a98ba9987','  988aba9aa9987','  98baaaa988787','  879a99888777','   79a9888877','     988877','       87']:
   ['','',' 5            5',' 54    aa    45',' 54   abaa   45',' 54  aba999  45','  544aa9998445','  54 a99988 45','  546988887645','  455488884554','   6455555546','    66444466','       66'];
  grid.splice(0,0,...material);
 }
 png(RP+'textures/items/'+id+'.png',16,(x,y)=>{
  const c=grid[y]?.[x];if(!c||!/[0-9a-f]/.test(c))return;
  let i=parseInt(c,16);
  if(j<5&&gold&&i===3)i=15;else if(j<5&&gold&&i===2)i=14;
  if(j===4&&ember&&i===4)i=6;
  return mix(pal[i],1.13-y*.019+noise(x,y,j)*.14);
 });
}
function ore(id){
 // Flashes of hot lava, angular turquoise inclusions and amethyst vugs.
 const cuts=[
  '.....7...67.....','.....87..76.....','...6789..87.....','677899876987....','.....78..798....','......7...898767','......7...798...','.....78...67....','...6787...7.....','..798..67787....','6789..7888988767','..78..7...78....','...787.....7....','....78....78....','.....7....76....','.....7...67.....'];
 const flecks=[
 '................','...8......9a....','..aa8....9ba87..','..987....a9987..','...7.....9887...','.......9..77....','.....9ba8.......','....9baa87...a..','.9..aa9987..987.','987.99887....7..','.7...887........','.........89a....','...9a...8ba97...','...987..89877...','....7....77.....','................'];
 const geode=[
 '.......4.....4..','..44...5.....5..','...54.6577..44..','....46799874....','...6799aa987....','544789aa98876544','...7889bba987...','..479aa9a9876...','..579a9988874...','..47898877744...','..467887655..45.','45..67544.....45','....54.....8....','...45....7987...','..45......87....','..4.....4.......'];
 png(RP+'textures/blocks/'+id+'.png',16,(x,y)=>{
  const cell=(ember?cuts:tide?flecks:geode)[y][x];
  const dark=(y%4===0||(x+2*Math.floor(y/4))%6===0);
  const i=cell==='.'?(gold?(dark?13:14):(dark?1:2)):parseInt(cell,16);
  return mix(pal[i],.84+noise(x,y,31)*.23+noise(x>>1,y>>1,20)*.22);
 });
 const ref=read(BP+'blocks/raiz/ambar_en_raiz.json'),c=ref['minecraft:block'].components;
 c['minecraft:display_name']='Veta de '+suites[tag][0];
 c['minecraft:geometry']='minecraft:geometry.full_block';
 c['minecraft:material_instances']={'*':{texture:'wl_'+id,render_method:'opaque'}};
 c['minecraft:light_emission']=ember?7:5;
 c['minecraft:loot']='loot_tables/blocks/'+id+'.json';
 json(BP+'blocks/forja/'+id+'.json',{format_version:ref.format_version,'minecraft:block':{description:{identifier:'warland:'+id},components:c}});
 terrain.texture_data['wl_'+id]={textures:'textures/blocks/'+id};
 blocks['warland:'+id]={sound:'stone'};
}
const ids={brasa:['brasa_en_bruto','lingote_brasa'],eco:['geoda_eco','prisma_eco'],corona:['opalo_corona','sello_corona']};
const itemAtlas=read(RP+'textures/item_texture.json'),terrain=read(RP+'textures/terrain_texture.json'),blocks=read(RP+'blocks.json');
function item(id,base,title,j){
 const data=read(BP+'items/'+base+'.json'),it=data['minecraft:item'];
 it.description.identifier='warland:'+id;
 it.components['minecraft:display_name'].value=title;
 it.components['minecraft:icon'].textures.default=id;
 json(BP+'items/'+id+'.json',data);
 sprite(id,j);
 itemAtlas.texture_data[id]={textures:'textures/items/'+id};
}
for(tag of Object.keys(suites)){
 ember=tag==='brasa';tide=tag==='eco';gold=tag==='corona';seed=0;
 const [title,helm,refined,raw,colors]=suites[tag];
 pal=colors.split(' ');makeAtlas();
 const [mineral,material]=ids[tag];
 item(mineral,'ambar_ancestral',raw,4);item(material,'ambar_ancestral',refined,5);
 ore('veta_'+tag);
 const loot=read(BP+'loot_tables/blocks/ambar.json');
 for(const entry of loot.pools[0].entries)entry.name='warland:'+mineral;
 json(BP+'loot_tables/blocks/veta_'+tag+'.json',loot);
 const description={identifier:'warland:'+material},input='warland:'+mineral,output=description.identifier;
 const recipe=ember?{'minecraft:recipe_furnace':{description,tags:['furnace','blast_furnace'],input,output}}:
  {'minecraft:recipe_shapeless':{description,tags:['crafting_table'],unlock:[{item:input}],
   ingredients:[{item:input},...Array(gold?2:1).fill({item:gold?'minecraft:gold_ingot':'minecraft:amethyst_shard'})],result:{item:output,count:1}}};
 json(BP+'recipes/'+material+'.json',{format_version:'1.20.10',...recipe});
 for(const [j,kind] of [helm,'coraza','grebas','botas'].entries()){
  const id=kind+'_'+tag,base=(j?kind:'capucha')+'_raiz';
  item(id,base,kind[0].toUpperCase()+kind.slice(1)+' de '+title,j);
  const att=read(RP+'attachables/'+base+'.json'),d=att['minecraft:attachable'].description;
  d.identifier='warland:'+id;d.textures.default='textures/models/armor/'+tag;
  d.geometry.default='geometry.warland.'+id;
  if(ember){
   const skins=['Texture.default'];
   for(let level=1;level<=5;level++){
    d.textures['heat'+level]=d.textures.default+'_heat'+level;
    skins.push('Texture.heat'+level);
   }
   d.scripts.pre_animation=["v.wl_heat = math.clamp((c.owning_entity->q.property('warland:brasa_heat')) ?? 0, 0, 5);"];
   d.render_controllers=['controller.render.warland.brasa'];
   if(!j) json(RP+'render_controllers/forge_heat.json',{format_version:'1.10.0',render_controllers:{
     'controller.render.warland.brasa':{
      arrays:{textures:{'Array.wl_heat':skins}},geometry:'Geometry.default',
      materials:[{'*':'query.is_enchanted ? Material.enchanted : Material.default'}],
      textures:['Array.wl_heat[v.wl_heat]','Texture.enchanted']
     }
   }});
  }
  json(RP+'attachables/'+id+'.json',att);
  bones=[];[head,torso,()=>lower(false),()=>lower(true)][j]();
  compact(RP+'models/entity/'+id+'.geo.json',{format_version:'1.12.0','minecraft:geometry':[{description:{identifier:d.geometry.default,texture_width:128,texture_height:128,visible_bounds_width:3,visible_bounds_height:3,visible_bounds_offset:[0,1.1,0]},bones}]});
 }
}
// One short-lived client emitter per wave. Radius equals the server query.
png(RP+'textures/particle/forge_spark.png',8,(x,y)=>x>0&&x<7&&y>0&&y<7?'ffffff':null);
for(const [name,radius,count,color,life] of [
 ['gold',8,58,[1,.75,.22],.52],['green',4,37,[.39,.77,.22],.4],
 ['fire',3,39,[1,.29,.04],.32],['roots',.56,11,[.45,.69,.19],1.85]
]){
 const root=name==='roots',size=root?[.068,.28]:[.075,.074];
 const c={
  'minecraft:emitter_rate_instant':{num_particles:count},
  'minecraft:emitter_lifetime_once':{active_time:.04},
  'minecraft:emitter_shape_disc':{radius:root?radius:.1,plane_normal:'y',surface_only:true,direction:root?[0,1,0]:'outwards'},
  'minecraft:particle_lifetime_expression':{max_lifetime:life},
  'minecraft:particle_initial_speed':root ? .6:radius/life,
  'minecraft:particle_motion_dynamic':{linear_acceleration:[0,root?-.12:.8,0]},
  'minecraft:particle_appearance_billboard':{size,facing_camera_mode:'rotate_xyz',uv:{texture_width:8,texture_height:8,uv:[0,0],uv_size:[8,8]}},
  'minecraft:particle_appearance_tinting':{color:[...color,'1.0 - v.particle_age/v.particle_lifetime']}
 };
 json(RP+'particles/forge_'+name+'.json',{format_version:'1.10.0',particle_effect:{description:{
  identifier:'warland:forge_'+name,basic_render_parameters:{material:'particles_blend',texture:'textures/particle/forge_spark'}
 },components:c}});
}
json(RP+'textures/item_texture.json',itemAtlas);
compact(RP+'textures/terrain_texture.json',terrain);
compact(RP+'blocks.json',blocks);
for(const metal of ['brasa','eco','corona'])clearOutfit(metal,true);
