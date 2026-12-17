# Simulador de menús Warland, fase F1: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Abrir y navegar menús reales de addons (demo de Warland UI, un menú hecho con el generador y la lógica del cuaderno de Experiencias) fuera de Minecraft, en modo texto, ejecutando el código real del addon contra un Minecraft simulado mínimo.

**Architecture:** `tools/simulador/` contiene módulos ESM isomorfos (`mc/`, `arranque.js`, `rutas.mjs`) que corren igual en Node y en el navegador, y piezas solo-Node (`*.mjs`: servidor HTTP, hooks de resolución, CLI, ejecución headless). `@minecraft/server` y `@minecraft/server-ui` se sustituyen por los módulos simulados mediante un import map (navegador) o un hook `module.registerHooks` (Node). El BP real de Warland UI (coordinador + SDK) se carga encima de los simulados. Cada formulario `show()` se publica como evento y se pinta como título, cuerpo y botones en HTML plano. Como el coordinador real vive de promesas, el reloj se avanza con `avanzarAsync`, que cede el control entre ticks. El servidor regenera el enrutador de Warland UI en memoria a partir del registro y los RP actuales en cada petición (sin escribir archivos).

**Tech Stack:** Node v26 (`http`, `fs`, `path`, `module`, `url`, `child_process`, `crypto`; sin dependencias npm nuevas), ES modules nativos en el navegador sin bundler, `node --test` (convención de `tests/*.test.js`, módulos cargados con `import(pathToFileURL(path.resolve(p)))`).

**Spec:** `docs/superpowers/specs/2026-12-15-simulador-menus-design.md` (secciones 6, 7, 9 y 10-F1). Rutas relativas a `warland_ui/` del worktree `<repo>`. Experiencias vive en `<raíz externa>/experiencias` y es de solo lectura.

## Global Constraints

- Carpeta única `tools/simulador/`; comando `npm run simular -- <escenario>` (script `"simular": "tsc && node tools/simulador/cli.mjs"`; `tsc` compila el BP real de Warland UI a `addon/behavior_packs/scripts`). Opcional `"simular:rapido": "node tools/simulador/cli.mjs"` sin `tsc`. `npm run simular` sin argumentos ejecuta `tsc` completo (lento) y sale con 1 tras listar: se documenta en el README.
- JS/ESM plano, sin bundler ni dependencias npm nuevas; servidor solo en `127.0.0.1`; solo `http`, `fs`, `path`, `crypto` (para el hash de contenido) y `module`/`url`/`child_process` (hooks, pruebas, `git`/`xdg-open` en CLI y pruebas).
- Mismas versiones de API que Warland UI: `@minecraft/server` 2.12.0 y `@minecraft/server-ui` 2.0.0; las firmas simuladas se contrastan con `node_modules/@minecraft/*/index.d.ts`.
- Cero código por addon dentro del simulador; lo específico de un addon vive en su escenario (`tools/simulador/escenarios/*.mjs`). Excepción: `tools/simulador/muestras/` es el ejemplo del propio Warland UI (no de un addon ajeno).
- No modificar Experiencias, Venue, Sports ni addons del equipo; los escenarios los importan por ruta de solo lectura. No escribir fuera de `warland_ui/`. El simulador nunca escribe en el servidor de pruebas instalado ni en ningún RP: el enrutador se regenera solo en memoria.
- Ningún recurso de Mojang en el repo ni en la salida (F1 no necesita texturas ni fuentes).
- Política "no simulado": toda API no simulada devuelve un Proxy que registra "no simulado: X"; si el código usa el resultado, el Proxy falla con mensaje que nombra la API y el sitio de la llamada. Ningún fallo silencioso. Limitación declarada (laguna del spec, §9): en ESM estático un `import {X}` ausente es un `SyntaxError` de enlace y un miembro ausente de un `import * as server` queda `undefined` (falla solo al usarse); se mitiga con la prueba estática de Task 3 y se documenta en `DIFERENCIAS.md`.
- F1 amplía la API simulada hasta que el cuaderno abra y navegue 3 páginas sin excepciones no controladas y sin modificar Experiencias.
- Pruebas `node --test` sin navegador; las del simulador viven en `tests/sim_*.test.js` y se ejecutan con `npm test`. `npm test` se ejecuta desde `warland_ui/` (cwd) sobre copias compiladas en `.test/tests/`: las pruebas resuelven todo con `path.resolve('tools/…')`, nunca con `import.meta.url`. `package.json` cambia `test` a `tsc && tsc -p tsconfig.test.json && node --test .test/tests/*.test.js` (compila el BP primero; Task 7). Las pruebas que dependen de Experiencias compilado en disco (Tasks 10 y 11) se marcan `skip` con un mensaje de advertencia visible si la raíz externa (`WARLAND_EXTERNAL_ROOT` o `DEFAULT_EXTERNAL_ROOT` de `tools/router/cli.mjs`) no existe; nunca pasan en verde en silencio.
- Un proceso por escenario: el singleton `sim` y los módulos cacheados (`src/main.js`, coordinador) no se reejecutan. Toda prueba que ejecuta un escenario lo hace en un proceso hijo (`child_process`, `--import tools/simulador/node_registro.mjs`) por escenario. El botón "Reiniciar" del navegador es `location.reload()`.
- Verificación de "no se modificó Experiencias/Venue/Sports": hash de contenido (`crypto.sha256` sobre la lista ordenada de `ruta + tamaño + mtimeMs` de los archivos), calculado antes y después, igual. `git status` no sirve: esos directorios están sin seguimiento (`??`).
- Prosa en español; identificadores en español o inglés como el código existente. Commits en español, con el trailer que indique el entorno.

## Review Focus

