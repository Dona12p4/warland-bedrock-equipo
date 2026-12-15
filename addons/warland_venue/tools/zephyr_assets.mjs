import {equipmentMenu} from './menu_category.mjs';
import {owlBoxes} from '../src/core/ColossusBody.ts';
import {compactConstantTracks} from './constant_tracks.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {riftGeometry,exportClip} from './rift_herald_assets.mjs';
import {ZEPHYR as Z} from '../src/config/Zephyr.ts';

export function buildZephyr(root,write){
 const rp='resource_packs/',bp='behavior_packs/',ns='warland_meteor:';
 const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
 const owl='golden_owl',cape='zephyr_cloak',panel='zephyr_panel',feather='zephyr_feather';
 for(const [id,src] of [[owl,'colosos/buho_aureo/revision_03/buho_aureo'],[cape,'items/capa_cefiros/revision_05/capa_cefiros']]){
   const bb=read('../models_src/'+src+'.bbmodel'),bird=id===owl;
   const geo=riftGeometry(bb,id,bird?{boundsWidth:23,boundsHeight:16,boundsOffset:[0,4,0]}:{boundsWidth:5,boundsHeight:4,boundsOffset:[0,1,0]});
   const bones=geo['minecraft:geometry'][0].bones, safe=name=>name.replace(/-(\d+)/g,'_neg_$1');
   for(const b of bones){b.name=safe(b.name);if(b.parent)b.parent=safe(b.parent);}
   if(!bird){
     bones[0].parent='body';
     bones.unshift({name:'root',pivot:[0,0,0]},{name:'waist',parent:'root',pivot:[0,12,0]},{name:'body',parent:'waist',pivot:[0,24,0]});
   }
   write(rp+'models/entity/'+id+'.geo.json',geo);
   const tex='textures/entity/warland_venue/'+id;
   fs.writeFileSync(path.join(root,rp+tex+'.png'),Buffer.from(bb.textures[0].source.split(',')[1],'base64'));
   const clips={},aliases={},controller='controller.animation.warland_venue.'+id;
   for(const c of bb.animations){
     const key=c.name.split('.').at(-1),clip=exportClip(c);
     clip.bones=Object.fromEntries(Object.entries(clip.bones).map(([n,b])=>[safe(n),b]));
     if(bird&&clip.bones.raiz)delete clip.bones.raiz.position; // The server moves the hitbox along with the bird.
     clips[c.name]=clip;aliases[key]=c.name;
   }
   if(!bird){
     // Aleteo del viento en las puntas del picado: cada pluma suma un temblor suave a su clave de flecha.
     for(const track of Object.entries(clips[aliases.picado].bones).filter(([n])=>n.startsWith('pluma')).map(([,t])=>t)){
       for(const [time,v] of Object.entries(track.rotation))track.rotation[time]=[v[0],v[1],v[2]+' + math.sin(q.anim_time * 900) * 1.8'];
     }
   }
   let states;
   if(bird){
     const sounds=read(rp+'sounds/sound_definitions.json'),mapping={};
     let start=0;
     for(const k of Z.poses.filter(k=>k!=='estatua'&&k!=='presa')){
       const track=clips[aliases[k]],rel='sounds/warland_venue/owl_'+k,sound='warland_venue.owl_'+k;
       execFileSync('ffmpeg',['-nostdin','-v','error','-y','-ss',String(start),'-i',path.join(root,'../previews/buho_aureo/revision_03/buho_en_movimiento.mp4'),
         '-t',String(track.animation_length),'-vn','-ac','1','-c:a','libvorbis','-q:a','4','-fflags','+bitexact','-flags:a','+bitexact','-map_metadata','-1',path.join(root,rp+rel+'.ogg')]);
       sounds.sound_definitions[sound]={category:'neutral',max_distance:48,sounds:[rel]};
       track.sound_effects={'0.0':{effect:k}};mapping[k]=sound;start+=track.animation_length;
     }
     // Close the feet under the breast, beat twice and open the claws on release.
     // This overlay has its own pose so the original dive and its audio stay untouched.
     const grab={
       tronco:{rotation:{'0':[24,0,0],'0.18':[7,0,0],'0.58':[3,0,0],'1.08':[8,0,0],'1.5':[30,0,0]}},
       cabeza:{rotation:{'0':[-8,0,0],'0.22':[9,0,0],'0.98':[14,0,0],'1.5':[-22,0,0]}}
     };
     for(const side of [-1,1]){
       const suffix=side<0?'_neg_1':'1';
       const keys=(a,b,c,d,e,f,g)=>({'0':a,'0.2':b,'0.43':c,'0.68':d,'0.92':e,'1.12':f,'1.5':g});
       grab['pata'+suffix]={
         position:keys([0,0,-4],[side*1.8,-1,-2],[side*2,-1,0],[side*2,-1,0],[side*2,-1,0],[0,0,-1],[0,0,0]),
         rotation:keys([-23,0,0],[-9,0,side*3],[-4,0,side*3],[-4,0,side*3],[-4,0,side*3],[4,0,-side*9],[54,0,side*3.78])
       };
       const beat=(x,y,z)=>[x,y*side,z*side];
       grab['hombro'+suffix]={rotation:keys(beat(-54,-30,93),beat(-37,-21,121),beat(-14,-9,55),
         beat(-39,-22,119),beat(-14,-9,57),beat(-32,-18,93),beat(-33,-21,77))};
       grab['muneca'+suffix]={rotation:keys(beat(-6,-27,24),beat(-8,-33,27),beat(-3,-14,10),
         beat(-8,-33,27),beat(-3,-14,10),beat(-6,-24,16),beat(-4,-19,10))};
     }
     aliases.presa='animation.warland_venue.golden_owl.presa';
     clips[aliases.presa]={animation_length:1.5,bones:grab};
     write(rp+'sounds/sound_definitions.json',sounds);
     const pose="q.property('"+Z.pose+"')";
     // Old saves may still carry 7. Keep its index so talons remain pose 8,
     // but draw a living resting owl until the shared R2 departure takes over.
     states=Object.fromEntries(Z.poses.map((k,i)=>[k,{blend_transition:i===7?0:.16,animations:[i===7?'reposo':k],transitions:Z.poses.flatMap((name,n)=>i===n?[]:[{[name]:pose+' == '+n}])}]));
     write(rp+'entity/'+id+'.entity.json',{format_version:'1.10.0','minecraft:client_entity':{description:{
       identifier:Z.owl,sound_effects:mapping,materials:{default:'entity_alphatest'},textures:{default:tex},geometry:{default:'geometry.warland_venue.'+id},
       animations:{...aliases,movement:controller},scripts:{animate:['movement']},render_controllers:['controller.render.warland_venue.golden_owl']}}});
     write(rp+'render_controllers/golden_owl.json',{format_version:'1.8.0',render_controllers:{'controller.render.warland_venue.golden_owl':{
       geometry:'Geometry.default',materials:[{'*':'Material.default'}],textures:['Texture.default']}}});
   }else{
     const open='v.zephyr_mode > 0',close='v.zephyr_mode == 0';
     // Modos: 0 reposo, 1 planeo, 2 ráfaga, 3 frenazo. Cada efecto suena una sola vez por señal:
     // v.zephyr_seen recuerda el modo ya reproducido hasta que el modo cambie.
     const up='v.zephyr_look < -12',fresh=m=>'v.zephyr_mode == '+m+' && (v.zephyr_seen ?? 0) != '+m;
     const seen=m=>({on_entry:['v.zephyr_seen = '+m+';']});
     states={
       reposo:{animations:['reposo'],transitions:[{despliegue:open}]},
       despliegue:{animations:['despliegue'],blend_transition:.18,transitions:[{repliegue:close},{planeo:'q.any_animation_finished'}]},
       // El picado (v.zephyr_dive, 0..1) mezcla la pose de flecha y atenúa planeo y aleteo en la misma proporción.
       planeo:{animations:[{planeo:'(1.0 - v.zephyr_flap) * (1.0 - v.zephyr_dive)'},{aleteo:'v.zephyr_flap * (1.0 - v.zephyr_dive)'},{picado:'v.zephyr_dive'}],blend_transition:.32,
         transitions:[{repliegue:close},{frenazo:fresh(3)},{rafaga:fresh(2)+' && '+up}]},
       frenazo:{...seen(3),animations:['frenazo'],blend_transition:.1,transitions:[{repliegue:close},{planeo:'q.any_animation_finished'}]},
       rafaga:{...seen(2),animations:['rafaga'],blend_transition:.24,transitions:[{repliegue:close},{planeo:'q.any_animation_finished'}]},
       repliegue:{animations:['repliegue'],blend_transition:.22,transitions:[{despliegue:open},{reposo:'q.any_animation_finished'}]}
     };
     // Postura del jugador: 3 es un efecto de un solo disparo; el resto repite su señal.
     const dive='math.hermite_blend(math.clamp((q.head_x_rotation(0) - 18) / 30, 0, 1))';
     for(const [n,name] of ['stop','glide','burst','brake'].entries()){
       const timing=n>2?{animation_length:.55}:{animation_length:n?1:.32,...(n?{loop:true}:{})};
       // The signal also runs on the local first-person pass. It never touches a bone.
       clips['animation.warland_venue.zephyr_signal_'+name]={...timing,
         timeline:{'0.0':['v.zephyr_state = '+n+';','v.zephyr_update = q.life_time;']}};
       const angle='v.zephyr_tilt',lag='v.zephyr_lag_yaw',bank='v.zephyr_bank';
       const tilt='('+angle+' ?? 0)',lean='('+bank+' ?? 0)';
       const pitch='0.52 * math.clamp(q.head_x_rotation(0), -65, 65)';
       const target=['0','78 + '+pitch+' + 4 * '+dive,'62 + '+pitch,'35'][n];
       const smooth=angle+' = math.lerp('+tilt+', '+target+', math.clamp(7 * q.delta_time, 0, 1)); return '+angle+';';
       const yaw='q.body_y_rotation';
       const bankTarget=n?'math.clamp(0.74 * math.min_angle('+yaw+' - '+lag+'), -18, 18)':'0';
       const roll=lag+' = math.lerprotate(('+lag+' ?? '+yaw+'), '+yaw+', math.clamp(q.delta_time * 4, 0, 1)); '+
         bank+' = math.lerp('+lean+', '+bankTarget+', math.clamp(q.delta_time * 8, 0, 1)); return '+bank+';';
       const raised='math.clamp((78 - '+tilt+') / 32, 0, 1)';
       const arm=(side)=>({rotation:[n?'-176 - this':0,n?'-this':0,n?(side*([4,4,4,35][n]))+' - this':0]});
       const head={rotation:['-'+tilt+' - this','-this','-'+lean+' - this'],
         position:[0,'4 * (1 - math.cos('+tilt+'))','-4 * math.sin('+tilt+')']};
       // The vanilla leg pivots are siblings of the waist, 1.9 px either side of it.
       // Banking displaces those pivots by (R - I) * offset from the waist centre.
       const legLift=n===3?' - 52':' + 3 + 8 * '+raised;
       // En picado las piernas se juntan: cierre en Z proporcional al factor de picado.
       const legZ=side=>n===1?lean+' + '+side+' * 3 * '+dive:lean;
       const leg=(side)=>({rotation:[tilt+legLift+' + '+side+' * 0.16 * '+lean+' - this',0,legZ(side)],
         position:[(-side*1.9)+' * (math.cos('+lean+') - 1)',(-side*1.9)+' * math.sin('+lean+')',0]});
       clips['animation.warland_venue.zephyr_pose_'+name]={...timing,blend_weight:'1.0 - (v.is_first_person ?? 1.0)',
         bones:{waist:{rotation:[smooth,0,roll]},...(n?{head,leftLeg:leg(-1),rightLeg:leg(1)}:{}),
           rightArm:arm(-1),leftArm:arm(1)}};
     }
     write(rp+'attachables/'+id+'.json',{format_version:'1.20.60','minecraft:attachable':{description:{identifier:Z.cloak,
       materials:{default:'armor',enchanted:'armor_enchanted'},geometry:{default:'geometry.warland_venue.'+id},
       textures:{default:tex,enchanted:'textures/misc/enchanted_actor_glint'},
       animations:{...aliases,offset:'animation.armor.chestplate.offset',movement:controller},
       scripts:{parent_setup:'v.chest_layer_visible = 0.0;',pre_animation:[
         "v.zephyr_look = math.lerp((v.zephyr_look ?? 0.0), (c.owning_entity->q.head_x_rotation(0)), math.clamp(q.delta_time * 7.0, 0.0, 1.0)); v.zephyr_flap = math.hermite_blend(math.clamp((-v.zephyr_look - 6.0) / 24.0, 0.0, 1.0)); v.zephyr_dive = math.hermite_blend(math.clamp((v.zephyr_look - 18.0) / 30.0, 0.0, 1.0)); t.age = (c.owning_entity->q.life_time) - ((c.owning_entity->v.zephyr_update) ?? -100.0); t.local = (c.owning_entity->q.cooldown_time_remaining('slot.armor.chest')); v.zephyr_mode = (c.owning_entity->q.is_on_ground) ? 0.0 : t.age < 2.0 ? ((c.owning_entity->v.zephyr_state) ?? 0.0) : (t.local > 1.6 ? 2.0 : (t.local > 0.05 ? 1.0 : 0.0)); v.zephyr_seen = (v.zephyr_mode == (v.zephyr_seen ?? 0.0)) ? v.zephyr_seen : 0.0;"],animate:[{offset:'!c.is_first_person'},{movement:'!c.is_first_person'}]},render_controllers:[{'controller.render.armor':'!c.is_first_person'}]}}});
   }
   if(id==='zephyr_cloak')compactConstantTracks(clips);
   write(rp+'animations/'+id+'.animation.json',{format_version:'1.8.0',animations:clips});
   write(rp+'animation_controllers/'+id+'.json',{format_version:'1.10.0',animation_controllers:{[controller]:{initial_state:'reposo',states}}});
 }
 // Anchors in blocks from the approved rig. Only the phase II controller adds these groups.
 const owlGroups={},owlEvents={};
 const groupIds=['perched','air','talons'].map(k=>'warland_venue:owl_'+k);
 for(const [index,id] of groupIds.entries()){
   const hitboxes=owlBoxes[index===1?'air':index===2?'talons':'perched'];
   owlGroups[id]={'minecraft:custom_hit_test':{hitboxes}};
   owlEvents[id]={remove:{component_groups:groupIds.filter(other=>other!==id)},add:{component_groups:[id]}};
 }
 const health=value=>({'minecraft:health':{value,max:value}});
 write(bp+'entities/golden_owl.json',{format_version:'1.21.0','minecraft:entity':{
   description:{identifier:Z.owl,is_spawnable:false,is_summonable:true,properties:{[Z.pose]:{type:'int',range:[0,Z.poses.length-1],default:0,client_sync:true}}},
   components:{...health(Z.health),'minecraft:type_family':{family:['warland_colossus','mob']},'minecraft:persistent':{},
     'minecraft:boss':{name:'entity.'+Z.owl+'.name',hud_range:100,should_darken_sky:false},'minecraft:collision_box':{width:3.6,height:6.8},
     'minecraft:physics':{has_gravity:false,has_collision:false},'minecraft:knockback_resistance':{value:1},
     'minecraft:pushable':{is_pushable:false,is_pushable_by_piston:false},'minecraft:loot':{table:'loot_tables/empty.json'},
     'minecraft:damage_sensor':{triggers:['fall','freezing'].map(cause=>({cause,deals_damage:false}))}},
   component_groups:{...owlGroups,'warland_venue:short_health':health(500)},events:{...owlEvents,'warland_venue:short':{add:{component_groups:['warland_venue:short_health']}}}
 }});
 const wind=read(rp+'particles/shadow_step.json').particle_effect;
 wind.description.identifier='warland_venue:zephyr_wind';
 wind.components['minecraft:emitter_rate_instant'].num_particles=4;
 wind.components['minecraft:particle_appearance_tinting'].color.gradient={'0.0':[.43,.93,.96,1],'1.0':[.84,.99,.95,0]};
 write(rp+'particles/zephyr_wind.json',{format_version:'1.10.0',particle_effect:wind});
 const catalog=read(rp+'textures/item_texture.json');
 for(const id of [cape,panel,feather]){
   const icon='warland_venue_'+id;catalog.texture_data[icon]={textures:'textures/items/'+icon};
   write(bp+'items/'+id+'.json',{format_version:'1.26.20','minecraft:item':{description:{identifier:ns+id,menu_category:id===cape?equipmentMenu(ns+id):{category:'items'}},
     components:{'minecraft:icon':icon,'minecraft:display_name':{value:'item.'+ns+id+'.name'},...(id===cape?{
       'minecraft:cooldown':{category:'warland_venue:zephyr_motion',duration:.05},'minecraft:wearable':{slot:'slot.armor.chest',protection:6},'minecraft:max_stack_size':1,
       'minecraft:durability':{max_durability:592},'minecraft:enchantable':{slot:'elytra',value:9},
       'minecraft:repairable':{repair_items:[{items:[Z.feather],repair_amount:148}]}}:{})}}});
 }
 write(rp+'textures/item_texture.json',catalog);
 const recipe=(id,inputs)=>write(bp+'recipes/'+id+'.json',{format_version:'1.20.10','minecraft:recipe_shapeless':{
   description:{identifier:ns+id},tags:['crafting_table'],unlock:[{item:inputs[0]}],ingredients:inputs.map(item=>({item})),result:{item:ns+id,count:1}}});
 recipe(panel,[...Array(6).fill(Z.feather),'minecraft:phantom_membrane','minecraft:gold_ingot','minecraft:amethyst_shard']);
 recipe(cape,[ns+panel,ns+panel,'minecraft:string']);
 for(const lang of ['es_ES','es_MX','en_US']){
   const names=lang==='en_US'?['Golden Owl','Zephyr Cloak','Zephyr Panel','Zephyr Feather']:['Búho Áureo del Páramo','Capa de los Céfiros','Paño del Céfiro','Pluma del Céfiro'];
   const lines=['entity.'+Z.owl,...[cape,panel,feather].map(k=>'item.'+ns+k)].map((k,i)=>k+'.name='+names[i]);
   const english=lang==='en_US';
   lines.push('warland_venue.book.zephyr_current='+(english?'Cloak: slower descent and faster forward glide.':'Capa: desciende más despacio y planea más rápido.'),
     'warland_venue.book.zephyr_burst='+(english?'Cloak: one extra aerial burst. Recharge: 10 / 8 s.':'Capa: una ráfaga adicional en el aire. Recarga de 10 / 8 s.'));
   fs.appendFileSync(path.join(root,rp+'texts/'+lang+'.lang'),'\n'+lines.join('\n')+'\n');
 }
 execFileSync('python3',[path.join(root,'tools/zephyr_icons.py')]);
}
