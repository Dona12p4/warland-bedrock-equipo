# Inspector de menús Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Responder «¿qué hay en este punto y por qué se pulsa o no?» en la página del simulador y en headless con una sola regla.

**Architecture:** `render/inspector.js` (isomorfo) exporta `inspeccionar` y `buscarBoton`; `render/inspeccion_texto.js` (isomorfo, sin `node:*`) da el texto que usan headless y el panel de la página. La procedencia (archivo, cadena `@ref`, problemas, ignoradas) va en `WeakMap` de `catalogo.js`/`motor.js`, así escenas y trazas son byte-idénticas por construcción. `cargarRecursosUi` añade `origenes` paralelo a `documentos`. La página añade `web/inspector_pagina.js` (modo conmutable, solo clic); headless añade `api.inspeccionar`.

**Tech Stack:** Node ESM + `node --test` (`npm test` = `tsc` + `tsc -p tsconfig.test.json` + `.test/tests/*.test.js`); módulos de `web/` sin `innerHTML`/`cssText`/`node:*`/imports `.mjs` (lo vigila `tests/sim_studio_vistas.test.js`).

**Spec:** `warland_api/docs/superpowers/specs/2026-12-17-inspector-menus-design.md`

Rutas relativas a `warland_api/`. `R` = `tools/simulador/render`, `W` = `tools/simulador/web`. Suite completa: `npm test`, y otra vez con `WARLAND_EXTERNAL_ROOT` apuntando a la raíz externa (solo por la variable). Nunca se versiona `node_modules` (enlace simbólico).

## Global Constraints

- Procedencia fuera de banda, siempre: dos `WeakMap`, sin bandera ni segunda escena; ninguna escena, traza, `resumenDibujo` ni instrucción de dibujo cambia (byte-idénticos).
- `buscarBoton` pasa a envoltorio fino y sus salidas no cambian (`fuera_de_pantalla` se devuelve como `sin_boton`).
- `causa` ∈ `ok | fuera_del_recorte | sin_boton | fuera_de_pantalla`; estado por caja ∈ `gana | tapado | recortado | fuera_de_vista (+ y_necesario) | no_recibe_clic | boton_sin_indice`; `tapado` solo por otro botón válido.
- Recorte: `undefined` = sin recorte, `null` = intersección vacía (en la `Inspeccion` serializada, sin clave = sin recorte); unidades px UI.
- Salida determinista: orden de claves fijo, sin `undefined`, números a 2 decimales, sin rutas absolutas.
- `origenes: string[]` paralelo a `documentos` (misma longitud y orden), `<addonId>:<ruta relativa>` (p. ej. `exp:ui/x.json`), fuera de `huella`; vanilla → `vanilla:<entrada>`; `server_form.json` combinado → `generado`; nunca rutas absolutas ni de `tmp`; el inspector nunca emite contenido vanilla.
- v1 inspecciona el layout estático; con `datos.anims` o `datos.animProps` el aviso es «posición animada: aproximado»; sin parámetro `estados`.
- Página: solo clic en v1; frenar en captura `click`, `pointerover`, `pointerout` (no `pointerdown/up`); la rueda sigue desplazando; un clic con `defaultPrevented` se ignora; `Esc` con el modo activo sale del modo con `preventDefault()` y no cierra el formulario; resaltado con dos `div` hermanos de `#lienzo` dentro de `#marco`, `pointer-events: none`; conmutador con `aria-pressed`; región `aria-live="polite"` solo al fijar con clic; panel en texto plano (`textContent`); sin modo activo no se registra ni calcula nada.
- Headless: `api.inspeccionar(x, y)` devuelve la `Inspeccion`, no escribe en la traza, no mueve el puntero ni toca la tabla de scroll; sin bandera de CLI.
- Fuera de v1: texto recortado, bandera de CLI, humo en navegador, perfilado (punto 5), hover en vivo, atajo de teclado, causa `deshabilitado`, condiciones `variables` por caja, edición de UI, afirmar fidelidad con el cliente.
- Sin contenido de Mojang ni rutas personales en código, fixtures, tests ni docs.

