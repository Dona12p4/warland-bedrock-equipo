// Catálogo de definiciones JSON UI (isomorfo: sin imports de Node).
// Carga documentos por namespace, resuelve herencia `nombre@ns.base`, variables `$x` y controles hijos.
import {evaluarExpresion} from './expresiones.js';

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const PROFUNDIDAD_MAX = 64;
const SOLO_VARIABLE = /^\$[A-Za-z_][A-Za-z0-9_]*$/;
const VARIABLE_EN_TEXTO = /\$[A-Za-z_][A-Za-z0-9_]*/g;

// Procedencia fuera de banda: ningún nodo, escena ni JSON la ve.
const procedencia = new WeakMap();

/** `{archivo, cadena}` de un nodo resuelto: archivo del eslabón más derivado y `ref` de la definición a la base más lejana. */
export function origenDeNodo(nodo) {
  return procedencia.get(nodo) ?? {archivo: undefined, cadena: []};
}

function normalizarRef(ref, ns) {
  const limpio = String(ref).replace(/^@/, '');
  return limpio.includes('.') ? limpio : `${ns}.${limpio}`;
}

function nombreDeClave(clave) {
  const i = clave.indexOf('@');
  return i < 0 ? {nombre: clave, base: undefined} : {nombre: clave.slice(0, i), base: clave.slice(i + 1)};
}

