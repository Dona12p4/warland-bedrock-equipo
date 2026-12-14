import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {hookTiming,hookReach} from '../src/equipment/MoltHook.ts';
import {riftGeometry} from './rift_herald_assets.mjs';

const ns='warland_venue:';
const anim='animation.warland_venue.';
const poses=['reposo','marcha','roquedo','nado','garfio','barrido','desembarco','muda','carga_de_costado','chorro_de_salmuera'];
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const prop=(type,min,max)=>({type,range:[min,max],default:type==='float'?0.001:0,client_sync:true});
const rounded=n=>Number(n.toFixed(5));
const commonPhysics={'minecraft:physics':{has_gravity:false,has_collision:false},'minecraft:pushable':{is_pushable:false,is_pushable_by_piston:false},
  'minecraft:loot':{table:'loot_tables/empty.json'}};
const entity=(name,description,components,extra={})=>({format_version:'1.21.0','minecraft:entity':{
  description:{identifier:ns+name,is_spawnable:false,is_summonable:true,...description},components:{...commonPhysics,...components},...extra}});
const client=(name,tex,extra={})=>({format_version:'1.10.0','minecraft:client_entity':{description:{
  identifier:ns+name,geometry:{default:'geometry.warland_venue.'+name},materials:{default:'entity_alphatest'},textures:{default:tex},
  render_controllers:['controller.render.default'],...extra}}});
const clipName=c=>c.name.split('.').at(-1);

// Use the same unambiguous alphabetic side identifiers as the centipede RP.
// Keep the approved Blockbench rig intact and rename both geometry and tracks.
function renderBone(name){
 const paired=/^(ojo|palpo|coxa|tibia)_?(-?1)(_[0-3])?$/.exec(name);
 if(!paired)return name;
 return paired[1]+'_'+(paired[2]==='1'?'der':'izq')+(paired[3]??'');
}

function exportPose(clip){
 const bones={};
 for(const track of Object.values(clip.animators)){
  const bone={};
  for(const key of track.keyframes){
   assert.equal(key.interpolation,'linear');
   const ch=key.channel;
   assert.ok(['position','rotation','scale'].includes(ch));
   const raw=key.data_points[0];
   let x=Number(raw.x),y=Number(raw.y),z=Number(raw.z);
   assert.ok([x,y,z].every(Number.isFinite));
   if(track.name==='raiz'&&ch==='position'){
    // World movement belongs to the physical entity. Keep the breathing/recoil.
    x=0;z=0;
    if(['desembarco','roquedo'].includes(clipName(clip)))y=0;
   }
   const output=ch==='rotation'?[-x,-y,z]:ch==='position'?[-x,y,z]:[x,y,z];
   (bone[ch]??={})[key.time]=output;
  }
  for(const [ch,frames] of Object.entries(bone)){
   const points=Object.values(frames),same=points.every(p=>p.every((n,i)=>n===points[0][i]));
   if(same&&points[0].every(n=>n===(ch==='scale'?1:0)))delete bone[ch];
   else if(same)bone[ch]=points[0];
  }
  if(Object.keys(bone).length)bones[track.name]=bone;
 }
 return {animation_length:clip.length,loop:poses.slice(0,4).includes(clipName(clip))?true:'hold_on_last_frame',bones};
}

