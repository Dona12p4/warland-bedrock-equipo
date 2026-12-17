# Reproductor de animaciones, Plan 3 (integración con los scripts reales): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que un escenario de animación pueda ejecutar, sin modificarlos, los scripts de servidor reales de un addon sobre la API de Script simulada, convertir lo que esos scripts hacen (propiedades por jugador, sonidos, planos de cámara, `playAnimation`, temporizadores) en la línea de eventos del Plan 2 y reproducirlo en el cliente con latencia, para ver fuera del juego el desfase servidor/cliente de la salida del Coloso de Venue.

**Architecture:** La API simulada (`tools/simulador/mc/`, isomórfica) se amplía con entidades, dimensiones y jugadores con estado, y cada efecto observable deja una **marca** con el tick del servidor. Un corredor Node-side (en un proceso hijo por escenario, como el simulador de menús) carga el BP del addon con el gancho de `@minecraft/*`, dispara el escenario y devuelve las marcas en JSON. Un módulo isomórfico convierte las marcas en la línea de eventos por jugador observador (con un campo nuevo `para`), de modo que `simular` del Plan 2 aplica latencias sin cambios y las líneas escritas a mano siguen funcionando (un escenario puede mezclar ambas). El motor cliente gana la semántica de `playAnimation` de Bedrock.