1. Ruta de addon o de RP inexistente en un escenario: error claro que nombra la ruta y el campo, nunca `undefined is not a function` (Task 6).
2. Petición HTTP con `..`, `%2e%2e`, ruta absoluta, segmento vacío (`//`), `\` o byte nulo hacia `/addon/*`: 404, nunca un archivo fuera de las raíces servidas, tampoco por enlace simbólico (Task 7).
3. Un `await` sobre el Proxy de "no simulado" no debe colgarse ni confundirse con un thenable; `JSON.stringify`, `String()` y `Symbol.toPrimitive` del Proxy no lanzan en el registro (Task 2).
4. Reinicio de la simulación (o `closeAllForms`) con un `show()` pendiente: la promesa se resuelve como `UserClosed`, no queda colgada ni se resuelve dos veces (Task 4).
5. Título sin marca, con marca desconocida, con códigos `§`, formulario sin botones o con botones con icono: el modo texto lo muestra completo y sin lanzar (Task 8).
6. El enrutador regenerado en memoria nunca se escribe a disco y refleja un cambio en un RP o en el registro sin reiniciar el servidor (Task 7).

---

## File Structure

- `tools/simulador/mc/nucleo.js`: estado compartido (`sim`): reloj de ticks (`sim.tick`), buses de eventos, jugadores, propiedades dinámicas, registro de "no simulado", registro de formularios abiertos.
- `tools/simulador/mc/no_simulado.js`: `crearNoSimulado(nombre)`, `resumenNoSimulado()` (y `crearModuloSeguro` solo si lo consume algo, ver Task 2).
- `tools/simulador/mc/server.js`: sustituto de `@minecraft/server`.
- `tools/simulador/mc/server-ui.js`: sustituto de `@minecraft/server-ui`.
- `tools/simulador/especificadores.js`: mapa especificador a ruta de módulo simulado y `generarImportMap(base)`.
- `tools/simulador/node_hooks.mjs` y `node_registro.mjs`: hook de resolución síncrono (`module.registerHooks`) que aplica el mapa; único sitio que lo registra.
- `tools/simulador/rutas.mjs`: `rutaExterna(rel)` isomorfo (sin `fs`).
- `tools/simulador/escenario.mjs`: `validarEscenario`, `cargarEscenario`, `listarEscenarios` (solo Node; valida en disco).
- `tools/simulador/arranque.js`: `ejecutarEscenario(escenario, entorno)` isomorfo.
- `tools/simulador/servidor.mjs`: `resolverRuta`, `crearServidor` (incluye el enrutador en memoria).
- `tools/simulador/cli.mjs`: CLI (`<escenario>`, `--headless`, `--puerto`).
- `tools/simulador/headless.mjs`: ejecución sin navegador con traza JSON (siempre en proceso hijo; usada por pruebas y CLI).
- `tools/simulador/web/index.html`, `app.js`, `modo_texto.js`, `panel.js`.
- `tools/simulador/escenarios/demo_warland_ui.mjs`, `menu_muestra.mjs`, `exp_journal.mjs`, `_plantilla.mjs`.
- `tools/simulador/muestras/menu_muestra.ui.json` y `menu_muestra.js` (código de apertura con la SDK).
- `tools/simulador/README.md`, `DIFERENCIAS.md`.
- Pruebas: `tests/sim_nucleo.test.js`, `sim_no_simulado.test.js`, `sim_server.test.js`, `sim_server_ui.test.js`, `sim_resolucion.test.js`, `sim_escenario.test.js`, `sim_servidor.test.js`, `sim_modo_texto.test.js`, `sim_muestras.test.js`, `sim_e2e.test.js`.

---

### Task 1: Núcleo de simulación

**Files:**
- Create: `tools/simulador/mc/nucleo.js`
- Test: `tests/sim_nucleo.test.js`

**Interfaces:**
- Produces (todo desde `nucleo.js`):
  - `export const sim`: singleton con `tick: number` (único campo de reloj; no existe `reloj`; `system.currentTick` lo lee), `players: Map<string, object>`, `world: {props: Map}`, `forms: {abierto: Map<playerId, entrada>, alAbrir?: (entrada) => void}`, `avisos: NoSimuladoEntry[]` con `NoSimuladoEntry = {api: string, cuenta: number, sitio?: string}`, `log: LogEntry[]`, `alReiniciar: (() => void)[]`, `alRegistrar?: (entrada) => void`.
  - `crearBus(): {subscribe(fn): fn, unsubscribe(fn): void, emit(ev): void}` (`emit` aísla excepciones de suscriptores y las anota en `sim.log` con `tipo:'error'`).
  - `sim.programar(fn, ticks, repetir=false): number` (handle) y `sim.cancelar(handle): void`.
  - `sim.avanzar(ticks=1): void` síncrono, ejecuta lo vencido en orden (solo para pruebas del núcleo y de código sin promesas).
  - `sim.avanzarAsync(ticks=1): Promise<void>`: como `avanzar` pero cede con `await new Promise(setImmediate)` entre ticks (en navegador, `setTimeout(0)` como alternativa isomorfa) para que corran las microtareas del coordinador real. Es lo que usan `ejecutarEscenario`, el panel y `headless.api`.
  - `sim.esperarHasta(pred: () => boolean, maxTicks: number): Promise<boolean>`: avanza con `avanzarAsync(1)` hasta que `pred()` sea verdadero o se agoten `maxTicks`; devuelve si se cumplió. Las pruebas esperan con esto, nunca con un número fijo de ticks.
  - `sim.registrar(tipo: string, datos: object): void` añade a `sim.log` (`{tick, tipo, ...datos}`) y notifica a `sim.alRegistrar` (callback opcional, lo usa el panel).
  - `sim.reiniciar(): void` limpia todo (jugadores, buses, temporizadores, log, avisos), pone `sim.tick = 0` y ejecuta cada callback de `sim.alReiniciar` (Task 4 registra ahí el cierre de formularios pendientes).

- [ ] **Step 1: Write the failing test** en `tests/sim_nucleo.test.js`: `avanzar(5)` dispara un `runTimeout` programado a 3 ticks exactamente en el tick 3; un intervalo de 2 ticks se ejecuta en 2 y 4 y no tras `cancelar`; `crearBus` entrega a todos los suscriptores y una excepción de uno no impide al siguiente y queda en `sim.log`; `reiniciar()` deja `sim.tick === 0`, jugadores vacíos y temporizadores cancelados, y ejecuta los callbacks de `sim.alReiniciar`; `avanzarAsync(3)` deja correr una promesa encadenada entre ticks (un `await` dentro de un temporizador observa el tick siguiente); `esperarHasta` devuelve `true` al cumplirse el predicado y `false` tras `maxTicks`.
- [ ] **Step 2: Run** `node --test tests/sim_nucleo.test.js`. Expected: FAIL (módulo no existe).
- [ ] **Step 3: Implement** `nucleo.js` con las firmas de Interfaces; reloj lógico (sin `setInterval`: el navegador y el headless llaman a `avanzarAsync`).
- [ ] **Step 4: Run** el mismo comando. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/mc/nucleo.js tests/sim_nucleo.test.js
git commit -m "Simulador F1: núcleo de simulación (ticks, buses, registro)"
```

### Task 2: Política "no simulado" (Proxy)

**Files:**
- Create: `tools/simulador/mc/no_simulado.js`
- Test: `tests/sim_no_simulado.test.js`

**Interfaces:**
- Consumes: `sim.avisos`, `sim.registrar` (Task 1).
- Produces:
  - `crearNoSimulado(nombre: string, sitio?: string): any`: Proxy. Regla de conteo: se cuenta solo la llamada (`apply`); leer una propiedad que no se llama no cuenta, y devuelve un Proxy hijo (`nombre.prop`). El primer acceso al módulo/objeto raíz (la creación con `crearNoSimulado`) cuenta una vez. Una entrada por API en `sim.avisos` (`{api, cuenta, sitio?}`, el recuento se incrementa). Por tanto `ns = crearNoSimulado('x'); ns.foo.bar(1)` da `{api:'x', cuenta:1}` y `{api:'x.foo.bar', cuenta:1}`; dos llamadas a `ns.foo.bar` dan `cuenta:2` en `x.foo.bar`. `then` devuelve `undefined` (no es thenable; `await ns` resuelve a `ns` sin colgarse) y `toJSON` devuelve `undefined`. `toString`/`Symbol.toPrimitive`/`valueOf`/iteración/comparación de resultado lanzan `Error` con mensaje `"No simulado: <api> (usado el resultado en <sitio>). Simúlalo en tools/simulador/mc/ o evita usar su valor."`; `sitio` se obtiene de la pila de llamadas (nombre del archivo del llamador). `inspect` no lanza.
  - `crearModuloSeguro(base: object, nombreModulo: string): object`: Proxy de módulo que devuelve `crearNoSimulado(`${nombreModulo}.${clave}`)` para un export inexistente. Solo se conserva si lo consume algo (p. ej. el objeto `server` de un `ctx` o de un escenario); no es aplicable a módulos cargados por el import map ni por el hook (ver Global Constraints). Si Tasks 3 a 10 no encuentran consumidor, se elimina en esta misma tarea y de Interfaces.
  - `resumenNoSimulado(): NoSimuladoEntry[]` = `[...sim.avisos].sort` por cuenta descendente (sin duplicar lógica de conteo).

- [ ] **Step 1: Write the failing test**: `ns.foo.bar(1)` no lanza y `resumenNoSimulado()` contiene `{api:'x.foo.bar', cuenta:1}` y `{api:'x', cuenta:1}` (números explícitos); dos llamadas a la misma API dan `cuenta: 2` sin duplicar entradas y leer `ns.foo.bar` sin llamar no suma; `await crearNoSimulado('x')` termina (timeout de 100 ms en la prueba) y resuelve al propio Proxy; `JSON.stringify({a: ns})` no lanza; `` `${ns}` ``, `ns + 1`, `[...ns]` y `if (ns.a > 3)` lanzan un `Error` cuyo mensaje contiene `No simulado: x.a`; el mensaje contiene el nombre de archivo del llamador (`sim_no_simulado.test.js`); `crearModuloSeguro({a:1},'m').b` es un Proxy y `.a === 1` (si se conserva).
- [ ] **Step 2: Run** `node --test tests/sim_no_simulado.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** con `Proxy` sobre una función destino (para poder `apply`); la frontera "uso del resultado" es la de las trampas de coerción listadas en Interfaces.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/mc/no_simulado.js tests/sim_no_simulado.test.js
git commit -m "Simulador F1: política de APIs no simuladas (Proxy)"
```

### Task 3: `@minecraft/server` simulado

**Files:**
- Create: `tools/simulador/mc/server.js`
- Test: `tests/sim_server.test.js`

**Interfaces:**
- Consumes: `sim`, `crearBus` (Task 1); `crearNoSimulado` (Task 2).
- Produces (exports con los nombres de la API real): `world` (`getAllPlayers()`, `getPlayers({name?})`, `getDynamicProperty/setDynamicProperty`, `afterEvents`/`beforeEvents` con buses nombrados bajo demanda, incluidos `playerLeave` (con `subscribe`), `playerDimensionChange`, `itemUse`), `system` (`currentTick` que lee `sim.tick`, `run`, `runTimeout`, `runInterval`, `clearRun`, `sendScriptEvent(id, message)` que entrega a `afterEvents.scriptEventReceive` con `sourceType = ScriptEventSource.Server` y registra `tipo:'scriptevent'` en `sim.log`, `afterEvents.scriptEventReceive`, `beforeEvents.startup` con `itemComponentRegistry`/`customCommandRegistry` mínimos que solo registran), `ScriptEventSource` (`Server`, `Entity`, `Block`, `NPCDialogue`), `Player` (clase; `id`, `name`, `isValid` (propiedad que pasa a `false` al salir del mundo), `dimension.id`, `sendMessage`, `onScreenDisplay.setActionBar`, `get/setDynamicProperty`, `getComponent('minecraft:inventory')` con contenedor simple, `playSound` solo registro), `ItemStack`, `GameMode`, `EquipmentSlot`, `CommandPermissionLevel`, `PlayerPermissionLevel`, `EntityTypes`, y la fábrica auxiliar `crearJugador({id, name, dimension, propiedades, inventario}): Player` que lo añade a `sim.players`. Auxiliar de pruebas/panel: `emitirScriptEvent(id, message, {sourceType, sourceEntity})` (origen distinto de `Server`, para el banco de la demo; registra `tipo:'scriptevent'` en `sim.log`, de donde el panel deriva sus eventos).
- Los exports ausentes que el código real importe se añaden a mano como `export const X = crearNoSimulado('server.X')` al detectarlos en Task 10; la prueba estática de Step 1 los detecta antes de ejecutar. No existe "todo export no listado devuelve un Proxy" (imposible en ESM estático).
- `Player.sendMessage`/`setActionBar` registran en `sim.log` (`tipo:'chat'`/`'actionbar'`); `playSound` registra `tipo:'sonido'`.

- [ ] **Step 1: Write the failing test**: `system.runTimeout(fn, 2)` + `sim.avanzar(2)` ejecuta `fn`; `system.sendScriptEvent('warland_ui:x','m')` llega al suscriptor de `afterEvents.scriptEventReceive` con `{id, message, sourceType: ScriptEventSource.Server}` y queda `tipo:'scriptevent'` en el log; `emitirScriptEvent(..., {sourceType: ScriptEventSource.Entity, sourceEntity: p})` entrega `sourceEntity instanceof Player`; `crearJugador({...}).setDynamicProperty('k', 3)` y `getDynamicProperty('k') === 3` (y `undefined` si no existe); `world.getAllPlayers()` incluye al jugador y `getPlayers({name})` filtra; `sendMessage` aparece en `sim.log` con `tipo:'chat'`; `world.afterEvents.playerLeave.subscribe(fn)` no lanza; `p.isValid === true` y `getComponent('minecraft:inventory')` devuelve un contenedor; `system.beforeEvents.startup.subscribe` recibe el evento con los registros mínimos tras `avanzar(1)`; tras `sim.reiniciar()` `world.getAllPlayers()` está vacío. **Prueba estática**: leer con regex los `import {…} from '@minecraft/server'` y `'@minecraft/server-ui'` de los archivos del BP compilado de Warland UI (`addon/behavior_packs/scripts/**/*.js`) y exigir que cada nombre exista como export en `mc/server.js`/`mc/server-ui.js` (el error nombra archivo y símbolo). La misma comprobación se aplica en Task 10 al código del addon de Experiencias.
- [ ] **Step 2: Run** `npx tsc && node --test tests/sim_server.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `server.js` (sin APIs de Node ni DOM; isomorfo). Contrastar nombres de miembros con `node_modules/@minecraft/server/index.d.ts`.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/mc/server.js tests/sim_server.test.js
git commit -m "Simulador F1: @minecraft/server simulado mínimo"
```

### Task 4: `@minecraft/server-ui` simulado

**Files:**
- Create: `tools/simulador/mc/server-ui.js`
- Test: `tests/sim_server_ui.test.js`

**Interfaces:**
- Consumes: `sim` (incluye `sim.alReiniciar`, `sim.forms.alAbrir`), `Player` (Task 3).
- Produces:
  - `ActionFormData` (`title(t)`, `body(t)`, `button(text, iconPath?)`, `divider()/header()/label()` como no-op que se anotan en el modelo, `show(player): Promise<{canceled, selection?, cancelationReason?}>`). `title/body/button` aceptan `string` o `RawMessage` y guardan siempre texto: `{text}` tal cual, `{translate}` como su clave, `{rawtext:[…]}` concatenado; cualquier otra forma se guarda como `[RawMessage]` y registra un aviso. `MessageFormData` y `ModalFormData` solo son clases que lanzan `No simulado ... (F3)` al hacer `show()`. `FormCancelationReason` (`UserBusy`, `UserClosed`), `uiManager` (`closeAllForms(player)`).
  - `show()` crea una entrada `FormularioAbierto {id, playerId, tipo:'action', titulo, cuerpo, botones:[{texto, icono}], resolver}` en `sim.forms.abierto`, registra `sim.registrar('formulario', ...)`, llama a `sim.forms.alAbrir?.(entrada)` y, si ya hay uno abierto para ese jugador, devuelve de inmediato `{canceled:true, cancelationReason:'UserBusy'}` sin sustituir el abierto (comportamiento del cliente real).
  - `responder(playerId, indice, formId?)`: resuelve `{canceled:false, selection: indice}` y limpia la entrada (índice fuera de rango lanza `RangeError` claro). Si se da `formId` y no coincide con el abierto, no hace nada y registra `tipo:'error'` (evita responder al formulario siguiente de una navegación). Sin formulario abierto tampoco hace nada y registra `tipo:'error'`. `cerrar(playerId)`: resuelve `{canceled:true, cancelationReason:'UserClosed'}`; `uiManager.closeAllForms(player)` equivale a `cerrar`. `formularioAbierto(playerId): FormularioAbierto | undefined`. Todas resuelven una sola vez.
  - Al cargarse añade a `sim.alReiniciar` el cierre de todos los pendientes como `UserClosed`.

- [ ] **Step 1: Write the failing test**: `show()` queda pendiente hasta `responder(p.id, 1)` y resuelve `{canceled:false, selection:1}`; `cerrar` resuelve `UserClosed`; segundo `show()` con uno abierto resuelve `UserBusy` y el primero sigue abierto; `closeAllForms` resuelve el pendiente; `responder` dos veces no re-resuelve ni lanza la segunda y deja `tipo:'error'` en el log; `responder(p.id, 0, 'otro-id')` con id distinto no resuelve y registra error; índice 9 en un formulario de 2 botones lanza `RangeError` y el formulario sigue abierto; `sim.reiniciar()` con un `show()` pendiente lo resuelve `UserClosed` (Review Focus 4); `button('x','textures/a')` conserva el icono; `MessageFormData`/`ModalFormData` `.show()` lanza `No simulado`; `title({rawtext:[{text:'a'},{translate:'k'}]})` se guarda como texto `ak`; `sim.forms.alAbrir` recibe cada formulario nuevo.
- [ ] **Step 2: Run** `node --test tests/sim_server_ui.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `server-ui.js`; contrastar `ActionFormData` y `FormCancelationReason` con `node_modules/@minecraft/server-ui/index.d.ts`.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/mc/server-ui.js tests/sim_server_ui.test.js
git commit -m "Simulador F1: @minecraft/server-ui simulado (show, UserBusy, cierre)"
```

### Task 5: Import map y hook de resolución de Node

**Files:**
- Create: `tools/simulador/especificadores.js`, `tools/simulador/node_hooks.mjs`, `tools/simulador/node_registro.mjs`
- Test: `tests/sim_resolucion.test.js`

**Interfaces:**
- Produces:
  - `ESPECIFICADORES: {'@minecraft/server': 'mc/server.js', '@minecraft/server-ui': 'mc/server-ui.js'}` (rutas relativas a `tools/simulador/`).
  - `generarImportMap(baseUrl: string): {imports: Record<string,string>}` con `baseUrl` tipo `/sim/` (el servidor sirve `tools/simulador/` bajo `/sim/`).
  - `node_hooks.mjs` exporta `resolve(specifier, context, nextResolve)` síncrono que redirige los dos especificadores a `file://` de los módulos simulados.
  - `node_registro.mjs` es el único sitio que registra el hook: `module.registerHooks({resolve})` de `node:module` (síncrono, mismo hilo, sin el aviso DEP0205 de `module.register`). Es idempotente (un segundo `import` no registra de nuevo; guarda en `globalThis`). Se usa con `node --import tools/simulador/node_registro.mjs` o con `await import('./node_registro.mjs')` antes de cualquier otro import (`headless.mjs`).
  - Los módulos simulados se cargan una sola vez por proceso, de modo que `sim` es compartido entre el addon y el simulador.

