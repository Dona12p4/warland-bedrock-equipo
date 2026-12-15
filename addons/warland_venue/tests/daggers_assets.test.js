import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const {DAGGERS_ID,DAGGERS_ITEM,DAGGERS_ATTACK_SECONDS,DAGGERS_ATLAS,DAGGERS_TEXTS,DAGGERS_RESOURCES,DAGGERS_PRESENTATION,writeDaggersAssets}=await import(pathToFileURL(path.join(root,'tools/daggers_assets.mjs')).href);
test('Dagas: ataque rápido usa una duración nativa coherente y no introduce escudo, minería ni daño de área',()=>{
  const c=DAGGERS_ITEM['minecraft:item'].components;
  assert.equal(DAGGERS_ID,'warland_meteor:shadow_daggers');
  assert.equal(DAGGERS_ITEM.format_version,'1.26.20');
  assert.equal(DAGGERS_ATTACK_SECONDS,.35);
  assert.deepEqual(c['minecraft:cooldown'],{category:'warland_venue:shadow_daggers_attack',duration:DAGGERS_ATTACK_SECONDS,type:'attack'});
  assert.equal(c['minecraft:swing_duration'].value,c['minecraft:cooldown'].duration);
  assert.equal(c['minecraft:damage'].value,5);assert.equal(c['minecraft:durability'].max_durability,1561);
  assert.equal(c['minecraft:enchantable'].slot,'sword');
  assert.equal(c['minecraft:interact_button'],false);assert.equal(c['minecraft:can_destroy_in_creative'].value,false);
  assert.deepEqual(c['warland_venue:shadow_daggers'],{});
  for(const name of ['digger','piercing_weapon','kinetic_weapon','wearable','block_placer'])assert.equal(c['minecraft:'+name],undefined,name);
  assert.ok(!Object.keys(DAGGERS_RESOURCES).some(p=>p.includes('/entities/')||p.includes('/recipes/')));
});
test('Dagas: exportación acotada, textura aprobada íntegra y referencias de atlas/idiomas coherentes',()=>{
  const written={},copied={};writeDaggersAssets({write:(file,data)=>written[file]=data,copy:(from,to)=>copied[to]=from});
  assert.equal(Object.keys(written).length,6);assert.equal(Object.keys(copied).length,1);
  assert.ok(copied['resource_packs/'+DAGGERS_ATLAS.warland_meteor_shadow_daggers.textures+'.png']);
  assert.equal(DAGGERS_ITEM['minecraft:item'].components['minecraft:icon'].textures.default,Object.keys(DAGGERS_ATLAS)[0]);
  for(const text of Object.values(DAGGERS_TEXTS))assert.ok(text.startsWith('item.'+DAGGERS_ID+'.name='));
  const png=fs.readFileSync(path.resolve(root,'../models_src/items/weapons/shadow_daggers/revision_01/shadow_daggers.png'));
  assert.equal(png.readUInt32BE(16),32);assert.equal(png.readUInt32BE(20),32);
  for(const data of Object.values(written))assert.deepEqual(JSON.parse(JSON.stringify(data)),data);
});
test('Dagas: señal violeta finita usa atlas existente y no cambia efectos de otras armas',()=>{
  const p=DAGGERS_RESOURCES['resource_packs/particles/shadow_step.json'].particle_effect;
  assert.equal(p.description.identifier,'warland_venue:shadow_step');
  assert.equal(p.description.basic_render_parameters.texture,'textures/particle/estela_astral');
  assert.equal(p.components['minecraft:emitter_rate_instant'].num_particles,8);
  assert.equal(p.components['minecraft:particle_lifetime_expression'].max_lifetime,.3);
  assert.ok(p.components['minecraft:emitter_lifetime_once']);
  assert.equal(p.components['minecraft:emitter_lifetime_looping'],undefined);
});
const src=path.resolve(root,'../models_src/items/weapons/shadow_daggers/revision_10');
const read=file=>JSON.parse(fs.readFileSync(path.join(src,file),'utf8'));
const {makeDaggersScripts}=await import(pathToFileURL(path.join(src,'reloj.mjs')).href);
const attachable=DAGGERS_RESOURCES['resource_packs/attachables/shadow_daggers.json']['minecraft:attachable'].description;
const geometry=DAGGERS_RESOURCES['resource_packs/models/entity/shadow_daggers.geo.json']['minecraft:geometry'][0];
const clips=DAGGERS_RESOURCES['resource_packs/animations/shadow_daggers.animation.json'].animations;
const controller=DAGGERS_RESOURCES['resource_packs/render_controllers/shadow_daggers.render_controllers.json'].render_controllers[attachable.render_controllers[0]];

