import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const round = n => Number(n.toFixed(6));
const preview = (root,rev) => path.join(root,'../previews/colosos_errantes/ataques_r0'+rev);
const timeKey = time => Number.isInteger(time) ? time.toFixed(1) : String(time);
const readVector = key => ['x','y','z'].map(axis => Number(key.data_points[0][axis]));

function sampleZ(track,t) {
  const i=track.findIndex(key=>key.time>=t);
  if(i<0)return readVector(track.at(-1))[2];
  if(i===0)return readVector(track[0])[2];
  const a=track[i-1],b=track[i],u=(t-a.time)/(b.time-a.time);
  return readVector(a)[2]*(1-u)+readVector(b)[2]*u;
}
function reflectBone(name) {
  return name.replace(/_(left|right)(?=_|$)/,(_,side)=>side==='left'?'_right':'_left');
}

function exportClip(clip,rig,headTrack,mirrored=false) {
  const bones={};
  for(const animator of Object.values(clip.animators)) {
    const bone=mirrored?reflectBone(animator.name):animator.name;
    assert.ok(rig.has(bone),bone);
    bones[bone]={};
    for(const channel of new Set(animator.keyframes.map(key=>key.channel))) {
      const keys=animator.keyframes.filter(key=>key.channel===channel).sort((a,b)=>a.time-b.time);
      // When factoring out root travel, the *relative* section curves can also
      // have a corner at a head key, even where the authored section held still.
      const times=keys.map(key=>key.time);
      const traveling=Boolean(headTrack && channel==='position' && /^(seg_\d+|cabeza)$/.test(bone));
      if(traveling)times.push(...headTrack.map(key=>key.time));
      let cursor=0;
      const frames={};
      for(const time of [...new Set(times)].sort((a,b)=>a-b)) {
        while(cursor+1<keys.length && keys[cursor+1].time<=time)cursor++;
        const a=keys[cursor],b=keys[cursor+1]??a;
        const u=a===b?0:Math.max(0,(time-a.time)/(b.time-a.time));
        assert.equal(a.interpolation,'linear');
        let [x,y,z]=readVector(a).map((v,j)=>v+(readVector(b)[j]-v)*u);
        if(traveling)z-=sampleZ(headTrack,time)-readVector(headTrack[0])[2];
        if(mirrored){
          if(channel==='position')x=-x;
          if(channel==='rotation'){y=-y;z=-z;}
        }
        // Blockbench's Bedrock exporter reverses X position, and X/Y rotation.
        const values=channel==='rotation'?[-x,-y,z]:channel==='position'?[-x,y,z]:[x,y,z];
        frames[timeKey(time)]=values.map(round);
      }
      bones[bone][channel]=frames;
    }
  }
  return {animation_length:clip.length,bones};
}

export function addAttackClips(root,write,type,geometry,animations,sounds,soundMap) {
  const source=JSON.parse(fs.readFileSync(path.join(preview(root,1),type+'.bbmodel'),'utf8'));
  const rig=new Set(geometry.bones.map(b=>b.name));
  assert.deepEqual(new Set(source.groups.map(g=>g.name)),rig);
  for(const clip of source.animations) {
    const pose=clip.name.split('.').at(-1);
    const head=pose==='emboscada'?Object.values(clip.animators).find(a=>a.name==='cabeza').keyframes
      .filter(k=>k.channel==='position').sort((a,b)=>a.time-b.time):undefined;
    const anim=exportClip(clip,rig,head);
    if(head){
      const base=sampleZ(head,0);
      const travel=Array.from({length:Math.round(clip.length*20)+1},(_,tick)=>round((base-sampleZ(head,tick/20))/16));
      write('src/config/ColossusAmbushPath.ts','// Avance de la cabeza en bloques a 20 Hz, exportado del clip R1.\nexport const ambushTravel = '+JSON.stringify(travel)+' as const;\n');
    }
    const name=type+'_'+pose,rel='sounds/warland_venue/'+name;
    const out=path.join(root,'resource_packs',rel+'.ogg');
    fs.mkdirSync(path.dirname(out),{recursive:true});
    execFileSync('ffmpeg',['-v','error','-nostdin','-y','-ss','0.32','-i',path.join(preview(root,2),pose+'.mp4'),'-t',String(clip.length),'-vn','-ac','1','-c:a','libvorbis','-q:a','4','-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',out]);
    sounds.sound_definitions['warland_venue.'+name]={category:'hostile',max_distance:48,sounds:[rel]};
    soundMap[pose]='warland_venue.'+name;
    anim.sound_effects={'0.0':{effect:pose}};
    animations[clip.name]=anim;
    if(pose==='desplome') {
      animations[clip.name+'_espejo']={...exportClip(clip,rig,undefined,true),sound_effects:anim.sound_effects};
    }
  }
}

const chitin=['813e2d','ad5530','c7783c','e19a52','f5bf71','f9da9a'];
const geode=['334a3c','466348','5b8056','7d9c69','a9bd85','d0d5aa','f0e4bf'];
const stone=['333a42','405259','45575e','66705d','5e6f51'];
const unit='(v.particle_age/v.particle_lifetime)';
const rand=(a,b)=>'math.random('+a+','+b+')';
const verticalCone=(lift,spread)=>[rand(-spread,spread),rand(lift[0],lift[1]),rand(-spread,spread)];