## Contratos cerrados (los usan T1-T5)

- **Pila:** cajas de `cajasVisibles(escena)` cuyo rectángulo contiene el punto (`x ≤ px < x+w`, igual en y), incluidas ancestras y no botones; orden `capa` descendente y, a igualdad, la última en recorrido en profundidad primero. Cada entrada, claves en este orden: `id, nombre, tipo, estado, tapadoPor?, caja{x,y,w,h}, capa, recorte?, offset?, size?, texto?, lineas?, bindings, problemas, ignoradas, ref?, archivo?, cadena`. `nombre` = `caja.nodo.nombre`; `offset`/`size` = `nodo.props` crudos, claves omitidas si no existen; `texto` (solo `label`) = `segmentosFormato(props.text)` unidos sin `§`, `lineas` = `caja.lineas.length` (número); `bindings: string[]` = por cada binding `target_property_name ?? binding_name_override ?? binding_name`, descartando los que no tienen ninguno; sin procedencia (cajas sintéticas): `cadena/problemas/ignoradas: []`, `ref`/`archivo` omitidos. Redondeo: números JSON con `Math.round(v*100)/100`.
- **Estado de una caja:** si no es `button` → `no_recibe_clic`; `button` fuera de `escena.botones` → `boton_sin_indice`; el objetivo → `gana`; otro botón válido → `tapado` (+ `tapadoPor` = nombre del objetivo); botón no válido con entrada en `fueraDeVista(escena)` → `fuera_de_vista` + `y_necesario`; resto → `recortado`. «Válido» = su caja recortada por los ancestros contiene el punto.
- **`objetivo`:** `{indice, nombre, id}` sin texto del botón (la escena no lo guarda; el texto se ve en la pila).
- **Aviso animado:** se evalúa sobre todas las cajas de `cajasVisibles(escena)` (un ancestro animado desplaza a los hijos).
- **Pantalla:** la escena no guarda `pantalla` ni se le añade. `inspeccionar(escena, x, y, pantalla?)` con `pantalla = {w, h}`: fuera de `[0,w)×[0,h)` → `fuera_de_pantalla`, `objetivo: null`, `pila: []`; sin `pantalla` nunca hay esa causa. Headless la toma de `escenaActual()` (`p.w`, `p.h`, `headless.mjs:69`); la página, de `espacioUi(ui.preset, ui.escala)` como `renderizarEscena` (`app.js:57`).
- **Origen y cadena:** `archivo` = el del eslabón más derivado (control en línea: el del eslabón que aportó el `controls` del padre); `cadena` = `ref` de los eslabones que lo tienen, de la definición a la base más lejana (`['ns.boton_comprar','ns.boton_base','common.button']`); el cuerpo en línea sin `ref` no entra; `x@ns.x` aparece dos veces. Nodos `noSoportado` (`catalogo.js:102,175,205`) → `{archivo: undefined, cadena: []}` y sus `problemas` salen por `motor`.

## Review Focus

- Clic fuera de la pantalla (x o y negativos o ≥ `pantalla`): `fuera_de_pantalla` en `inspeccionar`, `sin_boton` en `buscarBoton` — Task 3.
- Escena sin `escena.scrolls` (solo existe con algún `yMax > 0`) o sin botones en el punto: no lanza y la pila sigue ordenada — Task 3.
- `@ref` cíclico o roto y control en línea sin `ref`: `problemas` no vacío, cadena vacía/parcial, sin excepción, `origenDeNodo` nunca `undefined` — Task 1.
- Filtración de rutas: ningún valor de `origenes` contiene la ruta del disco ni `tmp` ni empieza por `/` — Task 2.
- Clic que termina un arrastre, `Esc` con modo activo y hover pegado al salir del modo — Task 5.

---

### Task 1: Guardia de bytes y procedencia fuera de banda