- [ ] **Step 1: Write the failing test**: `generarImportMap('/sim/')` devuelve `{imports: {'@minecraft/server': '/sim/mc/server.js', '@minecraft/server-ui': '/sim/mc/server-ui.js'}}`; un proceso hijo (`child_process.execFileSync(process.execPath, ['--import', 'tools/simulador/node_registro.mjs', '-e', ...])`) que hace `import('@minecraft/server')` obtiene un módulo con `ScriptEventSource`, comparte `sim` con `import('tools/simulador/mc/nucleo.js')` (misma instancia: crea un jugador por un lado y lo ve por el otro), y su `stderr` no contiene `DEP0205`; importar `node_registro.mjs` dos veces en el hijo no falla ni duplica el hook; un especificador no mapeado (`node:path`) sigue resolviendo normal.
- [ ] **Step 2: Run** `node --test tests/sim_resolucion.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los tres archivos con `module.registerHooks`.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/especificadores.js tools/simulador/node_hooks.mjs tools/simulador/node_registro.mjs tests/sim_resolucion.test.js
git commit -m "Simulador F1: import map y hook de resolución para @minecraft/*"
```

### Task 6: Escenarios y ejecutor con el coordinador real

**Files:**
- Create: `tools/simulador/rutas.mjs`, `tools/simulador/escenario.mjs`, `tools/simulador/arranque.js`
- Test: `tests/sim_escenario.test.js`

