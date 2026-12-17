// Perfil de dibujo 'juego' (aspecto parecido a los gráficos clásicos de Bedrock). Único lugar de constantes:
// calibrar la luz, la niebla, el cielo o el brillo es cambiar este archivo. Isomórfico (sin imports de node:*).

/** true solo cuando todo el perfil esté calibrado con capturas; mientras sea false, la traza dice `sin calibrar` para lo que falte. */
export const CALIBRADO = false;
/** Grupos de constantes calibrados con capturas del juego (tres mobs de prueba, día y noche, 1920×1080, gráficos clásicos). */
export const CALIBRADOS = Object.freeze(['cielo', 'luz de nivel noche']);
/** Grupos que siguen siendo supuestos propios. */
export const SIN_CALIBRAR = Object.freeze(['luz de entidad', 'curva de luz entre niveles (LUZ_MINIMA, BRILLO_OPCION)', 'niebla', 'tinte del suelo', 'mancha', 'brillo de encantamiento', 'partículas (tamaño, material, luz)']);
// Qué elemento de `dibuja` hace relevante a cada grupo en la traza (sin entrada: siempre).
const ELEMENTO_DE = Object.freeze({cielo: 'cielo', niebla: 'niebla', 'tinte del suelo': 'suelo', mancha: 'mancha', 'brillo de encantamiento': 'glint', 'partículas (tamaño, material, luz)': 'particulas'});

const normalizar = (v) => {
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
};

export const PERFIL_JUEGO = Object.freeze({
  // Luz de entidad: dos luces direccionales simétricas respecto al eje vertical.
  LUZ_ENTIDAD: Object.freeze({
    ambiente: 0.4,
    difusa: 0.6,
    direcciones: Object.freeze([Object.freeze(normalizar([0.2, 1.0, -0.7])), Object.freeze(normalizar([-0.2, 1.0, 0.7]))]),
  }),
  // Niveles de luz con nombre (supuesto propio, el juego real los toma de la hora y del bloque).
  NIVELES: Object.freeze({dia: 15, noche: 4, cueva: 2}),
  // Niebla lineal, en radios de la entidad; su color es el del horizonte del cielo.
  // (el suelo llega hasta el fin de la niebla (12 radios, antes 8) para que no se vea su borde; el spec pedía niebla 4→8; a ojo, con 4 hay una pared lechosa pegada al mob de día y un corte negro cercano de noche: se retrasa a 6→12)
  NIEBLA: Object.freeze({inicio_radios: 6, fin_radios: 12}),
  // Colores RGB 0..255 medidos en capturas del juego (día = /time set noon, noche = /time set midnight; cénit de noche a media altura, sin estrellas ni nubes). El de cada nivel se interpola con brilloDeNivel entre noche y día; cueva es plano.
  CIELO: Object.freeze({
    dia: Object.freeze({horizonte: Object.freeze([170, 209, 254]), cenit: Object.freeze([136, 174, 255])}),
    noche: Object.freeze({horizonte: Object.freeze([10, 12, 22]), cenit: Object.freeze([3, 4, 6])}),
    cueva: Object.freeze({horizonte: Object.freeze([8, 8, 10]), cenit: Object.freeze([8, 8, 10])}),
  }),
  SUELO: Object.freeze({radios: 12, verde_llanura: Object.freeze([145, 189, 89]), plano: Object.freeze([113, 150, 69])}),
  // Mancha redonda y suave: radio = `huella` × la mitad de la menor de las dos dimensiones horizontales de la entidad (mínimo `minimo_radios` radios de la entidad).
  // Alfa `alfa` en el centro (a luz de día; se multiplica por el brillo del nivel de luz, así casi no se ve de noche), llena hasta `nucleo` del radio y cae suave (smoothstep) a 0 en el borde.
  MANCHA: Object.freeze({huella: 1, minimo_radios: 0.05, alfa: 0.3, nucleo: 0.3}),
  GLINT: Object.freeze({velocidad_u_s: 0.08, escala: 8, alfa: 0.35, tinte: Object.freeze([128, 64, 255])}),
  // Opción «Brillo» del juego (0..1, por defecto 50 %) y mínimo de luz: levantan la luz oscura (supuesto propio).
  BRILLO_OPCION: 0.5,
  LUZ_MINIMA: 0.03,
  // Calibrado con capturas: fracción de la luz de día (R, G, B) que conserva una superficie iluminada a nivel `noche` (la luz de luna es azulada).
  TINTE_NOCHE: Object.freeze([0.33, 0.33, 0.5]),
  TAM_JUEGO: 1024,
});

