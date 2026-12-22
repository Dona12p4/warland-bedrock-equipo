// Lanzador: escucha en el puerto estable y hace de proxy hacia UN proceso hijo por escenario (`servidor_hijo.mjs`).
// Cambiar de escenario arranca el hijo nuevo y, solo cuando está listo, cambia el destino y termina el anterior.
import http from 'node:http';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {comprobarAcceso} from './servidor.mjs';
import {listarEscenarios} from './escenario.mjs';
import {catalogo, sinRutas} from './catalogo_escenarios.mjs';
import {crearEscenarioRelleno} from './relleno.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '../..');
const MAX_CUERPO = 1024;
const ESPERA_SALIDA_MS = 5000;

const aTexto = (e) => (e && e.message ? e.message : String(e));

/** Arranca un hijo y espera su línea `LISTO <url>`; rechaza con las últimas líneas de stderr si muere o tarda. */
function arrancarHijo(nombre, dir, tiempoMs, animacion) {
  // Las fuentes de criaturas van al hijo por el entorno: el servidor del hijo las lee de `WARLAND_SIM_ANIM_FUENTES`.
  const env = animacion ? {...process.env, WARLAND_SIM_ANIM_FUENTES: JSON.stringify(animacion)} : process.env;
  const hijo = spawn(process.execPath, ['--import', new URL('./node_registro.mjs', import.meta.url).href, path.join(AQUI, 'servidor_hijo.mjs'), '--escenarios', dir, nombre], {cwd: RAIZ, env, stdio: ['pipe', 'pipe', 'pipe']});
  process.stderr.write(`hijo ${hijo.pid} para ${nombre}\n`);
  const estado = {proceso: hijo, nombre, url: undefined, vivo: true, salida: new Promise((r) => hijo.once('exit', () => { estado.vivo = false; r(); }))};
  let cola = [];
  let bufOut = '';
  let bufErr = '';
  hijo.stdin.on('error', () => {});
  hijo.stderr.on('data', (d) => {
    bufErr += d;
    const l = bufErr.split('\n');
    bufErr = l.pop();
    cola = [...cola, ...l].slice(-10);
  });
  return new Promise((resolve, reject) => {
    const fallo = (motivo) => {
      clearTimeout(reloj);
      terminar(estado);
      const extra = [...cola, bufErr].filter(Boolean).join('\n');
      reject(new Error(extra ? `${motivo}: ${extra}` : motivo));
    };
    const reloj = setTimeout(() => fallo(`el escenario "${nombre}" no estuvo listo en ${tiempoMs} ms`), tiempoMs);
    hijo.stdout.on('data', (d) => {
      bufOut += d;
      const m = /^LISTO (http:\/\/127\.0\.0\.1:\d+)$/m.exec(bufOut);
      if (m && !estado.url) { estado.url = m[1]; clearTimeout(reloj); resolve(estado); }
    });
    hijo.once('error', (e) => fallo(`no se pudo lanzar el hijo: ${aTexto(e)}`));
    hijo.once('exit', (codigo, senal) => { if (!estado.url) fallo(`el escenario "${nombre}" no arrancó (${senal ?? `código ${codigo}`})`); });
  });
}

/** Cierra stdin, envía SIGTERM y espera su salida (SIGKILL si no sale). */
async function terminar(estado) {
  if (!estado.vivo) return;
  try { estado.proceso.stdin.end(); } catch { /* ya cerrado */ }
  estado.proceso.kill('SIGTERM');
  const duro = setTimeout(() => estado.proceso.kill('SIGKILL'), ESPERA_SALIDA_MS);
  await estado.salida;
  clearTimeout(duro);
}

