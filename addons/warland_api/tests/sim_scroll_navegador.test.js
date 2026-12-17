// Proyecto 2: humo en navegador real (sin interfaz, perfil temporal, CDP). Compara con la secuencia equivalente de headless.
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
if (!hay) console.warn('AVISO: sin navegador, humo de scroll omitido');

test('humo en navegador: rueda, arrastre y clic por zona visible', {skip: hay ? false : 'sin navegador', timeout: 240000}, async (t) => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-scroll-'));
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
  nav.on('error', () => {}); // un fallo al arrancar se ve en la espera de DevToolsActivePort
  const dp = path.join(perfil, 'DevToolsActivePort');
  const depuracion = await esperar(() => (fs.existsSync(dp) ? fs.readFileSync(dp, 'utf8').split('\n')[0] : null), 60000, 'navegador');
  const pestana = await (await fetch(`http://127.0.0.1:${depuracion}/json/new?about:blank`, {method: 'PUT'})).json();
  c = await cdp(pestana.webSocketDebuggerUrl);
  await c.enviar('Emulation.setDeviceMetricsOverride', {width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false});
  await esperar(async () => { try { return (await fetch(`http://127.0.0.1:${puerto}/api/escenario`)).ok; } catch { return false; } }, 60000, 'servidor');
  await c.enviar('Page.navigate', {url: `http://127.0.0.1:${puerto}/`});
  await esperar(() => c.evaluar("document.querySelector('#lienzo')?.children.length > 0"), 90000, 'lienzo con hijos');

  const centro = (i) => c.evaluar(`(() => { const e = document.querySelector('#lienzo [data-indice="${i}"]'); if (!e) return null; const r = e.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; })()`);
  const golpea = (i, p) => c.evaluar(`document.elementFromPoint(${p.x}, ${p.y})?.closest('[data-indice]')?.dataset.indice === '${i}'`);
  const cuerpo = () => c.evaluar("document.querySelector('#lienzo').textContent");
  const raton = (type, p, extra = {}) => c.enviar('Input.dispatchMouseEvent', {type, x: p.x, y: p.y, button: 'left', clickCount: 1, ...extra});
  const pulsar = async (p) => { await raton('mouseMoved', p, {button: 'none'}); await raton('mousePressed', p); await raton('mouseReleased', p); await dormir(500); };

  const p0 = await centro(0);
  assert.ok(p0, 'fila 0 dibujada');
  assert.match(await cuerpo(), /pulsado: -/);
  // Arrastre de 40 px de pantalla (> umbral en px UI) sobre la fila 0: desplaza y no pulsa.
  await raton('mouseMoved', p0, {button: 'none'});
  await raton('mousePressed', p0);
  await raton('mouseMoved', {x: p0.x, y: p0.y - 40}, {buttons: 1});
  await raton('mouseReleased', {x: p0.x, y: p0.y - 40});
  await dormir(500);
  assert.match(await cuerpo(), /pulsado: -/, 'el arrastre no pulsa');
  // Tras el arrastre una fila queda parcialmente recortada: un clic en la parte fuera de la zona visible no pulsa.
  const parcial = await c.evaluar(`(() => {
    for (const e of document.querySelectorAll('#lienzo [data-indice]')) {
      const r = e.getBoundingClientRect(); const x = r.left + r.width / 2;
      const arriba = document.elementFromPoint(x, r.top + 1)?.closest('[data-indice]');
      const abajo = document.elementFromPoint(x, r.bottom - 1)?.closest('[data-indice]');
      if ((arriba === e) !== (abajo === e)) return {x, y: arriba === e ? r.bottom - 1 : r.top + 1, indice: e.dataset.indice};
    }
    return null;
  })()`);
  assert.ok(parcial, 'hay una fila parcialmente recortada');
  await pulsar(parcial);
  assert.match(await cuerpo(), /pulsado: -/, 'fuera de la zona visible no pulsa');
  // Rueda hasta el final y clic en la última fila.
  await raton('mouseMoved', p0, {button: 'none'});
  for (let i = 0; i < 6; i++) { await c.enviar('Input.dispatchMouseEvent', {type: 'mouseWheel', x: p0.x, y: p0.y, deltaX: 0, deltaY: 100}); await dormir(200); }
  const ultima = await esperar(async () => { const p = await centro(11); return p && (await golpea(11, p)) ? p : null; }, 10000, 'fila 11 visible');
  await pulsar(ultima);
  assert.match(await cuerpo(), /pulsado: 11/);
});