const NIVEL_MAX = 15;

/** Brillo (0..1) de un nivel de luz, con la curva clásica b/(4-3b), b = nivel/15. */
export function brilloDeNivel(nivel) {
  const b = Math.min(1, Math.max(0, nivel / NIVEL_MAX));
  return b / (4 - 3 * b);
}

/**
 * Factor de luz de un nivel tal como se aplica a los píxeles: b' = minimo + (1 - minimo) × brilloDeNivel, y luego la opción
 * Brillo: lerp(b', 1 - (1 - b')^4, BRILLO_OPCION). Los píxeles emisivos (alfa de la textura < 255, en materiales emisivos) no lo usan, en proporción a su alfa.
 */
export function factorDeNivel(nivel) {
  const {BRILLO_OPCION, LUZ_MINIMA} = PERFIL_JUEGO;
  const b = LUZ_MINIMA + (1 - LUZ_MINIMA) * brilloDeNivel(nivel);
  return b + (1 - (1 - b) ** 4 - b) * BRILLO_OPCION;
}

/**
 * Factor de luz por canal [R, G, B] de un nivel. A nivel `noche` vale TINTE_NOCHE[c] y a nivel 15 vale 1; entre los dos crece
 * lineal con factorDeNivel; por debajo de noche escala con factorDeNivel (así es monótono y nunca pasa de 1).
 */
export function factorDeNivelRGB(nivel) {
  const f = factorDeNivel(nivel);
  const fN = factorDeNivel(PERFIL_JUEGO.NIVELES.noche);
  return PERFIL_JUEGO.TINTE_NOCHE.map((t) => (f <= fN ? (f * t) / fN : t + (1 - t) * ((f - fN) / (1 - fN))));
}

/** Resuelve `'dia'|'noche'|'cueva'|0..15` a un entero 0..15. Un valor no válido vuelve a `dia` con aviso. */
export function resolverNivel(luz, avisos) {
  const niveles = PERFIL_JUEGO.NIVELES;
  if (typeof luz === 'string' && Object.hasOwn(niveles, luz)) return niveles[luz];
  if (typeof luz === 'number' && Number.isInteger(luz) && luz >= 0 && luz <= NIVEL_MAX) return luz;
  if (avisos && typeof avisos.aviso === 'function') avisos.aviso(`luz: ${typeof luz === 'string' ? JSON.stringify(luz) : String(luz)} no válida, se usa dia`);
  return niveles.dia;
}

/** Factor de luz de entidad de una normal unitaria (sin nivel de luz): min(1, ambiente + difusa * suma de max(0, n·l)). */
export function luzDeEntidad(normal) {
  const {ambiente, difusa, direcciones} = PERFIL_JUEGO.LUZ_ENTIDAD;
  let suma = 0;
  for (const l of direcciones) suma += Math.max(0, normal[0] * l[0] + normal[1] * l[1] + normal[2] * l[2]);
  return Math.min(1, ambiente + difusa * suma);
}

/**
 * Colores del cielo de un nivel (`'cueva'` o un nivel válido: `'dia'|'noche'` o entero 0..15): `{horizonte, cenit}` en RGB
 * 0..255. La cueva es plana; el resto se interpola entre noche y día con brillo de nivel. Cualquier otra entrada pasa por
 * `resolverNivel`: aviso (si hay `avisos`) y color de día.
 */
export function colorCielo(nivel, avisos) {
  const {dia, noche, cueva} = PERFIL_JUEGO.CIELO;
  if (nivel === 'cueva') return {horizonte: [...cueva.horizonte], cenit: [...cueva.cenit]};
  // 0 en nivel noche (o menos) y 1 en nivel 15: las capturas dan el color exacto de cada extremo
  const bN = brilloDeNivel(PERFIL_JUEGO.NIVELES.noche);
  const t = Math.max(0, (brilloDeNivel(resolverNivel(nivel, avisos)) - bN) / (1 - bN));
  const mezcla = (a, b) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
  return {horizonte: mezcla(noche.horizonte, dia.horizonte), cenit: mezcla(noche.cenit, dia.cenit)};
}

