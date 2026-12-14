import test from 'node:test';
import assert from 'node:assert/strict';
import {rewardPlan,damageStage,inColossusAura,validateColossi} from '../src/core/Colossi.js';
const trip={kind:'geode_colossus',token:'probe',entityId:'test',origin:{x:0,y:60,z:0},position:{x:15,y:61,z:0},distance:750,dx:1,dz:0,start:1,due:900001,quick:false,phase:'walk',endAt:0,paid:3,rewards:[2,3,2,3,2,3,2,3,2,3],rocks:[],cursor:0};
test('Colosos: diez lotes individuales de 2–3 y presupuesto total 24–30',()=>{
 for(const random of [()=>0,()=>.99999,Math.random]){
  const rewards=rewardPlan(random);assert.equal(rewards.length,10);assert.ok(rewards.every(x=>x===2||x===3));const total=rewards.reduce((a,b)=>a+b,0);assert.ok(total>=24&&total<=30);
 }
});
test('Colosos: los daños parciales no liberan un lote temprano, 1 HP activa la retirada',()=>{
 for(const [hp,stage] of [[2000,0],[1801,0],[1800,1],[1200,4],[2,9],[1,10]])assert.equal(damageStage(hp,2000),stage);
 assert.equal(damageStage(90,100),1);
});
test('Colosos: aura móvil de 100 bloques en Overworld, se retira con la criatura',()=>{
 const test=(x,d='minecraft:overworld',t=trip)=>inColossusAura(t,{x,y:61,z:0},d);
 assert.ok(test(115));assert.ok(!test(115.01));assert.ok(!test(15,'minecraft:nether'));assert.ok(!test(15,'minecraft:overworld',{...trip,phase:'ending'}));
});
test('Colosos: recuperación de recorrido y rechazo de recompensas o bloques ajenos',()=>{
 const check=t=>validateColossi({schema:1,trip:t});
 check(trip);assert.throws(()=>check({...trip,paid:11}));assert.throws(()=>check({...trip,position:{x:NaN,y:0,z:0}}));
 assert.throws(()=>validateColossi({schema:1,formation:[{p:trip.origin,type:'minecraft:chest'}]}));
});

import {summonSites,turn} from '../src/core/ColossusSummon.js';
test('Invocación manual: busca primero delante y después cubre los cuatro cuadrantes con un límite',()=>{
 const at={x:20.5,z:-11.5},sites=[...summonSites(at,{dx:1,dz:0})];
 assert.deepEqual(sites[0],{x:32.5,z:-11.5});assert.equal(sites.length,24);
 assert.equal(new Set(sites.map(p=>p.x+','+p.z)).size,24);
 for(const p of sites)assert.ok(Math.hypot(p.x-at.x,p.z-at.z)<=41);
 assert.ok(sites.some(p=>p.x<at.x));assert.ok(sites.some(p=>p.z>at.z));assert.ok(sites.some(p=>p.z<at.z));
 const h=turn({dx:0,dz:-1},90);assert.ok(Math.abs(h.dx-1)<1e-9&&Math.abs(h.dz)<1e-9);
});
test('Recorrido manual con desvío: recupera distancia ya recorrida y admite registros anteriores',()=>{
 validateColossi({schema:1,trip});
 validateColossi({schema:1,trip:{...trip,manualTravel:29.3}});
 for(const n of [NaN,Infinity,-1,751])assert.throws(()=>validateColossi({schema:1,trip:{...trip,manualTravel:n}}));
});

import {readFileSync} from 'node:fs';
import path from 'node:path';
const parent=path.resolve(import.meta.dirname,'..');
const addon=path.basename(parent)==='.test'?path.dirname(parent):parent;
const json=file=>JSON.parse(readFileSync(path.join(addon,file),'utf8'));

