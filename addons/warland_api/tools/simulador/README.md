# Simulador de menús Warland (fases F1 y F2)

> Antes se llamaba Warland UI; las señales `warland_ui:*` conservan ese nombre a propósito.

Herramienta local, genérica y de solo lectura que **ejecuta el código real de un addon de Minecraft Bedrock** (sus menús, su lógica de páginas) contra un Minecraft **simulado mínimo**, y muestra cada formulario `show()` dibujado con su JSON UI real y sus texturas (**modo JSON UI**, F2) o como título, cuerpo y botones (**modo texto**, F1). Sirve para cualquier addon que use Warland API, no solo Experiencias: lo específico de cada addon vive en su **escenario** (`escenarios/*.mjs`).

- Diseño: `docs/superpowers/specs/2026-12-15-simulador-menus-design.md` (secciones 6, 7, 9 y 10-F1).
- Plan de F1: `docs/superpowers/plans/2026-12-15-simulador-f1.md`.
- Plan de F2: `docs/superpowers/plans/2026-12-15-simulador-f2.md`.
- Comparar con el juego: [`comparacion/README.md`](comparacion/README.md).
- Qué no se parece al juego: [`DIFERENCIAS.md`](DIFERENCIAS.md).

Todo se ejecuta desde `warland_api/` (el directorio de `package.json`). No hay dependencias npm nuevas.

## Ejecutar

```bash
npm run simular -- demo_warland_ui          # compila el BP de Warland API (tsc) y abre el navegador
npm run simular:rapido -- demo_warland_ui   # igual, sin tsc (úsalo si no cambiaste el BP de Warland API)
npm run simular -- --headless exp_journal   # sin navegador: traza JSON por la salida estándar
npm run simular -- <escenario> --puerto 8123
npm run simular:rapido -- <escenario> --no-abrir   # no abre el navegador del escritorio (agentes y CI); la URL sale por la salida estándar
npm run simular:rapido -- <escenario> --mundo <dir> --pack <dir>   # fuentes de la pestaña Animaciones (ver más abajo)
```

- `npm run simular` = `tsc && node tools/simulador/cli.mjs`: `tsc` compila el BP real de Warland API a `addon/behavior_packs/scripts` (el coordinador y la SDK que el simulador carga). Es lento.
- `npm run simular:rapido` = solo `node tools/simulador/cli.mjs`, sin `tsc`. Requiere que el BP ya esté compilado.
- Sin argumentos, `npm run simular` ejecuta `tsc` completo, lista los escenarios disponibles y **sale con código 1**.
- El servidor escucha **solo en `127.0.0.1`** (puerto libre salvo `--puerto`). Responde únicamente si el `Host` es `127.0.0.1:<puerto>` o `localhost:<puerto>` y, en `/api/*`, si el `Origin` (cuando viene) es el propio servidor; cualquier otro recibe **403** (defensa contra DNS rebinding). Solo admite `GET` (el lanzador añade los dos `POST` descritos en «Cambiar de escenario sin reiniciar», con `Origin` obligatorio). `/favicon.ico` responde 204 vacío.

### Cambiar de escenario sin reiniciar

En modo navegador, `npm run simular -- <escenario>` no sirve el escenario en el proceso del CLI: el CLI es un
**lanzador** (`lanzador.mjs`) que escucha solo en `127.0.0.1` en el puerto estable y hace de proxy hacia **un único
proceso hijo vivo** (`servidor_hijo.mjs`, el `crearServidor` de siempre, en un puerto libre). Un proceso por
escenario porque el singleton `sim` y los módulos ESM cacheados no se pueden reejecutar ni descargar en el mismo
proceso.

- `GET /api/catalogo` → `{actual, escenarios, sinEscenario}` (lo atiende el lanzador, sin rutas absolutas).
- `POST /api/cambiar` `{"nombre": "<escenario>"}` arranca el hijo del escenario nuevo y, **solo cuando está listo**,
  cambia el destino del proxy y termina el anterior (`SIGTERM`); el escenario anterior sigue sirviendo hasta ese
  momento. Si el nuevo no carga (error de sintaxis, `addon.scripts` sin compilar, no valida) responde **502** con el
  motivo y el anterior sigue; un segundo cambio mientras otro está en curso recibe **409**; un nombre que no está en
  la lista, **404**.
- `POST /api/relleno` `{"addonId", "interfaceId"}` crea el escenario de relleno (como `--relleno`) en el mismo
  directorio de escenarios del lanzador y responde `{nombre}` (**409** si ya existe).
- Los dos `POST` exigen un `Origin` presente e igual al propio (si no, 403), `Content-Type: application/json` (si no,
  415) y un cuerpo de hasta 1024 bytes. El resto de rutas `GET` pasa tal cual (estado, cabeceras y gzip) al hijo; si el
  hijo murió, **502**. Otro método: 405 con `Allow`.
- La página no puede conservar el estado del escenario anterior: tras cambiar, **recarga** para volver a pedir
  `/api/escenario`, `/api/ui` y el resto al hijo nuevo.
- El lanzador anota por stderr `hijo <pid> para <nombre>`. Los hijos terminan solos si el lanzador muere (cierran con
  su stdin); `Ctrl+C` cierra lanzador e hijo. Si el primer escenario no carga, el CLI sale con 1 y las últimas líneas
  de stderr del hijo.

### Desplegable de escenarios en la página

Con el lanzador, la barra de la página trae **Escenario:** un desplegable con `GET /api/catalogo`: primero los
escenarios (`nombre — descripción`; los que no cargan salen como `nombre (error: …)` y no se pueden elegir) y luego
las interfaces del registro sin escenario, marcadas `<addon>/<interfaz> (sin escenario)`.

- Elegir un escenario hace `POST /api/cambiar` (JSON) con el selector deshabilitado y "cambiando…", y recarga al 200.
  Cualquier error (409 cambio en curso, 502 no carga) queda en el texto junto al selector y el selector vuelve al actual.
- Elegir "sin escenario" muestra **Crear escenario básico**: `POST /api/relleno`, luego `POST /api/cambiar` con el
  nombre devuelto y recarga. El archivo `<addon>_<interfaz>_relleno.mjs` se crea en `tools/simulador/escenarios/`
  (ignorado por git); bórralo cuando ya no lo quieras.
- Sin lanzador (`/api/catalogo` responde 404, p. ej. en pruebas) el selector se oculta. La lógica está en `web/panel.js`
  (`opcionesEscenarios`, `accionAlElegir`, `crearControlEscenarios`), probada en `tests/sim_desplegable.test.js`.

### Escenarios incluidos

| Escenario | Qué abre |
|---|---|
| `demo_warland_ui` | La demo del propio Warland API (banco `warland_ui:test`). |
| `menu_muestra` | Un menú hecho con el generador (`muestras/menu_muestra.ui.json`) y abierto con la SDK (`muestras/menu_muestra.js`): inicio, detalle y volver. |
| `exp_journal` | La **lógica real del cuaderno** de Experiencias (solo lectura, ver abajo). |

### Catálogo y relleno: `--listar`, `--relleno <addon>/<interfaz>`

- Un escenario puede declarar `interfaces: ['<addonId>/<interfaceId>']` (ids de `a-z0-9_`, hasta 32; `validarEscenario`
  lo comprueba nombrando el campo). Las de `rutas.consumidores` cuentan solas.
- `npm run simular -- --listar [--escenarios <dir>]` imprime en JSON (código 0) `{escenarios, sinEscenario}`: cada
  escenario con `nombre`, `descripcion?`, `interfaces` y `error?`, y las interfaces del registro real
  (`registro/consumidores.json`) que ningún escenario cubre. Un escenario que no importa o no valida sale con su
  `error` (sin rutas absolutas) y no rompe la lista; si importa pero no valida (p. ej. `addon.scripts` sin compilar)
  sus `interfaces` se leen igual. Cada módulo se importa con `?v=<mtimeMs>` para releer los archivos editados; el
  proceso que lo hace (el lanzador, más adelante) conserva en memoria cada versión importada, porque Node no
  descarga módulos.
- `npm run simular -- --relleno <addon>/<interfaz> [--escenarios <dir>] [--headless]` crea
  `<addon>_<interfaz>_relleno.mjs` (una página con título `Relleno`, un texto y tres botones, con la SDK) para una
  interfaz del registro real que aún no tiene escenario, y lo abre como un escenario normal. Solo escribe en el
  directorio de escenarios (por defecto `tools/simulador/escenarios/`, con `*_relleno.mjs` ignorado por git), pasa
  por la misma regla de destino que `--nuevo` (nunca dentro de un RP ni de un addon), no sobrescribe y no deja
  archivos si algo falla.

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
  propio `addon/resource_packs` de Warland API) ni de las raíces externas de addons. `--destino` y `--escenarios`
  explícitos fuera de `warland_api/` solo se aceptan si pasan esa comprobación; el error nombra la ruta y la regla.
- `WARLAND_SIM_RP_OVERRIDES` (JSON `{"addonId": "ruta"}`) sustituye la ruta del RP de un addon del registro
  (para pruebas con fixtures); lo leen el servidor, `--headless` y `--nuevo`. JSON inválido falla nombrando la variable.

### Modo texto

Cada `show()` del código del addon aparece como: la **marca** Warland API (`addonId / interfaceId`, o "Sin marca Warland API"), el **título** y el **cuerpo** (sin códigos `§`) y un **botón por entrada** (con su icono si lo tiene), más "Cerrar (X/Esc)". Pulsar un botón resuelve la promesa de `show()` como lo haría el juego; cerrar la resuelve como `UserClosed`. **No dibuja JSON UI, texturas ni fuentes** (eso es F2/F3): sirve para ver el flujo, los textos y la navegación, no el aspecto.

El panel lateral muestra: enrutador, jugador, mundo, chat, actionbar, sonidos, scriptevents, errores, avisos, consola (warn/error del addon y del SDK) y la lista **"no simulado"** (APIs que el código tocó y el simulador no implementa, con su conteo).

### Inspector

Responde «¿qué hay en este punto y por qué se pulsa o no?». Muestra el archivo y la cadena `@ref` del elemento que decide, su caja, capa y recorte, `offset`/`size`, bindings, problemas y propiedades ignoradas, si el punto se pulsa (y qué botón) o la causa por la que no, y la pila de cajas bajo el punto con el estado de cada una (`gana`, `tapado`, `recortado`, `fuera de vista`, `no recibe clic`, `botón sin índice`).

- **En la página (JSON UI)**: botón **Inspeccionar** de la barra del lienzo. Con el modo activo, un clic sobre el lienzo no pulsa nada: fija la inspección, la dibuja resaltada (caja y recorte) y escribe el texto en el panel bajo el lienzo. Arrastrar y la rueda siguen desplazando. `Esc` o volver a pulsar el botón salen del modo (con el modo activo `Esc` no cierra el formulario). Solo funciona con clic; no hay hover en vivo ni atajo de teclado.
- **En headless**: `api.inspeccionar(x, y)` (coordenadas en px UI) devuelve la inspección como objeto determinista; `api.inspeccionTexto(x, y)` devuelve ese mismo resultado ya formateado como el texto del panel; `formatearInspeccion` (`render/inspeccion_texto.js`) da el mismo texto que el panel. No escribe en la traza, no mueve el puntero ni toca la tabla de desplazamiento.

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
- `ctx.wlui.importar('sdk/bedrock.js')`: importa del BP real de Warland API (la SDK, el coordinador).
- `ctx.simulador.importar('mc/server.js')`: importa un módulo del propio simulador (p. ej. `ScriptEventSource`, o `muestras/...`).
- `rutaExterna(rel)` (`import {rutaExterna} from '../rutas.mjs'`): `<raíz externa>/<rel>`, donde la raíz externa es la variable de entorno `WARLAND_EXTERNAL_ROOT` si está definida (p. ej. `WARLAND_EXTERNAL_ROOT=/ruta/a/tu/checkout npm run simular -- ...`) y, si no, `DEFAULT_EXTERNAL_ROOT` de `tools/simulador/rutas.mjs` (fuente única, también usada por `npm run router`): el directorio que contiene `warland_api/`, sin rutas absolutas del equipo. Si tus addons viven en otro sitio, define la variable. Es la forma de apuntar a addons que viven fuera de `warland_api/`; **solo lectura**.

