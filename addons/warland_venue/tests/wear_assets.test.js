import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {creatures} from '../src/core/Colossi.js';
import {masteryTitle} from '../src/core/BestiaryMastery.js';

const read=path=>JSON.parse(readFileSync('resource_packs/'+path,'utf8'));
test('Maestría · seis láminas independientes, con título exacto y sin ocupar otras páginas',()=>{
 const file=read('ui/server_form.json'),panel=file.warland_venue_agenda;
 assert.ok(panel.bindings[1].source_property_name.includes(masteryTitle));
 assert.ok(file.long_form.modifications[0].value[1].source_property_name.includes(masteryTitle));
 const pages=panel.controls.flatMap(c=>Object.entries(c)).filter(([,item])=>item.texture&&item.size[0]==='100%');
 for(const [kind,spec] of Object.entries({...creatures,geode_colossus_rare:{name:'Geoda excepcional'}})){
   const title=masteryTitle+spec.name;
   const visible=pages.filter(([,art])=>art.bindings.some(b=>b.source_property_name==='((#title_text - \' ‹\' - \' ›\') = \''+title+'\')'));
   assert.equal(visible.length,1,title);
   const [key,image]=visible[0];
   assert.equal(key,'mastery_'+kind);
   const png=readFileSync('resource_packs/'+image.texture+'.png');
   assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[600,348]);
 }
});
test('Agujas de Geoda · una partícula por punto, altura de dos bloques y 2,5 s',()=>{
 for(const name of ['geode_spire','geode_spire_rare']){
   const {description,components}=read('particles/'+name+'.json').particle_effect;
   assert.equal(description.identifier,'warland_venue:'+name);
   assert.equal(components['minecraft:emitter_rate_instant'].num_particles,1);
   assert.equal(components['minecraft:particle_lifetime_expression'].max_lifetime,2.5);
   const bill=components['minecraft:particle_appearance_billboard'];
   const texture=readFileSync('resource_packs/'+description.basic_render_parameters.texture+'.png');
   assert.deepEqual([texture.readUInt32BE(16),texture.readUInt32BE(20)],bill.uv.uv_size);
   const y=components['minecraft:particle_motion_parametric'].relative_position[1];
   assert.deepEqual(bill.size,[.5,y]);
   const radius=Function('v','math','return ('+y+')');
   for(const [particle_age,expected] of [[0,0],[.16,.5],[1,1],[2.5,0]]){
     assert.equal(radius({particle_age},{min:Math.min,clamp:(v,a,b)=>Math.min(b,Math.max(a,v))}),expected);
   }
 }
});
test('Los atlas de desgaste son distintos y la variante de ojos solo altera iris originales',()=>{
 execFileSync('python3',['-c',`
from pathlib import Path
from PIL import Image,ImageChops
root=Path('resource_packs/textures/entity/warland_venue')
for k in ['astral_centipede','geode_colossus','geode_colossus_rare','coastal_crab','golden_owl','gorilla']:
    def load(key):return Image.open(root/(key+'.png')).convert('RGB')
    previous=None
    original=k.replace('_rare','')
    def mask(key):return ImageChops.difference(load(key),load(key+'_frenzy')).convert('L').point(lambda x:255 if x else 0)
    iris=mask(original)
    for stage in ['','_wear1','_wear2']:
        assert mask(k+stage).tobytes()==iris.tobytes(),k+stage
        tex=load(k+stage)
        if previous:
            changes=ImageChops.difference(previous,tex).convert('L')
            assert sum(changes.histogram()[1:])>20,k+stage
        previous=tex
`]);
});
