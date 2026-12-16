# Simulador de menús Warland (fases F1 y F2)

Herramienta local, genérica y de solo lectura que **ejecuta el código real de un addon de Minecraft Bedrock** (sus menús, su lógica de páginas) contra un Minecraft **simulado mínimo**, y muestra cada formulario `show()` dibujado con su JSON UI real y sus texturas (**modo JSON UI**, F2) o como título, cuerpo y botones (**modo texto**, F1). Sirve para cualquier addon que use Warland UI, no solo Experiencias: lo específico de cada addon vive en su **escenario** (`escenarios/*.mjs`).

- Diseño: `docs/superpowers/specs/2026-12-15-simulador-menus-design.md` (secciones 6, 7, 9 y 10-F1).
- Plan de F1: `docs/superpowers/plans/2026-12-15-simulador-f1.md`.
- Plan de F2: `docs/superpowers/plans/2026-12-15-simulador-f2.md`.
- Comparar con el juego: [`comparacion/README.md`](comparacion/README.md).
- Qué no se parece al juego: [`DIFERENCIAS.md`](DIFERENCIAS.md).

Todo se ejecuta desde `warland_ui/` (el directorio de `package.json`). No hay dependencias npm nuevas.

## Ejecutar

```bash
npm run simular -- demo_warland_ui          # compila el BP de Warland UI (tsc) y abre el navegador
npm run simular:rapido -- demo_warland_ui   # igual, sin tsc (úsalo si no cambiaste el BP de Warland UI)
npm run simular -- --headless exp_journal   # sin navegador: traza JSON por la salida estándar
npm run simular -- <escenario> --puerto 8123
npm run simular:rapido -- <escenario> --no-abrir   # no abre el navegador del escritorio (agentes y CI); la URL sale por la salida estándar
```

- `npm run simular` = `tsc && node tools/simulador/cli.mjs`: `tsc` compila el BP real de Warland UI a `addon/behavior_packs/scripts` (el coordinador y la SDK que el simulador carga). Es lento.
- `npm run simular:rapido` = solo `node tools/simulador/cli.mjs`, sin `tsc`. Requiere que el BP ya esté compilado.
- Sin argumentos, `npm run simular` ejecuta `tsc` completo, lista los escenarios disponibles y **sale con código 1**.
- El servidor escucha **solo en `127.0.0.1`** (puerto libre salvo `--puerto`). Responde únicamente si el `Host` es `127.0.0.1:<puerto>` o `localhost:<puerto>` y, en `/api/*`, si el `Origin` (cuando viene) es el propio servidor; cualquier otro recibe **403** (defensa contra DNS rebinding). Solo admite `GET`. `/favicon.ico` responde 204 vacío.

### Escenarios incluidos

| Escenario | Qué abre |
|---|---|
| `demo_warland_ui` | La demo del propio Warland UI (banco `warland_ui:test`). |
| `menu_muestra` | Un menú hecho con el generador (`muestras/menu_muestra.ui.json`) y abierto con la SDK (`muestras/menu_muestra.js`): inicio, detalle y volver. |
| `exp_journal` | La **lógica real del cuaderno** de Experiencias (solo lectura, ver abajo). |

### Menú nuevo: `--nuevo <addon>/<interfaz>`

`npm run simular -- --nuevo <addon>/<interfaz> [--destino <dir>] [--escenarios <dir>] [--headless]` crea un menú
de partida (descripción del generador `<interfaz>.ui.json`, `scripts/abrir.js` con la SDK, RP con texturas propias y
la UI generada, y el escenario `<addon>_<interfaz>.mjs`) y lo abre como un escenario normal; con `--headless`
imprime la traza JSON con un `dibujo()` del primer formulario. Los archivos creados se listan por stderr.

- `addon` e `interfaz` cumplen `ID_PATTERN` (`a-z0-9_`, hasta 32); `<addon>_<interfaz>` es el namespace (hasta 48).
  `addon` no puede ser un `addonId` del registro real.
- Por defecto escribe en `tools/simulador/nuevos/<addon>_<interfaz>/` (ignorado por git) y el escenario en
  `tools/simulador/escenarios/`. Nunca sobrescribe y comprueba todo antes de escribir.
- **Regla de destino:** `--nuevo` nunca escribe dentro de un RP del registro efectivo (incluidos los overrides y el
  propio `addon/resource_packs` de Warland UI) ni de las raíces externas de addons. `--destino` y `--escenarios`
  explícitos fuera de `warland_ui/` solo se aceptan si pasan esa comprobación; el error nombra la ruta y la regla.
