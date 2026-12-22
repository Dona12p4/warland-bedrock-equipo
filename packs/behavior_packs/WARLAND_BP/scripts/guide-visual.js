import {guidePatterns} from './guide-recipes.js';

// Vanilla items are illustration only. Only the actual pack recipes have pages.
const ui='textures/ui/bitacora/',art=ui+'diagram/',mc='minecraft:';
const icons={
 bow:'bow_standby',netherite_spear:'spear/netherite_spear',
 crafting_table:'@bench',furnace:'@furnace',blast_furnace:'@blast_icon',
 book:'book_normal',redstone:'redstone_dust',compass:'compass_item',glass_bottle:'potion_bottle_empty',
 golden_carrot:'carrot_golden',red_dye:'dye_powder_red',green_dye:'dye_powder_green',blue_dye:'dye_powder_blue_new',
 wither_rose:'/flower_wither_rose',sculk_sensor:'#sensor',sculk_shrieker:'#chillador'
};
const vanillaNames={
 netherite_helmet:'Casco de netherita',netherite_chestplate:'Peto de netherita',netherite_leggings:'Grebas de netherita',netherite_boots:'Botas de netherita',
 netherite_axe:'Hacha de netherita',netherite_spear:'Lanza de netherita',stick:'Palo',blaze_rod:'Vara de blaze',bow:'Arco',
 amethyst_shard:'Fragmento de amatista',
 blaze_powder:'Polvo de blaze',
 blue_dye:'Tinte azul',
 bone:'Hueso',
 book:'Libro',
 compass:'Brújula',
 copper_ingot:'Lingote de cobre',
 echo_shard:'Fragmento de eco',
 ender_pearl:'Perla de Ender',
 feather:'Pluma',
 glass_bottle:'Frasco',
 glowstone_dust:'Polvo de piedra luminosa',
 gold_ingot:'Lingote de oro',
 golden_carrot:'Zanahoria dorada',
 green_dye:'Tinte verde',
 gunpowder:'Pólvora',
 iron_ingot:'Lingote de hierro',
 paper:'Papel',
 phantom_membrane:'Membrana de fantasma',
 red_dye:'Tinte rojo',
 redstone:'Polvo de redstone',
 sculk_sensor:'Sensor de sculk',
 sculk_shrieker:'Chillador de sculk',
 string:'Hilo',
 wither_rose:'Rosa de Wither',
 crafting_table:'Mesa de trabajo',
 blast_furnace:'Alto horno',
 furnace:'Horno',
 coal:'Carbón'
};

