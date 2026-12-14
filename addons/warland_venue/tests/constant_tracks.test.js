import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const {compactConstantTracks}=await import(pathToFileURL(path.resolve('tools/constant_tracks.mjs')));
test('Conserva extremos y duración, sin tocar movimiento, curvas ni expresiones de Bedrock',()=>{
 const constant={'0.0':['0','1','2'],'0.1':['0','1','2'],'1':['0','1','2']};
 const dynamic={'0':[0,0,0],'.2':[0,1,0],'1':[0,0,0]};
 const pre={pre:[1,0,0],post:[0,0,0]},curve={'0':pre,'1':pre,'2':pre};
 const expr=['q.life_time',0,0];
 const clips={test:{animation_length:2,bones:{a:{rotation:constant,position:dynamic,scale:curve},b:{rotation:{'0':expr,'1':expr,'2':expr}}}}};
 const expected=structuredClone(clips);delete expected.test.bones.a.rotation['0.1'];
 compactConstantTracks(clips);assert.deepEqual(clips,expected);
});