- `WARLAND_SIM_RP_OVERRIDES` (JSON `{"addonId": "ruta"}`) sustituye la ruta del RP de un addon del registro
  (para pruebas con fixtures); lo leen el servidor, `--headless` y `--nuevo`. JSON inválido falla nombrando la variable.

### Modo texto

Cada `show()` del código del addon aparece como: la **marca** Warland UI (`addonId / interfaceId`, o "Sin marca Warland UI"), el **título** y el **cuerpo** (sin códigos `§`) y un **botón por entrada** (con su icono si lo tiene), más "Cerrar (X/Esc)". Pulsar un botón resuelve la promesa de `show()` como lo haría el juego; cerrar la resuelve como `UserClosed`. **No dibuja JSON UI, texturas ni fuentes** (eso es F2/F3): sirve para ver el flujo, los textos y la navegación, no el aspecto.

El panel lateral muestra: enrutador, jugador, mundo, chat, actionbar, sonidos, scriptevents, errores, avisos, consola (warn/error del addon y del SDK) y la lista **"no simulado"** (APIs que el código tocó y el simulador no implementa, con su conteo).

### Modo `--headless`

`npm run simular -- --headless <escenario>` ejecuta el escenario sin navegador y devuelve una traza JSON (formularios vistos, errores, `noSimulado`). Es la vía para pruebas y para asistentes de IA. Por dentro siempre lanza un proceso hijo propio.

## Escribir un escenario

1. Copia `escenarios/_plantilla.mjs` a `escenarios/<nombre>.mjs` (el prefijo `_` lo oculta del listado; cada campo está comentado).
2. Rellena `nombre`, `jugador`, y `abrir`; añade `arranque` y `addon` si procede.
3. `npm run simular -- <nombre>`.

Campos: `nombre` (obligatorio), `descripcion`, `jugador` `{id, name?, dimension?, propiedades?, inventario?}` (obligatorio), `addon` `{scripts, rp?}` (`rp` debe existir; no alimenta el enrutador, para eso existe `rutas`), `mundo` `{propiedades?, tick?}` (`tick` desplaza el reloj visible antes del arranque), `arranque(ctx)`, `abrir(ctx)` (obligatorio). `pantalla` `{preset?, escalaGui?}` y `rutas` `{consumidores?, rp?}` se aplican en el modo JSON UI; `mundo.faseLunar` se acepta pero se **ignora con aviso**. Si `addon.scripts` o `addon.rp` no existen, el error nombra el campo y la ruta (compila el addon antes).

### API del escenario

- `ctx.jugador`, `ctx.sim`, `ctx.emitirScriptEvent(id, mensaje, {sourceType, sourceEntity})`, `ctx.formularios`.
- `ctx.importar('ruta/en/scripts.js')`: importa un módulo del `addon.scripts` del escenario (error claro si no declaraste `addon`).
- `ctx.wlui.importar('sdk/bedrock.js')`: importa del BP real de Warland UI (la SDK, el coordinador).
- `ctx.simulador.importar('mc/server.js')`: importa un módulo del propio simulador (p. ej. `ScriptEventSource`, o `muestras/...`).
- `rutaExterna(rel)` (`import {rutaExterna} from '../rutas.mjs'`): `<raíz externa>/<rel>`, donde la raíz externa es la variable de entorno `WARLAND_EXTERNAL_ROOT` si está definida (p. ej. `WARLAND_EXTERNAL_ROOT=/ruta/a/tu/checkout npm run simular -- ...`) y, si no, `DEFAULT_EXTERNAL_ROOT` de `tools/simulador/rutas.mjs` (fuente única, también usada por `npm run router`): el directorio que contiene `warland_ui/`, sin rutas absolutas del equipo. Si tus addons viven en otro sitio, define la variable. Es la forma de apuntar a addons que viven fuera de `warland_ui/`; **solo lectura**.

### Convenciones aprendidas en F1

