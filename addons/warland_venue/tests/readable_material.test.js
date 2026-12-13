import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const parent=path.resolve(import.meta.dirname,'..'),root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const {generateSurfaceAssets,APPROVED_ATLAS_HASH,READABLE_ATLAS_HASH,READABLE_STATE,READABLE_CORE_PATCHES}=await import(pathToFileURL(path.join(root,'tools/meteor_surface.mjs')));
const source=path.resolve(root,'../models_src/meteorito/revisiones');
const old=fs.readFileSync(path.join(source,'revision_11/materiales/meteorito_astral.png'));
const clean=fs.readFileSync(path.join(source,'revision_11/materiales/meteorito_corteza.png'));
const text=fs.readFileSync(path.join(root,'src/events/meteor/ShapeData.ts'),'utf8');
const voxels=JSON.parse(text.match(/= (.*) as const/)[1]);
const legacy=generateSurfaceAssets(voxels,old),readable=generateSurfaceAssets(voxels,old,clean);
function pixels(buffer){
 assert.equal(buffer.readUInt32BE(16),512);assert.equal(buffer.readUInt32BE(20),512);assert.equal(buffer[24],8);assert.equal(buffer[25],6);
 const chunks=[];for(let i=8;i<buffer.length;){const n=buffer.readUInt32BE(i);if(buffer.toString('ascii',i+4,i+8)==='IDAT')chunks.push(buffer.subarray(i+8,i+8+n));i+=n+12;}
 const raw=inflateSync(Buffer.concat(chunks)),rgba=Buffer.alloc(512*512*4),stride=512*4+1;
 for(let y=0;y<512;y++){assert.equal(raw[y*stride],0);raw.copy(rgba,y*512*4,y*stride+1,(y+1)*stride);}
 return rgba;
}
const isViolet=(r,g,b)=>r>85&&b>r&&b>g*1.5;
test('Material legible conserva atlas aprobado, canal alfa y ausencia de señales violetas en corteza',()=>{
 assert.equal(createHash('sha256').update(old).digest('hex'),APPROVED_ATLAS_HASH);
 assert.equal(createHash('sha256').update(clean).digest('hex'),READABLE_ATLAS_HASH);
 const a=pixels(old),b=pixels(clean);let signals=0;
 for(let i=0;i<a.length;i+=4){assert.equal(a[i+3],b[i+3]);if(b[i+3]&&isViolet(b[i],b[i+1],b[i+2]))signals++;}
 assert.equal(signals,0);
});
test('Todos los recortes de núcleo contienen veta violeta clara y píxeles opacos del atlas R10',()=>{
 const rgba=pixels(old);
 for(const [x,y] of READABLE_CORE_PATCHES){let violet=0;
  for(let v=y;v<y+16;v++)for(let u=x;u<x+16;u++){
   const i=(v*512+u)*4;assert.equal(rgba[i+3],255);if(isViolet(rgba[i],rgba[i+1],rgba[i+2]))violet++;
  }
  assert.ok(violet>=37&&violet<=55,`${x},${y}: ${violet}`);
 }
});
test('Índices, geometrías y condiciones legacy permanecen idénticos; readable añade sólo nueve reglas',()=>{
 assert.equal(readable.data,legacy.data);
 assert.deepEqual(readable.geometry['minecraft:geometry'].slice(0,343),legacy.geometry['minecraft:geometry']);
 for(const name of ['rock','core'])assert.deepEqual(readable.permutations[name].slice(0,335),legacy.permutations[name]);
 assert.equal(readable.geometry['minecraft:geometry'].length,351);
 assert.equal(readable.permutations.rock.length,336);assert.equal(readable.permutations.core.length,343);
 assert.equal(readable.metadata.block_state_combinations,4032);
 assert.deepEqual(readable.metadata.states[READABLE_STATE],[false,true]);
});
test('Las335 posiciones distinguen núcleo de roca sin renumerar; false conserva el resultado anterior',()=>{
 const matches=(condition,states)=>Function('s',`return (${condition.replace(/q\.block_state\('([^']+)'\)/g,(_,key)=>`s[${JSON.stringify(key)}]`)});`)(states);
 const resolved=(name,states,assets)=>{
  const components={};for(const permutation of assets.permutations[name])if(matches(permutation.condition,states))Object.assign(components,permutation.components);
  return components;
 };
 for(let index=1;index<=335;index++){
  const states={'warland_meteor:surface_a':index%16,'warland_meteor:surface_b':Math.floor(index/16)%7,'warland_meteor:surface_c':Math.floor(index/112),[READABLE_STATE]:false};
  for(const name of ['rock','core'])assert.deepEqual(resolved(name,states,readable),resolved(name,states,legacy));
  states[READABLE_STATE]=true;
  const rock=resolved('rock',states,readable),core=resolved('core',states,readable);
  assert.equal(rock['minecraft:material_instances'].surface.texture,'warland_meteor_readable_rock');
  assert.equal(core['minecraft:material_instances'].surface.texture,'warland_meteor_surface');
  assert.equal(core['minecraft:geometry'].identifier,`geometry.warland_meteor.core_readable_${index%8}`);
 }
 const zero={'warland_meteor:surface_a':0,'warland_meteor:surface_b':0,'warland_meteor:surface_c':0,[READABLE_STATE]:true};
 assert.deepEqual(resolved('rock',zero,readable),{});assert.deepEqual(resolved('core',zero,readable),{});
});

test('R11: sólo cambian los texeles violetas de R9; roca, cian, alfa y fragmento exactos',()=>{
 const palette=JSON.parse(fs.readFileSync(path.join(source,'revision_11/materiales/paleta.json')));
 for(const name of ['meteorito_astral','meteorito_corteza']){
  const before=pixels(fs.readFileSync(path.join(source,`revision_09/materiales/${name}.png`)));
  const after=pixels(fs.readFileSync(path.join(source,`revision_11/materiales/${name}.png`)));
  let changed=0;
  for(let i=0;i<before.length;i+=4){
   assert.equal(after[i+3],before[i+3]);
   if(!before[i+3]){assert.deepEqual(after.subarray(i,i+4),before.subarray(i,i+4));continue;}
   const rgb=Array.from(before.subarray(i,i+3)),key=rgb.join(',');
   assert.deepEqual(Array.from(after.subarray(i,i+3)),palette[key]);
   if(!isViolet(...rgb))assert.deepEqual(after.subarray(i,i+4),before.subarray(i,i+4));
   else {changed++;assert.ok(after[i]>before[i]);assert.ok(after[i+2]>before[i+2]);}
  }
  if(name==='meteorito_astral')assert.ok(changed>0);else assert.equal(changed,0);
 }
 for(const name of ['rock','fragment'])assert.deepEqual(fs.readFileSync(path.join(source,`revision_11/materiales/${name}.png`)),fs.readFileSync(path.join(source,`revision_09/materiales/${name}.png`)));
});