**Files:**
- Create: `tests/helpers/escena_serial.mjs`, `tests/fixtures/sim/inspector/escenas_sha.json`
- Modify: `tests/helpers/dorado_scroll_hijo.mjs`, `tests/helpers/dorado_scroll.mjs` (sin tocar `capturar`), `tests/sim_scroll_guardia.test.js`, `R/catalogo.js`, `R/motor.js`
- Test: `tests/sim_catalogo.test.js` (casos nuevos)

**Interfaces:**
- Produces: `serializarEscena(escena) → string` (JSON con claves ordenadas a todos los niveles); `catalogo.js`: `origenDeNodo(nodoResuelto) → {archivo: string|undefined, cadena: string[]}` y `crearCatalogo(documentos, {variablesGlobales, origenes})` con `origenes?: string[]` paralelo; `motor.js`: `procedenciaDe(caja) → {archivo, cadena, ref, problemas, ignoradas}|undefined`.

- [ ] **Step 1: Guardia ANTES de tocar el motor.** `serializarEscena` serializa la escena completa (acíclica; incluye `caja.nodo.props`, `datos`, `meta`, `avisos`, `noSoportados`, `propiedadesIgnoradas`, `scrolls`, `botones`). `dorado_scroll_hijo.mjs` añade a su salida `escenasSha: string[]` = SHA-256 de `serializarEscena(escena)` por página registrada. Test nuevo en `sim_scroll_guardia.test.js`, `escenas completas idénticas`, por cada `ESCENARIOS`: `assert.deepEqual(actual.escenasSha, json[nombre].sha)`; el JSON guarda `{[nombre]: {vanilla: boolean, sha: string[]}}`, y la prueba se omite con aviso si `localizarCliente().disponible !== json[nombre].vanilla` o si `exp_journal` no tiene `WARLAND_EXTERNAL_ROOT` (mismo criterio que la guardia existente).
- [ ] **Step 2: Generar el JSON con el código aún sin cambios** (script de una sola vez, fuera del repo, con y sin `WARLAND_EXTERNAL_ROOT` para llenar `exp_journal`). `npm test` verde. Comprobar que la guardia no es ciega: añadir temporalmente `raiz.props.zz = 1` en el retorno normal de `renderizar` (`motor.js`) y ver que la guardia falla; repetir con `escena.zz = 1` en `construir`; revertir ambos.
- [ ] **Step 3: Commit de la guardia** («Guardia de bytes de escenas completas antes del inspector»).
- [ ] **Step 4: Tests de procedencia que fallan** en `sim_catalogo.test.js`, documentos sintéticos (namespace `ns`; `origenes = ['rp:ui/a.json']`): 
  - `raiz` (type `panel`), `boton_base@ns.raiz`, `boton_comprar@ns.boton_base`; `catalogo.resolver('ns.boton_comprar')` → `origenDeNodo(n)` = `{archivo: 'rp:ui/a.json', cadena: ['ns.boton_comprar','ns.boton_base','ns.raiz']}`.
  - control en línea: `padre` con `controls: [{"hijo@ns.boton_base": {}}]`; el nodo `hijo` → `cadena: ['ns.boton_base','ns.raiz']`, `archivo: 'rp:ui/a.json'`.
  - ciclo `a@ns.b`, `b@ns.a`: `n.problemas.length > 0`; `origenDeNodo(n)` = `{archivo: undefined, cadena: []}`; `@ref` roto igual.
  - sin `origenes`: resuelve igual y `archivo === undefined`.
  - `procedenciaDe(caja)` tras `renderizarRaiz` (con `tests/helpers/escena_scroll.mjs`, `edita` para dos hijos del mismo nombre `x` con una propiedad ignorada distinta cada uno): `ignoradas` por caja son `['p1']` y `['p2']` (no deduplicadas por nombre), `ref` y `problemas` del nodo; un nodo oculto (`visible:false`) → `procedenciaDe` `undefined`; nodo de error/hoja conserva `ref`/`problemas`.