- **`register()` de la SDK va en `arranque`, nunca en `abrir`.** Es convención del simulador: el registro (y su ack) corre durante el tick que se avanza tras `arranque`, y recién entonces se llama a `abrir`. Con el SDK 0.2.2 un `open` en el mismo tick que el `register` también funciona (se encola), pero así el flujo es más fiel.
- **Un proceso por escenario.** El estado simulado (`sim`) y los módulos cacheados (`src/main.js`, el coordinador) no se reejecutan. "Reiniciar" del navegador es `location.reload()`. Toda prueba que ejecuta un escenario lo hace en un **proceso hijo** (`child_process`, `node --import tools/simulador/node_registro.mjs ...`).
- **El coordinador real vive de promesas.** El reloj se avanza con `sim.avanzarAsync`, que cede el control entre ticks; espera condiciones con `ctx.sim.esperarHasta(fn, ticks)`.
- Si tu función de apertura solo termina al cerrar el menú, no la esperes con `await`: anota su rechazo con `ctx.sim.registrar('error', {mensaje})` para que salga en el panel y en la traza.
- **El enrutador se regenera en memoria** en cada `GET /api/router` a partir del registro de consumidores (`registro/consumidores.json`) y de los RP que ese registro enumera, resueltos contra la raíz externa. `addon.rp` del escenario solo se valida (debe existir); para sumar consumidores o cambiar la ruta de un RP usa `rutas`. **Nunca se escribe en disco** ni en ningún RP o servidor de pruebas. Por eso, mientras diseñas un menú, **no hace falta regenerar el enrutador a mano**: cambia el RP o el registro, recarga la página y refleja el cambio.
- Cero código por addon dentro del simulador: va en su escenario. Excepción: `muestras/` es el ejemplo del propio Warland UI.
- No se modifican Experiencias, Venue, Sports ni addons del equipo; los escenarios los importan por ruta de solo lectura.

## Ejemplo trabajado: el cuaderno real (`exp_journal`)

`escenarios/exp_journal.mjs` abre el cuaderno de Experiencias sin tocarlo:

- `addon: {scripts: rutaExterna('experiencias/addon/BP/scripts'), rp: rutaExterna('experiencias/addon/RP')}`: usa el **BP compilado** de Experiencias. Si no está compilado, falla nombrando la ruta.
- `arranque`: importa `bedrock/JournalSession.js` con `ctx.importar` y la SDK con `ctx.importar('sdk/bedrock.js')`, y llama `installJournalUI(warlandUI('exp'))`. **No ejecuta `main.js`** de Experiencias (arrastraría caña, ambiente y pausa): solo instala la interfaz del cuaderno.
- `abrir`: `openJournal(ctx.jugador, () => true)`, sin `await` y con `.catch` hacia el registro de errores.
- La ruta navegada en la prueba de aceptación (`tests/sim_e2e.test.js`): Portada, "Especies y récords" (Guía), "Detalles" (Ficha) y "Volver" (Guía). Con el código de Experiencias de ese momento no hizo falta ninguna API nueva. Esos títulos y rótulos se fijan en la prueba: **si Experiencias los cambia, hay que actualizar la prueba**.
- Las pruebas que dependen de Experiencias compilado se marcan `skip` con un `AVISO` visible si la raíz externa no existe (`WARLAND_EXTERNAL_ROOT`); nunca pasan en verde en silencio.
- Páginas más profundas del cuaderno (Cebo, Sondeo, Reserva) no se han recorrido; tocarán APIs "no simuladas" (por ejemplo `Player.getGameMode` en el Sondeo, `BlockVolume`, `MolangVariableMap`, `MoonPhase`).

## Política "no simulado"

Toda API no simulada devuelve un Proxy que **registra "no simulado: X"** (sale en el panel y en `traza.noSimulado`). Si el código usa el resultado (lo llama, lee propiedades, hace `new`), el Proxy **lanza un error que nombra la API y el sitio de la llamada**. Ningún fallo silencioso. `await` sobre el Proxy no se cuelga (no se comporta como thenable).

**Limitación (ESM estático):** un `import {X} from '@minecraft/server'` de algo que el simulador no exporta es un `SyntaxError` de enlace (falla al cargar, antes de ejecutar nada); un miembro ausente de un `import * as server` queda `undefined` y solo falla al usarse. Se mitiga con una prueba estática que revisa los imports nombrados del cuaderno (`tests/sim_e2e.test.js`); lo no cubierto está en `DIFERENCIAS.md`. Si ves un `SyntaxError ... does not provide an export named`, añade ese export a `mc/server.js` o `mc/server-ui.js` (como "no simulado" si no vas a implementarlo).

## Cómo se carga el código real

`@minecraft/server` y `@minecraft/server-ui` se sustituyen por `mc/server.js` y `mc/server-ui.js` con un **import map** (navegador) o un **hook `module.registerHooks`** (Node; lo instala `node_registro.mjs`). El BP real de Warland UI (coordinador y SDK) se carga encima. Versiones de referencia: `@minecraft/server` 2.12.0 y `@minecraft/server-ui` 2.0.0.

## Límites

