# Recorridos grabados y reproducibles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grabar en la página una secuencia de acciones (clic, rueda, arrastre, tecla, pulsar, cerrar) como JSON versionado y reproducirla en headless con `npm run recorrido`, con traza determinista etiquetada medido/supuesto.

**Architecture:** `recorrido/formato.js` (isomorfo) define y valida el formato v1. `headless.mjs` gana lo mínimo (`tick`, `formularioActual`, `huella`, resultados de `pulsar`/`cerrar`, `via` en `arrastrar`, pantalla forzada). `recorrido/reproducir.mjs` + `recorrido/cli.mjs` reproducen con la `api` headless y construyen la traza. En la página, `entrada_pagina.js` emite acciones por un `alAccion` opcional y `web/recorrido_pagina.js` las acumula, aplica límites y ofrece la descarga; `app.js` lo cablea.

**Tech Stack:** Node ESM + `node --test` (`npm test` = `tsc` + `tsc -p tsconfig.test.json` + `.test/tests/*.test.js`); módulos de `web/` sin `innerHTML`/`cssText`/`node:*`/imports `.mjs`. La página importa el formato con ruta relativa (`../recorrido/formato.js`, servido como `/sim/recorrido/formato.js`; el servidor ya sirve cualquier `.js` bajo `tools/simulador/`).

**Spec:** `warland_api/docs/superpowers/specs/2026-12-17-recorridos-design.md` (v2, decisiones R1-R13 vinculantes).

Rutas relativas a `warland_api/`. `R` = `tools/simulador/render`, `W` = `tools/simulador/web`, `REC` = `tools/simulador/recorrido`, `FIX` = `tests/fixtures/sim/recorrido`. Suite completa: `cd warland_api && npm test`, y otra vez con `WARLAND_EXTERNAL_ROOT=<raíz externa>` (esperado 0 fail, 1 skip). Una sola ejecución de la suite completa a la vez: los implementadores en paralelo corren solo `tsc` y sus propios archivos de test; la suite completa se corre una vez al integrar, antes de T3. Nunca se versiona `node_modules` (enlace simbólico) ni la salida de `tsc` (`.test/`, `dist`).

## Global Constraints

- Guardia web: ningún `web/*.js` usa `innerHTML`, `outerHTML`, `insertAdjacent*`, `cssText` ni `node:*`, ni importa `.mjs` (la vigila `tests/sim_studio_vistas.test.js`). La descarga usa `Blob` + `URL.createObjectURL` + `<a>` creado con `createElement`.
- `render/` y `REC/formato.js` son isomorfos (sin `node:*`); `reproducir.mjs` y `cli.mjs` son solo Node.
- Sin rutas absolutas ni personales en salida, fixtures, tests ni docs: `sinRutas(t, {generico: true})` solo en campos de diagnóstico (`errores[]`, `resultado.error`, `nuevos.log[].texto`, `noSimulado[].api`, `stderr`); los textos visibles (`resumen`, `formulario`, `formularios[]`, `entrada`, `desplazamientos`) pasan por `sinRutas(t, {generico: false})` (el modo genérico rompe `Página 1 /2` y `Usa /hub`); sin contenido de Mojang en fixtures (solo `tests/fixtures/sim/scroll`).
- Traza determinista: claves en orden fijo, números a 2 decimales (`Math.round(v*100)/100`), sin `undefined`, sin `ms` ni relojes: dos ejecuciones dan salida byte-idéntica.
- Sin regresión: `tests/fixtures/sim/inspector/escenas_sha.json` y las salidas existentes de `buscarBoton`, `api.*` y de la CLI de `headless.mjs` no cambian (`pulsar` y `cerrar` solo ganan valor de retorno; `desplazamiento()` solo cambia sin formulario; `alAccion`, `via`, `pantalla` y `alCambiar` son opcionales).
- Tope: último `tick` ≤ 72 000; ≤ 5 000 pasos; ≤ 1 MiB UTF-8. `ms` opcional (finito ≥ 0), nunca en la traza.
- Navegador: humo como `tests/sim_inspector_navegador.test.js` (Brave flatpak o Chromium sin interfaz, perfil temporal, CDP, omitido con aviso sin navegador).
- No tocar `docs/PENDIENTES.md` (lo actualiza quien coordina).

## Contratos cerrados (los usan T1-T6)