// The authored barb and tendon remain the only rendered hook. Convert the static
// studio throw to a local target on the actual rock while retaining the 24-fps ease.
function aimClaw(source,entrance,patrol,initialize,pre){
 const socket=source.groups.find(g=>g.name==='garfio').origin;
 const tip=source.elements.find(e=>e.name==='garfio_punta').origin.map((n,i)=>rounded(n-socket[i]));
 const length=source.elements.find(e=>e.name==='fibra_tendon');
 const unit=rounded(length.to[2]-length.from[2]);
 const names=['ax','ay','az','pitch','yaw','cable_pitch','cable_yaw','cable'];
 initialize.push(...names.map(n=>'v.coast_'+n+' = 0.0;'),'v.coast_last_tick = -1.0;','v.coast_clock = 0.0;');
 const solve=[
  "t.tick = q.property('warland_venue:coast_entrance_tick');",
  't.start = t.tick * 0.05;',
  "t.end = q.property('warland_venue:coast_pose') == 4 ? 2.9 : 5.6;",
  'v.coast_clock = t.tick < v.coast_last_tick ? t.start : math.clamp(v.coast_clock + q.delta_time,t.start,math.min(t.end,t.start + 0.10));',
  'v.coast_last_tick = t.tick;',
  ...['x','y','z'].map(axis=>`t.${axis} = q.property('warland_venue:coast_anchor_${axis}') * 0.25;`),
  't.horizontal = math.sqrt(t.x*t.x + t.z*t.z);',
  't.active = t.horizontal*t.horizontal + t.y*t.y > 0.0;',
  'v.coast_pitch = t.active ? -math.atan2(t.y,math.max(0.00001,t.horizontal)) : 0.0;',
  'v.coast_yaw = t.horizontal > 0.00001 ? math.atan2(t.x,-t.z) : 0.0;',
  // R = Ry(yaw) Rx(pitch) in source coordinate space; rotation export reflects both angles.
  't.cp = math.cos(-v.coast_pitch); t.sp = math.sin(-v.coast_pitch);',
  't.cy = math.cos(-v.coast_yaw); t.sy = math.sin(-v.coast_yaw);',
  `t.h = ${tip[1]}*t.cp - (${tip[2]})*t.sp; t.d = ${tip[1]}*t.sp + (${tip[2]})*t.cp;`,
  `v.coast_ax = t.active ? t.x - ((${tip[0]})*t.cy + t.d*t.sy) : 0.0;`,
  'v.coast_ay = t.active ? t.y - t.h : 0.0;',
  `v.coast_az = t.active ? t.z - (- (${tip[0]})*t.sy + t.d*t.cy) : 0.0;`,
  't.flat = math.sqrt(v.coast_ax*v.coast_ax + v.coast_az*v.coast_az);',
  'v.coast_cable = math.sqrt(t.flat*t.flat + v.coast_ay*v.coast_ay);',
  'v.coast_cable_pitch = v.coast_cable > 0.00001 ? -math.atan2(v.coast_ay,math.max(0.00001,t.flat)) : 0.0;',
  'v.coast_cable_yaw = t.flat > 0.00001 ? math.atan2(v.coast_ax,-v.coast_az) : 0.0;',
 ];
 pre.push(`(q.property('warland_venue:coast_pose') == 6 || q.property('warland_venue:coast_pose') == 4) ? { ${solve.join(' ')} };`);
 // Preserve each authored extension/retraction. The body travels under the
 // tether between those windows, so the world-space point must stay fixed.
 for(const [clip,latch,release,long,short] of [[entrance,1.55,3.45,82,24],[patrol,.70429,1.86429,45,18]]){
  clip.anim_time_update='v.coast_clock';
  const curve=Object.entries(clip.bones.garfio.position).sort(([a],[b])=>+a-+b);
  const position={},rotation={},scale={},cordRotation={};
  for(const [time,vec] of curve){
   const t=Number(time),k=rounded(Math.min(1,Math.max(0,t<=latch?-vec[2]/long:t<release?1:-vec[2]/short)));
   position[time]=['-v.coast_ax','v.coast_ay','v.coast_az'].map(axis=>k?`${axis} * ${k}`:0);
   rotation[time]=['v.coast_pitch','v.coast_yaw'].map(axis=>k?`${axis} * ${k}`:0).concat(0);
   scale[time]=[1,1,k?`math.max(0.15,v.coast_cable * ${rounded(k/unit)})`:.15];
   cordRotation[time]=k?['v.coast_cable_pitch','v.coast_cable_yaw',0]:[0,0,0];
  }
  clip.bones.garfio={position,rotation};
  clip.bones.fibra={scale,rotation:cordRotation};
 }
}

