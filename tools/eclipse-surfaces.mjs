// Pixel patterns for the eclipse phase. No external images or runtime recolouring.
import fs from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';
const target=new URL('../packs/resource_packs/WARLAND_Lobby_RP/textures/blocks/cuna/',import.meta.url);
const pad=[
 '................','..1111....111...','..12321..123211.','.122343..342231.',
 '.132243..43221..','.123223..322211.','..1223323322211.','...13223322321..',
 '.12343344333221.','.11222333222231.','..1323232323211.','..12212323221...',
 '...11.2321221...','......121.11....','......11........','................'
];
const colours={
 lily_dead:['201d31','605068','89788a','b6a2ae'],lily_dry:['413030','806248','b58d56','dec78f'],
 canopy:['0e0c17','171421','211e2e','2e293f','443554'],
 root:['100e18','181320','211929','2e233a','43314f'],
 stone:['161622','1e1e2b','242336','302e41','393647'],
 moss:['101123','17182a','23253a','2d3048','393a54']
};
function bytes(n){const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function chunk(name,data){
 const body=Buffer.concat([Buffer.from(name),data]);
 return Buffer.concat([bytes(data.length),body,bytes(crc32(body))]);
}
const noise=(x,z)=>{let a=Math.imul(x+43,7907)^Math.imul(z+21,1289);a=Math.imul(a^(a>>>12),0x45d9f3b);return (a^(a>>>13))>>>0};
function sample(key,x,z){
 const n=noise(x,z),q=noise(x>>1,z>>1);
 if(key.startsWith('lily'))return Number(pad[z][x])||0;
 if(key==='canopy'){
  if((q%7===0&&n%3!==0)||n%9===2)return 0;
  const vein=(x+z+q%5)%6===1;
  return Math.min(5,1+q%3+(vein?2:n%2));
 }
 if(key==='root'){
  const grain=(x+Math.round(1.35*Math.sin(z*Math.PI/8+x*.23))+16)%8;
  return grain===1?1:grain===2?4+n%2:2+q%2+(n%5===0?1:0);
 }
 if(key==='stone')return Math.min(5,1+noise(x>>2,z>>2)%2+q%2+n%2+(n%17===0?1:0));
 return Math.min(5,1+q%3+n%3);
}
for(const [key,palette] of Object.entries(colours)){
 const raw=[];
 for(let z=0;z<16;z++){
  raw.push(0);
  for(let x=0;x<16;x++){
   const i=sample(key,x,z);
   // Transparent texels carry the edge colour to avoid a black fringe at low mip levels.
   raw.push(...Buffer.from(palette[(i||2)-1],'hex'),i?255:0);
  }
 }
 fs.writeFileSync(new URL('eclipse_'+key+'.png',target),Buffer.concat([
  Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([bytes(16),bytes(16),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',deflateSync(Buffer.from(raw))),chunk('IEND',Buffer.alloc(0))
 ]));
}

// Small emblems rendered at one source pixel per texel in the journal.
const atlas=new URL('../packs/resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora/',import.meta.url);
const tree=[
 '      2222      ','    22233222    ','  222334432222  ',' 23334333232332 ',
 ' 24333233322322 ','2332332222211122','1222221222111221','1111215511521111',
 '   1155655211   ','     15661      ','      1651      ','    21165122    ',
 '  222256552332  ',' 15552222255551 ','   1555555551   ','    11111111    '];
const palm=[
 '                ','     222    22  ','  2223332 22332 ',' 123333232332112',
 '12 2222222222   ','  223322552332  ','  231 165112332 ','  21  1651  121 ',
 '  1    1551  1  ','       1651     ','      1651      ','    44155144    ',
 '  444445544444  ',' 77344444444777 ','  777777337777  ','     77777      '];
const cave=[
 '1111111111111111','1233343233432221','1334311231321211','121321122121  11',
 '11 21   1 1   11','1  11     4    1','1      4       1','1   4       2  1',
 '11   3  2  13 11','121  3 13  23 11','1231 21132133121','1233223333332221',
 '1133333443333211',' 11222333222211 ','  11122221111   ','     1111       '];
const lake=[
 '                ','                ','                ','   222    222   ',
 '  23222  23322  ',' 13333222233221 ','  111777733111  ','7777777777777777',
 ' 77337777774377 ','  777777777777  ','   7747777777   ','     77777      ',
 '                ','                ','                ','                '];
for(const [id,shape,col] of [
 ['bosque_amatista',tree,'6d47ac ad80ed f0c2ff'],['bosque_zafiro',tree,'3153a5 5d8dde aacfff'],
 ['bosque_otono',tree,'963b22 e47835 ffcb63'],['ribera_cerezos',tree,'ae4168 f480aa ffd1e4'],
 ['selva_manglares',tree,'235342 439761 98d861'],['caverna_palida',cave,'5c6b76 b6c6cd f6ffff'],
 ['playa_palmeras',palm,'388758 78ba58 fcd492'],['oasis_desierto',palm,'3f9563 89cd5a ffac4a'],
 ['costa_tropical',palm,'177259 42c18b eed6b7'],['oceano_musgo',lake,'40745a 92c663 e5ec8f']
]){
 const pal=['000000','181424',...col.split(' '),'704532','c88853',id==='oceano_musgo'?'246a70':'309ba6'];
 const raw=[];
 for(const row of shape){
  raw.push(0);
  for(const ch of row.padEnd(16).slice(0,16))raw.push(...Buffer.from(pal[+ch],'hex'),ch===' '?0:255);
 }
 fs.writeFileSync(new URL('atlas_'+id+'.png',atlas),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([bytes(16),bytes(16),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(Buffer.from(raw))),chunk('IEND',Buffer.alloc(0))]));
}