- [ ] **Step 5: Implementar.** `catalogo.js`: añadir `archivo` a la entrada de `defs` (`:31`), a `lista.unshift` (`:~65`, `{ns, def, ref, archivo}`) y como parámetro de `resolverEntrada` (`:193`; el cuerpo en línea usa el `archivo` del eslabón que aportó `controls`, junto a `nsControles`/`origenControles`); `WeakMap` relleno en `resolverEslabones` y en las salidas `noSoportado` (`:102,175,200-205,214`) con `{archivo: undefined, cadena: []}`. `motor.js`: renombrar la `renderizar` interna a `renderizarNodo` y definir `renderizar` envoltorio que registra `procedencia.set(nodoRender, {archivo, cadena, ref, problemas, ignoradas})`; las llamadas recursivas y de fábrica (`:196,207`) pasan por él; `ignoradas` por nodo se calcula en el bucle de `:180-183` y va en un `WeakMap` por `meta` (las salidas de error `:148,:163,:173,:179` salen antes: usar `?? []`). El envoltorio omite el registro cuando `nodoRender.props.visible === false` (`nodoOculto`, `motor.js:134-136`), coherente con la prueba de nodo oculto.
- [ ] **Step 6: `npm test` y con `WARLAND_EXTERNAL_ROOT`.** Esperado: todo verde, `escenas_sha.json` sin cambios.
- [ ] **Step 7: Commit** («Procedencia de nodos fuera de banda en catálogo y motor»).

### Task 2: Transporte del archivo de origen (`origenes`)

**Files:**
- Modify: `R/recursos.mjs`, `R/cliente_vanilla.mjs`, `R/entorno.js`, `W/app.js` (`:252-258`, pasar `origenes: d.origenes`), `tools/simulador/headless.mjs` (`:65-68`), `tests/helpers/dorado_scroll_hijo.mjs`
- Test: `tests/sim_servidor.test.js`, `tests/sim_catalogo.test.js`
- No tocar `servidor.mjs`: ya serializa todo `recursos` salvo `registro` (`:174-175`).

**Interfaces:**
- Consumes: `crearCatalogo(documentos, {variablesGlobales, origenes})` (T1).
- Produces: `cargarRecursosUi(...)` devuelve además `origenes: string[]`; `cargarUiVanilla` devuelve además `nombres: string[]` (entrada del paquete, p. ej. `a.json`); `crearEntornoRender({documentos, origenes?, variablesGlobales, texturas}, metricas)`.

- [ ] **Step 1: Tests que fallan.** En `sim_servidor.test.js`, caso `/api/ui, /rp/ y /vanilla/` (addon `muestra`, `clienteInventado()`): `d.origenes.length === d.documentos.length`; `d.origenes.at(-1) === 'generado'`; incluye `'vanilla:a.json'` y algún `/^muestra:ui\/[^/]+\.json$/`; ninguno contiene `os.tmpdir()` ni `dir` ni empieza por `/`; dos peticiones dan el mismo `d.huella` y la clave nueva no entra en su cálculo (revisar que `recursos.mjs:191` no se edita). En el caso sin cliente, `origenes` solo tiene propios y `generado`.
- [ ] **Step 2: Ver fallar.**
- [ ] **Step 3: Implementar.** `documentosDeRp(addonId, rp, avisos)` devuelve además los orígenes alineados (salta los ilegibles igual que los documentos): `${addonId}:${rel}`; vanilla `vanilla:${nombre}`; combinado `generado`. `entorno.js` pasa `origenes` al catálogo. El hijo de dorados y `headless.mjs` también lo pasan (el SHA de T1 no debe cambiar).
- [ ] **Step 4: `npm test`** (y con `WARLAND_EXTERNAL_ROOT`); verde.
- [ ] **Step 5: Commit** («Transporte de origenes en recursos del simulador»).

### Task 3: `inspeccionar` puro, texto compartido y `buscarBoton` como envoltorio

**Files:**
- Create: `R/inspector.js`, `R/inspeccion_texto.js`, `tests/helpers/escena_inspector.mjs`, `tests/sim_inspector.test.js`
- Modify: `tools/simulador/headless.mjs` (borrar `interseccion`, `contiene`, `fueraDeVista`, `buscarBoton` locales; importarlos)

