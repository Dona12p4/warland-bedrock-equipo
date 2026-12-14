import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const resource='resource_packs/';
const effect=(id,texture,texels,size,life,rgb,rise=0)=>({
  format_version:'1.10.0',
  particle_effect:{
    description:{
      identifier:'warland_venue:'+id,
      basic_render_parameters:{material:'particles_blend',texture:'textures/particle/'+texture},
    },
    components:{
      'minecraft:emitter_lifetime_once':{active_time:.05},
      'minecraft:emitter_rate_instant':{num_particles:1},
      'minecraft:emitter_shape_point':{direction:[0,1,0]},
      'minecraft:particle_initial_speed':rise,
      'minecraft:particle_lifetime_expression':{max_lifetime:life},
      'minecraft:particle_motion_dynamic':{linear_acceleration:[0,0,0]},
      'minecraft:particle_appearance_billboard':{
        size,facing_camera_mode:'lookat_xyz',
        uv:{texture_width:texels,texture_height:texels,uv:[0,0],uv_size:[texels,texels]},
      },
      // Leave light sampling off so the shape stays legible on an unlit shore.
      'minecraft:particle_appearance_tinting':{
        color:{gradient:{'0.0':[...rgb,1],'0.7':[...rgb,.94],'1.0':[...rgb,0]},
          interpolant:'variable.particle_age / variable.particle_lifetime'},
      },
    },
  },
});

const profiles={
  coloso_fase:[[0,.33,106,53],[.24,.54,88,43]],
  gorilla_carga:[[0,.16,90,62],[.2,.22,84,54]],
  gorilla_salto:[[0,.6,87,46]],
  gorilla_manotazo:[[0,.32,118,66]],
};
const sampleRate=22050;
const tau=2*Math.PI;

// Deterministic low percussion with a very short filtered-noise texture.
function cue(pulses){
  const length=Math.ceil(sampleRate*Math.max(...pulses.map(([start,duration])=>start+duration)));
  const pcm=Buffer.alloc(length*2);
  let seed=124701,noise=0;
  for(let i=0;i<length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    noise=.94*noise+.06*(seed/2147483648-1);
    let value=0;
    for(const [start,duration,high,low] of pulses){
      const t=i/sampleRate-start;
      if(t<0||t>=duration)continue;
      const u=t/duration,phase=tau*(high*t+(low-high)*t*u/2);
      const volume=Math.min(1,t/.018)*(1-u)**1.8;
      value+=volume*(.44*Math.sin(phase)+.14*Math.sin(phase*2)+.16*noise);
    }
    pcm.writeInt16LE(Math.round(value*32767),i*2);
  }
  return pcm;
}

function writeLeaf(root){
  const rows=[
    '......##',
    '.....###',
    '...#####',
    '..###o#.',
    '.###o##.',
    '.#o###..',
    'oo##....',
    'o.......',
  ];
  const pixels=Buffer.from(rows.flatMap(row=>[...row].flatMap(c=>c==='#'?[235,255,216,255]:c==='o'?[255,255,245,255]:[0,0,0,0])));
  const file=path.join(root,resource,'textures/particle/gorilla_leaf.png');
  fs.mkdirSync(path.dirname(file),{recursive:true});
  execFileSync('ffmpeg',['-nostdin','-v','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size','8x8',
    '-i','pipe:0','-frames:v','1','-threads','1',file],{input:pixels});
}