- **Pasos** (claves en este orden al serializar): `tipo, tick, <propias>, ms?`. Propias: `clic: x, y, objetivo` (`{indice}` o `null`); `rueda: x, y, muescas, scroll`; `arrastrar: desde, hasta, via, scroll`; `tecla: nombre, scroll`; `pulsar: indice`; `cerrar: -`. `scroll` es cadena 1-512 (rueda, tecla) o `null` solo en `arrastrar`; `nombre` de `tecla` 1-32 caracteres; `objetivo` es `null` o exactamente `{indice}` (entero ≥ 0); `pasos` es un array. Cabecera: `version, escenario, pantalla{preset, escalaGui}, pasos`.
- **Mensajes de validación** (exactos; `N` = índice de paso desde 0): `versión de recorrido no soportada: V`; `el archivo supera 1 MiB`; `el recorrido supera 5000 pasos`; `JSON inválido`; `paso N: tipo desconocido: "T"`; `paso N: falta el campo "C"`; `paso N: campo sobrante "C"`; `paso N: "C" debe ser un número finito`; `paso N: "C" debe ser un par [x, y]`; `paso N: "tick" fuera de rango (0-72000)`; `paso N: "tick" decrece (A < B)`; `paso N: "indice" debe ser un entero >= 0`; `escenario inválido`; `pantalla inválida`; `recorrido inválido` (no es objeto, o claves sobrantes o ausentes en la raíz); `"pasos" debe ser un array`; `paso N: "ms" debe ser un número finito >= 0`; `paso N: "muescas" debe ser un número finito distinto de 0`; `paso N: "nombre" debe tener de 1 a 32 caracteres`; `paso N: "scroll" debe ser una cadena de 1 a 512 caracteres` (en `arrastrar` también `null`); `paso N: "objetivo" debe ser null o {indice}`; `paso N: "C" debe ser un par [x, y]` incluye elementos no finitos; claves sobrantes en `pantalla`: `pantalla inválida`. Orden de comprobación: raíz, versión, escenario, pantalla, pasos (límite de 5000 antes de mirar cada paso), y en cada paso tipo, claves, valores.
- **Resultado de la API headless:** `api.tick() → number` (`sim.tick`); `api.formularioActual() → {id, titulo}|null`, sin esperar; `api.pulsar(i) → {indice: i}` (sigue lanzando `pulsar(i): no hay formulario abierto para <jugador>` sin formulario); `api.cerrar() → {cerrado: boolean}` (comprueba `formularioAbierto` antes de `ui.cerrar`, que devuelve `undefined`; `false` si no había formulario; sigue avanzando 2 ticks); `api.arrastrar(desde, hasta, {via}?)`; `api.desplazamiento() → scrolls|null` (`null` sin formulario); `api.huella() → string|null` (huella de `cargarRecursosUi`; `null` si nunca se cargó un formulario); opción `pantalla: {preset, escalaGui}` de `ejecutarHeadless` y de `cargarRecursosUi` (pisa `escenario.pantalla`).
- **Reproducción:** la huella se lee antes del primer paso y, si es `null`, otra vez tras el último (`null` permitido en la traza); por paso, `avanzar(max(0, paso.tick - api.tick()))`; `tick` de la traza = `api.tick()` justo antes de ejecutar; `retraso = api.tick() - paso.tick` solo si > 0. Excepción del paso → `resultado: {error: <mensaje>}` y se continúa; `formulario`, `desplazamientos` y `resumen` se capturan también tras un paso con error.
- **Traza** (orden de claves): `versionTraza:1, aviso, etiquetas, recorrido{version, escenario, escenarioEjecutado, pantalla}, huella, pasos[], formularios, errores, noSimulado`. Paso: `i, tipo, entrada, tick, retraso?, resultado, objetivo_distinto?, formulario, desplazamientos, resumen, nuevos{log, noSimulado}`. `aviso` = `Evidencia del simulador, no validación de Bedrock`. `etiquetas`: `{resultado:'medido', formulario:'medido', desplazamientos:'medido', resumen:'medido', 'nuevos.log':'medido', noSimulado:'supuesto'}`. `resumen` = `{textos, botones}` de `api.dibujo()` (o `null` sin formulario). `objetivo_distinto = {grabado, reproducido}` solo en `clic` sin `resultado.error` y con `resultado.destino !== (objetivo?.indice ?? null)`.
- **`nuevos.log`** (decisión del plan): entradas de `sim.log` añadidas en el paso con `tipo` exactamente `'aviso'` o `'error'` (los únicos de diagnóstico que existen en `mc/`; `no_simulado` ya sale por `cuenta`, y `marca`, `scriptevent`, `formulario`, `formulario_ocupado`, `startup_tardio`, `sonido`, `consola`, `chat`, `actionbar`, `registro` no son diagnósticos). Forma `{tipo, tick, api?, texto}` con `texto = sinRutas(mensaje ?? texto, {generico: true})`; nunca `pila` (lleva rutas). `nuevos.noSimulado` = `[{api, cuenta}]` con la diferencia positiva de `sim.avisos` por `api`, ordenado por `api`. `errores` final = lo de `ejecutarHeadless` (errores del addon), distinto de `resultado.error`.
- **Tope de 72 000:** se valida sobre el total (el `tick` del último paso, que es el mayor por ser no decreciente), en `validarRecorrido` y en la grabadora (`limite_ticks`).
- **Salida de la CLI:** 0 todo bien; 2 si `errores` del addon o algún paso con `resultado.error`; 1 archivo inexistente/inválido o escenario desconocido (sin traza, mensaje por `stderr` limpio).
- **Acciones de página** (lo que emite `alAccion`, sin `tick`; la grabadora lo añade): `{tipo:'clic', x, y, objetivo}`, `{tipo:'rueda', x, y, muescas, scroll}`, `{tipo:'arrastrar', desde, hasta, via, scroll}`, `{tipo:'tecla', nombre, scroll}`, y `{tipo:'aviso', motivo: 'arrastre_cancelado'|'arrastre_huerfano'}` (no es paso). Solo se emiten `arrastre_cancelado`/`arrastre_huerfano` si el arrastre ya pasó el umbral (`via !== null`); `lostpointercapture` sin `pointerup` previo cuenta como huérfano.

## Review Focus

- `tick` absoluto y `retraso` tras `activar`/`pulsar`/`cerrar` (2 ticks) — Task 3.
- Arrastre de ida y vuelta (< 6 px de `desde`) no se reproduce como clic gracias a `via` — Tasks 2, 4.
- Pantalla forzada: las coordenadas grabadas caen en el mismo sitio aunque el escenario diga otra — Tasks 2, 3.
- Ninguna ruta absoluta en la traza y dos ejecuciones byte-idénticas — Task 3.
- Un clic tras arrastre no se graba dos veces; grabar e inspector excluyentes; sin modo activo no se registra nada — Tasks 4, 6.
- Parada por límite conserva lo válido y la descarga pasa por `validarRecorrido` — Tasks 5, 6.

---

### Task 1: Formato y validación

**Files:**
- Create: `REC/formato.js`, `tests/sim_recorrido_formato.test.js`

**Interfaces:**
- Produces: `VERSION = 1`, `MAX_PASOS = 5000`, `MAX_BYTES = 1048576`, `MAX_TICK = 72000`; `validarRecorrido(objeto) → {ok:true, recorrido}|{ok:false, error}`; `parsearRecorrido(texto) → lo mismo` (comprueba bytes UTF-8 con `TextEncoder` antes de `JSON.parse`); `bytesRecorrido(recorrido) → number` (tamaño exacto en bytes UTF-8 de `serializarRecorrido`); `serializarRecorrido(recorrido) → string` (claves en el orden de «Contratos cerrados», sangría 2, `\n` final); `PRESETS` se importa de `R/pantalla.js`.

