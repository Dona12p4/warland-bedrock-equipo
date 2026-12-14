import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

test('Colosos · diez pistas privadas distintas de cuatro segundos, Vorbis estéreo y sin bucle',()=>{
  const defs=JSON.parse(readFileSync('resource_packs/sounds/sound_definitions.json','utf8')).sound_definitions;
  const unique=new Set();
  for(const direction of ['entry','exit']){
    for(const species of ['geode_colossus','astral_centipede','coastal_crab','golden_owl','gorilla']){
      const key=direction+'_'+species,path='sounds/warland_venue/'+key;
      assert.deepEqual(defs['warland_venue.'+key],{category:'ambient',sounds:[{name:path,is3D:false}]});
      const ogg=readFileSync('resource_packs/'+path+'.ogg');
      unique.add(createHash('sha256').update(ogg).digest('hex'));
      const id=ogg.indexOf(Buffer.from([1,...Buffer.from('vorbis')]));
      assert.ok(id>0,key);
      assert.equal(ogg[id+11],2);
      const rate=ogg.readUInt32LE(id+12);
      assert.equal(rate,48000);
      let cursor=0;
      while(cursor<ogg.length){
        assert.equal(ogg.toString('ascii',cursor,cursor+4),'OggS',key);
        const table=ogg.subarray(cursor+27,cursor+27+ogg[cursor+26]);
        if(ogg[cursor+5]&4){
          assert.equal(ogg.readBigUInt64LE(cursor+6),BigInt(rate*4),key);
          cursor+=27+table.length+table.reduce((a,b)=>a+b,0);
          assert.equal(cursor,ogg.length,'pista concatenada '+key);
          break;
        }
        cursor+=27+table.length+table.reduce((a,b)=>a+b,0);
        assert.ok(cursor<ogg.length,'falta fin de pista '+key);
      }
    }
  }
  assert.equal(unique.size,10);
});
