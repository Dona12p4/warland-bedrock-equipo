# Reproductor de animaciones, Plan 1 (revisor y desplegable de escenarios): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un revisor estático (`npm run revisar`) que detecta, sin abrir el juego, referencias rotas, texturas y materiales incoherentes, colisiones entre packs activos y sospechas de tiempos (coloso 4,15 s contra 4,0 s; dagas 0,35 s fijos; reenvío del mismo valor de propiedad), y un desplegable de escenarios en la página del simulador que cambia de menú sin reiniciar la línea de comandos.

**Architecture:** Una capa de recursos de solo lectura en `tools/simulador/packs/` (fuentes de pack de carpeta y vanilla en memoria, índice por categoría, conjunto con prioridad de packs, lectores de JSON Bedrock, PNG RGBA, Ogg y léxico Molang) que el Plan 2 reutiliza tal cual para el motor y el renderizador. Encima, `tools/simulador/revisor/` con cuatro comprobaciones independientes que escriben en un informe común, y un CLI con salida legible o JSON y códigos 0/2/1. El desplegable añade un lanzador (`lanzador.mjs`) que escucha en el puerto estable, hace de proxy hacia **un** proceso hijo por escenario (`servidor_hijo.mjs`, el `crearServidor` de siempre) y lo sustituye al cambiar; la página solo pide el cambio y recarga.

**Tech Stack:** Node v26 (`fs`, `path`, `zlib`, `http`, `child_process`, `crypto`; sin dependencias npm nuevas), ES modules en el navegador sin bundler, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-16-reproductor-animaciones-design.md` (secciones 1, 4, 5, 6, 8A, 9, 10, 11, 12 y 17). Planes anteriores del simulador (formato y convenciones): `docs/superpowers/plans/2026-12-15-simulador-f1.md` y `…-f2.md`. Rutas relativas a `warland_ui/`.

## Global Constraints

- Solo cambia `warland_ui/`. Venue, Experiencias, los packs del equipo y el servidor de pruebas son de **solo lectura**: nada se escribe dentro de `<raíz externa>` ni de un RP del registro efectivo (`destinoPermitido`).
- Revisor: "Salida: JSON y resumen legible; códigos de salida como el simulador: 0 sin hallazgos, 2 con hallazgos, 1 argumentos inválidos."
- "Aproximación silenciosa" es fallo: todo lo que el revisor no puede comprobar (sin cliente vanilla, expresión no resuelta, PNG o Ogg no analizable) sale como **aviso** con nombre de archivo; todo supuesto sale en `supuestos`.
- Las comprobaciones de tiempos son **"sospecha"** (heurística, no certeza) y así se rotulan.
- "Copiar material de Mojang al repositorio" es fallo: el cliente vanilla se lee en memoria (`cliente_vanilla.mjs`), nunca se guarda; ningún fixture contiene contenido de Mojang, Venue ni Experiencias. Los packs de prueba se construyen a mano en un directorio temporal (`tests/helpers/packs_prueba.mjs`).
- "Código especial por addon" es fallo: nada en `packs/`, `revisor/`, `lanzador.mjs` ni la página nombra Venue, Experiencias ni sus ids; lo específico vive en las pruebas condicionadas.
- RAM: objetivo "muy por debajo de 1 GB". Vanilla se indexa por categoría solo al fallar una búsqueda; un PNG se decodifica solo si una comprobación lo necesita y no se guarda; en el desplegable hay **un solo** hijo vivo en régimen estable.
- Seguridad del servidor: solo `127.0.0.1`, `Host` y `Origin` comprobados, sin recorrido de rutas, `Cache-Control: no-store`; gzip donde ya lo había.
- Pruebas: `tests/sim_*.test.js`, desde `warland_ui/`, con `path.resolve('tools/…')`; todo lo que ejecuta un escenario corre en un proceso hijo. Las pruebas sobre addons reales usan `rutaExterna(…)` y hacen `skip` con un `AVISO` visible si falta la ruta.
- Sin nombres personales ni rutas absolutas de `home` en código ni documentos (`<raíz externa>`, `~` o relativas).
- Prosa y commits en español. Todo commit termina con el trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (segundo `-m` en los comandos). `npm test` queda en verde al final de cada tarea.
- La documentación (`tools/simulador/README.md`, incluida "Para agentes", y `DIFERENCIAS.md`) se actualiza en la misma tarea que cambia el comportamiento.

## Review Focus

1. JSON de pack con comentarios `//`, `/* */`, comas finales o BOM (lo acepta el juego), o JSON realmente roto: lo primero se lee; lo segundo es un aviso que nombra pack y archivo y el resto del pack se sigue revisando (Task 2).
2. PNG poco habituales (paleta con `tRNS`, 16 bits, gris con alfa, entrelazado Adam7, más de 4096 px de lado): se decodifican o salen como aviso "no analizable", nunca una excepción ni un búfer enorme (Task 1).
3. Audio truncado, Opus en vez de Vorbis, o definiciones que apuntan a `.fsb`/`.wav`: duración correcta para Opus, aviso para lo demás; ninguna sospecha de tiempos se calcula con una duración inventada (Tasks 1 y 7).
4. Rutas o ids que solo coinciden sin distinguir mayúsculas (`textures/Entity/Foo` contra `foo.png`, `Geometry` o sonidos con otras mayúsculas): se resuelven, pero salen como sospecha `mayusculas_distintas`, porque en Linux y Android el juego distingue (Task 4).
5. Desplegable con un escenario que no carga (error de sintaxis, `addon.scripts` sin compilar), un segundo cambio mientras otro está en curso, o el hijo que muere: el catálogo lista el escenario con su error, el segundo cambio recibe 409, el hijo muerto da 502 y el escenario anterior sigue sirviendo hasta que el nuevo está listo (Tasks 9 y 10).

---

### Task 1: Lectores de medios (JSON Bedrock, PNG RGBA y Ogg)

**Files:**
- Create: `tools/simulador/packs/json_bedrock.js`, `tools/simulador/packs/png_rgba.mjs`, `tools/simulador/packs/ogg.js`, `tests/helpers/packs_prueba.mjs`
- Modify: `tools/simulador/muestras/png.mjs`
- Test: `tests/sim_packs_medios.test.js`

**Interfaces:**
- Consumes: `zlib` de Node; `pngSolido` existente.
- Produces:
  - `parsearJsonBedrock(texto: string, origen: string): any` (isomorfo): quita BOM, comentarios `//` y `/* */` fuera de cadenas y comas finales antes de `}`/`]`; si aún falla lanza `Error` con `origen` y el mensaje de `JSON.parse`.
  - `pngDesdeRgba(ancho: number, alto: number, rgba: Uint8Array): Buffer` en `muestras/png.mjs` (RGBA 8 bits, filtro 0); `pngSolido` pasa a construir su búfer y llamarla (mismas salidas byte a byte).
  - `class PngNoAnalizable extends Error` y `decodificarPng(bytes: Uint8Array, {maxLado = 4096} = {}): {ancho, alto, rgba: Uint8Array}`: tipos de color 0, 2, 3 (con `PLTE` y `tRNS`), 4 y 6; profundidades 1/2/4/8 en 0 y 3, 8 y 16 en el resto (16 → 8 tomando el byte alto); filtros 0–4 (Paeth); IDAT concatenados e `inflateSync`. Entrelazado, CRC de cabecera ausente, lado > `maxLado` o datos cortos lanzan `PngNoAnalizable` con el motivo, **antes** de reservar el búfer RGBA.
  - `resumenAlfa(img: {ancho, alto, rgba}, regiones?: Array<{x, y, w, h}>): {opacos: number, transparentes: number, semitransparentes: number}` (alfa 255 / 0 / resto; con `regiones`, solo cuenta píxeles dentro de su unión, sin contar dos veces).
  - `class OggNoAnalizable extends Error` y `duracionOgg(bytes: Uint8Array): {segundos: number, tasa: number, codec: 'vorbis'|'opus'}` (isomorfo): recorre las páginas `OggS` (cabecera de 27 bytes, tabla de segmentos en el byte 26) del primer flujo (número de serie de la primera página); Vorbis: paquete `\x01vorbis`, tasa u32 LE en el byte 12 del paquete; Opus: `OpusHead`, `preskip` u16 LE en el byte 10, tasa 48000; `segundos = (último granule ≥ 0 del flujo − preskip) / tasa`. Sin `OggS`, sin cabecera de identificación o sin granule válido lanza `OggNoAnalizable`. No verifica CRC (se documenta en Task 8).
  - Ayudante de pruebas `tests/helpers/packs_prueba.mjs`: `oggVorbis({tasa, muestras, paginas = 3}): Uint8Array`, `oggOpus({preskip, muestras}): Uint8Array` (páginas con CRC Ogg correcto), `pngConAlfa(ancho, alto, pixel: (x, y) => [r, g, b, a]): Buffer` (vía `pngDesdeRgba`), y `crearPack(dir: string, archivos: Record<rel, object|string|Uint8Array>): string` (objetos se escriben como JSON; devuelve `dir`).

