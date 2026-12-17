// Escenario del coloso de Venue (ColossusExit.js sin modificar), compartido por la prueba de scripts reales y la de calidad juego.
// Nombra ids de addons reales: vive solo en pruebas condicionadas, nunca en `tools/simulador/`.
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const {rutaExterna} = await import(pathToFileURL(path.resolve('tools/simulador/rutas.mjs')).href);
export const VENUE_BP = rutaExterna('venue/addon/behavior_packs');

export const MOD = 'bedrock/ColossusExit.js';
export const SEGUIMIENTO = {kind: 'geode_colossus', duel: true, token: 'T1', dx: 0, dz: 1, phase: 'ending', due: 9e15, closing: false};
export const REVEAL = 'warland_venue:reveal';
export const RESET = 100; // fin de la secuencia en el servidor (5,0 s): llega después del corte de 4,15 s

export function escenarioColoso({latencia, manual, capturas, nombre}) {
  const llamada = (funcion, args, extra = {}) => ({tick: 0, tipo: 'llamada', modulo: MOD, funcion, args, ...extra});
  return {nombre, animacion: {
    criatura: {id: 'warland_meteor:geode_colossus'},
    supuestos: {latencia_propiedades_ms: latencia},
    // Línea a mano SOLO en el caso del espectador tardío: propiedad global (sin `para`) y la cámara que se le reenvía al entrar.
    eventos: manual ? [
      {tick: 0, tipo: 'propiedad', clave: REVEAL, valor: 2},
      {tick: 40, tipo: 'camara', plano: 'salida', para: ['tarde']},
      {tick: RESET, tipo: 'propiedad', clave: REVEAL, valor: 0},
    ] : [],
    observar: ['q.life_time'],
    ...(capturas ? {capturas} : {}),
    hastaTick: 140,
    script: {
      origen: {pack: VENUE_BP}, entrada: MOD,
      mundo: {
        jugadores: [
          {id: 'j1', nombre: 'Ana', posicion: [0, 64, 0]},
          {id: 'j2', nombre: 'Beto', posicion: [2, 64, 0], entra_tick: 8},   // dentro de los 16 ticks de reintento del script
          {id: 'tarde', nombre: 'Cris', posicion: [-2, 64, 0], entra_tick: 40}, // después: el script ya no lo invita
        ],
        entidades: [{id: 'c1', tipo: 'warland_meteor:geode_colossus', posicion: [0, 64, 10], observada: true}],
        bloques: [{caja: [-40, 63, -40, 40, 63, 40], id: 'minecraft:grass_block'}],
      },
      acciones: [
        llamada('registerColossusExits', [null]),
        llamada('beginColossusExit', [SEGUIMIENTO, {$entidad: 'c1'}]),
        llamada('tickColossusExit', [SEGUIMIENTO, {$entidad: 'c1'}], {cada_tick: true}),
        llamada('stopColossusExit', ['T1'], {tick: RESET}),
      ],
      ticks: 140, observa: ['j1', 'j2', 'tarde'], limite_ms: 60000,
    },
  }};
}
