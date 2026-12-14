// Local effects for the short trial. Timings are ticks on the existing Bedrock clips.
// A locator sits on the skin in bind-pose coordinates, in sixteenths of a block.
const profiles={
  geode_colossus:{
    texture:'geode_prism',tint:[.54,1,.92],size:.24,
    points:{
      rear:['crystal_04',10,74,13],crest:['crystal_01',-4,85,2],front:['crystal_00',8,80,-8],
      left:['front_left_foot',-19,3,-29],right:['front_right_foot',19,3,-29],
    },
    rage:[[8,'rear'],[11,'crest'],[14,'front'],[21,'crest']],
    special:[[17,'rear'],[20,'crest'],[23,'front'],[26,'left'],[27,'right'],[32,'crest']],
  },
  astral_centipede:{
    texture:'chitin_plate',tint:[1,.76,.26],size:.218,
    points:{
      tail:['cr_2_0',-2,25,60],ridge:['cr_6_0',-2,25,7],neck:['cr_12_0',-2,23,-72],
      left:['pinza_izq',-8,8,-106],right:['pinza_der',8,8,-106],
    },
    rage:[[6,'tail'],[10,'ridge'],[14,'neck'],[19,'left'],[20,'right']],
    // Only vent above the surface, after the burrow. Leave the tunnel to the server.
    special:[[32,'left'],[33,'right'],[40,'neck'],[43,'ridge'],[48,'tail']],
  },
  coastal_crab:{
    texture:'coast_drop',tint:[.46,.97,1],size:.204,
    points:{left:['maza',27,19,-38],right:['garfio',-26,16,-42],mouth:['palpo_izq',1,15,-17]},
    rage:[[10,'right'],[14,'left'],[18,'right'],[22,'left']],
    special:[[21,'right'],[24,'left'],[34,'mouth'],[42,'mouth'],[50,'mouth']],
  },
  golden_owl:{
    texture:'owl_feather',tint:[.78,.97,1],size:.31,
    points:{
      left:['primarias_externas1',-107,64,5],right:['primarias_externas_neg_1',107,64,5],
      claw_l:['pata1',-10,4,-10],claw_r:['pata_neg_1',10,4,-10],
    },
    rage:[[10,'left'],[11,'right'],[19,'left'],[20,'right']],
    // The server can switch to grab / miss at tick 42.
    special:[[16,'left'],[17,'right'],[37,'left'],[38,'right'],[40,'claw_l'],[41,'claw_r']],
  },
  gorilla:{
    texture:'gorilla_leaf',tint:[.87,.93,.34],size:.188,
    points:{left:['mano_izq',22,6,-19],right:['mano_der',-22,6,-19]},
    rage:[[9,'left'],[13,'right'],[17,'left']],
    special:[[16,'left'],[17,'right'],[34,'left'],[35,'right']],
  },
};