- [ ] **Step 1: Tests que fallan** (`sim_recorrido_formato.test.js`; base válida `{version:1, escenario:'menu_muestra', pantalla:{preset:'pc-1080p', escalaGui:3}, pasos:[{tipo:'clic', tick:12, x:120.5, y:80, objetivo:{indice:3}, ms:812}]}`):
  - La base valida `ok`; `pasos: []` valida; `serializarRecorrido` → `parsearRecorrido` devuelve un objeto `deepEqual` a la base y la cadena empieza por `{\n  "version": 1,\n  "escenario": "menu_muestra",`.
  - Un ejemplo válido de cada tipo: `rueda {x:365,y:253,muescas:1.5,scroll:'a/b'}`, `arrastrar {desde:[1,2],hasta:[1,30],via:[1,10],scroll:null}`, `tecla {nombre:'Home',scroll:'a/b'}`, `pulsar {indice:2}`, `cerrar {}`, `clic` con `objetivo:null`.
  - Errores exactos (campo `error` igual al texto): `version: 2` → `versión de recorrido no soportada: 2`; tipo `'x'` en el paso 0 → `paso 0: tipo desconocido: "x"`; clic sin `y` → `paso 0: falta el campo "y"`; clic con `zz` → `paso 0: campo sobrante "zz"`; `x: NaN` y `x: Infinity` (como objeto JS) y `x: '1'` → `paso 0: "x" debe ser un número finito`; `muescas: 0` → `paso 0: "muescas" debe ser un número finito distinto de 0` (única excepción al formato anterior); `desde: [1]` → `paso 0: "desde" debe ser un par [x, y]`; `tick: 72001` y `tick: -1` y `tick: 1.5` → `paso 0: "tick" fuera de rango (0-72000)`; `tick` 7 seguido de 5 en el paso 1 → `paso 1: "tick" decrece (5 < 7)`; `pulsar` con `indice: -1` o `1.5` → `paso 0: "indice" debe ser un entero >= 0`; `escenario: 'a/b'`, `''` y 129 caracteres → `escenario inválido`; `pantalla.preset: 'nada'` o `escalaGui: 5` o `0` o `2.5` → `pantalla inválida`; `ms: -1` → `paso 0: "ms" debe ser un número finito >= 0`; `nombre: ''` y de 33 caracteres → `paso 0: "nombre" debe tener de 1 a 32 caracteres`; `scroll: ''`, de 513 caracteres, `null` en `rueda` → `paso 0: "scroll" debe ser una cadena de 1 a 512 caracteres`; `objetivo: {indice:1, zz:1}` y `objetivo: 3` → `paso 0: "objetivo" debe ser null o {indice}`; `pasos: {}` → `"pasos" debe ser un array`; clave sobrante en la raíz → `recorrido inválido`; `desde: [1, NaN]` → `paso 0: "desde" debe ser un par [x, y]`; 5 001 pasos `cerrar` (con `tick` 0) → `el recorrido supera 5000 pasos` y 5 000 valida.
  - `parsearRecorrido('{')` → `JSON inválido`; un texto que es JSON roto de 1 MiB + 1 byte UTF-8 (con `é` de 2 bytes: menos de 1 048 577 caracteres pero más de 1 048 576 bytes) → `el archivo supera 1 MiB` (prueba que el tamaño se mira antes de `JSON.parse`); JSON roto de exactamente 1 048 576 bytes → `JSON inválido`. `bytesRecorrido(r)` iguala `new TextEncoder().encode(serializarRecorrido(r)).length` para la base.
  - Un valor que no es objeto (`null`, `[]`, `3`) → `recorrido inválido`.
- [ ] **Step 2: Ver fallar** (`npm test`: módulo inexistente).
- [ ] **Step 3: Implementar `formato.js`** con las firmas anteriores; tabla de campos por tipo; devuelve el primer error. No muta la entrada y no incluye rutas ni trazas de pila en los mensajes.
- [ ] **Step 4: `npm test`** verde.
- [ ] **Step 5: Commit** («Formato y validación de recorridos»).

### Task 2: Cambios mínimos en headless y pantalla forzada

**Files:**
- Modify: `tools/simulador/headless.mjs`, `R/recursos.mjs`
- Test: `tests/sim_recorrido_headless_api.test.js` (copia el helper `hijo` de `sim_scroll_headless.test.js`, con `pantalla` opcional pasada a `ejecutarHeadless`)

**Interfaces:**
- Consumes: nada de T1.
- Produces: `api.tick`, `api.formularioActual`, `api.huella`, retornos de `pulsar`/`cerrar`, `arrastrar(desde, hasta, {via})`, `desplazamiento()` con `null`, y `ejecutarHeadless(nombre, {…, pantalla})`; `cargarRecursosUi({…, pantalla})` (firma en `recursos.mjs:137`; `preset = pantalla?.preset ?? escenario?.pantalla?.preset ?? PRESET_POR_DEFECTO`, `escalaGui = pantalla?.escalaGui ?? escenario?.pantalla?.escalaGui`, y la línea `:197` sin `escenario &&`; mismo error `pantalla.preset desconocido` para un preset inválido).

- [ ] **Step 1: Tests que fallan** (escenario `lista_larga` con `dir` = `tests/fixtures/sim/scroll/escenarios`; todos los valores salen de ejecutar la `api` actual sobre ese escenario, `pc-1080p` escala 3: vista del scroll `{x:335, y:233, w:60, h:40}`, `yMax 80`, botón i en `y = 233+10i`):
  - `api.tick()` vale `1` al entrar en `pasos`; tras `await api.avanzar(3)` vale `4`; tras `await api.clic(365,234)` (destino 0) vale `6` (2 ticks de `activar`).
  - `api.formularioActual()` no espera: con el formulario abierto da `{id: <string>, titulo: '[WLUI1|scrollfix|lista]Lista larga'}`; tras `cerrar()` da `null` sin lanzar ni avanzar ticks (`api.tick()` igual antes y después de la llamada).
  - `await api.pulsar(2)` → `{indice: 2}` y el formulario sigue abierto; `await api.cerrar()` → `{cerrado: true}`, `formularioActual() === null`; un segundo `cerrar()` → `{cerrado: false}` sin lanzar; `api.pulsar(2)` después lanza con `pulsar(2): no hay formulario abierto para sim-1`.
  - `api.desplazamiento()` con formulario abierto sigue dando el array (longitud 1, `yMax 80`); tras `cerrar()` da `null` y no lanza.
  - `arrastrar` con `via`: `await api.arrastrar([365,253],[365,254],{via:[365,260]})` con scroll en 44 (preparado con `await api.rueda(2.75, {x:365,y:253})`: 44) → `{x:365, y:254, destino:null, causa:'arrastre'}` y `api.desplazamiento()[0].y === 43` (comprobado con `crearArrastre`: `mueve(via)` da 37, `mueve(hasta)` da 43). La misma llamada sin `via` con scroll en 0 (`[365,253]` → `[365,254]`) da `causa:'ok'` y `destino` 2 (es un clic: `esClic` verdadero) y con `via:[365,260]` da `causa:'arrastre'` y `desplazamiento()[0].y === 0` (el tope absorbe).
  - Pantalla forzada: sin opción, `desplazamiento()[0].vista` es `{x:335,y:233,w:60,h:40}`; con `pantalla:{preset:'pc-1080p', escalaGui:2}` es `{x:495,y:323,w:60,h:40}`; con `pantalla:{preset:'nada', escalaGui:3}` `ejecutarHeadless` rechaza con `/pantalla\.preset desconocido: nada/`. `api.huella()` (leída tras abrir el formulario) es una cadena hex de 64 caracteres, igual en dos ejecuciones y distinta entre `pc-1080p` y `pc-720p` (el preset entra en la huella).
  - Regresión: la salida de la CLI de `headless.mjs` para `lista_larga` (`--escenarios`) se compara con un dorado versionado (`tests/fixtures/sim/recorrido/headless_lista_larga.json`, generado ANTES de tocar `headless.mjs`) con el patrón de `sim_scroll_guardia.test.js:52-56`: el dorado guarda `{vanilla: boolean, salida}` y el test se omite con aviso si `localizarCliente().disponible !== vanilla` (`dibujos[0].avisos` cambia sin cliente).
  - El helper `hijo` de `sim_scroll_headless.test.js` exige `status 0`: el caso del preset `nada` usa una variante que devuelve `{status, stderr}`.
