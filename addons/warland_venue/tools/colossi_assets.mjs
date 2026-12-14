import {repairCentipedeTracks} from './centipede_tracks.mjs';
import {compactConstantTracks} from './constant_tracks.mjs';
import fs from 'node:fs';
import {addAttackClips, writeAttackParticles} from './colossus_attack_assets.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const C=read(path.join(root,'assets/colossi/config.json'));
export const creatures=[
 {type:'astral_centipede',rev:'05',stem:'ciempies_astral',label:'Ciempiés Astral',en:'Astral Centipede',raw:'centipede_fragment',refined:'tempered_chitin',names:['Fragmento Quitinoso del Desierto','Placa de quitina templada'],english:['Desert Chitin Fragment','Tempered Chitin Plate'],poses:['reposo','marcha','sacudida','ataque','enterrarse','alerta','latigazo','emboscada']},
 {type:'geode_colossus',rev:'08',stem:'coloso_geoda',label:'Coloso de Geoda',en:'Geode Colossus',raw:'colossus_fragment',refined:'vitrified_geode',names:['Fragmento Lítico de Geoda','Pieza de geoda vitrificada'],english:['Geode Stone Fragment','Vitrified Geode Piece'],poses:['idle','walk','shake','stomp','petrify','desplome','desplome_espejo','mortero']},
];
assert.ok(C.minDurationMinutes>=15&&C.maxDurationMinutes<=20&&C.minDurationMinutes<=C.maxDurationMinutes);
assert.ok(C.routeDistanceBlocks>=600&&C.routeDistanceBlocks<=900);
assert.ok([2,3].includes(C.fragmentsPerThresholdMin)&&C.fragmentsPerThresholdMax===3);
assert.ok(C.maxHealth>=20&&C.shortHealth>=20&&C.pvpRadiusBlocks>0&&C.shortSeconds>0&&C.shortDistance>0);
const icon=n=>'warland_meteor_'+n;
export function buildColossi(write){
 const atlas=read(path.join(root,'resource_packs/textures/item_texture.json'));
 const sounds=read(path.join(root,'resource_packs/sounds/sound_definitions.json'));
 write('src/config/Colossi.ts','// Generado desde assets/colossi/config.json.\nexport const COLOSSI = '+JSON.stringify(C,null,2)+' as const;\n');
 const copy=(from,to)=>{const dest=path.join(root,to);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(from,dest);};
 const rigs={};
 writeAttackParticles(root,write);
 for(const [i,c] of creatures.entries()){
  const id='warland_meteor:'+c.type,src=path.join(root,'../models_src/colosos',c.type,'revision_'+c.rev);
  const bb=read(path.join(src,c.stem+'.bbmodel')),geo=read(path.join(src,c.type+'.geo.json'));
  const g=geo['minecraft:geometry'][0],animations=read(path.join(src,c.type+'.animation.json'));
  if(c.type==='astral_centipede')repairCentipedeTracks(bb,animations.animations);
  assert.equal(g.bones.reduce((n,b)=>n+(b.cubes?.length??0),0),bb.elements.length);
  assert.equal(g.bones.length,bb.groups.length);
  assert.deepEqual(Object.keys(animations.animations).sort(),bb.animations.map(a=>a.name).sort());
  assert.deepEqual(Buffer.from(bb.textures[0].source.split(',')[1],'base64'),fs.readFileSync(path.join(src,'material.png')));
  copy(path.join(src,'material.png'),'resource_packs/textures/entity/warland_venue/'+c.type+'.png');
  write('resource_packs/models/entity/'+c.type+'.geo.json',geo);
  const pivot=name=>g.bones.find(b=>b.name===name).pivot;
  const probe=(bone,side,along)=>({bone,side:side/16,along:-along/16});
  const legs=['front_left','front_right','back_left','back_right'];
  const sections=g.bones.filter(b=>b.parent==='root');
  const contacts=i?legs.map(n=>probe(n,pivot(n+'_foot')[0],pivot(n+'_foot')[2])):
    sections.flatMap((b,j)=>{
      const foot=j<13?pivot('pata_'+String(j).padStart(2,'0')+'_der_tarso'):[12,0,b.pivot[2]];
      return [probe(b.name,foot[0],foot[2]),probe(b.name,-foot[0],foot[2])];
    });
  rigs[c.type]=contacts;
  const contactProperties=Object.fromEntries(contacts.map((_,n)=>['warland_venue:contact_'+n,{type:'int',range:[-256,256],default:0,client_sync:true}]));
  write('behavior_packs/entities/'+c.type+'.json',{format_version:'1.21.0','minecraft:entity':{description:{identifier:id,is_spawnable:false,is_summonable:true,properties:{...contactProperties,...Object.fromEntries(['rear','front'].map(side=>['warland_venue:grade_'+side,{type:'int',range:[-100,100],default:0,client_sync:true}])),'warland_venue:pose':{type:'int',range:[0,c.poses.length-1],default:0,client_sync:true},...(i?{'warland_venue:stride_percent':{type:'int',range:[25,300],default:100,client_sync:true}}:{})}},component_groups:{'warland_venue:short_health':{'minecraft:health':{value:C.shortHealth,max:C.shortHealth}}},
   events:{'warland_venue:short':{add:{component_groups:['warland_venue:short_health']}}},components:{
   'minecraft:type_family':{family:['warland_colossus','mob']},'minecraft:health':{value:C.maxHealth,max:C.maxHealth},'minecraft:boss':{name:'entity.'+id+'.name',hud_range:C.pvpRadiusBlocks,should_darken_sky:false},'minecraft:collision_box':{width:i?3.2:2.4,height:i?3.5:1.2},'minecraft:custom_hit_test':{hitboxes:(i?[-2.7,-.4,1.9,3.6]:[-5,-3,-1,1,3,5]).map(z=>({pivot:[0,i?1.85:.72,z],width:i?2.6:2,height:i?3.2:1.45}))},'minecraft:physics':{has_gravity:false,has_collision:false},'minecraft:pushable':{is_pushable:false,is_pushable_by_piston:false},'minecraft:knockback_resistance':{value:1},'minecraft:persistent':{},'minecraft:fire_immune':{},'minecraft:loot':{table:'loot_tables/empty.json'}
  }}});
  const puff=read(path.join(root,'assets/particles/polvo_fractura.json'));
  const effect=puff.particle_effect,comp=effect.components,tag=i?'polvo_coloso':'arena_ciempies';
  effect.description.identifier='warland_venue:'+tag;
  comp['minecraft:emitter_rate_instant'].num_particles=i?4:3;
  comp['minecraft:emitter_shape_sphere'].radius=.25;
  comp['minecraft:particle_lifetime_expression'].max_lifetime=.52;
  comp['minecraft:particle_appearance_billboard'].size=i?[.36,.28]:[.20,.14];
  comp['minecraft:particle_appearance_tinting'].color.gradient=i?
    {'0.0':[.64,.59,.46,.8],'1.0':[.51,.46,.35,0]}:{'0.0':[.91,.73,.43,.82],'1.0':[.74,.53,.31,0]};
  write('resource_packs/particles/'+tag+'.json',puff);
  const prefix='animation.warland_venue.'+c.type+'.',ctrl='controller.animation.warland_venue.'+c.type;
  const soundMap={};
  const reel=path.join(root,'../previews',c.stem,i?'revision_03/coloso_geoda_animaciones.mp4':'revision_02/ciempies_astral.mp4');
  if(i)animations.animations[prefix+'walk'].anim_time_update="q.anim_time + q.delta_time * q.property('warland_venue:stride_percent') / 100.0";
  const stepCues=i?[0,.8,1.6,2.4]:read(path.join(root,'../previews/ciempies_astral/revision_02/estudio.json')).shots[0].cues
   .filter(cue=>cue.time<4.48&&cue.parts.some(p=>p.startsWith('pata_09_'))).map(cue=>cue.time);
  const clips=i?[['walk',10.4,.27,stepCues],['stomp',17.7,1.08,[1.3]]]:
   [['marcha',stepCues[0],.16,stepCues],['ataque',(168+63+98)/30+.71,.69,[.71]],['enterrarse',(168+63+98+54+42)/30,5.1,[0]]];
  for(const [pose,start,length,cues] of clips){
   const n=c.type+'_'+pose,rel='sounds/warland_venue/'+n,dest=path.join(root,'resource_packs',rel+'.ogg');
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   execFileSync('ffmpeg',['-v','error','-nostdin','-y','-ss',String(start),'-i',reel,'-t',String(length),'-vn','-ac','1','-c:a','libvorbis','-q:a','4','-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',dest]);
   sounds.sound_definitions['warland_venue.'+n]={category:'neutral',max_distance:40,sounds:[rel]};
   soundMap[pose]='warland_venue.'+n;animations.animations[prefix+pose].sound_effects=Object.fromEntries(cues.map(t=>[t.toFixed(3),{effect:pose}]));
  }
  addAttackClips(root,write,c.type,g,animations.animations,sounds,soundMap);
  if(c.type==='geode_colossus')compactConstantTracks(animations.animations);
  write('resource_packs/animations/'+c.type+'.animation.json',animations);
  // One 100 ms server step spans several render frames. A 50 ms half-life
  // filters both the root and relative feet equally, preserving their sum.
  const halfLifeSeconds=.05;
  const initialize=['v.ground_ready = 0;'];
  const axes=['x','y','z'];
  const pre=axes.map((axis,index)=>`v.ground_${axis} = q.position(${index});`);
  for(const axis of axes)initialize.push(`v.last_${axis} = 0;`,`v.lag_${axis} = 0;`);
  const continuous=axes.map(axis=>`math.abs(v.ground_${axis} - v.last_${axis}) < 2`).join(' && ');
  pre.push(`v.retain = (v.ground_ready && q.delta_time < 0.25 && ${continuous}) ? math.pow(0.5, q.delta_time / ${halfLifeSeconds}) : 0;`);
  for(const axis of axes){
    // Store a small residual rather than interpolating absolute world coordinates.
    pre.push(`v.lag_${axis} = v.retain * (v.lag_${axis} + (v.last_${axis} - v.ground_${axis}));`,
      `v.last_${axis} = v.ground_${axis};`);
  }
  pre.push('v.ground_ready = 1;');
  const smooth=(variable,property)=>{
    initialize.push(variable+' = 0;');
    pre.push(`v.sample = q.property('warland_venue:${property}');`,
      `${variable} = v.sample + v.retain * (${variable} - v.sample);`);
  };
  const prop=n=>'v.foot_y_'+n;
  contacts.forEach((_,n)=>smooth(prop(n),'contact_'+n));
  // Model -Z is forward. Project the small travel residual onto that axis
  // to ease the advance without sliding the feet sideways through a turn.
  const forward='16 * (v.lag_x * math.sin(q.body_y_rotation) - v.lag_z * math.cos(q.body_y_rotation))';
  const terrainBones={root:{position:[0,'16 * v.lag_y',forward]}};
  if(i){
    // Root pitch already lifts the front hooves. Express only the remaining
    // vertical displacement in the rotated local coordinates of each hip.
    smooth('v.front_grade','grade_front');
    const angle="math.atan(v.front_grade / 100.0)";
    terrainBones.root.rotation=['-'+angle,0,0];
    contacts.forEach(({bone,along},n)=>{
      // Extend from the hip, not by translating its socket out of the torso.
      // The child hoof inherits the reach but keeps its approved thickness.
      const hoof=bone+'_foot',length=pivot(bone)[1]-pivot(hoof)[1];
      assert.ok(length>0);
      const scale='v.leg_scale_'+n;
      pre.push(scale+' = math.clamp(1 - ('+prop(n)+' - '+(16*along)+' * math.sin('+angle+')) / ('+length+' * math.cos('+angle+')), 0.625, 1.375);');
      terrainBones[bone]={scale:[1,scale,1]};
      terrainBones[hoof]={scale:[1,'1 / '+scale,1]};
    });
  }else{
    const middle=j=>'v.surface_y_'+j;
    const local=j=>'v.local_y_'+Math.max(0,Math.min(sections.length-1,j));
    sections.forEach((_,j)=>pre.push(local(j)+' = ('+prop(j*2)+' + '+prop(j*2+1)+') * 0.5;'));
    // Blend along the spine only. The tarsi retain their own ground targets.
    sections.forEach((_,j)=>pre.push(middle(j)+' = ('+local(j-2)+' + 4 * '+local(j-1)+' + 6 * '+local(j)+' + 4 * '+local(j+1)+' + '+local(j+2)+') / 16;'));
    sections.forEach((bone,j)=>{
      const before=Math.max(0,j-1),after=Math.min(sections.length-1,j+1);
      const span=16*(contacts[after*2].along-contacts[before*2].along);
      const angle='v.surface_pitch_'+j;
      pre.push(angle+' = math.clamp(math.atan(('+middle(after)+' - '+middle(before)+') / '+span+'), -38, 38);');
      terrainBones[bone.name]={position:[0,middle(j),0],rotation:['-'+angle,0,0]};
      if(bone.name==='cabeza')return;
      for(const [side,k] of [['der',0],['izq',1]]){
        const leg='pata_'+String(j).padStart(2,'0')+'_'+side;
        const along=16*contacts[j*2+k].along+bone.pivot[2];
        const offset='('+prop(j*2+k)+' - '+middle(j)+' - '+along.toFixed(3)+' * math.sin('+angle+') - '+bone.pivot[1].toFixed(3)+' * (1 - math.cos('+angle+'))) / math.cos('+angle+')';
        // These three joints are siblings in the approved articulated rig.
        for(const [suffix,weight] of [['',.35],['_rodilla',.7],['_tarso',1]]){
          terrainBones[leg+suffix]={position:[0,'('+offset+') * '+weight,0]};
        }
      }
    });
  }
  write('resource_packs/animations/'+c.type+'_terrain.animation.json',{format_version:animations.format_version,animations:{[prefix+'terrain']:{loop:true,blend_weight:"q.property('warland_venue:pose') < "+(i?5:6),bones:terrainBones}}});
  const aliases=Object.fromEntries(c.poses.map(p=>[p,prefix+p]));
  const materials={default:'entity_alphatest'};
  let renderer='controller.render.default';
  if(i){
    renderer='controller.render.warland_venue.geode_colossus';
    materials.charged='entity_emissive_alpha';
    initialize.push('v.mortar_start = -10;');
    write('resource_packs/render_controllers/geode_colossus.json',{format_version:'1.8.0',render_controllers:{
      [renderer]:{geometry:'Geometry.default',textures:['Texture.default'],materials:[{'*':'Material.default'},
        {'crystal_*':"q.property('warland_venue:pose') == 7 && q.life_time - v.mortar_start < 1.52 ? Material.charged : Material.default"}]}
    }});
  }
  write('resource_packs/entity/'+c.type+'.entity.json',{format_version:'1.10.0','minecraft:client_entity':{description:{identifier:id,materials,textures:{default:'textures/entity/warland_venue/'+c.type},geometry:{default:g.description.identifier},animations:{...aliases,motion:ctrl,terrain:prefix+'terrain'},sound_effects:soundMap,scripts:{initialize,pre_animation:pre,animate:['motion','terrain']},render_controllers:[renderer]}}});
  write('resource_packs/animation_controllers/'+c.type+'.json',{format_version:'1.10.0',animation_controllers:{[ctrl]:{initial_state:c.poses[0],states:Object.fromEntries(c.poses.map(p=>[p,{animations:[p],...(p==='mortero'?{on_entry:['v.mortar_start = q.life_time;']}:{}),transitions:c.poses.flatMap((other,k)=>other===p?[]:[{[other]:"q.property('warland_venue:pose') == "+k}])}]))}}});
  for(const [k,n] of [c.raw,c.refined].entries()){
   const key=icon(n),texture='textures/items/'+key;
   const iconFile=k?path.join(root,'../models_src/colosos/minerales_r2',n+'.png'):path.join(src,c.raw+'.png');
   copy(iconFile,'resource_packs/'+texture+'.png');
   atlas.texture_data[key]={textures:texture};
   write('behavior_packs/items/'+n+'.json',{format_version:'1.21.80','minecraft:item':{description:{identifier:'warland_meteor:'+n,menu_category:{category:'items'}},components:{'minecraft:icon':key,'minecraft:display_name':{value:'item.warland_meteor:'+n+'.name'},'minecraft:max_stack_size':64}}});
  }
  // Drop the old one-fragment recipe when rebuilding an existing checkout. Keep legacy item IDs.
  fs.rmSync(path.join(root,'behavior_packs/recipes',c.refined+'_from_smelting.json'),{force:true});
  for(const lang of ['es_ES','es_MX','en_US']){
   const file=path.join(root,'resource_packs/texts',lang+'.lang'),names=lang==='en_US'?c.english:c.names;
   fs.appendFileSync(file,'entity.'+id+'.name='+(lang==='en_US'?c.en:c.label)+'\nitem.warland_meteor:'+c.raw+'.name='+names[0]+'\nitem.warland_meteor:'+c.refined+'.name='+names[1]+'\n');
  }
 }
 write('resource_packs/textures/item_texture.json',atlas);
 write('resource_packs/sounds/sound_definitions.json',sounds);
 write('src/config/ColossusRig.ts','// Puntos de apoyo exportados desde los pivotes de los dos modelos.\nexport const contactRig = '+JSON.stringify(rigs,null,2)+' as const;\n');
}
