// Evaluador Molang (isomórfico, sin imports de Node): analizador de descenso recursivo sobre `tokenizarMolang`.
// Nada lanza: lo desconocido o roto evalúa a 0 con un aviso (una vez por objeto `avisos` y mensaje).
// Convenciones: `ctx.v` y `ctx.t` son Map con el nombre SIN prefijo (`v.a` se guarda como `a`);
// `ctx.consulta('x', args)` recibe el nombre de la query SIN `q.`; `ctx.contexto('x')` el de `c.x` sin `c.`.
import {tokenizarMolang} from '../packs/molang_lexico.js';

const RAD = Math.PI / 180;
const envolver = (a) => ((a % 360) + 360) % 360;
const minAngulo = (a) => { const r = envolver(a); return r >= 180 ? r - 360 : r; };
const sinAviso = {aviso() {}, supuesto() {}};

/** Funciones `math.*` (sin el prefijo). Los ángulos van en grados. `random` es solo un marcador: el evaluador usa el aleatorio con semilla del contexto (nunca Math.random). */
export const FUNCIONES_MATH = Object.freeze({
  abs: (a) => Math.abs(a),
  acos: (a) => Math.acos(a) / RAD,
  asin: (a) => Math.asin(a) / RAD,
  atan: (a) => Math.atan(a) / RAD,
  atan2: (y, x) => Math.atan2(y, x) / RAD,
  ceil: (a) => Math.ceil(a),
  clamp: (v, lo, hi) => Math.min(Math.max(v, lo), hi),
  copy_sign: (a, b) => Math.abs(a) * (b < 0 || Object.is(b, -0) ? -1 : 1),
  cos: (a) => Math.cos(a * RAD),
  die_roll: () => 0,
  die_roll_integer: () => 0,
  exp: (a) => Math.exp(a),
  floor: (a) => Math.floor(a),
  hermite_blend: (t) => 3 * t * t - 2 * t * t * t,
  lerp: (a, b, t) => a + (b - a) * t,
  lerprotate: (a, b, t) => envolver(a + minAngulo(b - a) * t),
  ln: (a) => Math.log(a),
  max: (a, b) => Math.max(a, b),
  min: (a, b) => Math.min(a, b),
  min_angle: (a) => minAngulo(a),
  mod: (a, b) => a % b,
  pi: () => Math.PI,
  pow: (a, b) => Math.pow(a, b),
  random: (a = 0) => a,
  round: (a) => Math.round(a),
  sign: (a) => Math.sign(a),
  sin: (a) => Math.sin(a * RAD),
  sqrt: (a) => Math.sqrt(a),
  trunc: (a) => Math.trunc(a),
});
// Aridad mínima exigida (fn.length no cuenta los parámetros con valor por defecto).
const ARIDAD = {random: 0, pi: 0, die_roll: 0, die_roll_integer: 0};
const tieneFuncion = (n) => Object.hasOwn(FUNCIONES_MATH, n);
const aridad = (n) => (Object.hasOwn(ARIDAD, n) ? ARIDAD[n] : FUNCIONES_MATH[n].length);

