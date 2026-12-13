// Último tramo de la exportación MCP: no reconstruye ni retoca los cubos del .bbmodel.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root=import.meta.dirname;
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const write=(name,value)=>fs.writeFileSync(path.join(root,name),JSON.stringify(value,null,2)+'\n');
const model=read('dagas.bbmodel'),geometry=read('blockbench.geo.json'),animation=read('blockbench.animation.json');
const roots={dagger_right:'main_hand',dagger_left_fp:'main_hand',dagger_left_tp:'off_hand'};
const bones=geometry['minecraft:geometry'][0].bones;
if(model.elements.length!==84||bones.reduce((n,b)=>n+(b.cubes?.length??0),0)!==84)throw Error('Exportación de cubos incompleta.');
for(const [name,slot] of Object.entries(roots)){
  const binding=`q.item_slot_to_bone_name('${slot}')`;
  if(model.groups.find(g=>g.name===name)?.bedrock_binding!==binding||bones.find(b=>b.name===name)?.binding!==binding)throw Error('Binding divergente '+name);
}
Object.assign(geometry['minecraft:geometry'][0].description,{visible_bounds_width:4,visible_bounds_height:4,visible_bounds_offset:[0,1,0]});
write('shadow_daggers.geo.json',geometry);
// Se conserva el format_version del RP previo; las claves exportadas por MCP son idénticas.
animation.format_version='1.10.0';write('shadow_daggers.animation.json',animation);
const attachable=JSON.parse(fs.readFileSync(path.join(root,'../revision_02/shadow_daggers.attachable.json'),'utf8'));
const render=JSON.parse(fs.readFileSync(path.join(root,'../revision_02/shadow_daggers.render_controllers.json'),'utf8'));
const rc=render.render_controllers[attachable['minecraft:attachable'].description.render_controllers[0]];
rc.part_visibility=[{'dagger_left_fp*':'v.venue_daggers_left && c.is_first_person'},{'dagger_left_tp*':'v.venue_daggers_left && !c.is_first_person'}];
write('shadow_daggers.attachable.json',attachable);write('shadow_daggers.render_controllers.json',render);
const sha=name=>createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
const files=['dagas.bbmodel','presentacion.json','filas.json','blockbench.geo.json','blockbench.animation.json','shadow_daggers.geo.json','shadow_daggers.animation.json','shadow_daggers.attachable.json','shadow_daggers.render_controllers.json'];
write('exportacion.json',{
  source_texture:'../revision_01/shadow_daggers.png',texture_sha256:sha('../revision_01/shadow_daggers.png'),
  files:Object.fromEntries(files.map(file=>[file,sha(file)])),
  method:'Blockbench MCP create/edit + export_bedrock_geometry/export_bedrock_animation; adaptación de límites visibles y format_version de animación, sin cambiar primitivas.',
  triangles_visible_upper_bound:672,status:'Modelo y estudio comprobados; encuadre y movimiento en cliente No probado.',
});