**Interfaces:**
- Consumes: `procedenciaDe` (T1); `cajasVisibles` (`motor.js`); `datosDeScroll`, `descendientesSinScroll` (`layout.js`).
- Produces (`inspector.js`): `inspeccionar(escena, x, y, pantalla?) → Inspeccion` (forma de spec §2 y «Contratos cerrados»); `buscarBoton(escena, x, y) → {destino: number|null, causa}`; `fueraDeVista(escena) → {indice, y_necesario}[]` (misma salida que hoy); `recorteDeAncestros(escena) → Map<caja, rect|null|undefined>`. (`inspeccion_texto.js`): `formatearInspeccion(inspeccion) → string` (formato del mockup de spec §8, sin `node:*`).

- [ ] **Step 1: Helper y tests que fallan.** `escena_inspector.mjs` exporta `escenaSintetica(cajas, botones, extra)` que construye a mano la escena mínima `{raiz, botones, scrolls?, avisos: []}` con cajas `{id, nombre, tipo, x, y, w, h, capa, recorta, visible, nodo:{nombre,tipo,props,hijos:[],meta:{}}, hijos, datos:{}}`. En `sim_inspector.test.js`:
  - **Escena real** (`escenaDe` de `escena_scroll.mjs`: `archivo:'scroll_form.json'`, `ref:'scroll_form.lista'`, `form` con 13 botones, el último «Cerrar», `pantalla:{w:400,h:300}`; scroll con vista `{x:15,y:53,w:60,h:40}`, `yMax 80`; botón i en `(15, 53+10i, 60, 10)`, «Cerrar» (índice 12) en `(15,100,60,10)`), `pantalla = {w:400,h:300}`:
    - `(45,58)` → `causa:'ok'`, `objetivo.indice 0`; el botón `boton_0` de la pila `gana`, con `recorte` `{x:15,y:53,w:60,h:40}`.
    - `(45,98)` → `causa:'fuera_del_recorte'`, `objetivo:null`; `boton_4` `fuera_de_vista` con `y_necesario 10`.
    - `(45,105)` → `ok`, `objetivo.indice 12`; botones de la pila (`tipo==='button'`) en orden `['boton_12','boton_5']` con estados `['gana','fuera_de_vista']` y `boton_5.y_necesario 20` (botón válido + botón recortado).
    - `(1,1)` → `sin_boton`, la pila es solo `lista` (panel) y su estado `no_recibe_clic`.
    - `(-1,0)`, `(400,10)`, `(10,300)` → `fuera_de_pantalla`, `objetivo:null`, `pila:[]`; `buscarBoton` en los tres → `{destino:null, causa:'sin_boton'}`; `inspeccionar` sin `pantalla` en `(-1,0)` no devuelve `fuera_de_pantalla`.
  - **Sintéticas:** dos botones solapados `A` (capa 1) y `B` (capa 2) en el mismo rectángulo → `B gana`, `A tapado` con `tapadoPor:'B'`; a igualdad de capa gana el último de `botones`; recortes anidados (dos cajas `recorta` con recortes `{0,0,50,50}` y `{25,25,50,50}`) → `recorte` del hijo `{x:25,y:25,w:25,h:25}`; intersección vacía → `recorte: null` (clave presente); sin recorte → clave ausente; `button` fuera de `escena.botones` → `boton_sin_indice`; escena sin `scrolls` ni `botones` en el punto → no lanza; caja con `datos:{anims:[...]}` → `avisos` = `['posición animada: aproximado']`, sin ella `[]`.
  - **Determinismo:** `JSON.stringify(inspeccionar(...))` igual en dos llamadas; no contiene `undefined`; `caja.x` con 3 decimales de entrada sale redondeado a 2; ninguna cadena contiene `/`-ruta absoluta.
  - **Etiqueta:** `formatearInspeccion` incluye `'Pulsable: sí → botón 12'` en `(45,105)` y las líneas `archivo`, `cadena`, `Pila (arriba → abajo)`; es determinista.