**Interfaces:**
- Consumes: `sim` (`avanzarAsync`, `esperarHasta`), `crearJugador`, `emitirScriptEvent` (Task 3); `responder`, `cerrar`, `formularioAbierto` (Task 4).
- Produces:
  - `rutas.mjs` (isomorfo, sin `fs`): `rutaExterna(rel): string` = `<WARLAND_EXTERNAL_ROOT ?? DEFAULT_EXTERNAL_ROOT>/<rel>` leyendo `globalThis.process?.env?.WARLAND_EXTERNAL_ROOT` y con el mismo valor por defecto que `tools/router/cli.mjs` (`<raíz externa>`); en navegador devuelve la ruta tal cual y no se usa (el servidor da `urlAddon`). Los escenarios importan `../rutas.mjs`, nunca `../escenario.mjs`.
  - Formato de escenario (objeto `export default` de un `.mjs`): `{nombre, descripcion, addon?: {scripts, rp?}, rutas?, jugador: {id, name, dimension, propiedades?, inventario?}, mundo?: {tick?, propiedades?}, arranque?(ctx), abrir(ctx), pantalla?}`. En F1 `rutas`, `pantalla` y otros campos del spec de F2+ (`mundo.faseLunar`) se aceptan, se ignoran y `validarEscenario` registra un aviso por cada uno; nunca los rechaza. `addon` es opcional (la demo no lo necesita).
  - `ctx = {importar(rutaRelativaAScripts): Promise<module>, jugador: Player, sim, emitirScriptEvent, wlui: {raiz, importar(rel): Promise<module>}, simulador: {importar(rel): Promise<module>}}`. `ctx.importar` es relativo a `addon.scripts`; `ctx.wlui.importar` es relativo al BP compilado de Warland UI (p. ej. `sdk/bedrock.js`); `ctx.simulador.importar` es relativo a `tools/simulador/` (p. ej. `muestras/menu_muestra.js`).
  - `validarEscenario(obj, origen?): void` (en `escenario.mjs`, Node) lanza `Error` con mensaje que nombra el campo (`jugador.id`, `addon.scripts`…) y el archivo; comprueba que existan `addon.scripts` y `addon.rp` en disco (mensaje: `Escenario <nombre>: addon.scripts no existe: <ruta>. Compila el addon (p. ej. su build.py) antes de simular.`).
  - `cargarEscenario(nombre, {dir}): Promise<Escenario>` (por nombre de archivo sin `.mjs`; error claro y lista de disponibles si no existe); `listarEscenarios({dir}): string[]` (ignora los que empiezan por `_`).
  - `ejecutarEscenario(escenario, entorno): Promise<{jugador, ctx}>` en `arranque.js` (isomorfo). `entorno = {importar(url): Promise<module>, urlWlui: string, urlSim: string, urlAddon?: string}` (`urlSim` es la base de `tools/simulador/`: `file://…/` en Node, `/sim/` en navegador). Orden: `sim.reiniciar()`, crear jugador y propiedades de mundo, importar el BP real de Warland UI (`<urlWlui>/src/main.js`; registra coordinador, diagnóstico y banco), `arranque(ctx)` si existe, `await sim.avanzarAsync(1)` para que corran los `startup` y los registros diferidos de la SDK, y finalmente `abrir(ctx)`. Una excepción de `abrir` o `arranque` se relanza con el nombre del escenario como prefijo. Toda instalación que envía scriptevents (p. ej. `installJournalUI`) va en `arranque`, no en `abrir`, para que el avance de ticks la procese antes.