- [ ] **Step 2: Ver fallar.**
- [ ] **Step 3: Implementar** en `headless.mjs`: `tick`, `formularioActual` (`ui.formularioAbierto(jugador.id)` → `{id, titulo}`), `huella` (llama a `escenaActual()` si hay formulario y aún no hay `recursos`; devuelve `recursos?.r.huella ?? null`), `pulsar`/`cerrar` con retorno, `arrastrar` con `via` (si hay: `mueve(via)` antes de `mueve(hasta)`), `desplazamiento` con comprobación de formulario, y la opción `pantalla` hasta `cargarRecursosUi({escenario, router, rutasExtra, pantalla})`. En `recursos.mjs` (`:178-197`) solo las dos líneas de `preset` y `escalaGui`.
- [ ] **Step 4: `npm test`** (y con `WARLAND_EXTERNAL_ROOT`): `sim_scroll_headless`, `sim_inspector_headless`, la guardia de bytes y `sim_servidor` verdes.
- [ ] **Step 5: Commit** («Headless: tick, formularioActual, huella, via y pantalla forzada»).

### Task 3: Reproducción, traza y CLI `npm run recorrido`

**Files:**
- Create: `REC/reproducir.mjs`, `REC/cli.mjs`, `FIX/basico.json`, `FIX/con_error.json`, `tests/sim_recorrido_headless.test.js`
- Modify: `package.json` (script `"recorrido": "node --import ./tools/simulador/node_registro.mjs tools/simulador/recorrido/cli.mjs"`, tras `animar`), `tools/simulador/README.md`

**Interfaces:**
- Consumes: `parsearRecorrido` (T1); `api.*`, `ejecutarHeadless({pantalla})` (T2); `sim` de `mc/nucleo.js` (mismo singleton que el de headless); `sinRutas`.
- Produces (`reproducir.mjs`): `reproducirRecorrido(recorrido, api, sim) → {pasos, huella}`, `diferenciaCuentas(antes, despues) → [{api, cuenta}]`, `filtrarLog(entradas) → [{tipo, tick, api?, texto}]` (solo `aviso` y `error`, sin `pila`) y `limpiarTraza(objeto) → objeto` (diagnóstico con `generico: true`, el resto con `generico: false`, números a 2 decimales, sin `undefined`); `construirTraza({recorrido, escenarioEjecutado, pasos, huella, traza}) → string` (JSON con sangría 2, `\n` final, limpio de rutas y redondeado). `cli.mjs`: `npm run recorrido -- <archivo.json> [--escenario otro] [--escenarios dir]`, traza a `stdout`; argumento desconocido o sobrante → código 1.

- [ ] **Step 1: Fixtures.** `FIX/basico.json` (`escenario:'lista_larga'`, `pantalla:{preset:'pc-1080p', escalaGui:3}`; `S` = `main_screen_content/0:server_form_factory/0:warland_ui_router/4:scrollfix_lista/0:scrollfix_lista/1:lista`):

  | i | paso |
  |---|---|
  | 0 | `clic` tick 5, `(365,234)`, `objetivo {indice:0}` |
  | 1 | `rueda` tick 6, `(365,253)`, `muescas 1.5`, `scroll S` |
  | 2 | `arrastrar` tick 10, `desde [365,243]`, `hasta [365,223]`, `via [365,236]`, `scroll S` |
  | 3 | `arrastrar` tick 10, `desde [365,253]`, `hasta [365,254]`, `via [365,260]`, `scroll S` (ida y vuelta) |
  | 4 | `tecla` tick 10, `Home`, `scroll S` |
  | 5 | `pulsar` tick 11, `indice 2` |
  | 6 | `cerrar` tick 13 |
  | 7 | `cerrar` tick 15 |

  `FIX/con_error.json`: `cerrar` tick 3; `pulsar` tick 4 `indice 0`. Ningún `ms` en los fixtures (se añade uno a mano en un test).