test('Dagas R10: una pareja FP en raíz común y TP independiente por mano, sin cambiar identificadores ni formatos',()=>{
  assert.equal(attachable.identifier,DAGGERS_ID);assert.equal(attachable.geometry.default,geometry.description.identifier);
  assert.equal(geometry.description.identifier,'geometry.warland_venue.shadow_daggers_pair');
  assert.equal(attachable.textures.default,DAGGERS_ATLAS.warland_meteor_shadow_daggers.textures);
  assert.equal(geometry.bones.length,8);assert.equal(geometry.description.texture_width,32);
  const bound=geometry.bones.filter(b=>b.binding);
  assert.deepEqual(bound.map(b=>[b.name,b.binding]),[
    ['daggers_fp',"q.item_slot_to_bone_name('main_hand')"],
    ['daggers_tp_right',"q.item_slot_to_bone_name('main_hand')"],
    ['daggers_tp_left',"q.item_slot_to_bone_name('off_hand')"],
  ]);
  assert.equal(geometry.bones.find(b=>b.name==='daggers_fp_pose').parent,'daggers_fp');
  for(const side of ['right','left'])assert.equal(geometry.bones.find(b=>b.name==='dagger_fp_'+side).parent,'daggers_fp_pose');
  for(const b of geometry.bones){assert.equal(b.texture_meshes,undefined);if(b.cubes)assert.equal(b.cubes.length,28);}
  assert.equal(geometry.bones.reduce((n,b)=>n+(b.cubes?.length??0),0),112);
  assert.equal(DAGGERS_RESOURCES['resource_packs/models/entity/shadow_daggers.geo.json'].format_version,'1.16.0');
  for(const f of ['attachables/shadow_daggers.json','animations/shadow_daggers.animation.json','render_controllers/shadow_daggers.render_controllers.json'])assert.equal(DAGGERS_RESOURCES['resource_packs/'+f].format_version,'1.10.0');
  assert.deepEqual(attachable.animations,{compensation:'animation.warland_venue.shadow_daggers.compensation',hold:'animation.warland_venue.shadow_daggers.hold'});
  assert.deepEqual(attachable.scripts.animate,['compensation','hold']);
  assert.deepEqual(Object.keys(clips).sort(),Object.values(attachable.animations).sort());
  assert.equal(clips[attachable.animations.hold].loop,true);
  assert.equal(clips[attachable.animations.hold].anim_time_update,'v.venue_daggers_phase');
  assert.ok(!Object.keys(DAGGERS_RESOURCES).some(file=>/player|inventory|entity\.json/.test(file)));
});

// Evalúa sólo el subconjunto booleano/ternario usado aquí. No es intérprete Molang ni prueba del cliente.
const evaluateScale=(expression,first,left)=>Function('first','left',`return ${String(expression).replaceAll('v.venue_daggers_fp','first').replaceAll('v.venue_daggers_left','left')};`)(first,left);
const hold=clips[attachable.animations.hold];
const compensation=clips[attachable.animations.compensation];
const poses={...compensation.bones,...hold.bones};
const localScale=(name,first,left)=>poses[name]?.scale['0.0'].map(v=>evaluateScale(v,first,left))??[1,1,1];
function inheritedScale(name,first,left){
  const own=localScale(name,first,left),parent=geometry.bones.find(b=>b.name===name)?.parent;
  return parent?own.map((v,i)=>v*inheritedScale(parent,first,left)[i]):own;
}