- [ ] **Step 1: Write the failing test** (cada ejecución de escenario en un proceso hijo propio con `tools/simulador/node_registro.mjs`; pruebas de validación puras en el proceso de prueba): `validarEscenario({nombre:'x'})` lanza con `jugador` en el mensaje; escenario con `addon.scripts` inexistente lanza con la ruta y `addon.scripts` (Review Focus 1); un escenario con `pantalla` y `mundo.faseLunar` valida y registra avisos; `cargarEscenario('no_existe')` lanza listando disponibles; `rutaExterna('x')` respeta `WARLAND_EXTERNAL_ROOT` y el módulo `rutas.mjs` se importa sin `fs` (no contiene `from 'node:fs'`/`'fs'`); hijo 1: `ejecutarEscenario` de un escenario mínimo con `abrir` que usa `warlandUI('t')` real (importado con `ctx.wlui.importar('sdk/bedrock.js')`) abre un formulario y `await sim.esperarHasta(() => formularioAbierto(jugador.id), 60)` es `true`. Hijo 2 (prueba `busy`, criterio F1): con el menú de `t` abierto y concedido, un segundo addon (`warlandUI('u')`) llama `open`; leyendo `TIMEOUTS` de `sdk/runtime.ts` (`busyRetries: 3`, `busyDelayTicks: 5`) se afirma exactamente que su promesa resuelve `{ok:false, reason:'user_busy'}` tras exactamente `busyRetries` reintentos con `UserBusy` observado (3 `show()` rechazados contados vía `sim.log`), dentro de `busyRetries * busyDelayTicks` ticks más el margen de `openTicks`; el formulario de `t` sigue abierto durante ese tiempo, y tras `cerrar` un nuevo `open` de `u` obtiene la sesión. Un `responder` con `formId` de un formulario ya cerrado no pulsa el siguiente.
- [ ] **Step 2: Run** `npx tsc && node --test tests/sim_escenario.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los tres archivos. `escenario.mjs` resuelve rutas de escenario contra `process.cwd()` y valida rutas en disco; `rutas.mjs` aloja `rutaExterna` para que los escenarios no escriban rutas relativas frágiles ni arrastren código solo-Node al navegador.
- [ ] **Step 4: Run**. Expected: PASS. Si el compilado del BP no existe, la prueba falla con mensaje que indica `npx tsc`.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/rutas.mjs tools/simulador/escenario.mjs tools/simulador/arranque.js tests/sim_escenario.test.js
git commit -m "Simulador F1: escenarios y ejecutor con el coordinador real"
```

### Task 7: Servidor local, CLI y enrutador en memoria

**Files:**
- Create: `tools/simulador/servidor.mjs`, `tools/simulador/cli.mjs`, `tools/simulador/headless.mjs`, `tools/simulador/web/index.html` (esqueleto con el marcador del import map; Task 8 lo completa)
- Modify: `package.json` (añadir `"simular": "tsc && node tools/simulador/cli.mjs"` y `"simular:rapido": "node tools/simulador/cli.mjs"`; cambiar `"test"` a `"tsc && tsc -p tsconfig.test.json && node --test .test/tests/*.test.js"`)
- Test: `tests/sim_servidor.test.js`

**Interfaces:**
- Consumes: `generarImportMap` (Task 5), `cargarEscenario`/`listarEscenarios` (Task 6), `sim.avanzarAsync`/`esperarHasta` (Task 1); del enrutador existente `loadRegistry` (`tools/router/registry.mjs`), `REGISTRY_PATH` y `resolveRps` (`tools/router/cli.mjs`) y `buildServerForm`/`serializeServerForm` (`tools/router/generate.mjs`).
- Produces:
  - `resolverRuta(urlPath: string, raices: {sim, wlui, addon?}): {archivo: string, tipo: string} | null`: `/` y `/index.html` a `web/index.html` con el import map inyectado por el servidor (no por esta función); `/sim/*` a `tools/simulador/*` (solo `.js`, `.mjs`, `.html`, `.css`, `.json`; incluye `/sim/escenarios/*.mjs`, no hay ruta `/escenarios/`); `/wlui/*` a `addon/behavior_packs/scripts/*`; `/addon/*` a `raices.addon`. Decodifica porcentajes y rechaza (devuelve `null`) segmentos vacíos (`//`), `.`/`..`, `\`, byte nulo tras decodificar y rutas absolutas; comprueba con `fs.realpathSync` que el resultado queda dentro de la raíz real (enlaces simbólicos en `node_modules` de Experiencias). `tipo` es el `Content-Type` (`text/javascript` para `.js`/`.mjs`). `raices.escenarios` solo se admite como parámetro de `crearServidor` para pruebas.
  - `crearServidor({escenario, puerto=0, host='127.0.0.1', raices?}): Promise<{url, cerrar(), direccion}>` solo escucha en `127.0.0.1` (`direccion` es la IP real enlazada); `GET /api/escenarios` devuelve `listarEscenarios`; `GET /api/escenario` devuelve `{nombre, descripcion, jugador, urlAddon, urlWlui}`; la página se sirve con `<script type="importmap">` generado con `generarImportMap('/sim/')`; 404 con texto plano para lo demás; 405 a métodos distintos de GET.
  - **Enrutador en memoria** (para que nadie regenere a mano mientras diseña): `GET /api/router` calcula, en cada petición (sin caché), `buildServerForm(registry, resolveRps(registry, {cwd, externalRoot}))` con `registry = loadRegistry(REGISTRY_PATH)` y los RP actuales (`WARLAND_EXTERNAL_ROOT` o el valor por defecto) y devuelve `{json: serializeServerForm(doc), huella}` donde `huella` es el `sha256` del JSON. Si falta un RP o el registro es inválido, responde 500 con el mensaje del error del enrutador (nunca un enrutador viejo en silencio). El servidor **nunca escribe** `addon/resource_packs/ui/server_form.json` ni nada en el servidor de pruebas instalado; el archivo en disco sigue siendo salida de `npm run router`. En F1 el simulador solo expone este JSON (se pinta en F2); la entrega es que el resultado esté en memoria, fresco y verificable. `app.js` (Task 8) consulta `/api/router` al cargar y muestra la huella en el panel, de modo que un cambio en un RP o en `registro/consumidores.json` se ve al recargar la página sin ningún comando.
  - `headless.mjs`: `ejecutarHeadless(nombre, {pasos}): Promise<TrazaHeadless>` donde `pasos` es una función `(api) => Promise<void>` con `api.formulario()` (= `esperarHasta(formularioAbierto, 60 ticks)`; si no aparece lanza `no apareció formulario en 60 ticks` con las últimas entradas de `log`), `api.pulsar(indice)` (usa `responder` con el `id` del formulario actual y luego `avanzarAsync`), `api.cerrar()`, `api.avanzar(ticks)` (= `avanzarAsync`); `TrazaHeadless = {formularios: {titulo, cuerpo, botones}[], errores: string[], noSimulado: {api,cuenta}[], log}`. Hace `await import('./node_registro.mjs')` antes de cualquier otro import. Siempre se ejecuta en un proceso hijo propio por escenario (como Task 10), nunca dos escenarios en el mismo proceso.
  - `cli.mjs`: `node tools/simulador/cli.mjs <escenario> [--headless] [--puerto N]`; sin escenario o con uno desconocido imprime la lista y sale con 1; sin `--headless` arranca el servidor, imprime la URL (y `xdg-open` por `child_process` si existe, tolerando su ausencia).

- [ ] **Step 1: Write the failing test**: `resolverRuta('/sim/mc/server.js', raices).tipo` contiene `javascript` y apunta dentro de `tools/simulador`; `/sim/../../package.json`, `/sim/%2e%2e/%2e%2e/package.json`, `/addon/../x`, `/addon//etc/passwd` (con una `raices.addon` real, no `undefined`), `/addon/a\b` y `/sim/mc/server.js%00.png` devuelven `null` (Review Focus 2); un enlace simbólico creado en un directorio temporal que apunta fuera de la raíz devuelve `null`; `/sim/node_hooks.mjs` también se sirve pero `/sim/README.md` no; `crearServidor` en puerto 0 con un directorio `escenarios` temporal que contiene un escenario de prueba (no `demo_warland_ui`, que aún no existe): `GET /` responde 200 con `importmap` que contiene `/sim/mc/server.js`, `GET /api/escenarios` incluye el nombre del escenario temporal, `POST /` da 405, y `direccion === '127.0.0.1'`; **enrutador en memoria**: `GET /api/router` responde 200 con JSON y una `huella`; con un registro y un RP temporales, si se edita el RP (o el registro) entre dos peticiones la `huella` cambia sin reiniciar el servidor; si el RP desaparece responde 500 con el mensaje; tras todas las peticiones el hash de contenido de `addon/resource_packs/ui/` es idéntico al de antes (no se escribió nada).
- [ ] **Step 2: Run** `node --test tests/sim_servidor.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los cuatro archivos y las líneas de `package.json`.
- [ ] **Step 4: Run**. Expected: PASS; además `npm run simular` sin argumentos termina con código 1 y lista los escenarios (ejecuta `tsc` completo; documentado en el README, `simular:rapido` lo evita).
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/servidor.mjs tools/simulador/cli.mjs tools/simulador/headless.mjs tools/simulador/web/index.html package.json tests/sim_servidor.test.js
git commit -m "Simulador F1: servidor local, CLI, modo headless y enrutador en memoria"
```