test('Ciempiés: parejas de patas y pinzas con nombres seguros y los seis movimientos íntegros',()=>{
 const sub='resource_packs/';
 const model=json(sub+'models/entity/astral_centipede.geo.json')['minecraft:geometry'][0];
 const bones=new Map(model.bones.map(b=>[b.name,b]));
 assert.equal(bones.size,115);
 for(const b of bones.values()){
   assert.match(b.name,/^[a-z0-9_]+$/);
   if(b.parent)assert.ok(bones.has(b.parent));
   if(!b.name.includes('_der'))continue;
   const other=bones.get(b.name.replace('_der','_izq'));
   assert.equal(other?.cubes?.length,b.cubes.length,b.name);
   assert.ok(Math.abs(other.pivot[0]+b.pivot[0])<1e-8,b.name);
 }
 assert.equal([...bones.keys()].filter(n=>/^pata_\d+_der$/.test(n)).length,13);
 assert.ok(bones.get('pinza_der').cubes.length>0&&bones.get('pinza_izq').cubes.length>0);
 const past=json('../models_src/colosos/astral_centipede/revision_04/astral_centipede.animation.json').animations;
 const clips=json(sub+'animations/astral_centipede.animation.json').animations;
 assert.deepEqual(Object.keys(clips).filter(name=>!name.endsWith('.latigazo')&&!name.endsWith('.emboscada')&&!/[.]duel_(rage|special)$/.test(name)).sort(),Object.keys(past).sort());
 const source=json('../models_src/colosos/astral_centipede/revision_05/ciempies_astral.bbmodel');
 let rescued=0;
 for(const name of Object.keys(past)){
   const clip=clips[name];
   assert.equal(clip.animation_length,past[name].animation_length);
   const remap=n=>n.replace(/^(pata_\d+|pinza)_(-?1)(?=_|$)/,(_,p,s)=>p+(s==='-1'?'_der':'_izq'));
   const prior=Object.fromEntries(Object.entries(past[name].bones).map(([n,track])=>[remap(n),track]));
   const anim=source.animations.find(c=>c.name===name);
   for(const bone of Object.values(anim.animators)){
     for(const key of bone.keyframes){
       const time=Number.isInteger(key.time)?key.time.toFixed(1):String(key.time);
       const vector=prior[bone.name]?.[key.channel]?.[time];
       if(!Array.isArray(vector)||!/^[-]?[1-9]e[+]05$/.test(String(vector[0])))continue;
       vector[0]=-Number(key.data_points[0].x);
       assert.ok(Math.abs(vector[0])<.0001);
       rescued++;
     }
   }
   assert.deepEqual(clip.bones,prior);
 }
 assert.equal(rescued,49);
 for(const clip of Object.values(clips))for(const bone of Object.values(clip.bones)){
   for(const track of Object.values(bone))for(const values of Object.values(track)){
     if(Array.isArray(values))for(const value of values)assert.ok(Math.abs(Number(value))<512);
   }
 }
});
test('Colosos: guarda umbrales aún no pagados y el cierre sin repetir lotes tras una migración',()=>{
 validateColossi({schema:1,trip:{...trip,owed:7,closing:true}});
 for(const owed of [2,11,NaN,4.5])assert.throws(()=>validateColossi({schema:1,trip:{...trip,owed}}));
 assert.throws(()=>validateColossi({schema:1,trip:{...trip,closing:true}}));
});
test('Geoda: el casco elevado va de atrás hacia la cabeza y vuelve apoyado',()=>{
 const a=json('resource_packs/animations/geode_colossus.animation.json').animations['animation.warland_venue.geode_colossus.walk'];
 const leg=a.bones.front_left;
 assert.ok(+leg.rotation['0.0'][0]>0&&+leg.rotation['1.6'][0]<0);
 assert.ok(+leg.position['0.8'][1]>+leg.position['2.4'][1]);
 for(const [t,angles] of Object.entries(leg.rotation))assert.ok(Math.abs(+angles[0]+ +a.bones.front_left_foot.rotation[t][0])<1e-6);
});

import {bodyColumns,leaveExit} from '../src/core/ColossusSummon.js';
test('Colosos: la huella alcanza cabeza, cola y ambos flancos también en diagonal',()=>{
  const angle=Math.PI/4,h={dx:Math.cos(angle),dz:Math.sin(angle)},x=12.7,z=-8.3;
  const cells=new Set([...bodyColumns(x,z,h,7,2)].map(c=>c.x+','+c.z));
  for(const u of [-6.9,0,6.9])for(const v of [-1.9,0,1.9]){
    assert.ok(cells.has(Math.floor(x+u*h.dx-v*h.dz)+','+Math.floor(z+u*h.dz+v*h.dx)));
  }
});
test('Geoda: reserva la columna del jugador y un camino hacia fuera en las cuatro orientaciones',()=>{
  const center={x:.5,z:.5};
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const player={x:.5+2*dx,z:.5+2*dz};
    for(let i=0;i<5;i++)assert.ok(leaveExit((2+i)*dx,(2+i)*dz,center,player));
    assert.ok(!leaveExit(-3*dx,-3*dz,center,player));
  }
});
test('Geoda: el diario admite flora pequeña para restaurar y excluye inventarios',()=>{
 const p={x:2,y:65,z:0};
 validateColossi({schema:1,formation:[{p,type:'minecraft:stone',before:'minecraft:short_grass'}]});
 assert.throws(()=>validateColossi({schema:1,formation:[{p,type:'minecraft:stone',before:'minecraft:chest'}]}));
});

