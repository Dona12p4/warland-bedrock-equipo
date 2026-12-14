// Original 16x16 inventory and held-item sprites. Only the flat item texture
// changes. Keep models, attachables, worn armour and their animation maps intact.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.join(__dirname,'../packs/resource_packs');
const px=16;
// Rim, underside, shade, base, highlight, glint, coloured trim.
const palettes={
 raiz:         '231a10 45301a 605028 76813a a8ba52 d4e784 c58944',
 brasa:        '1e1218 38202a 53333a 795051 a96f59 e5ab84 ff751c',
 eco:          '071420 102838 164254 256073 498993 89c4bf 36e1c1',
 corona:       '271327 4d2b36 95522f d08b40 f4c858 fff3b5 b360ce',
 osario:       '221d26 433642 85726a b99e85 e8d4b0 fff4d8 454657',
 astral_light: '10202c 1f455a 38718a 67a5b6 96dfdf e0ffff 4eefe4',
 astral_dark:  '1c1125 30203c 4c3159 754d84 9d74b1 cda7dd b556ec',
 geode:        '181923 30313f 464954 646877 8e98a0 c3cace b8cc62',
 chitin:       '2b120f 592410 8c391a b95c22 e98c3b ffd577 733a24'
};
// Each row is one texel high. No anti-aliasing, noise, gradients or emblems.
const shapes=[
 [
  '................',
  '................',
  '....00000000....',
  '...0455444330...',
  '..045443333320..',
  '..043333333320..',
  '..033333332220..',
  '..033666666220..',
  '..032000000120..',
  '..0320....0120..',
  '..0320....0120..',
  '..0220....0120..',
  '..020......010..',
  '...0........0...',
  '................',
  '................'
 ],
 [
  '................',
  '...000....000...',
  '..0450....0440..',
  '.054430..033320.',
  '0443330000333320',
  '0433336666333320',
  '0332333333332220',
  '0220433333330120',
  '.00034333332000.',
  '...0333333320...',
  '...0333333220...',
  '...0333333220...',
  '...0233332210...',
  '...0222222110...',
  '....00000000....',
  '................'
 ],
 [
  '................',
  '...0000000000...',
  '..045444433320..',
  '..033333333220..',
  '..066666666660..',
  '..043333333320..',
  '..043332233320..',
  '..043320023320..',
  '..03320..03320..',
  '..03320..03320..',
  '..03320..03320..',
  '..03320..03320..',
  '..02320..02320..',
  '..02210..02210..',
  '..00000..00000..',
  '................'
 ],
 [
  '................',
  '................',
  '................',
  '...0000..0000...',
  '...0540..0440...',
  '...0660..0660...',
  '...0430..0320...',
  '...0430..0320...',
  '...0330..0320...',
  '..04330..03320..',
  '.054330..033320.',
  '.043320..032220.',
  '.022210..021110.',
  '..0000....0000..',
  '................',
  '................'
 ]
];
// Silhouettes drawn on an 8 x 16 half grid at final inventory scale.
// 123 iron, 456 plate, 78 trim, 9a inlay, b light. The right edge is shaded.
const forge={
 raiz:{
  colors:'110f18 221d27 37303e 544653 283817 506420 839933 56301e 945331 d67817 ffb32b ffe69c',
  head:['..45..46','..465457','...74777','..055565','.0456677','.0578abb','.0475111','.0571...','.0471...','.0571...','.0471...','.0711111','.0122322','..011112','....0000'],
  chest:['..00....','.0560..0','05665444','05445556','047a7788','007b879a','..0127ab','...1278b','...13277','...01237','...02212','...0788a','...01221','....0000'],
  legs:['..000000','..0778ab','..043217','..056554','..045665','..045557','..012221','..078871','..07ba71','..078870','..012210','..012210','...0000.'],
  feet:['..00000.','..056540','..045550','..044440','..012210','..078770','..07ba70','..078870','.0122220','01233220','01222210','.011110.']
 },
 brasa:{
  colors:'100f19 201b26 35303c 534b54 422126 813725 bf5e2c 693232 a14d2b e34210 ff8917 fff58a',
  head:['...00000','..023333','.0122111','.0212333','.0718174','.0421111','.0421a11','.0121b11','.0121b11','.0121b11','.0121a11','.0121911','.0014111','..011222','...00000'],
  chest:['.000....','02730..0','07852771','07547452','085b7411','0556741a','044219ab','.001419a','...12219','...13319','...11214','...07787','...04115','....0000'],
  legs:['..000000','..087452','..074278','..017581','..078540','.0785450','.0547580','.0442740','..011210','..022320','..012210','..074550','..011110'],
  feet:['..00000.','..056550','..074440','..012220','..021110','..07ab70','..074440','.0112210','01233220','01221110','.011110.']
 },
 eco:{
  colors:'050e19 0a1725 13283d 264361 183e51 20546a 397791 605b5e b2aba5 009fbb 03e6e2 dcffff',
  head:['...00000','..033332','.0232222','.0223444','.0224119','.024119b','.0221119','.0210000','.0210ba0','.0210aa0','.0210000','.0411000','.0122111','..011222','...00000'],
  chest:['.000....','02330..0','03222113','02322887','078a2211','011a419a','..0129ab','...1419a','...02211','...02322','...07881','...01179','....0221','....0000'],
  legs:['..000000','..01278a','..022211','..041919','..041a1a','..041a1a','.041a190','.0178710','.0122320','..011110','..049990','..012210','...0000.'],
  feet:['..00000.','..022320','..019aa0','..012210','..022320','..041140','..049a40','.0122410','01232220','01211110','.011110.']
 },
 corona:{
  colors:'170e25 2d1d40 544064 735774 8c6040 d99437 ffda57 a998a8 f8ecd4 a637d9 ee82ff fff5fd',
  head:['.06...06','.06.0.06','.56.6055','.5656554','.5455549','.65554ab','.4566659','.0812222','.0710000','.0810ba0','.0710000','.0710000','.0122111','..011222','...00000'],
  chest:['.008....','088870.0','08787788','07497887','065a5585','04564559','0012319a','...2124b','...27859','...11215','...02125','...01569','...01114','....0000'],
  legs:['..000000','..056559','..078214','..078512','.0786512','.0785515','.0755510','.0544120','..021170','..088870','..075560','..012210','...0000.'],
  feet:['..00000.','..056660','..088870','..078870','..045540','..05ba50','..075570','.0788870','01888770','01222110','.011110.']
 }
};
function insignia(key,part){
 const kit=forge[key],symbol='0123456789ab';
 // Seven opaque tones and transparency. Relight the right side with
 // existing shades to keep the classic inventory palette.
 const mapping={
  raiz:  ['0011446779aa','00114447799a'],
  brasa: ['0023446669aa','00224444699a'],
  eco:   ['0023336689aa','00223336699a'],
  corona:['0022256889aa','00222565899a']
 }[key];
 const pal=kit.colors.split(' ').map(hex=>[...Buffer.from(hex,'hex'),255]);
 if(key==='brasa'&&part===0)mapping.splice(0,2,'0022444469ab','00224444699a');
 if(key==='raiz'&&part>1)mapping.splice(0,2,'0022446679aa','00224447799a');
 if(key==='eco'&&part===0)mapping.splice(0,2,'0013344449ab','00133444499a');
 if(key==='eco'&&part===1)mapping.splice(0,2,'0023333389ab','00223333899a');
 if(key==='brasa'&&part===1)mapping.splice(0,2,'0022446669ab','00224444699a');
 const rows=kit[['head','chest','legs','feet'][part]],top=Math.floor((px-rows.length)/2);
 return Array.from({length:px},(_,y)=>Array.from({length:px},(_,x)=>{
  let tag=rows[y-top]?.[x<8?x:15-x]??'.';
  if(key==='brasa'&&part===0&&y-top>=6&&y-top<=11&&[7,8].includes(x))tag=rows[y-top][5];
  if(key==='raiz'&&part===0&&x>7&&y-top<3)tag='.';
  if(key==='corona'&&part===1&&y-top===7&&x===7)tag='8';
  if(tag==='.')return [0,0,0,0];
  const pigment=pal[symbol.indexOf(mapping[x>8?1:0][symbol.indexOf(tag)])];
  if(!pigment)throw Error('unknown pigment '+tag);
  return pigment;
 }));
}
function draw(k,piece) {
 if(forge[k])return png(insignia(k,piece));
 const pal=palettes[k].split(' ').map(hex=>[...Buffer.from(hex,'hex'),255]);
 const rows=shapes[piece].map(row=>[...row].map(ch=>ch==='.'?[0,0,0,0]:pal[+ch]));
 if(rows.length!==px||rows.some(row=>row.length!==px||row.some(color=>!color)))throw Error(k+': bad sprite');
 return png(rows);
}
function png(rows,width=px,height=px){
 const num=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b};
 function block(tag,b){const blob=Buffer.concat([Buffer.from(tag),b]);let crc=~0;
  for(const v of blob){crc^=v;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  return Buffer.concat([num(b.length),blob,num(~crc)])}
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),block('IHDR',Buffer.concat([num(width),num(height),Buffer.from([8,6,0,0,0])])),
   block('IDAT',zlib.deflateSync(Buffer.from(rows.flatMap(row=>[0,...row.flat()])),{level:9})),block('IEND',Buffer.alloc(0))]);
}
if(process.argv[2]==='--preview'){
 const all=Object.keys(forge).map(k=>[0,1,2,3].map(i=>insignia(k,i)));
 const pitch=20,zoom=8,extent=4*pitch*zoom;
 const board=Array.from({length:extent},(_,y)=>Array.from({length:extent},(_,x)=>{
  const i=Math.floor(y/zoom),j=Math.floor(x/zoom),a=i%pitch,b=j%pitch;
  const val=all[Math.floor(i/pitch)][Math.floor(j/pitch)]?.[a-2]?.[b-2];
  return val?.[3]?val:a===0||b===0?[28,28,36,255]:[51,52,62,255];
 }));
 fs.writeFileSync(process.argv[3],png(board,extent,extent));
 process.exit(0);
}
for(const k in palettes){
 if(process.argv.includes('--forge')&&!forge[k])continue;
 const venue=k.startsWith('astral')||['geode','chitin'].includes(k);
 const names=k==='osario'?['peto_del_osario']:venue?['helmet','chestplate','leggings','boots'].map(p=>'warland_meteor_'+k+'_'+p):
  [{raiz:'capucha',brasa:'casco',eco:'yelmo',corona:'diadema'}[k],'coraza','grebas','botas'].map(p=>p+'_'+k);
 names.forEach((n,i)=>{
  const file=path.join(root,'WARLAND_'+(venue?'Venue':k==='osario'?'Apagavelas':'Lobby')+'_RP','textures/items',n+'.png');
  if(!fs.existsSync(file))throw Error(file);
  fs.writeFileSync(file,draw(k,k==='osario'?1:i));
 });
}