test('Dagas R10: un único escritor por hueso/canal y ninguna segunda ocultación en render controller',()=>{
  assert.deepEqual(attachable.scripts,makeDaggersScripts(DAGGERS_ATTACK_SECONDS));
  assert.equal(attachable.scripts.pre_animation.join('\n').match(/->v.attack_time/g).length,1);
  assert.equal(controller.part_visibility,undefined);
  const writers=new Map();
  for(const clip of Object.values(clips))for(const [bone,channels] of Object.entries(clip.bones))for(const channel of Object.keys(channels)){
    const key=bone+'/'+channel;writers.set(key,(writers.get(key)??0)+1);
  }
  assert.equal(writers.size,15);
  assert.ok([...writers.values()].every(n=>n===1));
  const model=read('dagas.bbmodel');assert.equal(model.animations.length,2);
  assert.deepEqual(model.animations.map(a=>a.name).sort(),Object.values(attachable.animations).sort());
  assert.deepEqual(Object.keys(poses).sort(),['daggers_fp_pose','dagger_fp_right','dagger_fp_left','dagger_tp_right','dagger_tp_left'].sort());
  const expected={
    daggers_fp_pose:'v.venue_daggers_fp ? 1 : 0',
    dagger_fp_right:'0.95',
    dagger_fp_left:'v.venue_daggers_left ? 0.95 : 0',
    dagger_tp_right:'v.venue_daggers_fp ? 0 : 1.1',
    dagger_tp_left:'!v.venue_daggers_fp && v.venue_daggers_left ? 1.1 : 0',
  };
  for(const [name,expression] of Object.entries(expected))assert.deepEqual(poses[name].scale['0.0'],[expression,expression,expression]);
});

test('Dagas R10: escala heredada muestra dos dagas por cámara con offhand vacío y una cuando está ocupado',()=>{
  const names=geometry.bones.filter(b=>b.cubes?.length).map(b=>b.name);
  for(const first of [true,false])for(const offhand of ['', 'minecraft:shield','minecraft:filled_map','minecraft:totem_of_undying','minecraft:arrow']){
    const left=Number(Boolean(offhand))===0;
    const visible=names.filter(name=>inheritedScale(name,first,left).every(v=>v>0));
    const prefix=first?'dagger_fp_':'dagger_tp_';
    assert.deepEqual(visible,left?[prefix+'right',prefix+'left']:[prefix+'right']);
    for(const name of visible)assert.deepEqual(inheritedScale(name,first,left),Array(3).fill(first?.95:1.1));
  }
});

test('Dagas R10: FP → TP → FP y ocupar/vaciar offhand recuperan cada rama sin escala cero persistente',()=>{
  const names=geometry.bones.filter(b=>b.cubes?.length).map(b=>b.name);
  const frames=[{fp:true,left:true},{fp:false,left:true},{fp:true,left:true},{fp:true,left:false},{fp:false,left:false},{fp:false,left:true},{fp:true,left:true}];
  // El clip escribe cada escala cada evaluación: se compara con un estado limpio en cada cambio.
  const applied={};
  for(const frame of frames){
    for(const name of Object.keys(poses))applied[name]=localScale(name,frame.fp,frame.left);
    function effective(name){
      const own=applied[name]??[1,1,1],parent=geometry.bones.find(b=>b.name===name)?.parent;
      return parent?own.map((v,i)=>v*effective(parent)[i]):own;
    }
    for(const name of names)assert.deepEqual(effective(name),inheritedScale(name,frame.fp,frame.left));
    assert.equal(names.filter(name=>effective(name).every(v=>v>0)).length,frame.left?2:1);
  }
});

