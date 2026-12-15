import {buildDuels} from "./duel_assets.mjs";
import {trialTarget} from "./trial_hitboxes.mjs";
import {buildTrophies} from './colossus_trophies.mjs';
import {buildColossusScore} from './colossus_score.mjs';
import {buildGorillaTelegraphs} from './gorilla_telegraph_assets.mjs';
import {buildGorilla} from './gorilla_assets.mjs';
import {buildZephyr} from "./zephyr_assets.mjs";
import {hookReach,hookTiming} from '../src/equipment/MoltHook.ts';
import {buildCoastalAssets} from './coastal_assets.mjs';
import {buildRiftWaveModels} from './rift_wave_assets.mjs';
import {buildRiftHerald} from "./rift_herald_assets.mjs";
import {buildColossusGear} from "./colossus_gear_assets.mjs";
import {writeColossusAlloys} from './colossus_alloys.mjs';
import {buildColossi} from "./colossi_assets.mjs";
import fs from 'node:fs';
import {writeSmithPreviewAssets} from './herrero_assets.mjs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {generateSurfaceAssets,SURFACE_STATES,READABLE_STATE,BLOCK_MATERIAL_LIGHTING} from './meteor_surface.mjs';
import {writeHorizonBowAssets,HORIZON_ATLAS,HORIZON_TEXTS} from './horizon_bow_assets.mjs';
import {writeDaggersAssets,DAGGERS_ATLAS,DAGGERS_TEXTS} from './daggers_assets.mjs';
import {writeEventStarAssets} from './event_star_assets.mjs';
import {writeEquipmentAssets,EQUIPMENT_ATLAS_ENTRIES,EQUIPMENT_TEXTS} from './equipment_assets.mjs';
import {ASTRAL_CATALOG,ASTRAL_ITEMS,ASTRAL_RECIPES,ASTRAL_ATLAS_ENTRIES,ASTRAL_TEXTS} from './astral_progression.mjs';
const root=path.resolve(import.meta.dirname,'..'),source=path.resolve(root,'../models_src/meteorito');
const art='revisiones/revision_11'; // Roca R9 y grietas R11 solicitadas; geometría y animaciones R3 conservadas.
const readableArt=art; // Corteza de bloques sin falsas señales de mineral.
const legacyArt='revisiones/revision_04'; // Material default para bloques antiguos; partículas de respaldo R4.
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')),version=pkg.version.split('.').map(Number);
// Leer la constante fuente: assets se generan ANTES de tsc, por lo que el
// compilado anterior no puede suministrar un contrato nuevo de forma fiable.
const anchorLiteral=fs.readFileSync(path.join(root,'src/config/PresentationV3.ts'),'utf8').match(/export const LIGHT_ANCHOR_Y\s*=\s*(\d+)\s*;/);
if(!anchorLiteral)throw Error('Falta LIGHT_ANCHOR_Y literal en PresentationV3.ts');
const lightAnchorY=Number(anchorLiteral[1]);
if(lightAnchorY<=9||lightAnchorY>=12)throw Error('El anclaje debe quedar fuera del cuerpo y bajo el margen mundial');
const write=(p,data)=>{p=path.join(root,p);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof data==='string'?data:JSON.stringify(data,null,2)+'\n');};
const writeTrial=(p,data)=>write(p,trialTarget(p,data));
const copy=(src,dst)=>{dst=path.join(root,dst);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(path.join(source,src),dst);};
write('src/config/Version.ts',`// Generado desde package.json por tools/assets.mjs.\nexport const VERSION = ${JSON.stringify(pkg.version)};\n`);
// UUID constantes de este addon; las versiones no cambian la identidad de sus packs.
const ids={bp:'4c4eb426-3f3f-4c6c-a92b-d94710768b03',bpData:'54012c66-a49a-4474-bcbd-4ef42b1a4dc3',script:'ac7a4c8e-0b8b-4ab6-8b16-68f5a5ae9927',rp:'7f6687b1-c9cd-48c5-a0bb-4ce89992d6c5',rpData:'2c3c886a-a6d4-4b9e-9e01-c130572e2d4b'};
write('behavior_packs/manifest.json',{format_version:2,header:{name:`Warland Venue ${pkg.version} · laboratorio`,description:'Impacto Astral · paquete independiente · pendiente de pruebas',uuid:ids.bp,version,min_engine_version:[1,26,70]},modules:[{type:'data',uuid:ids.bpData,version},{type:'script',language:'javascript',uuid:ids.script,version,entry:'scripts/main.js'}],dependencies:[{uuid:ids.rp,version},{module_name:'@minecraft/server',version:pkg.devDependencies['@minecraft/server']},{module_name:'@minecraft/server-ui',version:'2.0.0'}]});
write('resource_packs/manifest.json',{format_version:2,header:{name:`Warland Venue ${pkg.version} · recursos`,description:'Meteorito astral · materiales R11 · aspecto en juego por validar',uuid:ids.rp,version,min_engine_version:[1,26,70]},modules:[{type:'resources',uuid:ids.rpData,version}]});
for(const pack of ['behavior_packs','resource_packs'])copy('textures/blocks/core.png',pack+'/pack_icon.png');
copy(art+'/materiales/core.png','resource_packs/textures/blocks/warland_meteor_core.png');
copy(art+'/materiales/rock.png','resource_packs/textures/blocks/warland_meteor_rock.png');
copy(art+'/materiales/fragment.png','resource_packs/textures/items/warland_meteor_fragment.png');
copy(art+'/materiales/meteorito_astral.png','resource_packs/textures/entity/warland_meteor/meteorito_astral.png');
copy(readableArt+'/materiales/meteorito_corteza.png','resource_packs/textures/blocks/warland_meteor_readable_rock.png');
copy('exports/meteorito_astral.geo.json','resource_packs/models/entity/meteorito_astral.geo.json');
copy('exports/meteorito_astral.animation.json','resource_packs/animations/meteorito_astral.animation.json');
execFileSync(process.execPath,[path.join(root,'tools/generate_contact_geometry.mjs')],{stdio:'inherit'});
// Voxelización por centro de celda: fuente aprobada, sin editarla.
const exported=JSON.parse(fs.readFileSync(path.join(source,'exports/meteorito_astral.geo.json'),'utf8'));
const cubes=exported['minecraft:geometry'][0].bones.flatMap(b=>(b.cubes??[]).map(c=>({from:c.origin,to:c.origin.map((v,i)=>v+c.size[i])}))); const voxels=[];
for(let x=-5;x<=4;x++)for(let y=0;y<9;y++)for(let z=-5;z<=4;z++){
  const p=[(x+.5)*16,(y+.5)*16,(z+.5)*16];
  if(cubes.some(c=>p.every((v,i)=>v>=c.from[i]&&v<c.to[i])))voxels.push({x,y:y-6,z});
}
const surfaces=generateSurfaceAssets(voxels,fs.readFileSync(path.join(source,art,'materiales/meteorito_astral.png')),fs.readFileSync(path.join(source,readableArt,'materiales/meteorito_corteza.png')));
write('src/events/meteor/SurfaceData.ts',surfaces.data);
write('resource_packs/models/blocks/meteor_surface.geo.json',surfaces.geometry);
write('resource_packs/block_culling/meteor_surface.json',surfaces.culling);
write('surface_sources.json',surfaces.metadata);
for(const name of fs.readdirSync(path.join(source,'exports/particles')))copy('exports/particles/'+name,'resource_packs/particles/'+name);
for(const name of fs.readdirSync(path.join(source,'exports/textures/particle')))copy('exports/textures/particle/'+name,'resource_packs/textures/particle/'+name);
write('resource_packs/textures/terrain_texture.json',{resource_pack_name:'warland_venue',texture_name:'atlas.terrain',padding:8,num_mip_levels:4,texture_data:{warland_venue_rift_current:{textures:'textures/blocks/warland_venue_rift_current'},warland_meteor_rock:{textures:'textures/blocks/warland_meteor_rock'},warland_meteor_core:{textures:'textures/blocks/warland_meteor_core'},warland_meteor_surface:{textures:'textures/entity/warland_meteor/meteorito_astral'},warland_meteor_readable_rock:{textures:'textures/blocks/warland_meteor_readable_rock'}}});
write('resource_packs/textures/item_texture.json',{resource_pack_name:'warland_venue',texture_name:'atlas.items',texture_data:{warland_venue_bestiario:{textures:'textures/items/warland_venue_bestiario'},warland_venue_agenda:{textures:'textures/ui/warland_venue/agenda/book'},warland_meteor_astral_repair_core:{textures:'textures/items/warland_meteor_astral_repair_core'},warland_meteor_fragment:{textures:'textures/items/warland_meteor_fragment'},...ASTRAL_ATLAS_ENTRIES,...EQUIPMENT_ATLAS_ENTRIES,...HORIZON_ATLAS,...DAGGERS_ATLAS}});
writeHorizonBowAssets({write,copy});
writeDaggersAssets({write,copy});
writeEventStarAssets();
writeSmithPreviewAssets({write});
writeEquipmentAssets({write,copy,remove:p=>fs.rmSync(path.join(root,p),{force:true})});
for(const item of ASTRAL_CATALOG)copy(`../items/astral/${item.name}.png`,`resource_packs/${item.texture}.png`);
for(const [name,data] of Object.entries(ASTRAL_ITEMS))write(`behavior_packs/items/${name}`,data);
for(const [name,data] of Object.entries(ASTRAL_RECIPES))write(`behavior_packs/recipes/${name}`,data);
write('resource_packs/blocks.json',{format_version:[1,1,0],'warland_meteor:rock':{sound:'stone'},'warland_meteor:core':{sound:'amethyst_block'}});
const langs='tile.warland_meteor:rock.name=Corteza quemada\ntile.warland_meteor:core.name=Núcleo astral\nitem.warland_meteor:fragment.name=Fragmento astral\nentity.warland_meteor:falling_meteor.name=Meteorito astral\nentity.warland_meteor:falling_meteor_v2.name=Meteorito astral\n';
write('resource_packs/texts/languages.json',['es_ES','es_MX','en_US']);
function hookBookText(lang){
  const en=lang==='en_US',cycle=rank=>(hookTiming(rank).end/20).toString().replace('.',en?'.':',');
  const reach=en?`Molt Grapple · Range: ${hookReach(1)} blocks at I, ${hookReach(2)} at II.`:`Gancho de muda · Alcance de ${hookReach(1)} bloques en I y ${hookReach(2)} en II.`;
  const reel=en?`Molt Grapple · Faster pull. Recast after ${cycle(1)} s at I or ${cycle(2)} s at II.`:`Gancho de muda · Recoge más rápido. Nuevo lanzamiento a los ${cycle(1)} s en I y ${cycle(2)} s en II.`;
  return 'warland_venue.book.hook_reach='+reach+'\nwarland_venue.book.hook_reel='+reel+'\n';
}
for(const lang of ['es_ES','es_MX','en_US'])write(`resource_packs/texts/${lang}.lang`,'item.warland_meteor:astral_repair_core.name='+(lang==='en_US'?'Astral Repair Core':'Núcleo de Reparación Astral')+ '\n'+hookBookText(lang)+langs+ASTRAL_TEXTS[lang]+EQUIPMENT_TEXTS[lang]+HORIZON_TEXTS[lang]+DAGGERS_TEXTS[lang]+'\nitem.warland_venue:agenda.name='+(lang==='en_US'?'Warland Event Journal':'Agenda de Warland')+'\nitem.warland_venue:bestiario.name='+(lang==='en_US'?'Warland Bestiary':'Bestiario de Warland')+'\n');
write('behavior_packs/loot_tables/empty.json',{pools:[]});
for(const name of ['rock','core']) {
  write(`behavior_packs/loot_tables/${name}.json`,{pools:[{rolls:1,entries:[{type:'item',name:`warland_meteor:${name==='core'?'fragment':'rock'}`,weight:1}]}]});
  const components={
    'minecraft:geometry':'minecraft:geometry.full_block',
    'minecraft:material_instances':{'*':{texture:`warland_meteor_${name}`,render_method:'opaque',...BLOCK_MATERIAL_LIGHTING}},
    'minecraft:destructible_by_mining':{seconds_to_destroy:name==='core'?4:3},
    'minecraft:destructible_by_explosion':false,
    'minecraft:movable':{movement_type:'immovable'},
    'minecraft:loot':`loot_tables/${name}.json`,
    'minecraft:light_dampening':15,
  };
  components['minecraft:light_emission']=0; // Brillo de material sin iluminar el entorno.
  write(`behavior_packs/blocks/${name}.json`,{format_version:'1.26.20','minecraft:block':{
    description:{identifier:`warland_meteor:${name}`,menu_category:{category:'construction'},states:{'warland_meteor:slot':[0,1],...(name==='core'?{'warland_meteor:open':[false,true]}:{}),...SURFACE_STATES,[READABLE_STATE]:[false,true]}},
    components,permutations:[...surfaces.permutations[name],...(name==='core'?[{condition:"!q.block_state('warland_meteor:open')",components:{'minecraft:destructible_by_mining':false,'minecraft:loot':'loot_tables/empty.json'}}]:[])]
  }});
}
write('behavior_packs/items/fragment.json',{format_version:'1.21.80','minecraft:item':{description:{identifier:'warland_meteor:fragment',menu_category:{category:'items'}},components:{'minecraft:icon':'warland_meteor_fragment','minecraft:display_name':{value:'item.warland_meteor:fragment.name'},'minecraft:max_stack_size':64}}});
write('behavior_packs/entities/falling_meteor.json',{format_version:'1.21.0','minecraft:entity':{description:{identifier:'warland_meteor:falling_meteor',is_spawnable:false,is_summonable:true,is_experimental:false},components:{'minecraft:type_family':{family:['warland_meteor_visual']},'minecraft:physics':{has_gravity:false,has_collision:false},'minecraft:collision_box':{width:0,height:0},'minecraft:pushable':{is_pushable:false,is_pushable_by_piston:false},'minecraft:health':{value:1,max:1},'minecraft:damage_sensor':{triggers:[{cause:'all',deals_damage:false}]},'minecraft:persistent':{}}}});
const particle_effects=Object.fromEntries(fs.readdirSync(path.join(source,'exports/particles')).map(n=>[n.replace('.json',''),'warland_meteor:'+n.replace('.json','')]));
write('resource_packs/entity/falling_meteor.entity.json',{format_version:'1.10.0','minecraft:client_entity':{description:{identifier:'warland_meteor:falling_meteor',materials:{default:'entity_alphatest',glow:'entity_emissive_alpha'},textures:{default:'textures/entity/warland_meteor/meteorito_astral'},geometry:{default:'geometry.warland_meteor.meteorito_astral'},animations:{fall:'animation.warland_meteor.caida'},scripts:{animate:['fall']},particle_effects,render_controllers:['controller.render.warland_meteor']}}});
// V2 conserva la fuente R3; traslado físico en servidor y pose corporal sincronizada.
const animation=JSON.parse(fs.readFileSync(path.join(source,'exports/meteorito_astral.animation.json'),'utf8')).animations['animation.warland_meteor.caida'];
const trajectory=Object.entries(animation.bones.raiz.position).map(([time,p])=>({tick:Number(time)*20,p:{x:Number(p[0])/16,y:Number(p[1])/16,z:Number(p[2])/16}})).sort((a,b)=>a.tick-b.tick);
write('src/events/meteor/TrajectoryData.ts','// Generado desde raíz R3: unidades /16. No editar a mano.\nexport const ROOT_FRAMES = '+JSON.stringify(trajectory)+' as const;\n');
const body=structuredClone(animation);
delete body.bones.raiz.position;
// La raíz física de nuevos actores se eleva para no quedar dentro de su propia
// masa opaca. Compensación del padre, fuera del giro/escala de cuerpo: misma pose
// visible y mismo corredor. Propiedad 0 conserva la presentación anterior.
body.bones.raiz.position=[0,"-16.0 * q.property('warland_venue:light_anchor_y')",0];
delete body.particle_effects; // Estela e impacto tienen un único emisor: servidor, no reloj cliente.
body.anim_time_update="q.property('warland_venue:visual_frame') / 20.0";
write('resource_packs/animations/meteorito_v2.animation.json',{format_version:'1.8.0',animations:{'animation.warland_meteor.caida_v2':body}});
const bpV2=JSON.parse(fs.readFileSync(path.join(root,'behavior_packs/entities/falling_meteor.json'),'utf8'));
bpV2['minecraft:entity'].description.identifier='warland_meteor:falling_meteor_v2';
bpV2['minecraft:entity'].description.properties={'warland_venue:visual_frame':{type:'int',range:[0,80],default:0,client_sync:true},'warland_venue:handoff':{type:'int',range:[0,10],default:0,client_sync:true},'warland_venue:light_anchor_y':{type:'int',range:[0,lightAnchorY],default:0,client_sync:true}};
write('behavior_packs/entities/falling_meteor_v2.json',bpV2);
const clientV2=JSON.parse(fs.readFileSync(path.join(root,'resource_packs/entity/falling_meteor.entity.json'),'utf8'));
const descV2=clientV2['minecraft:client_entity'].description;
descV2.identifier='warland_meteor:falling_meteor_v2';descV2.animations.fall='animation.warland_meteor.caida_v2';
descV2.scripts.should_update_bones_and_effects_offscreen='1.0';
descV2.materials.fade='entity_alphablend';
descV2.render_controllers=['controller.render.warland_meteor_v2'];
write('resource_packs/entity/falling_meteor_v2.entity.json',clientV2);
// Revisión visual R4: mismos IDs, cantidades y calendario; cambia forma, color, tamaño y vida.
// Los documentos completos conservan una fuente reproducible, sin editar solo el RP generado.
// V3 usa hasta 30 tandas de estela por tipo; las rutas anteriores conservan su calendario.
for(const name of ['polvo_relevo','cobertura_relevo'])
  copy(legacyArt+'/particulas/'+name+'.json','resource_packs/particles/'+name+'.json');