- [ ] **Step 1: Write the failing test** `tests/sim_packs_medios.test.js`:
  - `parsearJsonBedrock('﻿{"a": 1, // c\n "b": [1,2,], /* x */ "s": "//no"}', 'x.json')` es `{a: 1, b: [1, 2], s: '//no'}`; `'{"a": }'` lanza un error cuyo mensaje contiene `x.json`.
  - `decodificarPng(pngSolido(4, 4, [1, 2, 3, 255], {grosor: 1, rgba: [9, 9, 9, 255]}))` da 4×4 con el píxel (0,0) `[9, 9, 9, 255]` y el (1,1) `[1, 2, 3, 255]` (el `pngSolido` reescrito sobre `pngDesdeRgba` sigue igual), y `tests/sim_muestras.test.js` sigue en verde.
  - Ida y vuelta: `decodificarPng(pngConAlfa(3, 2, (x, y) => [x, y, 0, x === 0 ? 0 : x === 1 ? 128 : 255]))` da `ancho 3, alto 2` y `resumenAlfa` = `{opacos: 2, transparentes: 2, semitransparentes: 2}`; con `regiones: [{x: 1, y: 0, w: 2, h: 1}, {x: 2, y: 0, w: 1, h: 2}]` = `{opacos: 2, transparentes: 0, semitransparentes: 1}`.
  - PNG de paleta de 4 bits con `tRNS` y PNG gris+alfa de 16 bits construidos a mano en la prueba (cabecera, `PLTE`, `tRNS`, `IDAT` deflate, `IEND`) decodifican a los RGBA esperados; uno con byte de entrelazado 1 y uno de 5000×1 lanzan `PngNoAnalizable` (`/entrelazado/` y `/4096/`).
  - `duracionOgg(oggVorbis({tasa: 48000, muestras: 192000}))` = `{segundos: 4, tasa: 48000, codec: 'vorbis'}`; `oggOpus({preskip: 312, muestras: 48000 + 312})` da `segundos` 1 y `codec 'opus'`; los primeros 40 bytes del Vorbis y `new Uint8Array([1, 2, 3])` lanzan `OggNoAnalizable`.