- [ ] **Step 2: Tests que fallan** (`sim_recorrido_headless.test.js`; helper `cli(args, env)` con `spawnSync(process.execPath, ['--import', registro, 'tools/simulador/recorrido/cli.mjs', ...args])` y `WARLAND_SIM_RP_OVERRIDES` como en `sim_scroll_headless.test.js`; `--escenarios tests/fixtures/sim/scroll/escenarios`). Valores obtenidos ejecutando la API actual con el mismo `avanzar(max(0, tick - api.tick()))`:
  - `basico.json`: salida 0, stdout JSON con `versionTraza 1`, `aviso` = `Evidencia del simulador, no validación de Bedrock`, `recorrido.escenarioEjecutado === 'lista_larga'`, `huella` de 64 hex, `errores []`, `noSimulado []`.
  - Ticks de la traza por paso: `[5,7,10,10,10,11,13,15]`; `retraso` solo en `i=1` con valor `1`; resto sin la clave.
  - Resultados: `i0 {x:365,y:234,destino:0,causa:'ok'}` sin `objetivo_distinto`; `i1 {x:365,y:253,destino:null,causa:'desplazado'}` y `desplazamientos[0].y === 24`; `i2 {x:365,y:223,destino:null,causa:'arrastre'}` y `y === 44`; `i3 {x:365,y:254,destino:null,causa:'arrastre'}` (no clic) y `y === 43`; `i4 {x:365,y:254,destino:null,causa:'desplazado'}` y `y === 0`; `i5 {indice:2}`; `i6 {cerrado:true}` con `formulario === null`, `desplazamientos === null` y `resumen === null`; `i7 {cerrado:false}`.
  - `i0.resumen.textos` contiene `'pulsado: 0'` y `i0.resumen.botones` empieza por `[0,1,2,3]`; `i0.formulario.titulo === '[WLUI1|scrollfix|lista]Lista larga'`; `entrada` de `i0` es el paso sin `ms` (con `ms: 812` añadido a mano en una copia temporal, la salida es byte-idéntica a la del fixture sin `ms`).
  - `huella` de `basico` es de 64 hex (leída antes del primer paso) y en `con_error.json` también (formulario abierto al inicio); `nuevos.log` es `[]` y `nuevos.noSimulado` `[]` en todos los pasos de `basico`; `diferenciaCuentas([{api:'a',cuenta:1}], [{api:'a',cuenta:3},{api:'b',cuenta:1}])` → `[{api:'a',cuenta:2},{api:'b',cuenta:1}]` y `diferenciaCuentas(x, x)` → `[]`. Para `nuevos.log`, test unitario de `filtrarLog` con entradas falsas (`log` con una entrada `error` con `pila` y `mensaje`, una `aviso {api:'marcas', texto}`, una `marca` y una `no_simulado`): solo salen las dos primeras, sin `pila`, en la forma `{tipo, tick, api?, texto}`.
  - Dos ejecuciones: stdout byte-idéntico; ninguna cadena de la traza contiene `os.homedir()`, `process.cwd()`, `os.tmpdir()` ni coincide con `/(^|[\s"'])\/(home|var|tmp|Users)\//`; `limpiarTraza` (unitario, con objeto sintético): `resultado.error` `'falló /home/x/y.json'` → `'falló <ruta>/y.json'`, mientras `resumen.textos` `['Página 1 /2', 'Usa /hub']` y `formulario.titulo` `'Usa /hub'` quedan intactos; `2.345` → `2.35`, `0.1234` → `0.12` y `1.005` → `1` (valores de `Math.round(v*100)/100`) y no queda ninguna clave `undefined`.
  - `con_error.json`: salida 2; `pasos[0]` `{cerrado:true}` con tick 3; `pasos[1]` tick 5 y `retraso 1`, `resultado` = `{error: 'pulsar(0): no hay formulario abierto para sim-1'}`, `formulario: null`, `desplazamientos: null`, `resumen: null`; la traza trae los 2 pasos.
  - `--escenario texto_largo` sobre `basico.json`: `escenarioEjecutado === 'texto_largo'`, `recorrido.escenario === 'lista_larga'`, `pasos[0].resultado` `{x:365,y:234,destino:null,causa:'sin_boton'}`, `pasos[0].objetivo_distinto` `{grabado:0, reproducido:null}`, `pasos[0].tick === 5` (sin avance extra: no hubo activación); la salida es el código 2 (no 0): `texto_largo` solo tiene el botón 0 y el paso `i=5` (`pulsar` índice 2) lanza `RangeError`, que queda en `resultado.error`.
  - Pantalla forzada: copia temporal de `basico.json` con `pantalla:{preset:'pc-1080p', escalaGui:2}` y los pasos 0-1 reescritos a `(525,324)` y `(525,343)` (vista `{495,323,60,40}`): `pasos[0].resultado.destino === 0` y `pasos[1].desplazamientos[0].y === 24`; con las coordenadas de `basico` (365,234) sobre esa pantalla, `destino` es `null` y `causa` `sin_boton`.
  - Códigos 1 sin traza (stdout vacío): archivo inexistente, JSON roto, `version: 2`, `--escenario inventado`, `--zz`, dos archivos; el mensaje de `stderr` no contiene rutas absolutas del disco.
  - `npm run recorrido -- tests/fixtures/sim/recorrido/basico.json --escenarios tests/fixtures/sim/scroll/escenarios` termina en 0 (una vez, por `npm`, con `WARLAND_SIM_RP_OVERRIDES`).
- [ ] **Step 3: Ver fallar.**
- [ ] **Step 4: Implementar.** `reproducirRecorrido` llama a `api.formularioActual`, `api.desplazamiento`, `api.dibujo` (envuelto: `null` si no hay formulario), `diferenciaCuentas(sim.avisos)` y `filtrarLog` sobre las entradas añadidas (índice previo guardado antes del paso); la llamada por tipo es la de la tabla del spec §4 (`tecla(nombre, {scroll})`, `rueda(muescas, {x, y})`, `arrastrar(desde, hasta, {via})`). `construirTraza` aplica `limpiar` recursivo (cadenas por `sinRutas(…, {generico: true})`, números a 2 decimales, sin `undefined`). `cli.mjs`: importa `node_registro.mjs` antes que nada, lee el archivo (`parsearRecorrido`), `ejecutarHeadless(nombre, {dir, router: overrides ? {overrides} : {}, pantalla: recorrido.pantalla, pasos})` con `overridesDelEntorno()` como `headless.mjs:209-210`; mensajes de error por `sinRutas`.
- [ ] **Step 5: `npm test`** (y con `WARLAND_EXTERNAL_ROOT`); `README.md`: sección «Recorridos» (formato, `npm run recorrido`, códigos de salida, etiquetas medido/supuesto, límites de la spec §11).
- [ ] **Step 6: Commit** («Reproducción de recorridos: traza determinista y CLI»).

### Task 4: Emisión de acciones en la entrada de la página

**Files:**
- Modify: `R/entrada.js` (exportar `bajoPunto`), `W/entrada_pagina.js` (`alAccion` opcional), `W/inspector_pagina.js` (opción `alCambiar(encendido)` opcional)
- Test: `tests/sim_recorrido_entrada.test.js` (DOM simulado como `sim_inspector_pagina.test.js`: `elemento()`, `emitir`, `getBoundingClientRect() = {left:0, top:0}`, `escalaGui 3`, `factor 0.5` → k = 1,5; escena `escenaDe` de `escena_scroll.mjs` con pantalla `{w:400, h:300}`: scroll con vista `{x:15,y:53,w:60,h:40}`, `yMax 80`)

**Interfaces:**
- Consumes: formas de «Acciones de página» (contratos cerrados).
- Produces: `enlazarEntrada({…, alAccion})` y `enlazarInspector({…, alCambiar})`. Sin `alAccion` no se llama a nada y el comportamiento es el actual.

