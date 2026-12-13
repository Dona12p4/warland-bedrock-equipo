// Approved rigs include the archers' bows and the brute's axe in their atlases.
import fs from 'node:fs';
import path from 'node:path';
import {riftGeometry} from './rift_herald_assets.mjs';

export const waveSources={
  rift_stalker:'revision_01/avanzada/acechador_umbrio',
  rift_archer:'revision_02/tirador_umbrio',
  rift_perch_archer:'revision_02/tirador_del_vacio',
  rift_invoker:'revision_02/invocador_menor',
  rift_brute:'revision_01/rompedores/bruto_de_obsidiana',
  rift_ravager:'revision_01/rompedores/devastador_de_obsidiana'
};

export function buildRiftWaveModels(root,write){
  const source=path.join(root,'../previews/criaturas_oleadas');
  for(const [id,file] of Object.entries(waveSources)){
    const bb=JSON.parse(fs.readFileSync(path.join(source,file+'.bbmodel'),'utf8'));
    const geo=riftGeometry(bb,id,{boundsWidth:4.8,boundsHeight:4,boundsOffset:[0,1.4,0]});
    const bones=geo['minecraft:geometry'][0].bones;
    if(id==='rift_archer'||id==='rift_perch_archer'){
      // In the sheet the two hands and arrow point across the chest. Turn them
      // together toward local forward, keeping the original draw and hood tilt.
      const parent=bones.find(b=>b.name==='arco').parent;
      bones.push({name:'bow_pitch',parent,pivot:[0,22,0]},
        {name:'bow_aim',parent:'bow_pitch',pivot:[0,22,0],rotation:[0,90,0]});
      for(const b of bones)if(['arco','rightArm','leftArm'].includes(b.name))b.parent='bow_aim';
      const bow=bones.find(b=>b.name==='arco');
      const group=bb.groups.find(g=>g.name==='arco');
      const nodes=bb.outliner.flatMap(function expand(n){
        return typeof n==='string'?[]:[n,...n.children.flatMap(expand)];
      });
      const elements=new Map(bb.elements.map(e=>[e.uuid,e.name]));
      const names=nodes.find(n=>n.uuid===group.uuid).children.filter(child=>typeof child==='string').map(child=>elements.get(child));
      if(names.length!==bow.cubes.length)throw Error('El arco necesita sus cubos originales para animar la cuerda.');
      const shaft=[],string=[],limbs=[];
      bow.cubes.forEach((cube,i)=>{
        if(names[i].startsWith('arco__cuerda'))string.push(cube);
        else if(/^arco__(flecha|punta)/.test(names[i]))shaft.push(cube);
        else limbs.push(cube);
      });
      if(string.length!==2||shaft.length!==3)throw Error('Revisar nock y cuerda de '+id);
      bow.cubes=limbs;
      bones.push({name:'nocked_arrow',parent:'arco',pivot:[1,20.9,-7.95],cubes:shaft},
        {name:'bow_string',parent:'arco',pivot:[9.6,20.7,-5.9],cubes:string});
    }
    write('resource_packs/models/entity/'+id+'.geo.json',geo);
    const png=Buffer.from(bb.textures[0].source.split(',')[1],'base64');
    fs.writeFileSync(path.join(root,'resource_packs/textures/entity/warland_venue',id+'.png'),png);
  }
  write('resource_packs/warland_rift_mob_credits.txt',
    'Base models and textures: Mojang bedrock-samples v1.26.70.3.\n'+
    fs.readFileSync(path.join(source,'revision_01/avanzada/LICENCIA_MOJANG.md'),'utf8')+'\n');
}
