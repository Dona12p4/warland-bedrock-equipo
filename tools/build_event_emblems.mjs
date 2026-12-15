// Native 32 px event emblems. No external artwork or runtime rendering.
// Run node tools/build_event_emblems.mjs to regenerate the textures.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {crc32,deflateSync} from 'node:zlib';
const target=new URL('../packs/resource_packs/WARLAND_Venue_RP/textures/ui/warland_venue/events/',import.meta.url);
fs.mkdirSync(target,{recursive:true});
const N=32,outline='151126',shadow='241b39',gold='e9a242',sun='ffe698',ivory='fffbe0';
const rgba=Buffer.alloc(N*N*4);
const num=i=>{const b=Buffer.alloc(4);b.writeUInt32BE(i);return b};
const chunk=(id,p)=>{const b=Buffer.concat([Buffer.from(id),p]);return Buffer.concat([num(p.length),b,num(crc32(b))])};
function save(name){
 const rows=Array.from({length:N},(_,y)=>Buffer.concat([Buffer.alloc(1),rgba.subarray(y*N*4,(y+1)*N*4)]));
 const bytes=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([num(N),num(N),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(Buffer.concat(rows))),chunk('IEND',Buffer.alloc(0))]);
 fs.writeFileSync(fileURLToPath(new URL(name+'.png',target)),bytes);
 rgba.fill(0);
}
function box(x,y,w,h,color){
 if(x<0||y<0||x+w>N||y+h>N||!/^[\da-f]{6}$/i.test(color))throw Error(color);
 const c=parseInt(color+'ff',16);
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)rgba.writeUInt32BE(c,4*(j*N+i));
}
function slab(x,y,w,h,c){
 box(x+1,y,w-2,h,c);box(x,y+1,w,h-2,c);
}
function stamp(x,y,rows,color,size=1){
 rows.split('/').forEach((r,i)=>[...r].forEach((ch,j)=>{if(ch!=='-')box(x+j*size,y+i*size,size,size,color)}));
}
function spark(x,y,c){box(x,y-2,1,5,c);box(x-2,y,5,1,c);box(x,y,1,1,ivory)}
const books={
 astral_siphon:['692043','b42a53','ff6670','-xx--xx-/xxxxxxxx/xxxxxxxx/-xxxxxx-/--xxxx--/---xx---/----x---/---x----'],
 kinetic_leap:['164868','127a91','57f2ce','----x---/---xxx--/--xxxxx-/----x---/xx--x---/xxx-----/xxxxxx--/xxxxxxxx'],
 counter_aegis:['322772','5745b0','bea0ff','---xx---/-xxxxxx-/xx-xx-xx/xx----xx/-x-xx-x-/-xxxxxx-/--xxxx--/---xx---'],
 hook_reach:['125043','217858','8eff86','---xxx--/---x-x--/---xxx--/----x---/-x--x---/xx--x---/x---x---/-xxx----'],
 hook_reel:['743516','ba601f','ffbb46','-xxxxxx-/-x----x-/-xxxxxx-/--xxxx--/--xxxx--/-xxxxxx-/-x----x-/-xxxxxxx'],
 zephyr_current:['244589','2a75b3','80e9ff','---xx---/-----x--/xxxxxx--/------xx/-xxxxxx-/--------/xxxxx---/---xx---'],
 zephyr_burst:['712155','a24087','ff90db','x------x/xx----xx/xxx--xxx/-xx--xx-/x-x--x-x/-xx--xx-/--xxxx--/---xx---']
};
for(const [id,[dark,mid,light,mark]] of Object.entries(books)){
 slab(3,2,25,28,outline);slab(4,3,23,26,dark);
 box(6,24,20,4,'a27358');box(6,24,19,3,sun);box(7,25,17,1,ivory);
 box(19,24,4,6,outline);box(20,24,2,5,mid);
 slab(4,3,24,22,outline);slab(5,4,22,20,mid);box(8,4,2,20,dark);
 box(10,4,16,1,light);slab(10,6,16,16,dark);box(11,7,14,14,shadow);
 for(const y of [6,19]){box(4,y,5,3,gold);box(4,y,5,1,sun)}
 for(const x of [10,24])for(const y of [6,20])box(x,y,2,2,sun);
 stamp(14,11,mark,'080b25');stamp(14,10,mark,light);
 spark(27,4,ivory);spark(11,20,gold);save(id);
}
// Open grimoire
for(let side=0;side<2;side++){
 const x=side?16:2;
 slab(x-1,7,16,19,outline);box(x,8,14,17,'6d317d');box(x+1,8,12,15,gold);
 for(let k=0;k<6;k++){
  const xx=side?16+2*k:14-2*k,dy=[3,2,1,0,0,1][k];
  box(xx,5+dy,2,16,sun);box(xx,5+dy,2,14,ivory);
  for(let i=0;i<3;i++)box(xx,9+dy+i*3,2,1,'a26765');
 }
}
box(15,8,2,17,'864556');spark(15,6,'dd80ff');spark(25,23,'e377ff');save('books');
// Personal purple chest
slab(2,6,28,23,outline);slab(4,7,24,20,'533562');box(4,9,24,6,'9855bc');
box(5,8,22,2,'eb9afb');box(5,17,22,8,'7334a3');box(5,19,22,5,'492266');
for(const x of [5,24]){box(x,8,3,18,gold);box(x,8,1,18,sun)}
box(3,14,26,3,outline);slab(11,12,10,10,outline);slab(12,13,8,8,gold);slab(13,14,6,6,'217284');
box(15,14,2,6,'43ead0');box(13,16,6,2,'43ead0');box(15,15,2,2,ivory);
spark(23,5,sun);save('chest');
function crystal(x,y){
 const widths=[1,2,3,4,5,6,6,6,6,6,5,4,3,2,1];
 for(const [i,w] of widths.entries()){
  box(x-w-1,y+i,2*w+3,1,outline);box(x-w,y+i,w,1,i<6?'b2faff':'58d3ef');
  box(x,y+i,w+1,1,i<5?'5076eb':'5235a1');box(x,y+i,1,1,i<7?ivory:'9fa9fe');
 }
}
for(const repair of [false,true]){
 slab(5,21,22,7,outline);slab(7,19,18,6,outline);box(7,23,18,3,'665598');
 box(9,20,14,3,gold);box(11,20,10,1,sun);crystal(14,4);spark(6,8,ivory);
 if(repair){
  slab(20,14,8,16,outline);slab(16,18,16,8,outline);
  box(21,15,6,14,'007d59');box(17,19,14,6,'007d59');
  box(22,16,4,11,'72ff9c');box(18,20,12,4,'72ff9c');box(22,20,4,4,ivory);
 }else{spark(24,7,sun);spark(22,18,'ad96fb')}
 save(repair?'repair':'crystal');
}