### Convenciones aprendidas en F1

- **`register()` de la SDK va en `arranque`, nunca en `abrir`.** Es convención del simulador: el registro (y su ack) corre durante el tick que se avanza tras `arranque`, y recién entonces se llama a `abrir`. Con el SDK 0.2.2 un `open` en el mismo tick que el `register` también funciona (se encola), pero así el flujo es más fiel.
- **Un proceso por escenario.** El estado simulado (`sim`) y los módulos cacheados (`src/main.js`, el coordinador) no se reejecutan. "Reiniciar" del navegador es `location.reload()`. Toda prueba que ejecuta un escenario lo hace en un **proceso hijo** (`child_process`, `node --import tools/simulador/node_registro.mjs ...`).
- **El coordinador real vive de promesas.** El reloj se avanza con `sim.avanzarAsync`, que cede el control entre ticks; espera condiciones con `ctx.sim.esperarHasta(fn, ticks)`.
- Si tu función de apertura solo termina al cerrar el menú, no la esperes con `await`: anota su rechazo con `ctx.sim.registrar('error', {mensaje})` para que salga en el panel y en la traza.
- **El enrutador se regenera en memoria** en cada `GET /api/router` a partir del registro de consumidores (`registro/consumidores.json`) y de los RP que ese registro enumera, resueltos contra la raíz externa. `addon.rp` del escenario solo se valida (debe existir); para sumar consumidores o cambiar la ruta de un RP usa `rutas`. **Nunca se escribe en disco** ni en ningún RP o servidor de pruebas. Por eso, mientras diseñas un menú, **no hace falta regenerar el enrutador a mano**: cambia el RP o el registro, recarga la página y refleja el cambio.
- Cero código por addon dentro del simulador: va en su escenario. Excepción: `muestras/` es el ejemplo del propio Warland API.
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

`@minecraft/server` y `@minecraft/server-ui` se sustituyen por `mc/server.js` y `mc/server-ui.js` con un **import map** (navegador) o un **hook `module.registerHooks`** (Node; lo instala `node_registro.mjs`). El BP real de Warland API (coordinador y SDK) se carga encima. Versiones de referencia: `@minecraft/server` 2.12.0 y `@minecraft/server-ui` 2.0.0.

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

## Revisor de packs (fase A del reproductor)

Revisión estática de cualquier addon (los propios y los del equipo), sin abrir el juego y solo en lectura: nada se escribe en los packs ni en la raíz externa.

```
npm run revisar -- [--pack <dir>]... [--mundo <dir>] [--bp <dir>] [--solo <lista>] [--json]
```

- **Packs revisados**: los `--pack`; si no hay y hay `--mundo`, todos los packs de recursos del mundo (`world_resource_packs.json`); si no, los RP del registro efectivo (respeta `WARLAND_SIM_RP_OVERRIDES`; los que no existen en disco salen como aviso).
- **Contexto**: con `--mundo`, todos los packs del mundo (también los de otros equipos) forman el conjunto con prioridad para resolver referencias y detectar colisiones, aunque solo se revise uno (`--pack`).
- **BP**: se busca el BP hermano de cada RP (manifiesto que depende de su uuid); `--bp <dir>` lo fija a mano y solo vale con un único `--pack`. Sin BP se avisa y se omiten temporizadores y scripts. Los números de línea de los scripts son del JS compilado del BP, no de los fuentes TS.
- **`--solo`**: lista separada por comas de `referencias`, `texturas`, `colisiones`, `tiempos`.
- **Texturas**: el revisor lee PNG y TGA de 24 o 32 bits (sin compresión y con RLE, cualquier origen). Los TGA de paleta, grises o 16 bits, y los JPEG, salen como aviso "no analizable" con su pack y archivo.
- **Salida**: resumen legible o, con `--json`, `{packs, hallazgos, avisos, avisosAgrupados, supuestos, resumen}` (`avisosAgrupados`: `{tipo, pack, cuenta, archivos}` con el detalle de los avisos repetitivos que en `avisos` salen resumidos en una línea). Las rutas son relativas a `warland_api/` o `<raíz externa>/...`, nunca absolutas.
- **Códigos**: 0 sin hallazgos; 2 con algún hallazgo (error o sospecha); 1 argumentos inválidos (el motivo y el uso salen por stderr). Los avisos nunca cambian el código.

Revisar los packs activos de un mundo, incluidos los del equipo:

```
npm run revisar -- --mundo <servidor>/worlds/<mundo>            # todos los packs del mundo
npm run revisar -- --mundo <servidor>/worlds/<mundo> --pack <dir-de-un-pack> --solo colisiones,referencias
```

| gravedad | tipos |
|---|---|
| error | `geometria_ausente`, `textura_ausente`, `animacion_ausente`, `controlador_ausente`, `render_controller_ausente`, `material_ausente`, `particula_ausente`, `sonido_ausente`, `audio_ausente` (cualquier definición de `sound_definitions.json` de un pack revisado, la use o no una entidad), `estado_ausente`, `animacion_de_estado_ausente`, `hueso_ausente`, `textura_tamano`, `tira_sin_uv_anim`, `material_opaco_con_alfa` (material opaco sin brillo; con `entity_emissive` es sospecha), `colision_ruta` y `colision_id` (el pack revisado pierde), `id_duplicado` |
| sospecha | `mayusculas_distintas`, `alphatest_semitransparente`, `material_opaco_con_alfa` con `entity_emissive` (el alfa es máscara de brillo), `colision_ruta` y `colision_id` (el pack revisado gana o es una fusión de `ui/*.json`), `duracion_cercana`, `golpe_fijo`, `temporizador_cercano`, `reenvio_mismo_valor` |