### Task 8: Modo texto y panel lateral básico

**Files:**
- Create: `tools/simulador/web/modo_texto.js`, `tools/simulador/web/panel.js`, `tools/simulador/web/app.js`
- Modify: `tools/simulador/web/index.html` (completa el esqueleto de Task 7)
- Test: `tests/sim_modo_texto.test.js`

**Interfaces:**
- Consumes: `formularioAbierto`, `responder`, `cerrar`, `sim.log`, `sim.avanzarAsync`, `resumenNoSimulado`, `ejecutarEscenario`, `emitirScriptEvent`; `GET /api/router` (Task 7).
- Produces (puros, sin DOM, en `modo_texto.js` y `panel.js`):
  - `modeloFormulario(form): {marca: {addonId, interfaceId}|null, titulo: string, cuerpo: string, botones: {indice, texto, icono?}[]}`: separa la marca con `parseMark` de `sdk/protocol.ts` (compilado en `/wlui/sdk/protocol.js`; devuelve `undefined` si no hay marca válida, que se traduce a `marca: null`) y quita de lo mostrado solo los códigos `§.` con un `quitarCodigos` local (no usa `stripCodes` de `sdk/tokens.ts`, que además cambia `[`/`]` por `(`/`)`); título sin marca o con marca desconocida devuelve `marca: null` y el título tal cual (Review Focus 5); formulario sin botones devuelve `botones: []`. Un `[x]` en el cuerpo se conserva.
  - `textoPlano(modelo): string` (para headless y para el volcado del panel).
  - `modeloPanel({log, noSimulado}): {chat: string[], actionbar: string[], sonidos: string[], noSimulado: {api,cuenta}[], eventos: string[]}`; `eventos` se deriva de las entradas `log` con `tipo:'scriptevent'` (las registra `sendScriptEvent`/`emitirScriptEvent`); no hay parámetro `coordinador`.
  - `app.js` (DOM, sin prueba automática): carga `/api/escenario`, importa módulos con `import()` vía import map (solo rutas `/sim/`, `/wlui/`, `/addon/`), ejecuta `ejecutarEscenario`, pinta cada formulario (título, cuerpo, botones como `<button>`), con botón "Cerrar (X/Esc)" que llama `cerrar`, tecla Esc, botón "Reiniciar" que hace `location.reload()` (un proceso/página por escenario), avance de ticks con `setInterval(() => sim.avanzarAsync(1), 50)` y el panel actualizado en cada `sim.registrar`; campo "scriptevent" (id + mensaje) con botón "Disparar" que llama a `emitirScriptEvent` con `sourceEntity` = jugador (cubre la "vuelta" a la demo: reabrir con `warland_ui:test abrir player 0`; sin prueba automática, comprobación manual); muestra la huella del enrutador de `/api/router` y "modo texto: sin JSON UI (F2)". La edición de datos de jugador/mundo en el panel queda para F2 (anotarlo en el README).

- [ ] **Step 1: Write the failing test**: título `[WLUI1|exp|journal]§lPortada` produce `marca {addonId:'exp', interfaceId:'journal'}` y `titulo 'Portada'`; título sin marca `Hola` da `marca null`; título con marca de versión desconocida `[WLUI9|a|b]X` da `marca null` y el título intacto; cuerpo `Pulsa [x] §cya` queda `Pulsa [x] ya` (conserva `[x]`, quita `§c`); botones con icono conservan `icono`; formulario sin botones da `botones: []` y `textoPlano` lo dice (`(sin botones)`); `modeloPanel` agrupa `chat`, `actionbar` y `sonido` desde un `log` de ejemplo, deriva `eventos` de entradas `tipo:'scriptevent'` y ordena `noSimulado` por cuenta. Comprobación estática mínima: `web/index.html` contiene el marcador del import map y `app.js` solo importa rutas que empiezan por `/sim/` (o `/wlui/`, `/addon/`, resueltas por el import map), sin otros orígenes.
- [ ] **Step 2: Run** `node --test tests/sim_modo_texto.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los cuatro archivos; `app.js` e `index.html` mínimos, sin framework, sin estilos de Mojang.
- [ ] **Step 4: Run**. Expected: PASS. Comprobación manual en el informe de la tarea 11 (no es criterio automático): `npm run simular -- demo_warland_ui` abre la URL impresa, se ve el formulario, el import map real del navegador resuelve `import()` dinámico y los imports relativos `.js` del addon (spec §14; sin prueba automática posible), "Disparar" reabre la demo y editar un RP o el registro y recargar cambia la huella del enrutador.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/web tests/sim_modo_texto.test.js
git commit -m "Simulador F1: modo texto y panel lateral básico"
```

### Task 9: Escenarios de la demo de Warland UI y del menú de muestra

**Files:**
- Create: `tools/simulador/escenarios/demo_warland_ui.mjs`, `tools/simulador/escenarios/menu_muestra.mjs`, `tools/simulador/muestras/menu_muestra.ui.json`, `tools/simulador/muestras/menu_muestra.js`
- Test: `tests/sim_muestras.test.js`