export function crearCatalogo(documentos, {variablesGlobales = {}, origenes} = {}) {
  /** @type {Map<string, {ns: string, nombre: string, base: string|undefined, def: object}>} */
  const defs = new Map();
  const espacios = [];
  for (const [i, doc] of documentos.entries()) {
    if (!esObjeto(doc) || typeof doc.namespace !== 'string') continue;
    if (!espacios.includes(doc.namespace)) espacios.push(doc.namespace);
    for (const [clave, def] of Object.entries(doc)) {
      if (clave === 'namespace' || !esObjeto(def)) continue;
      const {nombre, base} = nombreDeClave(clave);
      const ref = `${doc.namespace}.${nombre}`;
      const entrada = {ns: doc.namespace, nombre, archivo: origenes?.[i], base: base === undefined ? undefined : normalizarRef(base, doc.namespace), def};
      // `x@ns.x` amplía la definición anterior del mismo nombre (la que este documento sustituye).
      if (entrada.base === ref && defs.has(ref)) entrada.previa = defs.get(ref);
      defs.set(ref, entrada);
    }
  }

  // Variables propias explícitas de una definición (`$x`, sin `|`), para resolver su `@base` parametrizada.
  function ambitoParaBase(d, ambito) {
    const a = {...ambito};
    for (const [k, v] of Object.entries(d.def)) {
      if (!k.startsWith('$')) continue;
      const i = k.indexOf('|');
      if (i < 0) a[k] = sustituirSuave(v, ambito);
      else if (!Object.hasOwn(a, k.slice(0, i))) a[k.slice(0, i)] = v;
    }
    return a;
  }

  // Cadena de herencia, de la base más lejana a la definición. Devuelve {cadena} o {problema}.
  // Solo hay ciclo si la cadena de bases se revisita a sí misma (A → B → A).
  function cadena(ref, ambito) {
    const lista = [];
    const visto = [];
    let actual = ref;
    let d = defs.get(ref);
    for (;;) {
      if (!d) return {problema: `referencia sin resolver: ${actual}`};
      if (visto.includes(d)) return {problema: `ciclo de herencia: ${[...visto.map((x) => `${x.ns}.${x.nombre}`), actual].join(' → ')}`};
      visto.push(d);
      lista.unshift({ns: d.ns, def: d.def, ref: actual, archivo: d.archivo});
      if (d.base === undefined) return {cadena: lista};
      let base = d.base;
      if (base.includes('$')) {
        base = sustituirSuave(base, ambitoParaBase(d, ambito));
        const faltan = base.match(VARIABLE_EN_TEXTO);
        if (faltan) return {problema: `variable sin valor: ${faltan[0]}`};
      }
      d = d.previa && base === actual ? d.previa : defs.get(base);
      actual = base;
    }
  }

  // Sustituye `$x` conocidas (en cualquier posición del texto); las desconocidas se dejan tal cual.
  function sustituirSuave(valor, ambito, profundidad = 0) {
    if (typeof valor !== 'string' || !valor.includes('$')) return valor;
    if (SOLO_VARIABLE.test(valor)) {
      return Object.hasOwn(ambito, valor) && ambito[valor] !== valor && profundidad < 8
        ? sustituirSuave(ambito[valor], ambito, profundidad + 1) : valor;
    }
    return valor.replace(VARIABLE_EN_TEXTO, (t) => {
      if (!Object.hasOwn(ambito, t) || ambito[t] === t || profundidad >= 8) return t;
      const v = sustituirSuave(ambito[t], ambito, profundidad + 1);
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
  }

  function sustituir(valor, ambito, sinValor) {
    if (typeof valor === 'string') {
      if (!valor.includes('$')) return valor;
      const v = sustituirSuave(valor, ambito);
      if (typeof v === 'string') for (const t of v.match(VARIABLE_EN_TEXTO) ?? []) sinValor.add(t);
      return v;
    }
    if (Array.isArray(valor)) return valor.map((x) => sustituir(x, ambito, sinValor));
    if (esObjeto(valor)) {
      return Object.fromEntries(Object.entries(valor).map(([k, x]) => [k, sustituir(x, ambito, sinValor)]));
    }
    return valor;
  }

  function noSoportado(nombre, ref, problema) {
    const n = {nombre, ref, tipo: 'no_soportado', props: {}, hijos: [], problemas: [problema]};
    procedencia.set(n, {archivo: undefined, cadena: []});
    return n;
  }

  /**
   * Resuelve un nodo a partir de una lista de definiciones (base → derivada).
   * `eslabones`: [{ns, def}] ya ordenados; `ambitoPadre`: variables heredadas.
   */
  function resolverEslabones(nombre, ref, eslabones, ambitoPadre, pila) {
    const problemas = [];
    // Propiedades fusionadas (el derivado gana) y origen de `controls`.
    const fusion = {};
    let controles;
    let nsControles;
    let origenControles;
    let archivoControles;
    for (const {ns, def, ref: refDef, archivo} of eslabones) {
      for (const [k, v] of Object.entries(def)) {
        if (k === 'controls') {
          if (Array.isArray(v)) { controles = v; nsControles = ns; origenControles = refDef; archivoControles = archivo; }
        } else fusion[k] = v;
      }
    }
    // Ámbito: heredado < por defecto < explícito (sus valores `$y` se leen del heredado).
    const ambito = {...variablesGlobales, ...ambitoPadre};
    const explicitas = {};
    for (const [k, v] of Object.entries(fusion)) {
      if (k.startsWith('$') && !k.includes('|')) explicitas[k] = sustituirSuave(v, ambito);
    }
    for (const [k, v] of Object.entries(fusion)) {
      if (!k.startsWith('$') || !k.includes('|')) continue;
      const nombreVar = k.slice(0, k.indexOf('|'));
      if (!Object.hasOwn(ambito, nombreVar) && !Object.hasOwn(explicitas, nombreVar)) ambito[nombreVar] = v;
    }
    Object.assign(ambito, explicitas);

    // `variables`: lista (u objeto) de {requires, ...}; se aplica cada entrada cuyo requisito se cumple.
    const props = {};
    const condicionales = fusion.variables === undefined ? [] : [].concat(fusion.variables);
    for (const entrada of condicionales) {
      if (!esObjeto(entrada)) continue;
      let cumple = true;
      if (entrada.requires !== undefined) {
        try {
          cumple = Boolean(evaluarExpresion(String(entrada.requires), ambito));
        } catch (e) {
          cumple = false;
          problemas.push(`requires no soportado: ${e.message}`);
        }
      }
      if (!cumple) continue;
      for (const [k, v] of Object.entries(entrada)) {
        if (k === 'requires') continue;
        if (k.startsWith('$')) ambito[k.includes('|') ? k.slice(0, k.indexOf('|')) : k] = sustituirSuave(v, ambito);
        else props[k] = v;
      }
    }
    for (const [k, v] of Object.entries(fusion)) {
      if (k.startsWith('$') || k === 'variables') continue;
      props[k] = v;
    }
    // Las propiedades condicionales no pisan a las de la definición (la definición manda).
    const sinValor = new Set();
    const propsFinal = sustituir(props, ambito, sinValor);
    for (const v of sinValor) problemas.push(`variable sin valor: ${v}`);

    // Un control se contiene a sí mismo si expande los controles de una definición que ya se está expandiendo
    // con el mismo ámbito: la misma plantilla anidada con otras variables es legítima.
    let pilaHijos = pila;
    if (origenControles !== undefined) {
      const mismas = pila.filter((p) => p.ref === origenControles);
      if (mismas.length) {
        const firma = JSON.stringify(ambito);
        if (mismas.some((p) => JSON.stringify(p.ambito) === firma)) {
          return noSoportado(nombre, ref, `ciclo de herencia: ${[...pila.map((p) => p.ref), origenControles].join(' → ')}`);
        }
      }
      pilaHijos = [...pila, {ref: origenControles, ambito}];
    }
    const hijos = [];
    if (controles !== undefined) {
      for (const entrada of controles) {
        if (!esObjeto(entrada)) continue;
        for (const [clave, cuerpo] of Object.entries(entrada)) {
          hijos.push(resolverEntrada(clave, esObjeto(cuerpo) ? cuerpo : {}, nsControles, archivoControles, ambito, pilaHijos));
        }
      }
    }
    const tipo = typeof propsFinal.type === 'string' ? propsFinal.type : '';
    const nodo = {nombre, ref, tipo, props: propsFinal, hijos, problemas};
    procedencia.set(nodo, {archivo: eslabones[eslabones.length - 1].archivo, cadena: eslabones.map((e) => e.ref).filter(Boolean).reverse()});
    return nodo;
  }

  function resolverEntrada(claveCruda, cuerpo, ns, archivo, ambito, pila) {
    // `$x` en la clave (nombre o base): se sustituye con el ámbito del padre más las variables propias del cuerpo.
    const ambitoClave = {...ambito};
    for (const [k, v] of Object.entries(cuerpo)) if (k.startsWith('$') && !k.includes('|')) ambitoClave[k] = sustituirSuave(v, ambito);
    const clave = sustituirSuave(claveCruda, ambitoClave);
    const {nombre, base} = nombreDeClave(clave);
    const faltan = clave.match(VARIABLE_EN_TEXTO);
    if (faltan) return noSoportado(nombre, base ?? '', `variable sin valor: ${faltan[0]}`);
    if (pila.length >= PROFUNDIDAD_MAX) return noSoportado(nombre, base ?? '', `profundidad máxima de controles superada en ${nombre}`);
    if (base === undefined) return resolverEslabones(nombre, '', [{ns, def: cuerpo, archivo}], ambito, pila);
    const refBase = normalizarRef(base, ns);
    const c = cadena(refBase, ambitoClave);
    if (!c.cadena) return noSoportado(nombre, refBase, c.problema);
    return resolverEslabones(nombre, refBase, [...c.cadena, {ns, def: cuerpo, archivo}], ambito, pila);
  }

  return {
    resolver(ref, variables = {}) {
      const texto = String(ref).replace(/^@/, '');
      const nombre = texto.slice(texto.indexOf('.') + 1);
      const c = cadena(texto, {...variablesGlobales, ...variables});
      if (!c.cadena) return noSoportado(nombre, texto, c.problema);
      return resolverEslabones(nombre, texto, c.cadena, variables, []);
    },
    definicion(ref) {
      return defs.get(String(ref).replace(/^@/, ''))?.def;
    },
    namespaces() {
      return [...espacios];
    },
    /** Referencias `ns.nombre` de todas las definiciones (para recorrer el catálogo). */
    referencias() {
      return [...defs.keys()];
    },
  };
}

/** Todos los problemas de un nodo y sus descendientes, con la ruta de nombres. */
export function recogerProblemas(nodo, ruta = nodo.nombre) {
  return [
    ...nodo.problemas.map((p) => `${ruta}: ${p}`),
    ...nodo.hijos.flatMap((h) => recogerProblemas(h, `${ruta}/${h.nombre}`)),
  ];
}