// Source picture and method. A discovered creature opens its existing entry.
// An undiscovered one stays hidden even when the drop is already public.
const sources={
 plush:['guide:arcade','@hand'],
 'warland:corazon_fragua':['warland:fundidor','@drop'],
 'warland:asta_dorada':['warland:astado','@drop'],
 'warland:espina_marea':['warland:quebramareas','@drop'],
 'warland:ala_nacar':['warland:regente','@drop'],
 'warland:nacar_cuarzo':['/nacar/cuarzo','@hand'],
 'warland:corona_resina':['warland:astado','@drop'],
 'warland:perla_tormenta':['warland:quebramareas','@drop'],
 'warland:resina_lucida':['/gruta/resina','@hand'],
 'warland:fulgor_crudo':['/gruta/fulgurita','@hand'],
 'warland_meteor:fragment':['warland_meteor:core','@meteor_picks'],
 'warland_meteor:primordial_totem':['warland_meteor:gorilla','@drop'],
 'warland_meteor:colossus_fragment':['warland_meteor:geode_colossus','@drop'],
 'warland_meteor:centipede_fragment':['warland_meteor:astral_centipede','@drop'],
 'warland_venue:molt_claw':['warland_venue:coastal_crab','@drop'],
 'warland_meteor:zephyr_feather':['warland_meteor:golden_owl','@drop'],
 'warland:ambar_ancestral':['/raiz/bud','netherite_pickaxe'],
 'warland:brasa_en_bruto':['/veta_brasa','pico_raiz'],
 'warland:geoda_eco':['/veta_eco','pico_brasa'],
 'warland:opalo_corona':['/veta_corona','pico_eco']
};
function pathFor(code){
 if(code==='@meteor_picks')return 'textures/ui/warland_venue/events/meteor_picks';
 return code[0]==='@'?art+code.slice(1):code[0]==='#'?ui+code.slice(1):
  code[0]==='/'?'textures/blocks/'+code.slice(1):'textures/items/'+code;
}
const stationIds={grid:'crafting_table',heat:'furnace',both:'furnace',blast:'blast_furnace'};
// Costs, not workbench recipes. The first row is the base item, the
// second is the alloy, the third is the two powders charged by the smith.
const forge=new Map();
const pieceTypes=['helmet','chestplate','leggings','boots'];
for(const [set,head,unit] of [['raiz','capucha','ambar_ancestral'],['brasa','casco','aleacion_brasa'],['eco','yelmo','aleacion_eco'],['corona','diadema','aleacion_corona']]){
 [head,'coraza','grebas','botas'].forEach((part,i)=>forge.set('warland:'+part+'_'+set,['netherite_'+pieceTypes[i],unit,[1,2,2,1][i]]));
}
for(const [set,unit] of [['astral_light','light_ingot'],['astral_dark','dark_ingot'],['geode','resonant_geode_ingot'],['chitin','tempered_chitin_ingot']]){
 pieceTypes.forEach((part,i)=>forge.set('warland_meteor:'+set+'_'+part,['netherite_'+part,unit,[2,3,2,1][i],1]));
}
for(const [name,base,unit,n,qty=1] of [
 ['astral_spear','netherite_spear','light_ingot',1],['horizon_bow','bow','light_ingot',1],
 ['void_scythe','netherite_axe','dark_ingot',3],['shadow_daggers','stick','dark_ingot',2,2],
 ['telluric_hammer','netherite_axe','resonant_geode_ingot',3],['chitin_staff','blaze_rod','tempered_chitin_ingot',2,2]
])forge.set('warland_meteor:'+name,[base,unit,n,qty]);
export function guideDiagram(id,byId,allowed,asInput=false){
 if(id.startsWith(mc))return;
 const cost=forge.get(id),smith=cost&&(cost[3]?'Herrero Nómada':'Herrería');
 let pattern=guidePatterns[id];const source=asInput&&sources[id];
 if(cost){
  const [base,unit,amount,qty]=cost, slots=Array(9).fill(null);
  slots[1]=mc+base;if(qty===2)slots[0]=mc+base;
  for(let j=0;j<amount;j++)slots[(amount===1?4:3)+j]=(qty?'warland_meteor:':'warland:')+unit;
  if(qty)slots[6]=slots[7]=mc+'blaze_powder';
  pattern=['grid',slots];
 }
 if(!pattern&&!source)return;
 const known=key=>byId.has(key)?allowed(byId.get(key)):key.startsWith(mc)&&!!vanillaNames[key.slice(10)];
 if(!known(id))return;
 const item=key=>{
  const row=byId.get(key),code=key.slice(10);
  return {id:key,name:row?.title||vanillaNames[code],icon:key.startsWith(mc)?pathFor(icons[code]||code):row.icon};
 };
 const [type,inputs,count=1]=pattern||['source',[]];
 const cells=[];
 function add(role,part,view='build'){
  cells.push({...part,role,view});
 }
 const product=item(id);
 add('out',product,'info');
 if(type==='source'){
  const [from,method]=source;
  const pick='warland:'+method;
  if(method.startsWith('pico_')){
   if(known(pick))add('pick',item(pick),'build');
   else add('method',{icon:ui+'locked_help'},'fixed');
  }else add('method',{icon:pathFor(method)},'fixed');
  if(!from.includes(':'))add('origin',{icon:pathFor(from)},'fixed');
  else if(known(from))add('origin',item(from),'info');
  else add('origin',{icon:ui+'locked_help'},'fixed');
 }else{
  const station=mc+stationIds[type];
  add('station',smith?{name:smith,icon:cost[3]?ui+'event_smith_preview_npc':'textures/blocks/smithing_table_front'}:item(station),'fixed');
  if(inputs.some(k=>k&&!known(k)))return;
  if(type==='grid'){
   for(let i=0;i<9;i++){
    const part=inputs[i];
    if(part)add('g'+i,item(part),part.startsWith(mc)?'fixed':'build');
    else add('g'+i,{icon:art+'slot'},'fixed');
   }
  }else{
   add('input',item(inputs[0]),inputs[0].startsWith(mc)?'fixed':'build');
   add('fuel',item(mc+'coal'),'fixed');
   if(type==='both')add('alternate',item(mc+'blast_furnace'),'fixed');
  }
 }
 return {type,count,product,cells,smith};
}

// Markers choose positions in the native factory. They are never painted as
// captions. The first form action is always the back arrow, even on an empty trail.
export function diagramForm(diagram,base,byId){
 const v=diagram,rows=[{text:'Volver',icon:ui+'back',page:base,guideBack:true,slot:'back'}];
 for(const c of v.cells){
  const r=byId.get(c.id),row={text:c.name||c.role,icon:c.icon,slot:c.role};
  if(c.view==='fixed'){row.empty=true;if(/^(origin|input|g[0-8])$/.test(c.role))row.slot+='_static'}
  else{
   row.guideJump=true;
   row.page=base.slice(0,base.lastIndexOf('/'))+'/'+(r?.chapter??2)+'/'+c.id+'/'+c.view;
  }
  rows.push(row);
 }
 return {title:v.smith||v.product.name,body:v.type+(v.count>1?v.count:''),detail:true,guide:true,recipe:true,rows};
}
