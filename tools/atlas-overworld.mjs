// Original 32 px landscape tiles. Node-only, deterministic. No external artwork.
import {crc32,deflateSync} from 'node:zlib';
import {writeFileSync,readFileSync} from 'node:fs';
import {regionPages} from '../packs/behavior_packs/WARLAND_BP/scripts/bitacora-guide.js';
const dest=new URL('../packs/resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora/',import.meta.url);
function int(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(id,b){
 const bytes=Buffer.concat([Buffer.from(id),b]);
 return Buffer.concat([int(b.length),bytes,int(crc32(bytes))]);
}
function tile(id,width=32,height=32,url=new URL(id+'.png',dest)){
 const stride=width*4+1,bytes=Buffer.alloc(height*stride);
 function box(x,y,w,h,c){
  for(let j=Math.max(0,y);j<Math.min(height,y+h);j++)
   for(let i=Math.max(0,x);i<Math.min(width,x+w);i++)bytes.writeUInt32BE(parseInt(c+'ff',16),j*stride+1+i*4);
 }
 function draw(x,y,w,h,c){
  const a=Math.max(3,x),b=Math.max(3,y);
  box(a,b,Math.min(29,x+w)-a,Math.min(29,y+h)-b,c);
 }
 function stamp(x,y,mask,ink){
  mask.forEach((line,j)=>[...line].forEach((k,i)=>{if(k!=='.')draw(x+i,y+j,1,1,ink[+k])}));
 }
 const save=()=>writeFileSync(url,Buffer.concat([
  Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([int(width),int(height),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',deflateSync(bytes,{level:9})),chunk('IEND',Buffer.alloc(0))]));
 if(width===32)for(let i=0;i<3;i++)box(3-i,1+i,26+2*i,30-2*i,'101627');
 return {draw,stamp,box,save};
}
const ice='e4ffff',sand='ffde8c',ink='162038',foam='97f2f2',glint='fff6ca';
function land(key){
 const {draw:r,stamp:s,save}=tile('atlas_'+key);
 const cfg=JSON.parse(readFileSync(new URL('../packs/resource_packs/WARLAND_BiomesParticles_RP/biomes/'+key+'.client_biome.json',import.meta.url),'utf8'))['minecraft:client_biome'].components;
 const leaves=cfg['minecraft:foliage_appearance'].color.slice(1),water=cfg['minecraft:water_appearance'].surface_color.slice(1);
 function sky(a,b,c,x=21){
  r(3,3,26,26,a);r(3,8,26,21,b);r(3,13,26,16,c);
  s(x,5,['.111.','11111','11111','11111','.111.'],['',glint]);r(5,7,5,1,c);r(8,6,4,1,c);r(18,11,9,1,c);
 }
 function sea(y){
  r(3,y,26,29-y,water);r(3,y+4,26,10,'18698a');r(3,y+8,26,6,'194867');
  for(let i=0;i<16;i++)r(3+(i*13+i*i)%25,y+i%11,1+i%4,1,[ice,foam,water][i%3]);
 }
 function ridge(y,c,a){
  a.forEach((h,i)=>r(3+i*2,y-h,2,h+12,c));
 }
 function branch(x,y,w,h,[dark,mid,light,spark]){
  r(x,y,w,h,dark);r(x,y,w,h-2,mid);r(x+1,y-1,w-3,3,light);
  r(x+1,y+2,2,1,light);r(x+4,y+1,2,1,mid);r(x+w-3,y+3,2,2,dark);r(x+3,y,2,1,spark);
 }
 const bark='4b2932',edge='a25438';
 function tree(x,y,palette){
  r(x,y,4,17,bark);r(x,y+5,1,8,edge);r(x-4,y+4,2,4,bark);r(x-3,y+7,5,2,bark);
  r(x+3,y+5,5,2,bark);r(x+6,y+3,2,3,bark);
  branch(x-7,y,9,6,palette);branch(x+2,y-1,9,6,palette);branch(x-3,y-5,10,7,palette);
  r(x+3,y+4,2,1,palette[1]);r(x-6,y+6,1,1,palette[2]);
 }
 switch(key){
 case 'bosque_amatista':case 'bosque_zafiro':case 'bosque_otono':{
  let palette;
  if(key==='bosque_amatista'){
   sky('342265','794593','f38c99',22);palette=['46235f',leaves,'d08ef6','ffdbfa'];
   ridge(23,'532966',[1,4,2,4,5,4,1,3,5,6,8,6,5]);
   tree(10,13,palette);
   s(19,15,['....1...','...321..','...321..','.1.321..','321321.1','32132121','32132121','22122121','11111111'],['','6335a0','c782ed',ice]);
  }else if(key==='bosque_zafiro'){
   sky('2a4f95','5ea0e1','b4f4f4',6);palette=['202b62',leaves,'579ffa','b1f3ff'];
   ridge(25,'304578',[7,12,13,9,5,4,3,1,4,6,8,9,4]);
   for(const x of [8,20]){
    const y=x===8?14:6;r(x-1,y+6,3,16,ink);
    for(let j=0;j<3;j++){const w=2+2*j;r(x-w,y+j*4,2*w+1,5,palette[0]);r(x-w,y+j*4,2*w+1,3,leaves);r(x-w,y+j*4,w,2,palette[2]);r(x-w,y+j*4,2,1,foam)}
    r(x,y-2,1,3,ice);
   }
  }else{
   sky('963b45','ea6748','ffd280',6);palette=['843535',leaves,'f3983a','ffe079'];
   ridge(23,'a5462c',[6,5,4,6,8,4,6,3,5,6,8,6,8]);tree(17,12,palette);
   for(const [x,y] of [[6,12],[5,17],[8,19],[15,22],[25,21]])r(x,y,2,2,sand);
  }
  ridge(27,palette[0],[3,3,2,1,0,0,1,1,2,3,4,4,3]);
  for(let i=0;i<9;i++)r(3+i*3,23+(i*11%5),2,1,palette[2]);
  break;
 }
 case 'caverna_palida':
  r(3,3,26,26,'252d43');r(9,8,15,16,'465366');r(11,13,10,10,'879598');sea(22);
  for(let i=0;i<13;i++){
   const x=3+i*2,h=[14,9,12,7,5,3,9,5,2,6,12,8,16][i],k=[12,6,3,7,5,2,0,1,3,5,11,7,9][i];
   for(const [roof,y] of [[true,3+h],[false,29-k]]){r(x,roof?3:y,2,roof?h:k,leaves);r(x,roof?3:y+2,2,(roof?h:k)-2,'515b65');r(x,y,1,1,glint)}
  }
  r(14,17,3,3,ice);r(15,15,1,7,ice);r(12,18,7,1,ice);break;
 case 'costa_tropical':
  sky('2782b0','56c7de','b9f2df');sea(17);
  [13,13,14,12,11,10,8].forEach((h,i)=>r(3+i*2,23-h,2,h,'854434'));r(3,10,7,11,'c27140');r(3,14,4,7,'f6ae5a');
  r(3,9,8,3,leaves);r(10,11,5,3,leaves);r(3,9,7,1,'a0df58');
  s(8,15,['......11111....','....112222211..','...12222222221.','..122223331111.','.122233311.....','1222331........','222331.........','223311..1..1...','23333111..11...','333333311111111'],['',ice,foam,'138bae']);
  r(3,25,9,4,sand);r(3,27,15,2,'eca55e');break;
 case 'oceano_musgo':
  r(3,3,26,26,'102744');r(3,4,26,14,water);r(3,12,26,10,'135366');r(3,3,26,2,foam);
  for(let i=0;i<7;i++)r(4+i*4,4,2,1+i%3,'4bd5bb');
  for(const [x,y,n] of [[7,11,3],[13,16,2],[23,7,4]]){
   for(let j=0;j<n;j++){
    r(x,y+j*4,2,7,leaves);r(x-2,y+j*4,2,2,'97d34f');r(x+1,y+j*4+1,2,2,'368355');
   }
  }
  for(const [x,y] of [[16,14],[14,10],[18,7],[10,8]])s(x,y,['.1.','1.1','.1.'],['',foam]);
  ridge(28,'244348',[3,3,1,2,0,0,1,1,3,4,5,3,3]);
  s(14,21,['...1..1','1..1.11','11.111.','.111...','...11..','..11...'],['','ff9374']);break;
 case 'oasis_desierto':
  sky('b94d51','f28349','ffc46e',13);
  ridge(23,'c36d3c',[10,9,8,6,5,5,6,8,10,12,11,9,9]);
  ridge(24,sand,[9,8,7,6,5,4,4,4,6,7,8,9,9]);
  r(3,25,26,4,'e7994d');r(9,19,13,6,leaves);r(5,20,21,4,water);r(9,21,13,4,'157b95');r(9,21,12,1,foam);r(13,23,5,1,ice);
  s(6,11,['...1...','..21...','..21..2','1.21.21','2121.21','2121111','1121...','..21...','..21...','..21...'],['','32724c','a4d952']);r(8,10,2,1,'ed4d53');break;
 case 'playa_palmeras':
  sky('f97560','ff9970','ffe092',21);sea(16);
  ridge(28,sand,[7,7,6,6,6,5,4,3,2,1,0,0,0]);r(3,26,12,3,'e89753');
  for(let j=0;j<6;j++){r(12-Math.floor(j*j/5),10+j*2,3,3,bark);r(14-Math.floor(j*j/5),10+j*2,1,2,edge)}
  s(3,4,['....222.......22...','....11222...22211..','......1112.2211....','.222222111211......','21112222222222222..','.....1111222111222.','....11221.1221..112','...12211...1122...1','...121......112....','...11........11....','...1..........1....'],['','17473c',leaves]);break;
 case 'ribera_cerezos':
  sky('7866ae','baa0db','ffd5c3');sea(18);r(3,21,13,8,'415447');r(3,21,15,2,'adcf5d');
  tree(11,11,['994568',leaves,'f8a8c1','ffe9d8']);
  for(const [x,y] of [[23,14],[20,16],[27,18],[21,21],[18,25],[24,25],[15,27],[5,18]])r(x,y,2,1,'ffc6e4');break;
 case 'selva_manglares':
  sky('104843','1f6655','86cf76');sea(19);
  for(const x of [5,16,26]){
   const y=x===16?3:6;r(x-2,y,4,15,bark);r(x-1,y,1,13,edge);
   for(let i=0;i<6;i++)for(const side of [-1,1]){r(x-1+i*side,y+10+i,3,3,bark);r(x+i*side,y+10+i,1,2,edge);r(x-1+5*side,y+16,3,4,bark)}
   branch(x-5,y,11,6,['154539',leaves,'75be46','b5dc56']);
  }
  r(3,27,26,2,'154539');r(16,25,5,1,'8cca63');r(18,24,2,1,'ffc296');break;
 default:throw Error(key);
 }
 save();
}
for(const [id,,note] of regionPages){
 if(note.startsWith('Mundo normal'))land(id.slice(6));
}
// A concealed landscape with depth cues for each zone, never the region's actual colours.
for(const [n,[id,,note]] of regionPages.entries()){
 const {draw:r,stamp:s,save}=tile('locked_'+id);
 const cave=note.startsWith('Gruta')||id==='atlas_caverna_palida';
 r(3,3,26,26,'202941');r(3,10,26,15,'31415c');r(3,16,26,9,'495b76');
 for(let i=0;i<13;i++){
  const k=(i*(4+n%4)+n*3)%11,h=(i<3||i>9?7:1)+k%6;
  if(cave)r(3+2*i,3,2,1+k%5,'101627');
  else if(i===1||i===10)r(3+2*i,6+k,1,1,'bdcfe6');
  r(3+2*i,27-h,2,h+2,'222c43');r(3+2*i,30-h,2,h+2,'101627');
 }
 const mark=['.11111.','1111111','11...11','.....11','....111','...111.','..111..','..11...','.......','..11...','..11...'];
 s(13,11,mark,['','12192b']);s(12,9,mark,['','d9e8fb']);save();
}

 // Native pixel sizes throughout the landscape portrait and its dedicated frame.
{
 const url=new URL('../packs/resource_packs/WARLAND_UmbralLoading_RP/textures/ui/warland_personal/biome.png',import.meta.url);
 const {box:b,save}=tile('biome',162,40,url);
 for(let i=0;i<3;i++){
  const c=['08090c','616268','202127'][i];
  b(2+i,i,158-2*i,40-2*i,c);b(i,2+i,162-2*i,36-2*i,c);
 }
 b(3,3,34,34,'0b0c10');b(4,4,32,32,'16171a');save();
}
