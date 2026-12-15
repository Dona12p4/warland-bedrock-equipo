import {equipmentMenu} from './menu_category.mjs';
import {astralCoreRepair} from './astral_core_repair.mjs';
// Export the approved Blockbench meshes; material atlases are the embedded originals.
import fs from 'node:fs';
import {COLOSSUS_GEAR_CONFIG as gear,armorText,armorTextKey} from '../src/config/ColossusGear.ts';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const root=path.resolve(import.meta.dirname,'..');
const studies=path.resolve(root,'../previews/equipo_colosos');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const asset=(revision,line,file)=>read(path.join(studies,'revision_0'+revision,line,file+'.bbmodel'));
const ns='warland_meteor:',anim='animation.warland_venue.';
const parts=[
  ['casco','helmet','head','armor_head',5,407,'Casco','Helmet','helmet'],
  ['peto','chestplate','chest','armor_torso',10,592,'Peto','Chestplate','chest'],
  ['grebas','leggings','legs','armor_legs',8,555,'Pantalones','Leggings','leg'],
  ['botas','boots','feet','armor_feet',5,481,'Botas','Boots','boot'],
];
const clean=n=>Number(n.toFixed(5));
const translate=(p,dy=0)=>[-p[0],p[1]+dy,p[2]].map(clean);
const rot=p=>[-p[0],-p[1],p[2]].map(clean);
function cube(e,dy){
  assert.equal(e.type,'cube');
  const faces=Object.entries(e.faces).map(([key,face])=>{
    assert.equal(face.texture,0);assert.ok(!face.rotation);
    const [l,t,r,b]=face.uv,flipped=key==='up'||key==='down';
    return [key,{uv:flipped?[r,b]:[l,t],uv_size:flipped?[l-r,t-b]:[r-l,b-t]}];
  });
  const c={origin:translate([e.to[0],e.from[1],e.from[2]],dy),size:e.to.map((n,i)=>clean(n-e.from[i])),uv:Object.fromEntries(faces)};
  assert.ok(c.size.every(n=>n>0));
  if(e.rotation?.some(n=>n!==0)){c.pivot=translate(e.origin,dy);c.rotation=rot(e.rotation);}
  return c;
}
export {cube as bedrockCube};
function geometry(id,bb,bones){
  return {format_version:'1.16.0','minecraft:geometry':[{description:{identifier:'geometry.warland_venue.'+id,
    texture_width:bb.resolution.width,texture_height:bb.resolution.height,visible_bounds_width:3.2,visible_bounds_height:4.6,visible_bounds_offset:[0,1,0]},bones}]};
}
function extract(bb,id){
  assert.equal(bb.textures.length,1);
  const src=bb.textures[0].source;
  assert.ok(src.startsWith('data:image/png;base64,'));
  const rel='textures/entity/warland_venue/'+id, dest=path.join(root,'resource_packs',rel+'.png');
  fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,Buffer.from(src.split(',')[1],'base64'));
  return rel;
}
const skeleton=[
  ['root',[0,0,0]],['waist',[0,12,0],'root'],['body',[0,24,0],'waist'],
  ['head',[0,24,0],'body'],['rightArm',[-5,22,0],'body'],['leftArm',[5,22,0],'body'],
  ['rightLeg',[-1.9,12,0],'root'],['leftLeg',[1.9,12,0],'root']
];
// Ajustes de caja del equipo (WARLAND 0.8.104): origen y tamaño por cubo, sobre la geometría del estudio.
const teamTweaks=JSON.parse(fs.readFileSync(path.join(import.meta.dirname,'armor_equipo_ajustes.json'),'utf8'));
function applyTeamTweaks(id,geo){
  const bones=geo['minecraft:geometry'][0].bones;
  for(const [bone,cube,origin,size] of teamTweaks[id]??[]){
    const target=bones[bone]?.cubes?.[cube];assert.ok(target,id+' cubo '+bone+'/'+cube);
    target.origin=origin;target.size=size;
  }
}
function armorGeometry(id,bb,piece){
  const group=new Map(bb.groups.map(g=>[g.uuid,g])),elements=new Map(bb.elements.map(e=>[e.uuid,e]));
  const bones=new Map(skeleton.map(([name,pivot,parent])=>[name,{name,pivot,...(parent?{parent}:{})}]));
  let count=0;
  function visit(node){
    const g=group.get(node.uuid);
    assert.ok(!g.rotation?.some(Number));
    let bone=piece==='casco'?'head':'body';
    // Reflecting Blockbench X during export also reflects which geometric limb occupies each side.
    if(/(brazo|muslo|pie)(rna)?_(der|izq)$/.test(g.name)){
      const side=g.origin[0]>0?'right':'left';
      bone=side+(g.name.includes('brazo')?'Arm':'Leg');
    }
    for(const child of node.children){
      if(typeof child!=='string'){visit(child);continue;}
      const e=elements.get(child);assert.ok(e,child);
      (bones.get(bone).cubes??=[]).push(cube(e,0));count++;
    }
  }
  const node=bb.outliner.find(n=>group.get(n.uuid).name===piece);
  visit(node);assert.ok(count>0);
  if(piece==='botas'||piece==='grebas')for(const n of ['rightLeg','leftLeg'])assert.ok(bones.get(n).cubes?.length,id+' '+n);
  if(piece==='peto')for(const n of ['rightArm','leftArm','body'])assert.ok(bones.get(n).cubes?.length,id+' '+n);
  const used=new Set();
  for(let bone of bones.values())if(bone.cubes?.length)while(bone){used.add(bone.name);bone=bones.get(bone.parent);}
  return geometry(id,bb,[...bones.values()].filter(b=>used.has(b.name)));
}
const radians=Math.PI/180;
function axis(i,a){const c=Math.cos(a*radians),s=Math.sin(a*radians);
  return i===0?[[1,0,0],[0,c,-s],[0,s,c]]:i===1?[[c,0,s],[0,1,0],[-s,0,c]]:[[c,-s,0],[s,c,0],[0,0,1]];}