Las comprobaciones de tiempos son siempre **sospechas** (heurísticas, no certezas). Todo lo que no se puede comprobar (sin cliente vanilla, Molang no analizable, PNG u Ogg ilegible, material desconocido) sale como **aviso** con el nombre del archivo, y cada supuesto sale en `supuestos`. Detalle en [`DIFERENCIAS.md`](DIFERENCIAS.md#revisor).

## Motor de animación

Reproduce fuera del juego la lógica de animación de Bedrock tick a tick (código isomórfico en `tools/simulador/animacion/`). Todo lo que el simulador no puede saber sale como **supuesto** (`animacion/supuestos.js`): aparece en `supuestos` de la traza y en el panel, y se cambia desde el escenario; un valor fuera de rango o una clave desconocida da un aviso y se queda el valor por defecto.

| Clave | Defecto | Rango | Fuente |
|---|---|---|---|
| `golpe_ticks` | 6 | 1–100 (entero) | suposición de la investigación del cliente (spec §6); el valor del addon se muestra al lado |
| `latencia_propiedades_ms` | 100 | 0–500 | suposición del simulador |
| `latencia_eventos_ms` | 0 | 0–500 | suposición del simulador |
| `fps` | 60 | 1–240 (entero) | pantalla habitual |
| `reinicio_anim_time_en_estado` | `true` | booleano | comportamiento observado de Bedrock |
| `blend` | `lineal` | solo `lineal` | suposición del simulador |
| `ground_speed` | 0 | ≥ 0 | la criatura no se mueve en el escenario |
| `camara_rotacion` | `[0, 0]` | `[pitch, yaw]` en grados | rotación de la cámara del escenario |
| `camara_distancia` | 4 | > 0 | valor del escenario |
| `semilla_random` | 1 | entero | determinismo de `math.random` |
| `umbral_alfa` | 0,5 | 0–1 | valor habitual de `alphatest` |

**Calibración.** Una medición en el juego (por ejemplo, la duración real de un golpe) ajusta el supuesto correspondiente y se guarda en el escenario junto con su origen, para que la traza diga de dónde sale el número.

Mediciones pendientes de `playAnimation` (ver `DIFERENCIAS.md`, «`playAnimation` en el cliente»): la parada por defecto al terminar el clip (`any_animation_finished || all_animations_finished`), el momento en que se evalúa `stopExpression` (cada fotograma del cliente) y el paso a `nextState` (un fotograma después de terminar el clip).

### Línea de tiempo y traza (`animacion/linea_tiempo.js`)

`simular({paquete, eventos, supuestos, clientes, hastaTick, observar, avisos, guardarFotogramas})` corre dos relojes: el servidor en ticks de 50 ms y cada cliente en fotogramas `t = k / fps`. Un evento del tick `T` llega al cliente en `T·50 ms + latencia` (`propiedad`: `latencia_propiedades_ms`; el resto: `latencia_eventos_ms`) y la entidad lo ve en el primer fotograma con `t` mayor o igual. Límites: `hastaTick` entero de 1 a 12000 (10 min), `fps × hastaTick / 20 × clientes ≤ 150000` fotogramas, hasta 16 clientes; fuera de rango lanza `ErrorEscenario` (en el CLI, código 1). Mismas entradas, misma traza byte a byte.

**Línea de eventos** (la misma lista la alimentan el escenario y, en el Plan 3, los scripts reales con `origen: 'script'`): `[{tick, tipo, ...campos}]`, `tick` entero ≥ 0 (se ordena de forma estable; los posteriores a `hastaTick` se descartan con aviso).

| `tipo` | Campos | Efecto en el cliente |
|---|---|---|
| `propiedad` | `clave`, `valor` | cambia `q.property(clave)` (con latencia de propiedades) |
| `golpe` | `duracion_ticks?` (1–100) | `v.attack_time` de 0 a 1 durante `duracion_ticks` (o `golpe_ticks`) |
| `equipar` | `objeto?` (sin objeto = quitar), `slot?` | `q.is_item_equipped`, `q.is_item_name_any` |
| `sonido` | `id` | evento `sonido` con `archivo` y `duracion_s` reales del `.ogg` si el paquete los trae (si no, aviso) |
| `camara` | `plano`, `duracion_ticks?` | solo queda en la traza |
| `animacion` | `nombre`, `controlador?`, `blendOutTime?`, `stopExpression?` | reproduce el clip aparte (peso 1, fundido de salida) |
| `variable` | `clave`, `valor` | fija `v.clave` |

**Destinatario (`para`) y marcas de script.** Cualquier evento admite `para: string[]` (nombres de cliente, lista no vacía): solo esos clientes lo reciben, y el estado vigente de un cliente tardío usa la misma regla; sin `para` llega a todos y un nombre que no es cliente da un aviso y se ignora. `camara` admite además `accion`, `ubicacion`, `mira_a` y `ease_ticks`, y `animacion` admite `nextState`. Los eventos con `origen: 'script'` y `marca: <orden>` salen igual en `clientes[].eventos`. `marcasAEventos(resultado, {observa, propiedadesIniciales, avisos})` (`animacion/marcas_a_eventos.js`, isomórfica) convierte las marcas de un `ResultadoScript` en esa línea por jugador observador y devuelve `{eventos, clientes, marcasAnotadas}` (cada marca con `convertida`, `evento?`, `motivo?`; el nombre del cliente es el id del jugador):

| Marca | Evento |
|---|---|
| `propiedad_override` (jugador observado, entidad observada) | `propiedad` con `para: [jugador]` |
| `propiedad_override_quitar` | `propiedad` con el último valor global conocido y `para: [jugador]`; sin valor global, aviso y no se convierte |
| `propiedad` | `propiedad` sin `para` |
| `sonido` de jugador / de dimensión | `sonido` con `para: [jugador]` / para los observados presentes de esa dimensión |
| `camara` | `camara {plano: preset ?? accion, accion, ubicacion, mira_a, ease_ticks, duracion_ticks: ease_ticks}` con `para` |
| `animacion` | `animacion` con `para = jugadores ∩ observados` (sin `jugadores`, a todos; `jugadores: []` no genera evento) |
| `temporizador`, `scriptevent`, `jugador`, `aviso`, `evento`, `grupo_componentes`, `etiqueta`, `comando_no_simulado` | no son eventos (`convertida: false` y motivo); `particula` tampoco lo es salvo con calidad `juego` o en la página, donde se convierte en el evento `particula` (`id`, `ubicacion`) |

Una marca sobre otra entidad, sobre un jugador no observado, anterior a la entrada del jugador o posterior a su salida no se convierte, con motivo en la lista y un aviso agrupado por motivo. Un jugador del resultado puede traer `dimension` (si falta, se supone presente en la dimensión del sonido).

`registrarTipoEvento(tipo, {validar, servidor, cliente, estado})` añade tipos nuevos sin tocar el motor; un `tipo` sin registrar es `ErrorEscenario`. Un cliente tardío (`entra_tick`) recibe como estado vigente las `propiedad`, `equipar` y `variable` anteriores y solo los demás eventos con `tick ≥ entra_tick`; su `q.life_time` parte de 0 al entrar.

**Traza** (`version: 1`): `criatura`, `supuestos` (`{clave: {valor, defecto, fuente}}`), `supuestosAplicados` (textos de las queries supuestas), `hastaTick`, `fps`, `servidor.eventos`, `clientes[]`, `resumen`, `avisos`, `errores`. Cada cliente: `nombre`, `entra_tick`, `latencia_propiedades_ms`, `pistas` (`{id, tipo: animacion|estado, desde_s, hasta_s, pesos: [[t_s, peso]]}` con un peso cada 50 ms; una animación acaba al terminar el clip y un estado al salir), `eventos` (`{t_s, tipo, tick_servidor?, id?, archivo?, duracion_s?, clave?, valor?, plano?, estado?, desde?}`, incluidos los sonidos, partículas y transiciones que salen de los clips y controladores; las partículas llevan `id` y, con calidad `juego`, `localizador`), `observaciones` (`{expr, muestras: [[t_s, valor]]}`, una por tick), `fotogramas` (solo con `guardarFotogramas`). `resumen.desfases` empareja cada `sonido` del servidor con el inicio de animación más cercano (`desfase_s = inicio − sonido`) y `resumen.cortes` lista los estados o animaciones que se cortan antes de acabar. `reproducirHasta(t_s, cliente)` (no se serializa) devuelve el estado en un instante recalculando desde 0.

## Escenarios de animación y `npm run animar`

Un escenario de animación es un archivo `.mjs` con `export default` (solo datos) en `tools/simulador/escenarios_animacion/` (carpeta aparte: el catálogo de menús no los mira). La plantilla comentada es `escenarios_animacion/_plantilla.mjs`. Forma: `{nombre, descripcion?, animacion: {criatura: {id, pack?}, vista?, variante?, propiedades?, variables?, consultas?, supuestos?, observar?, eventos?, hastaTick, clientes?, capturas?, fuentes?}}`.

- `eventos`: la línea de eventos de "Línea de tiempo y traza" (`propiedad`, `golpe`, `equipar`, `sonido`, `camara`, `animacion`, `variable`). `propiedades` y `variables` son el estado inicial (la criatura sin escenario usa los valores por defecto de sus propiedades, variante 0).
- `consultas`: valores fijos para queries `q.*` que el escenario no simula (`{is_enchanted: 1, health: 5, is_on_ground: 0}`); entran en `supuestos.consultas` de la traza y en `supuestosAplicados`. También con `--consulta is_enchanted=1`. Cualquier otro supuesto: `supuestos: {fps: 30}` o `--supuesto fps=30`.
- `vista`: `'tercera'` (por defecto), `'primera'` (c.is_first_person; la cámara está en la cabeza del rig, así que un attachable de primera persona sale fuera del encuadre) o `'mano'`: cámara fija relativa al hueso `rightarm` del rig vanilla (supuesto `camara_mano: {hueso, desplazamiento: [x, y, z], campoDeVision}`, por defecto `rightarm`, `[8, 8, -24]`, 70º; el desplazamiento es respecto del pivote, en ejes del modelo (no del hueso), máx. ±64; `camara_rotacion` no se aplica y avisa). El ojo sigue la posición animada del pivote pero no su giro, mira al extremo del brazo en reposo y no dibuja el rig, solo los attachables; no reproduce el espacio de vista del juego. Sin cliente vanilla deja el aviso `sin cliente vanilla` y dibuja en tercera persona. También `--vista mano` en la CLI. Prueba: `tests/sim_dib_mano.test.js`.
- `capturas`: `{tick | t_s, cliente?}`; cada una escribe un PNG `<escenario>_<cliente>_<tick>.png` y su nombre (relativo) va en `clientes[].png`. Sin `capturas`: el tick 0 y el último. Un campo desconocido en `animacion` es un aviso en la traza, no un error. `calidad`, `luz` y `fondo` (opcionales) eligen el perfil de dibujo: ver «Calidad juego».
- `fuentes`: `{mundo, packs}`; las opciones de la línea de órdenes mandan sobre ellas.
- `script`: bloque opcional (ver «Scripts reales en escenarios de animación») que ejecuta los scripts de servidor reales de un addon. Con él, `hastaTick` es opcional (vale `script.ticks`), los clientes son los jugadores observados (`animacion.clientes` se combina por nombre y manda en los campos que trae), los `eventos` a mano y los del script se mezclan (a igual tick, primero la mano) y cada evento de la traza lleva `origen: 'escenario' | 'script'`. Sin `script` la traza es la de siempre (sin `origen`).

```
npm run animar -- --escenario <archivo.mjs> [--salida <dir>] [--mundo <dir>] [--pack <dir>]... [--sin-png] [--json]   # escenario por ruta de archivo
npm run animar -- <escenario> [--escenarios <dir>] [--mundo <dir>] [--pack <dir>]... [--registro] [--salida <dir>] [--tam <px>] [--sin-png] [--json]
npm run animar -- --criatura <id> [--en-pack <nombre>] [...]     # escenario implícito: propiedades por defecto, variante 0, reposo 40 ticks
npm run animar -- --listar-criaturas [...]                       # JSON agrupado por addon
```

Fuentes de criaturas: lo que se pida con `--pack`/`--mundo`/`--registro`; sin nada, el mundo de pruebas (`servidor_pruebas_bedrock/worlds/Warland Sports Pruebas` bajo `WARLAND_EXTERNAL_ROOT`) si existe y, si no, los RP del registro. Los PNG van a `--salida` o a un directorio temporal del sistema (nunca dentro del repositorio ni de un pack); stdout lleva la traza JSON (una línea, o con sangría con `--json`) y stderr un resumen (supuestos, avisos, desfases, PNG y memoria máxima). Overrides sueltos: `--hasta-tick`, `--variante`, `--vista`, `--propiedad k=v`. `--escenario <archivo>` carga un escenario por ruta con la misma validación que por nombre (un solo `export default`, solo datos: sin funciones ni accesores; el archivo se importa en el proceso de la CLI, así que solo se debe pasar uno propio). Con `script`, stderr añade la lista de marcas (tick, tipo, destinatario, si se convirtió y por qué). Códigos: 0 correcto, 2 si `traza.errores` no está vacío (incluye un BP sin JavaScript compilado, un fallo del corredor o el tiempo límite), 1 argumentos inválidos, bloque `script` inválido (módulo con `..`, referencia inexistente, `limite_ms`, `rotacion`, `vida`, `bloques`...), escenario o criatura inexistente, o escenario fuera de rango (`fps` 1-240, `hastaTick` 1-12000, como máximo 150000 fotogramas). Ningún mensaje lleva rutas absolutas del usuario. La cámara del dibujo es la de por defecto salvo que `camara_rotacion` se cambie. Prueba: `tests/sim_anim_cli.test.js`.

### Calidad juego

`--calidad juego` (o `calidad: 'juego'` en el escenario) dibuja con un perfil parecido a los gráficos clásicos de Bedrock en lugar del sombreado fijo de `basica` (el perfil por defecto, que no cambia: sin `--calidad juego` ni la traza ni los PNG se mueven). El perfil añade luz de entidad con nivel de luz, niebla lineal, cielo en degradado, suelo con la hierba del cliente, una mancha redonda de sombra y el brillo de encantamiento animado. Todas sus constantes viven en `dibujo/perfil_juego.js`; el cielo y la luz de nivel noche están calibrados con capturas del juego y el resto está **sin calibrar** (`traza.calidad.calibrado: false`, y `supuestosAplicados` lo dice): es una aproximación, no una validación de Bedrock.

```
npm run animar -- --criatura <id> --calidad juego [--luz dia|noche|cueva|0..15] [--fondo cielo|transparente|r,g,b,a] [--tam <px>]
```

- `luz` (por defecto `dia`): `dia` 15, `noche` 4, `cueva` 2 (supuesto propio) o un entero 0..15. En el escenario, un valor fuera de rango es error (código 1); con `--luz 99` en la CLI solo hay un aviso y se usa `dia`. En los materiales emisivos el alfa de la textura es una máscara por píxel (255 = iluminado, menos = brilla sin luz del mundo).
- `fondo` (por defecto `cielo`): `cielo` dibuja cielo, suelo, niebla y mancha; `transparente` deja alfa 0 fuera de la criatura (y de la mancha); `r,g,b,a` (0..255) pone un color plano. Con `--fondo` mal formado, código 1.
- Tamaño: sin `--tam` el PNG mide `TAM_JUEGO` (1024 px). Con `juego`, `--tam` admite de 16 a 1080; con `basica`, de 16 a 1024.
- Un PNG suelto se dibuja en t = 0 (el brillo de encantamiento solo se anima en un vídeo). Si no hay cliente vanilla de Bedrock, el suelo es de color plano y la traza avisa `sin cliente vanilla: suelo de color plano`; las texturas de Mojang solo se leen en memoria y nunca se guardan.
- Los valores de la CLI mandan sobre los del escenario. Prueba: `tests/sim_juego_cli.test.js`.

## Criaturas y dibujo (fase B del reproductor)

- **Carga de geometrías**: `tools/simulador/dibujo/geometria.js` (isomórfico) exporta `cargarGeometria(documento, id, avisos)`, que convierte el JSON parseado de una geometría Bedrock (formato nuevo o antiguo) en `{id, anchoTextura, altoTextura, huesos, orden}` y avisa de lo no soportado. Lista y avisos en [`DIFERENCIAS.md`](DIFERENCIAS.md#dibujo).
- Prueba: `tests/sim_dib_geometria.test.js`; geometrías de prueba hechas a mano en `tests/helpers/geometrias_prueba.mjs`.
- **Fuentes de criaturas** (`tools/simulador/animacion/fuentes_criaturas.mjs`, solo Node y solo lectura): `abrirFuentes({registro, mundo, packs, router, cliente})` une tres fuentes en un único `Conjunto`: los RP del registro, todos los packs activos de un mundo (`--mundo`, en el orden de `world_resource_packs.json`) y carpetas sueltas (`--pack <dir>`). Prioridad: `--pack` > mundo > registro, y el cliente vanilla al final. Si el mismo id de criatura está en varios packs gana el de mayor prioridad y los perdedores quedan en `avisos` con su pack; un JSON roto es un aviso con pack y archivo. El mundo de pruebas por defecto es `MUNDO_PRUEBAS_REL` bajo la raíz externa (`mundoPorDefecto()` lo devuelve solo si existe; `abrirFuentes` no lo añade por su cuenta). Al abrir solo se indexan entidades y attachables; el resto de categorías se indexa al pedir una criatura.
- **Lista y paquete**: `listarCriaturas(f)` agrupa por addon (espacio de nombres del id o nombre del pack) y marca sin `geometria` las criaturas cuya geometría no se resuelve. `construirPaquete(f, id, {pack, tipo})` (`animacion/paquete.mjs`) devuelve el `PaqueteCriatura` (JSON puro): definición, geometrías (con su `parent` de herencia), animaciones, controladores, render controllers, sonidos con la duración de cada `.ogg` (`null` y aviso si falta o no se analiza), tamaño de cada textura (PNG o TGA) y `duracionesFijas` de todas las expresiones Molang. `rigJugador(f)` lee el rig del jugador vanilla en memoria (sin cliente: `null` y aviso); `bytesTextura` (un TGA sale como PNG) y `bytesSonido` resuelven siempre por el `Conjunto`. Un id inexistente lanza `ErrorCriatura`.
- Prueba: `tests/sim_packs_criaturas.test.js` (packs inventados con `packCriatura` de `tests/helpers/packs_prueba.mjs`; con raíz externa y cliente, también el mundo de pruebas real y el rig del jugador).
- **Escena** (`tools/simulador/dibujo/escena.js`, isomórfico): `mallasDeFotograma({paquete, fotograma, texturaDe, avisos})` y `dibujarFotograma(...)` convierten un fotograma del motor en dibujo: separan la pose del rig (`rig:`), reconstruyen los enlaces de attachable, aplican `pose.escala` y dibujan cada capa de `aspecto.texturas` en orden con la regla de alfa de su material (alphatest descarta, alphablend mezcla, emissive a brillo completo). `texturaDe(ruta, {rig})` devuelve `{ancho, alto, rgba}`. Prueba: `tests/sim_dib_escena.test.js`.

## Pestaña Animaciones

La página trae dos pestañas: «Menús» (el simulador de siempre) y «Animaciones», que reejecuta en el navegador el mismo motor (`animacion/*.js`) y el mismo renderizador (`dibujo/escena.js`, que vuelca su RGBA en un `<canvas>`) que `npm run animar`. El servidor solo sirve recursos (paquete JSON, texturas, `.ogg`); nunca dibuja fotogramas para la página.

- **Fuentes del desplegable**: `--mundo <dir>` (todos los packs activos del mundo) y `--pack <dir>` (repetible) en `npm run simular[:rapido]`. Sin ninguna, el mundo de pruebas si existe bajo `WARLAND_EXTERNAL_ROOT` y, si no, los RP del registro. El lanzador las pasa al proceso hijo por la variable de entorno `WARLAND_SIM_ANIM_FUENTES` (JSON `{mundo?, packs?}`), así que sobreviven a «Cambiar de escenario». Todo es de solo lectura.
- **Criatura**: desplegable agrupado por addon; las que no tienen geometría salen desactivadas. **Escenario**: carga los de `escenarios_animacion/` (criatura, propiedades, eventos, supuestos y duración). **Animación o controlador extra**: añade una animación de `description.animations` desde el tick 0. **Vista**: tercera persona, primera persona o mano (brazo derecho, para attachables de primera persona). **Duración**: ticks simulados (20 = 1 s).
- **Reproducir / barra de tiempo**: la barra mueve el fotograma (determinista: mismo tiempo, misma pose); «Reproducir» avanza en tiempo real y reproduce los `.ogg` reales (`AudioContext`, decodificados una vez y programados en sus instantes de la traza) para juzgar el sincronismo a oído. El navegador bloquea el audio hasta el primer clic: si sigue bloqueado, la página lo dice. «Disparar golpe ahora» añade un evento `golpe` en el tick actual; «Quitar eventos añadidos» los borra.
- **Supuestos**: un control por cada supuesto de la traza (deslizadores de latencia de propiedades y de eventos 0-500 ms, fps, `golpe_ticks`, umbral de alfa; casillas y números para el resto). Cada cambio vuelve a ejecutar el motor; un valor inválido se rechaza con aviso y no se aplica. Los supuestos cambiados llevan `*`. Bajo `golpe_ticks` aparece la duración que fija el propio addon (`v.attack_time / N`) si la hay.
- **Avisos del script, imagen vacía y disposición**: los avisos y supuestos del script (no simulado, `recortado`, reloj y azar deterministas, mezcla) salen en «Avisos» y «Supuestos aplicados», como en la CLI; si todas las imágenes dibujadas salen vacías aparece el aviso «imagen vacía» (y «textura ... 100 % transparente» si la textura decodificada lo es); en ventanas estrechas las columnas envuelven y el lienzo se adapta al ancho (detalle en `DIFERENCIAS.md`, «Pestaña Animaciones»).
- **Línea de tiempo**: una barra por pista del cliente (animaciones y estados de controlador) y marcas de colores para sonido, golpe, propiedad, cámara, equipar, animación y variable; un clic mueve el tiempo. A la derecha: desfases sonido-animación, supuestos aplicados y avisos (con el pack o archivo de cada uno).
- **Escenarios con `script`**: al elegirlos, la página pide al servidor `POST /api/animacion/script` (una sola vez; el resultado se guarda en el navegador) y convierte las marcas con el mismo `marcasAEventos` que la CLI. Mover un supuesto, una propiedad o la vista **no vuelve a ejecutar el script**: solo reconvierte las marcas (el botón «Volver a ejecutar el script» fuerza una ejecución nueva). A la derecha, la **lista de marcas** (tick, tipo, detalle, destinatario y «convertida» o el motivo por el que no se pintó; un clic en una fila mueve la barra de tiempo a ese tick) y, bajo la línea de tiempo, la **pista «Cámara»** con los planos `set` / `clear` / `fade` y su `ease_ticks` o duración. Dibujar desde el punto de vista de la cámara queda fuera de alcance. Si el script falla, el motivo (sin rutas) sale en el panel de avisos.
- **Calidad y vídeo**: «Calidad» elige `Básica` o `Juego (aproximado)` (la luz `día`/`noche`/`cueva`, o la del escenario, solo con `juego`; la vista previa usa el mismo perfil que `npm run animar --calidad juego`). «Exportar vídeo» (junto a «Reproducir») genera en el servidor un MP4 con sonido del **escenario guardado** con la calidad elegida (y la luz, en calidad juego; no incluye los cambios hechos en la pestaña: eventos, vista, duración, propiedades, supuestos, animación o controlador extra), mientras dura el botón queda desactivado y la página muestra el clip, «Descargar vídeo», la etiqueta `<escenario> · <calidad> · <luz> · <duración> s · <tam> px` y los avisos propios de la exportación (los que ya salen en el panel de avisos no se repiten), con un botón «Cerrar» que limpia el resultado; el botón dice «Exportando…» mientras dura. Sin escenario seleccionado el botón está desactivado. Necesita `ffmpeg` (sin él, 503 y el mensaje «Falta ffmpeg en el equipo»).
- **`POST /api/animacion/video`** `{escenario, origen?, calidad?, luz?}` → `{archivo, escenario, calidad, luz, duracion_s, tam, bytes, avisos, supuestos}`; `GET /api/animacion/video?archivo=<nombre>.mp4` sirve el MP4 (sin `Origin`, para `<video>` y `<a download>`; solo nombres que generó el servidor, otro: 404). Mismas reglas que el POST del script (`Origin` propio 403, JSON 415, cuerpo ≤ 2 KB 413, escenario y origen por id de la lista 404, nunca rutas del cliente ni `confiarOrigen`) y **el mismo candado**: una ejecución a la vez entre scripts y vídeos (409); errores de la traza o criatura ausente: 422. La salida va a una carpeta por usuario en la carpeta temporal del sistema (`warland-simulador-videos-<uid>`, modo 0700; se rechaza si es un enlace o de otro usuario; se conservan los 10 vídeos más recientes), nunca a `evidencias/`; las respuestas llevan nombres, no rutas. La comparación con una grabación sigue solo en la CLI. A través del lanzador pasa por la misma lista de `POST` con cuerpo ≤ 2 KB.
- **Calibrar un supuesto**: mide el valor en el juego (por ejemplo, la duración real del golpe), ajusta el control hasta que la traza coincida y guarda el número en el escenario (`supuestos: {golpe_ticks: 7}`) anotando de dónde sale (un comentario con la medición y la fecha) para que se pueda revisar.
- **`POST /api/animacion/script`** `{escenario, origen?, forzar?}` → `{ticks, marcas, jugadores, entidadObservada, avisos, errores, recortado, supuestos, cache}`. Reglas: `Origin` propio obligatorio (403), `Content-Type: application/json` (415), cuerpo ≤ 2 KB (413), JSON o tipos mal (400); `escenario` solo vale si es el nombre de un archivo de `escenarios_animacion/` (cualquier otra cosa, con `..`, NUL, rutas o más de 100 caracteres: 404); un escenario sin `script` es 400. **El servidor nunca importa lo que mande el cliente y nunca pasa `confiarOrigen`**: el origen de los scripts es un id de la lista fija que el servidor ya conoce (`origenes` en `/api/animacion/escenarios`: `pack:<n>` de `--pack`, `mundo:<rp>` del mundo, `addon:<id>` del registro), que se resuelve en el servidor a `{origen}`; por defecto el que equivale al `script.origen` del escenario y, si el archivo apunta a un directorio que no está en la lista, 400 sin ejecutar nada. Una ejecución a la vez (otra mientras corre: 409), con el `limite_ms` del bloque. Se cachea por escenario y origen hasta que cambia el archivo del escenario (tamaño y mtime; un cambio en el BP no lo invalida: `forzar: true` o el botón). A través del lanzador los únicos `POST` que se reenvían al hijo son este y el del vídeo. `GET /api/animacion/escenarios` marca con `conScript` los escenarios con script y da `script: {observa, ticks}` y `origen` (id o `null`), nunca el bloque entero ni rutas.
- Endpoints (todos `GET`, salvo los dos `POST` anteriores, `Cache-Control: no-store`, mismas comprobaciones de `Host`/`Origin`; las rutas de recursos se resuelven siempre por el `Conjunto`, nunca uniendo texto del cliente a una ruta): `/api/animacion/criaturas`, `/api/animacion/criatura?id=&pack=`, `/api/animacion/textura?id=&ruta=` (solo rutas del paquete de esa criatura; un `.tga` sale como PNG), `/api/animacion/sonido?id=&sonido=&n=` y `/api/animacion/escenarios`.
- Pruebas: `tests/sim_anim_servidor.test.js` y `tests/sim_anim_modelo.test.js` (modelo sin DOM). La página en sí se comprueba a mano con la receta de captura de «Para agentes» (punto 7): abre `Animaciones`, elige una criatura de prueba y comprueba que el `<canvas>` (`#anim_lienzo`) tiene píxeles con alfa > 0; las capturas con contenido de terceros no se commitean.

## Scripts reales en escenarios de animación

Un escenario de animación puede llevar un bloque `script` (solo datos) que ejecuta, sin modificarlos, los scripts de servidor reales de un addon sobre la API de Script simulada (`mc/`). Cada efecto observable deja una **marca** con el tick del servidor y el resultado (`ResultadoScript`) devuelve marcas, jugadores (con su dimensión), avisos, errores y supuestos.

- **Origen del BP** (`script.origen`): `{pack}` (directorio de un BP o de un RP; con RP se busca su BP hermano), `{mundo, rp}` (RP por nombre entre los packs del mundo y su BP) o `{addon}` (RP del registro de Warland API). La raíz de scripts y la entrada salen del módulo `script` del `manifest.json`; **el BP debe traer JavaScript compilado** (con solo `.ts` falla con "compila el addon antes de simular"). Los JSON de `entities/` del BP alimentan `triggerEvent` y `entity_spawned`.
- **Camino principal: las acciones del escenario** activan las suscripciones reales del pack: `aparecer`, `herir`, `matar`, `golpear`, `interactuar`, `usar_objeto`, `evento_entidad` y `scriptevent`. Al cargar el BP, el corredor entrega siempre `startup` y `worldLoad` en el tick 0 y en ese orden, antes de `preparar` y de las acciones (como el juego); `preparar` (lista de `llamada`) corre después, también en el tick 0.
- **Camino secundario: `llamada`** `{modulo, funcion, args}` (con `cada_tick` / `hasta_tick`); los argumentos pueden llevar `{"$entidad": id}` y `{"$jugador": id}`, que se sustituyen por los objetos simulados. `modulo` es relativo a la raíz de scripts (sin `..`, ruta absoluta ni esquema).
- **Un proceso hijo por escenario** (`animacion/corredor_scripts.mjs` lanza `script_hijo.mjs`, memoria acotada a 400 MB). Pasado `limite_ms` (20 000 por defecto, 100..120 000) el hijo muere con el error "el script no terminó en N ms (¿bucle infinito?)". Las marcas se recortan en `MAX_MARCAS` (20 000) con aviso. `ticks` va de 1 a 12 000.
- **Integración** (`ejecutarAnimacion`): `correrScript` → `marcasAEventos` → mezcla con los `eventos` a mano → `simular`. `traza.script = {ticks, jugadores, entidadObservada, marcas (anotadas con convertida/motivo/evento), recortado}`; `errores` del script en `traza.errores`, avisos en `traza.avisos` y los supuestos (reloj y azar deterministas, orden de arranque, mezcla) en `supuestosAplicados`. Un BP sin JavaScript, un origen ilegible o un hijo caído dan `errores` (nunca excepción); un bloque inválido es un error de escenario (código 1). La semilla del azar es `supuestos.semilla_random`.
- **Seguridad del origen**: `script.origen` admite rutas absolutas (`{pack}`, `{mundo}`), válido para un archivo local de la CLI. `ejecutarAnimacion` solo lo acepta si el llamador pasa `entornoScript: {confiarOrigen: true}`; cualquier llamador alcanzable desde la red (la pestaña) debe pasar `entornoScript: {origen}` ya resuelto desde una lista fija del servidor, que manda sobre el del escenario; así lo hace `POST /api/animacion/script` (ver «Pestaña Animaciones»).
- Los textos de salida no llevan rutas absolutas (solo se reescriben los textos que parecen una ruta del sistema de archivos; una marca como `sonido/golpe` no se toca). Tests: `tests/sim_script_corredor.test.js`, `tests/sim_script_cli.test.js`.
- **Inventario de humo** (condicionado a `WARLAND_EXTERNAL_ROOT`): `tests/sim_script_humo.test.js` carga cada BP con JavaScript del servidor de pruebas (descubiertos por glob, un hijo cada vez) con un mundo casi vacío y solo `startup` y `worldLoad`, y escribe el inventario de lo que falta en stdout (y en `$WARLAND_INVENTARIO_SALIDA/inventario.json` si se define, fuera del repositorio). Los nombres que `@minecraft/server` y `@minecraft/server-ui` exportan en sus typings y el simulador no tiene se sirven como "no simulado" perezoso (enumeraciones: el miembro leído es una cadena estable), así que un `import {X}` ausente ya no impide cargar (los miembros de una enumeración salen de los typings; `Object.keys`, `for...in` e `in` también dejan aviso; `WARLAND_TYPINGS_RAIZ` apunta a otro directorio tipo `node_modules`, solo para pruebas). Un paquete que no carga o una API que falta son datos, no fallos; falla si el corredor se cuelga, si un hijo pasa de 400 MB de RSS, si el texto lleva rutas o si el árbol de BP cambia.

### Vídeo

```
npm run animar -- --criatura <id> [--video [archivo.mp4]] [--png] [--fps <n>] [--bucles <n>] [--duracion-max <s>] [--lado-max <px>] [--cliente <nombre>] [--calidad juego ...]
```

- Necesita `ffmpeg` y `ffprobe` (en el `PATH` o `WARLAND_FFMPEG`). Sin ellos: `ffmpeg no disponible: ...` y código 1; con `--png`, los PNG se escriben igualmente.
- `--video` escribe el MP4 (con el sonido de los eventos del cliente observado mezclado en su tiempo) y su JSON compañero `<nombre>.json` en `--salida` o en un directorio temporal. El archivo va sin directorios (`../x.mp4` o una ruta absoluta es error de argumentos). Sin nombre: `<escenario>.mp4`. No escribe PNG salvo con `--png`.
- `--fps` entero 1 a 60 (por defecto 30; manda sobre `supuestos.fps`); `--tam` debe ser par; `--bucles` entero >= 1; `--duracion-max` (por defecto 60 s) y `--lado-max` (por defecto 1080 px) son el presupuesto: se recorta imagen y audio con aviso en la traza, en el JSON y en stderr. Una criatura implícita dura el clip más 1 s de cola para el sonido.
- Sin `--calidad juego` el vídeo usa el perfil `basica` y avisa `vídeo con perfil básico: sin luz, niebla ni cielo`.
- stdout sigue siendo la traza JSON, más `video: {archivo, json}` (nombres relativos); stderr añade `vídeo: ...` y `avisos del vídeo`. Códigos: 0 correcto, 2 traza con errores (no se genera vídeo), 1 argumentos o `ffmpeg` ausente. Prueba: `tests/sim_video_cli.test.js`.

### Grabar para comparar

```
npm run animar -- --criatura <id> --calidad juego --comparar <grabacion.mp4> [--desfase <s>] [--recorte x,y,w,h] [--laminas <n>] [--salida <dir>]
```

`--comparar` implica `--video` (necesita `ffmpeg` y `ffprobe`), abre la grabación en solo lectura y escribe en `--salida` (o en un directorio temporal) `<nombre>_lado_a_lado.mp4`, `<nombre>_lamina.png` y `<nombre>_comparacion.json`, además del vídeo de la simulación. La herramienta nunca escribe en `evidencias/`: la carpeta es para tus grabaciones (está ignorada por git) y solo se usa como salida si la pasas tú en `--salida`.

- `--desfase <s>`: segundo de la grabación en que cae el `t = 0` de la simulación (puede ser negativo). Manda sobre la detección automática.
- `--recorte x,y,w,h`: zona de la grabación que se compara (cuatro enteros >= 0, `w` y `h` > 0, dentro del encuadre).
- `--laminas <n>`: fotogramas emparejados de la lámina (1 a 16; por defecto 8).
- Códigos: 0 correcto; 1 si falta `ffmpeg`, un argumento es inválido, la grabación no existe o no se lee, o la comparación falla (incluido el caso que pide `--desfase`); 2 si la traza trae errores. Si la comparación falla no queda ningún archivo.
- stdout lleva la traza con `comparacion: {desfase_s, origen_desfase, lado_a_lado, lamina, json}` (nombres relativos); stderr imprime el desfase usado y los avisos.

Cómo grabar en el juego para que la comparación sea fiable:

1. En Ajustes de sonido baja a 0 las categorías de ambiente, clima, bloques y música (con la música del juego activada el detector de arranque no distingue el sonido de la entidad).
2. Graba **solo el audio de la aplicación del juego** (por ejemplo, la captura de aplicación de OBS con PipeWire), sin otros sonidos del PC.
3. Colócate quieto en el mismo sitio para toda la toma, con un encuadre estable y sin interfaz (F1 oculta el HUD).
4. Empieza a grabar unos segundos antes del primer sonido: hacen falta 0,5 s de silencio al principio para medir el ruido de fondo.
5. Deja la grabación en `evidencias/`.

Cómo leer el resultado: `desfase_s` es el instante de la grabación en que cae el `t = 0` de la simulación; `origen_desfase` dice si salió de la detección (`automatico`) o de `--desfase` (`manual`). Si la grabación no tiene un arranque de sonido claro (sin pista de audio, ruido de fondo alto, dura menos de 0,5 s o no hay un salto nítido), o la simulación no tiene sonidos, la herramienta no inventa un desfase: falla con el motivo y pide `--desfase`. En ese caso mira la grabación, anota el segundo en que ocurre el primer sonido, réstale el instante de ese sonido en la simulación y repite el comando con `--desfase`. Con un desfase automático conviene mirar igualmente la lámina: si simulación y grabación no coinciden, repite con `--desfase` manual. La comparación es visual, no mide parecido ni valida Bedrock; las aproximaciones están en `DIFERENCIAS.md`.

## Sonido en los menús

La página reproduce el sonido de los botones (el `sound_name` del `button_mappings` del JSON UI) y el de un `playSound`/`/playsound` de script. La casilla «Sonido» de la barra lo enciende o apaga (activada por defecto, no se guarda); apagada, el sonido se resuelve y avisa pero no se descarga ni suena.

- **Rutas** (loopback, solo GET, sobre los RP del escenario, no sobre los de la animación): `GET /api/animacion/sonido_ui?id=<sonido>` devuelve `resolverSonidoUi` (archivos con `existe`, `reproducible`, `peso`, `volumen`, `tono`) y, si no se resuelve, `aviso` y `motivo`; `GET /api/animacion/sonido_ui/archivo?id=<sonido>&n=<i>` entrega los bytes `.ogg`/`.wav` del archivo `i` de `archivos` (índice de la definición, incluidos los ausentes). Solo se sirven archivos bajo `sounds/`. La ruta expone cualquier id de `sound_definitions` de esos RP, solo en loopback.
- **Variantes**: la página sortea entre los archivos reproducibles según `weight` (`Math.random`); `volume` y `pitch` de la llamada mandan sobre los de la definición (acotados a 0..1 y 0,25..4).
- **Avisos**: `sonido 'ID': sin definición en sound_definitions` | `sin archivo` | `formato no reproducible`, el mismo texto que en la vista previa de animación y la exportación. Salen una vez por id y sesión en `#avisos` (modo texto y JSON UI) y en el panel de dibujo. El bloqueo de autoplay del navegador o la falta de `AudioContext` se avisan en `#sonido_msg`.
- **Traza**: cada sonido de un paso entra en `pasos[i].nuevos.sonidos` (`id`, `fuente` `boton`|`script`|`comando`, `tick`, `volumen`, `tono`, `resuelto`, `motivo`, `candidatos`) y `regresion` lo compara. `pulsar(indice)` de la API headless no suena (no tiene geometría).
- **Fuentes**: las `Fuentes` del menú se abren perezosas, una vez por servidor; un cambio de RP exige reiniciar el servidor.
- Los sonidos de botón del juego vanilla son `.fsb` y no suenan (ver `DIFERENCIAS.md`). No es validación de Bedrock.

## Recorridos

Un recorrido es un JSON v1 (`version`, `escenario`, `pantalla {preset, escalaGui}`, `pasos`) con acciones de entrada (`clic`, `rueda`, `arrastrar`, `tecla`, `pulsar`, `cerrar`), cada una con su `tick` absoluto y, opcional, `ms` (nunca entra en la traza). Lo define y valida `recorrido/formato.js`.

Reproducir: `npm run recorrido -- <archivo.json> [--escenario otro] [--escenarios dir]`. La traza (JSON) sale por `stdout`; es determinista (dos ejecuciones dan la misma salida) y no lleva rutas absolutas. Fixtures de ejemplo: `tests/fixtures/sim/recorrido/basico.json` y `con_error.json`.

Códigos de salida: 0 todo bien; 2 si hubo errores del addon o algún paso con `resultado.error`; 1 archivo inexistente o inválido, argumento desconocido o escenario desconocido (sin traza, mensaje por `stderr`).

Etiquetas de la traza: `resultado`, `formulario`, `desplazamientos`, `resumen` y `nuevos.log` son `medido`; `noSimulado` es `supuesto`. `objetivo_distinto` avisa de que un clic cayó en otro botón que al grabar. Es evidencia del simulador, no validación de Bedrock.

Límites: último `tick` <= 72000, <= 5000 pasos, <= 1 MiB. Las animaciones de la página van por reloj real y headless no las muestrea (un clic sobre un botón animado puede dar `sin_boton`); las texturas vanilla tardías y la latencia real no se reproducen, solo los ticks; la grabación contiene solo acciones, escenario y pantalla.

### Grabar en la página

El botón **Grabar** (junto a Inspeccionar, habilitado cuando los recursos de JSON UI ya cargaron) reinicia el escenario y graba desde el tick 1: guarda `wl_grabar` (el nombre del escenario) en `sessionStorage` y recarga; la página consume la marca nada más arrancar y solo reanuda si el escenario cargado es ese y arrancó bien. Si el navegador bloquea `sessionStorage`, la página sigue funcionando pero avisa de que no se puede grabar tras recargar. Registra clic, rueda, arrastre, tecla, pulsar (modo texto) y cerrar (botón o Esc). Al pulsarlo de nuevo aparece el enlace **Descargar recorrido** (`recorrido-<escenario>.json`), validado con `validarRecorrido`. Un arrastre cancelado o sin soltar no se graba (se avisa).

La grabación se detiene sola, con aviso, al: disparar un scriptevent, aplicar propiedades de jugador o mundo, salir de la vista Menús, cambiar el preset o la escala GUI, cambiar entre modo JSON y texto, pulsar Reiniciar o cambiar de escenario (no recarga: descarga y vuelve a pulsar), o alcanzar los límites (72000 ticks, 5000 pasos, 1 MiB). Grabar y el modo Inspeccionar son excluyentes: encender uno apaga o detiene el otro. Humo en navegador real: `tests/sim_recorrido_navegador.test.js`.

## Regresiones

Una regresión es un caso: una carpeta con un recorrido grabado (`recorrido.json`, ver Recorridos) y el resultado aprobado (`bueno/`). `npm run regresion -- <carpeta> [--aprobar] [--pantallas grabada,movil] [--caso nombre] [--escenarios dir]` reproduce cada caso de la carpeta en cada pantalla, compara la traza y la lista de dibujo con lo aprobado y dice qué cambió, sin navegador y de forma determinista.

Estructura de un caso (`<carpeta>/<caso>/`): `recorrido.json`, `bueno/<pantalla>/traza.json` y `bueno/<pantalla>/<inicial|paso-NNNN>.lista.json` (una instrucción de dibujo por línea). Un caso es hermético si tiene `registro.json` (registro propio con sus resource packs `rp/`); entonces no entra nada del cliente, del registro real ni de `WARLAND_BEDROCK_VERSION_DIR`, `WARLAND_SIM_RP_OVERRIDES` y `WARLAND_EXTERNAL_ROOT`. Sin él usa el entorno real (`entorno.hermetico: false` en la traza). El escenario va en `escenarios/<caso>.mjs` del caso o en `--escenarios`.

`--aprobar` es la única forma de escribir `bueno/` (solo bajo la carpeta del caso): imprime una línea por caso y pantalla (`aprobado (N cambios)` o `sin cambios`) y no informa de diferencias. Sin él nunca se escribe nada.

Salidas: 0 todo igual; 2 hay diferencias o falta el resultado aprobado; 3 no comparable (entorno, pantalla o versión de traza distintos, o `bueno` incompleto o ilegible); 1 entrada inválida (sin informe, mensaje por `stderr`). Si hay 2 y 3 gana 2. El informe no nombra la carpeta recibida ni rutas.

Pantallas: `grabada` (la del recorrido, se reproduce por coordenadas como en 5a) y `movil` (por objetivo: botón e id de scroll normalizado, que cambia entre `scroll_mouse` y `scroll_touch`).

| Aspecto | Estado |
|---|---|
| Traza (resultados, formularios, desplazamientos, textos) y lista de dibujo del simulador | medido |
| `movil-horizontal`: 2400x1080 px, escala GUI 3 (800x360), `$touch` y `$pocket_screen` true, `$desktop_screen` false | supuesto, entera |
| `noSimulado` | supuesto |

Casos incluidos (`tests/fixtures/sim/regresion/`, escritos desde cero y herméticos): `tienda` (7 pasos), `misiones` (scroll con rueda y teclas), `bestiario` (arrastre y textura ausente), `cosmeticos` (selección y botón fuera del scroll) y `sonidos` (cuatro botones con `sound_name`; solo se comprueba que la lista lo lleva, el sonido real es 5c). Cada caso pesa menos de 256 KiB.

Límites: no compara píxeles; no recorre las ramas `$touch` de los packs vanilla; reproducir por objetivo no es fiel al gesto del humano (un paso `recortado`, `tapado` o no reproducible no consume ticks y los siguientes se adelantan: el informe muestra el paso no reproducible y el adelanto de los siguientes solo se ve por sus efectos, porque `tick` y `retraso` no se comparan); las animaciones siguen siendo el límite de 5a. A futuro: capturas PNG con un rasterizador propio de 600-900 líneas o captura CDP, que no es determinista.

## Perfilado

`npm run recorrido -- <archivo.json> --perfil <perfil.json> [--repeticiones N]` y `npm run regresion -- <carpeta> --perfil <dir> [--repeticiones N]` miden dónde se va el tiempo de un recorrido o de una regresión. `N` es un entero de 1 a 50 (por defecto 5); sin `--perfil`, `--repeticiones` es un error, y con `--aprobar` también. El JSON de perfil es siempre un archivo aparte de la traza, nunca dentro de `bueno/` (una ruta con un segmento `bueno`, o el propio recorrido de entrada, se rechaza con salida 1). En `regresion` escribe `<dir>/<caso>.<pantalla>.perfil.json`. Sin `--perfil` la salida es idéntica a la de siempre y el código de salida no cambia con él.

Formato (versión 1): `{version, entorno {node, plataforma, hermetico, vanilla, pantalla {preset}}, repeticiones, avisos, ejecuciones [{total_ms, sin_atribuir_ms, tramos {id: {n, total_ms, max_ms}}, ticks {n, total_ms, max_ms}}], resumen {id: {min_ms, mediana_ms, max_ms}}}`. `resumen` es el mínimo, la mediana y el máximo, entre repeticiones, del `total_ms` de cada id (sin percentil 95).

Qué mide cada tramo: `escenario` (carga del BP y del escenario, con los ticks de su `abrir`), `recursos` (con `recursos.vanilla`, `recursos.documentos`, `recursos.texturas` y `recursos.resto`), `ui.calculo`, `ui.lista` y `ui.dom` (solo en la página; mutación del DOM). `ticks` es `tick.script`: solo la parte síncrona del tick; las continuaciones de promesas no se atribuyen a él y quedan en `sin_atribuir`. `sin_atribuir_ms` es lo que no se midió, no una pausa de nada concreto, y `ui.dom` no incluye el layout ni el pintado del navegador.

Los tiempos son evidencia local del simulador, no tiempos de Bedrock. El reloj del navegador puede tener resolución gruesa (y los tiempos incluyen pausas del GC). La repetición 1 se ejecuta en el propio proceso; las 2 a N relanzan un proceso (marca interna `--_repeticion`, no documentada para uso) y una traza distinta de la primera, o una repetición que falla, queda en `avisos` sin cambiar el código de salida. El coste de `regresion --perfil` es N × casos × pantallas ejecuciones.

Panel «Perfil» del estudio: el botón «Perfil» enciende una tabla (filas `tr[data-id]`) con la última acción: un cambio de formulario, su `ui.calculo` más el primer cuadro tras él (`ui.lista` y `ui.dom`). Al encenderlo se fuerza un render para tener una acción; la tabla se refresca como mucho 4 veces por segundo y apagado no mide nada. Humo en navegador real: `tests/sim_perfil_navegador.test.js`.

### Progreso y cancelación de la exportación de vídeo

- **`GET /api/animacion/video/progreso`** → `{activo, fase: 'simulacion'|'audio'|'codificacion'|null, hechos, total, escenario, calidad, desde_ms}`. `activo` solo es cierto durante una exportación de vídeo (no durante un script). La fase `simulacion` es indeterminada (`hechos` y `total` nulos). La página lo sondea cada 500 ms sin solapar peticiones y deja de hacerlo al volver el POST de exportación, ante un error de red o si cambió el escenario.
- **`POST /api/animacion/video/cancelar`** (cuerpo `{}`, `Origin` propio y JSON; otro método da 405) → `200 {cancelado: true}` si se pidió la cancelación; `404` si no hay una exportación de vídeo activa. La exportación cancelada responde `410 {error: 'exportación cancelada'}` en su propio POST; el `409` no cambia. En un servidor local de un solo usuario la cancelación es anónima: cualquiera con acceso al puerto puede pedirla.
- La cancelación en `simulacion` espera al final de la simulación (la página lo avisa junto al botón «Cancelar»); en `audio` y `codificacion` se aplica en el siguiente sonido o fotograma. Cancelar durante el cierre del vídeo también vale, y la verdad es la respuesta del POST de exportación, no la de cancelar.
- Con el lanzador, reiniciar el servidor (cambio de escenario o de servidor) corta la exportación en curso.

## Para agentes

Cómo comprobar un menú sin abrir el juego, para cualquier addon que use la librería (Codex o Claude):

0. **Antes**: `npm run simular` ejecuta primero `tsc` (compila el BP de Warland API y escribe su salida). Para una comprobación que no compile nada usa `npm run simular:rapido` (con el BP ya compilado).
1. **Traza sin navegador**: `npm run simular:rapido -- --headless <escenario>` imprime una traza JSON (`formularios`, `dibujos`, `errores`, `consola`, `noSimulado`, `log`). Códigos de salida: 0 sin errores; 2 si la traza trae `errores`; 1 si el escenario no existe o no carga, o los argumentos son inválidos (el motivo sale por stderr).
2. **Qué dice cada `dibujo`** (`api.dibujo()` en los pasos, o `dibujos` en la traza): `ruta` (qué diseño eligió el enrutador), `noSoportados` (elementos que el motor no sabe dibujar y por qué), `propiedadesIgnoradas`, `texturasAusentes`, `avisos`, `textos` visibles, `botones` (índices visibles), `botonesFormulario` (cuántos botones envió el formulario) y `botonesSinDibujar` (índices enviados que no tienen caja visible con área dentro de la pantalla). Un menú sano tiene `noSoportados`, `texturasAusentes` y `botonesSinDibujar` vacíos y los textos esperados; un botón enviado y no dibujado es el síntoma de un contenedor perdido o de tamaño cero. Los recursos (incluido el JSON UI vanilla) se cargan una vez por formulario abierto: los pasos de entrada (`rueda`, `arrastrar`, `tecla`, `clic`) solo repiten el layout, pero un recorrido largo entre formularios tarda: no es un cuelgue.
3. **Pasos con guion** (navegar y dibujar cada página). `ejecutarHeadless` está en `tools/simulador/headless.mjs` y solo funciona si el proceso arranca con el gancho de `@minecraft/*`: `node --import ./tools/simulador/node_registro.mjs <script>.mjs` (con `./` delante), desde `warland_api/`. `api` ofrece `formulario()` (espera a que haya uno), `dibujo()`, `pulsar(indice)`, `cerrar()` y `avanzar(ticks)`; para listas con desplazamiento, `rueda(muescas, {x, y})` (positivas = abajo), `arrastrar([x0, y0], [x1, y1])`, `tecla(nombre, {scroll})` (va al scroll bajo el último puntero o al único con desplazamiento; con varios y ninguno bajo el puntero falla pidiendo `{scroll: id}`), `clic(x, y)` (si no acierta ningún botón no responde nada y por eso no avanza ticks, a diferencia de `pulsar`) y `desplazamiento()` (scrolls con su `y` y `yMax`). Cuando algún scroll visible tiene `yMax > 0`, `dibujo()` añade `scrolls`, `fueraDeVista` (`[{indice, y_necesario}]`: botones que existen pero quedan fuera de la zona visible) y `supuestosScroll`; `botonesSinDibujar` no cambia. Ejemplo mínimo (`pasos.mjs`, guárdalo fuera del repositorio):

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
   **Escenarios de prueba con desplazamiento**: `npm run simular:rapido -- --escenarios <dir> <nombre> --no-abrir` sirve también la carpeta de escenarios por `/sim/escenarios/` (la página importa el escenario desde ahí). Humo en navegador: `tests/sim_scroll_navegador.test.js` abre un navegador Chromium sin interfaz (variable `WARLAND_NAVEGADOR`, `chromium`, `google-chrome`, `brave-browser` o Brave en flatpak) con perfil temporal, controla la página por CDP (rueda, arrastre y clic) y comprueba que el índice pulsado coincide con la secuencia equivalente en headless; sin navegador se omite con un `AVISO`.
4. **Cambiar de escenario sin navegador** (con un servidor ya arrancado por `npm run simular:rapido -- <escenario> --puerto <puerto> --no-abrir`, que es el lanzador): `curl -s http://127.0.0.1:<puerto>/api/catalogo` lista `{actual, escenarios, sinEscenario}`; `curl -s -X POST -H 'Content-Type: application/json' -H 'Origin: http://127.0.0.1:<puerto>' --data '{"nombre":"<escenario>"}' http://127.0.0.1:<puerto>/api/cambiar` cambia de escenario (200 con el nuevo; 502 con el motivo si no carga y sigue el anterior; 409 si hay otro cambio en curso) y, para una interfaz sin escenario, el mismo `curl` a `/api/relleno` con `{"addonId":"<addon>","interfaceId":"<interfaz>"}` crea el escenario básico y devuelve su `nombre` (después se cambia a él). Sin `Origin` o sin `Content-Type: application/json` el `POST` se rechaza (403 / 415).
5. **Qué falta por cubrir**: `npm run simular -- --listar` dice qué interfaces del registro no tienen escenario; `npm run simular -- --relleno <addon>/<interfaz> --headless` crea uno básico (texto y tres botones) y devuelve su traza.
6. **Partir de cero**: `npm run simular -- --nuevo <addon>/<interfaz> --headless` crea el menú, su RP y su escenario (por defecto en `tools/simulador/nuevos/`, ignorado por git) y devuelve la traza con el dibujo del primer formulario.
7. **Captura de pantalla** con cualquier navegador basado en Chromium (Chrome, Chromium, Brave, Edge), sin interfaz y con un **perfil temporal**. Dos trampas: la página tarda en dibujar (la primera carga lee el JSON UI vanilla completo: hasta unos 25 s en frío) y `--screenshot` a secas dispara al cargar y saca una página vacía. Receta:
   1. Arranca un servidor propio en segundo plano (`npm run simular:rapido -- <escenario> --puerto 8766 --no-abrir &`) y guarda su PID.
   2. Lanza el navegador con depuración remota y perfil temporal: `<navegador> --headless=new --no-sandbox --disable-gpu --user-data-dir=<dir temporal> --remote-debugging-port=9333 about:blank &` (guarda el PID; en un flatpak añade `--filesystem=<dir temporal>` a `flatpak run` y espera unos segundos a que `curl http://127.0.0.1:9333/json/version` responda).
   3. Por CDP (Node 26 trae `WebSocket` y `fetch`): `PUT /json/new?about:blank`, conecta al `webSocketDebuggerUrl` de la pestaña, `Page.navigate` a `http://127.0.0.1:8766/`, **espera sondeando** hasta que `document.querySelector('#lienzo').children.length > 0` (en JSON UI) y llama a `Page.captureScreenshot` (`Emulation.setDeviceMetricsOverride` para fijar 1920x1080). Guarda el PNG decodificando el base64.
   4. Al terminar, cierra la pestaña (`/json/close/<id>`), mata solo los procesos que arrancaste (servidor y navegador, por PID) y borra el perfil temporal.
   Si la captura muestra UI vanilla, no la commitees.
8. **Revisar packs sin abrir el juego**: `npm run revisar -- --json [--mundo <mundo>]` (también con `--pack <dir>`, `--solo <lista>`). Códigos 0 sin hallazgos, 2 con hallazgos, 1 argumentos inválidos. En el JSON, `hallazgos[].gravedad` distingue `error` (algo roto o que el juego descartará) de `sospecha` (heurística que pide mirar, sobre todo los tiempos); `avisos` es lo que no se pudo comprobar y `supuestos` lo que se dio por cierto; los avisos no cambian el código. Es válido para addons ajenos (los del equipo).
9. **Reproducir una animación**: `npm run animar -- --criatura <id> --headless` (o `npm run animar -- <escenario>`, o `npm run animar -- --escenario <archivo.mjs>` para un escenario por ruta; `--listar-criaturas` para ver ids). Lee la traza de stdout: `supuestos` y `supuestosAplicados` (qué se dio por cierto, incluidas las `consultas` fijadas con `--consulta q=valor`), `avisos`, `resumen.desfases` (sonido del servidor contra inicio de animación), `resumen.cortes`, `clientes[].observaciones` y `clientes[].png` (nombres de los PNG de `--salida`). Para un attachable de primera persona usa `--vista mano` (con `--vista primera` el PNG sale vacío; ver el supuesto `camara_mano`). Con un bloque `script` (scripts reales del addon sobre la API simulada) lee además `traza.script.marcas` (cada marca con `convertida` y el `motivo` si no se pintó), y recuerda que un escenario puede combinar marcas del script y `eventos` a mano (a igual tick, primero la mano; cada evento lleva `origen`: `escenario` o `script`). Códigos 0 / 2 (hay `errores`, p. ej. BP sin JavaScript compilado) / 1 (argumentos, escenario, bloque `script` o criatura inexistente).
   **Imagen con calidad juego**: `npm run animar -- --criatura <id> --calidad juego --luz dia|noche|cueva|0..15 --fondo cielo|transparente|r,g,b,a [--tam <px>]` dibuja con el perfil parecido al juego (cielo, suelo, luz de entidad, niebla, mancha); sin `--tam` el PNG mide 1024 px (16 a 1080 con `juego`). Lee `traza.calidad` (`{perfil, luz, fondo, calibrado: false}`, solo con `juego`) y `supuestosAplicados` (incluye `sin calibrar`); `--luz` fuera de 0..15 avisa y usa `dia`; sin cliente vanilla el suelo es plano y sale el aviso. Sin `--calidad juego` todo queda como antes.
    **Vídeo**: `npm run animar -- --criatura <id> --video [archivo.mp4] [--png] [--fps <n>] [--bucles <n>] [--duracion-max <s>] [--lado-max <px>] [--calidad juego]` escribe un MP4 con el sonido mezclado y su JSON en `--salida` (o un directorio temporal); necesita `ffmpeg`/`ffprobe`; presupuesto por defecto 60 s y 1080 px (se recorta con aviso); `--fps` 1 a 60 (por defecto 30), `--tam` par. stdout lleva la traza con `video: {archivo, json}`. Códigos: 0, 2 traza con errores (sin vídeo), 1 argumentos o `ffmpeg` ausente (los PNG de `--png` salen igual). Ver «Vídeo».
   **Comparar con una grabación**: `npm run animar -- --criatura <id> --calidad juego --comparar <grabacion.mp4> [--desfase <s>] [--recorte x,y,w,h] [--laminas <n>]` (implica `--video`; ver «Grabar para comparar»). Lee `traza.comparacion` (`{desfase_s, origen_desfase, lado_a_lado, lamina, json}`) y, en `<nombre>_comparacion.json`, `fotogramas_lamina`, `tramo_comun_s`, `encuadre`, `avisos` y `supuestos`. `origen_desfase: 'automatico'` es el instante del primer sonido de la grabación menos el de la simulación; repite con `--desfase <s>` cuando el comando falle pidiéndolo o cuando la lámina no coincida. Código 1 con la grabación ausente o ilegible, argumentos inválidos o `ffmpeg` ausente. Prueba: `tests/sim_comparar_cli.test.js`.
   **Receta con scripts reales** (copia `escenarios_animacion/_plantilla.mjs` a un archivo tuyo, fuera del repositorio si nombra addons ajenos, y descomenta `script`): 1) `script.origen` apunta al BP (`{pack: <dir>}`, `{mundo, rp}` o `{addon}`), que debe traer JavaScript compilado (`scripts/main.js`); 2) `script.mundo` declara jugadores (`id`, `entra_tick`, `posicion`...), la entidad observada (`observada: true`; `aparece: true` si debe nacer por una acción) y, si el script mira el terreno, cajas de `bloques`; 3) `script.acciones` activa las suscripciones del pack (`aparecer`, `herir`, `matar`, `scriptevent`, `evento_entidad`...); solo si el flujo real necesita demasiada API, usa `llamada {modulo, funcion, args, cada_tick}` a las funciones exportadas, y `script.entrada` para no cargar todo el addon; 4) `observa` elige qué jugadores dibuja el motor (un cliente por jugador) y `ticks` cuánto dura; 5) ejecuta `npm run animar -- --escenario <archivo.mjs> --pack <RP de la criatura> --sin-png --json` (con `--salida <dir>` y sin `--sin-png` salen PNG) y lee stderr (lista de marcas con su `convertida`/`motivo`, `desfase <cliente>`, memoria) y `traza.script.marcas`/`traza.errores`/`traza.avisos`. **Límites**: un hijo por escenario con `limite_ms` (20 000 por defecto, hasta 120 000) y 400 MB; `ticks` ≤ 12 000; marcas ≤ 20 000; la API simulada es parcial, lo que falta sale como `no simulado: <api>` en `avisos` (nunca en silencio) y un script que lanza queda en `errores`; `Date.now()`, `new Date()` sin argumentos, `Date()`, `performance.now()` y `Math.random` son deterministas; la cámara no se dibuja desde su punto de vista. **Seguridad**: el código del BP corre sin sandbox en el hijo (puede hacer `import 'node:fs'`): la misma confianza que `node archivo.mjs`. El archivo de `--escenario` se importa en el proceso de la CLI (úsalo solo con archivos propios); el BP se ejecuta de verdad en un proceso hijo, así que solo se debe pasar uno de confianza; todo lo externo se lee sin escribir y la pestaña nunca recibe rutas del cliente (solo ids de una lista del servidor). Un caso completo con dos addons reales está en `tests/sim_script_real.test.js`.