test('Dagas R10: geometría y controlador intactos; conserva todos los reposos y mango TP fijo durante el corte',()=>{
  for(const file of ['shadow_daggers.geo.json','shadow_daggers.render_controllers.json'])assert.deepEqual(fs.readFileSync(path.join(src,file)),fs.readFileSync(path.join(src,'../revision_09',file)));
  const old=JSON.parse(fs.readFileSync(path.join(src,'../revision_09/shadow_daggers.animation.json'),'utf8')).animations[attachable.animations.hold];
  // La pose de sujeción del equipo (0.8.104) redondea los fotogramas a 5 decimales; la comparación es numérica.
  const near=(x,y,label)=>{assert.equal(x.length,y.length,label);x.forEach((v,i)=>assert.ok(Math.abs(Number(v)-Number(y[i]))<2e-5,label+' '+v+' '+y[i]));};
  for(const [bone,pose] of Object.entries(poses)){
    near(pose.rotation['0.0'],old.bones[bone].rotation['0.0'],bone);
    near(pose.rotation['1.0'],old.bones[bone].rotation['0.0'],bone);
    near(pose.position['0.0'],old.bones[bone].position['0.0'],bone);
    assert.deepEqual(pose.scale,old.bones[bone].scale);
    if(bone.startsWith('dagger_tp_'))assert.deepEqual(pose.position,old.bones[bone].position);
  }
  const before=JSON.parse(fs.readFileSync(path.join(src,'../revision_09/dagas.bbmodel'),'utf8'));
  const now=read('dagas.bbmodel');
  for(const field of ['elements','groups','outliner','textures','resolution'])assert.deepEqual(now[field],before[field],field);
});

test('Dagas R10: cada una de las cuatro copias conserva exactamente las 28 piezas, formas y UV aprobadas R4',()=>{
  const model=read('dagas.bbmodel');
  const approved=JSON.parse(fs.readFileSync(path.join(src,'../revision_04/dagas_propuesta.bbmodel'),'utf8'));
  const normalize=(model,prefix,pivot)=>model.elements.filter(c=>c.name.startsWith(prefix+'_')).map(c=>({
    part:c.name.slice(prefix.length+1),
    from:c.from.map((v,i)=>Math.round((v-pivot[i])*1e8)/1e8),
    to:c.to.map((v,i)=>Math.round((v-pivot[i])*1e8)/1e8),
    origin:c.origin.map((v,i)=>Math.round((v-pivot[i])*1e8)/1e8),
    rotation:c.rotation??[0,0,0],inflate:c.inflate??0,box_uv:c.box_uv,faces:c.faces,
  })).sort((a,b)=>a.part.localeCompare(b.part));
  for(const [copy,original] of [['dagger_fp_right','daga_derecha'],['dagger_fp_left','daga_izquierda'],['dagger_tp_right','daga_derecha'],['dagger_tp_left','daga_izquierda']]){
    const originalPivot=approved.groups.find(g=>g.name===original).origin;
    const actual=normalize(model,copy,[0,24,0]);assert.equal(actual.length,28);
    assert.deepEqual(actual,normalize(approved,original,originalPivot),copy);
    const fingerprint=read('fidelidad_r4.json').copies[copy];
    assert.equal(fingerprint.normalized_sha256,fingerprint.source_normalized_sha256);
  }
  const png=fs.readFileSync(path.join(src,'../revision_01/shadow_daggers.png'));
  for(const data of [model,approved])assert.deepEqual(Buffer.from(data.textures[0].source.split(',')[1],'base64'),png);
});

