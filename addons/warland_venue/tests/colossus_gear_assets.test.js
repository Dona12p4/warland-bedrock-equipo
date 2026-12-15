import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root=fs.existsSync(path.join(import.meta.dirname,'../behavior_packs'))?path.resolve(import.meta.dirname,'..'):path.resolve(import.meta.dirname,'../..');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const geo=id=>read('resource_packs/models/entity/'+id+'.geo.json')['minecraft:geometry'][0];
const item=id=>read('behavior_packs/items/'+id+'.json')['minecraft:item'];
const attach=id=>read('resource_packs/attachables/'+id+'.json')['minecraft:attachable'].description;
const animations=read('resource_packs/animations/colossus_gear.animation.json').animations;

test('Colosos: las cuatro piezas independientes conservan la malla y el atlas aprobados y heredan las articulaciones del jugador',()=>{
  for(const [material,revision,line] of [['geode',5,'geoda'],['chitin',4,'quitina']]){
    const source=read('../previews/equipo_colosos/revision_0'+revision+'/'+line+'/armadura.bbmodel');
    const approved=Buffer.from(source.textures[0].source.split(',')[1],'base64');
    const exported=[];
    for(const [i,piece] of ['helmet','chestplate','leggings','boots'].entries()){
      const id=material+'_'+piece,g=geo(id),a=attach(id),it=item(id),bones=new Map(g.bones.map(b=>[b.name,b]));
      assert.equal(a.identifier,it.description.identifier);
      assert.equal(a.geometry.default,g.description.identifier);
      assert.deepEqual(approved,fs.readFileSync(path.join(root,'resource_packs',a.textures.default+'.png')));
      assert.equal(it.components['minecraft:wearable'].protection,[5,10,8,5][i]);
      const slots=[['head'],['body','rightArm','leftArm'],['body','rightLeg','leftLeg'],['rightLeg','leftLeg']][i];
      assert.deepEqual(g.bones.filter(b=>b.cubes?.length).map(b=>b.name).sort(),slots.sort());
      for(const b of g.bones){
        if(b.parent)assert.ok(bones.has(b.parent));
        for(const c of b.cubes??[])exported.push(c.origin.concat(c.size).map(n=>n.toFixed(4)).join(':'));
      }
    }
    const originals=source.elements.map(e=>[-e.to[0],e.from[1],e.from[2],...e.to.map((v,i)=>v-e.from[i])].map(n=>n.toFixed(4)).join(':'));
    // Los ajustes de caja del equipo (0.8.104) modifican solo origen y tamaño de los cubos listados.
    const rest=[...originals];let changed=0;
    for(const cube of exported){const at=rest.indexOf(cube);if(at<0)changed++;else rest.splice(at,1);}
    const listed=['helmet','chestplate','leggings','boots'].reduce((n,piece)=>n+(read('tools/armor_equipo_ajustes.json')[material+'_'+piece]?.length??0),0);
    assert.equal(changed,listed);assert.equal(rest.length,listed);
  }
});
test('Colosos: empuñaduras ligadas a la mano, habilidades acotadas, reposo exacto al acabar y recursos de inventario',()=>{
  const atlas=read('resource_packs/textures/item_texture.json').texture_data;
  for(const [id,damage,dur] of [['telluric_hammer',10,2031],['chitin_staff',7,1561]]){
    const a=attach(id),g=geo(id),it=item(id);
    assert.equal(g.bones[0].binding,'q.item_slot_to_bone_name(c.item_slot)');
    assert.deepEqual(g.bones[0].pivot,g.bones[1].pivot);
    assert.notDeepEqual(animations[a.animations.held_first].bones.gear_pose,animations[a.animations.held_third].bones.gear_pose);
    const clip=animations['animation.warland_venue.'+id+'.ability'];
    for(const v of Object.values(clip.bones).flatMap(Object.values)){
      for(const t of ['0.00',clip.animation_length.toFixed(2)]){
        for(const n of v[t])assert.ok(n===0||n==='v.is_first_person ? 0 : 0');
      }
    }
    assert.equal(it.components['minecraft:damage'].value,damage);
    assert.equal(it.components['minecraft:durability'].max_durability,dur);
    assert.deepEqual(it.components['warland_venue:colossus_gear_use'],{});
  }
  for(const id of ['geode_helmet','geode_chestplate','geode_leggings','geode_boots','chitin_helmet','chitin_chestplate','chitin_leggings','chitin_boots','telluric_hammer','chitin_staff']){
    const tex=atlas['warland_meteor_'+id].textures,buf=fs.readFileSync(path.join(root,'resource_packs',tex+'.png'));
    assert.equal(buf.subarray(1,4).toString(),'PNG');
    // Los iconos de armadura del equipo son de 16 px; los de arma conservan 32 px.
    assert.equal(buf.readUInt32BE(16),id.endsWith('_staff')||id==='telluric_hammer'?32:16);
    for(const l of ['es_ES','es_MX','en_US']){
      const lang=fs.readFileSync(path.join(root,'resource_packs/texts/'+l+'.lang'),'utf8');
      assert.equal(lang.split('\n').filter(x=>x.startsWith('item.warland_meteor:'+id+'.name=')).length,1);
    }
  }
});

