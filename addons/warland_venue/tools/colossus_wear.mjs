// An atlas bank has 3 wear levels times the 2 original eye colours.
// Lower 40 codes keep all existing timing and animation selection intact.
export function applyWear(kind,desc,render){
 const rare=kind==='geode_colossus';
 const layers=[];
 for(const prefix of rare?['','_rare']:['']){
   for(const stage of ['','_wear1','_wear2']){
     for(const eye of ['','_frenzy']){
       const suffix=prefix+stage+eye;
       const label=suffix.slice(1)||'default';
       if(suffix)desc.textures[label]=desc.textures.default+suffix;
       layers.push('Texture.'+label);
     }
   }
 }
 render.arrays={textures:{'Array.wl_skins':layers}};
 render.textures[0]=render.textures[0].replace('Texture.default','Array.wl_skins[v.wl_skin]');
 const lost=rare?['crystal_03','crystal_07']:kind==='golden_owl'?['primarias_externas_neg_1','primarias_internas_neg_1']:[];
 if(lost.length)render.part_visibility=[{'*':true},...lost.map(bone=>({[bone]:'v.wl_wear < 2'}))];
}

export function buildSpires(write){
 for(const id of ['geode_spire','geode_spire_rare']){
   // The centre rises exactly as far as the billboard radius. The crystal
   // remains seated on the ground while growing and when it recedes.
   const scale='math.clamp(math.min(v.particle_age / 0.32, (2.5 - v.particle_age) / 0.25), 0, 1)';
   write('resource_packs/particles/'+id+'.json',{format_version:'1.10.0',particle_effect:{
     description:{identifier:'warland_venue:'+id,basic_render_parameters:{material:'particles_blend',texture:'textures/particle/'+id}},
     components:{
       'minecraft:emitter_lifetime_once':{active_time:.05},
       'minecraft:emitter_rate_instant':{num_particles:1},
       'minecraft:emitter_shape_point':{},
       'minecraft:emitter_local_space':{position:true},
       'minecraft:particle_lifetime_expression':{max_lifetime:2.5},
       'minecraft:particle_motion_parametric':{relative_position:[0,scale,0]},
       'minecraft:particle_appearance_billboard':{
         size:[.5,scale],facing_camera_mode:'lookat_y',
         uv:{texture_width:24,texture_height:48,uv:[0,0],uv_size:[24,48]}
       }
     }
   }});
 }
}
