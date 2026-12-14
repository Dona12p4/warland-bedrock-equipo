import {clearOutfit} from './armor-clearance.mjs';
import {separateFaces} from './root-faces.mjs';
// Rebuild the original La Cuna voxel models, tiled materials and inventory sprites.
// Node 24+, no input images, downloads or resource dependencies.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateSync, crc32} from 'node:zlib';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const bp='packs/behavior_packs/WARLAND_BP/', rp='packs/resource_packs/WARLAND_Lobby_RP/';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,b)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,b)};
const json=(p,v)=>write(p,JSON.stringify(v,null,2)+'\n');
const compact=(p,v)=>write(p,JSON.stringify(v)+'\n');
const uint=n=>{const u=Buffer.alloc(4);u.writeUInt32BE(n);return u};
function png(p,n,pixel){
 const chunk=(type,data)=>{const b=Buffer.concat([Buffer.from(type),data]);return Buffer.concat([uint(data.length),b,uint(crc32(b))])};
 const raw=[];
 for(let y=0;y<n;y++){raw.push(0);for(let x=0;x<n;x++){
  let hex=pixel(x,y);raw.push(...(hex?[...Buffer.from(hex,'hex'),255]:[0,0,0,0]));
 }}
 write(p,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([uint(n),uint(n),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(Buffer.from(raw))),chunk('IEND',Buffer.alloc(0))]));
}
const P={
 shale:'171924 22242e 2b2d38 323541 3e414b 464956 525462 61616a',
 bark:'160f1b 261923 32202a 432b2a 5c372a 73452d 92613b a77446',
 wood:'251624 39202a 502b28 6a3829 854c2c a66b35 c58b44 eeb25e',
 moss:'102326 183323 224128 38552a 527329 7d982b a6b839 d3d956',
 gold:'9b3006 c34a06 e06a05 f89008 ffb716 ffd444 ffee86 fff7bd',
 fire:'dd5500 f77f00 ff9902 ffaf07 ffce34 ffe865 fff6a8 fffff0',
 bud:'592017 922b11 b74a0a d76808 eb8d0b ffad16 ffd32a fff9ae',
 iron:'100f19 1b1826 252333 302e3d 454052 514d63 736579 887c97'
};
for(let k in P)P[k]=P[k].split(' ');
const clamp=i=>Math.min(7,Math.max(0,i));
let seed=7823;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
function tile(k){
 const stripes=Array.from({length:16},()=>Math.floor(rnd()*5)),stone=Array.from({length:4},()=>Array.from({length:2},()=>Math.floor(rnd()*3)));
 return (x,y)=>{
  const jitter=Math.floor(rnd()*3)-1;
  const row=y>>2,col=(x+row%2*4)%16;
  let v=2+stripes[x]%3+jitter;
  if(k==='shale')v=2+stone[row][col>>3]+(y%4===0?1:y%4===3?-1:0)+(col%8===7?-1:0)+jitter;
  if(k==='moss')v=2+Math.floor(4*rnd())+jitter;
  if(k==='bark'||k==='wood')v=1+stripes[(x+(y>9&&x%3===0?1:0))%16]+(rnd()<.4?jitter:0)+(x%6===0?1:0);
  if(['gold','fire','bud'].includes(k))v=3+(x<3||y<2?2:0)+(x>11?-1:0)+Math.floor((x+2*y)%12/4)-1+jitter;
  return P[k][clamp(v)];
 };
}
const atlas=read(rp+'textures/terrain_texture.json'),sounds=read(rp+'blocks.json');
for(const k in P){const t='textures/blocks/raiz/'+k;png(rp+t+'.png',16,tile(k));atlas.texture_data['wl_raiz_'+k]={textures:t};}
compact(rp+'textures/terrain_texture.json',atlas);
const faces=['north','south','west','east','up','down'];
const model=(id,bones,block)=>({'format_version':block?'1.21.0':'1.12.0','minecraft:geometry':[{description:{identifier:'geometry.warland.'+id,texture_width:block?16:128,texture_height:16,visible_bounds_width:block?2:3,visible_bounds_height:block?2:3,visible_bounds_offset:[0,block?.5:1,0]},bones}]});
function cube(o,s,m,armor=false){
 let uv={};for(let i=0;i<6;i++){
  const w=Math.min(16,Math.ceil(i===2||i===3?s[2]:s[0])),h=Math.min(16,Math.ceil(i>=4?s[2]:s[1]));
  const a=Math.floor((17-w)*rnd()),b=Math.floor((17-h)*rnd());
  uv[faces[i]]={uv:[a+(armor?Object.keys(P).indexOf(m)*16:0),b],uv_size:[w,h],...armor?{}:{material_instance:m}};
 }
 return {origin:o,size:s,uv};
}
const loot=(key,items)=>json(bp+'loot_tables/blocks/'+key+'.json',{pools:items.map(name=>({rolls:1,entries:[{type:'item',name}]}))});
loot('raiz',['minecraft:cobbled_deepslate']);
json(bp+'loot_tables/blocks/ambar.json',{pools:[{rolls:1,entries:['netherite'].map(k=>({type:'item',name:'warland:ambar_ancestral',conditions:[{condition:'match_tool',item:'minecraft:'+k+'_pickaxe'}]}))}]});
const ids=['ambar_en_raiz','raiz_nudosa','raiz_colgante','raiz_lateral'];
for(let i=0;i<ids.length;i++){
 const id=ids[i],C=[],box=(m,x,y,w,h,d,off=0)=>{
  // Each relief has a buried foot, including the small moss and resin tips.
  const depth=+(d+off+C.length*.002).toFixed(3);
  C.push(cube([x-8,y,-8-depth],[w,h,depth+.125],m));
 };
 C.push(cube([-8,0,-8],[16,16,16],'shale'));
 // The dark back strip meets adjacent blocks on a 16-unit grid.
 const stem=(x,y,w,h,d)=>{box('bark',x,y,w,h,d);if(w>=3&&h>=3)box('wood',x+.5,y,1,h,d*.25,d)};
 const leaves=(x,y,d)=>{box('moss',x,y,2,1.5,1,d);box('moss',x+1,y+1,2,1,1,d+.25)};
 if(i===0){
  stem(6,12,5,4,2);stem(4,11,5,3,2.75);stem(2,8,4,5,2);stem(1,5,3,4,2.25);
  stem(2,3,4,3,2);stem(4,2,4,3,2.5);stem(6,0,4,4,2);
  stem(10,10,3,4,1.5);stem(12,6,3,5,2.25);stem(10,3,4,4,2.5);
  box('bark',0,7,3,2,1);box('bark',14,7,2,2,1);
  box('bud',4,4,8,8,2.1);box('gold',5,4.5,6,7,3);box('gold',6,5.5,5.5,7,3.65);
  box('fire',6.25,7.5,4,4,4);box('fire',7,10,2,1.25,4.25);
  box('gold',7,4.25,3,2,4.2);box('fire',7.75,6,2,2,4.45);
  box('wood',3,3,2,4,1.25,2.1);box('wood',4,3.5,3,1.5,1.25,3);
  box('wood',10.75,9,1.5,4,1.5,2.5);box('wood',9,12,3,1.5,1,3);
  leaves(2,13,1);leaves(11,1,1);box('gold',1,10,1,1,1);box('fire',13,5,1,1.5,1,2.5);
 }else if(i===1){
  stem(6,12,4,4,2);stem(5,9,4,5,2.5);stem(4,6,4,5,3);stem(5,4,4,4,2);stem(6,0,4,5,2);
  stem(8,5,4,4,1.75);stem(10,8,3,4,1.5);box('bark',12,11,2,3,1);box('wood',13,14,1,2,.75);
  box('bark',0,7,5,2,1);box('wood',1,8.5,3,1,1);box('bark',11,7,5,2,1);
  box('gold',5.25,7,1,2.5,.5,3);box('bud',7,2,1,2,.6,2);leaves(3,11,1);leaves(10,4,1.25);
 }else if(i===2){
  stem(6,11,4,5,2);stem(7,8,4,4,2.5);box('bark',9,5,2,5,2);box('wood',8,2,1.5,4,1.5);box('wood',7,0,1,3,.75);
  box('bark',4,10,3,2,1.25);box('bark',3,6,2,5,1.5);box('wood',2,5,1,3,1);
  leaves(10,10,1);box('moss',11,8,2,1,1);box('bud',4,5,1,2,1,1);box('fire',4,4,1,1,.75,1);
 }else{
  box('bark',0,7,4,2,1.25);box('bark',2,6,4,2,1.5);box('wood',4,5,4,2,1.7);stem(6,6,4,4,2);
  box('bark',9,8,3,3,1.8);box('wood',11,9,3,2,1.5);box('bark',13,7,3,3,1.25);
  box('bark',5,9,3,3,1.5);box('wood',4,11,2,2,1);box('wood',3,12,1,2,.6);
  box('bark',9,4,2,4,1.6);box('wood',10,2,2,3,1.25);box('bark',11,0,1,3,.65);
  leaves(8,10,1.25);leaves(2,5,1);box('gold',6.5,8.5,1.5,1,.75,2);
 }
 separateFaces(C,true);
 compact(rp+'models/blocks/'+id+'.geo.json',model(id,[{name:'raiz',pivot:[0,8,0],cubes:C}],true));
 const materials={'*':{texture:'wl_raiz_shale',render_method:'opaque'}};
 for(const c of C){const k=c.uv.north.material_instance; materials[k]={texture:'wl_raiz_'+k,render_method:'opaque',...['gold','fire'].includes(k)?{ambient_occlusion:0,face_dimming:false}:{}};}
 const rotations=[[0,0,0],[0,180,0],[0,90,0],[0,-90,0],[-90,0,0]];
 json(bp+'blocks/raiz/'+id+'.json',{format_version:'1.26.0','minecraft:block':{
  description:{identifier:'warland:'+id,states:{'warland:cara':[0,1,2,3,4]}},
  components:{'minecraft:display_name':i?'Pizarra con raíces de La Cuna':'Veta de ámbar ancestral','minecraft:geometry':'geometry.warland.'+id,'minecraft:material_instances':materials,'minecraft:light_dampening':15,'minecraft:light_emission':i?1:9,'minecraft:destructible_by_mining':{seconds_to_destroy:i?3:4},'minecraft:destructible_by_explosion':{explosion_resistance:6},'minecraft:loot':'loot_tables/blocks/'+(i?'raiz':'ambar')+'.json','tag:minecraft:is_pickaxe_item_destructible':{},'tag:minecraft:stone_tier_destructible':{}},
  permutations:rotations.slice(1).map((rotation,i)=>({condition:"q.block_state('warland:cara') == "+(i+1),components:{'minecraft:transformation':{rotation}}}))
 }});
 sounds['warland:'+id]={sound:'deepslate'};
}
import {grottoArt} from './grotto-art.mjs';
const before=seed;
grottoArt({cube,model,json,compact,bp,rp,sounds});
seed=before;
compact(rp+'blocks.json',sounds);
const sprites={};
function sprite(id,rows){
 const path='textures/items/'+id;const colors={x:'241623',d:'4f2516',o:'9b420c',r:'df6805',a:'ffa811',g:'ffda46',w:'fff9c8',l:'bcc644',v:'6e9626',s:'315127',m:'242234',i:'4b4354',b:'704229',h:'a36733'};
 png(rp+path+'.png',16,(x,y)=>colors[rows[y]?.[x]]);sprites[id]={textures:path};
}
sprite('ambar_ancestral',[
'.........xxx....','.......xxgawx...','.....xxgwgaarx..','....xgwagaaorx..','...xgwagadoarx..','...xwgaoadoarx..','..xggodoagdarx..','..xgaadddadorx..','..xwaagdooorx...','..xgaagdrarox...','..xoagdaarox....','..xdodaarox.....','...xoraoox......','...xrooxx.......','....xxx.........']);
function item(id,name,ex){
 json(bp+'items/'+id+'.json',{format_version:'1.26.60','minecraft:item':{description:{identifier:'warland:'+id,menu_category:{category:ex?'equipment':'items'}},components:{'minecraft:display_name':{value:name},'minecraft:icon':{textures:{default:id}},'minecraft:max_stack_size':ex?1:64,...ex}}});
}
item('ambar_ancestral','Ámbar ancestral');
// Human bind pose. Every armor model has a matching slot and an independent atlas.
const pigment=Object.keys(P).map(tile);
png(rp+'textures/models/armor/raiz.png',128,(x,y)=>y<16?pigment[x>>4](x%16,y):null);
const slots=[
 ['capucha','Capucha de Raíz','head','head',3,407,'helmet'],
 ['coraza','Coraza de Raíz','chest','torso',8,592,'chestplate'],
 ['grebas','Grebas de Raíz','legs','legs',6,555,'leggings'],
 ['botas','Botas de Raíz','feet','feet',3,481,'boots']
];
const icons=[
 ['....xxxxxxx.....','..xxvvllvvvxx...','.xvvvlvvvvsbsx..','.xvlsvvsssshbx..','.xvsvaagavssbx..','.xvsaxxxxaavsx..','.xvaxmmmmmxvsx..','.xsxmmmmmmmxbx..','.xbxmmmmmmmxbx..','.xbxmmmmmmmxbx..','.xshxxxxxxxhsx..','..xvvssbssvvx...','...xxxvsvxxx....','......xxx.......'],
 ['..xxx......xxx..','.xvlvx....xvlvx.','xvlvvbxxxxbvvlvx','xvhbbsvvvvsbbhvx','xghbxhvgavhxhhgx','xobxibgwwgbixbox','xxx.xhbaabhi.xxx','....xbhvvhbx....','....xsvbbvsx....','....xvlssvsx....','....xbbbabbx....','....xxbiibxx....','....xvi..ivx....','.....xx..xx.....'],
 ['................','..xxxxxxxxxxxx..','..xhhhbaaabhbx..','..xibbbaabbbix..','..xvssihhissvx..','..xvlvxxxxvlvx..','..xsvvx..xvvsx..','..xhbix..xibhx..','..xgaix..xiagx..','..xhbix..xibhx..','..xibix..xibix..','..xssvx..xvssx..','..xvsix..xisvx..','..xxxxx..xxxxx..'],
 ['................','................','................','................','...xxxx..xxxx...','..xvlvsxxsvlvx..','..xvvssxxssvvx..','..xhbbixxibbhx..','..xagbixxibgax..','.xibbix..xibbix.','xhhibix..xibihhx','xibbbix..xibbbix','xxxxxxx..xxxxxxx']
];
for(let j=0;j<4;j++){
 const [kind,label,slot,enchant,defense,life,layer]=slots[j],id=kind+'_raiz';
 sprite(id,icons[j]);
 item(id,label,{'minecraft:wearable':{slot:'slot.armor.'+slot,protection:defense},'minecraft:durability':{max_durability:life},'minecraft:enchantable':{slot:'armor_'+enchant,value:15}});
 const bones=[];
 function bone(name,pivot){
  const cubes=[];bones.push({name,pivot,cubes});
  return (m,x,y,z,w,h,d)=>{
   const pad=cubes.length*.001;
   cubes.push(cube([x-pad,y-pad,z-pad].map(n=>+n.toFixed(3)),[w,h,d].map(n=>+(n+2*pad).toFixed(3)),m,true));
  };
 }
 if(j===0){
  const b=bone('head',[0,24,0]);
  b('moss',-4.75,31.5,-5.25,9.5,1.5,10);
  b('bark',-4.75,24,3.5,9.5,8,1.5);
  b('moss',-3.5,32.75,-3.75,7,1,7.5);
  b('wood',-3,31,-5.5,6,1,1);b('gold',-.8,30.5,-5.7,1.6,1.8,1);
  b('iron',-4.1,23.8,-4.65,8.2,2.25,1);
  for(const side of [-1,1]){
   b('bark',side*4.42-.64,24,-4.5,1.28,8,9);
   b('moss',side*4.6-.8,26,-4.9,1.6,6,8.5);
   b('wood',side*3.7-.65,25.8,-5.05,1.3,5.5,1);
   b('moss',side*3.1-.6,29.8,-5.35,1.2,1.8,1);
   b('moss',side*5-.7,31.5,0,1.4,2,1.75);
  }
  b('wood',-5.4,33,0,1.25,2.5,1.25);b('moss',-7.1,34.4,0,2.3,1.4,1.6);b('moss',-5,35.2,0,1.25,1.25,1.35);
  b('moss',-4.75,31.9,-3.7,2.2,1.65,2.5);b('wood',-4.6,32.5,-3,1,1.25,4);
  b('gold',-3.8,30.8,-5.5,.9,.9,.9);b('gold',2.9,30.8,-5.5,.9,.9,.9);
 }else if(j===1){
  const b=bone('body',[0,24,0]);
  b('iron',-4.38,12,-2.44,8.76,12,4.88);
  b('moss',-4.6,21.5,-2.92,9.2,2.7,5.84);b('bark',-4.52,13.2,-2.9,9.04,1.8,5.8);
  b('wood',-1.28,13,-3.15,2.56,2.2,1);b('gold',-.65,13.6,-3.4,1.3,1.05,1);
  for(const s of [-1,1]){
   for(let i=0;i<4;i++)b(i%2?'bark':'wood',s*(3.3-.62*i)-1,20-i*1.35,-3.12+i*.08,2,2,1);
   b('moss',s*2.7-1.5,16,2.45,3,6,1.4);b('moss',s*2-1.25,14.5,2.55,2.5,4,1);
  }
  b('wood',-1.95,18.5,-3.4,3.9,4,1.3);b('bud',-1.45,19.1,-3.85,2.9,2.9,1.25);
  b('gold',-.9,18.6,-4,1.8,4,1);b('fire',-.92,19.75,-4.22,1.84,1.7,.75);
  for(const side of [-1,1]){
   const a=bone(side>0?'leftArm':'rightArm',[side*5,22,0]),x=side*6;
   a('iron',x-2.32,12,-2.31,4.64,11.9,4.62);
   a('bark',x-2.55,13,-2.55,5.1,4,5.1);a('wood',x-2.65,16,-2.63,5.3,.8,5.26);
   a('bark',x-2.72,20,-2.85,5.44,4,5.7);a('moss',x-2.82,22,-3,5.64,2.6,6);
   a('moss',x+side*1.9-.9,19.1,-2.1,1.8,3,4.2);a('gold',x-.85,20.3,-3.2,1.7,1.7,1);
   a('moss',x+side*2-.9,21.2,-3.14,1.8,2.7,6.1);
   a('moss',x+side*2.55-.7,19.7,-2.5,1.4,3.5,5);
   a('wood',x-1.45,13.35,-2.69,2.9,.8,1);a('gold',x-.47,13.17,-2.84,.94,1.14,1);
  }
 }else{
  for(const s of [-1,1]){
   const x=s*2,b=bone(s>0?'leftLeg':'rightLeg',[s*1.9,12,0]);
   if(j===2){
    b('iron',x-2.18,4.7,-2.2,4.36,7.65,4.4);b('bark',x-2.3,8.5,-2.36,4.6,3.8,4.72);
    b('moss',x+s*.5-1.85,8.1,-2.68,3.7,3.3,1);b('wood',x-1.66,5.7,-2.57,3.32,2.3,1);
    b('gold',x-.64,6,-2.8,1.28,1.3,1);
   }else{
    b('bark',x-2.24,0,-2.43,4.48,5.3,4.86);b('iron',x-2.26,0,-3.5,4.52,1.8,5.95);
    b('wood',x-2.3,2,-2.64,4.6,1.3,5.28);b('moss',x-2.3,4,-2.58,4.6,1.6,5.16);b('gold',x-.5,2.2,-2.88,1,1,1);
   }
  }
 }
 const rig=model(id,bones,false);rig['minecraft:geometry'][0].description.texture_height=128;
 compact(rp+'models/entity/'+id+'.geo.json',rig);
 json(rp+'attachables/'+id+'.json',{format_version:'1.10.0','minecraft:attachable':{description:{identifier:'warland:'+id,materials:{default:'armor',enchanted:'armor_enchanted'},textures:{default:'textures/models/armor/raiz',enchanted:'textures/misc/enchanted_actor_glint'},geometry:{default:'geometry.warland.'+id},scripts:{parent_setup:'variable.'+layer+'_layer_visible = 0.0;'},render_controllers:['controller.render.armor']}}});
}
json(rp+'textures/item_texture.json',{resource_pack_name:'warland_lobby',texture_name:'atlas.items',texture_data:sprites});
clearOutfit('raiz',true);