test('Dagas R10: matrices de la pareja FP conservan subida de ambas hojas y separación lateral en un marco común',()=>{
  const mul=(a,b)=>a.map(row=>b[0].map((_,col)=>row.reduce((sum,v,i)=>sum+v*b[i][col],0)));
  const mat=angles=>{
    const [x,y,z]=angles.map(v=>v*Math.PI/180);
    const rx=[[1,0,0],[0,Math.cos(x),-Math.sin(x)],[0,Math.sin(x),Math.cos(x)]];
    const ry=[[Math.cos(y),0,Math.sin(y)],[0,1,0],[-Math.sin(y),0,Math.cos(y)]];
    const rz=[[Math.cos(z),-Math.sin(z),0],[Math.sin(z),Math.cos(z),0],[0,0,1]];
    return mul(rz,mul(ry,rx));
  };
  const close=(a,b)=>a.forEach((r,i)=>r.forEach((v,j)=>assert.ok(Math.abs(v-b[i][j])<1e-6)));
  const pre=mul(mat(DAGGERS_PRESENTATION.study.native_fp_euler_bb),mat(DAGGERS_PRESENTATION.grip_rotation_bb));
  const fp=DAGGERS_PRESENTATION.poses_bb.first_person;
  const common=mul(pre,mat(fp.daggers_fp_pose.rotation));
  close(common,DAGGERS_PRESENTATION.study.common_frame_bb);
  const local=fp.dagger_fp_left.position.map((v,i)=>v-fp.dagger_fp_right.position[i]);
  const actual=common.map(row=>row.reduce((sum,v,i)=>sum+v*local[i],0));
  for(let i=0;i<3;i++)assert.ok(Math.abs(actual[i]-DAGGERS_PRESENTATION.study.left_screen_offset_bb[i])<1e-6);
  assert.deepEqual(local,[-22,0,0]);
  for(const side of ['right','left']){
    const world=mul(common,mat(fp['dagger_fp_'+side].rotation));
    close(world,DAGGERS_PRESENTATION.study['target_fp_'+side]);
    assert.ok(world[1][1]>.85,'La longitud local Y sube en el estudio');
    assert.ok(-world[2][2]>.9,'La cara local -Z mira a la cámara del estudio');
  }
});

test('Dagas R10: exportación MCP mantiene rig, clips y todas las UV; validación geométrica sin incidencias',()=>{
  const model=read('dagas.bbmodel'),rawGeo=read('blockbench.geo.json'),rawAnimation=read('blockbench.animation.json');
  assert.equal(model.elements.length,112);assert.equal(model.resolution.width,32);
  assert.deepEqual(geometry,rawGeo['minecraft:geometry'][0]);
  const expected=structuredClone(rawAnimation.animations);
  for(const animation of model.animations)expected[animation.name].anim_time_update=animation.anim_time_update;
  // La pose de sujeción es la del equipo (0.8.104): todo lo demás de la exportación se conserva.
  const teamHold='animation.warland_venue.shadow_daggers.hold';
  assert.deepEqual(clips[teamHold],JSON.parse(fs.readFileSync(path.resolve(root,'assets/shadow_daggers_hold_equipo.json'),'utf8')));
  assert.deepEqual({...clips,[teamHold]:0},{...expected,[teamHold]:0});
  assert.ok(model.groups.filter(g=>g.bedrock_binding).every(g=>g.origin.join(',')==='0,24,0'));
  const validation=read('validacion_mcp.json')[0];
  assert.deepEqual(validation.summary,{errors:0,warnings:0,passed:true});
  assert.ok(validation.self_test.every(t=>t.discriminates));
  for(const cube of model.elements){
    assert.ok(cube.to.every((n,i)=>n>cube.from[i]));
    for(const face of Object.values(cube.faces)){
      assert.equal(face.texture,0);assert.ok(face.uv.every(v=>v>=0&&v<=32));
    }
  }
});

