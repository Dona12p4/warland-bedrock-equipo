// Recorridos, Task 6: humo en navegador real (sin interfaz, perfil temporal, CDP): grabar, descargar y reproducir en headless.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const {parsearRecorrido} = await import(pathToFileURL(path.resolve('tools/simulador/recorrido/formato.js')).href);

const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const enPath = (n) => (process.env.PATH ?? '').split(path.delimiter).some((d) => d && fs.existsSync(path.join(d, n)));

/** Orden de arranque del navegador sin interfaz o null. WARLAND_NAVEGADOR, binarios Chromium del PATH o Brave en flatpak. */
function comandoNavegador(perfil) {
  const extra = ['--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${perfil}`, '--remote-debugging-port=0', '--window-size=1920,1080', 'about:blank'];
  if (process.env.WARLAND_NAVEGADOR) return fs.existsSync(process.env.WARLAND_NAVEGADOR) ? [process.env.WARLAND_NAVEGADOR, extra] : null;
  for (const n of ['chromium', 'chromium-browser', 'google-chrome', 'brave-browser']) if (enPath(n)) return [n, extra];
  if (enPath('flatpak') && spawnSync('flatpak', ['info', 'com.brave.Browser'], {stdio: 'ignore'}).status === 0) return ['flatpak', ['run', `--filesystem=${perfil}`, 'com.brave.Browser', ...extra]];
  return null;
}
const puertoLibre = () => new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const {port} = s.address(); s.close(() => res(port)); }); });

async function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('CDP: no conecta')); });
  let id = 0;
  const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); const p = pend.get(d.id); if (p) { pend.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } };
  const enviar = (method, params = {}) => new Promise((res, rej) => { pend.set(++id, {res, rej}); ws.send(JSON.stringify({id, method, params})); });
  const evaluar = async (expr) => (await enviar('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true})).result.value;
  return {enviar, evaluar, cerrar: () => ws.close()};
}

/** Termina solo los procesos propios (grupo): SIGTERM, espera hasta 10 s y SIGKILL si siguen vivos. */
async function terminar(hijos) {
  const vivo = (h) => { try { process.kill(-h.pid, 0); return true; } catch { return false; } };
  for (const h of hijos) { try { process.kill(-h.pid, 'SIGTERM'); } catch { /* ya terminó */ } }
  for (let i = 0; i < 50 && hijos.some(vivo); i++) await dormir(200);
  for (const h of hijos.filter(vivo)) { try { process.kill(-h.pid, 'SIGKILL'); } catch { /* ya terminó */ } }
  for (let i = 0; i < 25 && hijos.some(vivo); i++) await dormir(200);
}

async function esperar(fn, ms, que) {
  const fin = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > fin) throw new Error(`tiempo agotado: ${que}`);
    await dormir(200);
  }
}

const hay = comandoNavegador('x') !== null;
if (!hay) console.warn('AVISO: sin navegador, humo de recorridos omitido');