function emitter(name,{count,colors,size,life,velocity=[0,0,0],gravity=0,drag=0,radius=0,cloud=false,bright=false,alpha=1,spin=0,sprite}){
  // Each particle chooses one stable swatch for its lifetime.
  const rgb=colors.map(s=>[0,2,4].map(i=>round(parseInt(s.slice(i,i+2),16)/255)));
  const color=[0,1,2].map(i=>rgb.reduceRight((next,c,k)=>k===rgb.length-1?String(c[i]):
    'v.particle_random_1 < '+round((k+1)/rgb.length)+' ? '+c[i]+' : ('+next+')',''));
  const texture=sprite??(cloud?'humo_explosion':'geode_prism');
  const pixels=16;
  const ageFade='math.clamp((1-'+unit+')*3,0,1)';
  const components={
    'minecraft:emitter_lifetime_once':{active_time:.05},
    'minecraft:emitter_rate_instant':{num_particles:count},
    'minecraft:emitter_shape_sphere':{radius,direction:[0,1,0]},
    'minecraft:particle_lifetime_expression':{max_lifetime:life},
    'minecraft:particle_initial_speed':velocity,
    'minecraft:particle_motion_dynamic':{linear_acceleration:[0,gravity,0],linear_drag_coefficient:drag},
    'minecraft:particle_appearance_billboard':{size,facing_camera_mode:'lookat_xyz',uv:{texture_width:pixels,texture_height:pixels,uv:[0,0],uv_size:[pixels,pixels]}},
    'minecraft:particle_appearance_tinting':{color:[...color,alpha+' * '+ageFade]},
  };
  if(spin)components['minecraft:particle_initial_spin']={rotation:rand(-25,25),rotation_rate:rand(-spin,spin)};
  if(!bright)components['minecraft:particle_appearance_lighting']={};
  return {format_version:'1.10.0',particle_effect:{description:{identifier:'warland_venue:'+name,basic_render_parameters:{material:'particles_blend',texture:'textures/particle/'+texture}},components}};
}

export function writeAttackParticles(root,write) {
  for(const sprite of ['grano_coloso','esquirla_geoda']) {
    fs.copyFileSync(path.join(root,'assets/colossi',sprite+'.png'),path.join(root,'resource_packs/textures/particle',sprite+'.png'));
  }
  const puff=(s)=>[1.23,1].map(k=>k*s+'*(0.29+1.25*math.sqrt('+unit+'))*(0.7+v.particle_random_2*0.6)');
  const grain='0.065 + 0.065*v.particle_random_2';
  const presets={
    latigazo_ambar:{sprite:'chitin_plate',count:4,colors:chitin.slice(2),life:.36,radius:.15,size:[.1,.1],velocity:verticalCone([.5,1.7],2),gravity:-5,bright:true},
    emboscada_aviso:{sprite:'coast_grit',count:3,colors:chitin.slice(0,4),life:.43,radius:.1,size:[.095,.095],velocity:verticalCone([.7,2],.6),gravity:-6},
    emboscada_granos:{sprite:'coast_grit',count:146,colors:chitin.slice(1),life:'1.03 + 0.48*v.particle_random_3',radius:.65,size:[grain,grain],velocity:verticalCone([7.2,13],3.4),gravity:-17,spin:190},
    emboscada_polvo:{count:26,colors:chitin.slice(2,5),life:rand(.53,.90),radius:.55,size:puff(.57),velocity:verticalCone([1,2.6],3.5),drag:1.6,cloud:true,alpha:.56,spin:35},
    desplome_aviso:{sprite:'strata_crack',count:3,colors:stone,life:.38,radius:.14,size:[.1,.08],velocity:verticalCone([.5,1.4],1),gravity:-4},
    desplome_humo:{count:24,colors:[...stone.slice(1),geode[4]],life:rand(.83,1.2),radius:.75,size:puff(.85),velocity:verticalCone([1.6,3.3],3.4),drag:1,cloud:true,alpha:.72,spin:35},
    desplome_lascas:{sprite:'gorilla_basalt',count:7,colors:stone,life:rand(.55,.83),radius:.45,size:[grain,grain],velocity:verticalCone([2.4,5.2],3.5),gravity:-14,spin:160},
    mortero_carga:{count:4,colors:geode.slice(3),life:.35,radius:.4,size:[.11,.15],velocity:verticalCone([.5,1.8],.65),bright:true},
    mortero_esquirla:{count:1,sprite:'esquirla_geoda',colors:['ffffff'],life:.23,size:['0.24-0.18*'+unit,'0.44-0.35*'+unit],bright:true,spin:170},
    mortero_marca:{count:1,sprite:'strata_crack',colors:geode.slice(-1),life:.52,size:[.26,.14],bright:true},
    mortero_impacto:{count:12,colors:geode.slice(2),life:.47,radius:.25,size:[.14,.19],velocity:verticalCone([1.5,3.3],3.8),gravity:-8,bright:true,spin:100},
  };
  for(const [key,params] of Object.entries(presets))write('resource_packs/particles/'+key+'.json',emitter(key,params));
}