**Interfaces:**
- Consumes: `ejecutarHeadless` (Task 7), `ctx.wlui.importar` y `ctx.simulador.importar` (Task 6), `validateSpec` de `tools/ui/schema.mjs` (recibe el documento; ver `tests/ui_schema.test.js` para la forma de uso), `emitirScriptEvent` (Task 3).
- Produces:
  - `demo_warland_ui`: jugador `{id:'sim-1', name:'Dark'}`; `abrir` emite `emitirScriptEvent('warland_ui:test', 'abrir player 0', {sourceType: ScriptEventSource.Entity, sourceEntity: jugador})` y espera con `esperarHasta` a que aparezca el formulario de la demo (título con `WLUI-SONDA Demo de Warland UI`, un único botón `Cerrar`); el botón cierra y termina. La "vuelta" a la demo es reabrirla con el campo "Disparar" del panel (Task 8).
  - `muestras/menu_muestra.ui.json`: documento del generador (formato de `tests/fixtures/ui/completo.ui.json`, `addonId: 'muestra'`, `interfaceId: 'menu'`, `namespace: 'muestra_menu'`) con al menos `page`, `buttonList` y `backBar`.
  - `muestras/menu_muestra.js`: `export async function abrirMenuMuestra(jugador, ui)` con la SDK (`ui.page('menu','inicio',…)`, `ui.page('menu','detalle',…)`, `ui.onSelect` que navega con `ui.navigate`/`ui.back` según la SDK real; consultar `sdk/runtime.ts` para los nombres exactos). Se documenta en un comentario qué botón es "volver" (índice y texto) tras leerlo del archivo.
  - `escenarios/menu_muestra.mjs`: `const {abrirMenuMuestra} = await ctx.simulador.importar('muestras/menu_muestra.js'); const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js')` y lo abre.

- [ ] **Step 1: Write the failing test** (un proceso hijo por escenario): `validateSpec(menu_muestra.ui.json)` no lanza y su árbol contiene tipos `page`, `buttonList` y `backBar`; hijo A: `ejecutarHeadless('demo_warland_ui', pasos)` obtiene un formulario cuyo `titulo` contiene `Demo de Warland UI`, `pulsar(0)` (botón `Cerrar`) lo cierra sin errores y `errores` queda vacío; hijo B: `ejecutarHeadless('menu_muestra', pasos)`: formulario `inicio` con botón de entrada, `pulsar(0)` muestra `detalle`, `pulsar(<índice y texto de volver, fijados al leer menu_muestra.js>)` regresa a `inicio`, `cerrar()` termina; en ambos `noSimulado` se compara con `assert.deepEqual` contra la lista exacta esperada de APIs (si no hay ninguna, `deepEqual(noSimulado, [])`; criterio F1: todo alcanzado aparece en el panel).
- [ ] **Step 2: Run** `npx tsc && node --test tests/sim_muestras.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los cuatro archivos. El `.ui.json` debe seguir pasando `npm run ui -- --check` si se registra; no se registra en `registro/consumidores.json` en F1 (el menú de muestra solo se valida con el esquema).
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/escenarios tools/simulador/muestras tests/sim_muestras.test.js
git commit -m "Simulador F1: escenarios de la demo y del menú de muestra"
```

### Task 10: Escenario del cuaderno y prueba de aceptación e2e

**Files:**
- Create: `tools/simulador/escenarios/exp_journal.mjs`
- Modify: `tools/simulador/mc/server.js`, `tools/simulador/mc/server-ui.js` (solo para añadir las APIs que el cuaderno necesite, según lo que revele la ejecución), `tests/sim_server.test.js`, `tests/sim_server_ui.test.js` (un caso por API añadida)
- Test: `tests/sim_e2e.test.js`

**Interfaces:**
- Consumes: `ejecutarHeadless` (Task 7), `rutaExterna` de `tools/simulador/rutas.mjs` (Task 6).
- Produces: escenario `exp_journal`. Datos verificados del código de Experiencias (solo lectura):
  - Compilado en `experiencias/addon/BP/scripts/` (`bedrock/JournalUI.js`, `bedrock/JournalSession.js`, `bedrock/Collection.js`, SDK copiada en `sdk/`); `addon.scripts = rutaExterna('experiencias/addon/BP/scripts')`, `addon.rp = rutaExterna('experiencias/addon/RP')`. Si faltan, el error de Task 6 indica compilar con `experiencias/addon/tools/build.py` (el simulador no lo ejecuta).
  - En el juego el cuaderno se abre por un item con el componente `warland_experiencias:abrir_album` (`registerCollection`, en `system.beforeEvents.startup`), que llama a `openAlbum(p)`; ese camino arrastra `registerRod`, `registerAmbient` y `paused`, así que **el escenario no ejecuta `main.js`**. Equivalente mínimo: en `arranque` (no en `abrir`, porque `installJournalUI` registra y envía scriptevents que necesitan ticks): `const {installJournalUI} = await ctx.importar('bedrock/JournalSession.js'); const {warlandUI} = await ctx.importar('sdk/bedrock.js'); installJournalUI(warlandUI('exp'));`; en `abrir`: `const {openJournal} = await ctx.importar('bedrock/JournalUI.js'); void openJournal(ctx.jugador, () => true);` (la firma real es `openJournal(p, live)`; sin `installJournalUI` el cuaderno caería en `displayLocal`, que no pasa por el coordinador). No se usa `await` sobre `openJournal`: su promesa solo termina al cerrar la sesión.
  - Antes de escribir la prueba se lee `journalPage` en `JournalUI.js` (portada a páginas) y se fijan en la prueba los títulos esperados de la ruta concreta de 3 páginas; si la portada de un libro vacío no permite 3 páginas, el escenario define las propiedades de jugador (`exp:*`) necesarias en `jugador.propiedades` y se documenta. No hay tolerancia de "primer botón que no sea Cerrar/Volver".

