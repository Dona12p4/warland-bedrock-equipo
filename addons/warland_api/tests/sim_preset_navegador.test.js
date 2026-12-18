// Regresiones: humo en navegador real del cambio de preset de la página (movil-horizontal y vuelta a pc-1080p).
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
if (!hay) console.warn('AVISO: sin navegador, humo de preset omitido');

test('humo en navegador: cambio de preset a movil-horizontal y vuelta', {skip: hay ? false : 'sin navegador', timeout: 240000}, async (t) => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-preset-'));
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
  const srv = spawn(process.execPath, ['tools/simulador/cli.mjs', '--escenarios', 'tests/fixtures/sim/preset/escenarios', 'preset_touch', '--no-abrir', '--puerto', String(puerto)],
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
  // Registro de las peticiones de texturas vanilla (la página las pide con fetch a /vanilla/...).
  await c.enviar('Page.addScriptToEvaluateOnNewDocument', {source: "window.__vanilla = []; const f = window.fetch; window.fetch = (u, ...r) => { if (String(u).includes('/vanilla/')) window.__vanilla.push(String(u)); return f(u, ...r); };"});
  await esperar(async () => { try { return (await fetch(`http://127.0.0.1:${puerto}/api/escenario`)).ok; } catch { return false; } }, 60000, 'servidor');
  await c.enviar('Page.navigate', {url: `http://127.0.0.1:${puerto}/`});
  await esperar(() => c.evaluar("document.querySelector('#lienzo')?.children.length > 0"), 90000, 'lienzo con hijos');

  const ids = () => c.evaluar("[...document.querySelectorAll('#lienzo [data-id]')].map((e) => e.dataset.id).join('|')");
  const tamano = () => c.evaluar("(() => { const l = document.querySelector('#lienzo'); return [l.style.width, l.style.height]; })()");
  const cambiar = async (preset) => {
    await c.evaluar("window.__vanilla.length = 0");
    await c.evaluar(`(() => { const s = document.querySelector('#preset'); s.value = '${preset}'; s.dispatchEvent(new Event('change')); })()`);
  };

  assert.deepEqual(await tamano(), ['1920px', '1080px']);
  assert.match(await ids(), /scroll_mouse/);
  assert.ok(!/scroll_touch/.test(await ids()));
  assert.ok((await c.evaluar('window.__vanilla.length')) > 0, 'carga inicial pide texturas');

  await cambiar('movil-horizontal');
  await esperar(async () => (await ids()).includes('scroll_touch'), 20000, 'variables táctiles aplicadas');
  assert.deepEqual(await tamano(), ['2400px', '1080px']); // 800x360 unidades UI a escala 3
  assert.equal(await c.evaluar("document.querySelector('#escala').value"), '3');
  assert.ok(!/scroll_mouse/.test(await ids()), 'sin rama de ratón en móvil');
  await esperar(async () => (await c.evaluar('window.__vanilla.length')) > 0, 20000, 'texturas pedidas de nuevo en móvil');

  await cambiar('pc-1080p');
  await esperar(async () => (await ids()).includes('scroll_mouse'), 20000, 'vuelta a variables de escritorio');
  assert.ok(!/scroll_touch/.test(await ids()));
  assert.deepEqual(await tamano(), ['1920px', '1080px']);
  await esperar(async () => (await c.evaluar('window.__vanilla.length')) > 0, 20000, 'texturas pedidas de nuevo al volver');
});
