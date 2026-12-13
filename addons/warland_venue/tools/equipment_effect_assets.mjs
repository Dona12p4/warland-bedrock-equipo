// 0.1.46: señales finitas distintas, IDs previos y textura conservados. Drenaje nuevo.
const color={light:[.12,1,.88],dark:[.68,.2,1]};
function burst(name,count,life,tint,size=.12){return {format_version:'1.10.0',particle_effect:{
  description:{identifier:`warland_venue:${name}`,basic_render_parameters:{material:'particles_add',texture:'textures/particle/estela_astral'}},
  components:{
    'minecraft:emitter_lifetime_once':{active_time:.05},
    'minecraft:emitter_rate_instant':{num_particles:count},
    'minecraft:emitter_shape_sphere':{radius:.25,direction:'outwards'},
    'minecraft:particle_lifetime_expression':{max_lifetime:life},
    'minecraft:particle_initial_speed':.45,
    'minecraft:particle_motion_dynamic':{linear_acceleration:[0,.2,0],linear_drag_coefficient:.5},
    'minecraft:particle_appearance_billboard':{size:[`${size}*(1-variable.particle_age/variable.particle_lifetime)`,`${size}*(1-variable.particle_age/variable.particle_lifetime)`],facing_camera_mode:'lookat_xyz',uv:{texture_width:8,texture_height:8,uv:[0,0],uv_size:[8,8]}},
    'minecraft:particle_appearance_tinting':{color:{gradient:{'0.0':[...tint,1],'0.5':[...tint,.85],'1.0':[...tint,0]},interpolant:'variable.particle_age/variable.particle_lifetime'}},
  },
}};}
const pulse=burst('astral_pulse',40,.42,color.light,.17),pc=pulse.particle_effect.components;
delete pc['minecraft:emitter_shape_sphere'];
pc['minecraft:emitter_shape_point']={offset:[0,0,0]};
// Velocidad 9,5 * 0,42 s = 3,99 bloques. Abanico horizontal ±45°, como el cono.
const angle='(-45+90*variable.particle_random_1)';
pc['minecraft:particle_initial_speed']=[`9.5*(variable.venue_forward.x*math.cos(${angle})-variable.venue_forward.z*math.sin(${angle}))`,0,`9.5*(variable.venue_forward.z*math.cos(${angle})+variable.venue_forward.x*math.sin(${angle}))`];
pc['minecraft:particle_motion_dynamic']={linear_acceleration:[0,0,0],linear_drag_coefficient:0};
pc['minecraft:particle_motion_collision']={enabled:true,collision_drag:0,coefficient_of_restitution:0,collision_radius:.03,expire_on_contact:true};
pc['minecraft:particle_appearance_billboard'].size=['0.10+0.11*variable.particle_age/variable.particle_lifetime','0.08+0.07*variable.particle_age/variable.particle_lifetime'];
const lift=burst('astral_lift',12,.7,color.light,.13),lc=lift.particle_effect.components;
delete lc['minecraft:emitter_shape_sphere'];
lc['minecraft:emitter_shape_disc']={radius:.32,plane_normal:[0,1,0],surface_only:true,direction:[0,1,0]};
lc['minecraft:particle_initial_speed']=[0,.9,0];
const charge=burst('void_cut',18,.35,color.dark,.14),cc=charge.particle_effect.components;
cc['minecraft:emitter_shape_sphere']={radius:.35,surface_only:true,direction:'inwards'};
cc['minecraft:particle_initial_speed']=.9;
cc['minecraft:particle_motion_dynamic']={linear_acceleration:[0,0,0],linear_drag_coefficient:0};
const drain=burst('void_drain',6,.22,[.95,.12,.38],.10),dc=drain.particle_effect.components;
dc['minecraft:emitter_shape_sphere']={radius:.25,surface_only:true,direction:'inwards'};
dc['minecraft:particle_initial_speed']=.9;
dc['minecraft:particle_motion_dynamic']={linear_acceleration:[0,0,0],linear_drag_coefficient:0};
const ready=burst('void_ready',4,.32,color.dark,.09);
ready.particle_effect.components['minecraft:emitter_shape_sphere'].radius=.12;
const hit=burst('void_wither_hit',16,.6,color.dark,.10),hc=hit.particle_effect.components;
delete hc['minecraft:emitter_shape_sphere'];
hc['minecraft:emitter_shape_box']={half_dimensions:[.25,.5,.25],direction:[0,-1,0]};
hc['minecraft:particle_initial_speed']=[0,-1,0];
hc['minecraft:particle_appearance_billboard'].size=['0.055*(1-variable.particle_age/variable.particle_lifetime)','0.3*(1-variable.particle_age/variable.particle_lifetime)'];
const sweep=burst('void_sweep_hit',8,.22,color.dark,.09);
export const EQUIPMENT_EFFECT_RESOURCES=Object.fromEntries([pulse,lift,charge,drain,ready,hit,sweep].map(r=>[`resource_packs/particles/${r.particle_effect.description.identifier.split(':')[1]}.json`,r]));