function leerJson(req) {
  return new Promise((resolve, reject) => {
    let n = 0;
    let excedido = false;
    const trozos = [];
    req.on('data', (d) => {
      n += d.length;
      if (n > MAX_CUERPO) { excedido = true; return; } // se descarta el resto: así llega la respuesta 413
      trozos.push(d);
    });
    req.on('end', () => {
      if (excedido) { reject(Object.assign(new Error('Cuerpo demasiado grande'), {estado: 413})); return; }
      try { const v = JSON.parse(Buffer.concat(trozos).toString('utf8')); resolve(v && typeof v === 'object' && !Array.isArray(v) ? v : null); } catch { resolve(null); }
    });
    req.on('error', reject);
  });
}

export async function crearLanzador({nombre, dir, puerto = 0, tiempoArranqueMs = 30000, animacion} = {}) {
  dir = path.resolve(dir ?? path.join(RAIZ, 'tools/simulador/escenarios'));
  const limpio = (m) => sinRutas(String(m).split(dir).join('<escenarios>'), {generico: true});
  let actual;
  try { actual = await arrancarHijo(nombre, dir, tiempoArranqueMs, animacion); } catch (e) { throw new Error(limpio(aTexto(e))); }
  let cambiando = false;
  let cerrado = false;
  let puertoEnlazado;

  const responder = (res, estado, cuerpo, extra = {}) => {
    res.writeHead(estado, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra});
    res.end(JSON.stringify(cuerpo));
  };
  const texto = (res, estado, t, extra = {}) => {
    res.writeHead(estado, {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra});
    res.end(`${t}\n`);
  };

  function proxy(req, res, cuerpoPost) {
    if (!actual.vivo) return responder(res, 502, {error: `El escenario "${actual.nombre}" ya no está en marcha; vuelve a elegirlo`});
    const destino = new URL(actual.url);
    const cabeceras = {...req.headers, host: destino.host};
    if (cuerpoPost !== undefined) cabeceras['content-length'] = String(cuerpoPost.length);
    if (cabeceras.origin !== undefined) cabeceras.origin = destino.origin;
    delete cabeceras.connection;
    delete cabeceras['transfer-encoding']; // el cuerpo se reenvía entero con su `content-length`
    const salida = http.request({host: destino.hostname, port: destino.port, method: cuerpoPost !== undefined ? 'POST' : 'GET', path: req.url, headers: cabeceras, agent: false}, (r) => {
      if (r.statusCode >= 500) {
        // Un error del hijo puede llevar rutas absolutas: se limpia el cuerpo antes de pasarlo.
        const trozos = [];
        r.on('data', (d) => trozos.push(d));
        r.on('end', () => {
          const cuerpo = Buffer.from(limpio(Buffer.concat(trozos).toString('utf8')));
          const {'content-length': _l, 'content-encoding': _c, ...resto} = r.headers;
          res.writeHead(r.statusCode, {...resto, 'content-length': cuerpo.length});
          res.end(cuerpo);
        });
        r.on('error', () => res.destroy());
        return;
      }
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
      r.on('error', () => res.destroy());
    });
    salida.on('error', (e) => { if (!res.headersSent) responder(res, 502, {error: `El escenario "${actual.nombre}" no responde: ${limpio(aTexto(e))}`}); else res.destroy(); });
    res.on('close', () => salida.destroy());
    salida.end(cuerpoPost);
  }

  async function cambiar(nuevo) {
    cambiando = true;
    try {
      const hijo = arrancarHijo(nuevo, dir, tiempoArranqueMs, animacion);
      const nuevoEstado = await hijo;
      if (cerrado) { await terminar(nuevoEstado); throw new Error('El lanzador se está cerrando'); }
      const anterior = actual;
      actual = nuevoEstado;
      await terminar(anterior);
    } finally { cambiando = false; }
  }

  const servidor = http.createServer(async (req, res) => {
    try {
      const denegado = comprobarAcceso(req, puertoEnlazado);
      if (denegado) return texto(res, denegado.estado, denegado.motivo);
      const ruta = (req.url ?? '/').split(/[?#]/)[0];
      const esVideo = ruta === '/api/animacion/video';
      const esCancelar = ruta === '/api/animacion/video/cancelar';
      if (ruta === '/api/animacion/script' || (esVideo || esCancelar) && req.method === 'POST') {
        // Únicos POST que se reenvían al hijo (script, vídeo o cancelar de un escenario de la lista del servidor del hijo): mismas reglas aquí y allí. La descarga GET del vídeo pasa por el proxy genérico.
        const max = esVideo || esCancelar ? 2048 : 4096;
        if (req.method !== 'POST') return texto(res, 405, 'Método no permitido', {Allow: 'POST'});
        if (req.headers.origin === undefined) return texto(res, 403, 'Origin requerido');
        if (!/^application\/json\s*(;|$)/i.test(String(req.headers['content-type'] ?? ''))) return texto(res, 415, 'Se espera application/json');
        const partes = [];
        let n = 0;
        for await (const c of req) { n += c.length; if (n <= max) partes.push(c); }
        if (n > max) return texto(res, 413, 'Cuerpo demasiado grande');
        return proxy(req, res, Buffer.concat(partes));
      }
      const post = ruta === '/api/cambiar' || ruta === '/api/relleno';
      if (req.method !== (post ? 'POST' : 'GET')) {
        return texto(res, 405, 'Método no permitido', {Allow: post || esVideo ? 'GET, POST' : 'GET'});
      }
      if (!post) {
        if (ruta === '/api/catalogo') {
          try {
            const c = await catalogo({dir});
            const escenarios = c.escenarios.map((x) => (x.error === undefined ? x : {...x, error: limpio(x.error)}));
            return responder(res, 200, {actual: actual.nombre, ...c, escenarios});
          } catch (e) { return responder(res, 500, {error: limpio(aTexto(e))}); }
        }
        return proxy(req, res);
      }
      const origen = req.headers.origin;
      if (origen === undefined) return texto(res, 403, 'Origin requerido');
      if (!/^application\/json\s*(;|$)/i.test(String(req.headers['content-type'] ?? ''))) return texto(res, 415, 'Se espera application/json');
      let cuerpo;
      try { cuerpo = await leerJson(req); } catch (e) { return texto(res, e.estado ?? 400, limpio(aTexto(e))); }
      if (!cuerpo) return responder(res, 400, {error: 'Cuerpo JSON inválido'});
      if (ruta === '/api/relleno') {
        try {
          const r = crearEscenarioRelleno({addonId: cuerpo.addonId, interfaceId: cuerpo.interfaceId, dirEscenarios: dir, raiz: RAIZ});
          return responder(res, 200, {nombre: r.nombre});
        } catch (e) {
          const m = limpio(aTexto(e));
          return responder(res, /ya existe/.test(m) ? 409 : 400, {error: m});
        }
      }
      const nuevo = cuerpo.nombre;
      if (typeof nuevo !== 'string' || !listarEscenarios({dir}).includes(nuevo)) return responder(res, 404, {error: 'Escenario desconocido'});
      if (cambiando) return responder(res, 409, {error: 'Ya hay un cambio de escenario en curso'});
      try {
        await cambiar(nuevo);
        return responder(res, 200, {nombre: nuevo});
      } catch (e) {
        return responder(res, 502, {error: limpio(aTexto(e))});
      }
    } catch (e) {
      if (!res.headersSent) texto(res, 500, `Error interno: ${limpio(aTexto(e))}`); else res.destroy();
    }
  });

  try {
    await new Promise((resolve, reject) => { servidor.once('error', reject); servidor.listen(puerto, '127.0.0.1', resolve); });
  } catch (e) { await terminar(actual); throw e; }
  puertoEnlazado = servidor.address().port;
  return {
    url: `http://127.0.0.1:${puertoEnlazado}`,
    async cerrar() {
      cerrado = true;
      servidor.closeAllConnections?.();
      await new Promise((r) => servidor.close(() => r()));
      await terminar(actual);
    },
  };
}