// Guide cards with distinct silhouettes at mobile size.
const ice='7cf9f9',teal='218894',steel='6a7891',glint='dfe9f6',violet='aa7cff',berry='8248ba';
function star(x,y,c){box(x-1,y,3,1,c);box(x,y-1,1,3,c)}
function baseplate(x,y,w,h,c){slab(x,y,w,h,outline);slab(x+1,y+1,w-2,h-2,c)}
// Anvil on two lit coals
baseplate(3,24,26,6,shadow);
box(6,26,20,2,'cf492f');box(10,26,7,1,sun);
baseplate(6,20,19,6,steel);box(10,14,11,8,outline);box(12,15,7,7,'414661');
box(13,17,2,5,steel);box(9,22,13,1,glint);
baseplate(2,9,26,8,steel);box(4,10,21,2,glint);box(23,9,6,4,outline);
box(24,10,4,2,glint);box(19,14,6,1,shadow);box(9,9,9,2,gold);box(10,9,6,1,sun);
star(11,5,sun);star(20,3,gold);box(26,6,2,2,'fb812d');save('forge');
// Paired mining tools. The two materials are alternatives, never ingredients.
for(const sign of [-1,1]){
 const bar=(x,y,w,h,c)=>box(sign===1?x:32-x-w,y,w,h,c);
 for(let k=0;k<16;k++)bar(3+k,25-k,5,5,outline);
 for(let k=0;k<16;k++)bar(4+k,26-k,3,3,k%3===1?'8c5029':'c48a46');
 const edge=sign===1?ice:'c9acbb',core=sign===1?teal:'5d4859';
 for(let i=0;i<12;i++)bar(14+i,3+i,5,5,outline);
 for(let i=0;i<12;i++)bar(15+i,4+i,3,3,core);
 for(let i=0;i<12;i++)bar(15+i,4+i,2,1,edge);
 bar(12,3,6,4,outline);bar(13,4,5,2,core);bar(14,4,4,1,edge);bar(26,15,4,6,outline);bar(27,16,2,4,core);
 bar(22,6,4,4,outline);bar(23,7,2,2,sun);
}
save('meteor_picks');
// Ender locker, brass nameplate and vent
baseplate(5,2,22,28,'354663');box(7,4,18,2,steel);box(7,7,18,20,outline);box(8,8,16,17,'1d4851');
for(let y=9;y<14;y+=2)box(12,y,8,1,'0e2538');
box(9,15,14,3,'101325');box(10,15,12,1,teal);baseplate(13,14,6,7,sun);box(15,16,2,3,'914121');
box(9,24,14,1,teal);star(4,11,ice);star(26,21,violet);save('locker');
// Throwing a blue disc
box(4,9,10,2,glint);box(1,13,9,2,ice);box(3,19,10,2,teal);box(6,23,10,1,ice);
baseplate(8,11,23,11,'264399');slab(10,12,19,7,'308cda');slab(12,12,15,5,ice);
slab(15,13,9,3,'2988d9');box(11,18,17,1,glint);star(23,9,sun);save('disc_throw');
// Market awning, counter and bell
box(5,10,22,17,outline);box(7,12,18,13,'643441');box(9,14,14,10,'291c33');
baseplate(3,22,26,7,'ac5737');box(5,23,22,2,sun);box(7,27,18,1,'713932');
baseplate(4,4,24,10,'ae3043');box(6,5,20,2,'ff8657');
for(let i=0;i<5;i++){const x=3+i*5;slab(x,10,6,6,outline);box(x+1,9,4,5,i%2?glint:'e74a38');box(x+1,12,4,2,i%2?ivory:'ff8054');if(i%2)box(x+1,6,4,4,ivory)}
box(15,16,2,2,sun);slab(12,17,8,5,gold);box(11,21,10,1,sun);box(14,18,2,2,sun);save('market');
// Cash machine
baseplate(5,2,22,28,'20594c');box(7,4,18,2,'60daa0');baseplate(8,6,16,10,'162537');
box(10,8,12,6,'128478');box(10,8,7,2,'a8f7af');box(8,17,16,4,outline);box(10,18,12,1,ice);
for(let i=0;i<3;i++){box(9+i*3,22,2,2,glint);box(9+i*3,25,2,2,steel)}
baseplate(18,19,12,11,gold);slab(21,21,6,7,'b56627');box(23,22,2,5,sun);star(27,20,ivory);save('cajero');
// Four arches of the cradle around a beacon
for(const [x,y,c] of [[11,2,violet],[2,10,gold],[20,10,'539aff'],[11,19,'51da84']]){
 baseplate(x,y,10,11,c);box(x+3,y+3,4,7,shadow);box(x+2,y+1,6,1,ivory);
}
star(16,15,ice);save('lobby');
// Corner stakes, dashed boundary and projected plot
slab(4,8,24,17,outline);slab(5,9,22,15,'255351');box(7,11,18,11,'3b8268');
for(let i=0;i<5;i++){box(7+i*4,10,2,1,sun);box(7+i*4,22,2,1,sun)}
for(let i=0;i<3;i++){box(6,12+i*4,1,2,sun);box(25,12+i*4,1,2,sun)}
for(const x of [3,23])for(const y of [3,18]){baseplate(x,y,6,10,'8a4c38');box(x+1,y+1,4,3,gold);box(x+2,y+1,2,2,ivory)}
star(16,16,ice);save('claim_tool');

