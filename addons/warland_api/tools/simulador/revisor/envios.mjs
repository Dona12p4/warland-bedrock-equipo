// Análisis por texto de los envíos de propiedades (setProperty / setPropertyOverrideForEntity) de un script compilado.
// Una propiedad se considera "reenviada con riesgo" solo con evidencia fuerte; la comprobación dinámica es de la fase D.

/** Reemplaza comentarios y el contenido de las cadenas por espacios/`_` (misma longitud): sirve para recorrer llaves y paréntesis. */
function enmascarar(t) {
  let o = '';
  for (let i = 0; i < t.length;) {
    const c = t[i];
    if (c === '/' && t[i + 1] === '/') { while (i < t.length && t[i] !== '\n') { o += ' '; i++; } continue; }
    if (c === '/' && t[i + 1] === '*') {
      const f = t.indexOf('*/', i + 2);
      const fin = f < 0 ? t.length : f + 2;
      o += t.slice(i, fin).replace(/[^\n]/g, ' ');
      i = fin;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < t.length && t[j] !== c) { if (t[j] === '\\') j++; j++; }
      o += c + '_'.repeat(Math.max(0, j - i - 1)) + (j < t.length ? c : '');
      i = j + 1;
      continue;
    }
    o += c;
    i++;
  }
  return o.slice(0, t.length);
}

/** Posición del cierre que equilibra la apertura en `i` (en texto enmascarado), o -1. */
function cierre(m, i) {
  const par = {'(': ')', '{': '}', '[': ']'}[m[i]];
  let d = 0;
  for (let j = i; j < m.length; j++) {
    if ('({['.includes(m[j])) d++;
    else if (')}]'.includes(m[j])) { d--; if (d === 0) return m[j] === par ? j : -1; }
  }
  return -1;
}

/** Divide `[a, b)` por `sep` (un carácter) a profundidad 0. */
function partir(m, a, b, sep) {
  const r = [];
  let d = 0, ini = a;
  for (let i = a; i < b; i++) {
    if ('({['.includes(m[i])) d++;
    else if (')}]'.includes(m[i])) d--;
    else if (m[i] === sep && d === 0) { r.push([ini, i]); ini = i + 1; }
  }
  r.push([ini, b]);
  return r;
}

// Una función cuyo nombre dice que se ejecuta cada tick (`tickX`, `onTick`, `updateX`, `frame`, `loop`; como palabras, no como subcadena) es un contexto repetido,
// aunque el `runInterval` que la llama esté en otro archivo.
const PALABRAS_POR_TICK = new Set(['tick', 'ticks', 'update', 'updates', 'frame', 'frames', 'loop']);
const PALABRAS_UNA_VEZ = new Set(['once', 'init', 'initialize', 'setup']);

/** El nombre (separado en palabras por camelCase, `_`, `$` y dígitos) dice que corre cada tick y no es de una sola vez. */
export function nombrePorTick(nombre) {
  const palabras = String(nombre).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(/[^A-Za-z]+/).filter(Boolean).map((p) => p.toLowerCase());
  return !palabras.some((p) => PALABRAS_UNA_VEZ.has(p)) && palabras.some((p) => PALABRAS_POR_TICK.has(p));
}

const RE_ID = /^[A-Za-z_$][\w$]*$/;