- [ ] **Step 1: Write the failing test** (prueba de aceptación de F1; `skip` con advertencia si no existe la raíz externa o `experiencias/addon/BP/scripts`): `ejecutarHeadless('exp_journal', pasos)` en un proceso hijo con `--import tools/simulador/node_registro.mjs`: formulario inicial con `marca {addonId:'exp', interfaceId:'journal'}` y al menos un botón; `pulsar(0)` y se obtiene otro formulario con otro `titulo` (página 2); se pulsa el botón de la página 2 fijado a partir de `journalPage` y se llega a la 3ª página con título distinto de las anteriores (títulos esperados explícitos); el botón de volver regresa a la página anterior; `cerrar()` termina; `errores === []`; todo `noSimulado` registrado aparece en la traza (se imprime en la salida de la prueba) y la prueba falla si hay una excepción no controlada (`unhandledRejection`/`uncaughtException` capturadas en el hijo). Prueba estática: cada `import {…} from '@minecraft/*'` del código del addon de Experiencias (`experiencias/addon/BP/scripts/**/*.js`) existe como export en `mc/server*.js` (error que nombra archivo y símbolo); los `import * as server`/`* as minecraft` solo se documentan (miembros ausentes quedan `undefined`). Segundo caso: un escenario con ruta falsa (no se borra nada en Experiencias) exige el mensaje de Task 6. Último caso: hash de contenido (`crypto.sha256` sobre la lista ordenada de `ruta + tamaño + mtimeMs` de los archivos de `experiencias/addon/src`, `experiencias/addon/BP` y `experiencias/addon/RP`) calculado antes y después de la ejecución: iguales. `git status` se imprime solo como información (esos directorios están sin seguimiento).
- [ ] **Step 2: Run** `npx tsc && node --test tests/sim_e2e.test.js`. Expected: FAIL (escenario inexistente, luego APIs faltantes).
- [ ] **Step 3: Implement** el escenario y **ampliar la API simulada iterando**: ejecutar `npm run simular -- --headless exp_journal`, leer la primera excepción o `No simulado` fatal, añadir esa API a `server.js`/`server-ui.js` (con su caso en `sim_server*.test.js`), repetir hasta que las 3 páginas naveguen. Regla del spec: se simula lo necesario para dibujar o navegar; lo demás se anota como "no simulado" sin fallar. Las APIs añadidas y las anotadas se dejan en el informe de la tarea y Task 11 las vuelca en `tools/simulador/DIFERENCIAS.md`.
- [ ] **Step 4: Run** el mismo comando. Expected: PASS (y `npm test` completo en verde; en una máquina sin Experiencias las pruebas dependientes salen como `skipped` con advertencia).
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/escenarios/exp_journal.mjs tools/simulador/mc tests/sim_e2e.test.js tests/sim_server.test.js tests/sim_server_ui.test.js
git commit -m "Simulador F1: escenario del cuaderno y prueba de aceptación e2e"
```

### Task 11: Guía de uso, plantilla y cierre de la fase

**Files:**
- Create: `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`, `tools/simulador/escenarios/_plantilla.mjs`
- Test: `tests/sim_escenario.test.js` (añadir casos)

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: `_plantilla.mjs` (escenario copiable con comentarios de cada campo; `listarEscenarios` lo ignora por el `_`), `README.md` (cómo ejecutar, `npm run simular` vs `simular:rapido`, escribir un escenario, qué es el modo texto, política "no simulado" y su limitación con `import * as`, dónde compilar cada addon, un proceso por escenario y "Reiniciar" = recarga, el enrutador en memoria y por qué no hay que regenerarlo a mano mientras se diseña, edición de jugador/mundo en el panel para F2, límites de F1) y `DIFERENCIAS.md` (tabla de APIs simuladas, APIs añadidas y anotadas como no simuladas durante F1 según el informe de Task 10, miembros ausentes de `import * as` quedan `undefined`, desfase de entorno y lo que F1 no hace: sin JSON UI, sin texturas).

- [ ] **Step 1: Write the failing test**: `listarEscenarios` no incluye `_plantilla` y sí `demo_warland_ui`, `menu_muestra` y `exp_journal`; `validarEscenario` aplicado a la plantilla con `addon` quitado pasa (la plantilla es válida salvo rutas que el usuario rellena); `README.md` y `DIFERENCIAS.md` existen y el README menciona `npm run simular` y `simular:rapido`.
- [ ] **Step 2: Run** `node --test tests/sim_escenario.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los tres archivos; el README enlaza el spec y este plan, y repite los criterios "Hecho cuando" de F1.
- [ ] **Step 4: Run** verificación final de fase: `npm test` (todo verde; compila el BP primero y las pruebas de Experiencias aparecen como ejecutadas o `skipped` con advertencia), `npx tsc --noEmit` (sin errores), `npm run router -- --check` y `node tools/verify.mjs` (sin cambios por esta fase), y el hash de contenido de `experiencias`, `venue` y `sports_data` (los directorios que existan en la raíz externa) idéntico al calculado antes de empezar. Expected: todo en verde y sin diferencias en addons ajenos.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/README.md tools/simulador/DIFERENCIAS.md tools/simulador/escenarios/_plantilla.mjs tests/sim_escenario.test.js
git commit -m "Simulador F1: guía, plantilla de escenario y registro de diferencias"
```

---

## Self-Review

**Spec coverage (F1 "Hecho cuando"):** `demo_warland_ui` abre y navega: Tasks 6, 9. Menú de muestra con `page`+`buttonList`+`backBar`: Task 9. `exp_journal` 3 páginas sin excepción: Task 10. Segundo `show()` con `busy`/reintento exacto (`node --test`): Tasks 4 y 6. APIs no simuladas en el panel y sin fallo silencioso: Tasks 2, 8, 10. Servidor local + import map: Tasks 5 y 7. Enrutador de Warland UI regenerado en memoria al servir, sin escrituras: Task 7 (Review Focus 6). Minecraft/server-ui simulados: Tasks 3-4. Coordinador real: Task 6. Escenarios + `_plantilla` + README: Tasks 6, 11. Modo texto + panel básico: Task 8. `DIFERENCIAS.md`: Task 11. Fuera de F1 y no planificado: motor JSON UI, texturas, fuente, cliente vanilla, `--nuevo`, recarga en caliente, edición de jugador/mundo en el panel, `MessageFormData`/`ModalFormData` (solo stubs que lanzan "no simulado", F3).

**Lagunas del spec detectadas y decisiones tomadas aquí:**
1. El escenario de ejemplo del spec llama `openJournal(jugador)`, pero la firma real es `openJournal(p, live)` y exige `installJournalUI(warlandUI('exp'))` (en `arranque`) antes; la ruta `../../../../../warland_3/...` del ejemplo es frágil (se usa `rutaExterna` de `rutas.mjs`, isomorfo).
2. El cuaderno no se abre por una función simple: lo hace un componente de item en `system.beforeEvents.startup` tras `registerCollection`, que arrastra el resto del addon; el plan abre con `openJournal` directo y no ejecuta `main.js`.
3. El BP de Warland UI compilado (`addon/behavior_packs/scripts`) está en `.gitignore`: `npm test` ahora compila primero (`tsc && tsc -p tsconfig.test.json …`); `npm run simular` ya incluye `tsc`.
4. El spec no define cómo corre el addon en Node (headless): se añade el hook `module.registerHooks` de Task 5 y un proceso hijo por escenario, porque `sim` y los módulos cacheados no se reejecutan.
5. La demo de Warland UI tiene un solo botón "Cerrar": "ida y vuelta por clic" solo se puede probar reabriéndola con el campo "Disparar" del panel (Task 8, comprobación manual); lo cubre el menú de muestra.
6. Spec §9 ("toda API no simulada devuelve un Proxy") no es realizable para exports ausentes de un `import` ESM estático: se detectan con la prueba estática de Task 3 y se documenta la limitación (miembros ausentes de `import * as` quedan `undefined`).
7. El coordinador real vive de promesas y de `TIMEOUTS` (`registerTicks 20`, `openTicks 10`, `busyRetries 3`, `busyDelayTicks 5`): el reloj síncrono no basta; todo avance con coordinador usa `avanzarAsync`/`esperarHasta`.
8. Experiencias, Venue y Sports están sin seguimiento en git: la comprobación de "no modificado" usa hash de contenido, no `git status`.

**Step scan, tipos y proporción:** nombres usados entre tareas (`sim`, `sim.tick`, `avanzarAsync`, `esperarHasta`, `alReiniciar`, `forms.alAbrir`, `crearJugador`, `emitirScriptEvent`, `formularioAbierto`, `responder(playerId, indice, formId?)`, `cerrar`, `ejecutarEscenario`, `ejecutarHeadless`, `rutaExterna` (en `rutas.mjs`), `ctx.wlui.importar`, `ctx.simulador.importar`, `urlSim`, `parseMark`, `modeloFormulario`, `textoPlano`, `modeloPanel`, `crearServidor` → `{url, cerrar, direccion}`, `/api/router`) coinciden con los bloques Interfaces. Los pasos fijan firmas y valores del spec sin transcribir cuerpos; el plan es de longitud comparable al spec.
