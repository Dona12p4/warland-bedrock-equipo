# Simulador de menús Warland, fase F2: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dibujar en el navegador, con el `server_form.json` combinado, el JSON UI real del addon y sus texturas, todos los bloques del generador de piezas (`tools/ui`) y las nueve animaciones de `ANIM_TYPES`, y arrancar menús nuevos con `npm run simular -- --nuevo <addon>/<interfaz>`.

**Architecture:** Motor JSON UI propio en `tools/simulador/render/`: módulos isomorfos sin DOM (lector `brarchive`, expresiones de binding, catálogo de definiciones con herencia `@` y variables `$`, layout, motor de bindings/colecciones, animaciones, fuente) que producen una `Escena` (árbol de cajas en unidades de UI) probada con `node --test`; módulos solo-Node `*.mjs` (localizar el cliente vanilla, reunir RP y texturas, `--nuevo`). El navegador convierte la `Escena` en instrucciones de dibujo puras y las pinta en **DOM/CSS** (texto, `border-image` para nineslice y clic/hover nativos salen gratis; en canvas habría que reimplementar texto y hit-testing). La ruta se elige evaluando los `#visible` del `warland_ui_router` del `server_form.json` combinado (regenerado en memoria como en F1), y se contrasta con `tools/router/explain.mjs`. El modo texto de F1 sigue disponible como alternativa.

