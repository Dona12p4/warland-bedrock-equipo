// Export the approved studio rig and original, linearly baked 60 fps clips.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {HERALD_ATTACKS} from '../src/core/HeraldDuel.ts';
import {bedrockCube} from './colossus_gear_assets.mjs';
import {HERALD_ENTRANCE,heraldEntryPush} from '../src/config/HeraldEntrance.ts';

const stem='rift_herald';
const position=([x,y,z])=>[-x,y,z];
const rotation=([x,y,z])=>[-x,-y,z];
export function riftGeometry(bb,id=stem,{boundsWidth=11,boundsHeight=5,boundsOffset=[0,1.8,0]}={}){
  const groups=new Map(bb.groups.map(g=>[g.uuid,g]));
  const cubes=new Map(bb.elements.map(e=>[e.uuid,e]));
  const bones=[];
  function visit(node,parent){
    const group=groups.get(node.uuid);
    const bone={name:group.name,pivot:position(group.origin)};
    bones.push(bone);
    if(parent)bone.parent=parent;
    if(group.rotation.some(Number))bone.rotation=rotation(group.rotation);
    for(const child of node.children){
      if(typeof child==='string')(bone.cubes??=[]).push(bedrockCube(cubes.get(child),0));
      else visit(child,bone.name);
    }
  }
  for(const node of bb.outliner)visit(node);
  assert.equal(bones.reduce((n,b)=>n+(b.cubes?.length??0),0),bb.elements.length);
  if(id===stem){
    const sword=bones.find(b=>b.name==='espada');
    const [x,y,z]=sword.pivot;
    sword.locators={punta:[x,y-25,z]};
  }
  const description={identifier:'geometry.warland_venue.'+id,texture_width:bb.resolution.width,
    texture_height:bb.resolution.height,visible_bounds_width:boundsWidth,visible_bounds_height:boundsHeight,visible_bounds_offset:boundsOffset};
  return {format_version:'1.16.0','minecraft:geometry':[{description,bones}]};
}
export function exportClip(clip){
  const bones={};
  for(const track of Object.values(clip.animators)){
    const bone={};
    for(const frame of track.keyframes){
      assert.equal(frame.interpolation,'linear');
      const ch=frame.channel,p=frame.data_points[0],vector=[+p.x,+p.y,+p.z];
      assert.ok(vector.every(Number.isFinite));
      assert.ok(ch==='position'||ch==='rotation');
      (bone[ch]??={})[frame.time]=ch==='position'?position(vector):rotation(vector);
    }
    bones[track.name]=bone;
  }
  return {animation_length:clip.length,...(clip.loop==='loop'?{loop:true}:{}),bones};
}
export function buildRiftHerald(root,write){
  const bb=JSON.parse(fs.readFileSync(path.join(root,'../previews/heraldo_del_eclipse/revision_08/heraldo_del_eclipse.bbmodel'),'utf8'));
  const dest=path.join(root,'resource_packs/textures/entity/warland_venue',stem+'.png');
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  assert.equal(bb.textures.length,1);
  assert.ok(bb.textures[0].source.startsWith('data:image/png;base64,'));
  fs.writeFileSync(dest,Buffer.from(bb.textures[0].source.split(',')[1],'base64'));
  write('resource_packs/models/entity/'+stem+'.geo.json',riftGeometry(bb));

  const prefix='animation.warland_venue.heraldo.';
  const animations=Object.fromEntries(bb.animations.map(clip=>[clip.name,exportClip(clip)]));
  const entry=animations[prefix+'entrada'];
  // Place the visual at the hitbox when the entrance ends, preserving the full stride.
  const travel=entry.bones.raiz.position;
  const finish=travel[entry.animation_length][2];
  for(const [time,p] of Object.entries(travel))p[2]-=finish+16*heraldEntryPush(+time);
  const clock=`q.property('${HERALD_ENTRANCE.clock}')`;
  // Interpolate between snapshots and bound prediction to one packet interval.
  entry.anim_time_update=`${clock} < 0 ? q.life_time : math.clamp(q.anim_time + q.delta_time, ${clock} * 0.05, (${clock} + 4) * 0.05)`;
  entry.loop='hold_on_last_frame';
  for(const {name,contact:tick,end} of Object.values(HERALD_ATTACKS)){
    const contact=tick/20;
    const strike=animations[prefix+name];
    assert.equal(strike.animation_length,end/20);
    strike.loop='hold_on_last_frame';
    strike.particle_effects={[contact]:[{effect:'esquirlas',locator:'punta',bind_to_actor:false},
      {effect:'polvo',locator:'punta',bind_to_actor:false}]};
    strike.sound_effects={[contact]:{effect:'golpe'}};
  }
  write('resource_packs/animations/'+stem+'.animation.json',JSON.stringify({format_version:'1.8.0',animations})+'\n');
}
