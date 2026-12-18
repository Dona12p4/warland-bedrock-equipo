// Perfilado: humo en navegador real del panel «Perfil» y de la ruta de progreso de la exportación.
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
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method) api.alEvento?.(d.method, d.params); const p = pend.get(d.id); if (p) { pend.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } };
  const enviar = (method, params = {}) => new Promise((res, rej) => { pend.set(++id, {res, rej}); ws.send(JSON.stringify({id, method, params})); });
  const evaluar = async (expr) => (await enviar('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true})).result.value;
  const api = {enviar, evaluar, cerrar: () => ws.close(), alEvento: null};
  return api;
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
if (!hay) console.warn('AVISO: sin navegador, humo de perfil omitido');

test('humo en navegador: el panel Perfil mide una acción, apagarlo lo deja de refrescar y el progreso de vídeo está inactivo', {skip: hay ? false : 'sin navegador', timeout: 240000}, async (t) => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-perfil-'));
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
  await c.enviar('Runtime.enable');
  const errores = [];
  c.alEvento = (m, p) => { if (m === 'Runtime.exceptionThrown' || (m === 'Runtime.consoleAPICalled' && p.type === 'error')) errores.push(JSON.stringify(p).slice(0, 300)); };
  await esperar(async () => { try { return (await fetch(`http://127.0.0.1:${puerto}/api/escenario`)).ok; } catch { return false; } }, 60000, 'servidor');
  await c.enviar('Page.navigate', {url: `http://127.0.0.1:${puerto}/`});
  await esperar(() => c.evaluar("document.querySelector('#lienzo [data-id]') !== null && !document.querySelector('#grabar').disabled"), 90000, 'lienzo con botones');
  assert.deepEqual(errores, [], 'la página carga sin errores de consola');

  // el panel apagado no pinta filas
  assert.equal(await c.evaluar("document.querySelectorAll('#panel_perfil tr').length"), 0);
  // encender fuerza un render: aparecen las filas medidas
  await c.evaluar("document.querySelector('#perfil').click()");
  const n = (id) => c.evaluar(`(() => { const tr = document.querySelector('#panel_perfil tr[data-id="${id}"]'); return tr ? Number(tr.children[1].textContent) : 0; })()`);
  await esperar(async () => (await n('ui.calculo')) >= 1, 20000, 'fila ui.calculo');
  assert.ok((await n('ui.calculo')) >= 1);
  assert.ok((await c.evaluar("document.querySelector('#panel_perfil tr[data-id=\"ui.dom\"] td').textContent")).startsWith('Mutación del DOM'));

  // la ruta de progreso responde inactiva
  assert.equal(await c.evaluar("fetch('/api/animacion/video/progreso').then((r) => r.json()).then((j) => j.activo)"), false);

  // apagar deja de refrescar el panel: ninguna mutación en 1,5 s
  await c.evaluar("document.querySelector('#perfil').click()");
  await c.evaluar("window.__muts = 0; new MutationObserver((l) => { window.__muts += l.length; }).observe(document.querySelector('#panel_perfil'), {childList: true, subtree: true, characterData: true, attributes: true})");
  await dormir(1500);
  assert.equal(await c.evaluar('window.__muts'), 0);
});
