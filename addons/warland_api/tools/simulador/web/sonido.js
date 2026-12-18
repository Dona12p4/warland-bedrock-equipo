// Sonido de los menús en la página: el servidor resuelve (`/api/animacion/sonido_ui`), aquí se sortea, descarga, decodifica y suena.
// Todo lo del navegador entra inyectado (sin DOM), como `animaciones_modelo.js`.
import {avisoSonido} from '../animacion/aviso_sonido.js';

/** Índice ponderado: `x = aleatorio() * suma`, el primer `i` con `x < acumulado`. */
export function elegirPonderado(pesos, aleatorio) {
  const x = aleatorio() * pesos.reduce((s, p) => s + p, 0);
  let acc = 0;
  for (let i = 0; i < pesos.length; i++) { acc += pesos[i]; if (x < acc) return i; }
  return pesos.length - 1;
}

const acotar = (llamada, archivo, min, max) => Math.min(max, Math.max(min, Number.isFinite(llamada) ? llamada : archivo));
const AUDIO = '/api/animacion/sonido_ui';

export function crearSonido({AudioContextClase, buscar, aleatorio = Math.random, avisar, mensaje, activo, encendido, plazoResume = 1000}) {
  const avisados = new Set();
  const porId = new Map(); // id → promesa de {r} | {motivo}
  const porUrl = new Map(); // url → promesa de {buffer} | {motivo} (el ArrayBuffer lo consume decodeAudioData: se cachea el decodificado)
  let ctx = null;
  const avisarUna = (texto, canal = avisar) => { if (!avisados.has(texto)) { avisados.add(texto); canal(texto); } };

  const resolver = (id) => {
    if (!porId.has(id)) {
      porId.set(id, (async () => {
        try {
          const res = await buscar(`${AUDIO}?id=${encodeURIComponent(id)}`);
          return res.ok ? {r: await res.json()} : {motivo: 'sin archivo'};
        } catch { return {motivo: 'sin archivo'}; }
      })());
    }
    return porId.get(id);
  };
  const cargar = (url) => {
    if (!porUrl.has(url)) {
      porUrl.set(url, (async () => {
        let bytes;
        try {
          const res = await buscar(url);
          if (!res.ok) return {motivo: 'sin archivo'};
          bytes = await res.arrayBuffer();
        } catch { return {motivo: 'sin archivo'}; }
        try { return {buffer: await ctx.decodeAudioData(bytes)}; } catch { return {motivo: 'formato no reproducible'}; }
      })());
    }
    return porUrl.get(url);
  };

  async function reproducir(id, {volumen, tono} = {}) {
    try {
      if (!activo()) return 'omitido';
      const encendida = encendido();
      if (encendida) { // síncrono: dentro del gesto del clic y antes de cualquier await
        if (!AudioContextClase) { avisarUna('Este navegador no tiene AudioContext: no se oirán los sonidos.', mensaje); return 'omitido'; }
        ctx ??= new AudioContextClase();
      }
      // resume() síncrono dentro del gesto (Safari lo exige); el plazo se aplica después de descargar y decodificar
      let reanudado = null;
      if (encendida && ctx.state !== 'running') { try { reanudado = Promise.resolve(ctx.resume()).catch(() => {}); } catch { /* sin resume */ } }
      const {r, motivo} = await resolver(id);
      if (motivo) { avisarUna(avisoSonido(id, motivo)); return 'fallo'; }
      if (r.motivo) avisarUna(avisoSonido(id, r.motivo));
      if (!r.ok || !encendida) return 'omitido';
      const indices = r.archivos.map((_, i) => i).filter((i) => r.archivos[i].reproducible);
      if (!indices.length) { avisarUna(avisoSonido(id, 'formato no reproducible')); return 'fallo'; }
      const n = indices[elegirPonderado(indices.map((i) => r.archivos[i].peso), aleatorio)];
      const archivo = r.archivos[n];
      const c = await cargar(`${AUDIO}/archivo?id=${encodeURIComponent(id)}&n=${n}`);
      if (c.motivo) { avisarUna(avisoSonido(id, c.motivo)); return 'fallo'; }
      if (ctx.state !== 'running') {
        let temporizador;
        const plazo = new Promise((ok) => { temporizador = setTimeout(ok, plazoResume); });
        await Promise.race([reanudado ?? Promise.resolve().then(() => ctx.resume()).catch(() => {}), plazo]);
        clearTimeout(temporizador);
      }
      if (ctx.state !== 'running') { avisarUna('El navegador mantiene el audio bloqueado: haz clic en la página y vuelve a pulsar.', mensaje); return 'bloqueado'; }
      const fuente = ctx.createBufferSource();
      const ganancia = ctx.createGain();
      fuente.buffer = c.buffer;
      fuente.playbackRate.value = acotar(tono, archivo.tono, 0.25, 4);
      ganancia.gain.value = acotar(volumen, archivo.volumen, 0, 1);
      fuente.connect(ganancia);
      ganancia.connect(ctx.destination);
      fuente.start();
      mensaje('');
      return 'sono';
    } catch { return 'fallo'; }
  }
  return {reproducir};
}
