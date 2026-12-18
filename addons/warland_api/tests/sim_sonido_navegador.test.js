// Sonido: humo en navegador real del enganche de la página (peticiones a sonido_ui y aviso de un sonido sin definición); no comprueba salida de audio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';

const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const enPath = (n) => (process.env.PATH ?? '').split(path.delimiter).some((d) => d && fs.existsSync(path.join(d, n)));

/** Orden de arranque del navegador sin interfaz o null. WARLAND_NAVEGADOR, binarios Chromium del PATH o Brave en flatpak. */
function comandoNavegador(perfil) {
  const extra = ['--headless=new', '--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--user-data-dir=${perfil}`, '--remote-debugging-port=0', '--window-size=1920,1080', 'about:blank'];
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
  const evaluar = async (expr) => (await enviar('Runtime.evaluate', {expression: expr, returnByValue: true})).result.value;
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
if (!hay) console.warn('AVISO: sin navegador, humo de sonido omitido');

test('humo en navegador: sonido de los botones, casilla y aviso de sonido sin definición', {skip: hay ? false : 'sin navegador', timeout: 240000}, async (t) => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-sonido-'));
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
  const srv = spawn(process.execPath, ['tools/simulador/cli.mjs', '--escenarios', 'tests/fixtures/sim/sonido/escenarios', 'sonido_pagina', '--no-abrir', '--puerto', String(puerto)],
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
  await c.enviar('Page.enable');
  await c.enviar('Page.addScriptToEvaluateOnNewDocument', {source: "window.__sonido = []; const f = window.fetch; window.fetch = (u, ...r) => { if (String(u).includes('/api/animacion/sonido_ui')) window.__sonido.push(String(u)); return f(u, ...r); };"});
  await esperar(async () => { try { return (await fetch(`http://127.0.0.1:${puerto}/api/escenario`)).ok; } catch { return false; } }, 60000, 'servidor');
  await c.enviar('Page.navigate', {url: `http://127.0.0.1:${puerto}/`});
  await esperar(() => c.evaluar("document.querySelector('#lienzo [data-id]') !== null && !document.querySelector('#grabar').disabled"), 90000, 'lienzo con botones');

  const peticiones = () => c.evaluar('window.__sonido.join("\\n")');
  const pulsar = (i) => c.evaluar(`document.querySelector('#lienzo [data-indice="${i}"]').click()`);
  const avisos = (id) => c.evaluar(`[...document.querySelectorAll('${id} li')].map((e) => e.textContent)`);
  const grave = "sonido 'regr.grave': sin definición en sound_definitions";
  const cuenta = (l) => l.filter((x) => x === grave).length;
  await esperar(() => c.evaluar("!!document.querySelector('#lienzo [data-indice=\"2\"]')"), 30000, 'botones pintados');

  // 1: casilla apagada antes de cualquier clic: se consulta la ruta, no se descarga.
  await c.evaluar("document.querySelector('#sonido_activo').checked = false");
  await pulsar(0);
  await esperar(async () => (await peticiones()).includes('/sonido_ui?id=regr.pulsar'), 20000, 'consulta de regr.pulsar');
  await dormir(1000); // margen para que una descarga indebida llegue a pedirse
  assert.ok(!(await peticiones()).includes('/archivo'), 'con la casilla apagada no se descarga');

  // 2: casilla marcada: se pide el archivo 0.
  await c.evaluar("document.querySelector('#sonido_activo').checked = true");
  await esperar(() => c.evaluar("!!document.querySelector('#lienzo [data-indice=\"0\"]')"), 20000, 'botón 0 repintado');
  await pulsar(0);
  await esperar(async () => (await peticiones()).includes('/sonido_ui/archivo?id=regr.pulsar&n=0'), 20000, 'descarga del archivo 0');
  // el .wav sintético sí decodifica: sin aviso de formato ni mensaje de bloqueo para regr.pulsar
  await dormir(1500);
  assert.deepEqual((await avisos('#avisos')).filter((x) => x.includes('regr.pulsar')), []);
  assert.equal(await c.evaluar("document.querySelector('#sonido_msg').textContent"), '');

  // 3: sonido sin definición: aviso exacto en el panel de dibujo y en #avisos.
  await esperar(() => c.evaluar("!!document.querySelector('#lienzo [data-indice=\"2\"]')"), 20000, 'botón 2 repintado');
  await pulsar(2);
  await esperar(async () => cuenta(await avisos('#dibujo_avisos')) === 1 && cuenta(await avisos('#avisos')) === 1, 20000, 'aviso de regr.grave');

  // 4: modo texto: el aviso sigue una sola vez y un clic nuevo no lo repite.
  await c.evaluar("(() => { const m = document.querySelector('#modo'); m.value = 'texto'; m.dispatchEvent(new Event('change')); })()");
  await esperar(() => c.evaluar("[...document.querySelectorAll('#formulario button')].some((b) => b.textContent.startsWith('Sonido 2'))"), 20000, 'botones de texto');
  await c.evaluar("[...document.querySelectorAll('#formulario button')].find((b) => b.textContent.startsWith('Sonido 2')).click()");
  await dormir(1000);
  assert.equal(cuenta(await avisos('#avisos')), 1);
});
