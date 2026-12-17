// Escáner de `runTimeout` en scripts JS (heurístico, sin analizador completo): salta cadenas, plantillas, comentarios y
// expresiones regulares; resuelve el retraso si es un número literal o un `const|let|var ID = N` del mismo archivo.

const BLANCO = /[^\n]/g;
const PREFIJO_REGEX = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
const PALABRAS_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new']);
const CIERRE = {')': '(', ']': '[', '}': '{'};

const esIdent = (c) => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;

/** Sustituye cadenas, plantillas, comentarios y regex por espacios (conserva saltos de línea) y comprueba los paréntesis. */
function enmascarar(t) {
  const n = t.length;
  const partes = [];
  const literales = new Set();
  const pila = [];
  const lineas = [];
  let ini = 0;
  let i = 0;
  let linea = 1;
  let ultimo = '';
  let palabra = '';
  let error;
  const blanquear = (a, b) => { partes.push(t.slice(ini, a), t.slice(a, b).replace(BLANCO, ' ')); ini = b; };
  const contar = (a, b) => { for (let k = t.indexOf('\n', a); k >= 0 && k < b; k = t.indexOf('\n', k + 1)) linea++; };

  while (i < n) {
    const c = t[i];
    if (c === '\n') { linea++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    const sig = t[i + 1];
    if (c === '/' && sig === '/') {
      let f = t.indexOf('\n', i);
      if (f < 0) f = n;
      blanquear(i, f); i = f; continue;
    }
    if (c === '/' && sig === '*') {
      let f = t.indexOf('*/', i + 2);
      f = f < 0 ? n : f + 2;
      contar(i, f); blanquear(i, f); i = f; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && t[j] !== c && t[j] !== '\n') j += t[j] === '\\' ? 2 : 1;
      const f = Math.min(t[j] === c ? j + 1 : j, n);
      if (t[j] === c) literales.add(t.slice(i, f));
      contar(i, f); blanquear(i, f); i = f; ultimo = c; continue;
    }
    if (c === '`') {
      let j = i + 1;
      let prof = 0;
      let conExpresion = false;
      while (j < n) {
        const d = t[j];
        if (d === '\\') { j += 2; continue; }
        if (prof === 0 && d === '`') break;
        if (d === '$' && t[j + 1] === '{') { prof++; conExpresion = true; j += 2; continue; }
        if (prof > 0 && d === '{') prof++;
        else if (prof > 0 && d === '}') prof--;
        j++;
      }
      const f = Math.min(j + 1, n);
      if (!conExpresion && j < n) literales.add(t.slice(i, f));
      contar(i, f); blanquear(i, f); i = f; ultimo = '`'; continue;
    }
    if (c === '/' && (PREFIJO_REGEX.has(ultimo) || (ultimo === 'a' && PALABRAS_REGEX.has(palabra)))) {
      let j = i + 1;
      let clase = false;
      while (j < n && t[j] !== '\n' && (clase || t[j] !== '/')) {
        if (t[j] === '\\') j++;
        else if (t[j] === '[') clase = true;
        else if (t[j] === ']') clase = false;
        j++;
      }
      if (t[j] === '/') {
        j++;
        while (j < n && esIdent(t.charCodeAt(j))) j++; // banderas
        blanquear(i, j); i = j; ultimo = ')'; continue;
      }
    }
    if (esIdent(t.charCodeAt(i))) {
      let j = i + 1;
      while (j < n && esIdent(t.charCodeAt(j))) j++;
      palabra = t.slice(i, j); ultimo = 'a'; i = j; continue;
    }
    if (c === '(' || c === '[' || c === '{') { pila.push(c); lineas.push(linea); }
    else if (c === ')' || c === ']' || c === '}') {
      if (pila.length === 0 || pila[pila.length - 1] !== CIERRE[c]) { error = `Paréntesis desequilibrados: «${c}» sin pareja en la línea ${linea}`; break; }
      pila.pop(); lineas.pop();
    }
    ultimo = c;
    i++;
  }
  if (error === undefined && pila.length > 0) error = `Paréntesis desequilibrados: «${pila[pila.length - 1]}» sin cerrar, abierto en la línea ${lineas[lineas.length - 1]}`;
  partes.push(t.slice(ini));
  return {limpio: partes.join(''), literales, error};
}

/** Índice del cierre que corresponde al `(`/`[`/`{` de `m[a]`, o -1. */
function cierreDe(m, a) {
  let prof = 0;
  for (let k = a; k < m.length; k++) {
    const c = m[k];
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') { if (--prof === 0) return k; }
  }
  return -1;
}

/** Índice de la apertura que corresponde al `)` de `m[b]`, o -1. */
function aperturaDe(m, b) {
  let prof = 0;
  for (let k = b; k >= 0; k--) {
    const c = m[k];
    if (c === ')' || c === ']' || c === '}') prof++;
    else if (c === '(' || c === '[' || c === '{') { if (--prof === 0) return k; }
  }
  return -1;
}

