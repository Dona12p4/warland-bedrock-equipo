import {guidePatterns} from './guide-recipes.js';

// Vanilla items are illustration only. Only the actual pack recipes have pages.
const ui='textures/ui/bitacora/',art=ui+'diagram/',mc='minecraft:';
const icons={
 crafting_table:'@bench',furnace:'@furnace',blast_furnace:'@blast_icon',
 book:'book_normal',redstone:'redstone_dust',compass:'compass_item',glass_bottle:'potion_bottle_empty',
 golden_carrot:'carrot_golden',red_dye:'dye_powder_red',green_dye:'dye_powder_green',blue_dye:'dye_powder_blue_new',
 wither_rose:'/flower_wither_rose',sculk_sensor:'#sensor',sculk_shrieker:'#chillador'
};
const vanillaNames={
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
 'warland_meteor:fragment':['warland_meteor:core','diamond_pickaxe'],
 'warland_meteor:colossus_fragment':['warland_meteor:geode_colossus','@drop'],
 'warland_meteor:centipede_fragment':['warland_meteor:astral_centipede','@drop'],
 'warland_venue:molt_claw':['warland_venue:coastal_crab','@drop'],
 'warland_meteor:zephyr_feather':['warland_meteor:golden_owl','@drop'],
 'warland:brasa_en_bruto':['/veta_brasa','netherite_pickaxe'],
 'warland:geoda_eco':['/veta_eco','netherite_pickaxe'],
 'warland:opalo_corona':['/veta_corona','netherite_pickaxe']
};
function pathFor(code){
 return code[0]==='@'?art+code.slice(1):code[0]==='#'?ui+code.slice(1):
  code[0]==='/'?'textures/blocks/'+code.slice(1):'textures/items/'+code;
}
const stationIds={grid:'crafting_table',heat:'furnace',both:'furnace',blast:'blast_furnace'};
export function guideDiagram(id,byId,allowed,asInput=false){
 if(id.startsWith(mc))return;
 const pattern=guidePatterns[id],source=asInput&&sources[id];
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
  add('method',{icon:pathFor(method)},'fixed');
  if(!from.includes(':'))add('origin',{icon:pathFor(from)},'fixed');
  else if(known(from))add('origin',item(from),'info');
  else add('origin',{icon:ui+'locked_help'},'fixed');
 }else{
  const station=mc+stationIds[type];
  add('station',item(station),'fixed');
  if(inputs.some(k=>k&&!known(k)))return;
  if(type==='grid'){
   for(let i=0;i<9;i++){
    const part=inputs[i];
    if(part)add('g'+i,item(part),part.startsWith(mc)?'fixed':'build');
    else add('blank',{icon:art+'slot'},'fixed');
   }
  }else{
   add('input',item(inputs[0]),inputs[0].startsWith(mc)?'fixed':'build');
   add('fuel',item(mc+'coal'),'fixed');
   if(type==='both')add('alternate',item(mc+'blast_furnace'),'fixed');
  }
 }
 return {type,count,product,cells};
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
 return {title:v.product.name,body:v.type+(v.count>1?v.count:''),detail:true,guide:true,recipe:true,rows};
}