- El dibujo JSON UI es aproximado y no hay preset móvil (F4); el modo texto no dibuja nada de eso.
- `MessageFormData` y `ModalFormData` son "no simulados" (F3).
- `mundo.faseLunar` del escenario se ignora con aviso.
- La prueba en el juego sigue siendo la validación definitiva.

## F2: dibujo JSON UI

El navegador abre por defecto el **modo JSON UI**: dibuja con un motor propio el `server_form.json` combinado (calculado en memoria, como en F1, y nunca escrito) y el JSON UI y las texturas reales de los RP del registro. El **modo texto** de F1 sigue disponible en el selector "Modo". El dibujo es aproximado; el juego manda (ver `DIFERENCIAS.md`).

- **Presets y escala**: selector "Pantalla" (`pc-1080p`, `pc-720p`) y "Escala GUI" (1 a 4); el escenario fija el valor inicial con `pantalla: {preset?, escalaGui?}`.
- **Cliente vanilla**: el JSON UI vanilla se lee **en ejecución** del cliente local (versión mayor instalada, o la carpeta indicada en `WARLAND_BEDROCK_VERSION_DIR`), en solo lectura; sus texturas se sirven desde memoria y nada de Mojang se copia a disco ni al repositorio.
- **Modo sin cliente**: si no hay cliente (o su `brarchive` no sirve) el panel avisa `modo sin cliente: fidelidad reducida`, las texturas vanilla salen como sustitutos visibles con su nombre y los menús del addon se siguen dibujando.
- **`rutas` en el escenario**: `rutas: {consumidores?, rp?}` suma consumidores al registro y sustituye rutas de RP por addon (como `menu_muestra`, que añade su RP de muestra).
- **Diseñar y recargar**: `npm run ui -- --spec <descripcion>.ui.json --rp <rp>` genera el diseño; recarga la página para ver el cambio. El enrutador no hace falta regenerarlo.
- **Panel de dibujo**: ruta elegida, elementos no soportados, texturas ausentes y avisos; el panel de jugador y mundo permite editar propiedades.
- **Cada bloque nuevo del generador** necesita su prueba de render (`tests/sim_render_bloques.test.js`).
- **`--nuevo`**: ver la sección anterior. Se prepara en un directorio de trabajo, se mueve entero y se deshace si algo falla; nunca escribe en RP registrados, no sobrescribe y rechaza enlaces simbólicos.

## Para agentes

Cómo comprobar un menú sin abrir el juego, para cualquier addon que use la librería (Codex o Claude):

0. **Antes**: `npm run simular` ejecuta primero `tsc` (compila el BP de Warland UI y escribe su salida). Para una comprobación que no compile nada usa `npm run simular:rapido` (con el BP ya compilado).
1. **Traza sin navegador**: `npm run simular:rapido -- --headless <escenario>` imprime una traza JSON (`formularios`, `dibujos`, `errores`, `consola`, `noSimulado`, `log`). Códigos de salida: 0 sin errores; 2 si la traza trae `errores`; 1 si el escenario no existe o no carga, o los argumentos son inválidos (el motivo sale por stderr).
2. **Qué dice cada `dibujo`** (`api.dibujo()` en los pasos, o `dibujos` en la traza): `ruta` (qué diseño eligió el enrutador), `noSoportados` (elementos que el motor no sabe dibujar y por qué), `propiedadesIgnoradas`, `texturasAusentes`, `avisos`, `textos` visibles, `botones` (índices visibles), `botonesFormulario` (cuántos botones envió el formulario) y `botonesSinDibujar` (índices enviados que no tienen caja visible con área dentro de la pantalla). Un menú sano tiene `noSoportados`, `texturasAusentes` y `botonesSinDibujar` vacíos y los textos esperados; un botón enviado y no dibujado es el síntoma de un contenedor perdido o de tamaño cero. Cada `dibujo()` recarga todos los recursos (incluido el JSON UI vanilla), así que un recorrido largo tarda: no es un cuelgue.
3. **Pasos con guion** (navegar y dibujar cada página). `ejecutarHeadless` está en `tools/simulador/headless.mjs` y solo funciona si el proceso arranca con el gancho de `@minecraft/*`: `node --import ./tools/simulador/node_registro.mjs <script>.mjs` (con `./` delante), desde `warland_ui/`. `api` ofrece `formulario()` (espera a que haya uno), `dibujo()`, `pulsar(indice)`, `cerrar()` y `avanzar(ticks)`. Ejemplo mínimo (`pasos.mjs`, guárdalo fuera del repositorio):

   ```js
   import {ejecutarHeadless} from '/ruta/absoluta/a/warland_ui/tools/simulador/headless.mjs';
   const traza = await ejecutarHeadless('menu_muestra', {
     pasos: async (api) => {
       await api.formulario();
       console.error(JSON.stringify(await api.dibujo()));       // página de inicio
       await api.pulsar(0);                                       // primer botón
       await api.formulario();
       console.error(JSON.stringify((await api.dibujo()).textos)); // página siguiente
       await api.cerrar();
     },
   });
   console.log(JSON.stringify({formularios: traza.formularios.length, errores: traza.errores}));
   process.exit(traza.errores.length ? 2 : 0);
   ```

   Se ejecuta con `node --import ./tools/simulador/node_registro.mjs pasos.mjs` (comprobado con `menu_muestra`: dos formularios, sin errores). Otro escenario u otra carpeta de escenarios: segundo argumento `{dir}`.
