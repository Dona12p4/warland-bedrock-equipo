import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const api=(p)=>import(pathToFileURL(path.resolve('tools/simulador',p)).href);
const {sinRutas}=await api('sin_rutas.mjs');
const {pareceRuta}=await api('animacion/corredor_scripts.mjs');

for (const [nombre,ruta] of [
  ['unidad', 'X:\\Mundo de Ensayo\\Diseño\\scripts\\main.js'],
  ['unidad con barras', 'X:/Mundo de Ensayo/Diseño/scripts/main.js'],
  ['compartida', '\\\\ejemplo\\Ensayo\\Diseño\\scripts\\main.js'],
  ['entre comillas', '"X:\\Mundo de Ensayo\\Diseño\\scripts\\main.js"']
]) {
  test('Aviso de importación sin ruta personal · '+nombre,()=>{
    const raw="Cannot find package '@minecraft/inexistente' imported from "+ruta;
    assert.equal(pareceRuta(raw),true);
    const msg=sinRutas(raw,{generico:true});
    assert.doesNotMatch(msg,/Ensayo|Diseño|ejemplo|X:|scripts/);
    assert.match(msg,/@minecraft\/inexistente/);
    assert.match(msg,/main\.js/);
    assert.equal(sinRutas(msg,{generico:true}),msg);
  });
}
test('Dos rutas y posición en el mismo aviso',()=>{
  const x=sinRutas('X:\\Uno\\a.js:2, Y:\\Dos\\b.js:17',{generico:true});
  assert.equal(x,'<ruta>/a.js:2, <ruta>/b.js:17');
});
test('No altera identificadores de recursos ni órdenes válidas',()=>{
  for(const s of ['minecraft:stone','minecraft:a/b','1/2 y 3/4','sonido/golpe','/tp 0 0 0','warland_venue.exit_geode_colossus']){
    assert.equal(pareceRuta(s),false);
    if (!s.startsWith('/')) assert.equal(sinRutas(s,{generico:true}),s);
  }
});
test('Conserva texto posterior a una ruta en un error de Windows',()=>{
  const msg=sinRutas("No se encuentra 'X:\\Mundo de Ensayo\\Diseño\\lib.js', revisar @minecraft/server",{generico:true});
  assert.equal(msg,"No se encuentra '<ruta>/lib.js', revisar @minecraft/server");
});