import {fitSupport,supportOffset} from '../src/core/ColossusHeights.js';
test('Colosos: una escalera se acepta en ambos sentidos aunque el desnivel total supere dos bloques',()=>{
  const cells=Array.from({length:15},(_,i)=>({x:i,z:0,along:i-7,y:72+Math.floor(i/2)}));
  for(const sign of [-1,1]){
    const columns=cells.map(c=>({...c,along:sign*c.along}));
    for(const segmented of [true,false]){
      const profile=fitSupport(columns,segmented,.5);
      assert.ok(profile);
      assert.ok(profile.front*sign>40&&profile.rear*sign>40);
      assert.ok(columns.every(c=>profile.y+supportOffset(profile,c.along)>=c.y-1e-8));
    }
  }
  assert.equal(fitSupport(cells.map(c=>({...c,y:c.x<8?70:75})),true,.5),undefined);
});
test('Ciempiés: la cabeza baja por la otra vertiente mientras la cola sigue subiendo',()=>{
  const cells=Array.from({length:15},(_,i)=>({x:i,z:0,along:i-7,y:90-Math.floor(Math.abs(i-7)/2)}));
  const profile=fitSupport(cells,true,.5);
  assert.ok(profile.rear>30&&profile.front< -30);
  assert.ok(profile.y<91);
  const flat=fitSupport(cells.map(c=>({...c,y:73})),true,.5);
  assert.equal(flat.y,73);assert.equal(Math.abs(flat.rear)+Math.abs(flat.front),0);
});
test('Colosos: cada capa de terreno mueve los apoyos una sola vez y se enlaza con sus dos propiedades',()=>{
  for(const kind of ['geode_colossus','astral_centipede']){
    const bp=json('behavior_packs/entities/'+kind+'.json')['minecraft:entity'].description;
    const rp=json('resource_packs/entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
    const clip=json('resource_packs/animations/'+kind+'_terrain.animation.json').animations[rp.animations.terrain];
    assert.deepEqual(rp.scripts.animate,[{motion:'v.reveal_active == 0'},{terrain:'v.reveal_active == 0'},'wv_reveal']);
    for(const s of ['rear','front'])assert.equal(bp.properties['warland_venue:grade_'+s].client_sync,true);
    const rig=contactRig[kind];
    assert.ok(Object.keys(bp.properties).length<=32);
    for(let i=0;i<rig.length;i++)assert.equal(bp.properties['warland_venue:contact_'+i].client_sync,true);
    if(kind==='geode_colossus')assert.deepEqual(Object.keys(clip.bones),['root',...rig.flatMap(c=>[c.bone,c.bone+'_foot'])]);
    else {
      assert.equal(Object.keys(clip.bones).length,1+14+13*6);
      assert.ok(rp.scripts.pre_animation.some(s=>s.startsWith('v.surface_y_6 =')&&s.includes('v.local_y_4')&&s.includes('v.local_y_8')));
    }
  }
});

test('Geoda: una depresión lateral puede quedar bajo el costado sin levantar el cuerpo',()=>{
  const cells=[];
  for(let x=-3;x<=3;x++)for(let z=-2;z<=2;z++)
    cells.push({x,z,along:x,radius2:x*x+z*z,y:z===2?64:70});
  assert.equal(fitSupport(cells,false,.5).y,70);
  assert.equal(fitSupport(cells.map(c=>({...c,y:c.z===2?74:70})),false,.5),undefined);
});

import {groundContacts} from '../src/core/ColossusContacts.js';
import {contactRig} from '../src/config/ColossusRig.js';
test('Apoyo: un bloque lejano de la huella no eleva ninguno de los cuatro cascos',()=>{
  const p=groundContacts('geode_colossus',.5,.5,{dx:1,dz:0},(x,z)=>x===3&&z===0?75:70);
  assert.equal(p.y,70);assert.deepEqual(p.pixels,[0,0,0,0]);
});
test('Ciempiés: el escalón llega a cabeza, centro y cola en orden; al bajar sucede lo mismo',()=>{
  for(const sign of [1,-1]){
    const prev=Array(14).fill(0),reached=[];
    for(let i=0;i<=60;i++){
      const x=-7+i*.25;
      const p=groundContacts('astral_centipede',x,.5,{dx:1,dz:0},bx=>70+(bx>=0?sign:0));
      for(let k=0;k<14;k++){
        const y=p.y+(p.pixels[k*2]+p.pixels[k*2+1])/32;
        if(sign*(y-70)>.5&&!prev[k]){reached.push(k);prev[k]=1;}
      }
    }
    assert.deepEqual(reached,Array.from({length:14},(_,i)=>13-i));
  }
});
test('Apoyo transversal: cada lado lee su propio suelo al girar en los cuatro rumbos',()=>{
  for(const h of [{dx:1,dz:0},{dx:-1,dz:0},{dx:0,dz:1},{dx:0,dz:-1}]){
    const p=groundContacts('geode_colossus',.5,.5,h,(x,z)=>66+(x*h.dz-z*h.dx>0?1:0));
    assert.deepEqual(p.pixels,[-8,8,-8,8]);
  }
  assert.equal(groundContacts('geode_colossus',0,0,{dx:1,dz:0},()=>undefined),undefined);
});

// Exercise the generated client expressions with a render clock and property stream.
function terrainPlayer(kind,values,position=[0,70,0]){
  const rp=json('resource_packs/entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
  const vars={},rad=Math.PI/180;
  const math={sin:x=>Math.sin(x*rad),cos:x=>Math.cos(x*rad),atan:x=>Math.atan(x)/rad,
    clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),pow:Math.pow,abs:Math.abs};
  const query={property:key=>values[key]??0,position:i=>position[i],delta_time:0,body_y_rotation:0};
  const compile=expr=>Function('v','q','math','return ('+String(expr).replace(/;$/,'')+')');
  const run=fn=>fn(vars,query,math);
  rp.scripts.initialize.map(compile).forEach(run);
  const tracks=rp.scripts.pre_animation.map(compile);
  return {vars,query,math,evalTrack:expr=>run(compile(expr)),frame(dt){query.delta_time=dt;tracks.forEach(run);}};
}

// Evaluate this pack's deterministic terrain layer at a planted frame. Bedrock
// uses degrees in Molang. The walking clip adds its own lift to these offsets.
test('RP: las transformaciones de apoyo sitúan los cascos y tarsos en su altura local',()=>{
  for(const [kind,rig] of Object.entries(contactRig)){
    const contacts=groundContacts(kind,4.2,.7,{dx:1,dz:0},(x,z)=>70+(x>=3?1:0)+(z>=1?1:0));
    const values={'warland_venue:grade_front':contacts.front};
    contacts.pixels.forEach((v,i)=>{values['warland_venue:contact_'+i]=v;});
    const {math,evalTrack,frame}=terrainPlayer(kind,values);
    frame(1/60);
    const rp=json('resource_packs/entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
    const bones=json('resource_packs/animations/'+kind+'_terrain.animation.json').animations[rp.animations.terrain].bones;
    const geo=json('resource_packs/models/entity/'+kind+'.geo.json')['minecraft:geometry'][0].bones;
    rig.forEach((foot,i)=>{
      if(foot.bone==='cabeza')return;
      const geode=kind==='geode_colossus';
      const joint=geode?'root':foot.bone;
      const pitch=-evalTrack(bones[joint].rotation[0]);
      const base=geode?0:evalTrack(bones[joint].position[1]);
      const along=16*foot.along+geo.find(b=>b.name===joint).pivot[2];
      const limb=geode?foot.bone:'pata_'+foot.bone.slice(4)+'_'+(i%2?'izq':'der')+'_tarso';
      const length=geode?geo.find(b=>b.name===limb).pivot[1]-geo.find(b=>b.name===limb+'_foot').pivot[1]:0;
      const offset=geode?length*(1-evalTrack(bones[limb].scale[1])):evalTrack(bones[limb].position[1]);
      // A rotated segment pivots above the foot; its arc adds a small lift.
      const pivotY=geo.find(b=>b.name===joint).pivot[1];
      const actual=base+along*math.sin(pitch)+pivotY*(1-math.cos(pitch))+offset*math.cos(pitch);
      const reach=length*.375*math.cos(pitch);
      const expected=geode?math.clamp(contacts.pixels[i],along*math.sin(pitch)-reach,along*math.sin(pitch)+reach):contacts.pixels[i];
      assert.ok(Math.abs(actual-expected)<.001,kind+' '+limb+' '+actual);
    });
  }
});

test('Colosos: un casco o un extremo sobre un precipicio conserva el apoyo de los demás',()=>{
  for(const kind of ['geode_colossus','astral_centipede']){
    const p=groundContacts(kind,.5,.5,{dx:1,dz:0},(x,z)=>x<-3||z<0?45:70);
    assert.ok(p.y>=69.3);
    assert.ok(p.pixels.every(v=>Math.abs(v)<128));
    const rig=contactRig[kind];
    rig.forEach((foot,n)=>{
      if(foot.side<0&&foot.along>0)assert.ok(Math.abs(p.y+p.pixels[n]/16-70)<.04);
    });
  }
});

test('Marcha: el apoyo mundial resuelve un escalón igual a 30, 60 y 120 fps',()=>{
  for(const kind of Object.keys(contactRig))for(const fps of [30,60,120]){
    const position=[1000,70,-1400],key='warland_venue:contact_0';
    const values={[key]:-4,'warland_venue:grade_front':10};
    const {frame,vars}=terrainPlayer(kind,values,position);
    frame(1/fps);
    assert.equal(vars.foot_y_0,-4);assert.equal(Math.abs(vars.lag_y),0);
    position[1]+=.5;values[key]=4;values['warland_venue:grade_front']=30;
    // Each signal contributes eight pixels. The combined change is one block.
    let last=70-4/16;
    for(let n=1;n<=fps/5;n++){
      frame(1/fps);
      const actual=position[1]+vars.lag_y+vars.foot_y_0/16;
      assert.ok(actual>last&&actual<70.75);
      assert.ok(Math.abs(actual-(70.75-2**(-n/fps/.05)))<1e-8);
      last=actual;
    }
    if(kind==='geode_colossus')assert.equal(Math.round(vars.front_grade*100),2875);
    position[1]=120;values[key]=-8;frame(1/fps);
    assert.equal(Math.abs(vars.lag_y),0);assert.equal(vars.foot_y_0,-8);
    values[key]=12;frame(.5);assert.equal(vars.foot_y_0,12);
  }
});

test('Marcha: el avance visual queda detrás del paso en los cuatro rumbos y alcanza al animal al detenerse',()=>{
  for(const kind of Object.keys(contactRig))for(const yaw of [0,90,180,270]){
    const position=[1530,77,-1700],{frame,evalTrack,query}=terrainPlayer(kind,{},position);
    const clip=Object.values(json('resource_packs/animations/'+kind+'_terrain.animation.json').animations)[0];
    const offset=clip.bones.root.position[2];
    query.body_y_rotation=yaw;frame(1/60);
    assert.equal(Math.abs(evalTrack(offset)),0);
    position[0]-=.16*Math.sin(yaw*Math.PI/180);
    position[2]+=.16*Math.cos(yaw*Math.PI/180);
    frame(1/60);
    assert.ok(evalTrack(offset)>0&&evalTrack(offset)<.16*16);
    for(let n=0;n<30;n++)frame(1/60);
    assert.ok(Math.abs(evalTrack(offset))<.003);
  }
});

test('Geoda: cada cadera permanece anclada y cada casco conserva su grosor al alcanzar el límite',()=>{
  const kind='geode_colossus',values={};
  const {evalTrack,frame}=terrainPlayer(kind,values);
  const bones=Object.values(json('resource_packs/animations/'+kind+'_terrain.animation.json').animations)[0].bones;
  for(const [pixels,expectedScale] of [[0,1],[-240,1.375],[240,.625]]){
    contactRig[kind].forEach((_,i)=>{values['warland_venue:contact_'+i]=pixels;});
    frame(.3);
    for(const {bone} of contactRig[kind]){
      assert.equal(bones[bone].position,undefined);
      assert.equal(bones[bone+'_foot'].position,undefined);
      const scale=evalTrack(bones[bone].scale[1]);
      assert.equal(scale,expectedScale);
      assert.ok(Math.abs(scale*evalTrack(bones[bone+'_foot'].scale[1])-1)<1e-7);
    }
  }
});

import {ambushTravel} from '../src/config/ColossusAmbushPath.js';
test('Ataques de colosos: la pose sincronizada reproduce las curvas aprobadas de R1 y enlaza el sonido de R2',()=>{
 const sounds=json('resource_packs/sounds/sound_definitions.json').sound_definitions;
 for(const species of ['astral_centipede','geode_colossus']){
   const model=json('../previews/colosos_errantes/ataques_r01/'+species+'.bbmodel');
   const bp=json('behavior_packs/entities/'+species+'.json')['minecraft:entity'].description;
   const rp=json('resource_packs/entity/'+species+'.entity.json')['minecraft:client_entity'].description;
   const states=json('resource_packs/animation_controllers/'+species+'.json').animation_controllers[rp.animations.motion].states;
   const poses=species==='astral_centipede'?{latigazo:6,emboscada:7}:{desplome:5,desplome_espejo:6,mortero:7};
   const compiled=json('resource_packs/animations/'+species+'.animation.json').animations;
   assert.deepEqual(bp.properties['warland_venue:pose'].range,[0,7]);
   for(const [pose,index] of Object.entries(poses)){
     const original=pose.replace('_espejo',''),mirrored=original!==pose;
     const bb=model.animations.find(a=>a.name.endsWith('.'+original));
     const exported=compiled[rp.animations[pose]];
     assert.deepEqual(states[pose].animations,[pose]);
     for(const [other,state] of Object.entries(states)){
       if(other!==pose&&!other.startsWith("duel_"))assert.ok(state.transitions.some(tr=>tr[pose]==="q.property('warland_venue:pose') == "+index));
     }
     assert.equal(exported.animation_length,bb.length);
     assert.equal(exported.sound_effects['0.0'].effect,original);
     const sound=sounds[rp.sound_effects[original]].sounds[0];
     assert.equal(readFileSync(path.join(addon,'resource_packs',sound+'.ogg')).toString('ascii',0,4),'OggS');
     const head=original==='emboscada'?Object.values(bb.animators).find(a=>a.name==='cabeza').keyframes
       .filter(k=>k.channel==='position'):[];
     for(const a of Object.values(bb.animators)){
       const name=mirrored?a.name.replace(/_(left|right)(?=_|$)/,(_,s)=>s==='left'?'_right':'_left'):a.name;
       for(const key of a.keyframes){
         const time=Number.isInteger(key.time)?key.time.toFixed(1):String(key.time);
         const values=exported.bones[name][key.channel][time];
         const [x,y,z]=['x','y','z'].map(axis=>Number(key.data_points[0][axis]));
         const expected=key.channel==='rotation'?[-x,mirrored?y:-y,mirrored?-z:z]:[mirrored?x:-x,y,z];
         if(head.length && key.channel==='position' && /^(cabeza|seg_\d+)$/.test(name)){
           const after=head.find(i=>i.time>=key.time)??head.at(-1);
           const before=head.findLast(i=>i.time<=key.time)??head[0];
           const a=Number(before.data_points[0].z),b=Number(after.data_points[0].z);
           const d=after.time===before.time?a:a+(b-a)*(key.time-before.time)/(after.time-before.time);
           expected[2]-=d-Number(head[0].data_points[0].z);
         }
         assert.ok(values.every((v,i)=>Math.abs(v-expected[i])<1e-5),name+'/'+key.channel+'/'+time);
       }
     }
     if(head.length){
       assert.equal(ambushTravel.length,109);
       assert.equal(ambushTravel[0],0);
       assert.ok(Math.abs(ambushTravel[30]+(Number(head.find(k=>k.time===1.5).data_points[0].z)-Number(head[0].data_points[0].z))/16)<1e-6);
     }
   }
 }
});
test('La arena, el humo y las esquirlas de R2 tienen emisor y textura empaquetados',()=>{
 const counts={latigazo_ambar:4,emboscada_aviso:3,emboscada_granos:146,emboscada_polvo:26,
   desplome_aviso:3,desplome_humo:24,desplome_lascas:7,mortero_esquirla:1,mortero_carga:4,mortero_impacto:12,mortero_marca:1};
 for(const [id,count] of Object.entries(counts)){
   const p=json('resource_packs/particles/'+id+'.json').particle_effect;
   assert.equal(p.description.identifier,'warland_venue:'+id);
   assert.equal(p.components['minecraft:emitter_rate_instant'].num_particles,count);
   const texture=readFileSync(path.join(addon,'resource_packs',p.description.basic_render_parameters.texture+'.png'));
   assert.equal(texture.toString('ascii',1,4),'PNG');
 }
});