// A burst is simulated by the client. The server only emits a material and
// a species accent per impact, never a timer or a world entity per fragment.
function writeImpactParticles(write){
  for(const [name,texture,rgb,size,count] of [
    ['stone','gorilla_basalt',[.68,.71,.74],.125,6],
    ['dirt','coast_grit',[.79,.53,.32],.18,6],
    ['grass','gorilla_leaf',[.59,.78,.30],.125,5],
    ['sand','coast_grit',[1,.86,.56],.19,6],
    ['snow','coast_grit',[.84,.94,1],.16,6],
    ['wood','chitin_plate',[.80,.60,.35],.105,5],
    ['water','coast_drop',[.45,.92,1],.13,6],
    ['lava','coast_drop',[1,.54,.11],.10,4],
    ['prism','geode_prism',[.59,.97,.76],.20,3],
    ['plate','chitin_plate',[1,.62,.27],.18,3],
    ['leaf','gorilla_leaf',[.90,.77,.28],.17,3],
    ['feather','owl_feather',[.81,.97,1],.19,3],
  ]){
    const id='impact_'+name;
    const flutter=texture==='owl_feather'||texture==='gorilla_leaf';
    const width=size+'*(.66+.65*v.particle_random_1)';
    const fx=effect(id,texture,texture==='gorilla_leaf'?8:16,[width,width],
      flutter?'.58+.25*v.particle_random_2':'.32+.16*v.particle_random_2',rgb);
    const c=fx.particle_effect.components;
    c['minecraft:emitter_rate_instant'].num_particles=count;
    c['minecraft:particle_initial_speed']=['math.random(-2.7,2.7)','math.random(1.9,3.6)','math.random(-2.7,2.7)'];
    c['minecraft:particle_motion_dynamic']={linear_acceleration:[0,flutter?-6:-12,0],linear_drag_coefficient:flutter?1.7:.55};
    if(texture!=='coast_drop')c['minecraft:particle_initial_spin']={rotation:'math.random(-65,65)',rotation_rate:'math.random(-230,230)'};
    if(count>3&&name!=='lava')c['minecraft:particle_appearance_lighting']={};
    write(resource+'particles/'+id+'.json',fx);
  }
}

export function buildGorillaTelegraphs(root,write){
  writeImpactParticles(write);
  writeLeaf(root);
  execFileSync('python3',[path.join(import.meta.dirname,'colossus_sprites.py'),path.join(root,resource,'textures/particle')]);
  for(const [name,texture,texels,size,life,color,rise] of [
    ['coloso_hoja','gorilla_leaf',8,[.22,.22],.89,[1,.73,.24],.86],
    ['owl_wind','owl_gust',16,[.32,.19],.35,[.64,.94,1],.32],
    ['coloso_placa','chitin_plate',16,[.19,.24],.89,[1,.7,.24],.86],
    ['coloso_gota','coast_drop',16,[.16,.24],.89,[1,.83,.42],.86],
    ['coloso_pluma','owl_feather',16,[.23,.26],.89,[1,.85,.51],.86],
    ['coloso_dorado','geode_prism',16,[.19,.24],.89,[1,.75,.27],.86],
    ['estela_geode','grano_coloso',8,[.11,.11],.48,[.27,1,.74],.32],
    ['estela_chitin','grano_coloso',8,[.11,.11],.48,[1,.48,.22],.32],
    ['estela_astral_light','onda_astral',8,[.11,.11],.48,[.57,.89,1],.32],
    ['estela_astral_dark','onda_astral',8,[.11,.11],.48,[.75,.39,1],.32],
    ['coloso_marca','strata_crack',16,[.21,.21],.36,[1,.15,.08],.52],
    ['coloso_abertura','opening_glint',16,[.22,.22],.20,[.53,1,.48],.63],
    ['gorilla_carga','gorilla_leaf',8,[.28,.24],.58,[.71,1,.52],.14],
    ['gorilla_salto','strata_crack',16,[.21,.21],.66,[1,.78,.30],0],
    ['gorilla_manotazo','humo_explosion',16,[.30,.21],.54,[1,.86,.67],.22],
    ['gorilla_roca','gorilla_basalt',16,[.39,.36],.22,[.91,.78,.60],0],
  ])write(resource+'particles/'+name+'.json',effect(name,texture,texels,size,life,color,rise));

  const filename=resource+'sounds/sound_definitions.json';
  const sounds=JSON.parse(fs.readFileSync(path.join(root,filename),'utf8'));
  for(const [name,pulses] of Object.entries(profiles)){
    const relative='sounds/warland_venue/'+name,file=path.join(root,resource,relative+'.ogg');
    fs.mkdirSync(path.dirname(file),{recursive:true});
    execFileSync('ffmpeg',['-nostdin','-v','error','-y','-f','s16le','-ar',String(sampleRate),'-ac','1','-i','pipe:0',
      '-c:a','libvorbis','-q:a','4','-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',file],{input:cue(pulses)});
    sounds.sound_definitions['warland_venue.'+name]={category:'hostile',min_distance:3,max_distance:26,sounds:[relative]};
  }
  write(filename,sounds);
}