10. **Recursos de animación por `curl`** (con un servidor ya arrancado, como en el punto 4): `curl -s http://127.0.0.1:<puerto>/api/animacion/criaturas` (lista `{fuentes, grupos, avisos}`), `.../api/animacion/criatura?id=<id>&pack=<pack>` (el `PaqueteCriatura` JSON), `.../api/animacion/textura?id=<id>&ruta=<ruta de textura>` (PNG), `.../api/animacion/sonido?id=<id>&sonido=<idSonido>&n=0` (`.ogg`) y `.../api/animacion/escenarios` (con `conScript` y `origenes`). Para un escenario con script: `curl -s -X POST -H 'Content-Type: application/json' -H 'Origin: http://127.0.0.1:<puerto>' --data '{"escenario":"<nombre>"}' http://127.0.0.1:<puerto>/api/animacion/script` devuelve las marcas (403 sin `Origin`, 415 sin `Content-Type` JSON, 404 si el nombre no está en la carpeta de escenarios de animación, 409 si ya corre otro script; tarda lo que el script). El motor que corre la pestaña Animaciones es el mismo que el de `npm run animar` (mismo `simular`, mismos supuestos por defecto). Para elegir las fuentes: `--mundo`/`--pack` al arrancar.
11. **Receta de extremo a extremo (calidad juego)**: 1) `npm run animar -- --criatura <id> --calidad juego --luz dia --video mob.mp4 --salida <dir>` (con `--pack <RP>` o `--mundo <mundo>` si hace falta; necesita `ffmpeg`); 2) lee `<dir>/mob.json` (`video`, `audio.sonidos` con `t_s`, `silencio_inicial_ms` y `omitido`, `calidad.calibrado`, `supuestos`, `avisos`) y, con `ffmpeg -i mob.mp4 -vf fps=2 f_%02d.png` o con `--png`, mira los fotogramas; 3) graba lo mismo en el juego (ver «Grabar para comparar») y repite con `--comparar grabacion.mp4`; lee `<nombre>_comparacion.json` y la lámina. **Límites**: sin cliente vanilla el suelo es plano; MP4 sin alfa; 60 s y 1080 px por defecto; el sonido es el archivo 0 de cada definición; la luz de entidad, la niebla, el tinte del suelo, la mancha y el brillo están **sin calibrar** (el cielo y la luz de noche sí, con capturas); las partículas (cuadros a cámara, `particles_alpha`/`blend`/`add`, ancla fija; ver `DIFERENCIAS.md`, «Calidad juego: partículas») también están **sin calibrar** y sin cliente vanilla o sin su textura salen de color plano con aviso; no hay estrellas, nubes ni sombra proyectada; el resultado no valida Bedrock. **Pendiente**: calibrar la luz de entidad con 4 a 6 capturas `luz_<mob>_dia.png`/`luz_<mob>_noche.png` en `evidencias/` (ya hay tres mobs, falta la luz de entidad y la niebla) y comparar las partículas con una captura. El botón «Exportar vídeo» de la página ya existe (ver «Pestaña Animaciones»). Aceptación con el coloso real: `tests/sim_calidad_juego_real.test.js`; rendimiento: `node tools/simulador/animacion/medir_rendimiento.mjs --perfil juego` (1024 px: ≈ 63 ms por fotograma y ≈ 175 MB, ver `DIFERENCIAS.md`).
12. La traza y el dibujo no sustituyen la prueba en el juego.

