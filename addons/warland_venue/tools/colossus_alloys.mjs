// La mesa reúne las nueve entradas. El alto horno cocina una aleación por lingote.
import fs from 'node:fs';
import path from 'node:path';
const branches=[
 {art:'geoda',raw:'colossus_fragment',catalyst:'amethyst_shard',name:'resonant_geode',es:'Geoda Resonante',en:'Resonant Geode'},
 {art:'quitina',raw:'centipede_fragment',catalyst:'blaze_powder',name:'tempered_chitin',es:'Quitina Templada',en:'Tempered Chitin'},
];
const id=name=>'warland_meteor:'+name;
export const alloyRecipes=branches.flatMap(b=>['raw_'+b.name+'_alloy.json',b.name+'_ingot_from_blasting.json']);
export function writeColossusAlloys(root,write){
 const atlasFile='resource_packs/textures/item_texture.json';
 const atlas=JSON.parse(fs.readFileSync(path.join(root,atlasFile)));
 for(const b of branches){
  const raw='raw_'+b.name+'_alloy',bar=b.name+'_ingot';
  for(const [key,isBar] of [[raw,false],[bar,true]]){
   const icon='warland_meteor_'+key;
   const texture='textures/items/'+icon;
   const source=isBar?path.join(root,'../previews/equipo_colosos/revision_01',b.art,'lingote.png')
    :path.join(root,'../models_src/colosos/minerales_r2',key+'.png');
   fs.copyFileSync(source,path.join(root,'resource_packs',texture+'.png'));
   atlas.texture_data[icon]={textures:texture};
   write('behavior_packs/items/'+key+'.json',{format_version:'1.21.80','minecraft:item':{
    description:{identifier:id(key),menu_category:{category:'items'}},components:{
     'minecraft:icon':icon,'minecraft:display_name':{value:'item.'+id(key)+'.name'},'minecraft:max_stack_size':64}}});
   for(const lang of ['es_ES','es_MX','en_US']){
    const label=lang==='en_US'?b.en+(isBar?' Ingot':' Alloy Blend'):(isBar?'Lingote de ':'Mezcla de ')+b.es;
    fs.appendFileSync(path.join(root,'resource_packs/texts',lang+'.lang'),'item.'+id(key)+'.name='+label+'\n');
   }
  }
  write('behavior_packs/recipes/'+raw+'.json',{format_version:'1.20.10','minecraft:recipe_shaped':{
   description:{identifier:id(raw)},tags:['crafting_table'],pattern:['FFF','FCF','FFF'],
   key:{F:{item:id(b.raw)},C:{item:'minecraft:'+b.catalyst}},unlock:[{item:id(b.raw)}],result:{item:id(raw),count:1}}});
  write('behavior_packs/recipes/'+bar+'_from_blasting.json',{format_version:'1.20.10','minecraft:recipe_furnace':{
   description:{identifier:id(bar+'_from_blasting')},tags:['blast_furnace'],input:id(raw),output:id(bar)}});
 }
 // Helpers for the operator to inspect the approved models without spending a visit quota.
 for(const [name,branch,weapon] of [['geoda','geode','telluric_hammer'],['quitina','chitin','chitin_staff']]){
  const items=[...['helmet','chestplate','leggings','boots'].map(part=>branch+'_'+part),weapon];
  write('behavior_packs/functions/venue/prueba_'+name+'.mcfunction',items.map(item=>'give @s '+id(item)+' 1').join('\n')+'\n');
 }
 write(atlasFile,atlas);
}
