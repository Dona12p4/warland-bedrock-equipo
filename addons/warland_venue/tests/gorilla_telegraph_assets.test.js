import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {gorillaCue} from '../src/core/GorillaWarnings.js';

test('Recursos de aviso exclusivos del gorila, visibles sin luz y con un emisor por marca',async()=>{
 const {buildGorillaTelegraphs}=await import(pathToFileURL(path.resolve('tools/gorilla_telegraph_assets.mjs')));
 const target=fs.mkdtempSync(path.join(os.tmpdir(),'venue-gorilla-assets-'));
 const write=(file,value)=>{
  const output=path.join(target,file);fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,JSON.stringify(value));
 };
 const read=file=>JSON.parse(fs.readFileSync(path.join(target,file),'utf8'));
 const sounds='resource_packs/sounds/sound_definitions.json',totem={sounds:['sounds/warland_venue/totem_roar']};
 try{
  write(sounds,{format_version:'1.14.0',sound_definitions:{'warland_venue.totem_roar':totem}});
  buildGorillaTelegraphs(target,write);
  const events=read(sounds).sound_definitions;
  const leaf=fs.readFileSync(path.join(target,'resource_packs/textures/particle/gorilla_leaf.png'));
  assert.deepEqual([leaf.readUInt32BE(16),leaf.readUInt32BE(20)],[8,8]);
  assert.deepEqual(events['warland_venue.totem_roar'],totem);
  const audio=new Set();
  for(const {particle,sound} of Object.values(gorillaCue)){
   const fx=read('resource_packs/particles/'+particle+'.json').particle_effect;
   assert.equal(fx.description.identifier,'warland_venue:'+particle);
   assert.equal(fx.components['minecraft:emitter_rate_instant'].num_particles,1);
   assert.equal(fx.components['minecraft:particle_appearance_lighting'],undefined);
   const ogg=path.join(target,'resource_packs',events[sound].sounds[0]+'.ogg');
   const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,channels,duration','-of','json',ogg]));
   assert.equal(info.streams[0].codec_name,'vorbis');
   assert.equal(info.streams[0].channels,1);
   assert.ok(Number(info.streams[0].duration)>.25&&Number(info.streams[0].duration)<.8);
   audio.add(fs.readFileSync(ogg).toString('base64'));
  }
  assert.equal(audio.size,3);
 }finally{fs.rmSync(target,{recursive:true,force:true});}
});