- [ ] **Step 2: Run** `node --test tests/sim_packs_medios.test.js`. Expected: FAIL (módulos inexistentes).
- [ ] **Step 3: Implement** los tres módulos, `pngDesdeRgba` y el ayudante con las firmas de arriba.
- [ ] **Step 4: Run** `node --test tests/sim_packs_medios.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/packs/json_bedrock.js tools/simulador/packs/png_rgba.mjs tools/simulador/packs/ogg.js tools/simulador/muestras/png.mjs tests/helpers/packs_prueba.mjs tests/sim_packs_medios.test.js
git commit -m "Reproductor P1: lectores de JSON Bedrock, PNG RGBA y Ogg" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Fuentes de pack, índice y conjunto (capa que reutiliza el Plan 2)

**Files:**
- Create: `tools/simulador/packs/fuentes.mjs`, `tools/simulador/packs/indice.mjs`, `tools/simulador/packs/mundo.mjs`
- Modify: `tools/simulador/render/cliente_vanilla.mjs`
- Test: `tests/sim_packs_indice.test.js`

**Interfaces:**
- Consumes: `parsearJsonBedrock` (Task 1); `localizarCliente`, `abrirArchivo` interno de `cliente_vanilla.mjs`; `rpsDelEscenario`, `overridesDelEntorno` (`render/recursos.mjs`); `rutaExterna` (`rutas.mjs`).
- Produces (contrato estable para el Plan 2):
  - En `cliente_vanilla.mjs`: `leerArchivoVanilla(cliente, rel: string): Uint8Array | undefined` (primero `dirVanilla`, luego `dirVanillaBase`; entrada del `__brarchive/<dir>.brarchive` sin distinguir mayúsculas o archivo suelto; nunca `*.bol-orig`; rechaza `..`) y `listarVanilla(cliente, dirRel: string): string[]` (rutas relativas con `/`, recursivo por brarchive hijos y sueltos, ordenadas, sin duplicados). `leerTexturaVanilla` pasa a usar `leerArchivoVanilla`.
  - `FuentePack = {nombre: string, tipo: 'carpeta'|'vanilla', dir?: string, uuid?: string, version?: number[], listar(dirRel: string): string[], leer(rel: string): Uint8Array | undefined, avisos: string[]}`. `abrirPackCarpeta(dir: string, {nombre?: string} = {}): FuentePack` (lee `manifest.json` si existe: `header.uuid`, `header.version`, `header.name`; sin manifiesto, aviso; `listar` no sigue enlaces que salgan de `dir`; `leer` prueba la ruta exacta y luego sin mayúsculas, y marca en `leer.ultimaSinMayusculas` si tuvo que hacerlo) y `abrirVanilla(cliente): FuentePack | undefined` (sobre las dos funciones de arriba; `nombre 'vanilla'`).
  - `indexarPack(fuente: FuentePack, {categorias?: string[]} = {}): IndicePack`, con `Def = {id: string, archivo: string, def: object}` e `IndicePack = {fuente, entidades, attachables, geometrias, animaciones, controladores, renderControllers, particulas, sonidos, materiales: Map<string, Def>, texturas: Map<string, {archivo: string}>, flipbooks: Set<string>, duplicados: Array<{categoria, id, archivos: string[]}>, avisos: string[]}`. Carpetas: `entity/` (`minecraft:client_entity.description.identifier`), `attachables/` (`minecraft:attachable`), `models/` (formato ≥ 1.12 `minecraft:geometry[].description.identifier` y antiguo `"geometry.x"`/`"geometry.x:geometry.padre"` → id antes de `:`), `animations/`, `animation_controllers/`, `render_controllers/`, `particles/` (`particle_effect.description.identifier`), `sounds/sound_definitions.json` (con o sin clave `sound_definitions`), `materials/*.material` (clave `nombre:base` → id `nombre`, `def.base = base`), `textures/**/*.{png,tga,jpg}` (clave en minúsculas sin extensión) y `textures/flipbook_textures.json` (`flipbook_texture` en minúsculas). Claves de Map de ids en minúsculas; `Def.id` conserva el original. JSON ilegible: aviso `"<pack>: <archivo>: <motivo>"` y sigue.
  - `crearConjunto(indices: IndicePack[], {vanilla?: FuentePack} = {}): Conjunto` (prioridad: `indices[0]` la más alta, vanilla la última, indexada **por categoría y solo al fallar** una búsqueda). `Conjunto = {indices, hayVanilla: boolean, resolver(categoria, id): (Def & {indice}) | undefined, definiciones(categoria, id): Array<Def & {indice}>, textura(ruta: string): {indice, archivo} | undefined, leer(indice, archivo): Uint8Array | undefined}`.
  - En `mundo.mjs`: `packsDelMundo(dirMundo: string): {packs: Array<{dir, uuid, version, nombre}>, avisos: string[]}` (lee `world_resource_packs.json`; busca en `<mundo>/resource_packs/*`, `<servidor>/resource_packs/*` y `<servidor>/development_resource_packs/*`, con `<servidor> = dirname(dirname(dirMundo))`; coincide `uuid`+`version`; si solo coincide el `uuid`, usa ese y avisa; si no, avisa "no encontrado"; orden del archivo); `SUPUESTO_ORDEN_MUNDO = 'orden de packs: el primero de world_resource_packs.json tiene la prioridad más alta'`; `packsDelRegistro({router = {}} = {}): Array<{dir, nombre}>` (vía `rpsDelEscenario({escenario: undefined, router})` con `overridesDelEntorno()`; `nombre` = `addonId`); `bpDelPack(dirRp: string, uuidRp?: string): string | undefined` (hermanos de `dirRp` y sus subdirectorios inmediatos cuyo `manifest.json` lista `uuidRp` en `dependencies`).

- [ ] **Step 1: Write the failing test** `tests/sim_packs_indice.test.js` (packs con `crearPack` en un temporal):
  - Pack A (uuid `aaaa…`) con `entity/bicho.entity.json` (`identifier 'prueba:bicho'`), `models/entity/bicho.geo.json` (formato 1.12 y uno antiguo `"geometry.viejo:geometry.base"`), `textures/entity/Bicho.png`, `materials/entity.material` (`"prueba_mat:entity_alphatest"`), `sounds/sound_definitions.json` con comentario `//`; pack B con otro `prueba:bicho` y `textures/entity/bicho.png`.
  - `indexarPack(A)` contiene esas claves (`geometrias.has('geometry.viejo')`, `materiales.get('prueba_mat').def.base === 'entity_alphatest'`, `texturas.has('textures/entity/bicho')`); un `animations/roto.json` ilegible da un aviso que contiene `roto.json` y el resto se indexa (Review Focus 1).
  - `crearConjunto([B, A]).resolver('entidades', 'prueba:bicho').indice.fuente.nombre` es el de B; `definiciones` devuelve las dos en ese orden; `textura('textures/entity/bicho')` sale de B.
  - Vanilla falso (cliente con `dirVanilla` temporal y un `__brarchive/animations.brarchive` construido con el formato del lector existente, sin contenido de Mojang): `crearConjunto([A], {vanilla}).resolver('animaciones', 'animation.prueba.x')` lo encuentra; un `contar` de lecturas demuestra que `models` vanilla no se indexó.
  - `packsDelMundo`: servidor temporal con dos packs y `world_resource_packs.json` en orden B, A → `packs.map((p) => p.nombre)` es `[B, A]`; una versión que no existe da aviso `/versión/`; un uuid ajeno, aviso `/no encontrado/`.
  - `bpDelPack(<tmp>/addon/RP, uuidA)` encuentra `<tmp>/addon/BP` cuyo manifiesto depende de A, y no uno que no dependa.
- [ ] **Step 2: Run** `node --test tests/sim_packs_indice.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `fuentes.mjs`, `indice.mjs`, `mundo.mjs` y las dos funciones de `cliente_vanilla.mjs` con las firmas de arriba.
- [ ] **Step 4: Run** `node --test tests/sim_packs_indice.test.js tests/sim_brarchive.test.js tests/sim_servidor.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/packs/fuentes.mjs tools/simulador/packs/indice.mjs tools/simulador/packs/mundo.mjs tools/simulador/render/cliente_vanilla.mjs tests/sim_packs_indice.test.js
git commit -m "Reproductor P1: fuentes de pack, índice y conjunto con prioridad" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Léxico Molang, regiones UV y escáner de temporizadores JS

**Files:**
- Create: `tools/simulador/packs/molang_lexico.js`, `tools/simulador/packs/uv.js`, `tools/simulador/revisor/scripts_js.js`
- Test: `tests/sim_molang_lexico.test.js`

**Interfaces:**
- Produces (los dos primeros, isomorfos y para el Plan 2):
  - `tokenizarMolang(texto: string): Token[]`, `Token = {tipo: 'numero'|'texto'|'nombre'|'op', valor: string|number, pos: number}`. Nombres en minúsculas con alias normalizados (`query.`→`q.`, `variable.`→`v.`, `temp.`→`t.`, `context.`→`c.`); cadenas entre comillas simples; operadores `->`, `??`, `==`, `!=`, `<=`, `>=`, `&&`, `||`, `?`, `:`, `;`, `=`, `+`, `-`, `*`, `/`, `!`, `<`, `>`, `,`, `(`, `)`, `{`, `}`, `[`, `]`. Un carácter desconocido lanza `Error` con la posición.
  - `asignacionesMolang(sentencias: string[]): Array<{variable: string, tokens: Token[]}>` (separa por `;` de nivel superior; solo `v.x = …` con un único `=`).
  - `dependenciasMolang(tokens: Token[]): {variables: Set<string>, propiedades: Set<string>, queries: Set<string>}` (`q.property('p')` → `p`; `c.owning_entity->v.attack_time` cuenta `v.attack_time`).
  - `duracionesFijas(tokens: Token[]): Array<{valor: number, forma: 'delta_time'|'comparacion', query: string}>`: `forma 'delta_time'` si un `/ <número>` divide un operando (átomo o grupo entre paréntesis con su función delante) que contiene `q.delta_time`; `forma 'comparacion'` si un `<`, `<=`, `>`, `>=` compara con un número un lado que contiene `q.life_time`, `q.anim_time` o `q.time_stamp` (`query` dice cuál).
  - `regionesUv(geometria: object, {escalaX = 1, escalaY = 1} = {}): Array<{x, y, w, h}>`: por cubo, UV de caja `[u, v]` con `size [w, h, d]` → rectángulos `[u+d, v, 2w, d]` y `[u, v+d, 2d+2w, h]`; UV por cara → `uv` y `uv_size` de cada cara (tamaños negativos normalizados); todo multiplicado por la escala y redondeado hacia fuera.
  - `temporizadoresJs(texto: string): {temporizadores: Array<{ticks: number, total: number, linea: number}>, literales: Set<string>, error?: string}`: escáner que salta cadenas, plantillas y comentarios; `runTimeout(cb, N)` con `N` literal o identificador de un `const|let ID = N` del mismo archivo (también en listas `const a=1,b=80`); `total` suma los retrasos de los `runTimeout` que lo contienen (cadena); `literales` son todas las cadenas literales. Paréntesis desequilibrados → `error` con la línea (el revisor lo convierte en aviso).

- [ ] **Step 1: Write the failing test** `tests/sim_molang_lexico.test.js` con expresiones escritas a mano:
  - `duracionesFijas(tokenizarMolang("v.f = math.min(1.0, v.f + math.max(0.0, query.delta_time) / 0.35);"))` es `[{valor: 0.35, forma: 'delta_time', query: 'q.delta_time'}]`.
  - `duracionesFijas(tokenizarMolang("v.a = q.life_time - v.desde < 4.15 ? v.b : 0;"))` es `[{valor: 4.15, forma: 'comparacion', query: 'q.life_time'}]`; `"v.a = v.b / 2;"` da `[]`.
  - `dependenciasMolang(tokenizarMolang("v.r = q.property('ns:fase') + (c.owning_entity->v.attack_time);"))`: `propiedades` = `{'ns:fase'}`, `variables` contiene `v.attack_time`.
  - `asignacionesMolang(['v.x = 1; v.y = v.x == 2;'])` da dos asignaciones (`v.x`, `v.y`) y no confunde `==`; `tokenizarMolang('v.x = 1 # 2')` lanza un error que contiene la posición.
  - `regionesUv({bones: [{cubes: [{uv: [0, 0], size: [2, 3, 1]}]}]})` es `[{x: 1, y: 0, w: 4, h: 1}, {x: 0, y: 1, w: 6, h: 3}]`; con `escalaX: 2, escalaY: 2` cada valor se duplica; una cara `{north: {uv: [4, 4], uv_size: [-2, 2]}}` da `{x: 2, y: 4, w: 2, h: 2}`.
  - `temporizadoresJs("const d=80,r=2;\nsystem.runTimeout(() => { system.runTimeout(f, 10); }, d); // runTimeout(x, 999)\nconst s = 'runTimeout(';")` da `ticks` `[80, 10]`, `total` `[80, 90]`, y `literales` contiene `'runTimeout('`; `"f(("` da `error` con `línea 1`.
- [ ] **Step 2: Run** `node --test tests/sim_molang_lexico.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los tres módulos.
- [ ] **Step 4: Run** `node --test tests/sim_molang_lexico.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/packs/molang_lexico.js tools/simulador/packs/uv.js tools/simulador/revisor/scripts_js.js tests/sim_molang_lexico.test.js
git commit -m "Reproductor P1: léxico Molang, regiones UV y temporizadores de scripts" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Informe y comprobación de referencias

**Files:**
- Create: `tools/simulador/revisor/informe.js`, `tools/simulador/revisor/referencias.mjs`
- Modify: `tests/helpers/packs_prueba.mjs` (añade `packReferenciasRotas(dir): string` con el pack roto del paso 1, para reutilizarlo en Task 8)
- Test: `tests/sim_revisor_referencias.test.js`

**Interfaces:**
- Consumes: `Conjunto`, `IndicePack` (Task 2); `tokenizarMolang` no hace falta aquí.
- Produces:
  - `Hallazgo = {tipo: string, gravedad: 'error'|'sospecha', pack: string, archivo?: string, id?: string, mensaje: string, datos?: object}`.
  - `crearInforme(): {hallazgo(h: Hallazgo): void, aviso(texto: string): void, supuesto(texto: string): void, resultado(packs: object[]): ResultadoRevision}`; `ResultadoRevision = {packs: Array<{nombre, ruta, uuid?, version?, revisado: boolean}>, hallazgos: Hallazgo[], avisos: string[], supuestos: string[], resumen: {errores: number, sospechas: number, porTipo: Record<string, number>}}` (avisos y supuestos sin repetir, en orden de llegada).
  - `codigoSalida(r: ResultadoRevision): 0|2` (2 si hay al menos un hallazgo, de cualquier gravedad; los avisos no cuentan) y `textoLegible(r): string` (por pack y gravedad: `[error] <pack> <archivo> <id>: <mensaje>`, luego avisos, supuestos y la línea `Resumen: N errores, M sospechas`).
  - `revisarReferencias(conjunto: Conjunto, revisados: IndicePack[], informe): void`. Por cada entidad y attachable de un pack revisado, tipos (gravedad `error` salvo indicación): `geometria_ausente`, `textura_ausente`, `animacion_ausente`, `controlador_ausente` (valores de `description.animations` que empiezan por `controller.animation.`), `render_controller_ausente` (cadenas u objetos `{id: condición}`), `material_ausente`, `particula_ausente` (`particle_effects`), `sonido_ausente` (`sound_effects` de la entidad y `{effect}` de sus animaciones contra las definiciones de sonido), `audio_ausente` (cada archivo de una definición usada: `.ogg`, `.fsb` o `.wav` en algún pack o en vanilla), `estado_ausente` (destino de transición o `initial_state` que no existe en el controlador), `animacion_de_estado_ausente` (nombre corto de un estado que no está en `description.animations` de la entidad), `hueso_ausente` (huesos de una animación que no están, sin mayúsculas, en ninguna geometría de las entidades que la usan) y `mayusculas_distintas` (**sospecha**: la referencia solo existe con otras mayúsculas). Una referencia que no está en ningún pack y no hay vanilla es un **aviso** `sin cliente vanilla: no se verifica <tipo> <id>`, nunca un hallazgo.

- [ ] **Step 1: Write the failing test** `tests/sim_revisor_referencias.test.js`: pack revisado escrito a mano con una entidad `prueba:bicho` que referencia `geometry.prueba.falta`, `textures/entity/nada`, `animation.prueba.falta`, `controller.animation.prueba.falta`, `controller.render.prueba.falta`, una partícula y un sonido inexistentes, un controlador propio cuya transición va a `estado_fantasma` y con un estado que anima `no_declarada`, una animación con hueso `cola` que la geometría no tiene, una definición de sonido cuyo `.ogg` no existe y una textura escrita `textures/entity/Bicho` con archivo `bicho.png`. Con un conjunto sin vanilla:
  - `resumen.porTipo` tiene exactamente uno de cada tipo de arriba (salvo `material_ausente`), cada hallazgo con `pack`, `archivo` relativo al pack (sin `/` inicial ni ruta absoluta) e `id`.
  - `mayusculas_distintas` es `sospecha`; el resto, `error`.
  - Un material vanilla (`entity_alphatest`) sin cliente da el aviso `sin cliente vanilla: no se verifica material entity_alphatest` y ningún `material_ausente`.
  - `codigoSalida` es 2; un pack sano da `hallazgos: []` y 0; `textoLegible` contiene `Resumen: 11 errores, 1 sospechas` para el pack roto.
- [ ] **Step 2: Run** `node --test tests/sim_revisor_referencias.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `informe.js` y `referencias.mjs`.
- [ ] **Step 4: Run** `node --test tests/sim_revisor_referencias.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/revisor/informe.js tools/simulador/revisor/referencias.mjs tests/helpers/packs_prueba.mjs tests/sim_revisor_referencias.test.js
git commit -m "Reproductor P1: informe del revisor y comprobación de referencias" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Tamaño de textura y material contra alfa

**Files:**
- Create: `tools/simulador/revisor/texturas.mjs`
- Test: `tests/sim_revisor_texturas.test.js`

**Interfaces:**
- Consumes: `decodificarPng`, `resumenAlfa`, `PngNoAnalizable` (Task 1); `medirImagen` (`render/imagen.js`); `regionesUv` (Task 3); `Conjunto`, informe (Tasks 2 y 4).
- Produces:
  - `parejasRender(entidad: Def, conjunto, informe): Array<{geometria: string, textura: string, materiales: string[], uvAnim: boolean}>`: desde los render controllers de la entidad, `Geometry.<k>` y la **primera capa** de `textures` (`Texture.<k>` o `Array.<n>[…]` expandido a todas sus entradas) emparejados con todas las `Material.<k>` de `materials`; `uvAnim` si el render controller declara `uv_anim`. Sin render controllers, la pareja `default`. Una expresión que no es literal ni `Array.` sale como aviso que nombra el render controller.
  - `claseMaterial(nombre: string, conjunto): 'opaco'|'prueba'|'mezcla'|'emisivo_alfa'|'desconocida'`: sigue `base` de los materiales del pack; un material de pack con `+states` que incluye `Blending` es `mezcla` y con `+defines` que incluye `ALPHA_TEST` es `prueba`; luego por nombre: contiene `alphablend` → `mezcla`, `emissive_alpha` → `emisivo_alfa`, `alphatest` → `prueba`, exactamente `entity`, `entity_emissive`, `entity_static` → `opaco`; lo demás `desconocida` (aviso). `SUPUESTO_MATERIALES` (texto de la tabla) va a `informe.supuesto`.
  - `revisarTexturas(conjunto, revisados, informe): void`, tipos: `textura_tamano` (`error`: con `sx = W/texture_width` y `sy = H/texture_height` (o `texturewidth/textureheight`), `sx ≠ sy` y no es tira), `tira_sin_uv_anim` (`error`: `sy = k·sx` o `sx = k·sy` con `k` entero ≥ 2 sin `uvAnim` ni entrada en `flipbooks`; con ellos es válida y se revisa cada cuadro), `material_opaco_con_alfa` (`error`: material `opaco` con píxeles de alfa < 255 dentro de `regionesUv`), `alphatest_semitransparente` (`sospecha`: material `prueba` con píxeles 0 < alfa < 255 dentro de las regiones). `datos` lleva los recuentos de `resumenAlfa`, `{ancho, alto}`, `{textureWidth, textureHeight}` y `material`. `emisivo_alfa` y `mezcla` no se comprueban (el alfa no es transparencia o se mezcla). Geometría sin tamaño de textura, PNG no analizable o `.tga` → aviso con el archivo.

- [ ] **Step 1: Write the failing test** `tests/sim_revisor_texturas.test.js` (PNG con `pngConAlfa`, geometría de un cubo `uv [0,0] size [4,4,4]`, `texture_width/height` 32×32):
  - 32×32 opaca con `entity` → sin hallazgos; 64×32 → `textura_tamano` con `datos.ancho 64`.
  - 32×96 sin `uv_anim` → `tira_sin_uv_anim`; la misma con un render controller con `uv_anim` → sin hallazgos de tamaño.
  - `entity` con un píxel de alfa 0 **dentro** de las regiones UV → `material_opaco_con_alfa` con `datos.transparentes 1`; con el píxel transparente **fuera** de las regiones → nada.
  - `entity_alphatest` con un píxel de alfa 128 dentro → `alphatest_semitransparente` (`sospecha`); `entity_emissive_alpha` con el mismo PNG → nada.
  - Material de pack `prueba_mat:entity_alphatest` con `+states: ["Blending"]` → `claseMaterial` `mezcla`; `raro_material` → `desconocida` y un aviso que lo nombra.
  - Un PNG entrelazado referenciado (byte 12 de IHDR a 1 sobre `pngConAlfa`, CRC recalculado con `zlib.crc32`) da un aviso `no analizable` con su archivo y ningún hallazgo (Review Focus 2).
- [ ] **Step 2: Run** `node --test tests/sim_revisor_texturas.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `texturas.mjs`.
- [ ] **Step 4: Run** `node --test tests/sim_revisor_texturas.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/revisor/texturas.mjs tests/sim_revisor_texturas.test.js
git commit -m "Reproductor P1: revisor de tamaño de textura y material contra alfa" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Colisiones entre packs activos

**Files:**
- Create: `tools/simulador/revisor/colisiones.mjs`
- Test: `tests/sim_revisor_colisiones.test.js`

**Interfaces:**
- Consumes: `Conjunto`, `IndicePack` (Task 2), informe (Task 4).
- Produces: `ARCHIVOS_FUSIONABLES` (no colisionan por ruta: `manifest.json`, `pack_icon.png`, `texts/**`, `sounds/sound_definitions.json`, `sounds.json`, `blocks.json`, `biomes_client.json`, `contents.json`, `textures_list.json`, `textures/terrain_texture.json`, `textures/item_texture.json`, `textures/flipbook_textures.json`, `ui/_ui_defs.json`, `ui/_global_variables.json`) y `revisarColisiones(conjunto, revisados, informe): void`, en el orden de prioridad del conjunto:
  - `colision_ruta`: misma ruta relativa (en minúsculas; texturas sin extensión, así `x.png` y `x.tga` chocan) con extensión `png|tga|jpg|ogg|fsb|wav|json` en dos o más packs. `datos: {ganador, perdedores: string[]}`.
  - `colision_id`: mismo id en dos packs para entidades, attachables, geometrías, animaciones, controladores, render controllers, partículas, materiales, definiciones de sonido y claves de `terrain_texture`/`item_texture`.
  - Gravedad: `error` si pierde un pack revisado (su recurso no se ve en el juego); `sospecha` si gana un pack revisado sobre uno de contexto; nada si solo chocan packs de contexto.
  - `id_duplicado` (`error`): `duplicados` del índice de un pack revisado (mismo id dos veces en el mismo pack).

- [ ] **Step 1: Write the failing test** `tests/sim_revisor_colisiones.test.js`: packs E (contexto) y R (revisado), conjunto `[E, R]` (E gana):
  - Ambos con `textures/entity/x.png` → un `colision_ruta` `error` en el pack R con `datos.ganador` = E; R con `x.tga` en vez de `.png` → también choca.
  - Ambos definen `geometry.comun` → `colision_id` `error`; con el conjunto `[R, E]` → `sospecha`.
  - Ambos con `texts/en_US.lang` y `sounds/sound_definitions.json` → ningún `colision_ruta`; la misma definición de sonido en los dos → `colision_id`.
  - Dos contextos que chocan entre sí → nada; R con `animation.r.x` definida en dos archivos → `id_duplicado`.
- [ ] **Step 2: Run** `node --test tests/sim_revisor_colisiones.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `colisiones.mjs`.
- [ ] **Step 4: Run** `node --test tests/sim_revisor_colisiones.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/revisor/colisiones.mjs tests/sim_revisor_colisiones.test.js
git commit -m "Reproductor P1: colisiones de ruta e id entre packs activos" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Coherencia de tiempos (sospechas)

**Files:**
- Create: `tools/simulador/revisor/tiempos.mjs`
- Test: `tests/sim_revisor_tiempos.test.js`

**Interfaces:**
- Consumes: `tokenizarMolang`, `asignacionesMolang`, `dependenciasMolang`, `duracionesFijas` (Task 3), `temporizadoresJs` (Task 3), `duracionOgg`, `OggNoAnalizable` (Task 1), `Conjunto`, informe.
- Produces:
  - `CERCANIA = {igualdad: 0.001, absoluta: 0.25, relativa: 0.1}`; `cercana(n, l) = |n−l| > igualdad && |n−l| ≤ max(absoluta, relativa·l)`.
  - `GOLPE_SUPUESTO = {segundos: 0.3, fuente: '6 ticks, investigación del cliente (supuesto del spec §6)'}`.
  - `relacionados(entidad, conjunto): {clips: Array<{id, longitud}>, sonidos: Array<{nombre, segundos, por: 'referencia'|'nombre'}>}`: clips de `description.animations` y de los estados de sus controladores con `animation_length`; sonidos de `sound_effects` de la entidad y de sus animaciones (`por 'referencia'`) y definiciones cuyo último segmento tras `.` coincide, sin mayúsculas, con el último segmento de un clip relacionado (`por 'nombre'`, heurística). Duración: `duracionOgg` de cada archivo `.ogg` de la definición (máximo); `.fsb`/`.wav` o Ogg no analizable → aviso, y ese sonido no entra en ninguna comparación.
  - `revisarTiempos(conjunto, revisados, informe, {scriptsPorPack?: Map<IndicePack, FuentePack>} = {}): void`, todo con gravedad `sospecha`. Fuentes Molang: `scripts.initialize`, `scripts.pre_animation` y condiciones de `scripts.animate` de la entidad o attachable, transiciones de sus controladores y `anim_time_update` de sus animaciones.
    - `duracion_cercana`: duración fija `cercana` a algún clip o sonido relacionado. `datos: {valor, forma, query, clips: [...], sonidos: [...]}` (solo los cercanos).
    - `golpe_fijo`: duración fija de `forma 'delta_time'` en una entidad o attachable cuyas fuentes Molang dependen de `v.attack_time`. `datos: {valor, supuestoJuego: GOLPE_SUPUESTO}`; el mensaje dice que el juego no declara la duración del golpe.
    - `reenvio_mismo_valor`: una propiedad `p` (vía `q.property` y la cadena de asignaciones `v.` del mismo script) decide una transición de controlador hacia un estado, o una condición de `animate`, cuya animación no está en bucle (`loop` ausente, `false` o `hold_on_last_frame`). `datos: {propiedad, controlador, estado, animacion, scripts: string[]}`, con `scripts` = archivos `.js` del BP hermano que contienen el literal `p` y `setProperty(` o `setPropertyOverrideForEntity(`. El mensaje: reenviar el mismo valor no reinicia la animación.
    - `temporizador_cercano`: en cada `.js` del BP, un `total` de `temporizadoresJs` / 20 `cercana` a la longitud de un clip o la duración de un sonido cuyo id o nombre aparece entre sus `literales`. Un `error` del escáner → aviso con el archivo.
  - `informe.supuesto` recibe el texto de `CERCANIA`, de `GOLPE_SUPUESTO` y de la asociación de sonidos por nombre.

- [ ] **Step 1: Write the failing test** `tests/sim_revisor_tiempos.test.js` con packs inventados (nada de Venue):
  - Entidad `prueba:gigante`: `pre_animation` con `"v.fase_raw = q.property('prueba:fase');"`, `"v.desde = v.ult == v.fase_raw ? v.desde : q.life_time;"`, `"v.activa = q.life_time - v.desde < 2.1 ? v.fase_raw : 0;"`; controlador con estado `salida` (transición `v.activa == 2`) que anima `animation.prueba.salida_gigante` (`animation_length 2`, `loop 'hold_on_last_frame'`); sonido `prueba.salida_gigante` con `sounds/prueba/salida.ogg` = `oggVorbis({tasa: 44100, muestras: 88200})`; BP hermano con `scripts/main.js` que contiene `'prueba:fase'` y `setPropertyOverrideForEntity(`.
    - Un `duracion_cercana` con `datos.valor 2.1`, `datos.clips[0]` = `{id: 'animation.prueba.salida_gigante', longitud: 2}` y `datos.sonidos[0]` con `segundos 2` y `por 'nombre'`.
    - Un `reenvio_mismo_valor` con `datos.propiedad 'prueba:fase'`, `estado 'salida'` y `scripts` = `['scripts/main.js']`.
  - Attachable `prueba:cuchillas` con `"v.f = (c.owning_entity->v.attack_time) > 0 ? math.min(1.0, v.f + q.delta_time / 0.4) : 0;"` → `golpe_fijo` con `datos.valor 0.4` y `datos.supuestoJuego.segundos 0.3`.
  - Con `< 2.0` en vez de `< 2.1` → ningún `duracion_cercana`; con `< 9` → ninguno.
  - BP con `system.runTimeout(() => world.playSound('prueba.salida_gigante'), 42)` → `temporizador_cercano` (2,1 s contra 2 s); con `40` → nada.
  - Si `salida.ogg` es Opus truncado (40 bytes), o la definición apunta a `sounds/prueba/salida.fsb` → aviso con ese archivo y el `duracion_cercana` sigue por el clip con `sonidos: []` (Review Focus 3).
- [ ] **Step 2: Run** `node --test tests/sim_revisor_tiempos.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `tiempos.mjs`.
- [ ] **Step 4: Run** `node --test tests/sim_revisor_tiempos.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/revisor/tiempos.mjs tests/sim_revisor_tiempos.test.js
git commit -m "Reproductor P1: sospechas de tiempos entre Molang, clips, sonidos y scripts" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: `revisar()`, CLI `npm run revisar`, documentación y aceptación con Venue

**Files:**
- Create: `tools/simulador/revisor/revisar.mjs`, `tools/simulador/revisor/cli.mjs`
- Modify: `package.json`, `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`
- Test: `tests/sim_revisor_cli.test.js`, `tests/sim_revisor_real.test.js`

**Interfaces:**
- Consumes: Tasks 2–7; `localizarCliente`; `raizExterna`.
- Produces:
  - `COMPROBACIONES = ['referencias', 'texturas', 'colisiones', 'tiempos']`.
  - `revisar({revisados: Array<{dir, nombre?}>, contexto?: Array<{dir, nombre?}>, bps?: Record<dirRp, dirBp>, cliente?, comprobaciones = COMPROBACIONES, avisosPrevios = [], supuestosPrevios = []}): ResultadoRevision`. El conjunto es `contexto` en su orden (un revisado que no está en él se pone delante, con aviso) o, sin contexto, los revisados en su orden; BP por pack: `bps[dir]` o `bpDelPack` (si no hay, aviso "sin BP hermano: se omiten temporizadores y scripts" y `reenvio_mismo_valor` sale con `scripts: []`). `packs[].ruta` es relativa a `warland_ui/` o `<raíz externa>/…`, nunca absoluta.
  - CLI `node tools/simulador/revisor/cli.mjs [--pack <dir>]... [--mundo <dir>] [--bp <dir>] [--solo <lista>] [--json]`; script `"revisar": "node tools/simulador/revisor/cli.mjs"`. Revisados: los `--pack`; si no hay y hay `--mundo`, todos los del mundo; si no, `packsDelRegistro()` (respeta `WARLAND_SIM_RP_OVERRIDES`). Contexto: los de `--mundo` (añade `SUPUESTO_ORDEN_MUNDO`). `--bp` solo con un único `--pack`. Salida: `--json` → `JSON.stringify(resultado, null, 2)` por stdout; si no, `textoLegible`. Código: `codigoSalida`; 1 (motivo y uso por stderr) para argumento desconocido, directorio inexistente, `--solo` con un nombre fuera de `COMPROBACIONES`, `--bp` mal combinado o cero packs.
  - Documentación: README, sección nueva "Revisor de packs (fase A del reproductor)" con comandos, tabla de tipos y gravedades, y en "Para agentes" el punto "Revisar packs sin abrir el juego: `npm run revisar -- --json [--mundo <mundo>]`, códigos 0/2/1, qué es error y qué es sospecha". DIFERENCIAS, sección "Revisor": orden de packs supuesto, tabla de materiales, `CERCANIA`, asociación de sonidos por nombre, golpe de 6 ticks, CRC Ogg sin verificar, sin vanilla = avisos, el revisor no ejecuta Molang (eso es el Plan 2).

- [ ] **Step 1: Write the failing tests.**
  - `tests/sim_revisor_cli.test.js` (proceso hijo, packs de `crearPack`): pack sano → código 0 y `--json` con `hallazgos: []`; `packReferenciasRotas` → 2 y el texto contiene `Resumen:`; `--solo colisiones` sobre él → 0; `--solo nada`, `--pack /no/existe`, `--bp x` sin `--pack` y `--zzz` → 1 con el motivo en stderr; `--mundo` sobre un servidor temporal (`worlds/m/world_resource_packs.json` y dos packs en `resource_packs/`) → `supuestos` contiene `SUPUESTO_ORDEN_MUNDO`; sin argumentos con `WARLAND_SIM_RP_OVERRIDES` a `tests/fixtures/rps/*` (como `sim_nuevo`) → 0 o 2 y `packs` con los `addonId` del registro. Ninguna salida contiene `os.homedir()`. Hash de contenido de los packs igual antes y después.
  - `tests/sim_revisor_real.test.js` (condicionada: `const VENUE = rutaExterna('venue/addon/resource_packs')`; si no existe, `console.warn('AVISO: …')` y `skip`): `npm run revisar -- --pack <VENUE> --solo tiempos --json` sale con 2 y:
    - `duracion_cercana` con `id 'warland_meteor:geode_colossus'`, `datos.valor 4.15`, un clip `{id: 'animation.warland_venue.exit_geode_colossus', longitud: 4}` y un sonido `warland_venue.exit_geode_colossus` con `segundos` en `[3.99, 4.01]`;
    - `golpe_fijo` con `id 'warland_meteor:shadow_daggers'` y `datos.valor 0.35`;
    - `reenvio_mismo_valor` con `id 'warland_meteor:geode_colossus'`, `datos.propiedad 'warland_venue:reveal'` y `datos.scripts` no vacío (BP hermano encontrado);
    - el hash de contenido del RP y del BP de Venue es igual antes y después.
    - Segunda prueba, también condicionada (`rutaExterna('experiencias/addon/RP')`): el revisor completo termina con 0 o 2 y JSON válido (humo, sin fijar hallazgos).
- [ ] **Step 2: Run** `node --test tests/sim_revisor_cli.test.js tests/sim_revisor_real.test.js`. Expected: FAIL (`revisar.mjs`/`cli.mjs` no existen; la real sale `skip` con AVISO si no hay Venue en la raíz externa: ejecútala también con `WARLAND_EXTERNAL_ROOT` apuntando al checkout principal).
- [ ] **Step 3: Implement** `revisar.mjs`, `cli.mjs`, el script de `package.json` y la documentación.
- [ ] **Step 4: Run** `node --test tests/sim_revisor_cli.test.js && WARLAND_EXTERNAL_ROOT=<raíz externa con venue> node --test tests/sim_revisor_real.test.js && npm test`. Expected: PASS (las condicionadas con Venue, PASS de verdad, no skip). Anota en el informe de la tarea el `resumen` de `npm run revisar -- --json` sobre Venue y Experiencias (solo recuentos; no se commitea).
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/revisor/revisar.mjs tools/simulador/revisor/cli.mjs package.json tools/simulador/README.md tools/simulador/DIFERENCIAS.md tests/sim_revisor_cli.test.js tests/sim_revisor_real.test.js
git commit -m "Reproductor P1: npm run revisar con salida JSON y aceptación de coloso y dagas" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: Catálogo de escenarios, interfaces sin escenario y escenario de relleno

**Files:**
- Create: `tools/simulador/catalogo_escenarios.mjs`, `tools/simulador/relleno.mjs`
- Modify: `tools/simulador/escenario.mjs`, `tools/simulador/cli.mjs`, `tools/simulador/escenarios/demo_warland_ui.mjs`, `tools/simulador/escenarios/exp_journal.mjs`, `tools/simulador/escenarios/_plantilla.mjs`, `.gitignore`, `tools/simulador/README.md`
- Test: `tests/sim_catalogo_escenarios.test.js`

**Interfaces:**
- Consumes: `listarEscenarios`, `validarEscenario`; `loadRegistry`, `REGISTRY_PATH`; `destinoPermitido`, `overridesDelEntorno`, `registroEfectivo`; `ID_PATTERN` (`tools/common/ids.mjs`).
- Produces:
  - Campo opcional de escenario `interfaces: string[]` (`'<addonId>/<interfaceId>'`, ambos `ID_PATTERN`); `validarEscenario` lo comprueba nombrando el campo. `demo_warland_ui` declara `['warland_ui/demo']`, `exp_journal` `['exp/journal']`; la plantilla lo documenta.
  - `describirEscenarios({dir?}): Promise<Array<{nombre, descripcion?, interfaces: string[], error?: string}>>`: importa cada `.mjs` listado con `?v=<mtimeMs>` (un archivo editado se relee); `interfaces` = el campo más las de `rutas.consumidores`; un módulo que no importa o no valida sale con `error` (mensaje sin ruta absoluta) y no rompe la lista; si importa pero no valida (p. ej. `addon.scripts` sin compilar), sus `interfaces` se leen igual, para que la cobertura no dependa de haber compilado el addon.
  - `catalogo({dir?, registro?}): Promise<{escenarios: [...], sinEscenario: Array<{addonId, interfaceId}>}>`: `sinEscenario` = interfaces del registro real (`registro/consumidores.json`) que ningún escenario cubre, ordenadas.
  - `SUFIJO_RELLENO = '_relleno'`; `textoEscenarioRelleno({addonId, interfaceId}): string`: escenario con `nombre '<addonId>_<interfaceId>_relleno'`, `interfaces: ['<addonId>/<interfaceId>']`, `pantalla: {preset: 'pc-1080p'}`, `arranque` que importa `sdk/bedrock.js` con `ctx.wlui.importar` y `ActionFormData` con `ctx.simulador.importar('mc/server-ui.js')`, hace `register([interfaceId])` y una página `relleno` con título `ui.title(interfaceId, 'Relleno')`, cuerpo `'Texto de relleno del escenario básico.'` y botones `Opción 1`, `Opción 2`, `Opción 3`; `abrir` hace `ui.open(ctx.jugador, interfaceId, 'relleno')` con `.catch` al registro de errores.
  - `crearEscenarioRelleno({addonId, interfaceId, dirEscenarios = 'tools/simulador/escenarios', raiz = process.cwd(), externalRoot?, overrides?}): {nombre, escenario: string}`: la interfaz debe estar en el registro real; `destinoPermitido` sobre el directorio y el archivo final (registro efectivo, overrides del entorno y los recibidos); no sobrescribe; prepara en `mkdtemp(<dir>/.relleno-)`, enlaza con `fs.linkSync` (falla si ya existe) y borra el temporal; ante cualquier fallo no queda nada. `.gitignore` añade `tools/simulador/escenarios/*_relleno.mjs`.
  - CLI: `npm run simular -- --listar` (imprime `catalogo()` en JSON, código 0) y `npm run simular -- --relleno <addonId>/<interfaceId> [--escenarios <dir>] [--headless]` (crea, lista el archivo por stderr y lo abre como un escenario normal). README: ambos, también en "Para agentes".

- [ ] **Step 1: Write the failing test** `tests/sim_catalogo_escenarios.test.js`:
  - `catalogo()` sobre los escenarios del repo: `menu_muestra` cubre `muestra/menu` (por `rutas`), `demo_warland_ui` cubre `warland_ui/demo`; `sinEscenario` es exactamente `[{addonId: 'venue', interfaceId: 'agenda'}]` (con el registro real de hoy; si cambia el registro, la prueba se actualiza).
  - Un directorio temporal con `roto.mjs` (`export default {` sin cerrar) y `malo.mjs` (sin `abrir`) → ambos en la lista con `error`, el resto igual.
  - `validarEscenario({...válido, interfaces: ['Venue/x']})` lanza `/interfaces/`.
  - `crearEscenarioRelleno({addonId: 'venue', interfaceId: 'agenda', dirEscenarios: tmp})` crea `venue_agenda_relleno.mjs`; segunda llamada lanza `/ya existe/`; `interfaceId: 'nada'` lanza `/registro/`; `dirEscenarios` dentro de `tests/fixtures/rps/venue` con ese override lanza con la regla y no deja archivos.
  - Hijo: `node tools/simulador/cli.mjs --headless --escenarios <tmp> venue_agenda_relleno` con `WARLAND_SIM_RP_OVERRIDES` de fixtures sale con 0, `formularios.length 1`, tres botones y título que contiene `Relleno`; `--listar` sale con 0 y JSON con `escenarios` y `sinEscenario`.
  - `git status --porcelain -- .` igual antes y después (todo en `tmp`).
- [ ] **Step 2: Run** `node --test tests/sim_catalogo_escenarios.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** los dos módulos, el campo, los escenarios, `.gitignore`, el CLI y el README.
- [ ] **Step 4: Run** `node --test tests/sim_catalogo_escenarios.test.js tests/sim_escenario.test.js tests/sim_servidor.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/catalogo_escenarios.mjs tools/simulador/relleno.mjs tools/simulador/escenario.mjs tools/simulador/cli.mjs tools/simulador/escenarios/demo_warland_ui.mjs tools/simulador/escenarios/exp_journal.mjs tools/simulador/escenarios/_plantilla.mjs .gitignore tools/simulador/README.md tests/sim_catalogo_escenarios.test.js
git commit -m "Simulador: catálogo de escenarios, interfaces sin escenario y escenario de relleno" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: Lanzador con un proceso hijo por escenario

**Files:**
- Create: `tools/simulador/lanzador.mjs`, `tools/simulador/servidor_hijo.mjs`
- Modify: `tools/simulador/servidor.mjs`, `tools/simulador/cli.mjs`, `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`
- Test: `tests/sim_lanzador.test.js`

**Interfaces:**
- Consumes: `crearServidor` (sin cambios de comportamiento), `catalogo`, `crearEscenarioRelleno`, `listarEscenarios` (Task 9).
- Produces:
  - En `servidor.mjs`: `comprobarAcceso(req, puerto: number): {estado: 403, motivo: string} | null` (las mismas reglas de `Host` y `Origin` de hoy, extraídas y usadas por `crearServidor` y el lanzador).
  - `servidor_hijo.mjs`: `node --import tools/simulador/node_registro.mjs tools/simulador/servidor_hijo.mjs [--escenarios <dir>] <nombre>`; carga el escenario, `crearServidor({escenario, puerto: 0})`, escribe una sola línea `LISTO <url>` por stdout y termina cuando se cierra su stdin (sin huérfanos) o con `SIGTERM`.
  - `crearLanzador({nombre, dir?, puerto = 0, tiempoArranqueMs = 30000}): Promise<{url, cerrar(): Promise<void>}>`: escucha solo en `127.0.0.1`; arranca el primer hijo y rechaza (el CLI sale con 1) si no llega a `LISTO`, con las últimas líneas de su stderr. Por stderr anota `hijo <pid> para <nombre>`.
    - `GET /api/catalogo` → `{actual: nombre, ...catalogo({dir})}` (lo atiende el lanzador).
    - `POST /api/cambiar` `{nombre}` y `POST /api/relleno` `{addonId, interfaceId}`: exigen `Origin` presente e igual al propio, `Content-Type: application/json` (si no, 415) y cuerpo ≤ 1024 bytes; `nombre` en `listarEscenarios` (si no, 404). Cambiar arranca el hijo nuevo, y **solo cuando está listo** cambia el destino del proxy y termina el anterior (`SIGTERM`, espera su salida); si el nuevo falla, 502 con el motivo y el anterior sigue. Un cambio en curso → 409. `/api/relleno` responde `{nombre}` (409 si ya existe).
    - El resto de rutas `GET` va por proxy al hijo actual con `Host` y `Origin` reescritos al del hijo, y la respuesta pasa tal cual (estado, cabeceras y gzip). Hijo muerto → 502 `{error}`. Otro método → 405 con `Allow: GET, POST` en las dos rutas POST y `Allow: GET` en el resto.
  - `cli.mjs` (modo navegador) usa `crearLanzador` en vez de `crearServidor`; la línea de stdout sigue siendo `Simulador de "<nombre>" en <url>`; `SIGINT` cierra lanzador e hijo. `--headless`, `--nuevo`, `--listar` y `--relleno` no cambian.
  - README: "Cambiar de escenario sin reiniciar" (cómo funciona, un hijo vivo, por qué recarga la página). DIFERENCIAS: el lanzador es un proxy local; el estado del escenario anterior se pierde al cambiar (como "Reiniciar").

- [ ] **Step 1: Write the failing test** `tests/sim_lanzador.test.js` (hijo `node tools/simulador/cli.mjs menu_muestra --no-abrir --puerto 0`, URL leída de stdout, pids leídos de stderr):
  - `GET /api/escenario` → `menu_muestra`; `GET /api/catalogo` → `actual 'menu_muestra'` y `sinEscenario` presente.
  - `POST /api/cambiar {"nombre":"demo_warland_ui"}` con `Origin` propio → 200; luego `/api/escenario` → `demo_warland_ui`; el pid del primer hijo ya no existe (`process.kill(pid, 0)` lanza `ESRCH`).
  - Sin `Origin` → 403; `Origin` ajeno → 403; `Host` ajeno → 403; `text/plain` → 415; `GET /api/cambiar` → 405; `{"nombre":"../x"}` y `{"nombre":"nada"}` → 404 y el escenario actual sigue sirviendo.
  - Dos `POST /api/cambiar` simultáneos → uno 200 y otro 409.
  - Matar el hijo actual → `GET /api/escenario` 502; `POST /api/cambiar` al mismo nombre → 200 y vuelve a servir.
  - Con `--escenarios <tmp>` (copia de `menu_muestra.mjs` más `roto.mjs`, que no valida): `POST /api/cambiar {"nombre":"roto"}` → 502 con el motivo y `menu_muestra` sigue sirviendo.
  - `SIGINT` al CLI → sale y ningún pid de hijo sigue vivo. `GET /api/ui` con `Accept-Encoding: gzip` por el proxy llega con `Content-Encoding: gzip` y `no-store`.
  - La prueba existente `cli: --no-abrir no lanza xdg-open; sin la bandera sí` sigue pasando.
- [ ] **Step 2: Run** `node --test tests/sim_lanzador.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `lanzador.mjs`, `servidor_hijo.mjs`, `comprobarAcceso`, el cambio del CLI y la documentación.
- [ ] **Step 4: Run** `node --test tests/sim_lanzador.test.js tests/sim_servidor.test.js && npm test`. Expected: PASS.
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/lanzador.mjs tools/simulador/servidor_hijo.mjs tools/simulador/servidor.mjs tools/simulador/cli.mjs tools/simulador/README.md tools/simulador/DIFERENCIAS.md tests/sim_lanzador.test.js
git commit -m "Simulador: lanzador con un proceso hijo por escenario" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: Desplegable de escenarios en la página

**Files:**
- Modify: `tools/simulador/web/panel.js`, `tools/simulador/web/app.js`, `tools/simulador/web/index.html`, `tools/simulador/README.md`
- Test: `tests/sim_desplegable.test.js`

**Interfaces:**
- Consumes: `/api/catalogo`, `/api/cambiar`, `/api/relleno` (Task 10).
- Produces:
  - En `panel.js` (sin DOM): `opcionesEscenarios(catalogo): Array<{valor: string, texto: string, tipo: 'escenario'|'sin_escenario', deshabilitada: boolean, seleccionada: boolean}>`: escenarios primero (`valor` = nombre; `texto` = `nombre — descripcion`, o `nombre (error: …)` con `deshabilitada`), luego las interfaces `sinEscenario` (`valor` = `sin:<addonId>/<interfaceId>`, `texto` = `<addonId>/<interfaceId> (sin escenario)`); `seleccionada` en `actual`. `accionAlElegir(valor: string): {tipo: 'cambiar', nombre} | {tipo: 'relleno', addonId, interfaceId}`.
  - `index.html`: en `#barra`, `<label>Escenario: <select id="escenario"></select></label>`, `<button id="crear_relleno" hidden>Crear escenario básico</button>` y `<span id="escenario_msg"></span>`.
  - `app.js`: carga `/api/catalogo`; si responde 404 (servidor sin lanzador, p. ej. pruebas) oculta el selector. Elegir un escenario → `POST /api/cambiar` (JSON) con el selector deshabilitado y "cambiando…", y `location.reload()` al 200; elegir "sin escenario" muestra el botón, que hace `POST /api/relleno`, luego `POST /api/cambiar` con el nombre devuelto y recarga. Cualquier error queda en `#escenario_msg` y el selector vuelve al actual.
  - README: el desplegable en "F2: dibujo JSON UI" o una sección propia, con la marca "sin escenario" y dónde se crea el escenario básico (ignorado por git).

- [ ] **Step 1: Write the failing test** `tests/sim_desplegable.test.js`:
  - `opcionesEscenarios({actual: 'b', escenarios: [{nombre: 'a', descripcion: 'A', interfaces: []}, {nombre: 'b', interfaces: []}, {nombre: 'c', error: 'falla', interfaces: []}], sinEscenario: [{addonId: 'venue', interfaceId: 'agenda'}]})` da `valor` `['a', 'b', 'c', 'sin:venue/agenda']`, `seleccionada` solo en `b`, `deshabilitada` solo en `c`, y el último `texto` es `'venue/agenda (sin escenario)'`.
  - `accionAlElegir('sin:venue/agenda')` → `{tipo: 'relleno', addonId: 'venue', interfaceId: 'agenda'}`; `accionAlElegir('a')` → `{tipo: 'cambiar', nombre: 'a'}`.
  - Estático: `index.html` contiene `id="escenario"` y `id="crear_relleno"`; `app.js` usa `/api/catalogo`, `/api/cambiar` y `/api/relleno` con `method: 'POST'` y `'Content-Type': 'application/json'`.
- [ ] **Step 2: Run** `node --test tests/sim_desplegable.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** el modelo, la página y el README.
- [ ] **Step 4: Run** `node --test tests/sim_desplegable.test.js && npm test`. Expected: PASS. Comprobación manual en el informe: `npm run simular:rapido -- menu_muestra`, cambiar a `demo_warland_ui` y a `venue/agenda (sin escenario)` desde la página; después borrar el `*_relleno.mjs` creado (no se commitea).
- [ ] **Step 5: Commit**
```bash
git add tools/simulador/web/panel.js tools/simulador/web/app.js tools/simulador/web/index.html tools/simulador/README.md tests/sim_desplegable.test.js
git commit -m "Simulador: desplegable de escenarios y creación del escenario básico desde la página" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