// First Mandate. A cracked heart framed by the two ends of a decree.
for(const y of [2,25]){baseplate(3,y,26,5,'c67432');box(6,y+1,20,1,sun);box(14,y+1,4,3,gold)}
stamp(4,5,'-xxxx--xxxx-/xxxxxxxxxxxx/xxxxxxxxxxxx/xxxxxxxxxxxx/-xxxxxxxxxx-/--xxxxxxxx--/---xxxxxx---/----xxxx----/-----xx-----',outline,2);
stamp(6,7,'-xx----xx-/xxxxx-xxxx/xxxx-xxxxx/-xxxx-xxx-/--xx-xxx--/---x-xx---/----xx----','c21c41',2);
box(9,8,4,2,'ff8989');box(8,10,2,2,'ff8989');box(20,10,4,2,'ec3750');box(16,17,3,2,'820e3a');
star(4,20,ivory);star(27,6,sun);save('mandate');
// A caravan of three silhouettes distinguishes the calendar from a creature portrait.
for(const [x,y,s,c,lit] of [[2,9,9,'625386',violet],[21,8,9,'915126',gold],[9,4,14,'337378',ice]]){
 baseplate(x,y+6,s,12,c);baseplate(x,y,s,10,c);
 box(x+2,y+1,s-4,2,lit);box(x+1,y+4,s-2,4,outline);
 box(x+2,y+5,2,2,lit);box(x+s-4,y+5,2,2,lit);
 box(x+2,y+11,s-4,1,lit);
}
baseplate(4,22,24,6,shadow);box(7,24,18,1,gold);spark(16,24,sun);save('colossi');
// Independent field-note symbols. The biome cards keep their full landscape art.
function fieldTile(center,shade){
 baseplate(2,2,28,28,shade);
 slab(4,4,24,24,center);box(7,4,18,1,shade);box(7,27,18,1,shade);
}
fieldTile('192739','435070');
for(let k=0;k<3;k++){const x=6+k*7,y=[12,6,10][k];slab(x,y,7,24-y,'235773');box(x+1,y+2,3,20-y,'4bdac8');box(x+1,y+1,2,5,'d8fff8');box(x+4,y+4,2,17-y,'287ba2')}
star(11,8,ivory);box(6,23,20,2,steel);save('field_silent');
fieldTile('20203c','514667');
for(const [x,y,w,c] of [[7,8,9,'ffb2ce'],[15,7,9,'a2ebff'],[10,14,12,'b397fb']]){
 slab(x,y,w,8,c);box(x+2,y+1,w-4,2,ivory);box(x+2,y+6,w-4,2,berry);
}
box(8,22,16,2,'69659b');spark(22,18,ivory);save('field_opal');
fieldTile('24252e','775054');
box(7,6,15,4,'734137');box(10,10,4,3,'b6682c');box(17,8,5,6,'b6682c');box(19,13,2,3,gold);
stamp(7,10,'--x--/-xxx-/-xxx-/xxxxx/xxxxx/xxxxx/-xxx-',gold,2);box(9,18,2,4,sun);box(11,16,2,2,ivory);
star(21,21,sun);save('field_garden');
fieldTile('122a34','295957');
stamp(6,5,'xxxx------/--xx----xx/---xxxxx--/----xx----/---xxxx---/--xx--xx--/--x----xx-/-xx-----x-/xx-----xx-','97514b',2);
box(12,10,4,2,'eb9653');box(18,9,4,1,gold);box(10,16,2,4,gold);box(21,17,2,4,'eb9653');
for(let i=0;i<3;i++)box(14+i*2,23-i*2,6-i*2,1,ice);save('field_roots');
fieldTile('1e2239','505475');
baseplate(10,6,12,17,'8885b1');box(12,8,8,3,'aaaad0');box(12,12,3,4,shadow);box(17,12,3,4,shadow);
for(const [x,y,w,c] of [[6,17,12,'b7dcea'],[14,20,12,'879dbe'],[7,23,13,glint]]){box(x,y,w,2,c);box(x+3,y-1,6,1,c)}
save('field_sepulcher');
fieldTile('311e2c','854334');
stamp(6,6,'------x---/----xxx---/----xxx---/-x-xxxxx--/-xxxxxxx--/xxxxxxxxx-/xxxxxxxxxx/-xxxxxxxx-/--xxxxxx--','e05422',2);
stamp(10,12,'---x--/--xx--/-xxxx-/xxxxxx/xxxxxx/-xxxx-',gold,2);box(14,19,4,4,sun);
box(6,24,20,2,steel);star(9,9,sun);star(24,13,gold);save('field_ash');