function burst(kind,{texture,tint,size}){
  const soft=kind==='golden_owl'||kind==='gorilla',water=kind==='coastal_crab';
  const pixels=kind==='gorilla'?8:16;
  const width=size+'*(0.86+0.4*v.particle_random_1)';
  const v=soft?1.45:2.5;
  const components={
    'minecraft:emitter_lifetime_once':{active_time:.05},
    'minecraft:emitter_rate_instant':{num_particles:water?5:3},
    'minecraft:emitter_shape_point':{},
    'minecraft:particle_initial_speed':[
      'math.random(-'+v+','+v+')',soft?'math.random(0.5,1.7)':'math.random(1.4,2.8)','math.random(-'+v+','+v+')',
    ],
    'minecraft:particle_lifetime_expression':{max_lifetime:soft?'0.58+0.25*v.particle_random_2':'0.33+0.16*v.particle_random_2'},
    'minecraft:particle_motion_dynamic':{
      linear_acceleration:[0,soft?-5:-12,0],linear_drag_coefficient:soft?1.5:.45,
    },
    'minecraft:particle_appearance_billboard':{
      size:[width,water?width+'*1.22':width],facing_camera_mode:'lookat_xyz',
      uv:{texture_width:pixels,texture_height:pixels,uv:[0,0],uv_size:[pixels,pixels]},
    },
    'minecraft:particle_appearance_tinting':{color:{
      gradient:{'0.0':[1,1,.92,1],'0.24':[...tint.map(value=>.5+.5*value),1],'0.54':[...tint,1],'0.78':[...tint,.85],'1.0':[...tint,0]},
      interpolant:'v.particle_age/v.particle_lifetime',
    }},
  };
  if(!water)components['minecraft:particle_initial_spin']={rotation:'math.random(-45,45)',rotation_rate:soft?'math.random(-125,125)':'math.random(-240,240)'};
  return {format_version:'1.10.0',particle_effect:{
    description:{identifier:'warland_venue:duel_'+kind,basic_render_parameters:{material:'particles_blend',texture:'textures/particle/'+texture}},
    components,
  }};
}

export function presentDuel(kind,{desc,geo,states,clips,render,q},write){
  const profile=profiles[kind];
  const locator=point=>'duel_'+point;
  for(const [point,[name,...position]] of Object.entries(profile.points)){
    const bone=geo['minecraft:geometry'][0].bones.find(b=>b.name===name);
    if(!bone)throw Error('Unknown duel anchor '+kind+'/'+name);
    (bone.locators??={})[locator(point)]=position;
  }
  const particle=burst(kind,profile);
  write('resource_packs/particles/duel_'+kind+'.json',particle);
  (desc.particle_effects??={}).duel_accent=particle.particle_effect.description.identifier;
  for(const stage of ['rage','special']){
    const key='duel_'+stage,clip=clips.animations[desc.animations[key]];
    states[key].blend_transition=stage==='rage'?.16:.12;
    for(const [tick,point] of profile[stage]){
      if(!profile.points[point]||tick>=clip.animation_length*20)throw Error('Bad duel beat '+kind+'/'+point);
      (clip.particle_effects??={})[(tick/20).toFixed(2)]={effect:'duel_accent',locator:locator(point),bind_to_actor:false};
    }
  }
  // A single warm-to-species pulse follows the roar. Preserve the engine's native hurt
  // colour outside the trial, including a normal encounter below half health.
  const init=desc.scripts.initialize??=[];
  init.push('v.duel_start = -10;');
  states.duel_rage.on_entry=['v.duel_start = q.life_time;'];
  const factor='math.clamp((q.life_time - v.duel_start) / 1.6, 0, 1)';
  const [r,g,b]=profile.tint;
  render.overlay_color={r,g,b,a:q+' == 1 ? 0.19 * math.sin(180 * '+factor+') : this'};
  render.is_hurt_color={
    r:q+' > 0 ? 1.0 : this',g:q+' > 0 ? '+(g*.31).toFixed(3)+' : this',
    b:q+' > 0 ? '+(b*.18).toFixed(3)+' : this',a:q+' > 0 ? 0.46 : this',
  };
}

// The warm double pulse and the green opportunity use the original silhouettes
// of each mineral. A single emitter per beat keeps the surface visible on mobile.
export function frenzyEffects(kind,desc,write){
  const profile=profiles[kind];
  for(const [alias,tint] of [['frenzy_heat',[1,.38,.11]],['frenzy_open',[.27,1,.45]]]){
    const particle=burst(kind,{...profile,tint,size:+(profile.size*1.13).toFixed(3)});
    const data=particle.particle_effect;
    data.description.identifier='warland_venue:'+alias+'_'+kind;
    data.components['minecraft:emitter_rate_instant'].num_particles=3;
    desc.particle_effects[alias]=data.description.identifier;
    write('resource_packs/particles/'+alias+'_'+kind+'.json',particle);
  }
}