test('humo en navegador: grabar acciones reales, descargar y reproducir en headless', {skip: hay ? false : 'sin navegador', timeout: 300000}, async (t) => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-recorrido-'));
  const cmd = comandoNavegador(perfil);
  const hijos = [];
  let c;
  t.after(async () => {
    try { await c?.enviar('Browser.close'); } catch { /* ya cerrado */ }
    c?.cerrar();
    await terminar(hijos);
    fs.rmSync(perfil, {recursive: true, force: true});
  });
  const puerto = await puertoLibre();
  const srv = spawn(process.execPath, ['tools/simulador/cli.mjs', '--escenarios', 'tests/fixtures/sim/scroll/escenarios', 'lista_larga', '--no-abrir', '--puerto', String(puerto)],
    {detached: true, stdio: 'ignore', env: {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}});
  hijos.push(srv);
  const nav = spawn(cmd[0], cmd[1], {detached: true, stdio: 'ignore'});
  hijos.push(nav);
  nav.on('error', () => {});
  const dp = path.join(perfil, 'DevToolsActivePort');
  const depuracion = await esperar(() => (fs.existsSync(dp) ? fs.readFileSync(dp, 'utf8').split('\n')[0] : null), 60000, 'navegador');
  const pestana = await (await fetch(`http://127.0.0.1:${depuracion}/json/new?about:blank`, {method: 'PUT'})).json();
  c = await cdp(pestana.webSocketDebuggerUrl);
  await c.enviar('Emulation.setDeviceMetricsOverride', {width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false});
  await esperar(async () => { try { return (await fetch(`http://127.0.0.1:${puerto}/api/escenario`)).ok; } catch { return false; } }, 60000, 'servidor');
  await c.enviar('Page.navigate', {url: `http://127.0.0.1:${puerto}/`});
  await esperar(() => c.evaluar("document.querySelector('#lienzo')?.children.length > 0 && !document.querySelector('#grabar').disabled"), 90000, 'lienzo con hijos y #grabar habilitado');

  const centro = (i) => c.evaluar(`(() => { const e = document.querySelector('#lienzo [data-indice="${i}"]'); if (!e) return null; const r = e.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()`);
  const cuerpo = () => c.evaluar("document.querySelector('#lienzo').textContent");
  const raton = (type, p, extra = {}) => c.enviar('Input.dispatchMouseEvent', {type, x: p.x, y: p.y, button: 'left', clickCount: 1, ...extra});
  const pulsado = (id) => c.evaluar(`document.querySelector('${id}').getAttribute('aria-pressed')`);

  // Grabar reinicia el escenario: la página recarga y reanuda grabando.
  await c.evaluar("document.querySelector('#grabar').click()");
  await esperar(() => c.evaluar("document.querySelector('#lienzo')?.children.length > 0 && document.querySelector('#grabar')?.getAttribute('aria-pressed') === 'true'"), 90000, 'recarga grabando');

  const p1 = await centro(1);
  assert.ok(p1, 'fila 1 dibujada');
  await raton('mouseMoved', p1, {button: 'none'}); await raton('mousePressed', p1); await raton('mouseReleased', p1); await dormir(500);
  assert.match(await cuerpo(), /pulsado: 1/, 'el clic pulsa la fila 1');
  await c.enviar('Input.dispatchMouseEvent', {type: 'mouseWheel', x: p1.x, y: p1.y, deltaX: 0, deltaY: 100});
  await dormir(500);
  // Ida y vuelta: sale más de 6 px UI y vuelve a menos de 6 de `desde` antes de soltar.
  const ini = await centro(3);
  assert.ok(ini, 'fila 3 dibujada');
  await raton('mouseMoved', ini, {button: 'none'});
  await raton('mousePressed', ini);
  await raton('mouseMoved', {x: ini.x, y: ini.y - 30}, {buttons: 1});
  await raton('mouseMoved', {x: ini.x, y: ini.y - 2}, {buttons: 1});
  await raton('mouseReleased', {x: ini.x, y: ini.y - 2});
  await dormir(500);
  assert.match(await cuerpo(), /pulsado: 1/, 'el arrastre de ida y vuelta no pulsa');

  await c.evaluar("document.querySelector('#grabar').click()");
  assert.equal(await pulsado('#grabar'), 'false');
  const enlace = await esperar(() => c.evaluar("(() => { const a = document.querySelector('#descarga_recorrido a'); return a ? {download: a.download} : null; })()"), 10000, 'enlace de descarga');
  assert.equal(enlace.download, 'recorrido-lista_larga.json');
  const texto = await c.evaluar("fetch(document.querySelector('#descarga_recorrido a').href).then((r) => r.text())");
  const r = parsearRecorrido(texto);
  assert.ok(r.ok, r.error);
  const {recorrido} = r;
  assert.equal(recorrido.pasos[0].tipo, 'clic');
  assert.equal(recorrido.pasos[0].objetivo.indice, 1);
  assert.ok(recorrido.pasos[0].tick >= 1);
  assert.ok(recorrido.pasos.some((p) => p.tipo === 'rueda' && p.muescas === 1), 'hay una rueda de una muesca');
  assert.deepEqual(recorrido.pantalla, {preset: 'pc-1080p', escalaGui: 3});
  assert.ok(recorrido.pasos.some((p) => p.tipo === 'arrastrar' && p.via), 'el arrastre de ida y vuelta se graba con via');
  assert.equal(recorrido.pasos.filter((p) => p.tipo === 'clic').length, 1, 'el arrastre no genera clic');

  const archivo = path.join(perfil, 'recorrido.json');
  fs.writeFileSync(archivo, texto);
  const rep = spawnSync(process.execPath, ['--import', './tools/simulador/node_registro.mjs', 'tools/simulador/recorrido/cli.mjs', archivo, '--escenarios', 'tests/fixtures/sim/scroll/escenarios'],
    {encoding: 'utf8', env: {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}, maxBuffer: 64 * 1024 * 1024});
  assert.equal(rep.status, 0, rep.stderr);
  const traza = JSON.parse(rep.stdout);
  assert.equal(traza.pasos[0].resultado.destino, 1);
  assert.equal(traza.pasos[0].objetivo_distinto, undefined);
});