function crabAssets(root,write,source,texture){
 const config=read(path.join(root,'assets/colossi/config.json'));
 const health=value=>({'minecraft:health':{value,max:value}});
 const legs=Array.from({length:8},(_,i)=>'leg_'+i);
 const properties=Object.fromEntries(legs.map(k=>[ns+k,prop('int',-32,32)]));
 for(const axis of ['roll','pitch'])properties[ns+'coast_'+axis]=prop('int',-250,250);
 properties[ns+'coast_entrance_tick']=prop('int',0,112);
 for(const axis of ['x','y','z'])properties[ns+'coast_anchor_'+axis]=prop('int',-2048,2048);
 write('behavior_packs/entities/coastal_crab.json',entity('coastal_crab',{properties:{...properties,[ns+'coast_pose']:prop('int',0,9)}},{
   ...health(config.maxHealth),'minecraft:boss':{name:'entity.'+ns+'coastal_crab.name',hud_range:config.pvpRadiusBlocks,should_darken_sky:false},
   'minecraft:type_family':{family:['warland_colossus','mob']},'minecraft:collision_box':{width:2.5,height:1.52},
   'minecraft:custom_hit_test':{hitboxes:[{pivot:[0,.89,0],width:2.7,height:1.55},{pivot:[1.4,.95,1.30],width:1.25,height:.8},{pivot:[-1.4,.95,1.30],width:.82,height:.64}]},
   'minecraft:breathable':{breathes_water:true,breathes_air:true,total_supply:15},
   'minecraft:knockback_resistance':{value:1},'minecraft:persistent':{}
 },{component_groups:{[ns+'short_health']:health(config.shortHealth)},events:{[ns+'short']:{add:{component_groups:[ns+'short_health']}}}}));
 const geo=riftGeometry(source,'coastal_crab',{boundsWidth:18,boundsHeight:7,boundsOffset:[0,1,0]});
 for(const bone of geo['minecraft:geometry'][0].bones){
  bone.name=renderBone(bone.name);
  if(bone.parent)bone.parent=renderBone(bone.parent);
 }
 write('resource_packs/models/entity/coastal_crab.geo.json',geo);
 const clips=Object.fromEntries(source.animations.map(c=>[c.name,exportPose(c)]));
 const aliases=Object.fromEntries(source.animations.map(c=>[clipName(c),c.name]));
 assert.equal(poses.length,Object.keys(aliases).length);
 // Remove only the studio staircase from the R1 gait. Keep the original
 // 6.25 s, alternating phase, 1.25 s stride, 60% planted stance and swing arc.
 const rocky=clips[aliases.roquedo];
 delete rocky.bones.torax;
 const solve=(x,y)=>{
  const distance=Math.max(4.05,Math.min(29.95,Math.hypot(x,y)));
  const hip=Math.atan2(y,x)+Math.acos(Math.max(-1,Math.min(1,(distance*distance-120)/(26*distance))));
  const knee=Math.atan2(y-13*Math.sin(hip),x-13*Math.cos(hip))-hip;
  return [hip*180/Math.PI,knee*180/Math.PI];
 };
 const spreads=[19.5,22.6,23.5,20];
 for(const side of [-1,1])for(const [i,spread] of spreads.entries()){
  const [a0,b0]=solve(spread,1.15-13.1),upper={},lower={};
  for(let frame=0;frame<=150;frame++){
   const time=frame/24,u=(time/1.25+((i+Number(side===1))%2)*.5)%1;
   const swing=Math.max(0,(u-.6)/.4),reach=15*(.3-u+swing*swing*(3-2*swing));
   const lift=5.2*Math.pow(Math.max(0,Math.sin(Math.PI*swing)),1.35);
   const [a,b]=solve(spread+side*reach,1.15-13.1+lift);
   upper[rounded(time)]=[0,0,rounded(side*(a-a0))];
   lower[rounded(time)]=[0,0,rounded(side*(b-b0))];
  }
  rocky.bones['coxa_'+side+'_'+i]={rotation:upper};
  rocky.bones['tibia_'+side+'_'+i]={rotation:lower};
 }
 const initialize=[],pre=['v.coast_retain = math.pow(0.5,q.delta_time / 0.07);'];
 aimClaw(source,clips[aliases.desembarco],clips[aliases.garfio],initialize,pre);
 const terrain={torax:{rotation:['-v.ground_pitch',0,'-v.ground_roll']}};
 for(const axis of ['pitch','roll']){
  const v='v.ground_'+axis;
  initialize.push(v+' = 0.0;');
  pre.push(`t.sample = 0.1 * q.property('${ns}coast_${axis}'); ${v} = t.sample + v.coast_retain * (${v} - t.sample);`);
 }
 const deg=Math.PI/180;
 for(let n=0;n<legs.length;n++){
  const side=n<4?-1:1,i=n%4,span=spreads[i],h=1.15-13.1;
  const r=Math.hypot(span,h);
  const initialA=Math.atan2(h,span)/deg+Math.acos((13**2+r*r-17**2)/(26*r))/deg;
  const initialB=Math.atan2(h-13*Math.sin(initialA*deg),span-13*Math.cos(initialA*deg))/deg-initialA;
  const height='v.foot_'+n;
  initialize.push(height+' = 0;');
  pre.push([`t.sample = q.property('${ns+legs[n]}'); ${height} = t.sample + v.coast_retain * (${height} - t.sample);`,
   `t.h = ${h} + ${height}; t.r = math.clamp(math.sqrt(${span*span} + t.h*t.h),4.05,29.95);`,
   `t.a = math.atan2(t.h,${span}) + math.acos(math.clamp((t.r*t.r - 120.0)/(26*t.r),-1,1));`,
   `v.coxa_${n} = ${side}*(t.a - (${rounded(initialA)}));`,
   `v.tibia_${n} = ${side}*(math.atan2(t.h-13*math.sin(t.a),${span}-13*math.cos(t.a))-t.a - (${rounded(initialB)}));`].join(' '));
  terrain['coxa_'+side+'_'+i]={rotation:[0,0,'v.coxa_'+n]};
  terrain['tibia_'+side+'_'+i]={rotation:[0,0,'v.tibia_'+n]};
 }
 const control='controller.animation.warland_venue.coastal_crab',pose="q.property('warland_venue:coast_pose')";
 const terrainId=anim+'crustaceo_costero.suelo';
 clips[terrainId]={loop:true,blend_weight:[3,4,6].map(n=>pose+' != '+n).join(' && '),bones:terrain};
 for(const clip of Object.values(clips)){
  clip.bones=Object.fromEntries(Object.entries(clip.bones).map(([name,bone])=>[renderBone(name),bone]));
 }
 const sounds=read(path.join(root,'resource_packs/sounds/sound_definitions.json'));
 const mapping={};
 const addAudio=(key,video,from,duration,category='neutral',fade=false)=>{
  const name='coastal_'+key,rel='sounds/warland_venue/'+name,file=path.join(root,'resource_packs',rel+'.ogg');
  execFileSync('ffmpeg',['-v','error','-nostdin','-y','-ss',String(from),'-i',video,'-t',String(duration),...(fade?['-af','afade=t=in:d=0.008,afade=t=out:st=0.19:d=0.06']:[]),'-vn','-ac','1','-c:a','libvorbis','-q:a','4','-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',file]);
  const id='warland_venue.'+name;
  sounds.sound_definitions[id]={category,max_distance:42,sounds:[rel]};return id;
 };
 const previews=path.join(root,'../previews/crustaceo_costero');
 let frame=0;
 for(const [key,frames] of [['desembarco',134],['reposo',77],['marcha',60],['roquedo',150],['nado',96],['garfio',70],['barrido',67],['muda',62]]){
  // Never start a 2.5–6.25 second footstep sequence when a pose loops.
  // The encounter emits a single sound only when the crab actually moves.
  if(['marcha','roquedo','nado'].includes(key)){
   fs.rmSync(path.join(root,'resource_packs/sounds/warland_venue/coastal_'+key+'.ogg'),{force:true});
   delete sounds.sound_definitions['warland_venue.coastal_'+key];
   if(key!=='roquedo')addAudio(key==='marcha'?'pisada':'nado_breve',
    path.join(previews,'revision_01/crustaceo_en_movimiento.mp4'),frame/24+(key==='marcha'?.575:.31),.25,'neutral',true);
   frame+=frames;
   continue;
  }
  // Sound is aligned to each authored clip’s timeline.
  const duration=Math.min(frames/24,clips[aliases[key]].animation_length);
  mapping[key]=addAudio(key,path.join(previews,'revision_01/crustaceo_en_movimiento.mp4'),frame/24,duration);
  clips[aliases[key]].sound_effects={'0.0':{effect:key}};frame+=frames;
 }
 for(const [key,from,length] of [['carga_de_costado',0,104/24],['chorro_de_salmuera',104/24,4]]){
  mapping[key]=addAudio(key,path.join(previews,'revision_02/ataques.mp4'),from,length);
  clips[aliases[key]].sound_effects={'0.0':{effect:key}};
 }
 // Keep the mechanical cues spatial and play them only from an accepted cast in script.
 addAudio('molt_hook_cast',path.join(previews,'revision_04/gancho_en_uso.mp4'),0,4.25,'player');
 write('resource_packs/sounds/sound_definitions.json',sounds);
 write('resource_packs/animations/coastal_crab.animation.json',{format_version:'1.8.0',animations:clips});
 write('resource_packs/entity/coastal_crab.entity.json',client('coastal_crab',texture,{
  animations:{...aliases,motion:control,terrain:terrainId},scripts:{initialize,pre_animation:pre,animate:['motion','terrain']},sound_effects:mapping}));
 const states=Object.fromEntries(poses.map((key,i)=>[key,{animations:[key],transitions:poses.flatMap((next,n)=>n===i?[]:[{[next]:pose+' == '+n}])}]));
 write('resource_packs/animation_controllers/coastal_crab.json',{format_version:'1.10.0',animation_controllers:{[control]:{initial_state:poses[0],states}}});
}

