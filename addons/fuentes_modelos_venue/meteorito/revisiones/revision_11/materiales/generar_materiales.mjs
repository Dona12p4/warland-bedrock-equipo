// R11: sustitución de paleta, conserva cada texel/UV/alfa de R9.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {png} from '../../revision_09/materiales/png.mjs';
const require=createRequire(import.meta.url),OUT=import.meta.dirname,OLD=path.resolve(OUT,'../../revision_09/materiales');
const sharp=require(path.join(process.env.XDG_CACHE_HOME??path.join(os.homedir(),'.cache'),'blockbench-mcp-headless/render/node_modules/sharp'));
const palette=JSON.parse(fs.readFileSync(path.join(OUT,'paleta.json'),'utf8'));
const hashes={};
for(const name of ['rock','core','meteorito_astral','meteorito_corteza']){
 const {data,info}=await sharp(path.join(OLD,name+'.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 for(let i=0;i<data.length;i+=4){if(!data[i+3])continue;const key=Array.from(data.subarray(i,i+3)).join(',');if(!palette[key])throw Error('Color sin correspondencia: '+key);data.set(palette[key],i);}
 const bytes=png({w:info.width,h:info.height,pixels:data});fs.writeFileSync(path.join(OUT,name+'.png'),bytes);hashes[name+'.png']=createHash('sha256').update(bytes).digest('hex');
}
// Fragmento aceptado: permanece idéntico. R11 sólo cambia cuerpo y bloques.
fs.copyFileSync(path.join(OLD,'fragment.png'),path.join(OUT,'fragment.png'));
for(const name of ['meteorito_astral','cuerpo_fracturado','cuerpo_pendiente']){
 const model=JSON.parse(fs.readFileSync(path.join(OLD,'..',name+'.bbmodel'),'utf8'));
 for(let i=0;i<model.textures.length;i++){const file=name!=='meteorito_astral'&&i===0?'meteorito_corteza':'meteorito_astral';Object.assign(model.textures[i],{name:file+' R11',source:'data:image/png;base64,'+fs.readFileSync(path.join(OUT,file+'.png')).toString('base64')});}
 fs.writeFileSync(path.join(OUT,'..',name+'.bbmodel'),JSON.stringify(model,null,2)+'\n');
}
fs.writeFileSync(path.join(OUT,'materiales.json'),JSON.stringify({revision:'11',status:'Roca R9 intacta; brillo solo en grietas, por validar en cliente',method:'Sustitución de tres tonos violeta guiada por imagegen. Roca y cian R9 idénticos. Misma distribución, alfa, dimensiones y UV.',palette,files:hashes},null,2)+'\n');
console.log('R11: núcleo y atlas con grietas aclaradas; roca y atlas de corteza idénticos R9; fragmento, geometría y máscaras conservados.');