**Tech Stack:** Node v26 (sin dependencias npm nuevas), ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-16-reproductor-animaciones-design.md` (secciones 1, 2, 6, 8D, 10, 11, 12, 17; el spec dice `warland_ui/`, la carpeta es la misma, ya renombrada `warland_api/`). Plan anterior (formato, contratos y lo que ya existe): `docs/superpowers/plans/2026-12-16-reproductor-p2-motor-dibujo.md`. Rutas relativas a `warland_api/`.

## Lo que ya existe y este plan reutiliza (leído del código)

- `mc/nucleo.js`: `sim` (reloj de ticks `sim.tick`/`sim.reloj`, `programar/cancelar`, `avanzar`, `registrar`, `alReiniciar`, `avisos`), `crearBus`. `mc/server.js`: `Player` (envuelto por `crearModuloSeguro`), `world`, `system` (`run`, `runTimeout`, `runInterval`, `clearRun`, `sendScriptEvent`, `afterEvents.scriptEventReceive`), `emitirScriptEvent`, `crearJugador`, `quitarJugador`. `mc/no_simulado.js`: toda API sin simular devuelve un Proxy que cuenta la llamada en `sim.avisos` y falla solo si se usa su valor.
- `node_registro.mjs` instala el gancho que redirige `@minecraft/server` y `@minecraft/server-ui` a `mc/`; `arranque.js` (`ejecutarEscenario`) carga los scripts de un addon con `entorno.importar(url)`; `headless.mjs` corre cada escenario de menús en un proceso hijo propio (el singleton `sim` y los módulos cacheados no se reejecutan en el mismo proceso).
- `packs/mundo.mjs`: `packsDelMundo(dirMundo)`, `packsDelRegistro()`, `bpDelPack(dirRp, uuidRp, {dirMundo})` (BP hermano de un RP por dependencia de manifiesto). `animacion/fuentes_criaturas.mjs`: `abrirFuentes`, `mundoPorDefecto`.
- Plan 2: `linea_tiempo.js` (`simular`, `registrarTipoEvento`, `validarEventos`, `ErrorEscenario`; eventos `propiedad`, `golpe`, `equipar`, `sonido`, `camara {plano, duracion_ticks?}`, `animacion {nombre, controlador?, blendOutTime?, stopExpression?}` por `entrada.animacionesExtra`, `variable`; clientes `{nombre, entra_tick, latencia_propiedades_ms}`; el cliente tardío recibe como estado vigente las propiedades anteriores a su entrada y pierde sonidos y planos anteriores), `escenario_animacion.mjs`, `ejecutar.mjs`, `cli.mjs`, `servicio.mjs`, `web/animaciones*.js`.
- **Cómo se dispara la lógica de mobs en los addons (solo lectura, leído en `<raíz externa>`)**: todos los BP traen JavaScript ya compilado (entrada `scripts/main.js`, módulos ES), así que se importan tal cual. **No se disparan por funciones exportadas, sino por suscripciones a eventos** de `@minecraft/server`: `world.afterEvents/beforeEvents` `entitySpawn`, `entityLoad`, `entityHurt`, `entityDie`, `entityRemove`, `dataDrivenEntityTrigger`, `playerSwingStart`, `playerInteractWithBlock/Entity`, `itemUse`, `playerSpawn`, `worldLoad`; `system.beforeEvents.startup`, `system.afterEvents.scriptEventReceive`, y bucles `runInterval`. Los efectos salen sobre todo por `entity.triggerEvent(nombre)` (eventos del JSON de entidad del BP, que hacen `set_property` o añaden y quitan grupos de componentes), `entity.setProperty` y cadenas `runCommand("playanimation|playsound|camera|event|scriptevent …")`, además de las llamadas de API directas. El caso de Venue: `ColossusExit` (80 ticks, reinvita cada 2 ticks hasta el tick 16) exporta `registerColossusExits`, `beginColossusExit(t, mob)` y `tickColossusExit(t, mob)`, pero quien los llama es el módulo de colosos del propio addon desde un `runInterval` cada 2 ticks cuando termina el combate (`beginEnd`), y ese módulo arranca un coloso con un `scriptevent` enviado por un jugador operador. El camino real es, por tanto, un `scriptevent` más daño hasta matar al mob; la aceptación de Venue lo intenta primero (Task 14) y solo usa la llamada directa a las funciones exportadas como alternativa documentada.
- **APIs de `@minecraft/server` que esos scripts tocan y que el simulador no tiene** (se añaden en las Tasks 1 a 6, de forma genérica): `Entity` y `Dimension` reales (`world.getEntity`, `dimension.id/getPlayers({location, maxDistance})/isChunkLoaded/getBlock(...).isAir/getBlockFromRay/spawnParticle/runCommand`), estado del jugador (`location`, `getHeadLocation`, `getVelocity`, `getGameMode`, banderas de movimiento, `getComponent('minecraft:health'|'minecraft:riding')`, `inputPermissions`, `inputInfo`), efectos con marca (`setPropertyOverrideForEntity`, `removePropertyOverrideForEntity`, `playSound`, `camera.setCamera/clear/fade`, `playAnimation`), `Entity.triggerEvent/getProperty/setProperty/clearVelocity/setRotation/runCommand`, enumeraciones (`EasingType`, `InputButton`, `ButtonState`, `InputPermissionCategory`, `EntitySwingSource`), los eventos de mundo que el corredor emite (Task 6) y un `Date.now()` determinista. Lo que siga faltando queda como "no simulado" con aviso en la traza; la Task 8 (inventario de humo sobre todos los BP del servidor de pruebas) lista qué falta por paquete y la Task 14 comprueba los casos de aceptación; si falta algo allí, se añade genéricamente y se anota en `DIFERENCIAS.md`.

## Global Constraints

- Node v26, **sin dependencias npm nuevas**; memoria **muy por debajo de 1 GB** (máquina de 8 GB): el script corre en un proceso hijo propio y termina; marcas con tope (`MAX_MARCAS` 20 000).
- **Isomórfico**: `animacion/*.js` y `dibujo/*.js` sin imports de `node:*` (la conversión de marcas a eventos y la semántica de `playAnimation` corren también en el navegador); la ejecución de scripts es solo Node (`*.mjs`).
- Seguridad del servidor: solo `127.0.0.1`, `Host`/`Origin` comprobados, sin recorrido de rutas (los módulos de un `llamar` se resuelven siempre bajo la raíz de scripts del BP elegido; nunca se une texto del cliente a una ruta), `Cache-Control: no-store`.
- Sin rutas absolutas ni nombres personales en la salida, en la traza, en los avisos ni en los documentos (`sinRutas(..., {generico: true})`).
- **Determinista**: mismo escenario y mismos supuestos, misma traza byte a byte (reloj de pared y `Math.random` del script derivados de `semilla_random`; sin `Date.now()` real durante la ejecución del script).
- "Aproximación silenciosa" es fallo: toda API sin simular, marca no convertible o supuesto aparece como aviso o supuesto en la traza y en la página.
- Valores por defecto de los supuestos del Plan 2 (golpe 6 ticks, latencia de propiedades 100 ms, 60 fps, etc.) no cambian.
- **Solo lectura** sobre `<raíz externa>` (Venue, Experiencias, packs del equipo, servidor de pruebas). Ningún contenido de Venue ni de Mojang entra en el repositorio: fixtures hechos a mano en directorios temporales; el escenario de aceptación con el addon real se construye dentro de la prueba condicionada y nombra ids reales solo ahí.
- **Intérprete acotado**: los eventos del JSON de entidad y los comandos de `runCommand` se interpretan con un subconjunto fijo y con topes (profundidad de `trigger` 8, comando de ≤ 512 caracteres y ≤ 32 argumentos); todo lo demás deja una marca `comando_no_simulado` o un aviso, nunca se ignora en silencio. `mc/` puede importar `animacion/molang.js` (ambos isomórficos) para evaluar los valores Molang de `set_property`.
- **Genérico**: nada de `tools/simulador/{mc,animacion,dibujo,web}` ni de los `.mjs` nuevos nombra Venue, Experiencias ni sus ids.
- Pruebas: `tests/sim_*.test.js`, `node:test`, desde `warland_api/`, con `await import(pathToFileURL(path.resolve('tools/…')).href)`; todo lo que ejecuta un script corre en un proceso hijo. Lo condicionado se omite con `console.warn('AVISO: …')` visible sin `WARLAND_EXTERNAL_ROOT`.
- Prosa y commits en español. Cada commit termina con el trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (segundo `-m`). `npm test` en verde al final de cada tarea. README (incluida "Para agentes") y `DIFERENCIAS.md` se actualizan en la tarea que cambia el comportamiento.

## Review Focus

1. **El script falla o no existe**: BP sin JavaScript compilado (solo `.ts`), `import` de un módulo `@minecraft/*` que el simulador no resuelve, excepción en tiempo de carga o dentro de un callback, `llamar` a una función inexistente: la traza trae `errores` con el motivo (sin rutas absolutas), el CLI sale con 2, nunca un cuelgue ni un "todo bien" mudo (Tasks 7 y 12).
2. **Script que no termina o inunda**: bucle síncrono infinito, `runInterval` cada tick durante 12 000 ticks, miles de `playSound`: el hijo muere por tiempo (`limite_ms`) con error claro y las marcas se recortan en `MAX_MARCAS` con aviso (Task 7).
3. **Marcas con destinatario raro**: efecto sobre una entidad que no es la observada, `playAnimation` con `players` vacío o con un jugador desconocido, jugador observado que sale del mundo o que aún no ha entrado, sonido de dimensión con jugadores de otra dimensión: se descartan o se reparten con motivo en la lista de marcas, nunca en silencio (Task 9).
4. **Acción o llamada torcida**: acción sobre una entidad inexistente, `herir` con daño negativo o NaN, `llamada` con `modulo` absoluto o con `..`, referencia `$entidad`/`$jugador` inexistente, argumentos no JSON, `hasta_tick` menor que el tick de inicio: error de escenario con código 1 y nada importado fuera del BP (Tasks 7 y 12).
5. **Eventos del BP y comandos torcidos**: evento de entidad inexistente, `trigger` en ciclo (A→B→A), `randomize` sin pesos, `filters` no soportados, comando con comillas sin cerrar, selector `@e[...]` no soportado, comando de 10 000 caracteres, `playanimation` sin animación: nunca excepción del runner; marca `comando_no_simulado` o aviso, tope de profundidad y resultado `{successCount: 0}` (Tasks 4 y 5).
6. **Regresión y mezcla**: un escenario sin bloque `script` da la misma traza que en el Plan 2; uno con `script` y `eventos` a mano mezcla las dos listas con orden estable (a igual tick, primero la mano) y marca cada evento con `origen` (Tasks 9 y 12).

---

## Contratos compartidos (los fijan las Tasks 1, 7 y 9; las dos pistas los usan sin esperar)

- **`Marca`** (JSON puro; la produce `mc/` y la consume la conversión): `{tick: number /*entero ≥ 0, sim.reloj del servidor*/, orden: number /*correlativo, desempata a igual tick*/, tipo, ...campos}`. Tipos:
  - `propiedad_override {jugador, entidad, clave, valor}` y `propiedad_override_quitar {jugador, entidad, clave}` (`setPropertyOverrideForEntity` / `removePropertyOverrideForEntity`; solo lo ve ese jugador).
  - `propiedad {entidad, clave, valor}` (`entity.setProperty`; lo ven todos).
  - `sonido {jugador?, dimension?, id, volumen?, tono?, repeticiones?, ubicacion?}` (`player.playSound` lleva `jugador`; `dimension.playSound` lleva `dimension`).
  - `camara {jugador, accion: 'set'|'clear'|'fade', preset?, ubicacion?, mira_a?, ease_ticks?, detalle?}`.
  - `animacion {entidad, nombre, controlador?, nextState?, blendOutTime?, stopExpression?, jugadores?: string[]}` (`entity.playAnimation`; `jugadores` ausente = todos).
  - `temporizador {accion: 'programar'|'repetir'|'cancelar'|'ejecutar', handle, ticks?}`, `scriptevent {id, mensaje}`, `particula {dimension, id, ubicacion}`, `jugador {accion: 'entra'|'sale', jugador}`, `aviso {api, texto}`.
  - `evento {entidad, evento, origen: 'api'|'comando'|'bp'}` (cada `triggerEvent` interpretado), `grupo_componentes {entidad, accion: 'añadir'|'quitar', grupos: string[], evento}`, `etiqueta {entidad, accion: 'añadir'|'quitar', nombre}`, `comando_no_simulado {comando /*recortado a 120*/, motivo}`. Las marcas nacidas de un evento del BP o de un comando llevan `via: 'evento_bp'|'comando'` y, para `propiedad`, el nombre del `evento` que las causó.
- **`ResultadoScript`**: `{ticks: number, marcas: Marca[], jugadores: {id, nombre, entra_tick}[], entidadObservada: string, avisos: string[], errores: string[], recortado: boolean}`.
- **Bloque `script` del escenario** (dentro de `animacion`, solo datos): `{origen: {pack: string} | {mundo: string, rp: string} | {addon: string}, entrada?: string, mundo: {dimension?: string, jugadores: {id, nombre?, entra_tick?: number, posicion: [x,y,z], modo?: string, vida?: number, en_suelo?: boolean, velocidad?: [x,y,z], propiedades?: object}[], entidades: {id, tipo, posicion: [x,y,z], rotacion?: [x,y], propiedades?: object, vida?: number, etiquetas?: string[], observada?: boolean, aparece?: boolean /*true: no existe hasta su acción `aparecer`*/}[], bloques?: {caja: [x0,y0,z0,x1,y1,z1], id: string}[]}, preparar?: Llamada[], acciones: Accion[], ticks: number, observa: string | string[], limite_ms?: number}`. Al cargar el BP el corredor dispara siempre `system.beforeEvents.startup` y `world.afterEvents.worldLoad` (como el juego), y luego ejecuta las **acciones del escenario**, que activan las suscripciones reales del pack: `Accion = {tick, tipo: 'aparecer', entidad, carga?: boolean} /*entitySpawn, y entityLoad si carga*/ | {tick, tipo: 'herir', entidad, danio: number, causa?: string, atacante?: Ref} /*beforeEvents.entityHurt (cancelable) y, si no se cancela, baja la vida y afterEvents.entityHurt*/ | {tick, tipo: 'matar', entidad, causa?: string, atacante?: Ref} /*entityDie y luego entityRemove*/ | {tick, tipo: 'golpear', jugador} /*playerSwingStart*/ | {tick, tipo: 'interactuar', jugador, entidad?: string, bloque?: {id, posicion}} /*playerInteractWithEntity/Block*/ | {tick, tipo: 'usar_objeto', jugador, objeto: string} /*itemUse*/ | {tick, tipo: 'evento_entidad', entidad, evento} /*entity.triggerEvent, con la interpretación del JSON del BP (Task 4)*/ | {tick, tipo: 'scriptevent', id, mensaje?, jugador?: string, entidad?: string} /*con sourceEntity*/ | {tick, tipo: 'llamada', ...Llamada, cada_tick?: boolean, hasta_tick?: number} /*alternativa secundaria*/`, con `Ref = {"$entidad": id} | {"$jugador": id}` y `Llamada = {modulo: string /*relativo a la raíz de scripts del BP*/, funcion: string, args?: unknown[] /*JSON; las `Ref` se sustituyen por los objetos simulados*/}`. Exactamente una entidad lleva `observada: true` (o, si hay una sola, es esa): es la criatura que dibuja el motor.
- **Evento con destinatario** (Plan 2 + este plan): campo opcional `para: string[]` (nombres de clientes); sin él, llega a todos. Los eventos creados desde marcas llevan `origen: 'script'` y `marca: <orden>`.
- **Evento `camara` ampliado**: `{plano: string /*preset o 'clear'|'fade'*/, accion?, ubicacion?, mira_a?, ease_ticks?, duracion_ticks?}`. **Evento `animacion` ampliado**: añade `nextState?`.

## Pistas paralelas (dos worktrees; el controlador lanza dos implementadores)

| Pista | Tareas | Archivos que toca (sin solaparse con la otra) |
|---|---|---|
| **A: API simulada y corredor (servidor)** | 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 | `tools/simulador/mc/*.js`, `tools/simulador/animacion/{bloque_script,resolver_scripts,corredor_scripts,script_hijo}.mjs`, `tests/sim_script_{marcas,mundo,efectos,eventos_bp,comandos,acciones,corredor,humo}.test.js`, `tests/helpers/bp_prueba.mjs` |
| **B: cliente y conversión** | 9 → 10 → 11 | `tools/simulador/animacion/{marcas_a_eventos,linea_tiempo,entidad,controlador,supuestos}.js`, `tools/simulador/dibujo/*.js`, `tests/sim_anim_{marcas_eventos,play_animation}.test.js`, `tests/sim_dib_mano.test.js` |

- Las pistas solo se hablan por el contrato **`Marca`** y el bloque **`script`**: B prueba con marcas escritas a mano, A prueba con BP de juguete que producen marcas. Ninguna importa nada de la otra.
- **Punto de fusión** (tras acabar A y B): `git merge` de las dos ramas; los únicos archivos tocados por ambas son `tools/simulador/README.md` y `tools/simulador/DIFERENCIAS.md` (cada pista añade sus secciones: A "API de Script para animaciones", B "Conversión de marcas, `playAnimation` y vista de mano"; si hay conflicto se conservan las dos). `npm test` en verde antes de seguir.
- **Equilibrio**: la pista A es más larga (8 tareas) que la B (3); la B puede acabar antes y quedar a disposición del controlador para revisar. La Task 8 (humo) solo necesita la pista A y puede correr en cuanto acabe la Task 7, antes de la fusión.
- **Secuencial tras la fusión**: Task 12 (integración en escenario, `ejecutar` y CLI) → Task 13 (servidor y pestaña) → Task 14 (aceptación condicionada y documentación final).

## Estructura de archivos

| Archivo | Responsabilidad |
|---|---|
| `mc/marcas.js` (nuevo, A) | Registro de marcas con tick, reloj de pared y `Math.random` deterministas, avisos de lo no simulado. |
| `mc/mundo.js` (nuevo, A) | `Entity`, `Dimension`, `Block`, estado de jugadores, enumeraciones y eventos de mundo emitibles. |
| `mc/eventos_bp.js` (nuevo, A) | Interpretación genérica de los eventos del JSON de entidad del BP (`set_property`, `sequence`, `randomize`, grupos de componentes, `trigger`). |
| `mc/comandos.js` (nuevo, A) | Subconjunto acotado de `runCommand`/`runCommandAsync` convertido en las mismas marcas. |
| `mc/acciones.js` (nuevo, A) | Emisión de los eventos de mundo reales (spawn, hurt, die, swing, interact, itemUse, worldLoad…) desde las acciones del escenario. |
| `mc/server.js`, `mc/nucleo.js` (modifican, A) | Conexión de lo anterior a `world`, `system`, `Player`; `sim.marcas`. |
| `animacion/bloque_script.mjs` (nuevo, A) | Validación del bloque `script` y sustitución de referencias en argumentos. |
| `animacion/resolver_scripts.mjs` (nuevo, A) | Del `origen` al directorio de scripts del BP y su módulo de entrada. |
| `animacion/corredor_scripts.mjs`, `animacion/script_hijo.mjs` (nuevos, A) | Proceso hijo que carga el BP, dispara y devuelve el `ResultadoScript`; lado padre con tiempo límite. |
| `animacion/marcas_a_eventos.js` (nuevo, B) | Marcas → línea de eventos por jugador observador, con lista de marcas anotada. |
| `animacion/linea_tiempo.js`, `entidad.js`, `controlador.js` (modifican, B) | `para`, cámara ampliada, semántica de `playAnimation` en el cliente. |
| `dibujo/escena.js`, `dibujo/rasterizador.js` (modifican, B) | Vista "mano": cámara fija relativa al brazo derecho del rig vanilla. |
| `animacion/escenario_animacion.mjs`, `ejecutar.mjs`, `cli.mjs`, `servicio.mjs`, `servidor.mjs`, `web/animaciones*.js` (modifican, tras la fusión) | Integración, `--escenario <archivo>`, lista de marcas y pista de cámara en la página. |

---

### Task 1: Marcas con tick, reloj y azar deterministas, y avisos de lo no simulado (pista A)

**Files:**
- Create: `tools/simulador/mc/marcas.js`, `tests/helpers/bp_prueba.mjs`
- Modify: `tools/simulador/mc/nucleo.js` (`sim.marcas`, limpieza en `reiniciar`)
- Test: `tests/sim_script_marcas.test.js`

**Interfaces:**
- Consumes: `sim` (`reloj`, `registrar`, `avisos`, `alReiniciar`).
- Produces (`mc/marcas.js`):
  - `MAX_MARCAS = 20000`.
  - `registrarMarca(tipo: string, datos?: object): Marca | undefined`: añade `{tick: sim.reloj, orden, tipo, ...datos}` a `sim.marcas` y llama a `sim.registrar('marca', …)` (el panel del simulador de menús las ve); superado el tope no añade, pone `sim.marcasRecortadas = true` y registra un único `aviso` `marcas recortadas en MAX_MARCAS`.
  - `instalarRelojDeterminista({semilla = 1, baseMs = 1_700_000_000_000}): () => void`: sustituye `Date.now` por `baseMs + sim.reloj * 50` y `Math.random` por el xorshift32 sembrado (mismo algoritmo que `crearAleatorio` de `animacion/molang.js`, copiado aquí porque `mc/` no depende de `animacion/`), y devuelve la función que restaura ambos.
  - `avisosNoSimulado(): string[]`: de `sim.avisos` a textos `no simulado: <api> (×<cuenta>, en <archivo:línea>)` ordenados por cuenta descendente y luego alfabéticamente, sin rutas absolutas.
  - `resultadoParcial(): {marcas: Marca[], avisos: string[], recortado: boolean}`.
- Produces (`tests/helpers/bp_prueba.mjs`): `crearBpPrueba(archivos: {[rutaRelativa: string]: string}, {manifiesto?: boolean}): {dir: string, scripts: string, limpiar(): void}` (un BP de juguete en un directorio temporal con `manifest.json` de módulo `script` y `scripts/main.js`; el contenido lo escribe cada prueba), para que todas las pruebas de la pista construyan sus scripts igual.

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) `registrarMarca('sonido', {id: 'x'})` tras `sim.avanzar(3)` da `tick: 3`, `orden` creciente y aparece en `sim.log` con `tipo: 'marca'`; dos marcas del mismo tick conservan el orden de llamada; `sim.reiniciar()` vacía `sim.marcas` y reinicia `orden`. (b) Con 20 001 llamadas, `sim.marcas.length === 20000`, `recortado === true` y hay un solo aviso. (c) Con el reloj instalado, `Date.now()` vale `1_700_000_000_000` en el tick 0 y `1_700_000_000_000 + 50 * 4` tras `sim.avanzar(4)`; dos instalaciones con la misma semilla dan la misma secuencia de `Math.random()` (en [0,1)); la función devuelta restaura `Date.now` y `Math.random` originales. (d) `crearNoSimulado('server.X')` usado una vez produce el texto `no simulado: server.X (×1…)` sin ninguna ruta que empiece por `/`.
- [ ] **Step 2:** `node --test tests/sim_script_marcas.test.js` → FAIL (módulo inexistente).
- [ ] **Step 3: Implementar** `mc/marcas.js`, `sim.marcas`/`sim.marcasRecortadas` en `nucleo.js` (se vacían en `reiniciar`) y el helper de BP de juguete.
- [ ] **Step 4:** el mismo comando → PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: sección "API de Script para animaciones" (marcas, tope, reloj de pared `Date.now` determinista = `base + tick × 50 ms`, `Math.random` sembrado; todo se declara como supuesto en la traza). `git commit -m "API de Script: marcas con tick, reloj y azar deterministas" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 2: Mundo simulado: entidades, dimensiones, estado de jugadores y enumeraciones (pista A)

**Files:**
- Create: `tools/simulador/mc/mundo.js`
- Modify: `tools/simulador/mc/server.js` (usa `mundo.js`; amplía `Player`, `world`, `EMITIDOS`)
- Test: `tests/sim_script_mundo.test.js`

**Interfaces:**
- Consumes: Task 1 (`registrarMarca` para `spawnParticle`), `crearModuloSeguro`, `sim`.
- Produces:
  - `crearEntidad({id, tipo, posicion, rotacion = [0,0], propiedades = {}, dimension?}): Entity` y `crearDimension(id, {bloques = [], chunksCargados = true}): Dimension` (en `mundo.js`; `server.js` los reexporta junto con las clases `Entity`, `Dimension`, `Block`).
  - `Entity`: `id`, `typeId`, `isValid`, `dimension`, `location` (copia), `getRotation()`, `setRotation({x,y})`, `getVelocity()`, `clearVelocity()`, `getProperty(clave)`, `setProperty(clave, valor)` (esta última deja la marca de la Task 3), `getDynamicProperty/setDynamicProperty`, `hasTag/getTags`, `triggerEvent(id)` (aquí solo emite `world.afterEvents.dataDrivenEntityTrigger` con `{entity, eventId}`; la Task 4 le añade la interpretación del JSON de entidad del BP), `remove()`.
  - `Dimension`: `id`, `getPlayers({location?, maxDistance?, ...})`, `getEntities({type?, location?, maxDistance?})`, `isChunkLoaded(pos)` (true salvo `chunksCargados: false`), `getBlock(pos)` (`Block` con `isAir`, `typeId`, `x/y/z`; aire salvo dentro de una caja de `bloques`), `getBlockFromRay(origen, direccion, {maxDistance, ...})` (primer bloque sólido por muestreo de DDA; `undefined` si no hay; devuelve `{block, face, faceLocation}`), `spawnParticle(id, pos)` → marca `particula` (la marca la pone la Task 3 vía el mismo registro; aquí solo se declara el método).
  - `Player` ampliado con el estado del bloque `script.mundo.jugadores[]`: `location`, `getHeadLocation()` (`location.y + 1.62`), `getVelocity()`, `getGameMode()` (`'Survival'` por defecto), `isOnGround` (true), `isSneaking/isSprinting/isSwimming/isGliding/isFlying` (false), `getComponent('minecraft:health')` → `{currentValue: vida ?? 20}`, `getComponent('minecraft:riding')` → `undefined`, `inputPermissions {setPermissionCategory, isPermissionCategoryEnabled}` (todo habilitado salvo lo que el script cierre), `inputInfo.getButtonState(boton)` → `ButtonState.Released`, `getViewDirection()`, `runCommand()` → aviso `no simulado` y `{successCount: 0}`. `instanceof Player` es verdadero para los jugadores simulados.
  - Enumeraciones exportadas con los valores de las definiciones de tipos de `@minecraft/server` 2.12.0 del proyecto (si no están en `node_modules`, los de la documentación pública, anotado en `DIFERENCIAS.md`): `EasingType`, `InputButton`, `ButtonState`, `InputPermissionCategory`, `EntitySwingSource`.
  - `world.getEntity(id)`, `world.getAllPlayers()` (ya existe), `world.afterEvents.{playerSpawn, playerLeave, dataDrivenEntityTrigger}` como emitidos (`EMITIDOS`); `emitirEventoMundo(nombre, payload)` para el corredor; `registrarMundo(estado: {dimension, jugadores, entidades, bloques}): {jugadores: Map, entidades: Map}` crea todo desde el bloque `script.mundo` (un jugador con `entra_tick > 0` se crea al llegar ese tick y emite `playerSpawn`, y se anota con marca `jugador {accion: 'entra'}`).

- [ ] **Step 1: Escribir las pruebas (fallan).** Con un `registrarMundo` de juguete: `world.getEntity('e1').location` es la dada y `typeId` el tipo; `dimension.getPlayers({location: [0,0,0], maxDistance: 10})` incluye al jugador a 9 y excluye al de 11; `getBlock` dentro de una caja `{caja: [0,0,0,2,2,2], id: 'x:piedra'}` tiene `isAir === false` y fuera `true`; `getBlockFromRay({x:-5,y:1,z:1}, {x:1,y:0,z:0}, {maxDistance: 10})` devuelve el bloque de la caja y con una caja a distancia 11 devuelve `undefined`; `isChunkLoaded` con `chunksCargados: false` es `false`; el jugador del mundo cumple `p instanceof Player`, `p.getComponent('minecraft:health').currentValue === 20`, `p.getGameMode() === 'Survival'`; un jugador con `entra_tick: 5` no está en `world.getAllPlayers()` en el tick 4, sí en el 5, y `playerSpawn` se emitió una vez; `e.triggerEvent('x')` llega a un suscriptor de `dataDrivenEntityTrigger`; `EasingType.Linear` y `InputPermissionCategory.Camera` existen; una API que `ColossusExit` no usa y no existe (`world.getMoonPhase()`) sigue siendo "no simulado" con aviso, no `undefined`.
- [ ] **Step 2:** `node --test tests/sim_script_mundo.test.js` → FAIL.
- [ ] **Step 3: Implementar** `mundo.js` y los cambios de `server.js`: entidades y dimensiones como clases normales (no envueltas salvo `crearModuloSeguro` para que lo no definido avise), `getBlockFromRay` por muestreo de pasos de 0,1 sobre las cajas.
- [ ] **Step 4:** PASS; `npm test` verde (las pruebas de `server.js` y de formularios no deben cambiar).
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: lista de APIs añadidas y de las que siguen sin simular, suposiciones del mundo (aire por defecto, chunks cargados, `getBlockFromRay` aproximado). `git commit -m "API de Script: entidades, dimensiones, estado de jugadores y enumeraciones" …`.

---

### Task 3: Efectos con marca: override de propiedades, sonido, cámara, `playAnimation`, temporizadores y `scriptevent` (pista A)

**Files:**
- Modify: `tools/simulador/mc/server.js`, `tools/simulador/mc/mundo.js`
- Test: `tests/sim_script_efectos.test.js`

**Interfaces:**
- Consumes: Tasks 1 y 2 (`registrarMarca`, `Entity`, `Dimension`, `Player`).
- Produces (cada llamada deja la marca del contrato y mantiene el estado coherente):
  - `Player.setPropertyOverrideForEntity(entidad, clave, valor)` → `propiedad_override`; `Player.removePropertyOverrideForEntity(entidad, clave)` → `propiedad_override_quitar`. Sin `entidad` válida lanza el mismo `Error` que el juego ("entity is not valid").
  - `Entity.setProperty(clave, valor)` → `propiedad` (y `getProperty` lo devuelve).
  - `Player.playSound(id, opciones?)` → `sonido {jugador, id, volumen, tono, repeticiones}` y devuelve `undefined` (como la API real); `Dimension.playSound(id, ubicacion, opciones?)` → `sonido {dimension, id, ubicacion, ...}`; `Player.stopMusic`/`Player.queueMusic` etc. siguen "no simulado".
  - `Player.camera.setCamera(preset, opciones?)` → `camara {accion: 'set', preset, ubicacion, mira_a, ease_ticks}` (`ease_ticks = easeOptions.easeTime * 20`; `ubicacion`/`mira_a` desde `location`/`facingLocation`; el resto va a `detalle` JSON); `camera.clear()` → `{accion: 'clear'}`; `camera.fade(opciones)` → `{accion: 'fade', detalle}`; `camera.setFov`, `attachToEntity` y demás → "no simulado" con aviso.
  - `Entity.playAnimation(nombre, opciones?)` → `animacion {entidad, nombre, controlador, nextState, blendOutTime, stopExpression, jugadores}` (`opciones.players` se convierte a ids; lista vacía se conserva vacía).
  - `system.runTimeout/runInterval/run/clearRun` dejan `temporizador {accion: 'programar'|'repetir'|'cancelar', handle, ticks}` al programar o cancelar, y `temporizador {accion: 'ejecutar', handle}` cada vez que dispara (se envuelve el callback dentro de `sim.programar`); `system.sendScriptEvent` y `emitirScriptEvent` dejan `scriptevent`; `dimension.spawnParticle` → `particula`.
  - `quitarJugador` deja `jugador {accion: 'sale'}`.

- [ ] **Step 1: Escribir las pruebas (fallan).** Un script de juguete (función de la propia prueba, sin BP) ejecuta en el tick 0 `p.setPropertyOverrideForEntity(e, 'x:p', 2)`, `p.camera.setCamera('minecraft:free', {location: {x:1,y:2,z:3}, facingLocation: {x:0,y:0,z:0}, easeOptions: {easeTime: 0.1, easeType: EasingType.Linear}})`, `system.run(() => p.playSound('s.id', {volume: 0.88}))` y avanza 3 ticks. Aserciones: `sim.marcas` contiene, en este orden de `orden`, la marca `propiedad_override {jugador: p.id, entidad: e.id, clave: 'x:p', valor: 2, tick: 0}`, la `camara {accion: 'set', preset: 'minecraft:free', ease_ticks: 2, tick: 0}`, la de `temporizador programar` (tick 0), la `temporizador ejecutar` y la `sonido {id: 's.id', volumen: 0.88, tick: 1}` (el `system.run` se ejecuta un tick después). `p.playSound(...)` devuelve `undefined`. `camera.clear()` → `{accion: 'clear'}`. `entity.playAnimation('a', {controller: 'c', nextState: 's', blendOutTime: 0.2, stopExpression: 'q.x', players: [p]})` → marca con `jugadores: [p.id]`; sin `players` → `jugadores` ausente. `removePropertyOverrideForEntity` con entidad inválida lanza `Error`. `system.runInterval` cada 2 ticks durante 6 ticks deja 3 marcas `ejecutar`; `clearRun` deja `cancelar`. Una API de cámara no simulada (`camera.setFov`) usada sin consumir su valor no rompe y aparece en `avisosNoSimulado()`.
- [ ] **Step 2:** `node --test tests/sim_script_efectos.test.js` → FAIL.
- [ ] **Step 3: Implementar** los métodos con `registrarMarca`; `ease_ticks` a partir de segundos; los argumentos de opciones se copian como JSON (se quitan funciones y objetos simulados, sustituyendo jugadores por su id).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: tabla "API → marca" (qué se registra, qué se aproxima: `Dimension.playSound` sin atenuación por distancia, la cámara no se mueve de verdad, `playSound` devuelve `undefined` como el juego). `git commit -m "API de Script: efectos con marca de tick (propiedades por jugador, sonido, cámara, playAnimation, temporizadores)" …`.

---

### Task 4: Eventos del JSON de entidad del BP y `triggerEvent` (pista A)

Los mobs del equipo cambian de estado casi siempre con `entity.triggerEvent('x:evento')`, cuyo efecto vive en el JSON de entidad del BP (`events`), no en el script.

**Files:**
- Create: `tools/simulador/mc/eventos_bp.js`
- Modify: `tools/simulador/mc/mundo.js` (`Entity.triggerEvent` usa las definiciones), `tools/simulador/mc/server.js`
- Test: `tests/sim_script_eventos_bp.test.js`

**Interfaces:**
- Consumes: Tasks 1 a 3 (`registrarMarca`, `Entity`), `compilarMolang`/`evaluar`/`crearAleatorio` de `animacion/molang.js` (isomórfico, Plan 2), `parsearJsonBedrock` (`packs/json_bedrock.js`).
- Produces:
  - `indexarEntidadesBp(documentos: {nombre: string, json: object}[], avisos): Map<string /*identifier*/, DefEntidadBp>` con `DefEntidadBp = {id, propiedades: {[clave]: {tipo, defecto}}, gruposIniciales: string[], eventos: {[nombre]: object}}`; la capa Node (Task 7) lee `entities/*.json` del BP y le pasa los documentos (el resto de `mc/` no toca disco).
  - `ejecutarEventoBp(entidad: Entity, nombre: string, ctx: {def, avisos, semilla, profundidad = 0}): void`: interpreta el evento del JSON y aplica: `set_property` (valor numérico, booleano, texto o **Molang** evaluado con `q.property('x:p')` leído de la entidad) → `entity.setProperty` con marca `propiedad` (`via: 'evento_bp'`, `evento`); `add`/`remove.component_groups` → marca `grupo_componentes` y estado de grupos de la entidad; `sequence` (entradas en orden, cada una con sus propios campos); `randomize` (elección ponderada con el azar sembrado de `semilla_random`); `trigger` (otro evento, hasta `profundidad` 8); `queue_command`/`run_command` con `command: string[]` → `Entity.runCommand` (Task 5). Todo lo demás (`filters` incluido, que se evalúa como cierto) → aviso `evento <nombre>: campo no soportado <campo>` una sola vez.
  - `Entity.triggerEvent(nombre)`: deja la marca `evento {origen: 'api'}`, ejecuta `ejecutarEventoBp` si la entidad tiene definición (si no, aviso `entidad sin definición de BP: <tipo>`) y **después** emite `world.afterEvents.dataDrivenEntityTrigger` con `{entity, eventId, modifiers: []}`. Un evento inexistente lanza el mismo tipo de `Error` que el juego ("event not found") y deja una marca `aviso`.
  - Las propiedades de la entidad se inicializan con `description.properties` de su definición (valor `default`, o el primero de `values`/`range` mínimo) y las del escenario las sobrescriben.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con definiciones escritas a mano en la prueba (sin contenido de terceros): (a) evento `x:a` con `set_property: {'x:p': 2}` → la propiedad vale 2, marca `propiedad {clave: 'x:p', valor: 2, via: 'evento_bp', evento: 'x:a'}` en el tick actual y el suscriptor de `dataDrivenEntityTrigger` recibe `eventId: 'x:a'` después de la marca. (b) `set_property: {'x:q': 'q.property(\'x:p\') + 1'}` (propiedad `int`) → 3. (c) `add: {component_groups: ['g1']}` y `remove: {component_groups: ['g0']}` → dos marcas `grupo_componentes` y el estado de grupos cambia. (d) `sequence: [{set_property…}, {trigger: 'x:b'}]` ejecuta en orden y encadena; `trigger` en ciclo A→B→A se corta a profundidad 8 con un aviso (Review Focus 5) y sin excepción. (e) `randomize` con pesos 1 y 3 y la misma semilla da el mismo reparto en dos ejecuciones y las 400 tiradas reparten ≈ 25 % / 75 % (±8 puntos); `randomize` sin `weight` o vacío → aviso. (f) `filters` o un campo desconocido → aviso y el evento sigue. (g) Evento inexistente → `Error` y marca `aviso`; entidad sin definición → aviso y sin excepción. (h) Valores iniciales de `description.properties` y su sobrescritura desde el escenario.
- [ ] **Step 2:** `node --test tests/sim_script_eventos_bp.test.js` → FAIL.
- [ ] **Step 3: Implementar** `eventos_bp.js` y el enlace en `mundo.js`; el contexto Molang de `set_property` solo resuelve `q.property`, `v.`/`t.` locales y funciones `math.`; cualquier otra query → `0` con aviso (el evaluador ya lo hace).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: tabla "campo del evento → tratamiento" (soportado / aviso) y los supuestos (`filters` cierto, azar sembrado). `git commit -m "API de Script: triggerEvent interpreta los eventos del JSON de entidad del BP" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 5: `runCommand` y `runCommandAsync` acotados (pista A)

**Files:**
- Create: `tools/simulador/mc/comandos.js`
- Modify: `tools/simulador/mc/mundo.js`, `tools/simulador/mc/server.js` (`Entity`, `Player`, `Dimension` ganan `runCommand`/`runCommandAsync`)
- Test: `tests/sim_script_comandos.test.js`

**Interfaces:**
- Consumes: Tasks 1 a 4 (`registrarMarca`, `Entity.triggerEvent`, marcas de Task 3).
- Produces:
  - `ejecutarComando(texto: string, origen: Entity | Player | Dimension, avisos): {successCount: number}` (`comandos.js`). Acepta `/` inicial; el texto se trocea respetando comillas dobles; tope de 512 caracteres y 32 argumentos (por encima, marca `comando_no_simulado {motivo: 'demasiado largo'}`). Selectores: `@s` (el origen), `@a`, `@p`, `@e[type=<id>,tag=<t>,r=<n>]` (solo esos argumentos; otro argumento de selector → `comando_no_simulado`); un nombre de jugador también vale.
  - Comandos soportados, cada uno produce la **misma marca** que la llamada de API equivalente, con `via: 'comando'`: `playanimation <entidad> <animacion> [next_state] [blend_out_time] [stop_expression] [controller]` → `animacion` (con `jugadores` ausente); `playsound <sonido> [jugador] [posicion] [volumen] [tono] [volumenMin]` → `sonido {jugador}`; `camera <jugadores> set <preset> [ease <t> <tipo>]| clear | fade [time <in> <hold> <out>] [color <r> <g> <b>]` → `camara`; `event entity <entidad> <evento>` → `triggerEvent`; `scriptevent <id> [mensaje]` → `scriptevent` y entrega como `sendScriptEvent`; `tag <entidad> add|remove <nombre>` → `etiqueta`. `successCount` = número de destinatarios resueltos.
  - Cualquier otro comando o argumento no entendido → marca `comando_no_simulado {comando, motivo}` + aviso agrupado por nombre de comando, y `{successCount: 0}`; **nunca** se ignora en silencio ni lanza.
  - `runCommandAsync` devuelve una `Promise` que resuelve con el mismo resultado.

- [ ] **Step 1: Escribir las pruebas (fallan).** (a) `entidad.runCommand('playanimation @s a.b.c x 0.2 \"q.any_animation_finished\" ctl')` → marca `animacion {entidad, nombre: 'a.b.c', nextState: 'x', blendOutTime: 0.2, stopExpression: 'q.any_animation_finished', controlador: 'ctl', via: 'comando'}` y `successCount: 1`. (b) `dim.runCommand('playsound s.id @a')` con dos jugadores → dos marcas `sonido` (una por jugador). (c) `camera @a set minecraft:free ease 0.5 linear` → `camara {accion: 'set', preset, ease_ticks: 10}`; `camera @s clear`; `camera @s fade time 0.1 1 0.2 color 0 0 0`. (d) `event entity @s x:a` equivale a `triggerEvent('x:a')` (marca `evento` con `origen: 'comando'` y su efecto en la propiedad). (e) `scriptevent x:ir hola` llega a un suscriptor de `scriptEventReceive`. (f) `tag @s add t1` → `etiqueta` y `hasTag('t1')`. (g) Review Focus 5: `give @s diamond`, `playanimation` sin animación, comillas sin cerrar, `@e[scores={x=1}]`, un comando de 10 000 caracteres y 100 argumentos → `{successCount: 0}`, una marca `comando_no_simulado` por cada uno, avisos sin duplicar por nombre de comando y ninguna excepción. (h) `runCommandAsync` resuelve a la misma `Promise<{successCount}>`.
- [ ] **Step 2:** `node --test tests/sim_script_comandos.test.js` → FAIL.
- [ ] **Step 3: Implementar** el analizador (troceado, selectores y una tabla `comando → función`) en `comandos.js`; cada función delega en los métodos de API de las Tasks 3 y 4 para no duplicar la lógica de marcas.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: tabla "comando → marca", sintaxis aceptada, límites y que el resto es "no simulado". `git commit -m "API de Script: runCommand acotado (playanimation, playsound, camera, event, scriptevent, tag)" …`.

---

### Task 6: Emisión de eventos de mundo desde las acciones del escenario (pista A)

**Files:**
- Create: `tools/simulador/mc/acciones.js`
- Modify: `tools/simulador/mc/mundo.js`, `tools/simulador/mc/server.js` (`EMITIDOS` ampliado)
- Test: `tests/sim_script_acciones.test.js`

**Interfaces:**
- Consumes: Tasks 1 a 5 (entidades, jugadores, `triggerEvent`, marcas), `emitirScriptEvent`, `ScriptEventSource`.
- Produces (`acciones.js`):
  - `ejecutarAccion(accion: Accion, mundo, avisos): void`, con el tipo `Accion` del contrato (excepto `llamada`, que resuelve el corredor, Task 7). Efectos:
    - `aparecer` → crea la entidad (si `aparece: true`) y emite `world.afterEvents.entitySpawn` `{entity, cause: 'Spawned'}`; con `carga: true` además `entityLoad` `{entity}`.
    - `herir` → `world.beforeEvents.entityHurt` `{hurtEntity, damageSource: {cause, damagingEntity?, damagingProjectile?}, damage, cancel}`; si algún suscriptor pone `cancel = true` no pasa nada más; si no, baja `minecraft:health.currentValue` (mínimo 0) y emite `afterEvents.entityHurt` `{hurtEntity, damage, damageSource}`; al llegar a 0 encadena `matar`.
    - `matar` → `afterEvents.entityDie` `{deadEntity, damageSource}`, entidad `isValid = false` y `afterEvents.entityRemove` `{removedEntityId, typeId}`.
    - `golpear` → `afterEvents.playerSwingStart` `{player, heldItemStack?, swingSource: EntitySwingSource.Attack}`; `interactuar` → `playerInteractWithEntity`/`playerInteractWithBlock`; `usar_objeto` → `afterEvents.itemUse` `{source, itemStack}` (y `beforeEvents.itemUse` con `cancel`); `evento_entidad` → `entity.triggerEvent`; `scriptevent` → `emitirScriptEvent` con `sourceType` `Entity` y `sourceEntity` (el jugador o la entidad dados).
  - `emitirArranque()` (se llama una vez al cargar el BP): `system.beforeEvents.startup` y `world.afterEvents.worldLoad`.
  - `EMITIDOS` incluye todos los anteriores: suscribirse a ellos ya no deja el aviso "suscripción sin emisor"; los que no se emiten siguen avisando.
  - `Entity.getComponent('minecraft:health')` → `{currentValue, effectiveMax, setCurrentValue(n)}`; `Entity.applyDamage(n, opciones?)` → misma ruta que `herir`.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con suscriptores de juguete que registran el orden de llamada: (a) `aparecer` con `carga: true` → `entitySpawn` y luego `entityLoad`, en el tick de la acción, con la entidad accesible por `world.getEntity`. (b) `herir {danio: 3}` → `beforeEvents.entityHurt` antes que `afterEvents.entityHurt`, vida 20 → 17, `damageSource.cause` por defecto `'entityAttack'`; un suscriptor `before` que pone `cancel = true` evita el `after` y la vida no cambia. (c) `herir` con daño igual a la vida → `entityHurt` y después `entityDie` y `entityRemove`, y la entidad queda con `isValid === false`; `getEntity` ya no la devuelve. (d) `golpear`, `interactuar` y `usar_objeto` llegan a sus suscriptores con los campos pedidos. (e) `scriptevent` con `entidad: 'e1'` llega con `sourceType: 'Entity'` y `sourceEntity` igual a esa entidad. (f) `emitirArranque` entrega `startup` y `worldLoad` una vez cada uno, en el tick 1 si el script se suscribió en el 0. (g) Review Focus 4: acciones sobre entidad inexistente o ya eliminada, `herir` con `danio` NaN o negativo, `aparecer` repetido de la misma entidad → `Error` de acción con el índice (el corredor lo convierte en `errores`/código 1 según sea validación o ejecución), sin tocar el estado. (h) Una suscripción a un evento que no se emite (`world.afterEvents.playerBreakBlock`) sigue dejando el aviso.
- [ ] **Step 2:** `node --test tests/sim_script_acciones.test.js` → FAIL.
- [ ] **Step 3: Implementar** `acciones.js`; los suscriptores se llaman con el aislamiento de excepciones de `crearBus` (una excepción de un suscriptor va a `sim.log` como `error` y no impide el resto).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: tabla "acción → eventos emitidos" y lo que no se emite (resto de eventos de `world`/`system`), el daño como número sin armadura ni resistencia. `git commit -m "API de Script: acciones del escenario que emiten los eventos reales de mundo" …`.

---

### Task 7: Resolución del BP y corredor de scripts en proceso hijo (pista A)

**Files:**
- Create: `tools/simulador/animacion/bloque_script.mjs`, `tools/simulador/animacion/resolver_scripts.mjs`, `tools/simulador/animacion/corredor_scripts.mjs`, `tools/simulador/animacion/script_hijo.mjs`
- Test: `tests/sim_script_corredor.test.js`

**Interfaces:**
- Consumes: Tasks 1 a 6 (`registrarMundo`, `ejecutarAccion` de `mc/acciones.js`, definiciones de entidad del BP); `packsDelMundo`, `packsDelRegistro`, `bpDelPack` (`packs/mundo.mjs`); `rutaExterna` (`rutas.mjs`); `sinRutas` (`sin_rutas.mjs`); `node_registro.mjs`; `crearBpPrueba`.
- Produces:
  - `validarBloqueScript(obj: unknown, origen: string): string[]` (`bloque_script.mjs`): lanza `Error` con el campo y el archivo si el bloque no cumple el contrato (exactamente una entidad observada; `observa` existe entre los jugadores; `ticks` entero 1..12 000; `limite_ms` 100..120 000, 20 000 por defecto; `modulo` sin `..`, sin ruta absoluta y sin esquema; `hasta_tick ≥ tick`; `tick` de cada acción ≤ `ticks`; `tipo` de acción conocido; entidad, jugador y `Ref` de cada acción existentes en `mundo`; `danio` finito ≥ 0); devuelve avisos (campos desconocidos).
  - `sustituirReferencias(args: unknown[], mundo): unknown[]`: cambia `{"$entidad": id}` y `{"$jugador": id}` por los objetos simulados; una referencia inexistente lanza `Error` que nombra el id.
  - `resolverScripts(origen, {router, mundoPorDefecto}): {dirScripts: string, entrada: string, dirEntidades?: string, avisos: string[]}` (`resolver_scripts.mjs`; `dirEntidades` = la carpeta `entities/` del BP, de donde `script_hijo.mjs` lee los JSON de entidad y los pasa a `indexarEntidadesBp`): `{pack}` = directorio de BP (o de RP, y entonces `bpDelPack`); `{mundo, rp}` = el RP por nombre entre `packsDelMundo(mundo)` y su BP con `bpDelPack(..., {dirMundo})`; `{addon}` = el RP del registro de Warland API y su BP. La raíz de scripts sale del módulo de tipo `script` del `manifest.json` (`entry`); un BP sin ese módulo o sin el archivo JavaScript (solo `.ts`) lanza `Error` con el motivo y la pista "compila el addon antes de simular".
  - `ejecutarScript({script, dirScripts, entrada, semilla}): Promise<ResultadoScript>` (`script_hijo.mjs`, ejecutado **solo** como `node --import ./tools/simulador/node_registro.mjs script_hijo.mjs`, con el bloque en stdin como JSON y el resultado en stdout): reinicia `sim`, instala el reloj determinista, crea el mundo, importa la entrada del BP (`main.js`, que suscribe lo que necesite), corre `preparar`, emite `startup` y `worldLoad` al cargar, y para cada tick de 0 a `ticks`: despacha las acciones de ese tick con `ejecutarAccion` (Task 6; la `llamada` importa `modulo` bajo `dirScripts` y llama a `funcion`; `cada_tick` repite hasta `hasta_tick` o `ticks`) y llama a `sim.avanzar(1)`; captura excepciones de callbacks (ya van a `sim.log` como `error`) y las devuelve en `errores`; añade `avisosNoSimulado()` a `avisos`.
  - `correrScript({script, origen, router, semilla, limite_ms}): Promise<ResultadoScript>` (`corredor_scripts.mjs`, lado padre): resuelve el BP, lanza el hijo con `child_process.spawn(process.execPath, ['--import', <node_registro>, <script_hijo>])`, envía el bloque, lo mata si pasa `limite_ms` (`errores: ['el script no terminó en <n> ms (¿bucle infinito?)']`) y limpia rutas absolutas de todos los textos con `sinRutas`.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con `crearBpPrueba` (scripts de juguete que importan `@minecraft/server`): (a) un `main.js` que en `system.afterEvents.scriptEventReceive` reacciona a `x:ir` y llama a `p.setPropertyOverrideForEntity(e, 'x:p', 1)`; con una acción `scriptevent` en el tick 3 el resultado trae esa marca con `tick: 3`, `errores` vacío y `entidadObservada` igual al id marcado. (b) Acción `llamada` a una función exportada de `modulo: 'efectos.js'` con args `[{"$entidad": 'e1'}, {"$jugador": 'j1'}, 7]` y `cada_tick: true, hasta_tick: 4`: la función recibe el objeto `Entity` y el `Player` simulados (`instanceof`) y deja 3 marcas de `playSound`. (c) Un `main.js` de juguete con suscripciones a `worldLoad`, `entitySpawn`, `entityHurt` (antes y después) y `entityDie` que dejan marcas: las acciones `aparecer`, `herir` y `matar` del escenario las activan en su orden y tick, `worldLoad` llega sin acción alguna y el efecto de `herir` con `danio` 3 deja la vida de la entidad en 17. (d) Dos ejecuciones con la misma semilla producen `JSON.stringify` idéntico; un script que lee `Date.now()` y `Math.random()` los pone en una marca y salen iguales entre ejecuciones. (e) Review Focus 1: BP con solo `.ts` o sin manifiesto de script → `Error` con "compila" en el mensaje; un `main.js` que lanza al cargarse → `errores` con el mensaje y sin ruta absoluta; un `import` de `@minecraft/inexistente` → error claro; `llamada` a función inexistente → `errores`. (f) Review Focus 2: `while(true){}` en un callback con `limite_ms: 500` → el hijo muere y `errores` lo dice (la prueba termina en < 5 s); `runInterval` cada tick durante 12 000 ticks con `playSound` → `recortado: true` y un aviso. (g) Review Focus 4: `modulo: '../fuera.js'`, `/abs.js` y `file:///x.js` → `Error` de validación (código 1 en el CLI) y nada importado; referencia `$jugador` inexistente → error que nombra el id. (h) `resolverScripts` por `{mundo, rp}` en un mundo de juguete con `world_resource_packs.json` y un BP que depende del RP encuentra el BP; por `{pack}` con un RP de juguete + BP hermano también. (i) El árbol del BP de prueba es idéntico antes y después (solo lectura).
- [ ] **Step 2:** `node --test tests/sim_script_corredor.test.js` → FAIL.
- [ ] **Step 3: Implementar** los cuatro módulos. El hijo no escribe en disco; usa `import(pathToFileURL(...))` solo de archivos bajo `dirScripts` (comprobación con `path.relative`, rechazando `..`). El tope de 12 000 ticks y de `MAX_MARCAS` son los de las Tasks 1 y del Plan 2 (`MAX_TICKS`).
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** README: sección "Scripts reales en escenarios de animación" (el bloque `script`, las acciones del escenario (`aparecer`, `herir`, `matar`, `golpear`, `interactuar`, `usar_objeto`, `evento_entidad`, `scriptevent`) como camino principal y `llamada` con referencias como secundario, cómo se elige el BP, que se ejecuta un proceso hijo por escenario y que el BP debe traer JavaScript compilado). `DIFERENCIAS.md`: tiempo límite y qué pasa con bucles. `git commit -m "Animaciones: corredor de scripts reales en proceso hijo con resolución del BP" …`.



---

### Task 8: Inventario de humo sobre los BP del servidor de pruebas (pista A, condicionada)

**Files:**
- Create: `tests/sim_script_humo.test.js`
- Modify: `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md` (inventario de lo que falta)

**Interfaces:**
- Consumes: `correrScript` y `resolverScripts` (Task 7), `rutaExterna`, `bpDelPack`, `mundoPorDefecto`.
- Produces: una prueba condicionada (se omite con `AVISO` sin `WARLAND_EXTERNAL_ROOT`) que, para **cada** behavior pack del servidor de pruebas con `scripts/main.js` (las carpetas `WARLAND_*_BP` y los de addons con script), carga el BP en el corredor con un mundo vacío (un jugador, ninguna entidad, `acciones: []`, `ticks: 5`) y solo emite `startup` y `worldLoad`. Por paquete recoge `{pack, cargo: boolean, errores, avisos (APIs y comandos no simulados con su cuenta), pico_rss_mb, ms}` y escribe el inventario en stdout como JSON (y, si existe `WARLAND_INVENTARIO_SALIDA=<dir>`, en un archivo de ese directorio fuera del repositorio).

- [ ] **Step 1: Escribir la prueba.** La prueba **no falla por APIs o comandos que falten**; solo falla si (a) el corredor se cuelga o muere sin devolver `ResultadoScript` (cada paquete con `limite_ms` 20 000 y una cota total de 5 min), (b) el pico de RSS de cualquier hijo supera 400 MB, (c) algún texto del inventario contiene una ruta absoluta o un nombre de usuario, o (d) el árbol de `<raíz externa>` cambió (hash antes y después). Un paquete que no carga (error de importación) cuenta como dato del inventario, no como fallo. Muestra por consola un resumen: nº de paquetes, cuántos cargan y las 15 APIs no simuladas más frecuentes con el nº de paquetes que las tocan.
- [ ] **Step 2:** `node --test tests/sim_script_humo.test.js` → con la raíz externa PASS e inventario impreso; sin ella, `skip` con `AVISO` (probar con `WARLAND_EXTERNAL_ROOT=/nonexistente`).
- [ ] **Step 3: Documentar el inventario.** En `DIFERENCIAS.md`, sección "Inventario de APIs que faltan (BP del servidor de pruebas)": la lista agregada (API o comando → nº de paquetes) para decidir qué simular después; no se corrige nada aquí (trabajo futuro). Sin nombres de paquetes de terceros más allá de los nombres de carpeta genéricos del inventario.
- [ ] **Step 4:** `npm test` verde; commit: `git add tests/sim_script_humo.test.js tools/simulador/README.md tools/simulador/DIFERENCIAS.md && git commit -m "Animaciones: inventario de humo de los BP del servidor de pruebas" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

> **Fin de la pista A.** Punto de fusión tras la Task 11 (pista B) y la Task 8.

---

### Task 9: Conversión de marcas a línea de eventos por jugador y evento `para` (pista B)

**Files:**
- Create: `tools/simulador/animacion/marcas_a_eventos.js`
- Modify: `tools/simulador/animacion/linea_tiempo.js` (campo `para`, `camara` y `animacion` ampliados)
- Test: `tests/sim_anim_marcas_eventos.test.js`

**Interfaces:**
- Consumes: contrato `Marca` y `ResultadoScript` (solo como datos hechos a mano), `Evento`, `registrarTipoEvento`, `validarEventos`, `simular`.
- Produces:
  - `marcasAEventos(resultado: {marcas: Marca[], jugadores: {id, nombre, entra_tick}[], entidadObservada: string}, {observa: string[], propiedadesIniciales?: object, avisos}): {eventos: Evento[], clientes: {nombre, entra_tick}[], marcasAnotadas: (Marca & {convertida: boolean, evento?: number, motivo?: string})[]}` (isomórfica). Reglas:
    - `propiedad_override` de un jugador observado y de la entidad observada → `{tick, tipo: 'propiedad', clave, valor, para: [jugador], origen: 'script', marca: orden}`; `propiedad_override_quitar` → `propiedad` con el último valor global conocido de esa clave (de `propiedad` globales y de `propiedadesIniciales`; si no hay, aviso y `motivo: 'sin valor global conocido'`); `propiedad` global → `propiedad` sin `para`.
    - `sonido` de jugador → `sonido` con `para`; `sonido` de dimensión → `sonido` para los observados que están presentes en esa dimensión (supuesto, a la traza: "sin atenuación por distancia; llega a todos los observados de la dimensión"; `ubicacion` se conserva solo en la lista).
    - `camara` → `camara {plano: preset ?? accion, accion, ubicacion, mira_a, ease_ticks, duracion_ticks: ease_ticks}` con `para`.
    - `animacion` sobre la entidad observada → `animacion {nombre, controlador, blendOutTime, stopExpression, nextState, para: jugadores ∩ observados | sin para}`; con `jugadores: []` no hay evento (`motivo: 'players vacío'`).
    - `temporizador`, `scriptevent`, `particula`, `jugador`, `aviso` no son eventos: `convertida: false` con motivo ("lo atiende el servidor", "las partículas no se dibujan", etc.). Marca sobre otra entidad, sobre un jugador no observado o previa a la entrada del jugador: `convertida: false` con motivo y un aviso agrupado (una vez por motivo).
    - `clientes` = los observados con su `entra_tick` (por `jugadores[]`); un observado que no existe → `Error` que nombra el id.
  - En `linea_tiempo.js`: `validarEventos` acepta `para: string[]` no vacío (si un nombre no es un cliente, aviso y se ignora ese nombre); `simular` entrega a un cliente solo los eventos sin `para` o con su nombre, y el estado vigente de un cliente tardío usa la misma regla; `camara` acepta `accion`, `ubicacion`, `mira_a`, `ease_ticks`; `animacion` acepta `nextState`. Los eventos con `origen: 'script'` aparecen igual en `clientes[].eventos` con `origen` y `marca`.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con marcas escritas a mano y el paquete de `paqueteMinimo`: (a) un `propiedad_override` en el tick 0 para `j1` más `sonido` de jugador en el tick 1 y `camara set` en el tick 0 → eventos con `para: ['j1']`; `simular` con clientes `j1` y `j2` entrega esos eventos a `j1` y a nadie más (la traza de `j2` no tiene el sonido). (b) Latencias: con la propiedad en el tick 0, el sonido en el tick 1 y un clip que arranca al llegar la propiedad, `resumen.desfases[0].desfase_s` es `latencia/1000 − 0.05` (±1/fps) para latencias 100, 200 y 300 ms (el sonido del script va un tick por detrás de la propiedad). (c) `propiedad_override_quitar` restaura el valor global anterior; sin valor global conocido, aviso. (d) `sonido` de dimensión llega a los observados de esa dimensión y la traza lleva el supuesto. (e) `jugadores: []` en `animacion` no genera evento. (f) Review Focus 3: marca sobre entidad no observada, jugador no observado, marca previa a `entra_tick`, observado inexistente (`Error`) y sonido de dimensión con un jugador en otra dimensión; `marcasAnotadas` explica cada descarte y los avisos salen agrupados. (g) Review Focus 5: eventos a mano y de script en el mismo tick: primero los de la mano, orden estable; sin marcas la salida de `simular` es byte a byte la del Plan 2 (se compara con una traza de referencia generada en la misma prueba). (h) Cliente tardío (`entra_tick: 10`) con un `propiedad` global previo la recibe como estado vigente, y con un `propiedad` con `para: ['j1']` no.
- [ ] **Step 2:** `node --test tests/sim_anim_marcas_eventos.test.js` → FAIL.
- [ ] **Step 3: Implementar** `marcasAEventos` y los cambios de `linea_tiempo.js` (`para` se evalúa en la cola de entregas; la lista de eventos por cliente se calcula una vez).
- [ ] **Step 4:** PASS; `npm test` verde (incluidas `sim_anim_linea_tiempo` y `sim_anim_cli`, que no cambian).
- [ ] **Step 5: Documentar y commitear.** README "Motor de animación": tabla "marca → evento" y el campo `para`; `DIFERENCIAS.md`: supuesto de sonido de dimensión y de override quitado. `git commit -m "Animaciones: conversión de marcas de script a línea de eventos por jugador" …`.

---

### Task 10: `playAnimation` en el cliente según las reglas de Bedrock (pista B)

**Files:**
- Modify: `tools/simulador/animacion/entidad.js`, `tools/simulador/animacion/controlador.js`, `tools/simulador/animacion/supuestos.js` (solo si hace falta un supuesto nuevo)
- Test: `tests/sim_anim_play_animation.test.js`

**Interfaces:**
- Consumes: evento `animacion {nombre, controlador?, nextState?, blendOutTime?, stopExpression?}` (Task 9), `crearEntidad` (Plan 2 Task 9), controladores del paquete.
- Produces: la reproducción de `playAnimation` pasa de "pista extra con mezcla" a esta semántica, con cada punto dudoso como **supuesto** en `traza.supuestosAplicados` (texto fijo en `DIFERENCIAS.md`):
  - Sin `controlador`: la animación corre en un controlador de ejecución implícito (supuesto: `__runtime_controller`); un segundo `playAnimation` sobre el mismo controlador reemplaza al primero (la pista anterior sale con su `blendOutTime`).
  - `stopExpression` se evalúa en el cliente cada fotograma con el contexto de la entidad (por tanto una propiedad que llega con latencia retrasa la parada); por defecto (supuesto, de la documentación pública de la API, a verificar con una medición en el juego): `query.any_animation_finished || query.all_animations_finished`, es decir, al terminar un clip sin bucle.
  - `blendOutTime` (segundos, por defecto 0): al parar, el peso baja linealmente a 0 en ese tiempo (supuesto `blend: 'lineal'`) y la pista termina al final del fundido.
  - `controlador` nombrado y presente en `paquete.controladores`: la animación se añade como estado temporal de ese controlador y al terminar pasa a `nextState` (por defecto `default`, supuesto); si el controlador o el estado no existen, aviso y cae al controlador implícito.
  - Animación inexistente en el paquete: aviso `playAnimation: animación desconocida <nombre>` y ninguna pista.
  - La pista aparece en `clientes[].pistas` con `tipo: 'animacion'`, `origen: 'playAnimation'` y los cortes se miden como en las demás.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con `paqueteMinimo`, `clipGirar` y controladores de juguete: (a) `playAnimation` de un clip de 1 s sin bucle y sin opciones → una pista de 0 a 1,0 s con peso 1 y fin en 1,0 s. (b) Con `blendOutTime: 0.5` la pista termina a 1,5 s con peso lineal 1 → 0 entre 1,0 y 1,5. (c) `stopExpression: "q.property('x:p') == 1"` con un clip en bucle: la pista para al llegar la propiedad (latencia incluida: a 100 ms de latencia, 0,1 s después del evento de propiedad) y con `blendOutTime: 0` termina ahí. (d) Dos `playAnimation` en ticks distintos sobre el controlador implícito: la primera pista termina al empezar la segunda (+ su fundido). (e) `controlador: 'c'` existente con `nextState: 'reposo'`: tras el clip el estado de `c` pasa a `reposo` y el cambio sale en `clientes[].eventos` como `transicion`; con `nextState` inexistente, aviso y estado `default`. (f) Animación o controlador desconocidos: aviso y sin pista, `errores` vacío. (g) Mismo escenario dos veces: traza idéntica.
- [ ] **Step 2:** `node --test tests/sim_anim_play_animation.test.js` → FAIL.
- [ ] **Step 3: Implementar** en `entidad.js` (las `extras` actuales pasan a modelarse como pistas de controlador implícito) y en `controlador.js` (estado temporal con `nextState`). El `stopExpression` se compila con `compilarMolang` y se evalúa con el mismo contexto que el resto del cliente.
- [ ] **Step 4:** PASS; `npm test` verde (el comportamiento de `animacion` con `controlador`/`blendOutTime`/`stopExpression` del Plan 2 se conserva: `sim_anim_entidad` y `sim_anim_linea_tiempo` no se cambian salvo para añadir `origen`).
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: sección "`playAnimation` en el cliente" con cada supuesto y su fuente; README: nota en "Calibración" de qué medir en el juego (parada por `stopExpression`, `nextState`). `git commit -m "Animaciones: playAnimation en el cliente con nextState, controlador y stopExpression" …`.

---

### Task 11: Vista "mano" fija para los PNG de primera persona de attachables (pista B)

Resuelve la pendiente del Plan 2: la cámara de primera persona se coloca en la cabeza del rig y los attachables de primera persona (que viven en el espacio de la vista del juego) salen fuera del encuadre, así que el PNG sale vacío.

**Files:**
- Modify: `tools/simulador/dibujo/escena.js`, `tools/simulador/dibujo/rasterizador.js`, `tools/simulador/animacion/supuestos.js`, `tools/simulador/animacion/escenario_animacion.mjs` (la vista admite `'mano'`)
- Test: `tests/sim_dib_mano.test.js`

**Interfaces:**
- Consumes: `crearCamara`, `rasterizar`, `mallasDeFotograma` (Plan 2), el rig vanilla del jugador (`paquete.rig`) y su `Pose`.
- Produces:
  - Vista `'mano'` (además de `'tercera'` y `'primera'`) en `crearCamara({vista: 'mano', ...})`.
  - `camaraDeMano({pose, rig, supuestos}): Camara` (`dibujo/escena.js`): coloca el ojo respecto del hueso `rightarm` del rig vanilla (la cámara sigue al brazo animado), mirando hacia el extremo del brazo con el `campoDeVision` del supuesto.
  - Supuesto nuevo `camara_mano: {hueso: 'rightarm', desplazamiento: [x, y, z], campoDeVision}` en `supuestos.js` (por defecto: el implementador mide que un cubo de 4 unidades colgado de `rightitem` entra en el encuadre, y deja el valor con su fuente "cámara fija relativa al brazo derecho del rig vanilla; no reproduce el espacio de vista del juego"). Validación: `desplazamiento` de 3 números finitos en [−64, 64]; fuera de rango, aviso y defecto.
  - `ejecutarAnimacion` y `web/animaciones_modelo.js` usan `camaraDeMano` cuando `vista === 'mano'`; sin rig vanilla (sin cliente), aviso `sin cliente vanilla` y se dibuja solo el attachable con la cámara de tercera persona.

- [ ] **Step 1: Escribir las pruebas (fallan).** Con un rig de juguete (huesos `body`, `rightarm` con hijo `rightitem`) y un attachable de juguete (cubo de 4 unidades ligado a `rightitem`, textura de color sólido hecha a mano): (a) el PNG con `vista: 'primera'` tiene 0 píxeles con alfa > 0 (la pendiente conocida, para que el cambio quede demostrado); (b) con `vista: 'mano'` tiene más de 50 píxeles opacos y su centro de masa cae dentro de la imagen; (c) si un clip gira `rightarm` 60° entre dos fotogramas, el centro de masa de los píxeles opacos cambia entre ellos (la cámara sigue al brazo, el objeto se mueve de forma coherente); (d) cambiar `camara_mano.desplazamiento` cambia la imagen; `desplazamiento: [1e9, 0, 0]` o `NaN` da aviso y vuelve al defecto; (e) sin rig → aviso y PNG de tercera persona no vacío; (f) mismo escenario dos veces: mismo PNG byte a byte.
- [ ] **Step 2:** `node --test tests/sim_dib_mano.test.js` → FAIL.
- [ ] **Step 3: Implementar** `camaraDeMano` y la vista `'mano'`; `validarEscenarioAnimacion` acepta `vista: 'mano'`.
- [ ] **Step 4:** PASS; `npm test` verde.
- [ ] **Step 5: Documentar y commitear.** `DIFERENCIAS.md`: corregir la nota "Dagas en primera persona" de la sección "Aceptación con addons reales" (ahora hay `vista: 'mano'`; el supuesto y su límite); README: la vista `'mano'` en "Escenarios de animación" y en "Para agentes". `git commit -m "Dibujo: vista de mano fija relativa al brazo derecho para attachables en primera persona" …`.

> **Fin de la pista B.** Punto de fusión de las dos pistas; después, secuencial.

---

### Task 12: Integración: bloque `script` en el escenario, ejecución y CLI `--escenario <archivo>` (tras la fusión)

**Files:**
- Modify: `tools/simulador/animacion/escenario_animacion.mjs` (campo `script`), `tools/simulador/animacion/ejecutar.mjs`, `tools/simulador/animacion/cli.mjs`, `tools/simulador/escenarios_animacion/_plantilla.mjs`
- Test: `tests/sim_script_cli.test.js`

**Interfaces:**
- Consumes: Tasks 7 (`validarBloqueScript`, `correrScript`) y 5 (`marcasAEventos`), `ejecutarAnimacion` (Plan 2).
- Produces:
  - `validarEscenarioAnimacion` acepta `animacion.script` y lo valida con `validarBloqueScript`; el campo ya no es "desconocido".
  - `ejecutarAnimacion` con `script`: (1) `correrScript`, (2) `marcasAEventos(resultado, {observa, propiedadesIniciales})`, (3) mezcla `eventos` del escenario (a mano, `origen: 'escenario'`) con los de script (a igual tick, primero la mano), (4) `clientes` = los observados (los de `animacion.clientes`, si los hay, se combinan por nombre), `hastaTick` = el del escenario o `script.ticks`, (5) `simular` y dibuja como siempre. `traza.script = {ticks, jugadores, entidadObservada, marcas: marcasAnotadas, recortado}`; los `errores` del script entran en `traza.errores` (código 2) y los avisos de lo no simulado en `traza.avisos`; los supuestos del script (reloj de pared, azar sembrado, sonido de dimensión) entran en `supuestosAplicados`.
  - CLI: `npm run animar -- --escenario <archivo.mjs> [--salida <dir>] [--mundo <dir>] [--pack <dir>] [--sin-png] [--json]` carga un escenario por ruta de archivo (además de por nombre con `<escenario>`), con la misma validación (un solo `export default`, solo datos); stderr imprime además la lista de marcas (tick, tipo, destinatario, si se convirtió y por qué) y los desfases. Códigos como el Plan 2: 0, 2 si `traza.errores`, 1 argumentos, escenario, BP o acciones inválidas.

- [ ] **Step 1: Escribir las pruebas (fallan).** En proceso hijo, con un BP de juguete y un pack de criatura de `packCriatura` (Plan 2): (a) escenario con `script` (un jugador observador, la entidad observada, acción `llamada` en el tick 0 a un módulo del BP que hace `setPropertyOverrideForEntity` + `playSound`; y un segundo escenario cuyo BP de juguete reacciona a `entityHurt` con `entity.setProperty` y a `triggerEvent` con un evento de su JSON de entidad, activado solo con las acciones `aparecer` y `herir`) y `--escenario` por ruta: sale 0, `traza.script.marcas` lista las marcas con `convertida: true`, `clientes[0].eventos` trae el sonido y la propiedad con latencia y `resumen.desfases` es `latencia − 0.05` (±1/fps) según `--latencia`/supuesto. (b) Mismo escenario con `supuestos.latencia_propiedades_ms` 300: el inicio de la animación se retrasa 0,2 s y las marcas no cambian (la conversión no repite el script: la traza guarda las marcas). (c) Escenario sin `script`: la traza es idéntica a la del Plan 2 (comparación con la salida de `sim_anim_cli`). (d) Escenario con `script` y `eventos` a mano mezclados: orden estable y `origen` correcto. (e) Review Focus 1 y 4: BP sin JS compilado → salida 2 con `errores` o 1 si el fallo es de validación (`modulo` con `..`, referencia inexistente), sin rutas absolutas en stdout ni stderr. (f) `--escenario` con un archivo que exporta funciones con efectos o un campo desconocido en `script` → aviso o error claro, nada se ejecuta fuera del proceso hijo. (g) Dos ejecuciones iguales dan trazas idénticas (salvo los nombres de PNG por `--salida`).
- [ ] **Step 2:** `node --test tests/sim_script_cli.test.js` → FAIL.
- [ ] **Step 3: Implementar** la integración; `_plantilla.mjs` documenta el bloque `script` completo con comentarios; el hijo del corredor se reutiliza sin cambios.
- [ ] **Step 4:** PASS; `npm test` completo verde.
- [ ] **Step 5: Documentar y commitear.** README "Escenarios de animación" (bloque `script`, `--escenario`) y "Para agentes" (ítem 9: cómo pasar un escenario con `script`, leer `traza.script.marcas`, que un escenario puede combinar marcas y eventos a mano; códigos 0/2/1); `DIFERENCIAS.md`: orden de mezcla y qué se aproxima. `git commit -m "Animaciones: escenarios con scripts reales y comando animar --escenario" …`.

---

### Task 13: Servidor y pestaña: lista de marcas y pista de cámara (tras la Task 12)

**Files:**
- Modify: `tools/simulador/animacion/servicio.mjs`, `tools/simulador/servidor.mjs`, `tools/simulador/web/animaciones_modelo.js`, `tools/simulador/web/animaciones.js`, `tools/simulador/web/index.html`
- Test: `tests/sim_anim_servidor.test.js` (amplía), `tests/sim_anim_modelo.test.js` (amplía)

**Interfaces:**
- Consumes: `correrScript` y `marcasAEventos` (Tasks 7 y 9), el servicio de animación (Plan 2).
- Produces:
  - `POST /api/animacion/script` `{escenario: <nombre en la carpeta de escenarios de animación>}` → `{marcas, jugadores, entidadObservada, avisos, errores, recortado}` (ejecuta el script en un hijo y lo cachea por escenario hasta que cambie el archivo; `Origin` y `Content-Type: application/json` obligatorios, 403/415 si faltan; nombre fuera de la lista → 404; nunca une el nombre a una ruta). `GET /api/animacion/escenarios` marca los que traen `script`.
  - Modelo del navegador: `eventosDeEscenario(escenario, resultadoScript)` usa `marcasAEventos` (isomórfica) para que los deslizadores de latencia y de supuestos **no vuelvan a ejecutar el script**; la pestaña muestra la **lista de marcas** (tick, tipo, destinatario, convertida o motivo; click en una marca mueve la barra de tiempo a su tick) y una **pista "Cámara"** propia en la línea de tiempo (planos `set`/`clear`/`fade` con su `ease_ticks`) además de los demás tipos; dibujar desde el punto de vista de la cámara queda fuera de alcance. Un error del script se muestra en el panel de avisos con el mensaje de la traza.

- [ ] **Step 1: Escribir las pruebas (fallan).** Servidor (como `sim_anim_servidor`): con un escenario de juguete con `script`, el `POST` devuelve las marcas esperadas; sin `Origin` 403, con `Content-Type` incorrecto 415, nombre inexistente o con `..` 404; segundo `POST` sin cambios sirve del caché; cambia el archivo y se vuelve a ejecutar; respuesta con `Cache-Control: no-store` y sin rutas absolutas. Modelo (sin DOM): `eventosDeEscenario` produce los mismos eventos que `marcasAEventos`; cambiar `latencia_propiedades_ms` no llama al corredor (contador de llamadas a un `fetch` simulado); la pista "Cámara" contiene los planos de las marcas con su duración; la lista de marcas trae el motivo de las no convertidas.
- [ ] **Step 2:** `node --test tests/sim_anim_servidor.test.js tests/sim_anim_modelo.test.js` → FAIL en lo nuevo.
- [ ] **Step 3: Implementar** el endpoint (reutiliza el servicio y su validación de `Host`/`Origin`), la lista de marcas y la pista de cámara.
- [ ] **Step 4:** PASS; `npm test` verde. Comprobación manual de la página con la receta de captura de "Para agentes" (punto 7): abrir "Animaciones", elegir el escenario de juguete con `script`, ver la lista de marcas y la pista de cámara (las capturas con contenido de terceros no se commitean).
- [ ] **Step 5: Documentar y commitear.** README: la pestaña (lista de marcas, pista de cámara); "Para agentes" ítem 10 (`curl` al endpoint nuevo); `DIFERENCIAS.md` "Pestaña Animaciones": el script no se reejecuta al mover supuestos. `git commit -m "Pestaña Animaciones: lista de marcas del script y pista de cámara" …`.

---

### Task 14: Aceptación condicionada con addons reales (Venue y un mob del equipo) y documentación final (tras la Task 13)

**Files:**
- Create: `tests/sim_script_real.test.js`
- Modify: `tools/simulador/README.md` ("Hecho cuando" del reproductor con scripts reales), `tools/simulador/DIFERENCIAS.md` (revisión final), y los archivos de `mc/` o `animacion/` que haga falta para añadir genéricamente lo que falte (ver Step 4)

**Interfaces:**
- Consumes: `ejecutarAnimacion` con `script` (Task 12), `rutaExterna`, `abrirFuentes`, el inventario de la Task 8.
- Produces: dos aceptaciones condicionadas (se omiten con `AVISO` sin `WARLAND_EXTERNAL_ROOT`; los escenarios se construyen **dentro de la prueba**, en un directorio temporal, y solo ahí nombran ids reales):
  1. **Venue, spec §11.2, scripts sin modificar.** Camino preferido: el **flujo real**: `origen: {pack: <BP de Venue>}`, el BP se carga con su `main.js`, un jugador operador `j1` envía el `scriptevent` que arranca un coloso, la entidad del coloso aparece (`aparecer`), se le hiere hasta matarla (`herir`, `matar`) y el módulo de colosos llama por sí mismo a `beginColossusExit`/`tickColossusExit`; `j2` es un espectador tardío con `entra_tick` dentro de los primeros 16 ticks. **Alternativa documentada** si ese camino necesita demasiadas APIs que no son del flujo de animación (el inventario de la Task 8 y los `avisos` lo dirán): la acción `llamada` a `registerVenueCamera`, `registerColossusExits`, `beginColossusExit` (tick 0) y `tickColossusExit` (`cada_tick`), con el objeto de seguimiento `t` como JSON y la entidad por referencia. El resultado indica cuál de las dos se usó y por qué.
  2. **Un mob del equipo movido por un evento de entidad.** Se elige el **Rastreador** (BP `WARLAND_Rastreador_BP`, RP `WARLAND_Rastreador_RP`), por cinco razones comprobadas en solo lectura: su script se suscribe a `world.afterEvents.entityHurt` y, al recibir daño, hace `entity.setProperty('warland:hurt', true)` y programa con `system.runTimeout` (11 ticks) su vuelta a `false`; además dispara gestos con `entity.triggerEvent('warland:gesture_N')`, cuyos eventos del JSON de entidad hacen `set_property` y añaden un grupo de componentes (ejercita la Task 4); su RP trae `animations/` y `animation_controllers/` (`rastreador.motion`) que dependen de esas propiedades (la animación se ve en la traza); es un mob de una sola criatura, sin cámara ni sonido, así que aísla el camino "suscripción → propiedad → animación del cliente"; y usa solo `entityHurt`, `entitySpawn`, `triggerEvent`, `setProperty` y temporizadores, el conjunto que cubren las Tasks 2 a 6 sin añadir más. Escenario: `mundo.entidades` con el mob y un jugador observador; acciones `aparecer` (tick 0), `herir {danio: 2}` (tick 20); `ticks` 80.

- [ ] **Step 1: Escribir las pruebas condicionadas** (`omitir(ruta, etiqueta)` con `console.warn('AVISO: …')`, como `sim_anim_real.test.js`; antes, hash del árbol de cada addon en la raíz externa para comprobar al final que no se escribió nada). Para `latencia_propiedades_ms` 100, 200 y 300:
  - **Venue, marcas reales**: `traza.script.marcas` contiene, para `j1`, un `propiedad_override` de la propiedad de revelado de la criatura, un `camara {accion: 'set'}` en el mismo tick y un `sonido` un tick después (el script lo programa con `system.run` tras el override); `traza.errores` vacío; todo aviso de lo no simulado está en `avisos`.
  - **Venue, desfases (spec §11.2)**: el inicio de la animación de salida en el cliente de `j1` llega a `latencia` tras la marca de propiedad; el desfase sonido/animación (`resumen.desfases`) es `latencia/1000 − 0.05` (±1/fps) y el de la cámara contra la animación `latencia/1000` (±1/fps): coinciden con la línea escrita a mano del Plan 2 salvo el tick de desplazamiento del sonido, que la prueba documenta en un comentario como comportamiento real del script (no se fuerza a igualar).
  - **Venue, corte**: la pista de animación termina cerca de 4,0 s y el estado del controlador sale cerca de 4,15 s; `resumen.margenes_corte` informa que el corte llega 0,15 s después del final del clip y del sonido.
  - **Venue, espectador tardío**: sobre `j2` se comprueban las marcas reales que el script le dirige y que su animación arranca a `su tick + latencia`. Para "animación a medias con la cámara reiniciada" (spec §11.2) el escenario **combina** una línea a mano (propiedad global en el tick 0 sin `para`, como en el Plan 2) con las marcas reales y se comprueba igual que en el Plan 2 (animación cortada hacia los 3,1 s de un clip de 4,0 s cuando la propiedad se reinicia en 5,0 s, cámara arrancada de cero). Si el script real por sí solo no produce ese caso (lo esperable: el override es por jugador), se dice como hallazgo en el informe de la prueba y en `DIFERENCIAS.md`, no como fallo.
  - **Mob del equipo**: `traza.script.marcas` trae `propiedad {clave: 'warland:hurt', valor: true}` en el tick 20 (`via` de API), después `propiedad {valor: false}` 11 ticks más tarde (tick 31), y la marca `evento`/`propiedad` de cualquier gesto disparado por `triggerEvent`; en el cliente, la animación de herido arranca en `tick 20 + latencia` (±1/fps) y su pista se corta cuando llega el `false` (`31 ticks + latencia`); `traza.errores` vacío; el cambio de latencia mueve ambos instantes y no las marcas. Si el controlador del RP no tiene animación ligada a `warland:hurt` en el estado observado, el hallazgo se anota (con el nombre de la propiedad) y se comprueba al menos el cambio de propiedad en `clientes[].eventos`.
  - **Sin escritura**: el hash de los árboles de Venue y del servidor de pruebas no cambió.
- [ ] **Step 2:** `node --test tests/sim_script_real.test.js` → con la raíz externa; sin ella, `skip` con `AVISO` (probarlo con `WARLAND_EXTERNAL_ROOT=/nonexistente`).
- [ ] **Step 3: Documentar la elección.** El informe de la prueba y `DIFERENCIAS.md` indican qué camino de Venue se ejecutó (flujo real o llamada directa) y, si fue la llamada, exactamente qué APIs impedían el flujo real.
- [ ] **Step 4: Si algún script no corre sin modificar**, anotar en `DIFERENCIAS.md` exactamente qué APIs de `@minecraft/server` o comandos faltaban (las que `avisos` o `errores` nombraron) y añadirlas **genéricamente** en `mc/` (misma forma que las Tasks 2 a 6: estado en el mundo simulado y marca si es un efecto, nunca código por addon), con su prueba unitaria en el archivo `tests/sim_script_*.test.js` que corresponda, antes de dar la tarea por hecha. No se ejecutan módulos del addon que no hagan falta para el caso (por ejemplo, no se carga todo el addon si la llamada directa basta).
- [ ] **Step 5: Revisar las promesas del spec**: `npm run animar -- --escenario <archivo con el escenario de la prueba> --json` produce la traza con las marcas; medir la RAM de pico (`/usr/bin/time -v`, objetivo muy por debajo de 1 GB; el hijo y el padre juntos) y anotarla en `DIFERENCIAS.md`; `npm run revisar -- --json` sigue como antes (0/2).
- [ ] **Step 6: Documentación final.** README: "Hecho cuando (criterios del reproductor, fase D)" con las dos aceptaciones, el inventario de la Task 8 y qué queda para el usuario (calibrar `golpe_ticks`, `stopExpression` por defecto y `nextState` con una medición en el juego); `DIFERENCIAS.md`: recorrer todas las secciones nuevas (marcas, mundo simulado, efectos, eventos del BP, comandos, acciones, corredor, inventario, conversión, `playAnimation`, vista de mano, pestaña) y comprobar que cada aviso y supuesto del código tiene su entrada; borrar la línea "Falta (Plan 3)" de la sección de aceptación del Plan 2.
- [ ] **Step 7:** `npm test` completo en verde; `git add tests/sim_script_real.test.js tools/simulador && git commit -m "Animaciones: aceptación condicionada con scripts reales (coloso y un mob del equipo) y documentación final" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

## Autorrevisión

**Cobertura del spec.** 8D: extender la API simulada sin rediseñarla con `setPropertyOverrideForEntity`, `playSound`, `camera.setCamera`, `playAnimation` y marcas de tick (Tasks 1 a 3), `triggerEvent` con el JSON de entidad del BP (Task 4), `runCommand` acotado (Task 5) y los eventos de mundo que activan las suscripciones reales (Task 6); eventos del servidor que alimentan al cliente con latencia (Task 9); línea de eventos a mano sigue viva y combinable (Tasks 9 y 12); planos de cámara como pista de la línea de tiempo y de la traza, sin dibujar desde la cámara (Tasks 9 y 13); `ColossusExit` sin modificar y un mob del equipo movido por un evento de entidad (Task 14), con el inventario de humo de todos los BP (Task 8). §1 y §11.2: desfase sonido/cámara contra animación a 100/200/300 ms, espectador tardío, corte 4,15 contra 4,0 (Tasks 9, 10 y 14). §6: cada supuesto nuevo (reloj de pared, azar, sonido de dimensión, `stopExpression` por defecto, `nextState`, cámara de mano) sale en la traza y en `DIFERENCIAS.md` (Tasks 1, 9, 10, 11). §10: uso sin navegador con `npm run animar -- --escenario` (Task 12). §12: Plan 3 = fase D; pruebas condicionadas con `AVISO` (Task 14). §17.7 cubierto. Pendiente del Plan 2 (primera persona vacía): Task 11. Fuera de este plan por diseño: dibujar desde la cámara, partículas dibujadas, eventos de mundo no listados en la Task 6 (bloques, inventario, chat…), filtros de eventos del BP, comandos fuera de la lista de la Task 5; el inventario de la Task 8 dice cuáles pesan más para decidir el trabajo siguiente.

**Escaneo de pasos.** Cada paso nombra archivo, firma o valor; las aserciones llevan los números del spec (100/200/300 ms, 4,0, 4,15, 0,05 s por el tick del sonido, 80 ticks, tope 20 000 marcas, 12 000 ticks). No se escriben cuerpos de función.

**Consistencia de tipos.** `Marca`, `ResultadoScript`, bloque `script` y `para` se definen una vez en "Contratos compartidos"; `registrarMarca`/`avisosNoSimulado` (Task 1) los usan las Tasks 2 a 8; `indexarEntidadesBp`/`ejecutarEventoBp` (Task 4) los consumen las Tasks 5 y 7; `ejecutarComando` (Task 5) lo consumen `Entity`/`Player`/`Dimension` y `ejecutarEventoBp`; `ejecutarAccion`/`emitirArranque` (Task 6) los consume el corredor (Task 7); `crearBpPrueba` (Task 1) lo usan las Tasks 7, 12 y 13; `validarBloqueScript`, `resolverScripts` y `correrScript` (Task 7) los consumen las Tasks 12 y 13; `marcasAEventos` (Task 9) lo consumen las Tasks 12 y 13; la vista `'mano'` (Task 11) la consumen `ejecutar` y la página en la misma tarea.

**Review Focus.** 1 → Tasks 7 y 12; 2 → Task 7; 3 → Task 9; 4 → Tasks 6, 7 y 12; 5 → Tasks 4 y 5; 6 → Tasks 9 y 12.

**Proporción.** Más largo que la sección 8D del spec porque fija contratos y aserciones para dos implementadores en paralelo; ninguna tarea trae cuerpos de función.

## Decisiones tomadas en el plan

1. **(decisión del orquestador)** Se extiende la API de Script simulada existente sin rediseñarla: `setPropertyOverrideForEntity`, `playSound` (jugador y dimensión), `camera.setCamera/clear/fade`, `playAnimation` (con `animation`, `nextState`, `blendOutTime`, `stopExpression`, `controller`, `players`), `entity.setProperty`, `system.runTimeout/runInterval/clearRun` y el envío de `scriptevent` dejan cada uno una marca con tick. Una API sin simular o no soportada es un aviso en la traza, nunca silencio.
2. **(decisión del orquestador)** Un módulo nuevo (`marcas_a_eventos.js`) convierte las marcas en la línea de eventos existente por jugador observador, de modo que la línea de tiempo del Plan 2 aplica las latencias sin cambios; las líneas escritas a mano siguen funcionando y un escenario puede combinar ambas.
3. **(decisión del orquestador)** El escenario de animación gana un bloque `script`: qué pack de scripts cargar (por mundo, pack o registro, como las fuentes de criaturas), el estado inicial del mundo (jugadores, la entidad, posiciones), las **acciones del escenario** que activan las suscripciones reales del pack (aparecer, herir, matar, golpear, interactuar, usar objeto, evento de entidad, `scriptevent`; `worldLoad` y `startup` al cargar) y, como opción secundaria, la llamada a una función exportada; cuántos ticks correr y qué jugador observa; los espectadores tardíos son jugadores con `entra_tick`. Genérico: ningún nombre de addon en el código del producto.
4. **(decisión del orquestador)** `playAnimation` en el cliente reproduce la animación nombrada sobre el controlador según las reglas de Bedrock (`blendOutTime`, `stopExpression` evaluado en el cliente, `nextState`), con supuestos explícitos donde la semántica no se conoce.
5. **(decisión del orquestador)** Los planos de cámara aparecen como pista de la línea de tiempo en la página y en la traza; dibujar desde el punto de vista de la cámara queda fuera de alcance.
6. **(decisión del orquestador)** Se incluye una vista fija "mano" para que los PNG de primera persona de attachables no salgan vacíos (supuesto: cámara relativa al brazo derecho del rig vanilla, documentado).
7. **(decisión del orquestador)** Aceptación condicionada (se omite con `AVISO` sin `WARLAND_EXTERNAL_ROOT`): los scripts reales corren sin modificar: la salida del coloso de Venue (spec §11.2, por el flujo real si es viable y, si no, por la llamada directa a sus funciones exportadas, diciendo cuál y por qué) y un mob del equipo (el Rastreador). Si algo no corre con un conjunto razonable de simulaciones, el plan exige nombrar exactamente las APIs que faltan y añadirlas de forma genérica (Task 14, Step 4).
8b. **(decisión del orquestador)** Eventos del JSON de entidad del BP (`set_property` con Molang, `sequence`, `randomize` sembrado, grupos de componentes como marcas, `trigger`) y `runCommand`/`runCommandAsync` acotados (`playanimation`, `playsound`, `camera`, `event entity`, `scriptevent`, `tag`) se interpretan genéricamente y producen las mismas marcas; lo demás es `comando_no_simulado` o aviso. Un inventario de humo condicionado sobre todos los BP del servidor de pruebas lista qué falta, sin fallar por ello.
8. **(decisión del orquestador)** `npm run animar -- --escenario <archivo>` con bloque `script`; la pestaña muestra la lista de marcas; README ("Para agentes") y `DIFERENCIAS.md` se actualizan.
9. Decisiones del plan (no del orquestador, corregibles): (a) el script corre en un **proceso hijo por escenario**, con tiempo límite y tope de marcas, porque el singleton `sim` y la caché de módulos no se reejecutan en el mismo proceso y un bucle síncrono solo se interrumpe matando el proceso; (b) las marcas se guardan en la traza y la conversión es isomórfica, de modo que la página mueve latencias y supuestos sin volver a ejecutar el script; (c) la llamada a una función exportada (con referencias `$entidad`/`$jugador`) queda como alternativa secundaria; el camino principal son las acciones que emiten eventos reales; (c2) los mobs del equipo se manejan por suscripciones y `triggerEvent`, no por funciones exportadas, y por eso las Tasks 4 a 6 son genéricas; (d) se añade a los eventos el campo `para` (destinatarios), porque `setPropertyOverrideForEntity`, `playSound` y `camera` son por jugador; (e) `Date.now()` y `Math.random()` son deterministas durante el script (`base + tick × 50 ms` y xorshift sembrado) y se declaran como supuestos; (f) el sonido de dimensión llega a todos los observados de la dimensión, sin atenuación (supuesto); (g) el escenario de aceptación con el addon real vive solo dentro de la prueba condicionada.