function hookAssets(root,write,source,texture){
 const catalog=read(path.join(root,'resource_packs/textures/item_texture.json'));
 for(const [name,components] of [['molt_hook',{'minecraft:max_stack_size':1,'minecraft:hand_equipped':{value:true},'minecraft:can_destroy_in_creative':{value:false},
      'minecraft:durability':{max_durability:2031},'minecraft:enchantable':{slot:'elytra',value:9},
      'minecraft:interact_button':'action.interact.warland_venue.molt_hook',[ns+'molt_hook']:{}}],
    ['molt_claw',{'minecraft:max_stack_size':64}]]){
  const icon='warland_venue_'+name;
  catalog.texture_data[icon]={textures:'textures/items/'+icon};
  write('behavior_packs/items/'+name+'.json',{format_version:'1.26.20','minecraft:item':{description:{identifier:ns+name,menu_category:{category:name==='molt_hook'?'equipment':'items'}},
    components:{'minecraft:display_name':{value:'item.'+ns+name+'.name'},'minecraft:icon':icon,...components}}});
 }
 write('resource_packs/textures/item_texture.json',catalog);
 write('behavior_packs/recipes/molt_hook.json',{format_version:'1.20.10','minecraft:recipe_shapeless':{
   description:{identifier:ns+'molt_hook'},tags:['crafting_table'],ingredients:[{item:ns+'molt_claw'},{item:'minecraft:string'},{item:'minecraft:string'}],
   unlock:[{item:ns+'molt_claw'}],result:{item:ns+'molt_hook',count:1}}});
 const geo=riftGeometry(source,'molt_hook',{boundsWidth:5,boundsHeight:5,boundsOffset:[0,1.5,0]});
 const g=geo['minecraft:geometry'][0],parts=g.bones;
 const tip=structuredClone(parts.find(b=>b.name==='cabezal'));
 const cable=structuredClone(parts.find(b=>b.name==='linea'));
 const offset=tip.pivot;
 const center=v=>v.map((n,i)=>rounded(n-offset[i]));
 tip.name='head';tip.parent='tip_root';tip.pivot=[0,0,0];
 for(const cube of tip.cubes){
  cube.origin=center(cube.origin);if(cube.pivot)cube.pivot=center(cube.pivot);
 }
 const rope=cable.cubes[0];rope.origin=[-.28,-.28,0];rope.size=[.56,.56,16];
 const headGeo={'minecraft:geometry':[{description:{...g.description,identifier:'geometry.warland_venue.molt_hook_tip',
   visible_bounds_width:(hookReach(2)+6)*2,visible_bounds_height:(hookReach(2)+6)*2,visible_bounds_offset:[0,0,0]},bones:[{name:'tip_root',pivot:[0,0,0]},tip,
    {name:'tether',pivot:[0,0,0],parent:'tip_root',cubes:[rope]}]}],format_version:geo.format_version};
 write('resource_packs/models/entity/molt_hook_tip.geo.json',headGeo);
 write('behavior_packs/entities/molt_hook_tip.json',entity('molt_hook_tip',{properties:{[ns+'fiber_length']:prop('float',-0.001,hookReach(2)+5.001),[ns+'fiber_pitch']:prop('float',-90.001,90.001)}},{
  'minecraft:collision_box':{width:0,height:0},'minecraft:type_family':{family:['warland_venue_visual']},
  'minecraft:damage_sensor':{triggers:[{cause:'all',deals_damage:false}]},
  'minecraft:timer':{looping:false,time:6,time_down_event:{event:ns+'retract',target:'self'}}
 },{component_groups:{[ns+'retired']:{'minecraft:instant_despawn':{}}},events:{[ns+'retract']:{add:{component_groups:[ns+'retired']}}}}));
 const tipAnim=anim+'molt_hook_tip.tether';
 write('resource_packs/entity/molt_hook_tip.entity.json',client('molt_hook_tip',texture,{animations:{tether:tipAnim},scripts:{animate:['tether']}}));
 // Bind the hand slot at Y=24, matching Venue's calibrated first/third person tools.
 for(const b of parts){
  b.pivot[1]+=24;
  for(const c of b.cubes??[]){c.origin[1]+=24;if(c.pivot)c.pivot[1]+=24;}
 }
 parts.find(b=>b.name==='agarre').parent='tool_pose';
 parts.unshift({name:'slot',binding:'q.item_slot_to_bone_name(c.item_slot)',pivot:[0,24,0],rotation:[125,0,0]},
   {name:'tool_pose',parent:'slot',pivot:[0,24,0]});
 write('resource_packs/models/entity/molt_hook.geo.json',geo);
 const frames=read(path.join(root,'../models_src/colosos/crustaceo_costero/revision_02/gesto_jugador.json'));
 const clip=exportPose(source.animations[0]),prefix=anim+'molt_hook.';
 const wrist=(p)=>[p.hand[1]-p.y,p.hand[2]-p.z];
 const start=wrist(frames[0]),startArm=frames[0].arm,startPitch=frames[0].pitch;
 // The attachable and the surface projectile meet at the shell's muzzle; only
 // the physical actor draws cable and barb in flight, with actual hit distance.
 delete clip.bones.linea;delete clip.bones.cabezal;
 clip.anim_time_update='v.hook_phase';
 const controls={fp:{position:{},rotation:{}},tp:{rotation:{}},arm:{rotation:{}}};
 for(const [i,p] of frames.entries()){
  const t=rounded(i/24),[y,z]=wrist(p).map((n,k)=>n-start[k]);
  // Inverse first-person slot axes, with Blockbench X reflected in Bedrock.
  controls.fp.position[t]=[-.640856*y+.707107*z,.735679*y+.454519*z,-.219271*y-.541675*z].map(rounded);
  controls.fp.rotation[t]=[rounded(startPitch-p.pitch),0,0];
  controls.arm.rotation[t]=['v.is_first_person ? 0.0 : '+rounded(startArm-p.arm),0,0];
  controls.tp.rotation[t]=[rounded(startPitch-p.pitch+p.arm-startArm),0,0];
 }
 // Media vuelta alrededor de la vertical de cámara en FP, con el pivote en la mano.
 // Se convierte al espacio local del slot para conservar la inclinación del gesto R4.
 const firstPersonGrip=[10.03816,-54.2413,-59.24425];
 const timeline=Object.fromEntries(['first','third'].map((key,i)=>[prefix+key,{loop:true,bones:{tool_pose:{
   rotation:i?[-119,0,0]:firstPersonGrip,position:i?[0,2.46,-1.33]:[.66,2.19,.86]}}}]));
 const driven=bones=>({loop:'hold_on_last_frame',animation_length:clip.animation_length,anim_time_update:'v.hook_phase',bones});
 // La malla y sus curvas proceden de la R4. Mantener clavado el mismo
 // fotograma al disparo, enganche, tracción y recogida en los tres carretes.
 const original=[0,1.03,1.35,1.55,3,3.2,3.61,4.25];
 const times=r=>{const v=hookTiming(r);return [0,v.fire,v.latch,v.pull,v.stopPull,v.retrieve,v.seated,v.end].map(t=>t/20);};
 const lerp=(x,x0,x1,y0,y1)=>rounded(y0+(x-x0)*(y1-y0)/(x1-x0));
 const ranks=[0,1,2];
 const markers=ranks.map(r=>times(r));
 const armClips=Object.fromEntries(ranks.map(r=>{
   const keys=markers[r],arm={};
   for(const [time,rotation] of Object.entries(controls.arm.rotation)){
     const t=Number(time),i=original.findIndex((v,k)=>k>0&&t<=v);
     arm[i<1?keys.at(-1):lerp(t,original[i-1],original[i],keys[i-1],keys[i])]=rotation;
   }
   return [prefix+'cast'+(r?'_'+r:''),{animation_length:keys.at(-1),
     timeline:{'0.0':['v.venue_molt_hook_at = q.life_time;','v.venue_molt_hook_rank = '+r+';']},bones:{rightArm:{rotation:arm}}}];
 }));
 const clockCurve=keys=>keys.slice(1).reduceRight((tail,end,i)=>{
   const start=keys[i],slope=rounded((original[i+1]-original[i])/(end-start));
   return 't.elapsed <= '+end+' ? '+original[i]+' + (t.elapsed - '+start+') * '+slope+' : ('+tail+')';
 },'4.25');
 const animations={...timeline,...armClips,[prefix+'mechanism']:clip,
  [prefix+'aim_fp']:driven({agarre:{rotation:controls.fp.rotation},tool_pose:{position:controls.fp.position}}),
  [prefix+'aim_tp']:driven({agarre:controls.tp}),
  [tipAnim]:{loop:true,bones:{tip_root:{rotation:["q.property('warland_venue:fiber_pitch')",0,0]},
    tether:{scale:[1,1,"math.max(0.001,q.property('warland_venue:fiber_length'))"]}}}};
 write('resource_packs/animations/molt_hook.animation.json',{format_version:'1.8.0',animations});
 const controller='controller.render.warland_venue.molt_hook';
 write('resource_packs/render_controllers/molt_hook.json',{format_version:'1.8.0',render_controllers:{[controller]:{geometry:'Geometry.default',
  materials:[{'*':'Material.default'}],textures:['Texture.default'],part_visibility:[{linea:'0.0'},{cabezal:'v.hook_phase < 1.03 || v.hook_phase >= 3.61'}]}}});
 write('resource_packs/attachables/molt_hook.json',{format_version:'1.20.60','minecraft:attachable':{description:{identifier:ns+'molt_hook',
   materials:{default:'entity_alphatest'},geometry:{default:g.description.identifier},textures:{default:texture},
   animations:Object.fromEntries(['first','third','mechanism','aim_fp','aim_tp'].map(k=>[k,prefix+k])),
   scripts:{initialize:['v.equipped_at = (c.owning_entity->q.life_time);'],
    pre_animation:[[
     't.now = (c.owning_entity->q.life_time);',
     't.start = ((c.owning_entity->v.venue_molt_hook_at) ?? -9999.0);',
     ...ranks.map(r=>"t.left"+r+" = (c.owning_entity->q.cooldown_time_remaining('warland_venue:molt_hook_reel"+(r?'_'+r:'')+"'));"),
     't.cool_rank = t.left2 > 0.0 ? 2 : (t.left1 > 0.0 ? 1 : 0);',
     't.remaining = math.max(t.left0, math.max(t.left1, t.left2));',
     't.rank = t.remaining > 0.0 ? t.cool_rank : ((c.owning_entity->v.venue_molt_hook_rank) ?? 0.0);',
     't.duration = t.rank == 2 ? '+markers[2].at(-1)+' : (t.rank == 1 ? '+markers[1].at(-1)+' : '+markers[0].at(-1)+');',
     't.elapsed = t.remaining > 0.0 ? t.duration - t.remaining : t.now - t.start;',
     'v.hook_phase = t.elapsed < 0.0 || t.elapsed > t.duration || (t.remaining > 0.0 ? t.now - v.equipped_at + 0.06 < t.elapsed : t.start < v.equipped_at - 0.06) ? -1.0 : (t.rank == 2 ? ('+clockCurve(markers[2])+') : (t.rank == 1 ? ('+clockCurve(markers[1])+') : ('+clockCurve(markers[0])+')));',
    ].join(' ')],animate:[{first:'c.is_first_person'},{third:'!c.is_first_person'},{mechanism:'v.hook_phase >= 0.0'},
     {aim_fp:'v.hook_phase >= 0.0 && c.is_first_person'},{aim_tp:'v.hook_phase >= 0.0 && !c.is_first_person'}]},
   render_controllers:[controller]}}});
}