- [ ] **Step 1: Tests que fallan** (`acciones = []` recoge `alAccion`; el arrastre de ida y vuelta de los casos pasa el umbral: `via` a 7 px de `desde`):
  - **Clic:** `click` con `clientX 67.5`, `clientY 87` (px UI `(45,58)`) sobre un hijo con `closest('[data-indice]')` → `{dataset:{indice:'0'}}` emite `[{tipo:'clic', x:45, y:58, objetivo:{indice:0}}]`; con `closest` → `null` emite `objetivo:null`; `activo() === false`, escena `undefined` o `defaultPrevented === true` → no emite; clic suprimido tras arrastre (`suprimir`) → no emite.
  - **Rueda:** `deltaY 150`, `deltaMode 0` en `clientX 67.5, clientY 87` → `{tipo:'rueda', x:45, y:58, muescas:1.5, scroll:<id del scroll>}` (sin redondear); `deltaY 0` no emite; punto fuera de todo scroll (`clientX 1`) no emite; con la tabla ya en el tope (`yMax`) y `deltaY 100` hacia abajo sí emite (aunque `rueda` devuelva `null`).
  - **Arrastre:** bajar en `(45,58)`, mover a `(45,60)` (< 6 px) y soltar de vuelta en `(45,58)` por `pointerup` → no emite arrastre (fue clic; `emitir` del `click` posterior sí emite `clic`); bajar, mover a `(45,65)` (7 px: primer punto fuera del umbral) y a `(45,59)`, soltar en `(45,59)` → `[{tipo:'arrastrar', desde:[45,58], hasta:[45,59], via:[45,65], scroll:<id>}]` y el `click` siguiente (suprimido) no emite `clic`; bajar fuera de scroll y arrastrar lejos → `scroll:null`; `pointercancel` tras pasar el umbral → emite `{tipo:'aviso', motivo:'arrastre_cancelado'}` y ningún `arrastrar`; `pointermove` con `buttons 0` durante el arrastre (huérfano) → `{tipo:'aviso', motivo:'arrastre_huerfano'}`; `lostpointercapture` sin `pointerup` previo no emite `arrastrar`.
  - **Tecla:** `keydown` `Home` con el puntero sobre el scroll (`pointermove` a `(45,58)`) → `{tipo:'tecla', nombre:'Home', scroll:<id>}`; tecla no mapeada (`a`) no emite; con `CAMPOS` enfocado no emite; sin puntero sobre el lienzo no emite.
  - **Inspector:** `alCambiar` se llama con `true` y `false` al conmutar el modo (por botón, `Esc` y `apagar()`), una vez por cambio real.
  - **Sin `alAccion`:** los casos anteriores de `sim_scroll_pagina`/`sim_inspector_pagina` siguen verdes (no se tocan sus archivos).
- [ ] **Step 2: Ver fallar.**
- [ ] **Step 3: Implementar.** `bajoPunto` se exporta tal cual. En `entrada_pagina.js`: `alClic` emite si no se suprime y se cumplen las tres condiciones de la spec §5 (`objetivo` por `e.target?.closest?.('[data-indice]')?.dataset.indice`); `alRueda` calcula `muescas` y `scroll` (con `bajoPunto`) y emite antes de `rueda(...)`; el arrastre guarda `desde`, `via` (primer punto con `hypot ≥ UMBRAL_ARRASTRE`, el criterio de `crearArrastre`) calculado en `alMover` ANTES del `return` de `entrada_pagina.js:53` (`mueve()` devuelve `null` sin scroll aunque ya pasó el umbral), y `hasta` = último punto pasado a `arrastre.mueve`; se emite desde un manejador de `pointerup` propio (separado de `lostpointercapture`, que hoy comparte `alSoltar`) solo si `via !== null`; `alCancelar`, el caso huérfano (`buttons 0`) y `lostpointercapture` sin `pointerup` previo emiten el aviso solo si `via !== null`; `alTeclado` emite tras `tecla(...) !== null` con `scrollParaTecla(scrolls(), ultimo).id`.
- [ ] **Step 4: `npm test`** (y con `WARLAND_EXTERNAL_ROOT`); verde, incluida `sim_studio_vistas`.
- [ ] **Step 5: Commit** («Entrada de la página: emisión de acciones para grabar»).

### Task 5: Grabadora de la página (`web/recorrido_pagina.js`)

**Files:**
- Create: `W/recorrido_pagina.js`, `tests/sim_recorrido_pagina.test.js`

**Interfaces:**
- Consumes: `serializarRecorrido`, `validarRecorrido`, `MAX_PASOS`, `MAX_BYTES`, `MAX_TICK` (T1); acciones de T4.
- Produces: `crearGrabadora({tick, escenario, pantalla, reloj}) → {activa(), iniciar(), registrar(accion) → {ok:true}|{ok:true, aviso}|{ok:false, motivo}, parar(motivo) → {recorrido, texto, pasos, motivo}, cantidad()}` (`tick`, `escenario`, `pantalla`, `reloj` son funciones; `reloj` da ms reales; `ms = Math.round(...)`). `registrar` NO se desactiva sola al devolver `{ok:false, motivo}`. `enlazarGrabacion({boton, anuncio, descarga, doc, storage, escenario, recargar, grabadora, alCambiar, antesDeArmar}) → {armar(), reanudar(), registrar(accion), parar(motivo), grabando(), desenlazar()}` (`doc` = `document`; `storage` = `sessionStorage`; `descarga` = contenedor del enlace; `URL` y `Blob` globales; `escenario` es función). Su `registrar` llama a su propio `parar(motivo)` cuando la grabadora devuelve `{ok:false, motivo}` (así se crean aviso y enlace, y `aria-pressed` pasa a `'false'`). El botón inactivo llama `antesDeArmar()` y luego `armar()`; un aviso de arrastre muestra `Arrastre cancelado: no se graba.` (`arrastre_cancelado`) o `Arrastre sin soltar: no se graba.` (`arrastre_huerfano`) sin parar. La URL anterior se revoca al `iniciar`. Motivos de parada y avisos exactos: `manual` → `Grabación detenida: N pasos.`; `scriptevent` → `Grabación detenida: se disparó un scriptevent (no se graba en v1).`; `propiedades` → `Grabación detenida: se aplicaron propiedades de jugador o mundo.`; `vista` → `Grabación detenida: cambió la vista.`; `pantalla` → `Grabación detenida: cambió la pantalla o la escala GUI.`; `reinicio` → `Grabación detenida: reiniciar borraría la grabación; descárgala y pulsa Reiniciar de nuevo.`; `limite_pasos` → `Grabación detenida: se alcanzó el límite de 5000 pasos.`; `limite_bytes` → `Grabación detenida: se alcanzó el límite de 1 MiB.`; `limite_ticks` → `Grabación detenida: se alcanzó el límite de 72000 ticks.`.

