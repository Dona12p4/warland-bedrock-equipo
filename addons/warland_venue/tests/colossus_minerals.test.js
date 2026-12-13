import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root=fs.existsSync(path.join(import.meta.dirname,'../behavior_packs'))?path.resolve(import.meta.dirname,'..'):path.resolve(import.meta.dirname,'../..');
const json=rel=>JSON.parse(fs.readFileSync(path.join(root,rel),'utf8'));
const atlas=json('resource_packs/textures/item_texture.json').texture_data;
test('Ocho minerales de los colosos tienen iconos propios y conservan la fuente de cada etapa',()=>{
 const files=new Set(),pixels=new Set();
 for(const [raw,cooked,branch,source,study] of [
  ['colossus_fragment','vitrified_geode','resonant_geode','geode_colossus/revision_08','geoda'],
  ['centipede_fragment','tempered_chitin','tempered_chitin','astral_centipede/revision_05','quitina'],
 ]){
  for(const [id,art] of [
   [raw,'models_src/colosos/'+source+'/'+raw+'.png'],
   [cooked,'models_src/colosos/minerales_r2/'+cooked+'.png'],
   ['raw_'+branch+'_alloy','models_src/colosos/minerales_r2/raw_'+branch+'_alloy.png'],
   [branch+'_ingot','previews/equipo_colosos/revision_01/'+study+'/lingote.png'],
  ]){
   const item=json('behavior_packs/items/'+id+'.json')['minecraft:item'];
   const file=atlas[item.components['minecraft:icon']].textures+'.png';
   const png=fs.readFileSync(path.join(root,'resource_packs',file));
   assert.deepEqual(png,fs.readFileSync(path.resolve(root,'..',art)),id);
   assert.equal(png.readUInt32BE(16),16);
   files.add(file);pixels.add(png.toString('base64'));
  }
 }
 assert.equal(files.size,8);assert.equal(pixels.size,8);
});
