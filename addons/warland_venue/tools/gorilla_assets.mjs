import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {TOTEM} from '../src/config/PrimordialTotem.ts';
import {riftGeometry,exportClip} from './rift_herald_assets.mjs';

const pose='warland_venue:gorilla_pose';
const names=['reposo','marcha','manotazo','carga','salto'];
const safe=name=>name.replace(/-(\d+)/g,'_neg_$1');
const prefix='animation.warland_venue.';
const rounded=value=>Number(value.toFixed(5));
function geometry(source,id,dimensions){
 const result=riftGeometry(source,id,dimensions);
 for(const bone of result['minecraft:geometry'][0].bones){
  bone.name=safe(bone.name);
  if(bone.parent)bone.parent=safe(bone.parent);
 }
 return result;
}
// The studio uses Catmull-Rom only on the small held idol. Keep its keyed curve
// in Bedrock instead of silently reducing it to linear interpolation.
function idolClip(source){
 const bones={};
 for(const track of Object.values(source.animators)){
  const output={};
  for(const key of track.keyframes){
   const point=key.data_points[0],value=[+point.x,+point.y,+point.z];
   if(key.channel==='position')value[0]*=-1;
   if(key.channel==='rotation'){value[0]*=-1;value[1]*=-1;}
   (output[key.channel]??={})[key.time]=key.interpolation==='catmullrom'?{post:value,lerp_mode:'catmullrom'}:value;
  }
  bones[safe(track.name)]=output;
 }
 return {animation_length:source.length,...(source.loop==='loop'?{loop:true}:{}),bones};
}
export function buildGorilla(root,write){
 const rp='resource_packs/',bp='behavior_packs/';
 const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
 const gorilla=read('../models_src/colosos/gorila/revision_02/gorila.bbmodel');
 const totem=read('../models_src/items/totem_rugido_primordial/revision_01/totem.bbmodel');
 const texture=(id,model)=>{
  const name='textures/entity/warland_venue/'+id;
  fs.mkdirSync(path.join(root,rp,path.dirname(name)),{recursive:true});
  fs.writeFileSync(path.join(root,rp,name+'.png'),Buffer.from(model.textures[0].source.split(',')[1],'base64'));
  return name;
 };
 const gorillaTexture=texture('gorilla',gorilla);
 write(rp+'models/entity/gorilla.geo.json',geometry(gorilla,'gorilla',{boundsWidth:10,boundsHeight:10,boundsOffset:[0,3,0]}));
 const animations={},aliases={};
 for(const raw of gorilla.animations){
  const key=raw.name.split('.').at(-1),clip=exportClip(raw);
  clip.bones=Object.fromEntries(Object.entries(clip.bones).map(([name,bone])=>[safe(name),bone]));
  // Match the body to its moving hitbox, keeping the measured planting corrections.
  for(const [time,point] of Object.entries(clip.bones.raiz?.position??{})){
   point[0]=point[2]=0;
   if(key==='salto'){
    const u=Math.max(0,Math.min(1,(Number(time)-.76)/.94));
    point[1]=rounded(point[1]-35*4*u*(1-u));
   }
  }
  if(!['reposo','marcha'].includes(key))clip.loop='hold_on_last_frame';
  animations[raw.name]=clip;aliases[key]=raw.name;
 }
 const movement='controller.animation.warland_venue.gorilla';
 const states=Object.fromEntries(names.map((name,index)=>[name,{
  animations:[name],blend_transition:.12,
  transitions:names.flatMap((next,value)=>value===index?[]:[{[next]:`q.property('${pose}') == ${value}`}])
 }]));
 write(rp+'animations/gorilla.animation.json',{format_version:'1.8.0',animations});
 write(rp+'animation_controllers/gorilla.json',{format_version:'1.10.0',animation_controllers:{
  [movement]:{initial_state:'reposo',states}
 }});
 write(rp+'entity/gorilla.entity.json',{format_version:'1.10.0','minecraft:client_entity':{description:{
  identifier:'warland_meteor:gorilla',materials:{default:'entity_alphatest'},textures:{default:gorillaTexture},
  geometry:{default:'geometry.warland_venue.gorilla'},animations:{...aliases,movement},
  scripts:{animate:['movement']},render_controllers:['controller.render.default']
 }}});
 const health=value=>({'minecraft:health':{value,max:value}});
 write(bp+'entities/gorilla.json',{format_version:'1.21.0','minecraft:entity':{
  description:{identifier:'warland_meteor:gorilla',is_spawnable:false,is_summonable:true,
   properties:{[pose]:{type:'int',range:[0,4],default:0,client_sync:true}}},
  components:{...health(3000),'minecraft:type_family':{family:['warland_colossus','monster','mob']},
   'minecraft:persistent':{},'minecraft:boss':{name:'entity.warland_meteor:gorilla.name',hud_range:100,should_darken_sky:false},
   'minecraft:collision_box':{width:3.2,height:3.5},'minecraft:physics':{has_gravity:false,has_collision:false},
   'minecraft:knockback_resistance':{value:1},'minecraft:pushable':{is_pushable:false,is_pushable_by_piston:false},
   'minecraft:loot':{table:'loot_tables/empty.json'},'minecraft:damage_sensor':{triggers:[{cause:'fall',deals_damage:false}]}},
  component_groups:{'warland_venue:short_health':health(500)},
  events:{'warland_venue:short':{add:{component_groups:['warland_venue:short_health']}}}
 }});

 const idolTexture=texture('primordial_totem',totem);
 const idolGeometry=geometry(totem,'primordial_totem',{boundsWidth:4,boundsHeight:4,boundsOffset:[0,1.5,0]});
 const bones=idolGeometry['minecraft:geometry'][0].bones;
 for(const bone of bones){
  bone.pivot[1]+=22;
  for(const cube of bone.cubes??[]){cube.origin[1]+=22;if(cube.pivot)cube.pivot[1]+=22;}
 }
 bones.find(bone=>bone.name==='agarre').parent='totem_pose';
 bones.unshift({name:'totem_slot',binding:'q.item_slot_to_bone_name(c.item_slot)',pivot:[0,24,0],rotation:[125,0,0]},
  {name:'totem_pose',parent:'totem_slot',pivot:[0,24,0]});
 write(rp+'models/entity/primordial_totem.geo.json',idolGeometry);
 const clips={},idolAliases={};
 for(const raw of totem.animations){
  const key=raw.name.split('.').at(-1),clip=idolClip(raw);
  if(key==='rugido'){
   clip.anim_time_update='math.clamp(v.totem_phase,0.0,2.4)';
   clip.loop='hold_on_last_frame';
   // In TP the occupied arm already brings the grip toward the chest.
   // Apply the studio translation in FP, where vanilla owns the arm.
   for(const value of Object.values(clip.bones.agarre.position)){
    value.post=value.post.map(n=>`c.is_first_person ? ${n} : 0.0`);
   }
  }
  clips[raw.name]=clip;idolAliases[key]=raw.name;
 }
 clips[prefix+'totem_first']={loop:true,bones:{totem_pose:{rotation:[-20,0,0],position:[.4,1.9,.6],scale:.62}}};
 clips[prefix+'totem_third']={loop:true,bones:{totem_pose:{rotation:[-119,0,0],position:[0,1,-.6],scale:.7}}};
 const armCurve={'0.0':[0,0,0],'0.27':[-6,0,-4],'0.62':[-28,0,14],'0.76':[-37,0,22],
  '0.90':[-26,0,15],'1.18':[-23,0,12],'1.65':[-12,0,5],'2.4':[0,0,0]};
 // The signal is separate from the player-arm clips so script can choose the occupied hand.
 clips[prefix+'totem_signal']={animation_length:2.4,timeline:{'0.0':['v.totem_cast = q.life_time;']}};
 for(const [arm,side] of [['leftArm',-1],['rightArm',1]]){
  clips[prefix+'totem_arm_'+arm]={animation_length:2.4,bones:{
   [arm]:{rotation:Object.fromEntries(Object.entries(armCurve).map(([time,point])=>[time,
    [`(v.is_first_person ?? 1.0) ? 0.0 : ${point[0]}`,point[1],side*point[2]]]))}
  }};
 }
 write(rp+'animations/primordial_totem.animation.json',{format_version:'1.8.0',animations:clips});
 write(rp+'attachables/primordial_totem.json',{format_version:'1.20.60','minecraft:attachable':{description:{
  identifier:'warland_meteor:primordial_totem',materials:{default:'entity_alphatest'},textures:{default:idolTexture},
  geometry:{default:'geometry.warland_venue.primordial_totem'},
  animations:{...idolAliases,first:prefix+'totem_first',third:prefix+'totem_third'},
  scripts:{initialize:['v.totem_equipped = (c.owning_entity->q.life_time);'],
   pre_animation:["t.now = (c.owning_entity->q.life_time); t.start = ((c.owning_entity->v.totem_cast) ?? -9999.0); v.totem_phase = t.start >= v.totem_equipped - 0.06 ? t.now - t.start : -1.0;"],
   animate:[{first:'c.is_first_person'},{third:'!c.is_first_person'},
    {reposo:'(v.totem_phase < 0.0 || v.totem_phase >= 2.4) && (c.owning_entity->q.modified_move_speed) <= 0.01'},
    {paso_del_dosel:'(v.totem_phase < 0.0 || v.totem_phase >= 2.4) && (c.owning_entity->q.modified_move_speed) > 0.01'},
    {rugido:'v.totem_phase >= 0.0 && v.totem_phase < 2.4'}]},
  render_controllers:['controller.render.default']
 }}});
 write(bp+'items/primordial_totem.json',{format_version:'1.26.20','minecraft:item':{
  description:{identifier:'warland_meteor:primordial_totem',menu_category:{category:'equipment'}},
  components:{'minecraft:display_name':{value:'item.warland_meteor:primordial_totem.name'},
   'minecraft:icon':'warland_venue_primordial_totem','minecraft:max_stack_size':1,'minecraft:allow_off_hand':true,
   'minecraft:hand_equipped':true,'minecraft:cooldown':{category:TOTEM.cooldown,duration:TOTEM.cooldownMs/1000},
   'minecraft:interact_button':'action.interact.warland_venue.totem_roar','warland_venue:primordial_totem':{}}
 }});
 const particle=read(rp+'particles/shadow_step.json').particle_effect;
 particle.description.identifier='warland_venue:totem_roar';
 particle.components['minecraft:emitter_rate_instant'].num_particles=3;
 particle.components['minecraft:particle_lifetime_expression'].max_lifetime=.5;
 particle.components['minecraft:particle_initial_speed']=.08;
 particle.components['minecraft:emitter_shape_sphere'].radius=.035;
 particle.components['minecraft:particle_appearance_tinting'].color.gradient={
  '0.0':[.60,.78,.37,1],'0.5':[.89,.72,.38,.85],'1.0':[.75,.85,.45,0]};
 write(rp+'particles/totem_roar.json',{format_version:'1.10.0',particle_effect:particle});
 const sounds=read(rp+'sounds/sound_definitions.json'),rel='sounds/warland_venue/totem_roar';
 fs.mkdirSync(path.join(root,rp,'sounds/warland_venue'),{recursive:true});
 execFileSync('ffmpeg',['-nostdin','-v','error','-y','-ss','6.54','-i',
  path.join(root,'../previews/totem_rugido_primordial/revision_01/totem_en_uso.mp4'),'-t','1.45','-vn','-ac','1','-c:a','libvorbis','-q:a','4',
  '-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',path.join(root,rp,rel+'.ogg')]);
 sounds.sound_definitions['warland_venue.totem_roar']={category:'player',min_distance:6,max_distance:40,sounds:[rel]};
 write(rp+'sounds/sound_definitions.json',sounds);
 const catalog=read(rp+'textures/item_texture.json');
 catalog.texture_data.warland_venue_primordial_totem={textures:'textures/items/warland_venue_primordial_totem'};
 write(rp+'textures/item_texture.json',catalog);
 execFileSync('python3',[path.join(root,'tools/totem_icon.py')]);
 for(const lang of ['es_ES','es_MX','en_US']){
  const english=lang==='en_US';
  fs.appendFileSync(path.join(root,rp+'texts/'+lang+'.lang'),'\n'+[
   'entity.warland_meteor:gorilla.name='+(english?'Jungle Gorilla':'Gorila de la selva'),
   'item.warland_meteor:primordial_totem.name='+(english?'Primordial Roar Totem':'Tótem del Rugido Primordial'),
   'action.interact.warland_venue.totem_roar='+(english?'Roar':'Rugido')
  ].join('\n')+'\n');
 }
}