test('Dagas R10: compensación TP dirige ambas puntas 10 grados abajo/frente y ambos filos abajo',()=>{
  const mul=(a,b)=>a.map(row=>b[0].map((_,col)=>row.reduce((sum,v,i)=>sum+v*b[i][col],0)));
  const mat=angles=>{
    const [x,y,z]=angles.map(v=>v*Math.PI/180);
    return mul([[Math.cos(z),-Math.sin(z),0],[Math.sin(z),Math.cos(z),0],[0,0,1]],mul(
      [[Math.cos(y),0,Math.sin(y)],[0,1,0],[-Math.sin(y),0,Math.cos(y)]],
      [[1,0,0],[0,Math.cos(x),-Math.sin(x)],[0,Math.sin(x),Math.cos(x)]],
    ));
  };
  for(const [side,parent,edgeSign] of [['right',[18,0,0],-1],['left',[0,0,0],1]]){
    const pose=DAGGERS_PRESENTATION.poses_bb.third_person['dagger_tp_'+side];
    const world=mul(mul(mat(parent),mat(DAGGERS_PRESENTATION.grip_rotation_bb)),mat(pose.rotation));
    const tip=world.map(row=>row[1]),edge=world.map(row=>edgeSign*row[0]);
    for(let i=0;i<3;i++){
      assert.ok(Math.abs(tip[i]-DAGGERS_PRESENTATION.study.target_tp_long_axis_bb[i])<1e-6);
      assert.ok(Math.abs(edge[i]-DAGGERS_PRESENTATION.study.target_tp_cutting_edge_bb[i])<1e-6);
    }
    assert.ok(tip[1]<0&&tip[2]<-.98);assert.ok(edge[1]<-.98);
  }
  const model=read('dagas.bbmodel');
  const points=[];
  for(const cube of model.elements.filter(c=>c.name.startsWith('dagger_tp_right_'))){
    const m=mat(cube.rotation??[0,0,0]);
    for(const x of [cube.from[0],cube.to[0]])for(const y of [cube.from[1],cube.to[1]])for(const z of [cube.from[2],cube.to[2]]){
      const v=[x,y,z].map((n,i)=>n-cube.origin[i]);
      points.push(m[1].reduce((sum,n,i)=>sum+n*v[i],0)+cube.origin[1]);
    }
  }
  const length=Math.max(...points)-Math.min(...points),ref=DAGGERS_PRESENTATION.size_reference;
  assert.ok(Math.abs(length-ref.r4_length_y_rotated_vertices)<1e-8);
  assert.ok(Math.abs(length*1.1-ref.tp_length_model_units)<1e-8);
  assert.ok(Math.abs(length*.95-ref.fp_length_model_units)<1e-8);
  assert.match(ref.vanilla_equipped_world_scale,/No expuesta/);
});

test('Dagas R10: offset compensado centra el mango en proxy de palma y saca guarda/vértices de hoja del agarre',()=>{
  const mul=(a,b)=>a.map(row=>b[0].map((_,col)=>row.reduce((sum,v,i)=>sum+v*b[i][col],0)));
  const mv=(m,v)=>m.map(row=>row.reduce((sum,n,i)=>sum+n*v[i],0));
  const mat=angles=>{
    const [x,y,z]=angles.map(v=>v*Math.PI/180);
    return mul([[Math.cos(z),-Math.sin(z),0],[Math.sin(z),Math.cos(z),0],[0,0,1]],mul(
      [[Math.cos(y),0,Math.sin(y)],[0,1,0],[-Math.sin(y),0,Math.cos(y)]],
      [[1,0,0],[0,Math.cos(x),-Math.sin(x)],[0,Math.sin(x),Math.cos(x)]],
    ));
  };
  const grip=mat(DAGGERS_PRESENTATION.grip_rotation_bb),ref=DAGGERS_PRESENTATION.grip_reference;
  const model=read('dagas.bbmodel');
  for(const side of ['right','left']){
    const pose=DAGGERS_PRESENTATION.poses_bb.third_person['dagger_tp_'+side];
    const origin=mv(grip,pose.position),rot=mul(grip,mat(pose.rotation));
    for(let i=0;i<3;i++)assert.ok(Math.abs(origin[i]-ref.desired_hilt_arm_delta[i])<1e-6);
    for(const bounds of [ref['slim_'+side+'_arm_bounds'],ref.steve_arm_bounds]){
      const min=[bounds[0][0],ref.hand_proxy_y[0],bounds[0][2]],max=[bounds[1][0],ref.hand_proxy_y[1],bounds[1][2]];
      assert.ok(origin.every((v,i)=>v>min[i]&&v<max[i]),'Centro del mango dentro de la palma aproximada');
      assert.ok(Math.abs(origin[1]-(min[1]+max[1])/2)<1e-6);
      assert.ok(Math.abs(origin[2]-(min[2]+max[2])/2)<1e-6);
      assert.ok(Math.abs(origin[0]-(min[0]+max[0])/2)<=.5);
      const guard=mv(rot,ref.guard_center_local.map(v=>v*pose.scale)).map((v,i)=>v+origin[i]);
      assert.ok(guard[2]<min[2]-.05,'Centro de guarda por delante de la palma');
      // Sólo vértices: no afirma una prueba volumétrica completa de intersección.
      let vertices=0;
      for(const cube of model.elements){
        const prefix='dagger_tp_'+side+'_';
        if(!cube.name.startsWith(prefix)||! /^(hoja_|filo_|lomo_|punta_|reflejo_|incrustacion)/.test(cube.name.slice(prefix.length)))continue;
        const cubeRot=mat(cube.rotation??[0,0,0]);
        for(const x of [cube.from[0],cube.to[0]])for(const y of [cube.from[1],cube.to[1]])for(const z of [cube.from[2],cube.to[2]]){
          const c=mv(cubeRot,[x,y,z].map((v,i)=>v-cube.origin[i]));
          const local=c.map((v,i)=>(v+cube.origin[i]-DAGGERS_PRESENTATION.grip_pivot_bb[i])*pose.scale);
          const point=mv(rot,local).map((v,i)=>v+origin[i]);
          assert.ok(point.some((v,i)=>v<min[i]||v>max[i]),cube.name+' vértice fuera de palma');vertices++;
        }
      }
      assert.equal(vertices,104);
    }
  }
});