/** Supuesto textual del brillo de encantamiento animado (solo se vuelca a la traza si hay una cara encantada dibujada). */
export function describirGlint() {
  const G = PERFIL_JUEGO.GLINT;
  return `perfil juego: brillo de encantamiento animado: velocidad ${G.velocidad_u_s} u/s en el reloj de la línea de tiempo, escala ${G.escala}, alfa ${G.alfa}, tinte [${G.tinte.join(', ')}] (supuesto propio, no el del juego)`;
}

/**
 * Supuestos textuales del perfil (con sus constantes) para la traza. `dibuja` dice qué elementos se dibujan de verdad
 * (`cielo`, `suelo`, `niebla`, `mancha`, `glint`; por defecto todos menos el brillo animado, que solo se describe al dibujar una cara encantada) y solo se describe eso.
 */
export function describirPerfil(dibuja = {cielo: true, suelo: true, niebla: true, mancha: true}) {
  const P = PERFIL_JUEGO;
  const L = P.LUZ_ENTIDAD;
  const f = (v) => v.map((x) => Number(x.toFixed(4))).join(', ');
  const c = (v) => `[${v.join(', ')}]`;
  const lineas = [
    `perfil juego: luz de entidad con dos direcciones [${f(L.direcciones[0])}] y [${f(L.direcciones[1])}], brillo = min(1, ${L.ambiente} + ${L.difusa} × Σ max(0, n·l)) × brillo del nivel de luz; en los materiales emisivos el alfa de la textura es una máscara por píxel (255 = iluminado como el resto, menos = brilla sin luz del mundo)`,
    `perfil juego: brillo del nivel de luz b/(4-3b) con b = nivel/${NIVEL_MAX}, elevado con un mínimo de ${P.LUZ_MINIMA} y la opción Brillo ${P.BRILLO_OPCION} (b' = ${P.LUZ_MINIMA} + ${1 - P.LUZ_MINIMA}·b, luego mezcla de b' con 1-(1-b')^4), con tinte por canal que deja a nivel noche ${c(P.TINTE_NOCHE)} de la luz de día (R, G, B); la parte emisiva (alfa de la textura menor de 255) no se ve afectada; niveles dia ${P.NIVELES.dia}, noche ${P.NIVELES.noche}, cueva ${P.NIVELES.cueva} (supuesto propio)`,
  ];
  if (dibuja.cielo) {
    const C = P.CIELO;
    lineas.push(`perfil juego: cielo en degradado por filas de horizonte a cénit; día horizonte ${c(C.dia.horizonte)} cénit ${c(C.dia.cenit)}, noche horizonte ${c(C.noche.horizonte)} cénit ${c(C.noche.cenit)}, cueva plano ${c(C.cueva.horizonte)} (supuesto propio), interpolado con el brillo del nivel`);
  }
  if (dibuja.niebla) lineas.push(`perfil juego: niebla lineal de ${P.NIEBLA.inicio_radios} a ${P.NIEBLA.fin_radios} radios de la entidad, del color del horizonte (también sobre los materiales emisivos)`);
  if (dibuja.suelo) lineas.push(`perfil juego: suelo de ${P.SUELO.radios} radios, con la textura girada un múltiplo de 90° por bloque (hash de x, z) para romper la cuadrícula; el verde de llanura ${c(P.SUELO.verde_llanura)} es fijo y no es el del bioma; sin cliente vanilla el suelo es de color plano ${c(P.SUELO.plano)}`);
  if (dibuja.mancha) lineas.push(`perfil juego: la sombra bajo la entidad es una mancha redonda negra y suave (alfa ${P.MANCHA.alfa} × el brillo del nivel de luz en el centro, llena hasta el ${P.MANCHA.nucleo * 100} % del radio y a 0 en el borde) de radio ${P.MANCHA.huella} × la mitad de la menor dimensión horizontal de la entidad (mínimo ${P.MANCHA.minimo_radios} radios), no la sombra proyectada del juego`);
  if (dibuja.glint) lineas.push(describirGlint());
  lineas.push(`perfil juego: tamaño por defecto ${P.TAM_JUEGO} px`);
  const relevante = (g) => !ELEMENTO_DE[g] || dibuja[ELEMENTO_DE[g]];
  lineas.push(`perfil juego: calibrado con capturas (3 mobs): ${CALIBRADOS.filter(relevante).join(', ')}`);
  if (!CALIBRADO) lineas.push(`perfil juego: sin calibrar: ${SIN_CALIBRAR.filter(relevante).join(', ')} (valores clásicos de partida; los niveles con nombre son supuestos propios)`);
  return lineas;
}