- [ ] **Step 2: Ver fallar** (`npm test`: módulos inexistentes).
- [ ] **Step 3: Implementar `inspector.js`** con las firmas anteriores, moviendo (no copiando) `interseccion`, `contiene`, la regla de `buscarBoton` y `fueraDeVista` de `headless.mjs`; `buscarBoton` = envoltorio de `inspeccionar` sin `pantalla` (`causa` con `fuera_de_pantalla` → `sin_boton`). Implementar `inspeccion_texto.js` (texto plano, mismo para headless y panel).
- [ ] **Step 4: `npm test`.** Esperado: `sim_scroll_headless` (a)-(h), la guardia de T1 y `sim_studio_vistas` verdes.
- [ ] **Step 5: Commit** («Inspector puro compartido; buscarBoton lo usa»).

### Task 4: Paso `api.inspeccionar` en headless

**Files:**
- Modify: `tools/simulador/headless.mjs`
- Test: `tests/sim_inspector_headless.test.js` (copia el helper `hijo` de `sim_scroll_headless.test.js` y lo extiende para devolver también `traza.dibujos.length` y `traza.formularios.length`)

**Interfaces:**
- Consumes: `inspeccionar`, `formatearInspeccion` (T3), `origenes` (T2).
- Produces: `api.inspeccionar(x, y) → Inspeccion` (síncrono, usa `escenaActual()` y `{w: p.w, h: p.h}`); `api.inspeccionTexto(x, y) → string`.

- [ ] **Step 1: Tests que fallan** (escenario `lista_larga` en `tests/fixtures/sim/scroll/escenarios`, `dir`, como `sim_scroll_headless`; `pc-1080p` = 640×360 y el formulario queda centrado, así que NO se usan coordenadas absolutas: `PRE` da `v = {x:335, y:233, w:60, h:40}`; botón i en `v.y+10i`, «Cerrar» (índice 12) en `v.y+47..57`). Todo lo siguiente se verificó ejecutando `api.clic` real sobre ese escenario:
  - Rejilla: `x ∈ v.x + {1,30,59}`, `y ∈ v.y + {1,39,45,52,58,150}` → resultados de `api.clic` esperados por `y` (iguales para los tres `x`): `+1 → {0,'ok'}`, `+39 → {3,'ok'}`, `+45 → {null,'fuera_del_recorte'}`, `+52 → {12,'ok'}`, `+58 → {null,'fuera_del_recorte'}`, `+150 → {null,'sin_boton'}`. Para cada punto: `const i = api.inspeccionar(x,y); const c = await api.clic(x,y); await api.formulario();` y `assert.equal(i.objetivo?.indice ?? null, c.destino)`, `assert.equal(i.causa, c.causa)`.
  - Sin efectos (este orden): `await api.rueda(5)` primero (sin `{x,y}` fija el puntero en el centro del scroll); `assert.equal(api.desplazamiento()[0].y, 80)`; `await api.clic(1,1)`; `api.inspeccionar(v.x+30, v.y+52)`; `assert.equal(api.desplazamiento()[0].y, 80)` ANTES de `tecla`; `(await api.tecla('Home'))` devuelve `x:1, y:1` (puntero sin mover; tras `Home`, `y === 0`). El número de `dibujos` y `formularios` de la traza es igual con y sin la llamada (dos ejecuciones).
  - Procedencia: los `archivo` presentes cumplen `/^(scrollfix:ui\/[^/]+\.json|vanilla:[^/\\]+|generado)$/`, ninguno empieza por `/`; `i.pila` de `(v.x+30, v.y+52)` incluye cajas de `scrollfix`.
  - `inspeccionTexto(v.x+30, v.y+52)` contiene `'Pulsable: sí → botón 12'`.
- [ ] **Step 2: Ver fallar.**
- [ ] **Step 3: Implementar** los dos pasos; no escriben en la traza ni en `puntero`.
- [ ] **Step 4: `npm test`** (y con `WARLAND_EXTERNAL_ROOT`); verde.
- [ ] **Step 5: Commit** («Paso inspeccionar en headless»).

