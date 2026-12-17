// Plantilla de escenario de animación. Cópiala sin el guion bajo inicial (`mi_escenario.mjs`) y ejecútala con
//   npm run animar -- mi_escenario [--mundo <dir>] [--pack <dir>]... [--salida <dir>]
// Solo datos: nada de imports ni lógica. Todos los campos de `animacion` salvo `criatura` y `hastaTick` son opcionales.
export default {
  nombre: 'plantilla',                 // letras, cifras, '_' y '-'; es la base del nombre de los PNG
  descripcion: 'Qué comprueba este escenario.',
  animacion: {
    criatura: {id: 'espacio:criatura', pack: undefined}, // id de la entidad o attachable; `pack` desambigua si hay varios
    vista: 'tercera',                  // 'tercera' | 'primera' (c.is_first_person, cámara) | 'mano' (cámara fija del brazo derecho, para attachables de primera persona)
    variante: 0,                       // q.variant
    // calidad: 'basica',              // 'basica' (por defecto) | 'juego' (luz de entidad, cielo, suelo, niebla y mancha; ver README, «Calidad juego»)
    // luz: 'dia',                     // solo con 'juego': 'dia' | 'noche' | 'cueva' | entero 0..15
    // fondo: 'cielo',                 // solo con 'juego': 'cielo' | 'transparente' | [r, g, b, a] (0..255)
    propiedades: {},                   // valores iniciales de propiedades: {'espacio:clave': valor}
    variables: {},                     // v.* iniciales: {nombre: valor}
    consultas: {},                     // queries fijas: {is_enchanted: 1, health: 5}; salen en `supuestos` de la traza
    supuestos: {},                     // golpe_ticks, latencia_propiedades_ms, fps (1-240), camara_rotacion [pitch, yaw], ...
    observar: [],                      // expresiones Molang muestreadas cada tick: ['v.fase']
    eventos: [                         // línea de eventos: {tick, tipo, ...}
      // {tick: 0, tipo: 'propiedad', clave: 'espacio:modo', valor: 1},
      // {tick: 10, tipo: 'golpe', duracion_ticks: 6},
      // {tick: 12, tipo: 'equipar', objeto: 'minecraft:stick'},
      // {tick: 14, tipo: 'sonido', id: 'espacio.golpe'},
      // {tick: 16, tipo: 'animacion', nombre: 'mover', blendOutTime: 0.2},
      // {tick: 18, tipo: 'variable', clave: 'v.x', valor: 1},
      // {tick: 20, tipo: 'camara', plano: 'cerca', duracion_ticks: 10},
    ],
    hastaTick: 40,                     // 1 a 12000 (20 ticks = 1 s)
    clientes: [{nombre: 'principal'}], // otros: {nombre, entra_tick, latencia_propiedades_ms}
    capturas: [{tick: 0}, {tick: 40}], // PNG: {tick | t_s, cliente?}; sin `cliente` se dibuja en todos
    fuentes: {},                       // {mundo: '<dir>', packs: ['<dir>']}; las opciones de la línea de órdenes mandan
    // Opcional: ejecuta los scripts de servidor reales de un addon (el BP debe traer JavaScript compilado) y mezcla lo que
    // hacen con `eventos`. Con `script`, `hastaTick` es opcional (vale `script.ticks`) y los clientes son los jugadores observados.
    // script: {
    //   origen: {pack: '<dir de un BP o RP>'},        // o {mundo: '<dir>', rp: '<nombre del RP>'} o {addon: '<id del registro>'}
    //   entrada: 'main.js',                           // opcional: módulo de entrada relativo a la raíz de scripts del BP
    //   mundo: {
    //     dimension: 'minecraft:overworld',           // opcional
    //     jugadores: [{id: 'j1', nombre: 'Ana', entra_tick: 0, posicion: [0, 64, 0], modo: 'survival', vida: 20, en_suelo: true, velocidad: [0, 0, 0], propiedades: {}}],
    //     entidades: [{id: 'mob', tipo: 'espacio:criatura', posicion: [3, 64, 0], rotacion: [0, 0], propiedades: {}, vida: 100, etiquetas: [], observada: true, aparece: false}],
    //     bloques: [{caja: [0, 63, 0, 8, 63, 8], id: 'minecraft:stone'}],
    //   },
    //   preparar: [{modulo: 'ruta/modulo.js', funcion: 'iniciar', args: [{$entidad: 'mob'}, {$jugador: 'j1'}]}], // tras startup y worldLoad
    //   acciones: [                                   // activan las suscripciones reales del pack
    //     {tick: 0, tipo: 'scriptevent', id: 'espacio:iniciar', mensaje: '', jugador: 'j1'},
    //     {tick: 5, tipo: 'herir', entidad: 'mob', danio: 10, atacante: {$jugador: 'j1'}},
    //     {tick: 40, tipo: 'matar', entidad: 'mob'},
    //     // 'aparecer' {entidad, carga?}, 'golpear' {jugador}, 'interactuar' {jugador, entidad | bloque},
    //     // 'usar_objeto' {jugador, objeto}, 'evento_entidad' {entidad, evento},
    //     // 'llamada' {modulo, funcion, args?, cada_tick?, hasta_tick?} (alternativa secundaria)
    //   ],
    //   ticks: 100,                                   // 1 a 12000
    //   observa: 'j1',                                // jugador o lista de jugadores que dibuja el motor (un cliente por cada uno)
    //   limite_ms: 20000,                             // tiempo límite del proceso hijo (100 a 120000)
    // },
  },
};
