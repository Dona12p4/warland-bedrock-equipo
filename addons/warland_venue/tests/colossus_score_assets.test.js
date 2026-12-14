import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {musicTicks,colossusScoreSound,colossusScoreTrack,scoreSpecies,scoreTiming} from '../src/core/ColossusScore.js';

test('La partitura compila 36 clips OGG para cinco especies y conserva las definiciones ajenas',async()=>{
  const {buildColossusScore}=await import(pathToFileURL(path.resolve('tools/colossus_score.mjs')));
  const target=fs.mkdtempSync(path.join(os.tmpdir(),'venue-score-assets-'));
  const sounds='resource_packs/sounds/sound_definitions.json',original={category:'hostile',sounds:['sounds/old']};
  const write=(file,json)=>{
    const output=path.join(target,file);fs.mkdirSync(path.dirname(output),{recursive:true});
    fs.writeFileSync(output,JSON.stringify(json));
  };
  try{
    write(sounds,{format_version:'1.14.0',sound_definitions:{old:original}});
    buildColossusScore(target,write);
    const entries=JSON.parse(fs.readFileSync(path.join(target,sounds),'utf8')).sound_definitions;
    assert.deepEqual(entries.old,original);
    assert.equal(Object.keys(entries).length,37);
    const names=Object.keys(scoreSpecies).flatMap(kind=>['entry','ambient','exit'].map(moment=>[colossusScoreSound(kind,moment),moment]));
    for(const kind of Object.keys(scoreSpecies)){
      names.push(['warland_venue.rage_'+kind,'rage',32]);
      for(const id of ['alert','fury'])names.push([colossusScoreTrack(id,kind),id,musicTicks(kind)]);
    }
    for(const kind of Object.keys(scoreSpecies))names.push(['warland_venue.frenzy_'+kind,'warning',30]);
    names.push(['warland_venue.frenzy_open','open',25]);
    let bytes=0;
    for(const [name,moment,duration] of names){
      const file=path.join(target,'resource_packs',entries[name].sounds[0].name+'.ogg');
      const sample=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,channels,duration','-of','json',file])).streams[0];
      assert.equal(sample.codec_name,'vorbis');assert.equal(sample.channels,1);
      assert.ok(Math.abs(Number(sample.duration)-(duration??scoreTiming[moment])/20)<.055);
      assert.equal(entries[name].sounds[0].is3D,moment!=='alert'&&moment!=='fury');
      bytes+=fs.statSync(file).size;
    }
    assert.ok(bytes<2000000);
  }finally{fs.rmSync(target,{recursive:true,force:true});}
});