**Tech Stack:** Node v26 (`http`, `fs`, `path`, `os`, `zlib`, `module`, `url`, `child_process`, `crypto`; sin dependencias npm nuevas), ES modules nativos en el navegador sin bundler, DOM/CSS, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-15-simulador-menus-design.md` (secciones 6, 7, 8, 10-F2, 11, 12 y 14). Plan anterior (formato y convenciones): `docs/superpowers/plans/2026-12-15-simulador-f1.md`. Rutas relativas a `warland_ui/` del worktree `<repo>`.

## Global Constraints

- Todo vive en `tools/simulador/` (motor en `tools/simulador/render/`); mismos comandos que F1 (`npm run simular`, `simular:rapido`, `--headless`); se añade `--nuevo <addon>/<interfaz>`.
- Cero código por addon en el motor, el servidor o la página: todo lo específico va en el escenario (`escenarios/*.mjs`) o en `muestras/` (ejemplo propio de Warland UI). Vale para cualquier addon que use Warland UI.
- No modificar Experiencias, Venue, Sports, addons del equipo ni el servidor de pruebas; los RP externos son de solo lectura. El simulador nunca escribe el `server_form.json` combinado ni ningún RP ajeno: se calcula en memoria (como F1). `--nuevo` solo escribe dentro de `warland_ui/` o en un `--destino`/`--escenarios` explícito que no esté dentro de un RP del registro efectivo (con sus overrides) ni de las raíces externas de addons; ambos destinos pasan por la misma comprobación y fuera de `warland_ui/` solo se aceptan explícitos.
- Material de Mojang: el JSON UI vanilla se lee **en ejecución** desde el cliente local, en solo lectura; **nunca** se copia al repo, a fixtures, a pruebas ni a disco. Las pruebas que necesitan el cliente hacen `skip` con un `AVISO` visible si no está; las demás usan fixtures mínimos escritos a mano. Sin cliente: aviso visible `modo sin cliente: fidelidad reducida` y los criterios de fidelidad no aplican.
- Cliente (verificado al escribir el plan): `~/.var/app/io.github.wyze3306.BedrockOnLinux/data/bedrock-on-linux/games/release/<versión>/data/resource_packs/{vanilla_base,vanilla}/__brarchive/`. Versiones instaladas: `1.26.65.1` y `1.26.70.3`; se elige la mayor (hoy `1.26.70.3`) e ignora `etc` y cualquier nombre no numérico. Se usa `ui.brarchive` y nunca un archivo `*.bol-orig` (p. ej. `ui.brarchive.bol-orig`).
- Formato `brarchive` (verificado en local): magia de 8 bytes `7D 27 25 B1 A0 52 70 26` (u64 LE `0x267052A0B125277D`); u32 LE número de entradas; u32 LE versión (`1`); tabla de entradas de 256 bytes cada una desde el byte 16: u8 longitud del nombre (≤ 247), nombre UTF-8 rellenado con ceros hasta el byte 248, u32 LE desplazamiento y u32 LE longitud; los datos empiezan en `16 + 256·n` y el desplazamiento es relativo a ese inicio; contenido sin comprimir (JSON minificado en `ui.brarchive`; PNG en `textures.brarchive`). Los nombres son planos (`server_form.json`, `ui_common.json`), mientras `_ui_defs.json` los lista como `ui/<nombre>`.
- Texturas vanilla (verificado en local): van empaquetadas en `brarchive` con el mismo formato, **una por directorio**: los archivos directos de `textures/<a>/<b>/` están en `__brarchive/textures/<a>/<b>.brarchive` con nombres planos (sin `/`), y los de un subdirectorio en su propio archivo hijo (p. ej. `textures/ui.brarchive`: 1826 entradas, 1479 `.png`, 341 `.json`, 6 `.hdr`; sus subdirectorios en `textures/ui/<sub>.brarchive`; `textures/gui/newgui.brarchive`: 65 entradas). Hay 477 `.brarchive` en `vanilla/__brarchive`; 18 son cabos vacíos de 16 bytes (0 entradas, p. ej. `textures/gui/newgui/buttons.brarchive`). Los nombres difieren en mayúsculas de las rutas del JSON UI (`textures/ui/White` → entrada `white.png`): la búsqueda de la entrada es insensible a mayúsculas. Los `.json` hermanos son metadatos de nineslice (`{"nineslice_size":1,"base_size":[4,4]}`). Algunos archivos siguen sueltos (p. ej. `vanilla/textures/gui/newgui/*.jpg`). No hay `.tga` (no hace falta decodificador TGA). Las texturas se sirven a la página **desde memoria**; nunca se copian a disco. El sustituto visible (con el nombre, anotado en el panel) solo se usa sin cliente o si la entrada no existe.
- Tipos de bloque del generador, verbatim: `BASIC_BLOCK_TYPES` = `page`, `group`, `header`, `buttonList`, `cardGrid`, `tabs`, `imageSlot`, `textBody`, `backBar`; catálogo (`catalogValidators()`) = `homeBook`, `detailCard`, `referenceText`, `illustratedCells`, `recipeDiagram`, `shopGrid`, `confirmPurchase`, `slotGrid`, `welcomeNotice`, `progressBar`, `achievementBadge` (20 en total).
- `ANIM_TYPES` verbatim: `alpha`, `offset`, `size`, `uv`, `color`, `flip_book`, `aseprite_flip_book`, `wait`, `clip`. `ANCHORS`: `top_left`, `top_middle`, `top_right`, `left_middle`, `center`, `right_middle`, `bottom_left`, `bottom_middle`, `bottom_right`.
- Bindings que el motor debe resolver (spec §8 más lo que emite el generador): `#title_text`, `#form_text`, `#form_button_text`, `#form_button_texture`, `#form_button_texture_file_system`, `#form_button_contents`, `#collection_length`, `#text`, `#texture`, `#texture_file_system`, `#visible`; tipos de binding `global` (por defecto), `view`, `collection`, `collection_details`; `binding_name_override`; `binding_condition` se acepta (dibujo estático: se evalúa una vez).
- Lo no soportado se dibuja como **caja punteada con aviso** y se anota en el panel (`elemento X de tipo Y no soportado: motivo`); nunca se oculta ni rompe el resto del dibujo.
- Letra: fuente pixelada con licencia abierta verificada (OFL o CC0) en `tools/simulador/web/fuente/` con su archivo de licencia al lado; si la tarea no logra obtenerla (sin red), `monospace` del navegador con aviso visible `fuente sustituta` anotado en `DIFERENCIAS.md`. Nunca la fuente de Mojang (`data/fonts/Mojangles.ttf`, `minecraft-ten.ttf`).
- Pruebas `node --test` sin navegador en `tests/sim_*.test.js`, ejecutadas desde `warland_ui/` y resolviendo con `path.resolve('tools/…')`; fixtures nuevos en `tests/fixtures/sim/`. Un proceso hijo por escenario (como F1). Las pruebas que dependen de RP externos usan los fixtures de `tests/fixtures/rps/` (como `npm run router:fixtures`), nunca la raíz externa.
- Verificación de "no se modificó": hash de contenido (`sha256` de la lista ordenada `ruta + tamaño + mtimeMs`) antes y después, como F1.
- Prosa en español; commits en español. **Todo commit de este plan** termina con el trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (se añade como último párrafo del mensaje; los comandos `git commit` de las tareas muestran solo el asunto).
- Imágenes en memoria: `render/imagen.js` exporta `medirImagen(bytes: Uint8Array): {ancho, alto} | undefined` (PNG por IHDR, JPEG por marcador SOF0/SOF2; otra cosa o datos truncados dan `undefined`). Es la única medición de bytes; `pngSize(file)` de `tools/router/budget.mjs` solo se usa sobre archivos en disco (devuelve `{w,h}`, se mapea a `{ancho, alto}`).
- `Caja` lleva siempre `id` único (ruta de nombres desde la raíz con el índice entre hermanos, p. ej. `raiz/0:panel/2:boton`) y `datos: {}`; estados de botón, `estados` de animación y `datos.*` se indexan por `Caja.id`, nunca por `nombre`.
- Nodos con `visible` falso (tras evaluar bindings `view` sin dependencia de colección) no se resuelven más abajo ni cuentan en `noSoportados`/`propiedadesIgnoradas`/`texturasAusentes`; solo cuentan las ramas visibles (resultado determinista con y sin cliente).

## Review Focus

1. Textura que no existe en ningún RP (errata, RP sin compilar, entrada vanilla inexistente o cliente ausente, icono de botón dinámico vacío o `loading`): sustituto visible con el nombre de la textura y aviso en el panel, nunca un hueco ni una excepción (Tasks 6 y 9).
2. Título sin marca, con marca desconocida, con prefijo heredado, con dos marcas, vacío o con `WLUI-SONDA`: el motor elige exactamente la misma ruta que `explainTitle` y la sonda se dibuja aparte; nunca pantalla en blanco (Task 7).
3. Expresión de binding con un operador o forma no soportada, `@referencia` sin resolver o `$variable` sin valor: ese nodo sale como "no soportado" con la expresión o la referencia en el motivo y el resto se dibuja (Tasks 3, 4 y 6).
4. Cliente ausente, `brarchive` corrupto o de versión distinta, directorio `etc` u otro no numérico entre las versiones: modo sin cliente con aviso visible y los menús del addon se siguen dibujando (Tasks 2 y 7).
5. Etiquetas con códigos `§` (colores, `§l`, `§r`, los canales `§<c>§r` del generador) o con texto más largo que su caja: los colores se aplican, los códigos no se ven y el texto se parte o recorta dentro de su caja, sin desbordar sobre otros controles (Tasks 5 y 9).

---

## File Structure

- `tools/simulador/render/brarchive.js` (iso): `leerBrarchive`.
- `tools/simulador/render/imagen.js` (iso): `medirImagen`.
- `tools/simulador/render/cliente_vanilla.mjs` (Node): localizar el cliente y cargar su JSON UI en memoria.
- `tools/simulador/render/expresiones.js` (iso): parser y evaluador de expresiones de binding.
- `tools/simulador/render/catalogo.js` (iso): namespaces, herencia `nombre@ns.base`, variables `$`.
- `tools/simulador/render/pantalla.js` (iso): presets y espacio de UI.
- `tools/simulador/render/layout.js` (iso): dimensiones, anclajes, `stack_panel`, capas, recorte.
- `tools/simulador/render/motor.js` (iso): bindings, colecciones, factorías, botones, ruta; produce la `Escena`.
- `tools/simulador/render/animaciones.js` (iso): las nueve animaciones y los easings.
- `tools/simulador/render/fuente.js` (iso): métricas, medición y códigos `§`.
- `tools/simulador/render/entorno.js` (iso): `crearEntornoRender` (catálogo + medición + tamaños de textura) a partir de los recursos.
- `tools/simulador/render/recursos.mjs` (Node): registro efectivo, documentos de los RP, índice de texturas, vanilla.
- `tools/simulador/web/dibujo_modelo.js` (puro) y `tools/simulador/web/dibujo.js` (DOM).
- `tools/simulador/web/fuente/` (fuente, licencia, `metricas.json`, `FUENTE.md`).
- `tools/simulador/nuevo.mjs` (Node): `--nuevo`.
- `tools/simulador/muestras/png.mjs`, `muestras/rp/` (RP del menú de muestra con texturas propias).
- `tools/simulador/comparacion/README.md` y `comparacion/capturas/.gitkeep`.
- Se modifican: `mc/no_simulado.js`, `headless.mjs`, `escenario.mjs`, `arranque.js` (campos `rutas`/`pantalla`), `servidor.mjs`, `cli.mjs`, `web/app.js`, `.gitignore`, `web/index.html`, `web/panel.js`, `escenarios/menu_muestra.mjs`, `escenarios/_plantilla.mjs`, `README.md`, `DIFERENCIAS.md`.
- Pruebas: `tests/sim_brarchive.test.js` (incluye `medirImagen`), `sim_expresiones.test.js`, `sim_catalogo.test.js`, `sim_layout.test.js`, `sim_motor.test.js`, `sim_ruta.test.js`, `sim_animaciones.test.js`, `sim_fuente_dibujo.test.js`, `sim_render_bloques.test.js`, `sim_nuevo.test.js`, `sim_render_e2e.test.js` (más casos en las de F1 donde se indica).

---

### Task 1: Residuales de F1

**Files:**
- Modify: `tools/simulador/mc/no_simulado.js`, `tools/simulador/headless.mjs`, `tests/sim_politica.test.js`
- Test: `tests/sim_no_simulado.test.js`, `tests/sim_server.test.js`, `tests/sim_politica.test.js`, `tests/sim_escenario.test.js`

**Interfaces:**
- Produces: `crearModuloSeguro(base, nombreModulo)` (misma firma) que, para claves de introspección, hace `Reflect.get` (devuelve `undefined` si no existen) sin crear Proxy ni contar: todo `symbol` y las cadenas `INTROSPECCION = ['then', 'toJSON', 'constructor', 'inspect', 'nodeType', '$$typeof', 'asymmetricMatch', '@@__IMMUTABLE_ITERABLE__@@', '@@__IMMUTABLE_RECORD__@@']` (exportada). `ejecutarHeadless` (misma firma) retira sus oyentes `unhandledRejection`/`uncaughtException` en un `finally`.

- [ ] **Step 0: Línea base de addons ajenos** (antes de tocar nada): calcular el hash de contenido (`sha256` de la lista ordenada `ruta + tamaño + mtimeMs`, como F1) de `experiencias`, `venue`, `sports_data` y `servidor_pruebas_bedrock` en la raíz externa (los que existan) y **anotarlo en el informe de la tarea** (Task 14 lo compara).
- [ ] **Step 1: Write the failing tests**:
  - `sim_server.test.js`: con `p = crearJugador({id:'a', name:'Ana'})`, `JSON.stringify(p)` no lanza y `resumenNoSimulado()` no tiene ninguna entrada cuya `api` contenga `toJSON`, `inspect`, `Symbol` ni `$$typeof`; lo mismo con `util.inspect(p)`, `util.inspect(world)` y `Object.prototype.toString.call(p)`; no regresión: leer `world.getMoonPhase` sigue dejando la entrada `server.world.getMoonPhase`.
  - `sim_escenario.test.js` (proceso hijo): se cuentan `process.listenerCount('unhandledRejection')` y `('uncaughtException')`, se ejecuta `ejecutarHeadless('menu_muestra', {pasos: async () => { throw new Error('paso roto'); }})`, la promesa rechaza con `paso roto` y ambos recuentos vuelven al valor previo.
  - `sim_politica.test.js`: la prueba "Disparar... no permite forjar mensajes de protocolo" pasa a probarlo de verdad. Hijo con un escenario en línea: `warlandUI('muestra')`, `registrarMenuMuestra(ui)` en `arranque`, `ui.onRevoked(() => revocados++)`, abre `inicio`. Del `sim.log` se toma la última entrada `tipo:'scriptevent'` con `id === 'warland_ui:ack'` y su `message` (decodificado con `decodeMessage` de `/wlui/sdk/protocol.js`) para obtener `sessionId`, `generation` y `playerId` (`AckMsg` no trae `interfaceId`; el `revoke` lo toma de la interfaz registrada por `registrarMenuMuestra`, `menu`). (a) Se emite con `emitirScriptEvent(..., {sourceType: ScriptEventSource.Entity, sourceEntity: jugador})` un `warland_ui:revoke` codificado con `encodeMessage` sobre esa sesión (`addonId:'muestra'`) y se reemite ese mismo `ack`: `revocados === 0`, el formulario sigue abierto y `pulsar(0)` lleva a `detalle`. (b) Control positivo: el mismo `revoke` enviado con `system.sendScriptEvent` (origen `Server`) da `revocados === 1`. El título de la prueba describe (a) y (b).
- [ ] **Step 2: Run** `npx tsc && node --test tests/sim_server.test.js tests/sim_escenario.test.js tests/sim_politica.test.js tests/sim_no_simulado.test.js`. Expected: FAIL en los casos nuevos.
- [ ] **Step 3: Implement** los dos cambios; la prueba de `sim_politica` no cambia código del simulador salvo que destape un fallo real.
- [ ] **Step 4: Run** el mismo comando. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/mc/no_simulado.js tools/simulador/headless.mjs tests/sim_no_simulado.test.js tests/sim_server.test.js tests/sim_escenario.test.js tests/sim_politica.test.js
git commit -m "Simulador F2: residuales de F1 (introspección sin 'no simulado', oyentes de headless, prueba real de falsificación)"
```

### Task 2: Lector `brarchive` y cliente vanilla

**Files:**
- Create: `tools/simulador/render/brarchive.js`, `tools/simulador/render/imagen.js`, `tools/simulador/render/cliente_vanilla.mjs`
- Test: `tests/sim_brarchive.test.js` (mide con `medirImagen`)

**Interfaces:**
- Produces:
  - `imagen.js`: `medirImagen(bytes: Uint8Array): {ancho, alto} | undefined` (ver Global Constraints; sin `Buffer` ni `fs`).
  - `brarchive.js`: `MAGIA_BRARCHIVE = 0x267052A0B125277Dn`, `class BrarchiveError extends Error`, `leerBrarchive(bytes: Uint8Array): Map<string, Uint8Array>` (formato de Global Constraints, con `DataView`; sin `Buffer` ni `fs`). Lanza `BrarchiveError` con mensaje en español para: menos de 16 bytes, magia distinta, versión ≠ 1 (`versión de brarchive no soportada: N`), longitud de nombre > 247, entrada fuera del archivo, nombre repetido.
  - `cliente_vanilla.mjs`: `RAIZ_BOL = path.join(os.homedir(), '.var/app/io.github.wyze3306.BedrockOnLinux/data/bedrock-on-linux/games/release')`; `localizarCliente({env = process.env, raiz = RAIZ_BOL} = {}): {disponible: true, version: string, dirVersion: string, archivos: string[]} | {disponible: false, motivo: string}`. `env.WARLAND_BEDROCK_VERSION_DIR` (directorio de una versión) tiene prioridad; si no, el mayor directorio que case `/^\d+(\.\d+){2,3}$/` por comparación numérica por segmentos (ignora `etc` y similares). `archivos` = rutas existentes de `data/resource_packs/vanilla_base/__brarchive/ui.brarchive` y `data/resource_packs/vanilla/__brarchive/ui.brarchive`, en ese orden.
  - `localizarCliente` incluye además `dirVanilla` (`data/resource_packs/vanilla`) y `dirVanillaBase`; ignora todo archivo `*.bol-orig`.
  - `leerTexturaVanilla(cliente, ruta: string): {bytes: Buffer, tipo: 'image/png'|'image/jpeg', nineslice?: {nineslice_size, base_size}} | undefined`: `ruta` como en JSON UI (`textures/ui/White`, `textures/gui/newgui/buttons/X`, sin extensión). Busca primero en `vanilla` y luego en `vanilla_base`: (1) archivo `__brarchive/<dir de la ruta>.brarchive`, entrada `<nombre>.png`/`.jpg` comparando sin mayúsculas; un cabo vacío no da nada; (2) archivo suelto `<dirVanilla>/<ruta>.png|.jpg` (también sin mayúsculas). El `.json` hermano de la entrada, si existe, se devuelve como `nineslice`. Caché por archivo `(ruta, size, mtimeMs)` con el índice de nombres en minúsculas. `indiceTexturasVanilla(cliente, rutas: string[]): Record<ruta, {ancho, alto, nineslice?}>` mide con `medirImagen` (bytes de `leerTexturaVanilla`) solo las rutas pedidas; las no encontradas no aparecen.
  - `cargarUiVanilla(cliente): {version, documentos: object[], avisos: string[]}`: lee cada archivo con `leerBrarchive`, parsea cada entrada `.json` (una que no parsea va a `avisos`, no aborta), excluye `_ui_defs.json` y `_global_variables.json` de `documentos` (este último se devuelve aparte como `variablesGlobales: object`), en orden `vanilla_base` y luego `vanilla`. Caché en memoria por `(ruta, size, mtimeMs)`. Nunca escribe nada.

- [ ] **Step 1: Write the failing test** (`tests/sim_brarchive.test.js`): un ayudante de la prueba `escribirBrarchive(entradas: [nombre, bytes][])` construye en memoria un archivo válido según el formato (solo datos inventados: `{"namespace":"a","x":{"type":"panel"}}`); `leerBrarchive` devuelve exactamente esos nombres y bytes; magia alterada, versión 2, archivo truncado a mitad de una entrada y longitud de nombre 250 lanzan `BrarchiveError` con `magia`, `versión de brarchive no soportada: 2`, `fuera del archivo` y `nombre` en el mensaje. `localizarCliente` sobre un directorio temporal con `1.26.65.1/`, `1.26.70.3/` y `etc/` (con los `ui.brarchive` de prueba) elige `1.26.70.3`; con `WARLAND_BEDROCK_VERSION_DIR` apunta a la indicada; sin ninguna versión devuelve `{disponible:false}` con motivo que nombra la raíz. `cargarUiVanilla` con un JSON roto en una entrada da un aviso con su nombre y conserva las demás. `leerTexturaVanilla` sobre un árbol temporal con `__brarchive/textures/ui.brarchive` (entradas inventadas `white.png` con un PNG de 2×2 creado en la prueba y `white.json` con `{"nineslice_size":1,"base_size":[4,4]}`), un cabo vacío `__brarchive/textures/gui/newgui/buttons.brarchive` y un suelto `textures/gui/newgui/x.jpg`: `textures/ui/White` devuelve el PNG y su `nineslice`; `textures/gui/newgui/buttons/y` devuelve `undefined`; `textures/gui/newgui/x` devuelve el JPEG; un `ui.brarchive.bol-orig` junto al bueno no se lee nunca. **Cliente real** (`skip` con `AVISO: cliente vanilla no instalado en <raíz>` si `localizarCliente()` no está disponible): `version` es la mayor instalada; hay un documento con `namespace === 'server_form'` que define `long_form` (con o sin `@` en la clave) y otro con `namespace === 'common'`; `leerTexturaVanilla(c, 'textures/ui/White')` devuelve bytes que empiezan por la firma PNG. **`medirImagen`**: un PNG 2×2 creado en la prueba da `{ancho:2, alto:2}`; un JPEG mínimo escrito a mano (SOI + SOF0 con 3×5) da `{ancho:3, alto:5}`; bytes basura, vacíos o un PNG truncado a 10 bytes dan `undefined`. **Guardia de licencia**: `git ls-files` no contiene ningún `.brarchive` y ningún archivo de `tools/simulador/` ni `tests/fixtures/` empieza por los 8 bytes de la magia.
- [ ] **Step 2: Run** `node --test tests/sim_brarchive.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los dos archivos.
- [ ] **Step 4: Run**. Expected: PASS (el caso del cliente real pasa o aparece como `skipped` con el aviso).
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/render/brarchive.js tools/simulador/render/imagen.js tools/simulador/render/cliente_vanilla.mjs tests/sim_brarchive.test.js
git commit -m "Simulador F2: lector de brarchive, cliente vanilla y texturas vanilla en memoria (solo lectura)"
```

### Task 3: Expresiones de binding

**Files:**
- Create: `tools/simulador/render/expresiones.js`
- Test: `tests/sim_expresiones.test.js`

**Interfaces:**
- Produces: `class ExpresionNoSoportada extends Error {expresion: string, posicion: number}`; `parsearExpresion(texto: string): Nodo`; `evaluarExpresion(expr: string | Nodo, variables: Record<string, string|number|boolean>): string|number|boolean`. Gramática: literales `'texto'` (sin escapes, como `condition.mjs`), números, `true`/`false`, variables `#nombre` y `$nombre`, paréntesis, `not` unario, binarios `and`, `or`, `=`, `>`, `<`, `>=`, `<=`, `+`, `-`, `*`, `/`, `%`. Semántica: `-` entre textos elimina **todas** las apariciones (como `condition.mjs`); entre números resta; `+` concatena si algún lado es texto; `=` compara número con número y si no, texto con texto; `and`/`or`/`not` sobre la verdad de su argumento (texto vacío y `0` son falsos). Una variable ausente vale `''`. Precedencia: `not` > `* / %` > `+ -` > comparaciones > `and` > `or`; asociatividad por la izquierda. Cualquier otro símbolo lanza `ExpresionNoSoportada`.

- [ ] **Step 1: Write the failing test**: `evaluarExpresion("(#title_text - 'ab')", {'#title_text':'xabyab'}) === 'xy'`; `"('R: ' + (#title_text - '[WLUI1|warland_ui|demo]'))"` con el título `[WLUI1|warland_ui|demo]Hola` da `'R: Hola'`; `"(not ((#texture = '') or (#texture = 'loading')))"` es `false` para `''` y `'loading'` y `true` para `'textures/x'`; `"(#n > 3)"` con `{'#n': 5}` es `true`; una variable ausente vale `''`; `'#a ? 1'` y `"(#a - 'x'"` lanzan `ExpresionNoSoportada` con `posicion`. **Equivalencia con `condition.mjs`** (spec §11): para cada `f` de `routeConditions(registro).filters` (registro = `registro/consumidores.json` cargado con `loadRegistry`, solo condiciones, no lee RP) y cada título de la lista `['', 'Hola', '[WLUI1|exp|journal]Portada', '[WLUI1|venue|agenda]x', '[WLUI1|warland_ui|demo]D', 'Cuaderno de pesca · Guía', '[WLUI1|exp|journal]Cuaderno de pesca · Guía', '[WLUI1|nadie|x]T', '[WLUI1|exp|journal][WLUI1|venue|agenda]', 'WLUI-SONDA']`: `Boolean(evaluarExpresion(renderCond(f.cond), {'#title_text': t})) === evalCond(f.cond, t)`. Además, cada `source_property_name` de `tests/fixtures/ui/catalogo.esperado.json`, `completo.esperado.json` y `addon/resource_packs/ui/server_form.json` se parsea sin lanzar.
- [ ] **Step 2: Run** `node --test tests/sim_expresiones.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** con un tokenizador con `lastIndex` y descenso recursivo (sin `eval` ni `Function`).
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/render/expresiones.js tests/sim_expresiones.test.js
git commit -m "Simulador F2: expresiones de binding equivalentes a condition.mjs"
```

### Task 4: Catálogo de definiciones (namespaces, herencia y variables)

**Files:**
- Create: `tools/simulador/render/catalogo.js`
- Test: `tests/sim_catalogo.test.js`, fixtures `tests/fixtures/sim/catalogo/*.json` (escritos a mano, sin material de Mojang)

**Interfaces:**
- Consumes: `evaluarExpresion` (Task 3) para `requires`.
- Produces: `crearCatalogo(documentos: object[], {variablesGlobales?: object} = {}): Catalogo`. Cada documento tiene `namespace` y claves `nombre` o `nombre@ns.base` (o `nombre@base`, mismo namespace). Orden = prioridad: una definición posterior con el mismo `ns.nombre` sustituye a la anterior (los RP van después de vanilla, y el `server_form` combinado después de todo). `Catalogo`:
  - `resolver(ref: string, variables?: object): NodoResuelto` con `ref` como `ns.nombre` o `@ns.nombre`; `NodoResuelto = {nombre: string, ref: string, tipo: string, props: object, hijos: NodoResuelto[], problemas: string[]}`. Herencia: se fusionan las propiedades de la base y las del derivado (el derivado gana; `controls` del derivado sustituye a la lista de la base si existe). Variables: claves `"$x|default"` dan valores por defecto; las claves `$x` de una entrada de `controls` las pasa el padre; `variables: [{requires: '$x' | '(not $x)', ...}]` se aplica si se cumple; todo valor de texto que sea exactamente `$x` se sustituye. Los hijos de `controls` (`[{nombre[@ref]: {...}}]`) se resuelven recursivamente con las variables heredadas.
  - Una `@referencia` que no existe da un nodo `{tipo: 'no_soportado', problemas: ['referencia sin resolver: <ref>']}`; una `$variable` sin valor deja el texto `$x` y añade `variable sin valor: $x`; un ciclo de herencia da `ciclo de herencia: a → b → a`.
  - `definicion(ref): object | undefined` (sin resolver; la usa `animaciones.js` para las animaciones `@ns.anim`), `namespaces(): string[]`.

- [ ] **Step 1: Write the failing test** con fixtures propios: `boton@comun.base` hereda `size` de `comun.base` y sobrescribe `texture`; un derivado con `controls` sustituye los de la base; `"$color|default": [1,0,0]` se usa si el padre no pasa `$color` y se sustituye si lo pasa; `variables` con `requires: '$movil'` solo aplica con `$movil: true`; dos documentos con el mismo `server_form.main_screen_content` → gana el segundo; referencia inexistente → `tipo 'no_soportado'` y el motivo nombra la referencia; ciclo → problema con la cadena; `resolver('@a.b')` y `resolver('a.b')` dan lo mismo. Además (`generateUi` de `tools/ui/generate.mjs` devuelve `{path, doc, textures, uiDefsEntry}`): `generateUi(completo.ui.json).doc` resuelve todos sus controles con 0 `problemas`; y el `server_form` combinado generado en memoria con `buildServerForm` sobre `registro/consumidores.json` y los RP de `tests/fixtures/rps/*` (`experiencias`, `venue`, `cajero`) más `warland_ui`, junto con los documentos `ui/*.json` de esos RP, resuelve con **0 `problemas`**. No se usa ni se añade ningún documento vanilla (restricción Mojang); el `server_form.json` desplegado de `addon/resource_packs/ui/` no se usa en esta prueba.
- [ ] **Step 2: Run** `node --test tests/sim_catalogo.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `catalogo.js`.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/render/catalogo.js tests/sim_catalogo.test.js tests/fixtures/sim/catalogo
git commit -m "Simulador F2: catálogo de definiciones JSON UI (herencia y variables)"
```

### Task 5: Pantalla, layout y medición de texto

**Files:**
- Create: `tools/simulador/render/pantalla.js`, `tools/simulador/render/layout.js`, `tools/simulador/render/fuente.js`
- Test: `tests/sim_layout.test.js`

**Interfaces:**
- Produces:
  - `pantalla.js`: `PRESETS = {'pc-1080p': {ancho: 1920, alto: 1080, escalaGui: 3}, 'pc-720p': {ancho: 1280, alto: 720, escalaGui: 2}}`; `espacioUi(preset: string, escalaGui?: number): {w, h, escalaGui}` = tamaño en unidades de UI (`ancho/escala`, `alto/escala`); escala válida 1 a 4; preset desconocido lanza con la lista.
  - `fuente.js`: `cargarMetricas(obj): Metricas` con `obj = {familia, archivo?, sustituta: boolean, avance: {defecto: number, porCaracter?: Record<string, number>}, altoLinea: number}`; `segmentosFormato(texto): {texto, color?: string, negrita?: boolean}[]` (códigos `§0`–`§f` con la paleta de Minecraft en hex, `§l` negrita, `§r` reinicia, cualquier otro `§x` se elimina sin dejar rastro); `medirTexto(texto, escala, metricas, anchoMax?): {w, h, lineas: string[]}` (sin códigos; parte por palabras si hay `anchoMax`, y por carácter si una palabra no cabe). Métricas de prueba: `METRICAS_PRUEBA = {familia:'prueba', sustituta:true, avance:{defecto:6}, altoLinea:10}` exportadas para las pruebas.
  - `layout.js`: `parsearDimension(v): {pct: number, px: number} | {especial: 'fill'|'default'|'hijos'}` para números (px), `'N%'`, `'N% + Mpx'`, `'N% - Mpx'`, `'Npx'`, `'fill'`, `'default'`, `'100%c'` (tamaño de los hijos); otra forma lanza `Error('dimensión no soportada: <v>')`. `calcularLayout(nodo: NodoRenderizado, padre: {x,y,w,h}, ctx: {medirTexto(texto, escala, anchoMax?) → {w,h,lineas}, tamanoTextura(ruta) → {w,h,nineslice?}|undefined}): Caja`. `NodoRenderizado` = `NodoResuelto` con `props` ya evaluadas por el motor (`visible`, `text`, `texture`). `Caja = {id: string, nombre, tipo, x, y, w, h, capa: number, recorta: boolean, visible: boolean, nodo, hijos: Caja[], lineas?: string[], datos: object}` (`id` único = ruta de nombres con índice entre hermanos, `datos` empieza en `{}`; ver Global Constraints). `scroll_view` mínimo: el viewport es la caja del propio `scroll_view` (`recorta: true`); `scroll_view_port`/`scroll_content` se apilan/anclan dentro como un `panel` normal; `scrollbar_track`, `scrollbar_box` y `scroll_box_and_track_panel` se dibujan estáticos; sin desplazamiento interactivo en F2 (se anota en `DIFERENCIAS.md`, Task 14). Reglas: `anchor_from` del padre se alinea con `anchor_to` del hijo (por defecto `center`), luego `offset`; `stack_panel` apila por `orientation` (`vertical` por defecto) ignorando anclajes en el eje de apilado y saltando hijos invisibles; `capa` = capa del padre + `layer`; `clips_children` marca `recorta`; `keep_ratio` encaja la textura dentro de la caja; `label` con tamaño `default` mide su texto (con `max_size` como ancho máximo) y con ancho fijo parte líneas; `fill` ocupa lo que dejan los hermanos en un `stack_panel` y el 100 % fuera de él.

- [ ] **Step 1: Write the failing test**: `espacioUi('pc-1080p')` es `{w:640, h:360, escalaGui:3}` y con escala 4 `{w:480, h:270}`; `parsearDimension('100% - 4px')` es `{pct:100, px:-4}`, `'50%'`, `12`, `'fill'`, `'default'`, `'100%c'` y que `'10em'` lanza `dimensión no soportada: 10em`; los 9 anclajes colocan un hijo de 10×10 en un padre 100×50 en las 9 posiciones esperadas (tabla en la prueba, con `offset [2,3]` sumado); `stack_panel` vertical con tres hijos de alto 10 los pone en `y` 0, 10, 20 y salta un invisible; `fill` en un `stack_panel` horizontal de 100 con hermanos de 30 y 20 mide 50; `layer` acumulado; `clips_children`; `keep_ratio` con una textura 32×16 en caja 100×100 da 100×50 centrada; `label` `default` con `'Hola'` y `METRICAS_PRUEBA` mide `w = 24`, y con ancho fijo 30 y `'uno dos tres'` da 2 o más `lineas` sin ninguna más ancha que 30 (Review Focus 5); un `scroll_view` de 100×50 con `scroll_content` de 100×200 da `recorta: true`, viewport 100×50 y contenido en `y` 0; todas las cajas tienen `id` distinto entre sí (incluidos dos hermanos con el mismo `nombre`) y `datos` `{}`; `segmentosFormato('§cRojo§r y §lN')` devuelve `[{texto:'Rojo', color:'#FF5555'}, {texto:' y '}, {texto:'N', negrita:true}]` y `'§4§r'`/`'§z'` no dejan texto visible.
- [ ] **Step 2: Run** `node --test tests/sim_layout.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los tres archivos (sin DOM).
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/render/pantalla.js tools/simulador/render/layout.js tools/simulador/render/fuente.js tests/sim_layout.test.js
git commit -m "Simulador F2: pantallas, layout JSON UI y medición de texto"
```

### Task 6: Motor: bindings, colecciones, botones y "no soportado"

**Files:**
- Create: `tools/simulador/render/motor.js`, `tools/simulador/render/entorno.js`
- Test: `tests/sim_motor.test.js`, fixtures `tests/fixtures/sim/motor/*.json` (a mano)

**Interfaces:**
- Consumes: `crearCatalogo`/`resolver` (Task 4), `evaluarExpresion` (Task 3), `calcularLayout`, `espacioUi`, `medirTexto` (Task 5).
- Produces:
  - `TIPOS_SOPORTADOS = ['panel', 'image', 'label', 'button', 'stack_panel', 'collection_panel', 'factory', 'scroll_view']`.
  - `PROPIEDADES_SOPORTADAS` (verbatim): `type`, `size`, `offset`, `anchor_from`, `anchor_to`, `layer`, `visible`, `ignored`, `alpha`, `controls`, `bindings`, `anims`, `variables`, `clips_children`, `clip_direction`, `clip_ratio`, `texture`, `uv`, `uv_size`, `nineslice_size`, `keep_ratio`, `bilinear`, `color`, `text`, `localize`, `font_scale_factor`, `text_alignment`, `shadow`, `max_size`, `orientation`, `collection_name`, `collection_index`, `factory`, `control_ids`, `button_mappings`, `default_control`, `hover_control`, `pressed_control`, `sound_name`, `scroll_view_port`, `scroll_content`, `scrollbar_track`, `scrollbar_box`, `scroll_box_and_track_panel`. Las claves que empiezan por `$` son variables, no propiedades.
  - `FormularioModelo = {titulo: string, cuerpo: string, botones: {texto: string, icono?: string}[]}` (los mismos campos que `FormularioAbierto` de F1).
  - `renderizarRaiz({catalogo, ref, form, pantalla: {w,h}, medirTexto, tamanoTextura, alDesconocida?}): Escena` y `renderizarFormulario({catalogo, form, pantalla, medirTexto, tamanoTextura, alDesconocida?}): Escena` (`alDesconocida(ruta)` se llama una vez por textura que `tamanoTextura` no conoce). Esta última empieza en `server_form.main_screen_content` y la factoría (`type: 'factory'`, `control_ids.long_form`) instancia el control de `long_form`; `custom_form` no se usa en F2 (es `ModalFormData`, F3).
  - `Escena = {raiz: Caja, ruta: string | undefined, noSoportados: {nombre, tipo, motivo}[], propiedadesIgnoradas: {nombre, propiedad}[], texturasAusentes: string[], avisos: string[], botones: {nombre: string, indice: number, caja: Caja}[], sonidos: Record<string, string>}`; `sonidos` se indexa por `Caja.id`. Ayudantes: `textosVisibles(escena): string[]` (textos de `label` visibles, sin códigos `§`), `cajasVisibles(escena): Caja[]`.
  - Reglas: variables de partida `#title_text` = título completo (con marca), `#form_text` = cuerpo; colección `form_buttons` con `#form_button_text`, `#form_button_texture`, `#form_button_texture_file_system` (`''` si no hay icono) por índice y `#collection_length`/`#form_button_contents` = número de botones. Un binding con solo `binding_name` es global; `collection` lee el elemento del `collection_index` del nodo o del ancestro más cercano, con `binding_name_override` como nombre destino; `view` evalúa `source_property_name` con las variables del nodo y escribe `target_property_name` (`#visible` → `visible`, `#text`, `#texture`, …). `text`/`texture` que empiezan por `#` toman esa variable. `collection_panel`/`stack_panel` con `factory` y `collection_name` crean un hijo por elemento con su `collection_index`. Un `button` con `collection_index` (propio o heredado) registra `{nombre, indice}` en `botones`; sus `default_control`/`hover_control`/`pressed_control` se marcan como estados (solo `default` visible en la `Escena`). `sound_name` de `button_mappings` o del botón va a `sonidos[nombre]`. `ignored: true` excluye el nodo. `visible` falso (Global Constraints) corta la resolución de esa rama: no cuenta en `noSoportados`, `propiedadesIgnoradas` ni `texturasAusentes`. Si `tamanoTextura` devuelve `nineslice` y el control no declara `nineslice_size`, el motor lo toma como `nineslice_size` por defecto. Una textura que `tamanoTextura` no conoce va a `texturasAusentes`, se notifica a `alDesconocida` (iconos vanilla dinámicos: la página la pide y re-renderiza, Task 10; hasta entonces sustituto) y su caja lleva `datos.sustituto = true` (Review Focus 1); `''` y `'loading'` no cuentan como ausentes (no se dibujan).
  - "No soportado": tipo fuera de `TIPOS_SOPORTADOS`, `ExpresionNoSoportada` en un binding, dimensión no soportada, `NodoResuelto` con `tipo 'no_soportado'`. El nodo se conserva como caja con `datos.noSoportado = motivo` y el resto sigue (Review Focus 3). Propiedad fuera de `PROPIEDADES_SOPORTADAS` → `propiedadesIgnoradas`.
  - `rutaElegida(escena): string | undefined` (rellena `Escena.ruta` en `renderizarFormulario`): nombre base (antes de `@`) del único hijo visible de `warland_ui_router` distinto de `warland_ui_sonda`; si hay cero o más de uno, `undefined` y un aviso con los nombres.
  - `entorno.js`: `crearEntornoRender({documentos, variablesGlobales?, texturas: Record<string, {url, ancho, alto, nineslice?: {nineslice_size, base_size}}>}, metricas): {catalogo, medirTexto, tamanoTextura(ruta) → {w, h, nineslice?}|undefined, urlTextura(ruta) → string|undefined, agregarTextura(ruta, {url, ancho, alto, nineslice?}): void}` (rutas de textura sin extensión, como en JSON UI; `agregarTextura` registra una textura dinámica llegada después).

- [ ] **Step 1: Write the failing test** con fixtures a mano: un `label` con `text: '#form_text'` muestra el cuerpo; un `view` `(not ((#title_text - 'X') = #title_text))` → `#visible` oculta el nodo si el título no contiene `X`; un `collection_panel` con factoría y 3 botones produce 3 hijos con `collection_index` 0–2 y `botones` tiene índices `[0,1,2]` y los textos `Botón 0..2` están en `textosVisibles`; `binding_name_override` `#form_button_texture → #texture` pone la textura del icono; icono `''` no cuenta en `texturasAusentes` y `textures/no_existe` sí; un nodo `type: 'grid'` sale en `noSoportados` con `tipo grid` y su hermano se dibuja; una expresión `"(#a ? 1)"` sale en `noSoportados` con la expresión en el motivo; una propiedad `foo` sale en `propiedadesIgnoradas`; `ignored: true` excluye; `hover_control` no es visible; `sound_name` queda en `sonidos`. `renderizarFormulario` con un `server_form` mínimo (factoría `long_form` → `warland_ui_router` con dos hijos `a` y `b` filtrados por `#visible` sobre el título) muestra el título y `ruta` es `a` o `b` según el título (el hijo oculto con una `@referencia` sin resolver o una textura inexistente no aporta `noSoportados` ni `texturasAusentes`); un `button` repetido bajo dos hermanos del mismo nombre tiene `caja.id` distintos; una textura con `nineslice` conocido sin `nineslice_size` en el control lo recibe por defecto; con los dos visibles `ruta` es `undefined` y hay un aviso con ambos nombres.
- [ ] **Step 2: Run** `node --test tests/sim_motor.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `motor.js` y `entorno.js`; el motor recorre `NodoResuelto` → evalúa props → `calcularLayout`.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/render/motor.js tools/simulador/render/entorno.js tests/sim_motor.test.js tests/fixtures/sim/motor
git commit -m "Simulador F2: motor JSON UI (bindings, colecciones, botones, no soportado)"
```

### Task 7: Recursos del addon, rutas del escenario y ruta elegida

**Files:**
- Create: `tools/simulador/render/recursos.mjs`
- Modify: `tools/simulador/servidor.mjs`, `tools/simulador/escenario.mjs`, `tools/simulador/arranque.js` (campos `rutas` y `pantalla` ya no se ignoran)
- Test: `tests/sim_ruta.test.js`, `tests/sim_servidor.test.js` (casos nuevos), `tests/sim_escenario.test.js` (casos nuevos)

**Interfaces:**
- Consumes: `loadRegistry`, `validateRegistry` (`tools/router/registry.mjs`), `resolveRps`, `REGISTRY_PATH`, `DEFAULT_EXTERNAL_ROOT` (`tools/router/cli.mjs`), `buildServerForm` (`tools/router/generate.mjs`), `explainTitle` (`tools/router/explain.mjs`, solo en pruebas), `pngSize` (`tools/router/budget.mjs`, solo archivos en disco, `{w,h}` → `{ancho,alto}`), `medirImagen` (Global Constraints), `localizarCliente`/`cargarUiVanilla`/`leerTexturaVanilla`/`indiceTexturasVanilla` (Task 2), `renderizarFormulario` (Task 6), `crearEntornoRender`, `rutaElegida` (Task 6).
- Produces:
  - Campos de escenario: `rutas?: {consumidores?: Consumidor[], rp?: Record<addonId, ruta>}` (`Consumidor` con la forma de `registro/consumidores.json`; `rpPath` puede ser absoluto) y `pantalla?: {preset?: string, escalaGui?: number}` (validado con `PRESETS`). `validarEscenario` deja de avisar por estos dos (sigue avisando por `mundo.faseLunar`, 1 aviso) y lanza con el campo si son inválidos. El `addonId` repetido lo detecta `registroEfectivo`, no `validarEscenario`.
  - `registroEfectivo({registro, escenario}): object` = `registro` con `escenario.rutas.consumidores` añadidos al final, validado con `validateRegistry` (error con el nombre del escenario).
  - `cargarRecursosUi({escenario, router: {cwd?, registro?, externalRoot?, overrides?} = {}, cliente = localizarCliente(), rutasExtra = []}): {documentos: object[], variablesGlobales?: object, texturas: Record<string, {url, ancho, alto, nineslice?}> (sin rutas del disco), vanilla: {disponible: boolean, version?: string, motivo?: string}, avisos: string[], huella: string, registro: object}`. Orden de `documentos`: vanilla (si hay cliente), después, por consumidor del registro efectivo, cada `ui/*.json` de su `_ui_defs.json` **salvo** `ui/server_form.json`, y al final el `server_form` combinado de `buildServerForm(registroEfectivo, rps)`. `overrides` = `router.overrides` + `escenario.rutas.rp`. Índice `texturas`: cada `.png`/`.jpg` bajo `<rp>/textures/` de cada consumidor, clave `textures/...` sin extensión, `url = /rp/<addonId>/<ruta>`, tamaño con `pngSize` para PNG y `medirImagen` para JPEG (mapeando `{w,h}` a `{ancho,alto}`); un RP gana sobre vanilla. Después, con cliente, toda ruta de textura literal de los `documentos` (propiedad `texture` o valor `$…|default` que empiece por `textures/`) que no esté ya en el índice se busca con `indiceTexturasVanilla`, igual que cada ruta de `rutasExtra` (iconos dinámicos que el llamador ya conoce, p. ej. los iconos de los botones del formulario abierto, Task 11); las encontradas entran con `url = /vanilla/<ruta>` y `nineslice` si la entrada lo trae (el motor lo usa por defecto, Task 6). Las que solo se conocen al dibujar las pide la página a `/vanilla/<ruta>` (Task 10).
  - Se exporta una lista única `RAICES_EXTERNAS_ADDONS` (los directorios de addons dentro de la raíz externa) y `destinoPermitido(ruta, {registro, overrides, externalRoot, cwd}): {ok: true} | {ok: false, regla: string}` (ruta dentro de un RP de `resolveRps` del registro efectivo con overrides o de una raíz externa → rechazada); la usa `--nuevo` (Task 13), sin cadenas sueltas de directorios fuera de `recursos.mjs`. Sin cliente, `avisos` incluye `modo sin cliente: fidelidad reducida` con el motivo (Review Focus 4). Nada se escribe.
  - Servidor: `GET /api/ui` = `cargarRecursosUi` del escenario (500 con el mensaje si falla); `GET /rp/<addonId>/<ruta>` sirve `.png`, `.jpg` y `.json` bajo el RP de ese consumidor del registro efectivo con las mismas defensas de `resolverRuta` (tipos `image/png`, `image/jpeg`); `/api/ui`, `/rp/…` y `/vanilla/…` pasan por `responder` (`Cache-Control: no-store`; nada de Mojang queda en la caché del navegador). `GET /vanilla/<ruta>` responde con `leerTexturaVanilla` desde memoria (404 sin cliente o sin entrada; la ruta pasa las mismas defensas que `resolverRuta`; nada se escribe a disco); `/sim/web/fuente/*` admite además `.ttf`, `.otf`, `.woff2` y `.txt`. `/api/router` usa el registro efectivo.

- [ ] **Step 1: Write the failing test** (`tests/sim_ruta.test.js`, criterio de F2; sin raíz externa): `router = {registro: 'registro/consumidores.json', overrides: {exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero'}}`, escenario `menu_muestra` (sus `rutas` las añade Task 11; hasta entonces la prueba usa un escenario en línea con el consumidor `muestra` y `rpPath` a un directorio temporal con `ui/_ui_defs.json` y `ui/muestra_menu.json` generados con `generateUi(menu_muestra.ui.json)`), `cliente: {disponible:false, motivo:'prueba'}`. Para cada título de `['[WLUI1|muestra|menu]Menú de muestra', '[WLUI1|muestra|menu]Detalle', '[WLUI1|warland_ui|demo]Demo', '[WLUI1|exp|journal]Portada', 'Cuaderno de pesca · Guía', '[WLUI1|venue|agenda]Agenda', 'Hola', '', '[WLUI1|nadie|x]T', '[WLUI1|muestra|menu][WLUI1|exp|journal]', 'WLUI-SONDA Demo']`: `renderizarFormulario(...).ruta` es igual al único elemento de `explainTitle(reg.registro, t).winners`; con `WLUI-SONDA` además existe una caja visible `warland_ui_sonda`. `avisos` incluye `modo sin cliente: fidelidad reducida`. `sim_escenario.test.js`: se actualiza el caso existente de las líneas 40-47 ("pantalla, rutas y mundo.faseLunar ... registran avisos", `avisos.length === 3`): ahora solo `mundo.faseLunar` registra aviso (`avisos.length === 1`) y `pantalla`/`rutas` no; casos nuevos: `pantalla: {preset: 'pc-9k'}` lanza nombrando `pantalla.preset`; `registroEfectivo` con `rutas.consumidores` de `addonId` repetido lanza con el nombre del escenario. `sim_servidor.test.js`: `GET /api/ui` responde 200 con `documentos` y `texturas`; `GET /rp/muestra/textures/x.png` sirve un PNG del RP temporal con `image/png`; `/rp/muestra/../ui/_ui_defs.json`, `/rp/nadie/x.png`, `/rp/muestra/a.js` y `/vanilla/../x` dan 404; con un cliente inventado en un directorio temporal (como en Task 2), `GET /vanilla/textures/ui/White` sirve el PNG con `image/png` y `/api/ui` lista `textures/ui/White` con `url` `/vanilla/textures/ui/White` cuando un documento lo referencia (ninguna entrada de `texturas` tiene `archivo` ni ruta absoluta); `rutasExtra: ['textures/ui/White']` la indexa sin documento que la nombre; `/api/ui` y `/vanilla/…` responden `Cache-Control: no-store`; el hash de `addon/resource_packs/ui/` y del RP temporal no cambia.
- [ ] **Step 2: Run** `node --test tests/sim_ruta.test.js tests/sim_servidor.test.js tests/sim_escenario.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `recursos.mjs` y los cambios de servidor, escenario y arranque.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/render/recursos.mjs tools/simulador/servidor.mjs tools/simulador/escenario.mjs tools/simulador/arranque.js tests/sim_ruta.test.js tests/sim_servidor.test.js tests/sim_escenario.test.js
git commit -m "Simulador F2: recursos de los RP, rutas del escenario y ruta igual a la del enrutador"
```

### Task 8: Animaciones (los nueve tipos)

**Files:**
- Create: `tools/simulador/render/animaciones.js`
- Modify: `tools/simulador/render/motor.js` (cada caja con `anims` lleva `datos.anims: string[]` resueltas)
- Test: `tests/sim_animaciones.test.js`

**Interfaces:**
- Consumes: `catalogo.definicion` (Task 4), `parsearDimension` (Task 5).
- Produces: `ANIMACIONES_SOPORTADAS` = los nueve de `ANIM_TYPES` (la prueba exige igualdad con `ANIM_TYPES` de `tools/ui/schema.mjs`); `EASINGS: Record<string, (t: number) => number>` con `linear`, `step` y las familias de Penner `in_`/`out_`/`in_out_` × `quad`, `cubic`, `quart`, `quint`, `sine`, `expo`, `circ`, `back`, `bounce`, `elastic`, más `spring` (aproximado como `out_elastic`, con aviso); `crearReproductor(refs: string[], catalogo, {tamanoTextura, aseprite?: (textura) => {frames: {x,y,w,h,duracion}[]}}): {muestrear(ms: number): EstadoAnim, avisos: string[]}`; `EstadoAnim = {alpha?, offset?: [x,y], size?: [w,h], uv?: [u,v], color?: [r,g,b], cuadro?: {u,v}, clipRatio?: number, actual: string, terminado: boolean}`. Semántica: `duration` en segundos; `from`/`to` interpolados con `easing` (por defecto `linear`); `offset`/`size` admiten las dimensiones de `parsearDimension` resueltas contra la caja; `next` (`@ns.nombre`) encadena al terminar (cadenas cíclicas válidas); `wait` solo consume `duration`; `flip_book` usa `initial_uv`, `frame_count`, `frame_step`, `fps` y `looping` (por defecto `true`); `aseprite_flip_book` toma los cuadros y duraciones (ms) del `.json` hermano de la textura que da `aseprite` (`frames` de Aseprite: `frame:{x,y,w,h}`, `duration`) y, si no hay, cae a un único cuadro con aviso; `clip` interpola `clipRatio` y respeta `clip_direction` del control (`left`, `right`, `up`, `down`, `center`). Campo desconocido → aviso, no excepción. Easing desconocido → `linear` con aviso.

- [ ] **Step 1: Write the failing test**, una prueba por tipo con definiciones a mano: `alpha` 0→1 en 1 s da 0.5 a 500 ms (`linear`) y 0.25 con `in_quad`; `offset` `[0,0]→[10,'50%']` en una caja de 40 de alto da `[5, 10]` a mitad; `size` `['100%',10]→[20,20]`; `uv` `[0,0]→[16,0]`; `color` `[1,0,0]→[0,0,1]` a mitad `[0.5,0,0.5]`; `flip_book` con `frame_count 4`, `frame_step 16`, `fps 4`, `initial_uv [0,0]` da `cuadro.u` 0, 16, 32, 48 y vuelve a 0 a los 1000 ms (y se queda en 48 con `looping:false`); `aseprite_flip_book` con un `.json` inventado de 2 cuadros (100 ms y 300 ms) da el segundo cuadro a 150 ms y el primero a 450 ms; `wait` de 0.5 s seguido por `next` → `alpha` empieza a contar en 500 ms; `clip` 1→0 con `clip_direction 'left'` da `clipRatio 0.5` a mitad; una cadena cíclica `a → b → a` sigue sin terminar a 10 s; easing `foo` da aviso y se comporta como `linear`; `ANIMACIONES_SOPORTADAS` es igual a `ANIM_TYPES`.
- [ ] **Step 2: Run** `node --test tests/sim_animaciones.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `animaciones.js` y el enganche en `motor.js`.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/render/animaciones.js tools/simulador/render/motor.js tests/sim_animaciones.test.js
git commit -m "Simulador F2: los nueve tipos de animación JSON UI con prueba cada uno"
```

### Task 9: Fuente pixelada e instrucciones de dibujo

**Files:**
- Create: `tools/simulador/web/fuente/` (`<fuente>.ttf` u `.otf`, su licencia `LICENSE.txt` u `OFL.txt`, `metricas.json`, `FUENTE.md`), `tools/simulador/web/dibujo_modelo.js`
- Test: `tests/sim_fuente_dibujo.test.js`

**Interfaces:**
- Consumes: `Escena`/`Caja` (Task 6), `EstadoAnim` (Task 8), `segmentosFormato`, `cargarMetricas` (Task 5).
- Produces:
  - Fuente: el implementador **intenta obtener** una fuente pixelada con licencia abierta si hay red (Monocraft, OFL-1.1, con su `OFL.txt` en `web/fuente/`); si no hay red, cae al modo sustituto con aviso visible y lo deja anotado en `DIFERENCIAS.md` (Task 14) y en el informe de la tarea. Se elige una fuente pixelada con licencia **verificada** en su fuente original (candidatas por orden: Monocraft, OFL-1.1; Pixel Operator, CC0; Press Start 2P, OFL-1.1). `FUENTE.md` anota nombre, versión, URL de descarga, licencia y fecha de comprobación; la licencia va junto al archivo. `metricas.json` (formato de `cargarMetricas`) con `sustituta: false` y el avance medido para el tamaño base. **Sin red** (o si la descarga/licencia no se puede verificar): `metricas.json` lleva `{familia: 'monospace', sustituta: true, avance: {defecto: 6}, altoLinea: 10}` y `FUENTE.md` anota que falta elegirla; la página mostrará `fuente sustituta`.
  - `instruccionesDibujo(escena, {escala: number, urlTextura(ruta) → string|undefined, estados?: Record<cajaId, EstadoAnim> (clave = `Caja.id`), metricas}): Instruccion[]` ordenadas por `capa` y orden de árbol. `Instruccion = {nombre, tipo, estilo: Record<string, string>, segmentos?: {texto, color?, negrita?}[], boton?: {indice: number}, estados?: {hover: string, pressed: string}, aviso?: string}`. Estilo en px de pantalla (`left`, `top`, `width`, `height`, `z-index`, `opacity`, `overflow: hidden` si `recorta`): textura simple como `background-image` con `background-size: 100% 100%` (o `contain` con `keep_ratio`); `nineslice_size` `[l,t,r,b]` como `border-image: url(..) t r b l fill` con `border-width` en px escalados; `uv`/`uv_size` como `background-position`/`background-size` relativos al tamaño de la textura; `color` de imagen como filtro de tinte por `mask` (`background-color` + `mask-image`); `clipRatio` como `clip-path: inset(...)` según `clip_direction`; `image-rendering: pixelated` salvo `bilinear: true`; etiquetas con `font-family` de las métricas, tamaño `altoLinea·font_scale_factor·escala`, `text-align` por `text_alignment` y `text-shadow` si `shadow`. Caja con `datos.sustituto` → `aviso: 'textura no disponible: <ruta>'` y estilo de relleno gris con borde; caja `noSoportado` → `aviso` con el motivo y borde punteado.

- [ ] **Step 1: Write the failing test**: `metricas.json` existe y `cargarMetricas` lo acepta; si `sustituta === false` existe en la carpeta un archivo `.ttf`/`.otf`/`.woff2` y un archivo de licencia cuyo texto contiene `SIL Open Font License` o `CC0`, y `FUENTE.md` contiene una URL `https://`; si `sustituta === true`, `FUENTE.md` dice `fuente sustituta`. Con una `Escena` a mano: una imagen con `nineslice_size [4,4,4,4]` produce `border-image` con `4 4 4 4 fill` y `border-width` `12px` a escala 3; `uv [16,0]` y `uv_size [16,16]` en una textura 64×16 producen `background-size: 400% 100%` y `background-position: 33.3333% 0%` (fórmula: tamaño = `tex/uv_size·100 %`; posición = `uv/(tex − uv_size)·100 %`, y `0%` si `tex = uv_size`); `clipRatio 0.5` con `left` da `clip-path: inset(0 0 0 50%)`; una etiqueta `§cHola` da un segmento con color `#FF5555` y texto `Hola`; las instrucciones salen ordenadas por `capa`; la caja con textura ausente y la no soportada llevan `aviso`; un botón lleva `boton.indice` y `estados`.
- [ ] **Step 2: Run** `node --test tests/sim_fuente_dibujo.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement**: primero la fuente (probar la descarga de Monocraft; comprobar la licencia en la página del proyecto antes de copiar nada; si no hay red o no se verifica, el modo sustituto con aviso, registrado en el informe y en `DIFERENCIAS.md`), después `dibujo_modelo.js` (puro, sin DOM).
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/web/fuente tools/simulador/web/dibujo_modelo.js tests/sim_fuente_dibujo.test.js
git commit -m "Simulador F2: fuente con licencia abierta e instrucciones de dibujo"
```

### Task 10: Página: modo JSON UI, modo texto y panel

**Files:**
- Create: `tools/simulador/web/dibujo.js`
- Modify: `tools/simulador/web/app.js`, `tools/simulador/web/index.html`, `tools/simulador/web/panel.js`
- Test: `tests/sim_modo_texto.test.js` (casos nuevos del panel)

**Interfaces:**
- Consumes: `GET /api/ui` (Task 7), `crearEntornoRender`, `renderizarFormulario` (Task 6), `crearReproductor` (Task 8), `instruccionesDibujo` (Task 9), `PRESETS`/`espacioUi` (Task 5), `responder`/`cerrar` de F1.
- Produces:
  - `dibujo.js` (DOM): `pintar(instrucciones, contenedor, {alPulsar(indice), alSonido(nombre)})` crea un `div` por instrucción con su `estilo`, `span` por segmento, los estados `hover`/`pressed` alternados por `:hover`/`:active` (clases CSS) y `aviso` como texto visible dentro de la caja.
  - `app.js`: selector "Modo: JSON UI / texto" (por defecto JSON UI; el modo texto de F1 intacto); selector de preset y escala GUI (por defecto `escenario.pantalla` o `pc-1080p`); al abrirse un formulario, `renderizarFormulario` con el `FormularioAbierto` actual; las animaciones se muestrean con `requestAnimationFrame` desde el momento de apertura; un clic en un botón llama a `responder(jugador.id, indice, form.id)` y registra `sim.registrar('sonido', {sonido})` si la caja tiene `sound_name`; carga `@font-face` desde `/sim/web/fuente/` con las métricas. Iconos vanilla dinámicos (`#form_button_texture` que apunta a una textura vanilla no indexada): al recibir `alDesconocida(ruta)` pide `/vanilla/<ruta>`, mide los bytes con `medirImagen`, llama a `entorno.agregarTextura` y vuelve a renderizar; hasta entonces (o si responde 404) la caja queda como sustituto. Si no se implementa, queda registrado como diferencia conocida en `DIFERENCIAS.md`.
  - Panel: secciones nuevas "Dibujo" (ruta elegida, preset), "No soportado (JSON UI)", "Texturas ausentes" y "Avisos del motor" (incluye siempre, si procede, `modo sin cliente: fidelidad reducida`, `fuente sustituta` y `dibujo aproximado: no es exacto al píxel`). `modeloPanel({log, noSimulado, dibujo?: Escena})` añade `dibujo: {ruta, noSoportados: string[], texturasAusentes: string[], avisos: string[]}`.
  - Edición de jugador y mundo (pendiente de F1): `aplicarEdicionPropiedades(objetivo: {setDynamicProperty(k, v)}, texto: string): {ok: true, claves: string[]} | {ok: false, error: string}` en `panel.js` (JSON de objeto plano; valores `string`, `number`, `boolean` o `null` para borrar; cualquier otra cosa da error sin aplicar nada); `app.js` añade un `textarea` y botón "Aplicar" para jugador y mundo.

- [ ] **Step 1: Write the failing test**: `modeloPanel` con una `Escena` de ejemplo expone `dibujo.ruta`, lista `elemento x de tipo grid no soportado: …` y las texturas ausentes; `aplicarEdicionPropiedades` con `'{"a":1,"b":"x","c":null}'` llama `setDynamicProperty` 3 veces (`c` con `undefined`) y devuelve las claves; con `'[1]'`, `'{"a":{}}'` o JSON roto devuelve `ok:false` y no llama a nada; comprobación estática: `app.js` y `dibujo.js` solo importan rutas `/sim/` y `/wlui/`, e `index.html` contiene el selector de modo con las opciones `JSON UI` y `texto`.
- [ ] **Step 2: Run** `node --test tests/sim_modo_texto.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los cuatro archivos, sin framework.
- [ ] **Step 4: Run**. Expected: PASS. Comprobación manual (va al informe de la tarea, no es criterio automático): `npm run simular -- menu_muestra` muestra el menú dibujado, hover/pressed cambian, un clic navega, el modo texto sigue funcionando y el panel muestra la ruta.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/web tests/sim_modo_texto.test.js
git commit -m "Simulador F2: página con modo JSON UI, modo texto y panel de dibujo"
```

### Task 11: Menú de muestra dibujado y dibujo en headless

**Files:**
- Create: `tools/simulador/muestras/png.mjs`, `tools/simulador/muestras/rp/` (`ui/_ui_defs.json`, `ui/muestra_menu.json` generados, `textures/muestra/*.png`)
- Modify: `tools/simulador/escenarios/menu_muestra.mjs` (campos `rutas` y `pantalla`), `tools/simulador/escenarios/_plantilla.mjs` (documenta `rutas` y `pantalla`), `tools/simulador/headless.mjs`, `tools/simulador/cli.mjs`
- Test: `tests/sim_render_e2e.test.js`, `tests/sim_ruta.test.js` (pasa a usar el escenario real)

**Interfaces:**
- Consumes: `cargarRecursosUi` (Task 7), `crearEntornoRender`/`renderizarFormulario` (Task 6), `generateUi` de `tools/ui/generate.mjs` y `main` de `tools/ui/cli.mjs`, `medirImagen` (Global Constraints).
- Produces:
  - `png.mjs`: `pngSolido(ancho, alto, rgba: [r,g,b,a], borde?: {grosor: number, rgba: [r,g,b,a]}): Buffer` (PNG RGBA 8 bits con `zlib.deflateSync` y `zlib.crc32`). Se usa una vez para crear las texturas del menú de muestra (las siete de `menu_muestra.ui.json`: `fondo`, `fila_reposo`, `fila_foco`, `fila_pulsada`, `volver_reposo`, `volver_foco`, `volver_pulsado`, con borde para que el nineslice se vea) y por `--nuevo` (Task 13).
  - `muestras/rp/` generado con `npm run ui -- --spec tools/simulador/muestras/menu_muestra.ui.json --rp tools/simulador/muestras/rp`; `npm run ui -- --spec … --rp … --check --check-textures` sale con 0.
  - `menu_muestra.mjs`: `rutas: {consumidores: [{addonId: 'muestra', contractVersion: 1, rpPath: 'tools/simulador/muestras/rp', interfaces: [{interfaceId: 'menu', design: {kind: 'namespace', control: 'muestra_menu.root'}}]}]}`, `pantalla: {preset: 'pc-1080p'}`.
  - `headless.mjs`: `api.dibujo(): ResumenDibujo` dibuja el formulario abierto con `cargarRecursosUi` (opciones de `router` pasadas a `ejecutarHeadless(nombre, {pasos, dir, router})`) y las métricas de `web/fuente/metricas.json`; `ResumenDibujo = {ruta, noSoportados, propiedadesIgnoradas, texturasAusentes, avisos, textos: string[], botones: number[]}`; la traza añade `dibujos: ResumenDibujo[]` (uno por llamada). `api.dibujo()` pasa a `cargarRecursosUi` como `rutasExtra` los iconos de los botones del formulario abierto. **Uso directo por CLI** (`node tools/simulador/headless.mjs [--escenarios <dir>] <escenario>`): acepta `--escenarios <dir>` (se pasa como `dir`), tras avanzar y con un formulario abierto llama a `api.dibujo()` y lo incluye en `dibujos`; lee `WARLAND_SIM_RP_OVERRIDES` (Task 13) como `router.overrides`. `cli.mjs` valida el escenario con `listarEscenarios(dir)` y propaga `dir` y el entorno al hijo headless.

- [ ] **Step 1: Write the failing test** (`tests/sim_render_e2e.test.js`, proceso hijo, `router.overrides` a los fixtures de `tests/fixtures/rps/` como en Task 7): `ejecutarHeadless('menu_muestra', …)`: `dibujo()` del formulario `inicio` da `ruta 'muestra_menu'`, `noSoportados: []`, `propiedadesIgnoradas: []`, `texturasAusentes: []`, `textos` contiene `Menú de muestra` (sin la marca) y `Ver detalle`, `botones` contiene 0 y 1; tras `pulsar(0)`, `dibujo()` contiene `Detalle` e `Información`; tras `pulsar(1)` vuelve a `inicio`. `pngSolido(4, 4, [255,0,0,255])` empieza por la firma PNG y `medirImagen` lo lee como `{ancho:4, alto:4}`. `node tools/simulador/cli.mjs --headless menu_muestra` y `node tools/simulador/headless.mjs menu_muestra` (proceso hijo, con `WARLAND_SIM_RP_OVERRIDES` a los fixtures) salen con 0 y su traza tiene al menos un dibujo con `noSoportados: []`; con `--escenarios <tmp>` un escenario copiado al directorio temporal también se ejecuta. Los `noSoportados`/`texturasAusentes` vacíos se entienden con la regla de ramas ocultas (Global Constraints). `sim_ruta.test.js` deja el escenario en línea y usa `menu_muestra` y `muestras/rp`. Un último caso comprueba que `git status --porcelain` de `warland_ui/` no cambia por ejecutar el escenario.
- [ ] **Step 2: Run** `npx tsc && node --test tests/sim_render_e2e.test.js tests/sim_ruta.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `png.mjs`, genera las texturas y el RP de la muestra, y los cambios de escenario, plantilla y headless.
- [ ] **Step 4: Run**. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/muestras tools/simulador/escenarios/menu_muestra.mjs tools/simulador/escenarios/_plantilla.mjs tools/simulador/headless.mjs tools/simulador/cli.mjs tests/sim_render_e2e.test.js tests/sim_ruta.test.js
git commit -m "Simulador F2: menú de muestra dibujado con sus texturas y dibujo en headless"
```

### Task 12: Prueba de render de los 20 bloques del generador

**Files:**
- Create: `tests/fixtures/sim/bloques_minimos.mjs`
- Test: `tests/sim_render_bloques.test.js`
- Modify (solo si la prueba lo destapa): `tools/simulador/render/*.js` con el caso que falte y su prueba unitaria en el archivo de prueba de ese módulo

**Interfaces:**
- Consumes: `generateUi` (`tools/ui/generate.mjs`), `BASIC_BLOCK_TYPES`, `BLOCK_TYPES` (`tools/ui/schema.mjs`), `CATALOG_BLOCK_TYPES` (`tools/ui/catalog_schema.mjs`), `titleTokens`, `roleToken`, `slotToken`, `flagToken`, `bitToken` (`tools/ui/token_bindings.mjs`), `crearCatalogo`, `renderizarRaiz`, `textosVisibles` (Task 6), `METRICAS_PRUEBA` (Task 5).
- Produces: `bloques_minimos.mjs` exporta `MINIMOS: Record<tipo, spec>`, una descripción válida por cada uno de los 20 tipos (página con ese único bloque y solo los campos obligatorios de su validador; `page` es la página sola), escrita a mano leyendo `tools/ui/schema.mjs` y `catalog_schema.mjs`; y `FORMULARIOS: Record<tipo, FormularioModelo>` con título (marca + `Título de prueba` + los tokens que el bloque necesita), cuerpo `Cuerpo de prueba` y botones cuyos textos llevan los tokens de rol/canal/bit que el bloque lee (construidos con los ayudantes de `token_bindings.mjs`), y `ESPERADOS: Record<tipo, {nodos: string[], textos: string[]}>` fijados tras leer `blocks.mjs` y `catalog_blocks.mjs`.

- [ ] **Step 1: Write the failing test**: `Object.keys(MINIMOS).sort()` es igual a `BLOCK_TYPES` ordenado y tiene 20 elementos (9 + 11); para cada tipo, en dos variantes —(a) `MINIMOS[tipo]` y (b) la entrada completa: `tests/fixtures/ui/completo.ui.json` para los básicos y `tests/fixtures/ui/catalogo.ui.json` para los de catálogo, con el formulario de ese tipo—: `generateUi` no lanza, `renderizarRaiz({catalogo: crearCatalogo([doc]), ref: '<ns>.root', form, pantalla: {w:640, h:360}, …})` da `noSoportados` `[]` y `propiedadesIgnoradas` `[]`, existen cajas con cada nombre de `ESPERADOS[tipo].nodos` (`<ns>_<id>` del bloque) y `textosVisibles` contiene cada texto de `ESPERADOS[tipo].textos`. Un tipo cuyo bloque no muestra texto (p. ej. `imageSlot`) tiene `textos: []` y al menos un nodo esperado; la prueba falla si algún tipo tiene `nodos` y `textos` vacíos. El nombre de cada subprueba es `render <tipo> (mínimo|completo)` para que un bloque nuevo sin prueba se note: un `BLOCK_TYPES` con un tipo sin entrada en `MINIMOS` hace fallar la primera aserción.
- [ ] **Step 2: Run** `node --test tests/sim_render_bloques.test.js`. Expected: FAIL (no existe el fixture; después, lo que el motor aún no cubra).
- [ ] **Step 3: Implement** el fixture y, para cada fallo, el arreglo en el módulo del motor que corresponda con su prueba unitaria; nunca se relaja una aserción ni se añade una propiedad a `PROPIEDADES_SOPORTADAS` sin implementarla.
- [ ] **Step 4: Run** `node --test tests/sim_*.test.js`. Expected: PASS (40 subpruebas de render en verde).
- [ ] **Step 5: Commit**
```bash
git add tests/fixtures/sim/bloques_minimos.mjs tests/sim_render_bloques.test.js tools/simulador/render tests/sim_motor.test.js tests/sim_layout.test.js tests/sim_animaciones.test.js
git commit -m "Simulador F2: prueba de render de los 20 bloques del generador"
```

### Task 13: `--nuevo <addon>/<interfaz>`

**Files:**
- Create: `tools/simulador/nuevo.mjs`
- Modify: `tools/simulador/cli.mjs`, `tools/simulador/headless.mjs`, `tools/simulador/render/recursos.mjs`, `.gitignore`
- Test: `tests/sim_nuevo.test.js`

**Interfaces:**
- Consumes: `ID_PATTERN` (`tools/common/ids.mjs`), `main` de `tools/ui/cli.mjs` (`--spec`, `--rp`), `pngSolido` (Task 11), `destinoPermitido` y `RAICES_EXTERNAS_ADDONS` (Task 7, que se apoyan en `resolveRps`/`loadRegistry`/`DEFAULT_EXTERNAL_ROOT`), `ejecutarHeadless` y el modo directo/CLI de `headless.mjs` con `dir` (Task 11).
- Produces:
  - `plantillaDiseno(addon, interfaz): object`: descripción del generador con `namespace = <addon>_<interfaz>` (`NAMESPACE_PATTERN`, ≤ 48), `addonId`, `interfaceId`, árbol `page` con `header`, `buttonList` (texturas `textures/<addon>_<interfaz>/fila_*`) y `backBar` (botón `back` con `buttonIndex 1`), igual en forma a `muestras/menu_muestra.ui.json`.
  - `crearMenuNuevo({objetivo: string, destino?: string, dirEscenarios?: string, raiz = process.cwd(), externalRoot?, overrides?: Record<addonId, ruta>}): {escenario: string, nombre: string, archivos: string[]}`. Crea, en `<destino>/<addon>_<interfaz>/` (por defecto `destino = tools/simulador/nuevos`): `<interfaz>.ui.json` (`plantillaDiseno`), `scripts/abrir.js` (`registrar(ui)` y `abrir(jugador, ui)` con la SDK, como `muestras/menu_muestra.js`, páginas `inicio` y `detalle`), `rp/textures/<addon>_<interfaz>/*.png` (con `pngSolido`), y `rp/ui/<ns>.json` + `rp/ui/_ui_defs.json` ejecutando `main(['--spec', …, '--rp', …])` de `tools/ui/cli.mjs`; y en `dirEscenarios` (por defecto `tools/simulador/escenarios`) `<addon>_<interfaz>.mjs` con `addon: {scripts, rp}` (rutas absolutas), `rutas.consumidores` (como `menu_muestra`, `rpPath` absoluto), `pantalla: {preset: 'pc-1080p'}`, `arranque` (`registrar`) y `abrir`. Reglas, comprobadas **todas antes de escribir** (sin archivos a medias): `objetivo` con la forma `<addon>/<interfaz>` y ambos cumpliendo `ID_PATTERN`; `<addon>_<interfaz>` cumple `NAMESPACE_PATTERN` (dos ids de 32 dan 65 caracteres: se rechaza) y no está en `RESERVED_NAMESPACES` (`tools/ui/schema.mjs`); `addon` no puede ser un `addonId` del registro real (`exp`, `venue`, `cajero`, `warland_ui`); ningún archivo destino puede existir (no sobrescribe); `destino` por defecto está dentro de `warland_ui/`; tanto `--destino` como `--escenarios` (`destino` y `dirEscenarios`) pasan por `destinoPermitido` con los `overrides` recibidos: se rechazan si caen dentro de un RP del registro efectivo (incluidos overrides) o de una raíz de `RAICES_EXTERNAS_ADDONS`; sin ellos, los valores por defecto están dentro de `warland_ui/`, y fuera de `warland_ui/` solo se aceptan explícitos (se documenta en el README); el mensaje nombra la ruta y la regla.
  - CLI: `npm run simular -- --nuevo <addon>/<interfaz> [--destino <dir>] [--escenarios <dir>] [--headless]`: crea, imprime los archivos y abre el escenario nuevo (servidor y navegador como un escenario normal; con `--headless`, la traza en JSON incluyendo un `dibujo()` del primer formulario). `--escenarios <dir>` también vale para `<escenario>` normal (para pruebas) con la misma comprobación de destino solo cuando escribe (`--nuevo`); el CLI lee `WARLAND_SIM_RP_OVERRIDES` y se lo pasa a `crearMenuNuevo` antes de comprobar el destino, y propaga `dir` y el entorno al hijo headless (`headless.mjs` listado arriba).

- [ ] **Step 1: Write the failing test** (`tests/sim_nuevo.test.js`, todo en un directorio temporal): `node tools/simulador/cli.mjs --nuevo prueba/menu --destino <tmp>/nuevos --escenarios <tmp>/esc --headless` con `WARLAND_EXTERNAL_ROOT` a un directorio temporal vacío y `WARLAND_SIM_RP_OVERRIDES='{"exp":"tests/fixtures/rps/experiencias","venue":"tests/fixtures/rps/venue","cajero":"tests/fixtures/rps/cajero"}'` sale con 0; existen el escenario, el `.ui.json`, `scripts/abrir.js`, el RP con `ui/prueba_menu.json`, `_ui_defs.json` y las texturas; la traza tiene un dibujo con `ruta 'prueba_menu'`, `noSoportados: []` y `texturasAusentes: []`. Errores (cada uno sin crear ningún archivo en `<tmp>`): `--nuevo Prueba/menu` (id inválido), `--nuevo exp/x` (addonId del registro), repetir el primer comando (ya existe), `--destino` dentro de `tests/fixtures/rps/experiencias` usado como RP de `exp` por override, `--escenarios` dentro de ese mismo directorio, y `--nuevo` con `addon` y `interfaz` de 32 caracteres (namespace de 65, rechazado antes de escribir nada). Fuera de `<tmp>`: `git status --porcelain` de `warland_ui/` igual antes y después, y hash de contenido del directorio que haga de raíz externa igual.
- [ ] **Step 2: Run** `npx tsc && node --test tests/sim_nuevo.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `nuevo.mjs`, los cambios del CLI `tools/simulador/nuevos/` se añade a `.gitignore`, y la lectura en `cargarRecursosUi` de `WARLAND_SIM_RP_OVERRIDES` (JSON `{addonId: ruta}`, se suma a `router.overrides`; JSON inválido lanza nombrando la variable; documentado en el README).
- [ ] **Step 4: Run**. Expected: PASS. Comprobación manual en el informe: `npm run simular -- --nuevo dark/prueba` abre el navegador con el menú dibujado; después se borra `tools/simulador/nuevos/dark_prueba` y su escenario (no se commitean).
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/nuevo.mjs tools/simulador/cli.mjs tools/simulador/headless.mjs tools/simulador/render/recursos.mjs .gitignore tests/sim_nuevo.test.js
git commit -m "Simulador F2: npm run simular -- --nuevo <addon>/<interfaz>"
```

### Task 14: Comparación con el juego, guía y cierre de la fase

**Files:**
- Create: `tools/simulador/comparacion/README.md`, `tools/simulador/comparacion/capturas/.gitkeep`
- Modify: `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`
- Test: `tests/sim_escenario.test.js` (casos de documentación)

**Interfaces:**
- Consumes: todo lo anterior.
- Produces:
  - `comparacion/README.md`: lista de comprobación para Dark, en pasos numerados: (1) qué menús comparar: el **menú de muestra** (`menu_muestra`, hecho con el generador; para verlo en el juego hay que desplegarlo en un pack, cosa que este plan no hace porque los paquetes desplegados son inmutables: lo decide Dark, p. ej. en la próxima versión de Warland UI) y la **demo de Warland UI** (`demo_warland_ui`, ya desplegada en 0.2.2, se abre con `/scriptevent warland_ui:test abrir player 0`); (2) en el juego: resolución, escala GUI y versión del cliente que se anotan; captura con la tecla de captura; (3) en el simulador: mismo preset/escala, modo JSON UI, captura de la página; (4) dónde dejarlas: `comparacion/capturas/<escenario>_<página>_juego.png` y `…_simulador.png` (el `.gitkeep` mantiene la carpeta; las capturas no contienen material de Mojang si solo muestran el menú del addon, y si muestran UI vanilla no se commitean: se anota en el README); (5) qué mirar: posición y tamaño de cada botón y texto (umbral inicial del 5 % del ancho de pantalla, spec §10-F3), texturas, colores, fuente, animaciones; (6) volcar cada diferencia en la tabla de `DIFERENCIAS.md`.
  - `DIFERENCIAS.md`, sección F2: tabla "Diferencias de dibujo" vacía con columnas `menú | página | elemento | juego | simulador | causa | decisión` lista para la comparación de Dark; y lo conocido al cerrar F2: motor propio y aproximado (no exacto al píxel), raíz del dibujo en `server_form.main_screen_content` (sin el marco de pantalla vanilla), texturas vanilla leídas de los `brarchive` del cliente (sustitutos visibles solo sin cliente o si falta la entrada; búsqueda insensible a mayúsculas), fuente distinta de la de Mojang (y si es sustituta: `fuente sustituta` con el motivo de que no se obtuvo la OFL/CC0), `scroll_view` dibujado estático sin desplazamiento, iconos vanilla dinámicos (si no se implementa la petición diferida), métricas de texto aproximadas, `binding_condition` evaluado una vez, `custom_form`/`MessageFormData`/`ModalFormData` en F3, versión del cliente frente a la del servidor (hoy 1.26.70.3 en ambos lados), easing `spring` aproximado, propiedades fuera de `PROPIEDADES_SOPORTADAS` ignoradas con aviso.
  - `README.md`: sección F2 (modo JSON UI y modo texto, presets y escala, cliente vanilla, sus texturas en memoria y `WARLAND_BEDROCK_VERSION_DIR`, modo sin cliente, `rutas` y `pantalla` en el escenario, `npm run ui -- --spec … --rp …` y recargar para ver cambios, `--nuevo` con sus reglas de destino, panel de dibujo y edición de propiedades, prueba de render obligatoria para cada bloque nuevo del generador) y los criterios "Hecho cuando" de F2.

- [ ] **Step 1: Write the failing test**: `comparacion/README.md` existe y menciona `menu_muestra`, `demo_warland_ui`, `capturas/` y `DIFERENCIAS.md`; `DIFERENCIAS.md` contiene la cabecera de la tabla `| menú | página | elemento | juego | simulador | causa | decisión |`; el README menciona `--nuevo`, `modo sin cliente` y `WARLAND_BEDROCK_VERSION_DIR`; `listarEscenarios()` sigue sin incluir `_plantilla`.
- [ ] **Step 2: Run** `node --test tests/sim_escenario.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los tres documentos y la carpeta de capturas.
- [ ] **Step 4: Run** la verificación de fase: `npm test` (todo verde; las pruebas del cliente real salen ejecutadas o `skipped` con aviso), `npx tsc --noEmit`, `npm run router -- --check`, `npm run ui -- --check`, `node tools/verify.mjs`, `npm run simular -- --headless menu_muestra` (sale con 0 y su traza tiene un dibujo sin no soportados) y el hash de contenido de `experiencias`, `venue`, `sports_data` y `servidor_pruebas_bedrock` en la raíz externa (los que existan) idéntico al anotado en el informe de la Task 1 (Step 0). Expected: todo en verde y sin diferencias en addons ajenos. La comparación con la captura del juego la hace Dark después (fuera de las tareas automáticas).
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/comparacion tools/simulador/README.md tools/simulador/DIFERENCIAS.md tests/sim_escenario.test.js
git commit -m "Simulador F2: guía de comparación con el juego, documentación y cierre de fase"
```

---

## Self-Review

**Spec coverage (F2 "Hecho cuando"):** 20 tipos de bloque con prueba de render y 0 no soportados: Task 12 (con el motor de Tasks 3-6 y 8). Nueve animaciones con prueba cada una: Task 8. Comparación de fidelidad con el cliente vanilla instalado: Tasks 2 y 7 (cliente obligatorio para el modo fiel, aviso sin él) y Task 14. Ruta igual a la de `tools/router/` en el `server_form.json` combinado (prueba automática): Task 7 (y Task 11 con el escenario real). `--nuevo` crea escenario y diseño y dibuja sin editar nada a mano, probado en un directorio temporal: Task 13. Menú nuevo hecho con el generador comparado con una captura de Dark y diferencias en `DIFERENCIAS.md`: Task 14 prepara todo; la comparación humana queda fuera de las tareas automáticas (decisión del controlador). Spec §8: lector `brarchive`, carpeta de versión más reciente con override, nunca copiar Mojang: Task 2; texturas PNG reales del RP: Tasks 7 y 9; fuente con licencia abierta: Task 9; presets y escala: Tasks 5 y 10; caja punteada con aviso para lo no soportado: Tasks 6, 9 y 10. Spec §11: expresiones con equivalencia a `condition.mjs` (Task 3), layout (Task 5), render por bloque (Task 12), `--nuevo` (Task 13), sin navegador (todas). Spec §14: licencia de la fuente (Task 9). Residuales de F1: Task 1. Edición de jugador y mundo en el panel (prometida por el README de F1): Task 10.

**Lagunas del spec y decisiones tomadas aquí:**
1. El generador emite `scroll_view`, `uv`/`uv_size`, `nineslice_size`, `shadow` y `max_size`, que no están en el "subconjunto base" de §8; se incluyen en `TIPOS_SOPORTADOS`/`PROPIEDADES_SOPORTADAS` porque el criterio de 0 no soportados lo exige.
2. Las expresiones del generador y de los RP reales usan `#form_button_text`, `#texture`, `>` y `+` además de `#title_text`; `condition.mjs` solo parsea su subconjunto sobre `#title_text`, así que el motor tiene su propio evaluador y la equivalencia se prueba sobre las condiciones de ruta (Task 3).
3. `buildServerForm` exige que el JSON del namespace exista en disco en el RP del consumidor; por eso el menú de muestra y los menús de `--nuevo` tienen un RP propio dentro de `warland_ui/` generado con `npm run ui -- --spec … --rp …`, y el escenario lo declara en `rutas` (el registro real no se toca).
4. Las texturas vanilla de esta instalación (GDK) están en `brarchive` por directorio (con cabos vacíos) y con nombres en otra caja: el plan fija el mapeo ruta → archivo + entrada sin mayúsculas, los `.json` de nineslice y el servicio desde memoria (Tasks 2 y 7).
5. La raíz del dibujo es `server_form.main_screen_content` (lo que reemplaza el `server_form` combinado), no la pantalla vanilla completa.
6. Ya hay un cliente 1.26.70.3 además del 1.26.65.1 del spec; el localizador elige el mayor e ignora `etc` y los `*.bol-orig`.
7. El spec deja abierta la fuente; el plan da candidatas por orden y obliga a verificar la licencia en su origen al ejecutar.

**Step scan, tipos y proporción:** nombres usados entre tareas (`leerBrarchive`, `localizarCliente`, `cargarUiVanilla`, `leerTexturaVanilla`, `indiceTexturasVanilla`, `parsearExpresion`, `evaluarExpresion`, `ExpresionNoSoportada`, `crearCatalogo`/`resolver`/`definicion`, `NodoResuelto`, `parsearDimension`, `calcularLayout`, `Caja`, `espacioUi`, `PRESETS`, `medirTexto`, `segmentosFormato`, `cargarMetricas`, `METRICAS_PRUEBA`, `renderizarRaiz`, `renderizarFormulario`, `rutaElegida`, `Escena`, `textosVisibles`, `TIPOS_SOPORTADOS`, `PROPIEDADES_SOPORTADAS`, `crearEntornoRender`, `registroEfectivo`, `cargarRecursosUi`, `crearReproductor`, `EstadoAnim`, `ANIMACIONES_SOPORTADAS`, `instruccionesDibujo`, `pintar`, `aplicarEdicionPropiedades`, `pngSolido`, `api.dibujo`, `ResumenDibujo`, `plantillaDiseno`, `crearMenuNuevo`) coinciden con los bloques Interfaces. Los pasos fijan firmas, valores del spec y aserciones sin transcribir cuerpos; el plan tiene una longitud comparable a la del spec.