// Estas pruebas verifican el recurso y la continuidad; no simulan el render de Minecraft.
test('Dagas R10: ambos cortes regresan exactamente al reposo, con 65 muestras continuas y sin traslación TP',()=>{
  const samples=read('muestras_ataque.json');assert.equal(samples.length,65);
  const first=samples[0],last=samples.at(-1);
  assert.equal(first.p,0);assert.equal(last.p,1);assert.deepEqual(first.poses_bb,last.poses_bb);
  for(const name of Object.keys(first.poses_bb)){
    const channels=poses[name];
    assert.deepEqual(channels.rotation['0.0'],channels.rotation['1.0']);
    if(!name.startsWith('dagger_tp_'))assert.deepEqual(channels.position['0.0'],channels.position['1.0']);
    assert.equal(Object.keys(channels.rotation).length,65);
    for(let i=1;i<samples.length;i++){
      for(let axis=0;axis<3;axis++){
        const delta=Math.abs(samples[i].poses_bb[name].rotation[axis]-samples[i-1].poses_bb[name].rotation[axis]);
        assert.ok(delta<11,`Sin salto Euler en ${name} muestra ${i}`);
      }
      if(name.startsWith('dagger_tp_'))assert.deepEqual(samples[i].poses_bb[name].position,first.poses_bb[name].position);
    }
  }
  for(const camera of ['fp','tp'])for(const side of ['right','left']){
    const name=`dagger_${camera}_${side}`;
    assert.ok(samples.some(s=>s.poses_bb[name].rotation.some((v,i)=>Math.abs(v-first.poses_bb[name].rotation[i])>15)),`${name} participa en el corte`);
  }
  assert.deepEqual(DAGGERS_PRESENTATION.attack.clamped_samples,[]);
});

test('Dagas R10: fase pública única ligada al ataque, reloj visual único y ningún temporizador de combate nuevo',()=>{
  const scripts=attachable.scripts;
  assert.equal(scripts.pre_animation.filter(s=>s.includes('->v.attack_time')).length,1);
  assert.equal(hold.anim_time_update,'v.venue_daggers_phase');
  for(const animation of read('dagas.bbmodel').animations)assert.equal(animation.anim_time_update,hold.anim_time_update);
  assert.equal(compensation.anim_time_update,hold.anim_time_update);
  assert.deepEqual(scripts.animate,['compensation','hold']);assert.equal(scripts.initialize.length,2);
  assert.ok(!/query.life_time|q.life_time|first_person_item_rotation_factor|short_arm_offset|bone_orientation|startCooldown/.test(JSON.stringify({scripts,clips})));
  assert.equal(controller.part_visibility,undefined);
  const config=DAGGERS_PRESENTATION.attack;
  assert.equal(config.gain,.7);assert.equal(config.left_delay,.06);assert.deepEqual(config.phases,[0,.2,.5,1]);
  assert.equal(DAGGERS_ATTACK_SECONDS,.35);
});