export function buildCoastalAssets(root,write){
 const folder=path.join(root,'../models_src/colosos/crustaceo_costero');
 const hookFile=path.join(folder,'revision_04/gancho.bbmodel');
 const crab=read(path.join(folder,'revision_03/crustaceo.bbmodel')),hook=read(hookFile);
 const texture=(name,model)=>{
  assert.equal(model.textures.length,1);const source=model.textures[0].source;
  assert.ok(source.startsWith('data:image/png;base64,'));
  const rel='textures/entity/warland_venue/'+name;
  fs.writeFileSync(path.join(root,'resource_packs',rel+'.png'),Buffer.from(source.split(',')[1],'base64'));return rel;
 };
 crabAssets(root,write,crab,texture('coastal_crab',crab));
 hookAssets(root,write,hook,texture('molt_hook',hook));
 execFileSync('python3',[path.join(root,'tools/coast_icons.py'),hookFile,path.join(root,'resource_packs/textures/items')]);
 const grain=read(path.join(root,'resource_packs/particles/chitin_trail.json'));
 const sprite=(effect,texture,size,crest=false)=>{
  effect.description.basic_render_parameters={material:'particles_blend',texture:'textures/particle/'+texture};
  effect.components['minecraft:particle_appearance_billboard']={
   size,facing_camera_mode:'lookat_xyz',
   uv:crest?{texture_width:64,texture_height:16,flipbook:{base_UV:[0,0],size_UV:[16,16],step_UV:[16,0],max_frame:4,stretch_to_lifetime:true,loop:false}}
           :{texture_width:16,texture_height:16,uv:[0,0],uv_size:[16,16]}
  };
 };
 for(const [name,foam] of [['coast_sand',false],['coast_foam',true]]){
  const effect=structuredClone(grain),e=effect.particle_effect,components=e.components;
  e.description.identifier=ns+name;
  sprite(e,foam?'coast_crest':'coast_grit',foam?[.22,.16]:[.13,.11],foam);
  components['minecraft:emitter_rate_instant'].num_particles=foam?3:7;
  components['minecraft:particle_lifetime_expression'].max_lifetime=foam?'.14 + .12*v.particle_random_1':'.25 + .22*v.particle_random_1';
  components['minecraft:particle_initial_speed']=foam?['math.random(-.25,.25)','math.random(.18,.6)','math.random(-.25,.25)']:['math.random(-1.1,1.1)','math.random(.6,1.9)','math.random(-1.1,1.1)'];
  components['minecraft:particle_appearance_tinting'].color=foam?['.45 + .47*v.particle_random_1','.77 + .18*v.particle_random_1','.79 + .08*v.particle_random_1',1]:[.83,.69,.49,1];
  write('resource_packs/particles/'+name+'.json',effect);
 }
 const drip=read(path.join(root,'resource_packs/particles/coast_foam.json'));
 drip.particle_effect.description.identifier=ns+'coast_drip';
 sprite(drip.particle_effect,'coast_drop',[.09,.14]);
 const dripComponents=drip.particle_effect.components;
 dripComponents['minecraft:emitter_rate_instant'].num_particles=2;
 dripComponents['minecraft:particle_initial_speed']=['math.random(-.1,.1)','-.65','math.random(-.1,.1)'];
 dripComponents['minecraft:particle_lifetime_expression'].max_lifetime=.42;
 write('resource_packs/particles/coast_drip.json',drip);
 for(const lang of ['es_ES','es_MX','en_US']){
  const es=lang!=='en_US',entries=[
   ['entity.'+ns+'coastal_crab.name',es?'Crustáceo costero':'Coastal Crustacean'],['item.'+ns+'molt_claw.name',es?'Pinza de muda':'Molted Claw'],
   ['item.'+ns+'molt_hook.name',es?'Gancho de muda':'Molt Grapple'],['action.interact.warland_venue.molt_hook',es?'Lanzar gancho':'Cast grapple']
  ];
  const file=path.join(root,'resource_packs/texts/'+lang+'.lang');
  const keys=new Set(entries.map(([k])=>k));
  const keep=fs.readFileSync(file,'utf8').trimEnd().split('\n').filter(line=>!keys.has(line.split('=')[0]));
  fs.writeFileSync(file,[...keep,...entries.map(([k,v])=>k+'='+v),''].join('\n'));
 }
}