- [ ] **Step 1: Tests que fallan** (`tick` falso = contador; `reloj` falso; DOM simulado como en T4 con `createElement` para el `<a>`; `URL.createObjectURL`/`revokeObjectURL` falsos que registran llamadas; `storage` = `Map` con `getItem/setItem/removeItem`):
  - Sin `iniciar()`, `registrar` devuelve `{ok:false, motivo:'inactiva'}` y no guarda nada; tras `iniciar()` con `tick() = 0` el primer `registrar({tipo:'clic', x:1, y:2, objetivo:null})` guarda `{tipo:'clic', tick:0, x:1, y:2, objetivo:null, ms:0}`; con `tick() = 12` y `reloj` avanzado 812 desde `iniciar` → `tick:12`, `ms:812` (entero).
  - Las acciones `{tipo:'aviso'}` no son paso (cantidad igual) y devuelven `{ok:true, aviso:<motivo>}`.
  - `parar('manual')` devuelve `texto` que `parsearRecorrido` valida (`ok`), con `pantalla` = `pantalla()` de ese momento, `escenario` = `escenario()`; `pasos: []` valido y `texto` con 0 pasos; llamar `registrar` tras parar → `inactiva`.
  - **Límites:** con `MAX_PASOS` pasos registrados (5 000 `cerrar`), el 5 001.º devuelve `{ok:false, motivo:'limite_pasos'}` y la grabación queda parada con 5 000 pasos válidos; `tick() = 72001` → `limite_ticks` y no se guarda ese paso; un paso que haría superar 1 MiB (acciones `tecla` con `nombre` de 32 caracteres y `scroll` de 512 caracteres: unos 600 bytes por paso, así que se pasa 1 MiB antes de 5 000 pasos; con `scroll` corto se llegaría antes a `limite_pasos`) → `limite_bytes`, el último paso no se guarda y `parsearRecorrido(texto)` valida. (el tamaño es el exacto de `bytesRecorrido` de `T1` (o una cota superior probada por paso, nunca una estimación a la baja) y el `texto` final sí pasa por `validarRecorrido` y se comprueba `≤ MAX_BYTES` antes del `Blob`.)
  - **Descarga:** `parar` crea un `<a>` con `createElement('a')`, `download === 'recorrido-lista_larga.json'`, `href` = lo devuelto por `createObjectURL`, `textContent` = `Descargar recorrido (N pasos)`, dentro de `descarga`; el `Blob` se crea con `type: 'application/json'`; `anuncio.textContent` = el aviso del motivo. Un segundo `iniciar`/`parar` llama a `revokeObjectURL` con la URL anterior y deja un solo `<a>` en `descarga`.
  - **Armado:** `armar()` guarda `storage['wl_grabar'] = 'lista_larga'` y llama a `recargar()` una vez; `reanudar()` con la clave igual al escenario la borra, llama `iniciar()` y fija `aria-pressed 'true'`; con la clave de otro escenario o sin clave no hace nada (y borra la clave ajena); `boton` `click` con grabación activa → `parar('manual')`, `aria-pressed 'false'`; `alCambiar(true|false)` se llama con cada cambio.
  - **Paradas externas:** `parar('scriptevent')` deja el aviso exacto, el enlace de descarga y `grabando() === false`; `parar` con la grabación inactiva no hace nada (sin enlace ni aviso).
  - `web/recorrido_pagina.js` no contiene `innerHTML|outerHTML|insertAdjacentHTML|cssText|node:`.
- [ ] **Step 2: Ver fallar.**
- [ ] **Step 3: Implementar** con `createElement`/`textContent`; el `texto` final = `serializarRecorrido`; `validarRecorrido` antes de crear el `Blob` (si falla: aviso con el error y sin enlace).
- [ ] **Step 4: `npm test`** verde.
- [ ] **Step 5: Commit** («Grabadora de recorridos de la página»).

### Task 6: Cableado, exclusión con el inspector, humo en navegador y documentación

**Files:**
- Modify: `W/recorrido_pagina.js` (añade `cablearGrabacion`), `W/index.html` (en `#barra` tras `#inspeccionar`: `<button id="grabar" type="button" aria-pressed="false">Grabar</button>`; tras `#anuncio_inspector`: `<div id="anuncio_recorrido" aria-live="polite" class="studio_sr"></div>` y `<div id="descarga_recorrido"></div>`), `W/app.js`, `W/studio.css`, `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`
- Create: `tests/sim_recorrido_navegador.test.js`; casos nuevos de integración en `tests/sim_recorrido_pagina.test.js`
- No tocar `docs/PENDIENTES.md`.

**Interfaces:**
- Consumes: T4 (`alAccion`, `alCambiar`), T5 (`enlazarGrabacion`), T3 (CLI para el humo).
- Produces: `app.js` guarda `nombreEscenario` (hoy solo se pinta en `#titulo`, `app.js:371`) y cablea todo.

- [ ] **Step 1: Tests que fallan.** Integración con DOM simulado (sin cargar `app.js`: se prueba el cableado extraído en una función `cablearGrabacion({…})` exportada desde `recorrido_pagina.js`, que recibe los callbacks de `app.js` y devuelve los manejadores `alResponder(indice)`, `alCerrar()`, `alScriptevent()`, `alPropiedades()`, `alVista()`, `alPantalla()`, `alReiniciar() → boolean` (`true` = continuar)); firma completa: `cablearGrabacion({grabacion, inspector, nombreEscenario})` con `grabacion` = resultado de `enlazarGrabacion`, `inspector` = resultado de `enlazarInspector` y `nombreEscenario` función; `alPropiedades()` solo se llama si `aplicarEdicionPropiedades` devolvió `r.ok`; `alVista()` solo al salir de Menús; `armar()` se ignora si `nombreEscenario()` aún no está cargado; `grabacion?.registrar` en `alAccion` porque `enlazarEntrada` se llama antes que la grabación (`app.js:284`):
  - `alResponder(2)` (modo texto) con grabación activa registra `{tipo:'pulsar', indice:2}`; `alCerrar()` registra `{tipo:'cerrar'}` (botón y `studio:cerrar-formulario`); un clic del lienzo no genera además `pulsar`.
  - `alScriptevent()`, `alPropiedades()`, `alVista()` y `alPantalla()` con grabación activa paran con el motivo respectivo; sin grabación no hacen nada.
  - `alReiniciar()` con grabación activa → para con `reinicio`, devuelve `false` y deja el enlace; sin grabación devuelve `true`. En `app.js` la guarda de Reiniciar va en su `click` (`:349`) antes de `location.reload()`; la del selector de escenarios va en el manejador `change` (`:337`) y en `click` de `#crear_relleno`, ANTES de `ctl.elegir`/`ctl.crearRelleno` (si no, el POST a `/api/cambiar` ya habría cambiado el servidor y `#escenario` quedaría deshabilitado), restaurando `sel.value` con `volver()`.
  - Exclusión, un solo mecanismo: `enlazarInspector({alCambiar})` con `true` llama a `grabacion.parar('manual')` (aviso exacto de `manual`); `enlazarGrabacion({antesDeArmar: () => inspector.apagar()})` apaga el inspector antes de armar.
  - `web/app.js` sigue cumpliendo la guardia (`sim_studio_vistas`); `#grabar` e `#anuncio_recorrido` existen en `index.html` con los atributos indicados.
  - **Humo en navegador** (`sim_recorrido_navegador.test.js`, mismo patrón que el del inspector, escenario `lista_larga` con `--escenarios tests/fixtures/sim/scroll/escenarios`, omitido con aviso sin navegador): `#grabar` pulsado → la página recarga (esperar `#lienzo` con hijos y `aria-pressed 'true'`); clic real sobre la fila 1 (`pulsado: 1` en el cuerpo), rueda real sobre el lienzo (`Input.dispatchMouseEvent` tipo `mouseWheel`, `deltaY 100`) y, calculando `centro(3)` DESPUÉS de la rueda (desplazó 16 px UI), un arrastre real que sale > 6 px UI (30 px CSS ≈ 20 px UI con k = 1,5) y vuelve a < 6 px UI de `desde` antes de `mouseReleased` (ida y vuelta: no pulsa y graba `arrastrar` con `via`); `#grabar` pulsado de nuevo → `#descarga_recorrido a` existe con `download === 'recorrido-lista_larga.json'`; el contenido (`fetch(href).then(r => r.text())` evaluado en la página) se escribe en un archivo temporal, `parsearRecorrido` lo valida y: `pasos[0].tipo === 'clic'` con `objetivo.indice === 1`, `pasos[0].tick >= 1`, al menos un paso `rueda` con `muescas === 1`, `pantalla` `{preset:'pc-1080p', escalaGui:3}` y ningún paso `clic` en el arrastre de ida y vuelta (todos los `tick` no decrecen). Reproducción: `node --import … tools/simulador/recorrido/cli.mjs <temporal> --escenarios tests/fixtures/sim/scroll/escenarios` sale 0 y `pasos[0].resultado.destino === 1` sin `objetivo_distinto`. `evaluar` de este humo pasa `awaitPromise: true` a `Runtime.evaluate` (el del inspector no lo hace y `fetch(...).then(...)` daría `undefined`). `#grabar` está deshabilitado hasta que `cargarRecursosJsonUi` resuelva (así `pantalla()` es la real y no el valor por defecto); el humo espera a que se habilite. Los `tick` de página dependen del reloj real (50 ms por tick), por eso el humo no fija valores de `tick`.