### Task 5: Modo inspector en la página y documentación

**Files:**
- Create: `W/inspector_pagina.js`, `tests/sim_inspector_pagina.test.js`, `tests/sim_inspector_navegador.test.js`
- Modify: `W/index.html` (en `#barra`: `<button id="inspeccionar" type="button" aria-pressed="false">Inspeccionar</button>`; tras `#marco`: `<div id="panel_inspector" hidden></div>` y `<div id="anuncio_inspector" aria-live="polite" class="..."></div>` visualmente oculto), `W/app.js`, `W/studio.css`, `tools/simulador/README.md`, `tools/simulador/DIFERENCIAS.md`
- No tocar `docs/PENDIENTES.md` (lo actualiza quien coordina) ni `studio.js`.

**Interfaces:**
- Consumes: `inspeccionar`, `formatearInspeccion` (T3), `espacioUi`.
- Produces: `enlazarInspector({lienzo, marco, ventana, boton, panel, anuncio, escena, escalaGui, factor, pantalla, activo}) → {conmutar(), encendido(), apagar(), recolocar(), desenlazar()}`; `escena`, `escalaGui`, `factor`, `pantalla` y `activo` son funciones (getters) como en `enlazarEntrada`; `ventana` = `window`. Los dos `div` de resaltado (caja y recorte) los crea el módulo con `createElement` y los añade a `marco`.

- [ ] **Step 1: Tests que fallan** (mock de DOM propio con `preventDefault()` que fija `defaultPrevented = true` y `stopPropagation`; `enlazarEntrada` real registrado ANTES que `enlazarInspector`, como en `app.js`):
  - Modo apagado: `lienzo` y `ventana` no tienen listeners del inspector (el botón sí tiene uno de `click`).
  - `conmutar()`: `boton.getAttribute('aria-pressed')` pasa `'false'` → `'true'` → `'false'`.
  - Encendido: `click`, `pointerover` y `pointerout` emitidos sobre un hijo `[data-indice]` no llegan al listener burbuja (`alPulsar` y hover no se llaman); `wheel` y `pointerdown/move/up` siguen llegando y la rueda sigue moviendo la tabla (`+16` por `deltaY 100`).
  - Con `getBoundingClientRect() = {left:0, top:0}`, `escalaGui 3`, `factor 0.5` (k = 1,5), un clic con `clientX 67.5`, `clientY 87` (px UI `(45,58)`) sobre la escena real de T3 fija la inspección: `panel.textContent` contiene `'Pulsable: sí → botón 0'`, `anuncio.textContent` no está vacío, el `div` de caja queda en `left = 22.5px` (`15·1,5`) y ambos `div` tienen `pointer-events: none`.
  - Sin clic nuevo, mover o repintar no escribe en `anuncio`; `recolocar()` reposiciona el resaltado tras cambiar `escalaGui` a 4.
  - Clic que termina un arrastre (`defaultPrevented` ya `true`): no cambia `panel` ni `anuncio`.
  - `Esc` (`ventana` captura) con modo activo: el evento sale con `defaultPrevented === true`, `encendido() === false`, resaltado oculto; con modo apagado el listener no existe (el `Esc` de `studio.js` actúa como hoy).
  - Con `activo()` devolviendo `false` (otra vista) `Esc` no se intercepta y el modo se apaga.
  - Al apagar: se despacha `pointerout` (sin `relatedTarget`) sobre cada `[data-indice]` del lienzo, para que `pintar` devuelva sus estados a `default` (con `pointerout` frenado y `pointerup → hover` el botón quedaba pegado).
  - **Humo en navegador** (`sim_inspector_navegador.test.js`, mismo patrón que `sim_scroll_navegador.test.js`: Brave flatpak o Chromium sin interfaz, perfil temporal, CDP, escenario `lista_larga` con `--escenarios tests/fixtures/sim/scroll/escenarios`, omitido con aviso sin navegador): sin modo, el clic real sobre la fila 0 deja el cuerpo en `pulsado: 0`; con `#inspeccionar` pulsado, el clic sobre la fila 1 NO cambia el cuerpo (sigue `pulsado: 0`), `#panel_inspector` contiene `boton_1` y `Pulsable: sí → botón 1`, y `aria-pressed` es `'true'`.