/** xorshift32 determinista: devuelve una función que da números en [0, 1). */
export function crearAleatorio(semilla) {
  let s = (Number.isFinite(semilla) ? Math.trunc(semilla) : 1) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// ---- avisos con deduplicación por objeto `avisos` ----
const vistos = new WeakMap();
function avisar(avisos, texto) {
  const a = avisos ?? sinAviso;
  let s = vistos.get(a);
  if (!s) { s = new Set(); vistos.set(a, s); }
  if (s.has(texto)) return;
  s.add(texto);
  a.aviso(texto);
}

// ---- analizador: produce closures (ctx) => valor ----
class ErrorSintaxis extends Error {}
const esOp = (t, v) => t !== undefined && t.tipo === 'op' && t.valor === v;
const verdad = (v) => (typeof v === 'string' ? v !== '' : v !== undefined && v !== 0 && !Number.isNaN(v));

function aNumero(ctx, v) {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') { avisar(ctx.avisos, 'Molang: cadena usada en aritmética; supuesto 0'); return 0; }
  return 0;
}

function parsear(tokens) {
  let i = 0;
  const sig = () => tokens[i];
  const comer = (v) => { if (esOp(tokens[i], v)) { i++; return true; } return false; };
  const exigir = (v) => { if (!comer(v)) throw new ErrorSintaxis(`se esperaba '${v}'`); };

  /** Salta un grupo balanceado cuyo primer token (apertura) es el actual. */
  function saltarGrupo() {
    let prof = 0;
    do {
      const t = tokens[i++];
      if (t === undefined) throw new ErrorSintaxis('grupo sin cerrar');
      if (t.tipo === 'op') {
        if ('([{'.includes(t.valor)) prof++;
        else if (')]}'.includes(t.valor)) prof--;
      }
    } while (prof > 0);
  }

  const noSoportado = (texto) => (ctx) => { avisar(ctx.avisos, `Molang no soportado: ${texto}; supuesto 0`); return 0; };

  function sentencia() {
    const t = sig();
    if (t?.tipo === 'nombre' && t.valor === 'return' && !esOp(tokens[i + 1], '=')) {
      i++;
      const e = expr();
      return {ret: true, e};
    }
    return {ret: false, e: expr()};
  }

  function expr() {
    const t = sig();
    if (t?.tipo === 'nombre' && (t.valor.startsWith('v.') || t.valor.startsWith('t.')) && esOp(tokens[i + 1], '=')) {
      i += 2;
      const rhs = expr();
      const clave = t.valor.slice(2);
      const esV = t.valor[0] === 'v';
      return (ctx) => { const val = rhs(ctx); const r = val === undefined ? 0 : val; (esV ? ctx.v : ctx.t).set(clave, r); return r; };
    }
    return ternario();
  }

  function ternario() {
    const c = nulo();
    if (!comer('?')) return c;
    const a = expr();
    const b = comer(':') ? expr() : () => 0;
    return (ctx) => (verdad(c(ctx)) ? a(ctx) : b(ctx));
  }

  function nulo() {
    let l = o();
    while (comer('??')) { const a = l; const r = o(); l = (ctx) => { const x = a(ctx); return x === undefined ? r(ctx) : x; }; }
    return l;
  }
  function o() {
    let l = y();
    while (comer('||')) { const a = l; const r = y(); l = (ctx) => (verdad(a(ctx)) || verdad(r(ctx)) ? 1 : 0); }
    return l;
  }
  function y() {
    let l = igualdad();
    while (comer('&&')) { const a = l; const r = igualdad(); l = (ctx) => (verdad(a(ctx)) && verdad(r(ctx)) ? 1 : 0); }
    return l;
  }
  function igualdad() {
    let l = comparacion();
    for (;;) {
      const neg = esOp(sig(), '!=');
      if (!neg && !esOp(sig(), '==')) return l;
      i++;
      const a = l; const r = comparacion();
      l = (ctx) => {
        const x = a(ctx); const z = r(ctx);
        let eq;
        if (typeof x === 'string' || typeof z === 'string') eq = x === z;
        else eq = (x ?? 0) === (z ?? 0);
        return eq !== neg ? 1 : 0;
      };
    }
  }
  function comparacion() {
    let l = suma();
    for (;;) {
      const t = sig();
      if (!(t?.tipo === 'op' && ['<', '<=', '>', '>='].includes(t.valor))) return l;
      i++;
      const op = t.valor; const a = l; const r = suma();
      l = (ctx) => {
        const x = aNumero(ctx, a(ctx)); const z = aNumero(ctx, r(ctx));
        return (op === '<' ? x < z : op === '<=' ? x <= z : op === '>' ? x > z : x >= z) ? 1 : 0;
      };
    }
  }
  function suma() {
    let l = producto();
    for (;;) {
      const t = sig();
      if (!(esOp(t, '+') || esOp(t, '-'))) return l;
      i++;
      const mas = t.valor === '+'; const a = l; const r = producto();
      l = (ctx) => { const x = aNumero(ctx, a(ctx)); const z = aNumero(ctx, r(ctx)); return mas ? x + z : x - z; };
    }
  }
  function producto() {
    let l = unario();
    for (;;) {
      const t = sig();
      if (!(esOp(t, '*') || esOp(t, '/'))) return l;
      i++;
      const por = t.valor === '*'; const a = l; const r = unario();
      l = (ctx) => {
        const x = aNumero(ctx, a(ctx)); const z = aNumero(ctx, r(ctx));
        if (por) return x * z;
        if (z === 0) { avisar(ctx.avisos, 'Molang: división por cero; supuesto 0'); return 0; }
        return x / z;
      };
    }
  }
  function unario() {
    if (comer('-')) { const a = unario(); return (ctx) => -aNumero(ctx, a(ctx)); }
    if (comer('+')) return unario();
    if (comer('!')) { const a = unario(); return (ctx) => (verdad(a(ctx)) ? 0 : 1); }
    return postfijo();
  }

  /** `c.owning_entity->q.x(...)` / `->v.x`: el dueño comparte el estado del cliente y las variables del motor; el resto no se conoce. */
  function ladoDueno() {
    const nombre = tokens[i].valor;
    i++;
    const llamada = esOp(sig(), '(');
    const args = llamada ? argumentos() : [];
    if (nombre.startsWith('q.')) return nodoQuery(nombre.slice(2), args);
    if (nombre.startsWith('v.') && !llamada) {
      const k = nombre.slice(2);
      return (ctx) => {
        const r = ctx.variableDueno?.(k);
        if (r === undefined) { avisar(ctx.avisos, `Molang: ${nombre} del dueño no se comparte con el attachable; supuesto 0`); return 0; }
        return r;
      };
    }
    return noSoportado(`->${nombre}`);
  }

  function postfijo() {
    const inicio = i;
    let n = primario();
    const dueno = tokens[inicio]?.valor === 'c.owning_entity' && i === inicio + 1;
    for (;;) {
      if (esOp(sig(), '->')) {
        i++;
        if (sig()?.tipo !== 'nombre') throw new ErrorSintaxis("falta operando tras '->'");
        if (dueno && /^[qv]\./.test(tokens[i].valor)) n = ladoDueno();
        else {
          i++;
          if (esOp(sig(), '(')) saltarGrupo();
          n = noSoportado('->');
        }
      } else if (esOp(sig(), '[')) {
        saltarGrupo();
        n = noSoportado('[] (arreglos)');
      } else return n;
    }
  }

  function argumentos() {
    const args = [];
    exigir('(');
    if (comer(')')) return args;
    do args.push(expr()); while (comer(','));
    exigir(')');
    return args;
  }

  function primario() {
    const t = tokens[i];
    if (t === undefined) throw new ErrorSintaxis('expresión incompleta');
    if (t.tipo === 'numero') { i++; return () => t.valor; }
    if (t.tipo === 'texto') { i++; return () => t.valor; }
    if (esOp(t, '(')) { i++; const e = expr(); exigir(')'); return e; }
    if (t.tipo !== 'nombre') throw new ErrorSintaxis(`token inesperado '${t.valor}'`);
    i++;
    const nombre = t.valor;
    if (nombre === 'loop' || nombre === 'for_each' || nombre === 'break' || nombre === 'continue') {
      if (esOp(sig(), '(')) saltarGrupo();
      return noSoportado(nombre);
    }
    if (nombre === 'return') throw new ErrorSintaxis('return fuera de lugar');
    if (nombre === 'true' || nombre === 'false') return () => (nombre === 'true' ? 1 : 0);
    const llamada = esOp(sig(), '(');
    const args = llamada ? argumentos() : [];
    if (nombre.startsWith('math.')) return nodoMath(nombre.slice(5), args, llamada);
    if (nombre.startsWith('q.')) return nodoQuery(nombre.slice(2), args);
    if (nombre.startsWith('v.')) { const k = nombre.slice(2); return (ctx) => ctx.v.get(k); }
    if (nombre.startsWith('t.')) { const k = nombre.slice(2); return (ctx) => ctx.t.get(k); }
    if (nombre.startsWith('c.')) {
      const k = nombre.slice(2);
      return (ctx) => {
        const r = ctx.contexto?.(k);
        if (r === undefined) avisar(ctx.avisos, `contexto desconocido: ${nombre}; supuesto 0`);
        return r;
      };
    }
    return (ctx) => { avisar(ctx.avisos, `Molang: nombre desconocido: ${nombre}; supuesto 0`); return 0; };
  }

  function nodoMath(n, args, llamada) {
    const completo = `math.${n}`;
    if (!tieneFuncion(n)) return (ctx) => { avisar(ctx.avisos, `función Molang desconocida: ${completo}; supuesto 0`); return 0; };
    if (n === 'die_roll' || n === 'die_roll_integer') return noSoportado(completo);
    if (n === 'pi' && !llamada) return () => Math.PI;
    const fn = FUNCIONES_MATH[n];
    const min = aridad(n);
    return (ctx) => {
      if (args.length < min) { avisar(ctx.avisos, `Molang: ${completo} necesita ${min} argumentos y recibe ${args.length}; supuesto 0`); return 0; }
      const vals = args.map((a) => aNumero(ctx, a(ctx)));
      let r;
      if (n === 'random') {
        const lo = vals.length > 0 ? vals[0] : 0; const hi = vals.length > 1 ? vals[1] : 1;
        r = lo + (ctx.aleatorio ? ctx.aleatorio() : 0) * (hi - lo);
      } else r = fn(...vals);
      if (!Number.isFinite(r)) { avisar(ctx.avisos, `Molang: ${completo} da un resultado no finito; supuesto 0`); return 0; }
      return r;
    };
  }

  function nodoQuery(n, args) {
    return (ctx) => {
      const vals = args.map((a) => { const v = a(ctx); return v === undefined ? 0 : v; });
      const r = ctx.consulta?.(n, vals);
      if (r === undefined) avisar(ctx.avisos, `query desconocida: q.${n}; supuesto 0`);
      return r;
    };
  }

  const sentencias = [];
  while (i < tokens.length) {
    if (comer(';')) continue;
    sentencias.push(sentencia());
    if (i < tokens.length && !esOp(tokens[i], ';')) throw new ErrorSintaxis(`token inesperado '${tokens[i].valor}'`);
  }
  return sentencias;
}

const cache = new WeakMap(); // avisos → Map(texto → Expresion)

const recortar = (texto, max = 80) => (texto.length > max ? `${texto.slice(0, max)}…` : texto);

/** Compila (con caché) un texto Molang. Una sintaxis rota compila a una expresión que evalúa a 0. */
export function compilarMolang(texto, avisos) {
  const clave = avisos ?? sinAviso;
  let porTexto = cache.get(clave);
  if (!porTexto) { porTexto = new Map(); cache.set(clave, porTexto); }
  const fuente = typeof texto === 'string' ? texto : String(texto ?? '');
  const previa = porTexto.get(fuente);
  if (previa) return previa;
  let expr;
  try {
    const sentencias = parsear(tokenizarMolang(fuente));
    expr = {texto: fuente, sentencias, roto: false};
  } catch (e) {
    avisar(avisos, `Molang no analizable: ${recortar(fuente)}`);
    expr = {texto: fuente, sentencias: [], roto: true};
  }
  porTexto.set(fuente, expr);
  return expr;
}

/** Evalúa una expresión compilada. Siempre devuelve un número finito o una cadena; los `t.` se limpian cada vez. */
export function evaluar(expr, ctx) {
  try {
    ctx.t.clear();
    let ultimo = 0;
    for (const s of expr.sentencias) {
      const v = s.e(ctx);
      ultimo = v === undefined ? 0 : v;
      if (s.ret) break;
    }
    if (typeof ultimo === 'number' && !Number.isFinite(ultimo)) { avisar(ctx.avisos, `Molang: resultado no finito en '${recortar(expr.texto)}'; supuesto 0`); return 0; }
    return ultimo;
  } catch (e) {
    avisar(ctx.avisos, `Molang: error al evaluar '${recortar(expr.texto)}' (${e?.message ?? e}); supuesto 0`);
    return 0;
  }
}