const mult=(a,b)=>a.map(row=>row.map((_,j)=>row.reduce((v,n,k)=>v+n*b[k][j],0)));
const inv=a=>a[0].map((_,i)=>a.map(r=>r[i]));
const slotSpace=first=>first?mult(mult(axis(2,115),mult(axis(1,45),axis(0,-95))),axis(0,-125)):axis(0,-107);
const studioRest=(hammer,first)=>first?(hammer?[-27,90,9]:[-29,154,10]):[-47,hammer?90:7,26];
function studioMatrix(hammer,first,offset=[0,0,0]){
  const [x,y,z]=studioRest(hammer,first).map((v,i)=>v+offset[i]);
  return mult(axis(2,z),mult(axis(0,x),axis(1,y)));
}
function boneRotation(m){
  const bb=[Math.atan2(m[2][1],m[2][2]),Math.asin(Math.max(-1,Math.min(1,-m[2][0]))),Math.atan2(m[1][0],m[0][0])];
  return rot(bb.map(n=>n/radians));
}
function heldRotation(hammer,first){
  return boneRotation(mult(inv(slotSpace(first)),studioMatrix(hammer,first)));
}
// Same rotation has two Euler representations. Keep the nearer one before linear interpolation.
function continuousEuler(current,previous){
  return [current,[current[0]+180,-180-current[1],current[2]+180]]
    .map(e=>e.map((v,i)=>v+360*Math.round((previous[i]-v)/360)))
    .sort((a,b)=>a.reduce((d,n,i)=>d+(n-previous[i])**2-(b[i]-previous[i])**2,0))[0];
}
function baseItem(id,durability,slot){
  return {format_version:'1.26.20','minecraft:item':{description:{identifier:ns+id,menu_category:equipmentMenu(ns+id)},components:{
    'minecraft:icon':{textures:{default:'warland_meteor_'+id}},
    'minecraft:display_name':{value:'item.'+ns+id+'.name'},'minecraft:max_stack_size':1,
    'minecraft:durability':{max_durability:durability},'minecraft:enchantable':{slot,value:15},
    'minecraft:repairable':{repair_items:[{items:[ns+id],repair_amount:'context.other->query.remaining_durability'},astralCoreRepair]},
  }}};
}
function wearable(id,texture,part,animations={}){
  const common={identifier:ns+id,geometry:{default:'geometry.warland_venue.'+id},textures:{default:texture,enchanted:'textures/misc/enchanted_'+(part?'actor':'item')+'_glint'}};
  const details=part?{materials:{default:'armor',enchanted:'armor_enchanted'},animations:{offset:'animation.armor.'+part[1]+'.offset'},
    scripts:{parent_setup:'v.'+part[8]+'_layer_visible = 0.0;',animate:['offset']},
    render_controllers:['controller.render.armor']}:{materials:{default:'entity_alphatest',enchanted:'entity_alphatest_glint'},
    animations,scripts:weaponScripts(id),render_controllers:['controller.render.item_default']};
  return {format_version:part?'1.10.0':'1.20.60','minecraft:attachable':{description:{...common,...details}}};
}
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const dual=(fp,tp)=>fp===tp?clean(fp):'v.is_first_person ? '+clean(fp)+' : '+clean(tp);
function weaponScripts(id){
  const owner='c.owning_entity->',length=id==='telluric_hammer'?2.4:2.85;
  return {
    initialize:[`v.gear_equipped_at = (${owner}q.life_time);`],
    pre_animation:[[
      `t.now = (${owner}q.life_time);`,
      `t.start = ((${owner}v.venue_${id}_cast_at) ?? -9999.0);`,
      `t.remaining = (${owner}q.cooldown_time_remaining('warland_venue:${id}_gesture'));`,
      // The player clip timestamp travels to observers; owner cooldown covers the local hand.
      `t.elapsed = t.start > 0.0 && t.start >= v.gear_equipped_at - 0.06 && t.now - t.start >= 0.0 && t.now - t.start <= ${length} ? t.now - t.start : (t.remaining > 0.0 && t.now - v.gear_equipped_at + 0.06 >= ${length} - t.remaining ? ${length} - t.remaining : -1.0);`,
      'v.gear_phase = t.elapsed;'
    ].join(' ')],
    animate:[{held_first:'c.is_first_person'},{held_third:'!c.is_first_person'},
      {cast_first:'c.is_first_person && v.gear_phase >= 0.0'},{cast_third:'!c.is_first_person && v.gear_phase >= 0.0'}],
  };
}
// R3 hammer / R2 staff in the original preview coordinate system (x right, y up, -z forward).
function studioMotion(hammer,time){
  if(hammer){
    const lift=smooth((time-.28)/.62),strike=smooth((time-.96)/.2),back=smooth((time-1.34)/1.05),pull=4*back*(1-back);
    return {arm:[-108*lift+105*strike+3*back-24*pull,0,0],torso:0,
      hand:[-81*(strike-back),0,-13*(lift-strike)-26*(strike-back)],
      fp:[38*lift-114*strike+76*back,0,8*(lift-strike)],
      shift:[.04*lift-.14*strike+.10*back+.045*pull,.19*(lift-strike)-.526*(strike-back)+.055*pull,.12*lift-.35*strike+.23*back+.12*pull]};
  }
  const charge=smooth((time-.22)/.81),down=smooth((time-1.19)/.17),back=smooth((time-1.9)/.92),settle=smooth((time-1.36)/.22);
  const wind=charge-down,hold=down-back,recoil=down-settle;
  return {arm:[-112*wind-52*hold+10*recoil,0,-16*wind+8*hold],torso:-17*wind+9*hold,
    hand:[12*wind-72*hold-10*recoil,0,12*wind-15*hold],
    fp:[33*wind-48*hold-9*recoil,15*wind-12*hold,22*wind-10*hold],
    shift:[.075*wind-.18*hold,.055*wind-.22*hold,-.14*wind-.34*hold]};
}
function castClips(id,hammer){
  const length=hammer?2.4:2.84;
  const arm={rotation:{}},body={rotation:{}};
  const fp={rotation:{},position:{}},tp={rotation:{}};
  const rests=[studioMatrix(hammer,true),studioMatrix(hammer,false)],last=[[0,0,0],[0,0,0]];
  for(let i=0;i<=Math.round(length*25);i++){
    const time=i/25,t=time.toFixed(2),v=studioMotion(hammer,time);
    arm.rotation[t]=v.arm.map(n=>dual(0,n));body.rotation[t]=[0,dual(0,v.torso),0];
    for(const [j,track] of [fp,tp].entries()){
      const target=studioMatrix(hammer,j===0,j===0?v.fp:v.hand);
      const angles=boneRotation(mult(inv(rests[j]),target));
      const local=continuousEuler(angles,last[j]);
      track.rotation[t]=local.map(clean);last[j]=local;
    }
    const localShift=inv(slotSpace(true)).map(row=>row.reduce((sum,a,k)=>sum+a*v.shift[k]*16,0));
    fp.position[t]=translate(localShift);
  }
  const cast=track=>({loop:'hold_on_last_frame',animation_length:length,anim_time_update:'v.gear_phase',bones:{gear_art:{rotation:track.rotation},...(track.position?{gear_pose:{position:track.position}}:{})}});
  return {
    [anim+id+'.cast_first']:cast(fp),[anim+id+'.cast_third']:cast(tp),
    [anim+id+'.ability']:{animation_length:length,timeline:{'0.0':[`v.venue_${id}_cast_at = q.life_time;`]},
      bones:{rightArm:arm,...(hammer?{}:{body})}},
  };
}
function diveClips(){
  return Object.fromEntries(['dive','rise'].map(name=>{
    const diving=name==='dive';
    // Both tracks are finite in case the old client loses an emergence packet.
    const keys=diving?{'0.0':[0,0,0],'0.22':[0,-32,0],'2.50':[0,-32,0],'2.68':[0,0,0]}:{'0.0':[0,-32,0],'0.18':[0,0,0]};
    return [anim+'chitin_armor.'+name,{animation_length:diving?2.68:.18,bones:{root:{position:keys}}}];
  }));
}
export function buildColossusGear(write){
  const animations={...diveClips()};
  const atlas=read(path.join(root,'resource_packs/textures/item_texture.json'));
  const labels={};
  const emit=(id,item,geo,attach,es,en)=>{
    write('behavior_packs/items/'+id+'.json',item);write('resource_packs/models/entity/'+id+'.geo.json',geo);
    write('resource_packs/attachables/'+id+'.json',attach);
    atlas.texture_data['warland_meteor_'+id]={textures:'textures/items/warland_meteor_'+id};labels[id]=[es,en];
  };
  for(const [line,material,revision,weapon,source] of [
    ['geoda','geode',5,'telluric_hammer','martillo'],['quitina','chitin',4,'chitin_staff','baculo'],
    ['luz','astral_light',1],['oscuridad','astral_dark',1],
  ]){
    const armor=weapon?asset(revision,line,'armadura'):read(path.resolve(studies,'../armaduras_astrales/revision_01',line+'.bbmodel'));
    const tex=extract(armor,material+'_armor'),hammer=material==='geode';
    let total=0;
    for(const part of parts){
      const [piece,suffix,equip,enchant,protection,wear,es,en]=part,id=material+'_'+suffix;
      const it=baseItem(id,wear,enchant),comp=it['minecraft:item'].components;
      comp['minecraft:wearable']={slot:'slot.armor.'+equip,protection};comp['minecraft:fire_resistant']={value:true};
      const geo=armorGeometry(id,armor,piece);
      applyTeamTweaks(id,geo);
      total+=geo['minecraft:geometry'][0].bones.reduce((n,b)=>n+(b.cubes?.length??0),0);
      const spanish=es+(hammer?(suffix==='boots'?' sísmicas':suffix==='leggings'?' sísmicos':' sísmico')+' de Geoda':' del Ciempiés');
      const light=material==='astral_light';
      emit(id,it,geo,wearable(id,tex,part),weapon?spanish:es+(light?' de Luz':' de la Oscuridad'),
        (weapon?(hammer?'Seismic Geode ':'Centipede '):(light?'Astral Light ':'Astral Darkness '))+en);
    }
    assert.equal(total,armor.elements.length,material);
    if(!weapon)continue;
    const tool=asset(1,line,source),grip=[0,24,0];
    const geo=geometry(weapon,tool,[{name:'gear_grip',pivot:grip,rotation:[125,0,0],binding:'q.item_slot_to_bone_name(c.item_slot)'},
      {name:'gear_pose',parent:'gear_grip',pivot:grip},{name:'gear_art',parent:'gear_pose',pivot:grip,cubes:tool.elements.map(e=>cube(e,24))}]);
    const aliases={};
    for(const [label,first] of [['held_first',true],['held_third',false]]){
      const key=anim+weapon+'.'+label;aliases[label]=key;
      animations[key]={loop:true,bones:{gear_pose:{rotation:heldRotation(hammer,first),position:first?[.66,2.19,.86]:[0,2.46,-1.33],scale:first?.8:1}}};
    }
    for(const mode of ['cast_first','cast_third'])aliases[mode]=anim+weapon+'.'+mode;
    Object.assign(animations,castClips(weapon,hammer));
    const it=baseItem(weapon,hammer?2031:1561,hammer?'axe':'sword'),comp=it['minecraft:item'].components;
    Object.assign(comp,{'minecraft:hand_equipped':{value:true},'minecraft:interact_button':false,'minecraft:can_destroy_in_creative':{value:false},
       'minecraft:damage':{value:(hammer?gear.hammer.base:gear.staff.base)-1},'minecraft:use_modifiers':{use_duration:72000,movement_modifier:1,emit_vibrations:false},'warland_venue:colossus_gear_use':{}});
    if(hammer)comp['minecraft:fire_resistant']={value:true};
    emit(weapon,it,geo,wearable(weapon,extract(tool,weapon),null,aliases),hammer?'Martillo Telúrico':'Báculo de Quitina',hammer?'Telluric Hammer':'Chitin Staff');
  }
  write('resource_packs/textures/item_texture.json',atlas);
  write('resource_packs/animations/colossus_gear.animation.json',{format_version:'1.8.0',animations});
  for(const locale of ['es_ES','es_MX','en_US']){
    const file=path.join(root,'resource_packs/texts',locale+'.lang');
    const descriptions=Object.entries(armorText).flatMap(([set,lines])=>lines.map((row,i)=>armorTextKey(set,i)+'='+row[locale==='en_US'?1:0]));
    const retained=fs.readFileSync(file,'utf8').split('\n').filter(l=>!l.startsWith('warland_venue.armor.')&&!Object.keys(labels).some(id=>l.startsWith('item.'+ns+id+'.name='))).join('\n').trimEnd();
    fs.writeFileSync(file,retained+'\n'+Object.entries(labels).map(([id,names])=>'item.'+ns+id+'.name='+names[locale==='en_US'?1:0]).concat(descriptions).join('\n')+'\n');
  }
  execFileSync('python3',[path.join(root,'tools/colossus_gear_icons.py')]);
  writeParticleAssets(write);
}
function writeParticleAssets(write){
  const prefix='minecraft:',particle=(id,texture,components)=>write('resource_packs/particles/'+id+'.json',{format_version:'1.10.0',particle_effect:{
    description:{identifier:'warland_venue:'+id,basic_render_parameters:{material:'particles_alpha',texture:'textures/particle/'+texture}},
    components:{[prefix+'emitter_lifetime_once']:{active_time:.05},[prefix+'emitter_shape_point']:{},...components}}});
  particle('chitin_jaw','chitin_mandibles',{
    'minecraft:emitter_rate_instant':{num_particles:1},'minecraft:particle_lifetime_expression':{max_lifetime:.68},
    'minecraft:particle_appearance_billboard':{size:[.58,.52],facing_camera_mode:'lookat_y',uv:{texture_width:512,texture_height:32,flipbook:{
      base_UV:[0,0],size_UV:[32,32],step_UV:[32,0],frames_per_second:24,max_frame:16,stretch_to_lifetime:true,loop:false}}},
    'minecraft:emitter_shape_point':{offset:[0,.47,0]},'minecraft:particle_appearance_lighting':{}});
  particle('chitin_trail','grano_coloso',{
    'minecraft:emitter_rate_instant':{num_particles:6},'minecraft:particle_lifetime_expression':{max_lifetime:'.28 + v.particle_random_1 * .22'},
    'minecraft:particle_initial_speed':['math.random(-.9,.9)','math.random(.4,1.3)','math.random(-.9,.9)'],
    'minecraft:particle_motion_dynamic':{linear_acceleration:[0,-5.2,0]},
    'minecraft:particle_appearance_billboard':{size:[.09,.07],facing_camera_mode:'lookat_xyz',uv:{texture_width:8,texture_height:8,uv:[0,0],uv_size:[8,8]}},
    'minecraft:particle_appearance_tinting':{color:['v.color.r','v.color.g','v.color.b',1]},'minecraft:particle_appearance_lighting':{}});
}