### Animaciones: línea de eventos (para agentes)

Para reproducir una animación hay que dar al motor una lista de eventos `[{tick, tipo: propiedad|golpe|equipar|sonido|camara|animacion|variable, ...}]` (campos en la tabla de "Línea de tiempo y traza", más arriba; el esquema de la traza está justo debajo de esa tabla); es el formato que usarán los scripts reales. Se consulta la traza así: `clientes[].pistas` (qué se reproduce y cuándo), `clientes[].eventos` (sonidos con `duracion_s` real) y `resumen.desfases` (sonido contra animación). Un tick fuera de rango, un `tipo` desconocido o un campo obligatorio ausente es `ErrorEscenario` con el índice del evento.

`reproducirHasta(t_s, cliente)` antes de que un cliente tardío entre devuelve un fotograma vacío con `sinEntrar: true` y `entra_s` (dibujable, sin aspectos). Los efectos de sonido de clips y controladores se resuelven con `description.sound_effects` y salen con el id del sonido real.

### Aceptación con addons reales (fases B y C)

Hecho cuando (criterios del reproductor, sin scripts reales): `tests/sim_anim_real.test.js` (condicionada a `WARLAND_EXTERNAL_ROOT` y, para los PNG, al cliente vanilla; sin ellos se omite con un `AVISO`) cumple el spec §11 con los packs reales de un addon externo (unas dagas y un coloso), que se leen sin escribir nada (el árbol se compara antes y después).