test('Las dos aleaciones cuestan ocho fragmentos y su catalizador, se cuecen solamente en alto horno y los fragmentos sueltos carecen de receta de cocción',()=>{
 for(const [branch,fragment,catalyst] of [
   ['resonant_geode','colossus_fragment','amethyst_shard'],
   ['tempered_chitin','centipede_fragment','blaze_powder'],
 ]){
  const raw='raw_'+branch+'_alloy',bar=branch+'_ingot',recipe=name=>read('behavior_packs/recipes/'+name+'.json');
  const mix=recipe(raw)['minecraft:recipe_shaped'];
  assert.deepEqual(mix.pattern,['FFF','FCF','FFF']);
  assert.equal(mix.key.F.item,'warland_meteor:'+fragment);assert.equal(mix.key.C.item,'minecraft:'+catalyst);
  assert.deepEqual(mix.result,{item:'warland_meteor:'+raw,count:1});
  const blast=recipe(bar+'_from_blasting')['minecraft:recipe_furnace'];
  assert.deepEqual(blast.tags,['blast_furnace']);
  assert.equal(blast.input,'warland_meteor:'+raw);assert.equal(blast.output,'warland_meteor:'+bar);
  for(const file of fs.readdirSync(path.join(root,'behavior_packs/recipes'))){
   const furnace=read('behavior_packs/recipes/'+file)['minecraft:recipe_furnace'];
   if(furnace)assert.notEqual(furnace.input?.item??furnace.input,'warland_meteor:'+fragment,file);
  }
 }
});

test('Geoda: cada pierna cubre por sí misma la piel vanilla y su segunda capa en toda la zancada',()=>{
  for(const [bone,cx] of [['rightLeg',-1.9],['leftLeg',1.9]]){
    const solids=['leggings','boots'].flatMap(kind=>geo('geode_'+kind).bones.find(b=>b.name===bone).cubes).filter(c=>!c.rotation);
    // Test separately on the walking bone. The other leg cannot hide a gap in this check.
    const low=[cx-2.25,-.25,-2.25],high=[cx+2.25,12.25,2.25];
    // Tolerancia de 1/16 de bloque: los ajustes de caja del equipo (0.8.104) recortan hasta ese margen la segunda capa.
    const tolerance=.0625;
    const spans=solids.map(c=>[c.origin.map(n=>n+.003-tolerance),c.origin.map((n,k)=>n+c.size[k]-.003+tolerance)]);
    const intervals=low.map((l,k)=>{
      const edges=[l,...new Set(spans.flatMap(b=>b.map(p=>p[k])).filter(n=>n>l&&n<high[k])),high[k]].sort((a,b)=>a-b);
      return [...edges,...edges.slice(1).map((v,i)=>(v+edges[i])/2)];
    });
    for(let k=0;k<3;k++)for(const edge of [low[k],high[k]]){
      const [a,b]=[0,1,2].filter(i=>i!==k),point=[0,0,0];
      point[k]=edge;
      for(const x of intervals[a])for(const y of intervals[b]){
        point[a]=x;point[b]=y;
        assert.ok(spans.some(([lo,hi])=>point.every((n,i)=>n>=lo[i]-1e-7&&n<=hi[i]+1e-7)),bone+' '+point);
      }
    }
  }
});