for(const name of ['estela_humo_v2','estela_chispas_v2','polvo_fractura','flash_impacto','escombros_impacto','onda_astral','chispas_aterrizaje'])
  write(`resource_packs/particles/${name}.json`,JSON.parse(fs.readFileSync(path.join(root,`assets/particles/${name}.json`),'utf8')));
// Audio original de la maqueta R3, dividido en contacto: no depende del reloj del cliente.
const audioSource=path.resolve(root,'../previews/meteorito/revision_03/audio_provisional.wav');
fs.mkdirSync(path.join(root,'resource_packs/sounds/warland_meteor'),{recursive:true});
for(const [name,start,duration] of [['fall',0,1.6],['impact',1.6,2.4]])
  execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-ss',String(start),'-i',audioSource,'-t',String(duration),'-ac','1','-c:a','libvorbis','-q:a','5','-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',path.join(root,`resource_packs/sounds/warland_meteor/${name}.ogg`)]);
execFileSync('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-i',audioSource,'-af','atrim=end=1.6,asetpts=PTS-STARTPTS,atempo=0.5333333333333333,apad,atrim=end=3','-ac','1','-c:a','libvorbis','-q:a','5','-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',path.join(root,'resource_packs/sounds/warland_meteor/fall_v3.ogg')]);
write('behavior_packs/cameras/presets/venue_cinematic.json',{format_version:'1.21.0','minecraft:camera_preset':{identifier:'warland_venue:cinematic',inherit_from:'minecraft:free'}});
const soundDefinitions=Object.fromEntries(['fall','impact','fall_v3'].map(name=>['warland_meteor.'+name,{category:'neutral',min_distance:64,max_distance:80,sounds:[{name:'sounds/warland_meteor/'+name,is3D:false}]}]));
for(const [name,spatial] of [['rift_pulse',true],['rift_cross',false]]){
  const rel='sounds/warland_venue/'+name;
  copy('../grietas/sonidos/'+name+'.ogg','resource_packs/'+rel+'.ogg');
  soundDefinitions['warland_venue.'+name]={category:'block',min_distance:3,max_distance:24,sounds:[{name:rel,is3D:spatial}]};
}
write('resource_packs/sounds/sound_definitions.json',{format_version:'1.14.0',sound_definitions:soundDefinitions});
write('resource_packs/render_controllers/meteorito.render_controllers.json',{format_version:'1.8.0',render_controllers:{'controller.render.warland_meteor':{geometry:'Geometry.default',materials:[{'*':'Material.default'},{nucleo:'Material.glow'},{'pulso_*':'Material.glow'}],textures:['Texture.default']}}});
const fade="(q.property('warland_venue:handoff') / 10.0)";
const fading=`(${fade} > 0.0 && ${fade} < 1.0)`;
write('resource_packs/render_controllers/meteorito_v2.render_controllers.json',{format_version:'1.8.0',render_controllers:{'controller.render.warland_meteor_v2':{
  geometry:'Geometry.default',materials:[{'*':`${fading} ? Material.fade : Material.default`},{nucleo:`${fading} ? Material.fade : Material.glow`},{'pulso_*':`${fading} ? Material.fade : Material.glow`}],
  textures:['Texture.default'],color:{r:1,g:1,b:1,a:`1.0 - ${fade}`},part_visibility:[{'*':`${fade} < 1.0`}]
}}});
write('src/events/meteor/ShapeData.ts','// Generado desde el modelo R3 aprobado. No editar a mano.\nexport const MODEL_CELLS = '+JSON.stringify(voxels)+' as const;\n');
const hash=createHash('sha256').update(fs.readFileSync(path.join(source,art,'meteorito_astral.bbmodel'))).digest('hex');
write('asset_sources.json',{revision:'11',source_sha256:hash,voxel_cells:voxels.length,source:'../models_src/meteorito/'+art+'/meteorito_astral.bbmodel',geometry_source:'../models_src/meteorito/exports/meteorito_astral.geo.json',animation_source:'../models_src/meteorito/exports/meteorito_astral.animation.json',materials_source:'../models_src/meteorito/'+art+'/materiales/generar_materiales.mjs',readable_material_source:'../models_src/meteorito/'+readableArt+'/materiales/generar_materiales.mjs',readable_rock_sha256:surfaces.metadata.readable_rock_sha256,surface_source:'tools/meteor_surface.mjs',surface_atlas_sha256:surfaces.metadata.atlas_sha256,particles_source:'../models_src/meteorito/'+legacyArt+'/particulas',trail_particles_source:'assets/particles/estela_{humo,chispas}_v2.json',fracture_particles_source:'assets/particles/polvo_fractura.json',impact_flash_source:'assets/particles/flash_impacto.json',body_shape_source:'../models_src/meteorito/revisiones/revision_08/estudio.json',body_shape_revision:'08',body_shape_source_cells:281,notes:'Las335celdas de superficie son índices históricos de material, no la cantidad de cuerpo nuevo. R8 conserva24núcleos pero cambia sus posiciones en impactos nuevos. Entidad y bloques usan materiales R11 aprobados; geometría intacta. Readable=true usa corteza sin vetas lilas y recortes claros sólo en24núcleos reales; cantidad, herramienta, sello y loot se conservan. Readable=false conserva UV y estados históricos con apariencia R11. El relevo revela las vetas reales, sin coincidencia exacta con ventanas decorativas de caída. Triple0 usa tiles R11. Sin PBR.'});
console.log(`Assets ${pkg.version}: atlas R11, geometría R3, ${voxels.length} superficies persistentes; UUID propios estables.`);
execFileSync(process.execPath,[path.join(root,'tools/generate_fractured_body.mjs')],{stdio:'inherit'});
buildColossi(writeTrial);
writeColossusAlloys(root,write);
buildColossusGear(write);
buildRiftHerald(root,write);
buildRiftWaveModels(root,write);
buildCoastalAssets(root,writeTrial);
buildZephyr(root,write);
buildGorilla(root,writeTrial);
buildGorillaTelegraphs(root,write);
execFileSync('python3',[path.join(root,'tools/journal_art.py')]);

// The editable Blockbench export is local to the journal; bind only its root to the held slot.
const journalGeometry=JSON.parse(fs.readFileSync(path.join(root,'../models_src/items/agenda/revision_01/agenda.geo.json'),'utf8'));
journalGeometry.format_version='1.16.0';
const bookGrip=journalGeometry['minecraft:geometry'][0].bones.find(bone=>bone.name==='book_grip');
bookGrip.binding='q.item_slot_to_bone_name(c.item_slot)';
bookGrip.rotation=[125,0,0];
write('resource_packs/models/entity/event_journal.geo.json',journalGeometry);

buildTrophies(root,write);
buildColossusScore(root,write);
buildDuels(root,write);
execFileSync('python3',[path.join(root,'tools/frenzy_eyes.py'),root]);
execFileSync('python3',[path.join(root,'tools/colossus_wear.py'),root]);
execFileSync('python3',[path.join(root,'tools/colossus_beacon_assets.py'),root]);
execFileSync('python3',[path.join(root,'tools/colossus_reveal.py'),root]);
execFileSync('python3',[path.join(root,'tools/colossus_reveal_audio.py'),root]);