- **Dagas**: con `golpe_ticks: 6` (0,3 s) la variable de fase del attachable llega solo a 6/7 cuando `v.attack_time` ya vale 1; con 7 ticks (0,35 s, el valor fijo del addon) llega a 1 y la pose del último fotograma cambia. `resumen.margenes_corte` lo dice sin cálculo a mano: «corte fijo de 0.35 s (q.delta_time) llega 0.05 s después del final del golpe (0.3 s)».
- **Coloso**: con una línea de eventos escrita a mano (una propiedad de la criatura que arranca la secuencia, `sonido`, `camara`; al final, la misma propiedad vuelve a 0), el desfase del sonido contra la pista de la animación de salida es la latencia (0,1 / 0,2 / 0,3 s para 100 / 200 / 300 ms, ±1/fps), el estado del controlador sale 4,15 s después del inicio de la animación y `resumen.margenes_corte` informa que ese corte llega 0,15 s después del final del clip (4,0 s) y del sonido (4,0 s del `.ogg`). Un cliente tardío (`entra_tick: 40`) arranca su animación, su `q.life_time` y la cámara reenviada juntos en t = 2,0 s y, cuando llega el reinicio de la propiedad que cierra la secuencia (5,0 s en el servidor), ve su animación cortada a mitad (a los ~3,1 s de un clip de 4,0 s) mientras la cámara ya arrancó de cero (spec §11.2). Los sonidos de los eventos `sonido` se resuelven por `sound_definitions` con la duración real de su `.ogg`, sin añadirlos a mano al paquete.
- **`resumen.margenes_corte`** (`[{cliente, contra: 'clip'|'sonido'|'golpe', id, duracion_s, fin_s, corte_s, forma, query, margen_s, texto}]`) compara las duraciones fijas del Molang con el final real de clips, sonidos y golpes (umbrales y límites en [`DIFERENCIAS.md`](DIFERENCIAS.md#línea-de-tiempo-y-traza-motor-de-animación)); `npm run animar` lo imprime en stderr. `WARLAND_ACEPTACION_SALIDA=<dir>` deja los PNG de la prueba en `<dir>/dagas` y `<dir>/coloso`.
- **Falta (calibración en el juego)**: las dagas se reproducen con el golpe como supuesto (`golpe_ticks`), no medido en el juego. El coloso y el Rastreador ya corren con scripts reales (sección siguiente).

### Hecho cuando (criterios del reproductor con scripts reales, fase D)

`tests/sim_script_real.test.js` (condicionada a `WARLAND_EXTERNAL_ROOT`, y los PNG al cliente vanilla; se omite con un `AVISO` visible) ejecuta scripts de servidor reales **sin modificarlos**, en solo lectura (hash de los árboles antes y después). Los escenarios nombran ids reales solo dentro de la prueba. Detalle y medidas en [`DIFERENCIAS.md`](DIFERENCIAS.md#aceptación-con-scripts-reales-condicionada-testssim_script_realtestjs).

1. **Salida del coloso de Venue (spec §11.2)**: `ColossusExit.js` del BP de Venue, por **llamada directa** (`beginColossusExit`, `tickColossusExit` cada tick, `stopColossusExit`); el flujo real por `scriptevent` de operador se probó y no llega a la animación sin simular API que no es de animación (operador, búsqueda de terreno, inventario; la lista exacta está en DIFERENCIAS y en la prueba, que comprueba dónde se detiene). Con 100 / 200 / 300 ms de latencia: override, cámara y sonido (un tick después) en las marcas de `j1`; el sonido suena `latencia − 0,05 s` antes que la animación (el script lo programa con `system.run`; la línea a mano del Plan 2 daba `latencia`); estado `exit` a 4,15 s con 0,15 s de margen sobre el clip y el `.ogg` de 4,0 s. Un espectador que entra en los primeros 16 ticks recibe su escena completa; uno posterior no recibe nada del script y, **combinado con la línea a mano** del Plan 2, ve el clip cortado a mitad (3,1 s de 4,0 con 100 ms) mientras la cámara arranca de cero.
2. **Rastreador (mob del equipo)**: `aparecer` (tick 0) y `herir` (tick 20) activan las suscripciones reales: `warland:hurt` a `true` en el tick 20 y a `false` en el 31 (`runTimeout` de 11), eventos de entidad del BP, y el cliente entra en el estado `hurt` a 20 ticks + latencia y sale a 31 ticks + latencia.
3. **Inventario de humo** (`tests/sim_script_humo.test.js`): los 13 BP con JavaScript del servidor de pruebas cargan (lista de lo que falta, en DIFERENCIAS y en `WARLAND_INVENTARIO_SALIDA`).
4. **Queda para quien prueba en el juego**: calibrar `golpe_ticks` (dagas), el `stopExpression` por defecto y el `nextState` por defecto de `playAnimation`, y medir el desfase real sonido/animación del coloso (el tick de `system.run` y la latencia de propiedades son supuestos). Con `WARLAND_ACEPTACION_SALIDA=<dir>` la prueba deja trazas JSON y PNG de los casos.

## Hecho cuando (criterios de F2)

- `npm run simular -- menu_muestra` dibuja el menú de muestra sin elementos no soportados; la prueba `sim_render_bloques` dibuja los 20 tipos de bloque del generador (9 básicos y 11 del catálogo) y las nueve animaciones de `ANIM_TYPES` se prueban en `sim_animaciones`.
- `npm run simular -- --headless menu_muestra` sale con 0 y su dibujo no trae `noSoportados`.
- `npm run simular -- --nuevo <addon>/<interfaz>` crea un menú nuevo que se abre y se dibuja, sin escribir fuera de los destinos permitidos.
- Lo no soportado se dibuja como caja punteada con aviso y nunca rompe el resto; sin cliente vanilla sigue funcionando con aviso.
- La comparación con el juego (`comparacion/README.md`) queda pendiente de quien prueba.

## Hecho cuando (criterios de F1)

- `npm run simular -- demo_warland_ui` abre la demo de Warland API y se navega de ida y vuelta por clic hasta cerrar.
- Existe un menú de muestra hecho con el generador (`page`, `buttonList`, `backBar`) con su escenario, que se abre y navega igual.
- `npm run simular -- exp_journal` abre la lógica del cuaderno en modo texto y se navega entre al menos 3 páginas sin excepción no controlada (el dibujo fiel es F3).
- Con un menú abierto, un segundo `show()` desde otro addon provoca `busy`/reintento como el coordinador real (prueba `node --test`).
- Toda API no simulada alcanzada en esas rutas aparece en el panel; ninguna provoca fallo silencioso.

## Pruebas

`npm test` (compila el BP y las pruebas y corre `node --test .test/tests/*.test.js`; las del simulador son `tests/sim_*.test.js`). Se ejecuta desde `warland_api/`; las pruebas resuelven todo con `path.resolve('tools/...')`.
