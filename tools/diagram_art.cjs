// Hand-authored pixel art for the diagrams. Original textures only. No source image is read.
const fs=require('fs'),path=require('path'),z=require('zlib');
const out=path.resolve(__dirname,'../packs/resource_packs/WARLAND_Cajero_RP/textures/ui/bitacora/diagram');
const crc=(bytes)=>{let v=0xffffffff;for(let b of bytes){v^=b;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)}return (~v)>>>0};
function chunk(name,buf){const bytes=Buffer.concat([Buffer.from(name),buf]),data=Buffer.alloc(buf.length+12);data.writeUInt32BE(buf.length);bytes.copy(data,4);data.writeUInt32BE(crc(bytes),data.length-4);return data}
let W,H,rgba;
function blank(w=24,h=w){W=w;H=h;rgba=Buffer.alloc(h*(w*4+1))}
function png(){
 const d=Buffer.alloc(13);d.writeUInt32BE(W);d.writeUInt32BE(H,4);d[8]=8;d[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',d),chunk('IDAT',z.deflateSync(rgba)),chunk('IEND',Buffer.alloc(0))])
}
function save(n){fs.writeFileSync(path.join(out,n+'.png'),png())}
function r(x,y,w,h,color){
 const col=parseInt(color.length===6?color+'ff':color,16);
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(i>=0&&i<W&&j>=0&&j<H)rgba.writeUInt32BE(col,1+j*(W*4+1)+4*i)
}
const ink='130f12',black='20191b',gold='edb354',pale='ffeab0',brown='87522c',mid='57372b',iron='858486',white='f2eeea',deep='36343a';
function rim(x,y,w,h,line,fill,n=1){r(x,y,w,h,line);r(x+n,y+n,w-2*n,h-2*n,fill)}
function star(x,y,c){r(x-2,y,5,1,c);r(x,y-2,1,5,c);r(x,y,1,1,pale)}
function socket(x,y,w,h,good=false){
 rim(x-1,y-1,w+2,h+2,'0e0c0f',good?'a66b35':'59473a');
 rim(x+1,y+1,w-2,h-2,good?'f4be58':'302727',good?'382b23':'372e2b');
 r(x+2,y+2,w-4,1,good?'684024':'231e1e');
 r(x+2,y+h-3,w-4,1,good?'4f3826':'473932');
 if(good)for(let i of [x,x+w-3])for(let j of [y,y+h-3]){r(i,j,3,3,gold);r(i,j,2,1,pale)}
}
function flame(x,y){
 for(let i=0;i<12;i++){
  const ht=[7,11,9,10,14,17,14,10,7,10,12,6][i];r(x+i,y+17-ht,1,ht,'e85a1f');
  if(i&&i<11)r(x+i,y+18-Math.ceil(ht*.76),1,Math.ceil(ht*.76),'ffb829');
  if(i>2&&i<9)r(x+i,y+18-Math.ceil(ht*.45),1,Math.ceil(ht*.45),'fff08c');
 }
}
function sheet(mode){
 blank(306,174);
 rim(0,0,306,174,'090708','89603a');rim(2,2,302,170,'241914','322824');
 r(2,2,302,1,'f5c96d');r(3,3,300,1,'764526');r(3,169,300,2,'211a1a');
 for(let x of [4,298])for(let y of [4,166])rim(x,y,4,4,brown,pale);
 for(let x of [40,201]){r(x,13,64,1,'926537');r(x,14,64,1,'201718');star(x===40?104:201,13,gold)}
 rim(8,26,290,139,'51382a','100e10');rim(10,28,286,135,'271e1e','211b1b');
 for(let i=0;i<6;i++){r(12+i*2,30+i*2,282-i*4,131-i*4,['231c1d','251f1f','271f20','282122','292122','2b2322'][i])}
 for(let x of [14,289])for(let y of [32,156])r(x,y,3,3,'694732');
 if(mode.startsWith('grid'))for(let j=0;j<9;j++)socket(30+j%3*36,40+Math.floor(j/3)*36,34,34);
 else if(mode==='source')socket(45,55,76,76);
 else{socket(62,36,42,42);socket(62,108,42,42);flame(77,83)}
 socket(213,63,60,60,true);
 for(let d=0;d<3;d++){
  const x=152+d,y=98+d,c=[ink,brown,gold][d];
  r(x,y,32,10-2*d,c);for(let j=0;j<7-d;j++)r(180+2*j,89+d*2+j*2,3,28-d*4-j*4,c)
 }
 r(154,100,27,1,pale);r(182,94,2,3,pale);
 if(mode!=='both'){for(let x of [165,172,179])r(x,130,2,2,x===172?gold:'6a4934')}
 for(let x of [218,266])for(let y of [57,128])r(x,y,2,2,'a5713c');
 star(242,53,gold);star(242,134,gold);
 const digits={2:'111101111100111',3:'111001111001111',4:'101101111001001',6:'111100111101111',9:'111101111001111'};
 const glyph=digits[mode[4]];
 if(glyph){rim(262,112,14,15,ink,mid);[...glyph].forEach((v,i)=>{if(v==='1')r(266+i%3*2,114+Math.floor(i/3)*2,2,2,white)})}
 save(mode)
}
function station(type){
 blank();let wood=type==='bench',blast=type==='blast_icon';
 rim(1,2,22,20,ink,wood?'7b4723':blast?'44404a':'646066',2);
 const light=wood?'f3bd65':blast?'a0a2ab':'c8c5bc';
 r(3,3,18,2,light);r(3,7,18,1,ink);r(2,20,20,1,black);
 if(wood){
  for(let i=0;i<3;i++){r(4+6*i,3,4,3,'d7843c');r(4+6*i,3,4,1,pale)}
  r(5,8,14,12,'bd7539');r(6,8,12,1,mid);r(8,9,1,10,'895631');r(14,9,1,10,'895631');
  r(6,10,3,7,deep);r(7,11,1,5,white);r(12,10,6,3,deep);r(12,10,4,1,white);r(14,12,2,6,mid);r(6,18,12,2,brown)
 }else{
  rim(5,6,14,5,ink,'363439');r(7,8,10,1,'f7ac4b');
  if(blast)for(let x=6;x<19;x+=3)r(x,6,1,5,iron);
  rim(4,13,16,7,ink,'863117');r(6,16,12,3,'ed6722');r(9,17,6,2,pale);
  if(blast)for(let x of [7,11,15])r(x,13,2,7,deep);
  for(let y of [6,11,17])for(let x of [3,20])r(x,y,1,1,light);
 }
 save(type)
}
function portrait(type){
 blank();
 const pal={z:['c4bab2','7e7272'],skeleton:['eee3cd','b1aaa2'],spider:['4f4040','332b34'],creeper:['70a64a','488842'],enderman:['312f3c','221b2d'],phantom:['627b9e','414c74'],blaze:['e59624','bf5626'],chicken:['fdf4e3','aea698'],cow:['8e5b3e','563a35'],wither:['47434b','2a262c']};
 const [a,b]=pal[type];
 if(type==='wither')for(let x of [0,16]){rim(x,10,8,9,ink,b);r(x+1,13,2,1,white);r(x+5,13,2,1,white);r(x+2,16,4,1,white)}
 if(type==='cow')for(let x of [1,20])r(x,3,3,6,white);
 if(type==='phantom'||type==='spider')for(let x of [0,19])r(x,6,5,12,b);
 const x=type==='wither'?6:3;
 rim(x,4,24-2*x,16,ink,b);r(x+2,5,20-2*x,12,a);
 for(let i=0;i<5;i++)r(4+x+i%3*2,5+(i*3)%5,2,2,b);
 const eyes={spider:'ef352b',phantom:'68fa8b',wither:white,enderman:'cf78ea',blaze:pale};
 for(let xx of [x+1,19-x]){r(xx,10,4,3,eyes[type]||ink);if(type==='enderman')r(xx+2,10,1,3,white)}
 if(type==='skeleton'){r(11,13,2,2,ink);for(let i=7;i<18;i+=3)r(i,16,1,4,black)}
 if(type==='creeper'){r(10,13,4,4,ink);r(8,15,8,3,ink);r(8,17,2,2,ink);r(14,17,2,2,ink)}
 if(type==='cow'){r(6,14,12,5,'c28a83');r(7,16,3,2,mid);r(14,16,3,2,mid)}
 if(type==='chicken'){r(7,13,10,4,gold);r(10,17,4,5,'b82a2f')}
 if(type==='spider')for(let xx of [9,13]){r(xx,7,2,2,'f08050');r(xx,15,2,5,white)}
 if(type==='wither')r(9,15,6,1,'aca8ae');
 if(type==='blaze')for(let xx of [0,21])r(xx,2,2,16,'ffaa28');
 save(type)
}
function pict(n){
 blank();
 if(n==='chest'){
  rim(2,5,20,16,ink,brown);rim(3,6,18,13,mid,'bf7629');r(4,7,16,2,gold);r(3,11,18,2,ink);rim(9,10,6,6,ink,pale)
 }else if(n==='ancient'){
  r(1,17,22,5,'11232c');for(let i=0;i<5;i++){r(2+i*4,14-i%2*4,4,6,'32414a');r(2+i*4,14-i%2*4,4,1,'46969c')}
  for(let x of [3,17]){r(x,3,4,16,'263038');r(x,3,4,2,'61c9cd');r(x,7,3,2,'477477');r(x-2,1,2,6,'94d0c5')}
  r(6,6,12,4,'1b404c');r(7,6,10,1,'70e2da');r(8,10,8,7,ink);r(10,12,4,2,'2b979f');r(10,16,4,4,'47676a')
 }else if(n==='hand'){
  rim(4,7,16,13,'5c321f','cc815b');r(5,8,13,5,'ecb484');r(7,13,13,2,'ad6942');for(let x=7;x<=16;x+=3)r(x,8,1,4,'bf7849');r(5,17,10,4,'e4a574');r(4,21,12,2,'407890')
 }else if(n==='drop'||n==='silk'){
  const a=n==='drop'?pale:'b19dff',b=n==='drop'?'ba782e':'7959cc';
  for(let i=0;i<9;i++){r(3+2*i,4+Math.abs(4-i)*2,2,6,b);r(3+2*i,4+Math.abs(4-i)*2,2,3,a)}
  star(12,4,a);star(20,5,a)
 }else if(n==='crystal'){
  for(const [x,y] of [[2,9],[8,2],[15,7]]){
   r(x,y+4,6,18-y,'643a9e');r(x+1,y+1,4,17-y,'ad78ee');r(x+1,y+1,1,13-y,'f1d4ff');r(x+2,y,2,2,'dbb6ff')
  }
 }else{
  const desert=n==='cactus'||n==='dunes';
  for(let x=0;x<24;x+=4){let y=15+(x/4%3);r(x,y,4,22-y,desert?'c59854':'745037');r(x,y,4,2,desert?'fae09f':'779132')}
  if(n==='tree'){r(9,6,6,12,'6a482d');r(11,7,2,10,'90613c');r(2,5,20,7,'316034');r(6,2,12,6,'407c33');r(3,4,10,3,'75a63c')}
  if(n==='cactus'||n==='reeds'){for(let x of [4,10,16]){let y=x===10?2:x===4?9:6;r(x,y,4,16-y,'396634');r(x,y,2,16-y,n==='cactus'?'739929':'a7d859');r(x,y+4,4,1,'5a762e')}}
  if(n==='meadow'||n==='crop')for(const x of [4,10,16]){r(x,7,2,9,'438b37');r(x-2,10,6,2,'84a939');r(x-1,n==='meadow'?5:15,4,5,n==='meadow'?'dc3a34':'fc8831')}
 }
 save(n)
}
function generate(){
 fs.mkdirSync(out,{recursive:true});
 blank(8);save('clear');r(0,0,8,8,'f4ad4c3a');save('hover');r(0,0,8,8,'902f175e');save('pressed');r(0,0,8,8,'372e2b');save('slot');
 for(let t of ['grid','grid2','grid3','grid4','grid6','grid9','source','heat','blast','both'])sheet(t);
 for(let t of ['bench','furnace','blast'])station(t==='blast'?'blast_icon':t);
 for(let t of ['skeleton','spider','creeper','enderman','phantom','blaze','chicken','cow','wither'])portrait(t);
 for(let t of ['hand','silk','drop','crystal','tree','meadow','dunes','reeds','cactus','crop','ancient','chest'])pict(t)
}
if(require.main===module)generate();