4. **Partir de cero**: `npm run simular -- --nuevo <addon>/<interfaz> --headless` crea el menú, su RP y su escenario (por defecto en `tools/simulador/nuevos/`, ignorado por git) y devuelve la traza con el dibujo del primer formulario.
5. **Captura de pantalla** con cualquier navegador basado en Chromium (Chrome, Chromium, Brave, Edge), sin interfaz y con un **perfil temporal**. Dos trampas: la página tarda en dibujar (la primera carga lee el JSON UI vanilla completo: hasta unos 25 s en frío) y `--screenshot` a secas dispara al cargar y saca una página vacía. Receta:
   1. Arranca un servidor propio en segundo plano (`npm run simular:rapido -- <escenario> --puerto 8766 --no-abrir &`) y guarda su PID.
   2. Lanza el navegador con depuración remota y perfil temporal: `<navegador> --headless=new --no-sandbox --disable-gpu --user-data-dir=<dir temporal> --remote-debugging-port=9333 about:blank &` (guarda el PID; en un flatpak añade `--filesystem=<dir temporal>` a `flatpak run` y espera unos segundos a que `curl http://127.0.0.1:9333/json/version` responda).
   3. Por CDP (Node 26 trae `WebSocket` y `fetch`): `PUT /json/new?about:blank`, conecta al `webSocketDebuggerUrl` de la pestaña, `Page.navigate` a `http://127.0.0.1:8766/`, **espera sondeando** hasta que `document.querySelector('#lienzo').children.length > 0` (en JSON UI) y llama a `Page.captureScreenshot` (`Emulation.setDeviceMetricsOverride` para fijar 1920x1080). Guarda el PNG decodificando el base64.
   4. Al terminar, cierra la pestaña (`/json/close/<id>`), mata solo los procesos que arrancaste (servidor y navegador, por PID) y borra el perfil temporal.
   Si la captura muestra UI vanilla, no la commitees.
6. La traza y el dibujo no sustituyen la prueba en el juego.

## Hecho cuando (criterios de F2)

- `npm run simular -- menu_muestra` dibuja el menú de muestra sin elementos no soportados; la prueba `sim_render_bloques` dibuja los 20 tipos de bloque del generador (9 básicos y 11 del catálogo) y las nueve animaciones de `ANIM_TYPES` se prueban en `sim_animaciones`.
- `npm run simular -- --headless menu_muestra` sale con 0 y su dibujo no trae `noSoportados`.
- `npm run simular -- --nuevo <addon>/<interfaz>` crea un menú nuevo que se abre y se dibuja, sin escribir fuera de los destinos permitidos.
- Lo no soportado se dibuja como caja punteada con aviso y nunca rompe el resto; sin cliente vanilla sigue funcionando con aviso.
- La comparación con el juego (`comparacion/README.md`) queda pendiente de quien prueba.

## Hecho cuando (criterios de F1)

- `npm run simular -- demo_warland_ui` abre la demo de Warland UI y se navega de ida y vuelta por clic hasta cerrar.
- Existe un menú de muestra hecho con el generador (`page`, `buttonList`, `backBar`) con su escenario, que se abre y navega igual.
- `npm run simular -- exp_journal` abre la lógica del cuaderno en modo texto y se navega entre al menos 3 páginas sin excepción no controlada (el dibujo fiel es F3).
- Con un menú abierto, un segundo `show()` desde otro addon provoca `busy`/reintento como el coordinador real (prueba `node --test`).
- Toda API no simulada alcanzada en esas rutas aparece en el panel; ninguna provoca fallo silencioso.

## Pruebas

`npm test` (compila el BP y las pruebas y corre `node --test .test/tests/*.test.js`; las del simulador son `tests/sim_*.test.js`). Se ejecuta desde `warland_ui/`; las pruebas resuelven todo con `path.resolve('tools/...')`.
