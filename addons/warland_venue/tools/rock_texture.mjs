// Corteza de bloque 16×16: fuente procedural propia; no modifica el atlas/modelo R3.
import {deflateSync} from 'node:zlib';
const palette=['191820','22212A','2B2933','33313C','3B3842','45414E','4E4A59','5A3E7C'];
export const rockPixels=Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>{
  const grain=((x*37+y*19+x*y*7)%13);
  let shade=grain<3?1:grain<8?2:3;
  // Bisel discontinuo; evita un marco uniforme que convierta la roca en ladrillos.
  if((y===0&&x!==4&&x!==11)||(x===0&&y!==5&&y!==12))shade=4+((x+y)%3===0?2:0);
  if((y===1&&x%5<3)||(x===1&&y%5<3))shade=Math.max(shade,4);
  if(x===15||y===15)shade=0;
  if((x===14&&y%4!==1)||(y===14&&x%4!==1))shade=1;
  // Planos angulares internos con borde claro y sombra de una sola texela.
  const ridge=5+Math.floor(y/4);
  if(x===ridge&&y>2&&y<13)shade=4;
  if(x===ridge+1&&y>2&&y<13)shade=0;
  if(y===9-Math.floor(x/5)&&x>8&&x<14)shade=5;
  if([[7,4],[7,5],[8,6],[9,10],[10,11]].some(([a,b])=>a===x&&b===y))shade=7;
  const hex=palette[shade];return [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)).concat(255);
}));
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1;}return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),body=Buffer.concat([t,data]),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([size,body,crc]);}
export function rockTexture(){
 const header=Buffer.alloc(13);header.writeUInt32BE(16,0);header.writeUInt32BE(16,4);header[8]=8;header[9]=6;
 const rows=Buffer.from(rockPixels.flatMap(row=>[0,...row.flat()]));
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