const PALABRAS_NO_METODO = new Set(['if', 'for', 'while', 'switch', 'return', 'typeof', 'await', 'new', 'else', 'do', 'catch', 'function']);

/**
 * Identificadores que aparecen en parámetros de funciones (`function f(a)`, `(a, b = 1) =>`, `a =>`, métodos, `catch (e)`) o en
 * desestructuraciones: pueden ocultar una constante del archivo, así que no se resuelven (se marcan ambiguos). Es conservador:
 * marca todo identificador dentro del paréntesis de parámetros, también los de valores por defecto.
 */
function marcarParametros(m, ambiguos) {
  const marcar = (a, b) => { for (const id of m.slice(a, b).matchAll(/[A-Za-z_$][\w$]*/g)) ambiguos.add(id[0]); };
  for (const r of m.matchAll(/\bfunction\b\s*\*?\s*[\w$]*\s*\(/g)) marcar(r.index + r[0].length - 1, cierreDe(m, r.index + r[0].length - 1));
  for (const r of m.matchAll(/\bcatch\s*\(/g)) marcar(r.index + r[0].length - 1, cierreDe(m, r.index + r[0].length - 1));
  for (const r of m.matchAll(/=>/g)) {
    let k = r.index - 1;
    while (k >= 0 && /\s/.test(m[k])) k--;
    if (m[k] === ')') { const a = aperturaDe(m, k); if (a >= 0) marcar(a, k); }
    else { let a = k; while (a >= 0 && esIdent(m.charCodeAt(a))) a--; marcar(a + 1, k + 1); }
  }
  // métodos: `nombre(params) {`
  for (const r of m.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) {
    if (PALABRAS_NO_METODO.has(r[1])) continue;
    const a = r.index + r[0].length - 1;
    const c = cierreDe(m, a);
    if (c >= 0 && /^\s*(?::\s*[\w$<>\[\]|. ]+)?\{/.test(m.slice(c + 1, c + 60))) marcar(a, c);
  }
}

/** Evalúa aritmética simple (`+ - * /`, paréntesis, números con `_`/hex, constantes ya resueltas); `undefined` si no puede. */
function evaluar(txt, consts) {
  const tk = txt.match(/0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d+)?|[A-Za-z_$][\w$]*|\S/g);
  if (tk === null) return undefined;
  let i = 0;
  const atomo = () => {
    const t = tk[i++];
    if (t === undefined) return NaN;
    if (t === '(') { const v = suma(); if (tk[i++] !== ')') return NaN; return v; }
    if (t === '-') return -atomo();
    if (/^\d/.test(t)) return Number(t.replace(/_/g, ''));
    if (consts.has(t)) return consts.get(t);
    return NaN;
  };
  const prod = () => {
    let v = atomo();
    while (tk[i] === '*' || tk[i] === '/') v = tk[i++] === '*' ? v * atomo() : v / atomo();
    return v;
  };
  const suma = () => {
    let v = prod();
    while (tk[i] === '+' || tk[i] === '-') v = tk[i++] === '+' ? v + prod() : v - prod();
    return v;
  };
  const v = suma();
  return i === tk.length && Number.isFinite(v) ? v : undefined;
}

/**
 * Constantes numéricas `const|let|var a = 1, b: number = 4 * 20` del texto enmascarado (aritmética simple incluida).
 * Quedan sin resolver los ids con inicializador no numérico, declarados dos veces con valor distinto, desestructurados
 * o que son parámetros de alguna función (pueden ocultar la constante). Los `let`/`var` reasignados (`=`, `+=`, `++`…) tampoco se resuelven.
 */
function constantes(m) {
  const mapa = new Map();
  const ambiguos = new Set();
  const decl = /\b(const|let|var)\s+/g;
  const mutables = new Set(); // ids declarados con let/var
  const declaraciones = new Map(); // id -> cuántos `id = …` de declaración (sin anotación) hay
  const cabecera = /\s*([A-Za-z_$][\w$]*)\s*(?::[^=,;\n]*)?(=(?!=))?/y;
  let r;
  while ((r = decl.exec(m)) !== null) {
    let p = decl.lastIndex;
    for (;;) {
      let tras;
      if (m[p] === '{' || m[p] === '[' || /^\s+[{[]/.test(m.slice(p, p + 8))) {
        const a = m.slice(p, p + 8).search(/[{[]/) + p;
        const c = cierreDe(m, a);
        for (const id of m.slice(a, c < 0 ? a : c).matchAll(/[A-Za-z_$][\w$]*/g)) ambiguos.add(id[0]);
        tras = c < 0 ? m.length : c + 1;
      } else {
        cabecera.lastIndex = p;
        const q = cabecera.exec(m);
        if (q === null) break;
        const id = q[1];
        let prof = 0;
        tras = cabecera.lastIndex;
        const ini = tras;
        for (; tras < m.length; tras++) {
          const c = m[tras];
          if (c === '(' || c === '[' || c === '{') prof++;
          else if (c === ')' || c === ']' || c === '}') { if (prof === 0) break; prof--; }
          else if (prof === 0 && (c === ',' || c === ';' || c === '\n')) break;
        }
        if (r[1] !== 'const') mutables.add(id);
        if (q[2] !== undefined && !q[0].includes(':')) declaraciones.set(id, (declaraciones.get(id) ?? 0) + 1);
        const v = q[2] !== undefined ? evaluar(m.slice(ini, tras), mapa) : undefined;
        if (v === undefined || (mapa.has(id) && mapa.get(id) !== v)) ambiguos.add(id);
        if (v !== undefined) mapa.set(id, v);
      }
      if (m[tras] !== ',') break;
      p = tras + 1;
    }
  }
  marcarParametros(m, ambiguos);
  for (const id of mutables) {
    if (ambiguos.has(id)) continue;
    const e = id.replace(/\$/g, '\\$');
    const asigna = new RegExp(`(?<![\\w$.])${e}(?![\\w$])\\s*(?:\\*\\*|<<|>>>?|&&|\\|\\||\\?\\?|[-+*/%&|^])?=(?![=>])`, 'g');
    const incdec = new RegExp(`(?<![\\w$.])${e}(?![\\w$])\\s*(?:\\+\\+|--)|(?:\\+\\+|--)\\s*${e}(?![\\w$])`);
    const veces = m.match(asigna)?.length ?? 0;
    if (veces > (declaraciones.get(id) ?? 0) || incdec.test(m)) ambiguos.add(id); // reasignado: el valor declarado no es fiable
  }
  for (const a of ambiguos) mapa.delete(a);
  return mapa;
}

/** Lee la llamada cuyo `(` está en `abre`: posición del cierre y retraso (segundo argumento) si se puede resolver. */
function leerLlamada(m, abre, consts) {
  const cierra = cierreDe(m, abre);
  const fin = cierra < 0 ? m.length : cierra;
  let prof = 0;
  let coma = -1;
  let fin2 = fin;
  for (let k = abre; k < fin; k++) {
    const c = m[k];
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') prof--;
    else if (c === ',' && prof === 1) { if (coma < 0) coma = k; else { fin2 = k; break; } }
  }
  const ticks = coma >= 0 ? evaluar(m.slice(coma + 1, fin2), consts) : undefined;
  return {cierra: fin, ticks};
}

/**
 * @param {string} texto
 * @returns {{temporizadores: {ticks: number, total: number, linea: number, parcial?: true}[], literales: Set<string>,
 *   noResueltos: number[], intervalos: {ticks: number|null, linea: number}[], error?: string}}
 *   `total` suma los retrasos de los `runTimeout` que contienen a cada uno (cadena). Si algún `runTimeout` envolvente tiene un
 *   retraso no resuelto, la entrada lleva `parcial: true` y su `total` es solo una cota inferior: no debe compararse con una
 *   duración. `noResueltos` son las líneas de los `runTimeout` cuyo retraso no se pudo leer (no entran en `temporizadores`).
 *   `intervalos` lista los `runInterval` (con su periodo, o `null`): no se analizan, el revisor debe declararlos como supuesto.
 */
export function temporizadoresJs(texto) {
  const {limpio: m, literales, error} = enmascarar(texto);
  if (error !== undefined) return {temporizadores: [], literales, noResueltos: [], intervalos: [], error};
  const consts = constantes(m);
  const saltos = [];
  for (let k = m.indexOf('\n'); k >= 0; k = m.indexOf('\n', k + 1)) saltos.push(k);
  const lineaDe = (pos) => { // 1 + saltos antes de pos (búsqueda binaria)
    let a = 0;
    let b = saltos.length;
    while (a < b) { const mid = (a + b) >> 1; if (saltos[mid] < pos) a = mid + 1; else b = mid; }
    return a + 1;
  };
  const llamadas = [];
  let r;
  const re = /(?<![\w$])runTimeout\s*\(/g;
  while ((r = re.exec(m)) !== null) llamadas.push({inicio: r.index, ...leerLlamada(m, re.lastIndex - 1, consts)});
  const intervalos = [];
  const ri = /(?<![\w$])runInterval\s*\(/g;
  while ((r = ri.exec(m)) !== null) intervalos.push({ticks: leerLlamada(m, ri.lastIndex - 1, consts).ticks ?? null, linea: lineaDe(r.index)});

  const temporizadores = [];
  const noResueltos = [];
  const pila = [];
  for (const l of llamadas) {
    const linea = lineaDe(l.inicio);
    while (pila.length > 0 && pila[pila.length - 1].cierra < l.inicio) pila.pop();
    const padre = pila.length > 0 ? pila[pila.length - 1] : undefined;
    const acum = padre ? padre.acum : 0;
    const parcial = padre ? padre.parcial : false;
    l.parcial = parcial;
    if (l.ticks === undefined) { noResueltos.push(linea); l.acum = acum; l.parcial = true; }
    else {
      l.acum = acum + l.ticks;
      temporizadores.push(parcial ? {ticks: l.ticks, total: l.acum, linea, parcial: true} : {ticks: l.ticks, total: l.acum, linea});
    }
    pila.push(l);
  }
  return {temporizadores, literales, noResueltos, intervalos};
}