- [ ] **Step 2: Ver fallar.**
- [ ] **Step 3: Implementar** `inspector_pagina.js` (frenar con `stopPropagation()` en captura sobre `lienzo`; la caja se localiza con `inspeccionar(escena(), x, y, pantalla())` usando la conversión `(clientX − rect.left)/(escalaGui()·factor())` de `entrada_pagina.js:34-37`; el texto lo da `formatearInspeccion`, sin construir líneas aparte) y cablearlo en `app.js` justo después de `enlazarEntrada`, con `pantalla: () => { const p = espacioUi(ui.preset, ui.escala); return {w: p.w, h: p.h}; }`; llamar `recolocar()` desde `refrescar()` y `apagar()` en `studio:visibilidad` inactiva y en el cambio de `#modo`. Estilos en `studio.css` con variables existentes. Sin `innerHTML`/`cssText`/`node:*`.
- [ ] **Step 4: Documentar:** sección «Inspector» en `README.md` (qué muestra, cómo se activa, `api.inspeccionar` en headless); en `DIFERENCIAS.md` que el inspector explica el modelo del simulador y no al juego, predice el clic de la página, «tapado» solo por otro botón, posición animada aproximada y condiciones ya resueltas.
- [ ] **Step 5: `npm test`** (y con `WARLAND_EXTERNAL_ROOT`); verde, incluidas `sim_studio_vistas` y la guardia de T1.
- [ ] **Step 6: Commit** («Modo inspector en la página y documentación»).

## Self-review

- Cobertura: §2, §5-6 → T3; §3 → T1; §4 → T2; §9 → T4; §8, §12 → T5; §10-11 repartidos (guardia en T1, `sim_servidor` en T2, guardia de `web/` en T5).
- Tipos: `Inspeccion`, `procedenciaDe`, `origenDeNodo`, `inspeccionar(escena,x,y,pantalla?)`, `fueraDeVista`, `formatearInspeccion` y `enlazarInspector` se nombran igual donde se producen y consumen.
- Comprobado: `sim_servidor`/`sim_lanzador` solo afirman `Array.isArray(documentos)` sobre `/api/ui` (la clave nueva no rompe formas); los números de T3 salen de ejecutar `escenaDe` sobre `scroll_form.lista`.

## Decisiones

- Función compartida única `render/inspector.js`; `buscarBoton` es envoltorio fino (T3).
- Texto único en `render/inspeccion_texto.js`, usado por headless y por el panel (T3, T5).
- Procedencia en dos `WeakMap` (catálogo y motor), sin bandera ni segunda escena (T1).
- Guardia de bytes con SHA de escena completa, generada antes de cambiar el motor y comprobada no ciega (T1).
- `origenes` paralelo a `documentos` en `/api/ui`: `<addonId>:<ruta>`, `vanilla:<entrada>`, `generado`; fuera de `huella` (T2).
- `causa` global como hoy más `fuera_de_pantalla`, que requiere `pantalla` explícita (T3).
- Pila, estados y precedencias cerrados en «Contratos cerrados» (T3).
- Recorte y `fueraDeVista` se mueven de headless a `inspector.js` (T3).
- v1 inspecciona layout estático con aviso de posición animada, sin `estados` (T3).
- Headless: `api.inspeccionar` sin efectos en traza/puntero/tabla; sin bandera de CLI (T4).
- Página: solo clic, captura de `click`/`pointerover`/`pointerout`, `Esc` con `preventDefault`, `pointerout` sintético al apagar para no dejar hover pegado (T5).
- `docs/PENDIENTES.md` no forma parte del plan: lo actualiza quien coordina.
