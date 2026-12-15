// Original Bedrock ingots, metal blocks and trophies for the existing armour sets.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateSync,crc32} from 'node:zlib';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'));
const bp='packs/behavior_packs/WARLAND_Dark_BP/',rp='packs/resource_packs/WARLAND_Dark_RP/';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,b)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,b)};
const json=(p,o)=>write(p,JSON.stringify(o,null,2)+'\n');
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b};
function tile(file,rows,colors){
 if(rows.length!==16||rows.some(r=>r.length!==16))throw Error('sprite '+file+' '+rows.map(r=>r.length));
 const data=[];
 for(const row of rows){
  data.push(0);
  for(const q of row)data.push(...(q==='.'?[0,0,0,0]:[...Buffer.from(colors[Number(q)],'hex'),255]));
 }
 const chunk=(type,p)=>{const bytes=Buffer.concat([Buffer.from(type),p]);return Buffer.concat([u32(p.length),bytes,u32(crc32(bytes))])};
 write(rp+'textures/'+file+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(16),u32(16),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(Buffer.from(data))),chunk('IEND',Buffer.alloc(0))]));
}
const defs=[
 ['brasa','brasa_en_bruto','brasa','Brasa','corazon_fragua','Corazón de fragua','Brasa viva','311223 592221 9e401d d36621 f8982c ffd15b fff0b1 fffbe0'],
 ['eco','fulgor_crudo','fulgor','Fulgor','espina_marea','Espina de marea','Eco de tormenta','091a39 132952 1c4d76 10769a 15aec0 36e7e2 a4fff7 efffff'],
 ['corona','nacar_cuarzo','nacar','Nácar','ala_nacar','Ala de nácar','Corona nacarada','201333 412755 624575 9875ae c397cf d0bae9 f7e2fc ffffff']
];
const ingot=[
'................','................','................','........000000..','......006776650.',
'....006765554430','..00676554443320','.066655444332210','0656555433222110','055544332211100.',
'0344322211100...','02221111100.....','011111100.......','.000000.........','................','................'];
const seal=[
'................','...........000..','.........006750.','.......00677530.','.....006555430..',
'...006551114440.','.00655417612320.','065554167612210.','075441671412210.','05443161122210..',
'0343222221100...','02225431100.....','.01131100.......','..00000.........','................','................'];
const block=[
'1222222222222220','2677666656666651','2711111111111131','2615555444444131',
'2615654444444131','2615444333444131','2615443535344131','2514435757533131',
'2614434757433131','2614433434333131','2614443333333131','2514433333333131',
'2514333333332131','2411111111111131','2333333333333321','0111111111111110'];
const trophies=[
['.............00.','........00..0650','.......065006530','....00.06406530.','...06500666530..','...0650054430...',
'.00.06506520....','06400666530.00..','065006543000650.','.0650642266530..','..06565544300...','...05443300.....','...065320.......','..067530........','..03420.........','...000..........'],
['.............00.','............0650','..........006530','.........065430.','........065430..','....00.0654430..',
'....050675300...','...05467530.....','..05677530000...','.056765554430...','.06765433000....','06544300........','054320..........','03320...........','020.............','00..............'],
['................','..........00000.','.......000667750','.....00677654320','....06765433430.','...06754323430..',
'..067534443440..','.0674356534430..','.064357654430...','.05345654430....','.04334333300....','05334333550.....','0443235540......','032023330.......','00..0000........','................']
];
const items=read(rp+'textures/item_texture.json'),terrain=read(rp+'textures/terrain_texture.json'),blocks=read(rp+'blocks.json');
const w=k=>'warland:'+k;
function item(id,title,rows,colors){
 const key='wl_'+id;
 items.texture_data[key]={textures:'textures/items/'+id};
 tile('items/'+id,rows,colors);
 json(bp+'items/'+id+'.json',{format_version:'1.26.60','minecraft:item':{description:{identifier:w(id),menu_category:{category:'items'}},components:{'minecraft:display_name':{value:title},'minecraft:icon':{textures:{default:key}},'minecraft:max_stack_size':64}}});
}
function grid(id,outer,center,count){
 json(bp+'recipes/'+id+'.json',{format_version:'1.21.0','minecraft:recipe_shaped':{description:{identifier:w('forjar_'+id)},tags:['crafting_table'],unlock:[{item:w(center||outer)}],pattern:['BBB',center?'BCB':'BBB','BBB'],key:{B:{item:w(outer)},...center&&{C:{item:w(center)}}},result:{item:w(id),count}}});
}
for(const [i,[set,raw,metal,title,drop,label,alloy,hex]] of defs.entries()){
 const colors=hex.split(' '),unit='lingote_'+metal,id='bloque_'+metal+'_refinado',out='aleacion_'+set,key='wl_'+id;
 if(i===0){
  item('asta_dorada','Asta dorada',trophies[0],colors);
  item('remache_asta','Remache de asta',[
   '................','................','.......000......','.....0066500....','...0067555530...','..06775553320...',
   '..0555533220....','..033332210.....','...0016510......','.....06410......','.....05410......','.....04310......',
   '......020.......','......00........','................','................'],colors);
  json(bp+'recipes/remache_asta.json',{format_version:'1.21.0','minecraft:recipe_shaped':{
    description:{identifier:w('remache_asta')},tags:['crafting_table'],unlock:[{item:w('asta_dorada')}],
    pattern:[' R ','RAR',' R '],key:{R:{item:w('resina_lucida')},A:{item:w('asta_dorada')}},result:{item:w('remache_asta'),count:3}
  }});
  item(drop,label,[
   '.......00.......','......0640......','...0..0630..0...','..050055430050..','..056655433530..','..046772554430..',
   '.04567111254220.','.04561066113220.','.02351076511320.','..023116541210..','..012310113210..','...0124333210...',
   '....01122210....','.....001100.....','.......00.......','................'],colors);
 }else item(drop,label,trophies[i],colors);
 if(i!==0)item(unit,'Lingote de '+title,ingot,colors);
 item(out,'Lingote de '+alloy,seal,colors);
 tile('blocks/forja/'+id,block,colors);terrain.texture_data[key]={textures:'textures/blocks/forja/'+id};
 blocks[w(id)]={sound:'metal'};
 json(bp+'blocks/'+id+'.json',{format_version:'1.26.0','minecraft:block':{description:{identifier:w(id),menu_category:{category:'construction'}},components:{
  'minecraft:display_name':'Bloque de '+title+(i===0?' fundida':' fundido'),
  'minecraft:geometry':'minecraft:geometry.full_block','minecraft:material_instances':{'*':{texture:key,render_method:'opaque'}},
  'minecraft:destructible_by_mining':{seconds_to_destroy:2},'minecraft:destructible_by_explosion':{explosion_resistance:6},
  'minecraft:loot':'loot_tables/blocks/'+id+'.json'}}});
 json(bp+'loot_tables/blocks/'+id+'.json',{pools:[{rolls:1,entries:[{type:'item',name:w(id)}]}]});
 if(i!==0)json(bp+'recipes/'+unit+'.json',{format_version:'1.20.10','minecraft:recipe_furnace':{description:{identifier:w('fundir_'+metal)},tags:['furnace','blast_furnace'],input:w(raw),output:w(unit)}});
 grid(id,unit,null,1);grid(out,id,drop,6);
}
json(rp+'textures/item_texture.json',items);json(rp+'textures/terrain_texture.json',terrain);json(rp+'blocks.json',blocks);