- [ ] **Step 2: Ver fallar.**
- [ ] **Step 3: Implementar.** `app.js`: guardar `nombreEscenario` al leer `/api/escenario`; `enlazarEntrada({…, alAccion: (a) => grabacion.registrar(a)})` (el `registrar` ignora todo si la grabación está inactiva y no calcula nada); `enlazarInspector({…, alCambiar})` para la exclusión; llamadas a los manejadores en los puntos de `app.js` (`:131` texto, `:136` y `:350-355` cerrar, `:356` scriptevent, `:267-273` propiedades, `:296-308` vista, `$('preset')`/`$('escala')`, `$('reiniciar')` y `recargar` del control de escenarios); `reanudar()` en `main()` justo después de `ejecutarEscenario` y antes de `iniciarTicks()` (el tick inicial de la grabación es 1, el que deja `arranque.js:135`, igual que el de headless; no 0). Estilos en `studio.css` con variables existentes.
- [ ] **Step 4: Documentar:** `README.md` (Grabar/Descargar, qué para la grabación, límites) y `DIFERENCIAS.md` (el recorrido es evidencia del simulador, no validación de Bedrock; animaciones por reloj real y texturas tardías de la spec §11; la reproducción usa coordenadas y `objetivo_distinto` delata divergencias).
- [ ] **Step 5: `npm test`** (y con `WARLAND_EXTERNAL_ROOT`); verde, incluidas `sim_studio_vistas`, `sim_scroll_guardia` y la guardia de bytes.
- [ ] **Step 6: Commit** («Grabar recorridos en la página y documentación»).

## Dependencias y paralelismo

- T1, T2 y T4 van en worktrees separados (P16); T1 y T2 son independientes (archivos disjuntos: `REC/formato.js` frente a `headless.mjs`/`recursos.mjs`).
- T4 es independiente de T1-T3 (solo toca `entrada.js`, `entrada_pagina.js`, `inspector_pagina.js`); T5 solo necesita T1.
- Se pueden ejecutar en worktrees paralelos: {T1, T2, T4} a la vez; luego {T3 (T1+T2), T5 (T1+T4 para las formas)}; T6 al final (T3, T4, T5). Conflictos previsibles al unir: ninguno en archivos de producto; `tools/simulador/README.md` lo tocan T3 y T6 (secciones distintas).

## Self-review

- Cobertura de la spec: §3 (reloj, `tick` absoluto, `retraso`) → T2, T3; §4 → T1; §5 → T4, T5, T6; §6 → T2; §7 → T3; §8 → T3; §9 → T3; §10 → pruebas de T1-T6; §11 → T6 (docs).
- Tipos: `Acción de página` y `Paso` se nombran igual en T1, T3, T4 y T5; `alAccion`/`alCambiar` coinciden entre T4 y T6.
- Verificado ejecutando el código real: `api.tick()` empieza en 1 (`ejecutarEscenario` ya avanzó un tick, igual en la página), `lista_larga` en `pc-1080p`/3 da vista `{335,233,60,40}` y con escala 2 `{495,323,60,40}`; resultados de clic/rueda/arrastre/tecla/pulsar/cerrar y ticks `5,7,10,10,10,11,13,15` salen de ejecutar la secuencia con el algoritmo de avance de la reproducción; arrastre de ida y vuelta (`37`, `43`) con `crearArrastre`; en `texto_largo` el clic `(365,234)` da `sin_boton`.

## Decisiones

- Revisión con egm y Neon (P1-P16 del coordinador): `sinRutas` genérico solo en diagnóstico; formato en `recorrido/formato.js` con import relativo; huella antes del primer paso; `objetivo_distinto` sin error; dorado con flag vanilla en T2; `via` antes del `return` y avisos de arrastre solo tras el umbral; humo con `awaitPromise` y `#grabar` habilitado tras cargar recursos; guardas de escenarios en `change`; exclusión por `alCambiar` + `antesDeArmar`; `registrar` de la grabadora no se desactiva sola; límite de bytes exacto con `scroll` de 512; `cablearGrabacion({grabacion, inspector, nombreEscenario})`.

- Paso `tick` de la traza = tick real antes de ejecutar; `retraso` = diferencia positiva (T3).
- `nuevos.log` = `aviso` y `error` de `sim.log` sin `pila`; `no_simulado` solo por diferencia de `cuenta` (T3).
- Tope de 72 000 aplicado al último `tick`, en validación y en la grabadora (T1, T5).
- `api.huella()` y `api.formularioActual()` en lugar de cambiar la salida de la CLI de headless (T2).
- `pulsar` devuelve `{indice}` y `cerrar` `{cerrado}`; los errores de paso se capturan en el reproductor (T2, T3).
- Cambiar preset/escala durante la grabación la para (`pantalla`), porque el formato guarda una sola pantalla (T5, T6).
- «Reiniciar» (y la recarga del control de escenarios) con grabación activa no recarga: para, deja la descarga y exige pulsar de nuevo, porque la recarga destruiría lo grabado (T5, T6).
- Mensajes de validación y de parada fijados literalmente en los contratos (T1, T5).
- `bajoPunto` se exporta de `render/entrada.js` para que la página elija el mismo scroll que la reproducción (T4).
