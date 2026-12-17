// Partículas, Plan B Task 4: los `particles/*.json` de los RP del servidor de pruebas (solo lectura; se omite con AVISO si falta la raíz externa).
// Los nombres de addons no aparecen aquí: se recorre por glob.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {hashArbol} from './helpers/hash_arbol.mjs';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {rutaExterna} = await imp('tools/simulador/rutas.mjs');
const P = await imp('tools/simulador/dibujo/particulas.js');
const {medirRendimiento} = await imp('tools/simulador/animacion/medir_rendimiento.mjs');

const RAIZ = rutaExterna('servidor_pruebas_bedrock/resource_packs');
const motivo = fs.existsSync(RAIZ) ? false : 'no existe servidor_pruebas_bedrock/resource_packs bajo la raíz externa (WARLAND_EXTERNAL_ROOT)';
if (motivo) console.warn(`AVISO: se omite la prueba de partículas con addons reales: ${motivo}`);

const esDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
/** Todos los `particles/**.json` de cada RP (por glob). */
function archivosDeParticulas(raiz) {
  const salida = [];
  const recorrer = (d) => {
    for (const e of fs.readdirSync(d, {withFileTypes: true})) {
      const p = path.join(d, e.name);
      if (e.isDirectory() || (e.isSymbolicLink() && esDir(p))) recorrer(p);
      else if (e.name.endsWith('.json')) salida.push(p);
    }
  };
  for (const rp of fs.readdirSync(raiz, {withFileTypes: true})) {
    const dir = path.join(raiz, rp.name, 'particles');
    if (esDir(dir)) recorrer(dir); // los RP pueden ser enlaces
  }
  return salida.sort();
}
const colector = () => { const avisos = []; return {avisos, aviso: (m) => avisos.push(m), supuesto() {}}; };

test('partículas reales: leerParticula no lanza, el 75 % o más sin aviso de campo ni variable, cuadros acotados y finitos, sin rutas', {skip: motivo || false}, () => {
  const antes = hashArbol(RAIZ);
  const archivos = archivosDeParticulas(RAIZ);
  assert.ok(archivos.length > 0, 'hay partículas');
  let limpias = 0;
  const textos = [];
  for (const archivo of archivos) {
    const av = colector();
    let json = null;
    try { json = JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch { /* JSON roto: leerParticula debe tolerar null */ }
    const def = P.leerParticula(json, {id: 'p', avisos: av});
    if (def) {
      const cuadros = P.cuadrosEn(P.crearEmisores({eventos: [{t_s: 0, id: 'p'}], semilla: 1}), 0.5, {definiciones: {p: def}, anclaDe: () => [0, 0, 0], avisos: av});
      assert.ok(cuadros.length <= P.TOPE_EMISOR, `${cuadros.length} cuadros`);
      for (const c of cuadros) {
        const numeros = [...c.centro, ...c.mitad, c.giro, ...c.color, ...c.uv];
        assert.ok(numeros.every(Number.isFinite), 'cuadro con NaN o infinito');
      }
    }
    textos.push(...av.avisos);
    if (!av.avisos.some((a) => /no soportado|no definida/.test(a))) limpias += 1;
  }
  const fraccion = limpias / archivos.length;
  console.log(`partículas reales: ${archivos.length} archivos, ${(fraccion * 100).toFixed(1)} % sin aviso de campo ni variable`);
  assert.ok(fraccion >= 0.75, `solo el ${(fraccion * 100).toFixed(1)} % queda sin avisos de campo`);
  const todo = textos.join('\n');
  assert.ok(!/\/(home|var|Users)\//.test(todo) && !todo.includes(RAIZ), 'los avisos no llevan rutas');
  assert.equal(hashArbol(RAIZ), antes, 'el RP no se toca');
});

test('rendimiento (se mide solo con WARLAND_MEDIR=1): juego a 1024 px con 2000 cuadros contra sin cuadros', () => {
  if (process.env.WARLAND_MEDIR !== '1') { console.warn('AVISO: sin medir el tiempo de los cuadros; se mide con WARLAND_MEDIR=1'); return; }
  const sin = medirRendimiento({tam: 1024, fps: 30, fotogramas: 5, perfil: 'juego'});
  const con = medirRendimiento({tam: 1024, fps: 30, fotogramas: 5, perfil: 'juego', cuadros: P.TOPE_FOTOGRAMA});
  console.log(`rendimiento juego 1024 px: ${sin.ms_por_fotograma} ms sin cuadros, ${con.ms_por_fotograma} ms con ${P.TOPE_FOTOGRAMA} cuadros`);
});