/** Funciones y bucles con cuerpo entre llaves: `{ini, fin, nombre?, intervalo, bucle}` (rangos del cuerpo). */
function rangos(m) {
  const lista = [];
  const anadir = (llave, extra) => { const f = cierre(m, llave); if (f > llave) lista.push({ini: llave, fin: f, nombre: undefined, intervalo: false, bucle: false, ...extra}); };
  const antesDeArgumento = (pos) => {
    // Nombre de la llamada de la que la función en `pos` es argumento: busca el `(` abierto más cercano.
    let d = 0;
    for (let i = pos - 1; i >= 0; i--) {
      if (')}]'.includes(m[i])) d++;
      else if ('({['.includes(m[i])) { if (d === 0) { const mm = /([\w$]+)\s*$/.exec(m.slice(Math.max(0, i - 40), i)); return m[i] === '(' && mm ? mm[1] : undefined; } d--; }
    }
    return undefined;
  };
  for (const x of m.matchAll(/\bfunction\b\s*([\w$]*)\s*\(/g)) {
    const p = x.index + x[0].length - 1;
    const c = cierre(m, p);
    if (c < 0) continue;
    const llave = m.indexOf('{', c);
    if (llave < 0 || m.slice(c + 1, llave).trim()) continue;
    const llamada = antesDeArgumento(x.index);
    anadir(llave, {nombre: x[1] || undefined, intervalo: llamada === 'runInterval', bucle: llamada === 'forEach'});
  }
  for (const x of m.matchAll(/=>\s*\{/g)) {
    const llave = x.index + x[0].length - 1;
    // Cabecera: `(a, b)` o `a` antes de `=>`, y nombre si va tras `x =`.
    let ini = x.index - 1;
    while (ini >= 0 && /\s/.test(m[ini])) ini--;
    let cab;
    if (m[ini] === ')') { let d = 0; for (let i = ini; i >= 0; i--) { if (m[i] === ')') d++; else if (m[i] === '(') { d--; if (d === 0) { cab = i; break; } } } } else { cab = ini; while (cab > 0 && /[\w$]/.test(m[cab - 1])) cab--; }
    if (cab === undefined) continue;
    const previo = /([\w$]+)\s*=\s*(?:async\s*)?$/.exec(m.slice(Math.max(0, cab - 60), cab));
    const llamada = previo ? undefined : antesDeArgumento(cab);
    anadir(llave, {nombre: previo ? previo[1] : undefined, intervalo: llamada === 'runInterval', bucle: llamada === 'forEach'});
  }
  for (const x of m.matchAll(/(?:^|[;{}\s])(?:for|while)\s*\(/g)) {
    const p = x.index + x[0].length - 1;
    const c = cierre(m, p);
    if (c < 0) continue;
    const resto = m.slice(c + 1).match(/^\s*\{/);
    if (resto) anadir(c + 1 + resto[0].length - 1, {bucle: true});
  }
  // Primer argumento de runInterval / forEach (cubre las flechas de expresión `() => f(x)`)
  for (const x of m.matchAll(/\b(runInterval|forEach)\s*\(/g)) {
    const p = x.index + x[0].length - 1;
    const c = cierre(m, p);
    if (c < 0) continue;
    const [ini, fin] = partir(m, p + 1, c, ',')[0];
    lista.push({ini, fin, nombre: undefined, intervalo: x[1] === 'runInterval', bucle: x[1] === 'forEach'});
  }
  // Métodos `nombre(args) {` sin `function`
  for (const x of m.matchAll(/(?:^|[;{}\s])([\w$]+)\s*\(([^()]*)\)\s*\{/g)) {
    if (/^(?:if|for|while|switch|catch|function|return)$/.test(x[1])) continue;
    anadir(x.index + x[0].length - 1, {nombre: x[1]});
  }
  return lista;
}

/** Cadena literal exacta en `texto[a, b)` (sin espacios) o `undefined`. */
function literalCadena(texto, a, b) {
  const t = texto.slice(a, b).trim();
  const x = /^(?:'([^'\\]*)'|"([^"\\]*)"|`([^`$\\]*)`)$/.exec(t);
  return x ? (x[1] ?? x[2] ?? x[3]) : undefined;
}

/** Inicializador de `nombre` (`const|let|var|,` `nombre = expr`) dentro de `[a, b)`; `[ini, fin]` o undefined. */
function inicializador(m, nombre, a, b) {
  const re = new RegExp(`(?:\\b(?:const|let|var)|,)\\s*${nombre.replace(/\$/g, '\\$')}\\s*=(?!=)`, 'g');
  re.lastIndex = a;
  for (let x = re.exec(m); x && x.index < b; x = re.exec(m)) {
    const ini = x.index + x[0].length;
    let d = 0, i = ini;
    for (; i < b; i++) {
      if ('({['.includes(m[i])) d++;
      else if (')}]'.includes(m[i])) { if (d === 0) break; d--; }
      else if ((m[i] === ',' || m[i] === ';') && d === 0) break;
    }
    return [ini, i];
  }
  return undefined;
}

export function analizarEnvios(texto) {
  const m = enmascarar(texto);
  const rs = rangos(m);
  const dentro = (pos) => rs.filter((r) => r.ini < pos && pos < r.fin).sort((x, y) => (y.ini - x.ini));

  // Constantes globales: nombre → cadena literal.
  const constantes = new Map();
  for (const x of m.matchAll(/(?:\b(?:const|let|var)|,)\s*([\w$]+)\s*=(?!=)\s*(['"`])/g)) {
    const ini = x.index + x[0].length - 1;
    const fin = m.indexOf(x[2], ini + 1);
    const s = fin > 0 ? literalCadena(texto, ini, fin + 1) : undefined;
    if (s !== undefined && !constantes.has(x[1])) constantes.set(x[1], s);
  }

  /** Cadenas que `[a, b)` puede valer como clave (literales y constantes de cadena; lo no resoluble se ignora). */
  const clavesPosibles = (a, b) => {
    const s = new Set();
    for (const x of m.slice(a, b).matchAll(/['"`]_*['"`]|[\w$]+/g)) {
      const abs = a + x.index;
      if (/^['"`]/.test(x[0])) { const l = literalCadena(texto, abs, abs + x[0].length); if (l !== undefined) s.add(l); } else {
        if (constantes.has(x[0])) s.add(constantes.get(x[0]));
        else {
          const ini = inicializador(m, x[0], 0, m.length);
          if (ini && ini[0] > a - 1 && ini[1] <= b) continue; // la propia declaración
          if (ini) for (const l of clavesPosiblesSimple(ini[0], ini[1])) s.add(l);
        }
      }
    }
    return s;
  };
  const clavesPosiblesSimple = (a, b) => {
    const s = new Set();
    for (const x of m.slice(a, b).matchAll(/['"`]_*['"`]|[\w$]+/g)) {
      const abs = a + x.index;
      if (/^['"`]/.test(x[0])) { const l = literalCadena(texto, abs, abs + x[0].length); if (l !== undefined) s.add(l); } else if (constantes.has(x[0])) s.add(constantes.get(x[0]));
    }
    return s;
  };

  /** ¿`[a, b)` es una constante (literales, ternarios y aritmética; las condiciones pueden ser cualquier cosa)? */
  const esConstante = (a, b, prof = 0) => {
    if (prof > 6) return false;
    let t = m.slice(a, b);
    while (a < b && /\s/.test(m[a])) a++;
    while (b > a && /\s/.test(m[b - 1])) b--;
    t = m.slice(a, b);
    if (!t) return false;
    if (t[0] === '(' && cierre(m, a) === b - 1) return esConstante(a + 1, b - 1, prof + 1);
    const partes = partir(m, a, b, '?');
    if (partes.length > 1) {
      // `cond ? x : y`: la rama `x : y` se parte por el `:` de profundidad 0
      const resto = [partes[1][0], b];
      const dp = partir(m, resto[0], resto[1], ':');
      if (dp.length >= 2) return esConstante(dp[0][0], dp[0][1], prof + 1) && esConstante(dp[1][0], b, prof + 1);
      return false;
    }
    for (const op of ['+', '-', '*']) {
      const ps = partir(m, a, b, op).filter(([i, j]) => m.slice(i, j).trim());
      if (ps.length > 1) return ps.every(([i, j]) => esConstante(i, j, prof + 1));
    }
    if (/^-?\d+(?:\.\d+)?$/.test(t) || /^(?:true|false)$/.test(t) || /^(['"`])_*\1$/.test(t)) return true;
    if (RE_ID.test(t)) {
      if (constantes.has(t)) return true;
      const f = dentro(a)[0];
      const ini = inicializador(m, t, f ? f.ini : 0, f ? f.fin : m.length);
      return Boolean(ini) && ini[1] <= b + m.length && esConstante(ini[0], ini[1], prof + 1);
    }
    return false;
  };

  /** Función (no bucle) que encierra `pos`, y la nombrada más cercana. */
  const funcionesDe = (pos) => dentro(pos).filter((r) => !r.bucle || r.nombre || r.intervalo === false && false);

  const llamadasA = (nombre) => {
    const re = new RegExp(`(?<![\\w$.])${nombre.replace(/\$/g, '\\$')}\\s*\\(`, 'g');
    const lista = [];
    for (const x of m.matchAll(re)) {
      const antes = m.slice(Math.max(0, x.index - 12), x.index);
      if (/function\s*$/.test(antes)) continue;
      lista.push(x.index);
    }
    return lista;
  };

  const repetido = (pos, prof, visto) => {
    const cadena = dentro(pos);
    if (cadena.some((r) => r.intervalo || r.bucle || (r.nombre && nombrePorTick(r.nombre)))) return true;
    if (prof <= 0) return false;
    for (const f of cadena.filter((r) => r.nombre)) {
      if (visto.has(f.nombre)) continue;
      visto.add(f.nombre);
      const cuerpo = m.slice(f.ini, f.fin);
      const nombreRe = f.nombre.replace(/\$/g, '\\$');
      // se reprograma a sí misma
      if (new RegExp(`(?:runTimeout|system\\.run|\\.run)\\s*\\([^;]*\\b${nombreRe}\\b`).test(cuerpo)) return true;
      // se le pasa a runInterval
      if (new RegExp(`runInterval\\s*\\(\\s*${nombreRe}\\b`).test(m)) return true;
      for (const p of llamadasA(f.nombre)) if (p < f.ini || p > f.fin) { if (repetido(p, prof - 1, visto)) return true; }
    }
    return false;
  };

  /** ¿Lee la función que contiene `pos` la propiedad `claves` con `getProperty` (mismo id o misma expresión de clave)? */
  const protegido = (pos, claves, textoClave) => {
    const f = dentro(pos).find((r) => !r.bucle) ?? undefined;
    const a = f ? f.ini : 0, b = f ? f.fin : m.length;
    for (const x of m.slice(a, b).matchAll(/\.getProperty\s*\(/g)) {
      const p = a + x.index + x[0].length - 1;
      const c = cierre(m, p);
      if (c < 0) continue;
      if (texto.slice(p + 1, c).trim() === textoClave.trim()) return true;
      for (const k of clavesPosibles(p + 1, c)) if (claves.has(k)) return true;
    }
    return false;
  };

  const sitios = [];
  for (const x of m.matchAll(/\.(setProperty|setPropertyOverrideForEntity)\s*\(/g)) {
    const p = x.index + x[0].length - 1;
    const c = cierre(m, p);
    if (c < 0) continue;
    const args = partir(m, p + 1, c, ',');
    const iClave = x[1] === 'setProperty' ? 0 : 1;
    const arClave = args[iClave], arValor = args[iClave + 1];
    if (!arClave || !arValor) continue;
    const claves = clavesPosibles(...arClave);
    sitios.push({pos: x.index, claves, textoClave: texto.slice(...arClave).trim(), valorConstante: esConstante(...arValor), arClave});
  }

  return {
    /** ¿Algún envío con evidencia fuerte de que reenvía `prop` de forma repetida? */
    reenvia(prop) {
      return sitios.some((s) => s.claves.has(prop) && s.valorConstante && repetido(s.pos, 4, new Set()) && !protegido(s.pos, s.claves, s.textoClave));
    },
  };
}