test('Martillo R3 y báculo R2: la mano equipa la pose aprobada y cada cast mueve el modelo hasta el contacto',()=>{
  const radians=Math.PI/180;
  function spin(v,k,degrees){
    const a=(k+1)%3,b=(k+2)%3,c=Math.cos(degrees*radians),s=Math.sin(degrees*radians),w=[...v];
    w[a]=c*v[a]-s*v[b];w[b]=s*v[a]+c*v[b];return w;
  }
  const studio=(vec,[x,y,z])=>spin(spin(spin(vec,1,y),0,x),2,z);
  const bone=(vec,[x,y,z])=>spin(spin(spin(vec,0,-x),1,-y),2,z);
  const close=(a,b)=>a.forEach((n,k)=>assert.ok(Math.abs(n-b[k])<.00001,a+' / '+b));
  const landmarks=[
    ['telluric_hammer',[-27,90,9],[-47,90,26],'1.16',[-103,90,9],[-128,90,0],[-.1,-.526,-.23]],
    ['chitin_staff',[-29,154,10],[-47,7,26],'1.60',[-77,142,0],[-119,7,11],[-.18,-.22,-.34]],
  ];
  for(const [id,restFP,restTP,time,contactFP,contactTP,shift] of landmarks){
    const a=attach(id),player=animations['animation.warland_venue.'+id+'.ability'];
    assert.match(a.scripts.pre_animation.join(' '),new RegExp(id+'_gesture'));
    assert.match(Object.values(player.timeline).flat().join(' '),new RegExp(id+'_cast_at'));
    assert.equal(geo(id).bones.find(x=>x.name==='gear_art').parent,'gear_pose');
    for(const [mode,rest,target] of [['first',restFP,contactFP],['third',restTP,contactTP]]){
      const cast=animations[a.animations['cast_'+mode]],track=cast.bones.gear_art.rotation;
      assert.equal(cast.anim_time_update,'v.gear_phase');
      assert.deepEqual(track['0.00'],[0,0,0]);assert.deepEqual(track[cast.animation_length.toFixed(2)],[0,0,0]);
      for(const basis of [[1,0,0],[0,1,0],[0,0,1]]){
        close(studio(bone(basis,track[time]),rest),studio(basis,target));
      }
      if(mode==='first'){
        const [x,y,z]=cast.bones.gear_pose.position[time];
        const view=spin(spin(spin(spin([-x,y,z],0,-125),0,-95),1,45),2,115);
        close(view.map(n=>n/16),shift);
      }
    }
  }
});

test('Descripción de Geoda y Quitina disponible en las tres traducciones, con líneas cortas para inventario',()=>{
  for(const locale of ['es_ES','es_MX','en_US']){
    const rows=fs.readFileSync(path.join(root,'resource_packs/texts',locale+'.lang'),'utf8').split('\n');
    for(const set of ['geode','chitin']){
      const keys='warland_venue.armor.'+set+'.';
      const lines=rows.filter(line=>line.startsWith(keys));
      assert.equal(lines.length,6);
      for(const [index,line] of lines.entries()){
        assert.ok(line.startsWith(keys+index+'='));
        assert.ok(line.split('=')[1].length<=50);
      }
      assert.match(lines[0],/4 (piezas|pieces)/);
    }
  }
});

test('Armaduras astrales: las ocho ofertas reproducen los cubos y el atlas de las vistas R1',()=>{
 for(const [branch,model] of [['astral_light','luz'],['astral_dark','oscuridad']]){
  const source=read('../previews/armaduras_astrales/revision_01/'+model+'.bbmodel');
  const groups=new Map(source.groups.map(g=>[g.uuid,g.name]));
  function count(node){return node.children.reduce((n,child)=>n+(typeof child==='string'?1:count(child)),0);}
  for(const [piece,group] of [['helmet','casco'],['chestplate','peto'],['leggings','grebas'],['boots','botas']]){
   const id=branch+'_'+piece,g=geo(id),a=attach(id);
   assert.equal(item(id).description.identifier,a.identifier);
   assert.equal(g.description.identifier,a.geometry.default);
   assert.deepEqual(fs.readFileSync(path.join(root,'resource_packs',a.textures.default+'.png')),Buffer.from(source.textures[0].source.split(',')[1],'base64'));
   assert.equal(g.bones.reduce((n,b)=>n+(b.cubes?.length??0),0),count(source.outliner.find(node=>groups.get(node.uuid)===group)));
  }
 }
});
