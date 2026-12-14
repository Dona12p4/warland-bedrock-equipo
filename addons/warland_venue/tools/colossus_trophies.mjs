import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const names={
  geode_colossus:['Coloso de Geoda','Geode Colossus'],astral_centipede:['Ciempiés Astral','Astral Centipede'],
  golden_owl:['Búho Áureo del Páramo','Golden Owl'],coastal_crab:['Crustáceo costero','Coastal Crab'],gorilla:['Gorila de la selva','Jungle Gorilla'],
};
export function buildTrophies(root,write){
  const src=path.resolve(root,'../previews/colosos_errantes/trofeos_03/assets');
  const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
  const rp='resource_packs/',bp='behavior_packs/',index=read(path.join(src,'index.json'));
  const terrain=read(path.join(root,rp+'textures/terrain_texture.json')),blocks=read(path.join(root,rp+'blocks.json'));
  const copy=(file,rel)=>{
    const out=path.join(root,rp,rel);fs.mkdirSync(path.dirname(out),{recursive:true});fs.copyFileSync(path.join(src,file),out);
  };
  for(const kind of Object.keys(names)){
    const entry=index[kind],stem='trophy_'+kind,id='warland_venue:'+stem;
    const {geometry,model,texture,icon,selection_box,material_instances}=entry;
    const shape=read(path.join(src,model));
    assert.equal(shape['minecraft:geometry'][0].description.identifier,geometry);
    const tile=material_instances['*'].texture;
    terrain.texture_data[tile]={textures:'textures/blocks/'+stem};
    blocks[id]={sound:'stone'};
    copy(texture,'textures/blocks/'+stem+'.png');
    copy(icon,'textures/ui/warland_venue/'+stem+'.png');
    write(rp+'models/blocks/'+model,shape);
    const loot='loot_tables/blocks/'+stem+'.json';
    write(bp+loot,{pools:[{rolls:1,entries:[{type:'item',name:id,weight:1}]}]});
    write(bp+'blocks/'+stem+'.json',{format_version:'1.26.20','minecraft:block':{
      description:{identifier:id,traits:{'minecraft:placement_direction':{
        enabled_states:['minecraft:cardinal_direction'],y_rotation_offset:180}}},
      components:{
        'minecraft:geometry':geometry,'minecraft:material_instances':material_instances,
        'minecraft:selection_box':selection_box,'minecraft:collision_box':{origin:[-7,0,-7],size:[14,3,14]},
        'minecraft:destructible_by_mining':{seconds_to_destroy:.65},'minecraft:destructible_by_explosion':false,
        'minecraft:light_dampening':0,'minecraft:loot':loot,
      },
      permutations:[['east',-90],['south',180],['west',90]].map(([dir,y])=>({
        condition:"q.block_state('minecraft:cardinal_direction') == '"+dir+"'",
        components:{'minecraft:transformation':{rotation:[0,y,0]}},
      })),
    }});
  }
  write(rp+'textures/terrain_texture.json',terrain);write(rp+'blocks.json',blocks);
  for(const lang of ['en_US','es_ES','es_MX']){
    const file=rp+'texts/'+lang+'.lang',en=lang==='en_US';
    const lines=fs.readFileSync(path.join(root,file),'utf8').trimEnd().split('\n').filter(l=>!l.startsWith('tile.warland_venue:trophy_'));
    for(const [kind,labels] of Object.entries(names))lines.push('tile.warland_venue:trophy_'+kind+'.name='+(en?labels[1]+' Trophy':'Trofeo de '+labels[0]));
    write(file,lines.join('\n')+'\n');
  }
}
