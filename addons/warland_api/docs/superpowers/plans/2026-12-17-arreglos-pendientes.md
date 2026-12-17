# Arreglos de PENDIENTES del simulador Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cerrar SIMC-N1, N2, N3, N4, N5, N6, N8 y SIMC-22 del inventario (rutas filtradas a la página, contador de avisos inflado, textos de avisos, pestaña Animaciones) en una ronda corta.

**Architecture:** Cuatro tareas agrupadas por archivo para no tocar nada dos veces: servidor, lanzador y limpiador de rutas; el aviso `marca` del panel; textos isomórficos de avisos; y un solo pase por la pestaña Animaciones. Cada tarea empieza con una prueba que falla.

**Tech Stack:** Node (`node:test`; el proyecto compila con `tsc` a `.test/` y las pruebas corren desde ahí), JS isomórfico en `tools/simulador/web/`, DOM simulado en `tests/sim_studio_vistas.test.js`.

**Spec:** este plan (arreglos de PENDIENTES.md, decididos por el usuario 2026-12-17)

## Decisiones

- Alcance exacto: SIMC-N1, SIMC-22, SIMC-N2, SIMC-N3 (Molang, selector Criatura), SIMC-N4, SIMC-N5, SIMC-N6, SIMC-N8. En este orden.
- Fuera de alcance: SIMC-N7 (progreso/cancelación, proyecto 5), DOC-1 (docs de Codex), OTR-2 (aviso a Codex), el crecimiento sin límite de `sim.log`/`sim.marcas` en segundo plano (`app.js`) y el resto del inventario.
- Supuestos: etiqueta humana visible; la clave técnica (`golpe_ticks`...) se queda visible, pequeña y secundaria, porque docs y escenarios la usan. Sección plegable con `<details>`, cerrada por defecto para no enterrar Propiedades iniciales.
- Aviso de sonido sin archivo: un solo texto para vista previa y exportación, para que se deduplique.
- Sin criatura cargada: solo se desactivan botones y se muestra `(ninguna)` mientras no haya ninguna; no se cambia el modelo para «vaciar» una criatura ya cargada (un fallo de carga conserva la anterior, y está bien).
- `docs/PENDIENTES.md` y los otros dos docs sin seguimiento no se tocan ni se commitean.
- **Cambios tras la segunda opinión (verificados contra el código):** (1) comandos de prueba siempre recompilan, porque se ejecuta `.test/`; (2) T1 incluye `lanzador.mjs`, el limpiador `sin_rutas.mjs` (segmentos no ASCII y `/var/home`) y el duplicado de `render/recursos.mjs`, con pruebas que usan un home falso y no `os.tmpdir()`; SIMC-22 espera la señal real y no que el servidor responda, porque el CLI escucha antes de lanzar `xdg-open`; (3) la causa de SIMC-N2 está confirmada: `'marca'` falta en `TIPOS_CONOCIDOS` de `panel.js`, cada marca de temporizador (una por segundo del coordinador) se vuelve aviso con tick y orden únicos; se descartan los cambios en `studio.js`/`studio_modelo.js` y la prueba tautológica del contador; (4) T3 con nombres, líneas y archivos reales, y prueba de las dos ramas de `evaluar`; (5) T4 reescrita contra el DOM simulado real (`tagName`, `buscar(predicado)`, `textContent` plano, un único import por prueba) y sin `nowrap` forzado.

## Global Constraints

- Prohibido `innerHTML`, `outerHTML`, `insertAdjacentHTML` y `cssText`; usar el ayudante `el(...)` existente.
- Se conservan todos los ids existentes (`anim_*`, `studio_avisos_total`, etc.).
- `web/*.js` siguen isomórficos: sin imports `node:` ni `.mjs` (lo vigilan las pruebas).
- Sin dependencias nuevas.
- Texto de interfaz en español.
- Ninguna ruta absoluta ni personal en respuestas, docs o fixtures (las pruebas construyen el home falso en tiempo de ejecución).
- Nunca copiar material de Mojang al repo.
- No tocar otros addons ni los tres docs sin seguimiento.
- `npm test` completo debe pasar sin y con `WARLAND_EXTERNAL_ROOT` (aprox. 17 vs 1 omitidas).
- Commits por ruta (`git commit <archivos> -m ...`), nunca `git add -A`.
- Cada paso de prueba enfocada recompila antes, con la misma secuencia que `npm test`: `npx tsc && npx tsc -p tsconfig.test.json && node --test .test/tests/<archivo>.test.js`. En adelante se escribe `PRUEBA <archivos>`.
- Comprobación visual manual (solo tareas que cambian la página): Brave flatpak headless, perfil temporal, simulador propio en un puerto libre (receta en `tools/simulador/README.md`, punto 7).

## Review Focus

- Una ruta del home con tildes o `ñ` y vía `/var/home` (el home real es un enlace): no debe quedar el nombre de usuario en ningún mensaje.
- Mensaje de error con `file://` y rutas entre comillas (`ENOENT ... '/ruta'`): sin ruta ni usuario.
- Una ejecución larga de ticks con el intervalo del coordinador no hace crecer los avisos.
- Sin criatura: botones desactivados y todas las secciones vacías con una línea de estado (`<li>` en las `<ul>`).
- Error de exportación seguido de cambio de escenario: desaparece; tras `Cerrar` no queda hueco.
- Nota fuera de alcance: `sim.log` y `sim.marcas` crecen sin límite en segundo plano.

## Verificación de punteros del triaje

Confirmados: `servidor.mjs` devuelve `e.message` crudo en `/api/router`, `/api/ui` y el 500 genérico; `animacion/servicio.mjs` ya sanitiza; `lanzador.mjs` llama a `sinRutas` sin `{generico: true}` (líneas 84, 171, 186, 197, 200) y deja `aTexto(e)` sin limpiar en las líneas 126 y 179; `sin_rutas.mjs` usa `SEG = '[\\w.@+-]+'` (se corta en tildes y `ñ`) y no cubre el home real detrás de `/var/home`; `render/recursos.mjs:132` tiene un `sinRutas` propio y más pobre. Matiz: `studio.js` ya deduplica, así que la causa de N2 no estaba en los archivos del triaje sino en `panel.js`.

---

### Task 1: Rutas fuera de los errores del servidor y prueba determinista (SIMC-N1, SIMC-22)

**Files:**
- Modify: `tools/simulador/sin_rutas.mjs`, `tools/simulador/servidor.mjs`, `tools/simulador/lanzador.mjs`, `tools/simulador/render/recursos.mjs`
- Test: `tests/sim_sin_rutas.test.js`, `tests/sim_servidor.test.js`, la prueba del lanzador que ya exista (grep `lanzador` en `tests/`)

**Interfaces:**
- Produces: `sinRutas(mensaje, {generico})` redacta también el home real resuelto (`fs.realpathSync(os.homedir())`) y segmentos con letras Unicode (`SEG = '[\\p{L}\\p{N}_.@+-]+'` con bandera `u`). `servidor.mjs` y `lanzador.mjs` pasan todo error enviado a la página por `sinRutas(..., {generico: true})`. `render/recursos.mjs` importa el limpiador compartido y borra su copia (si su salida esperada en las pruebas existentes cambia, ajustar esas aserciones; si no es trivial, dejarlo y anotarlo en el commit).

- [ ] **Step 1: Pruebas que fallan.** En `sim_sin_rutas.test.js`, con `process.env.HOME` apuntando a un home falso construido en tiempo de ejecución (`<tmp>/home/<usuario falso con ñ>`; restaurar `HOME` en `finally`) y, si el módulo cachea `os.homedir()`, importar con `?caso=N`:
  - `sinRutas('ENOENT \'<home>/Diseño/a.json\'', {generico: true})` no contiene el usuario falso ni `Diseño`.
  - `sinRutas('falla en file://<home>/x/y.mjs:3')` es `falla en <archivo>`.
  - Una ruta bajo el home vía enlace simbólico (`<tmp>/enlace -> <home>`) también queda sin usuario.
  En `sim_servidor.test.js`: `/api/ui` y `/api/router` con un RP/raíz cuyo `server_form.json` falta dentro de ese home falso (override que apunta a `<home falso>/...`): estado 500 y `error` sin el usuario falso, sin `file://` y sin ninguna ruta absoluta (`assert.doesNotMatch(error, /(^|[\s'"(])\/[\w.-]+\/[\w.-]+/)`); más el 500 de texto plano genérico si existe forma de provocarlo. Si el error real de `server_form.json` ausente no sale con ese fixture, ajustarlo hasta reproducirlo antes de seguir. En la prueba del lanzador: un error del hijo con ruta del home falso llega sin ruta, y `aTexto(e)` de la línea 126 también.
- [ ] **Step 2:** PRUEBA `sim_sin_rutas sim_servidor` y la del lanzador. Expected: FAIL (el usuario falso aparece).
- [ ] **Step 3: Implementar** los cambios de la sección Interfaces; en `servidor.mjs` un `const limpio = (e) => sinRutas(e && e.message ? e.message : String(e), {generico: true})` usado en los tres `catch` (el texto plano conserva `Error interno: `); en `lanzador.mjs` pasar `{generico: true}` en `limpio` y envolver `aTexto(e)` de las líneas 126 y 179.
- [ ] **Step 4:** PRUEBA `sim_sin_rutas sim_servidor sim_catalogo_escenarios` y las del lanzador y `recursos`. Expected: PASS (incluida la prueba existente de `/api/router ... error claro`).
- [ ] **Step 5 (SIMC-22): `lanzarCli` determinista** (`sim_servidor.test.js`, ~líneas 505-530). Función local `esperar(condicion, {limiteMs = 30000, pasoMs = 50})` con sondeo por condición. Caso positivo: esperar a que exista la marca. Caso negativo (`--no-abrir`): como el servidor escucha antes de lanzar `xdg-open` (`cli.mjs` ~116-124, desacoplado y asíncrono), no sirve esperar al servidor; esperar la señal real: lanzar además un segundo CLI sin `--no-abrir` en la misma prueba como control (su marca aparece, y entonces se comprueba que la del primero no existe) o, más simple, sondear hasta que el hijo termine tras `SIGINT` y comprobar que la marca nunca apareció. Antes de `hijo.once('exit', r)`, guardar `if (hijo.exitCode === null && hijo.signalCode === null)`.
- [ ] **Step 6:** ejecutar PRUEBA `sim_servidor` 5 veces seguidas y una más con carga en paralelo. Expected: PASS las 6.
- [ ] **Step 7: Commit** de los archivos tocados por ruta; mensaje «Errores del simulador sin rutas (servidor, lanzador y limpiador con tildes y home real) y prueba del CLI por condición (SIMC-N1, SIMC-22)»; trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 2: Las marcas del temporizador no son avisos (SIMC-N2)

**Files:**
- Modify: `tools/simulador/web/panel.js`
- Test: `tests/sim_studio_revision.test.js`

**Interfaces:**
- Produces: `TIPOS_CONOCIDOS` incluye `'marca'`, de modo que `clasificarAviso({tipo: 'marca', ...})` devuelve `undefined`.

Causa raíz (confirmada): el coordinador registra un intervalo cada 20 ticks; en el simulador cada disparo llama a `sim.registrar('marca', ...)` (`mc/marcas.js`); como `'marca'` no está en `TIPOS_CONOCIDOS`, cada marca se vuelve un aviso `[tick] marca: {json con tick y orden}` único; `app.js` sigue avanzando ticks con Menús en segundo plano y `studio.js` cuenta los `<li>` nuevos (21 → 49). `sim_script_marcas.test.js` exige que `sim.log` conserve las marcas, así que el arreglo es solo de clasificación.

- [ ] **Step 1: Pruebas que fallan** en `sim_studio_revision.test.js` (donde ya se prueba `clasificarAviso`):

```js
test('clasificarAviso: una entrada marca no es un aviso', () => {
  assert.equal(clasificarAviso({tick: 100, tipo: 'marca', marca: {tick: 100, orden: 17, tipo: 'temporizador', accion: 'ejecutar', handle: 1}}), undefined);
});
test('modeloPanel: 60 ticks con el intervalo del coordinador no generan avisos', () => {
  // log con una entrada marca por cada 20 ticks (tick 20, 40, 60...) → modeloPanel({log, ...}).avisos deepEqual []
});
```

Si hay forma ligera de usar el simulador real con `system.runInterval(…, 20)` y `avanzar(200)` (ver `sim_script_marcas.test.js` para el montaje), usarla en la segunda prueba y comprobar `modeloPanel({log: sim.log}).avisos` vacío.
- [ ] **Step 2:** PRUEBA `sim_studio_revision`. Expected: FAIL.
- [ ] **Step 3: Implementar**: añadir `'marca'` al conjunto en `panel.js`.
- [ ] **Step 4:** PRUEBA `sim_studio_revision sim_script_marcas sim_studio_catalogo`. Expected: PASS.
- [ ] **Step 5: Revisión visual**: simulador en Brave, 30 s con la pestaña Animaciones activa; el contador de Avisos no crece.
- [ ] **Step 6: Commit** `panel.js` y `sim_studio_revision.test.js` por ruta; mensaje «Las marcas del temporizador ya no cuentan como avisos (SIMC-N2)».

---

### Task 3: Textos de avisos Molang y sonido (SIMC-N3 Molang, SIMC-N6)

**Files:**
- Modify: `tools/simulador/animacion/molang.js`, `tools/simulador/animacion/linea_tiempo.js`, `tools/simulador/animacion/mezcla_audio.mjs`, `tools/simulador/DIFERENCIAS.md`
- Test: `tests/sim_anim_molang.test.js`, `tests/sim_anim_linea_tiempo.test.js` (~líneas 150-159, hoy solo busca `'c'`), `tests/sim_video_ffmpeg.test.js`

**Interfaces:**
- Produces: `recortar(texto: string, max = 80): string` privado en `molang.js` (añade `…` solo si recorta), usado en `compilarMolang` (~343) y en las dos ramas de `evaluar` (~360 y ~363). `avisoSonidoSinArchivo(id: string): string` exportado desde `linea_tiempo.js` con el texto `sonido '<id>': sin archivo en el paquete, se omite del audio`; `linea_tiempo.js` lo usa en `sonido()` (~214) y `mezcla_audio.mjs` en `eventosSonidoDe` para el caso `sin archivo` (`video.mjs` ya importa de `linea_tiempo.js`, no hay problema de importación).

- [ ] **Step 1: Pruebas que fallan.** En `sim_anim_molang.test.js`, usando el informe con `.aviso(texto)` como en las pruebas vecinas (`compilarMolang(texto, avisos)`, `evaluar(expr, ctx)`):

```js
test('compilarMolang: el aviso de sintaxis rota recorta a 80 caracteres y termina en …', ...);   // texto largo roto
test('compilarMolang: un texto roto corto no lleva …', ...);
test('evaluar: resultado no finito y error de evaluación recortan con … si la expresión pasa de 80', ...); // las dos ramas
```

En `sim_anim_linea_tiempo.test.js`: un sonido sin definir da `avisoSonidoSinArchivo('c')`. En `sim_video_ffmpeg.test.js`: `eventosSonidoDe` con `archivo` vacío da el mismo texto; y `assert.equal(textoPrevia, textoExportacion)` para el mismo id.
- [ ] **Step 2:** PRUEBA `sim_anim_molang sim_anim_linea_tiempo sim_video_ffmpeg`. Expected: FAIL.
- [ ] **Step 3: Implementar** lo de Interfaces. Actualizar las aserciones literales antiguas (grep `se reproduce sin duración` y `sin archivo, se omite`) y el párrafo de `DIFERENCIAS.md` (~línea 481; y la 254 si cita el aviso antiguo) con el texto nuevo. El motivo `archivo ilegible` conserva su texto.
- [ ] **Step 4:** PRUEBA de los tres archivos más `sim_video_generar`. Expected: PASS.
- [ ] **Step 5: Commit** de 7 archivos por ruta (3 fuentes, `DIFERENCIAS.md` y 3 pruebas, más cualquier otra cuya aserción literal cambie); mensaje «Avisos Molang con … y un solo texto para sonido sin archivo (SIMC-N3, SIMC-N6)». Sin comprobación visual.

---

### Task 4: Pasada por la pestaña Animaciones (SIMC-N4, N5, N3 selector, N8)

**Files:**
- Modify: `tools/simulador/web/animaciones.js`, `tools/simulador/web/studio_animaciones.css`, `tools/simulador/animacion/supuestos.js`
- Test: `tests/sim_studio_vistas.test.js`; la prueba de supuestos que exista (grep `SUPUESTOS_POR_DEFECTO`)

**Interfaces:**
- Produces: cada una de las 13 claves de `DEFINICIONES` en `supuestos.js` (incluida `consultas`) gana `etiqueta: string` y `supuestos()` la devuelve. Textos: `golpe_ticks` «Duración del golpe (ticks)»; `latencia_propiedades_ms` «Retraso de propiedades (ms)»; `latencia_eventos_ms` «Retraso de eventos (ms)»; `fps` «Fotogramas por segundo»; `reinicio_anim_time_en_estado` «Reiniciar el tiempo de animación al cambiar de estado»; `blend` «Mezcla entre animaciones»; `ground_speed` «Velocidad en el suelo»; `camara_rotacion` «Rotación de la cámara»; `camara_distancia` «Distancia de la cámara»; `semilla_random` «Semilla aleatoria»; `umbral_alfa` «Umbral de transparencia»; `consultas` «Consultas Molang fijadas»; `camara_mano` «Cámara en primera persona (mano)».
- Con `control.criatura() === undefined` (ninguna cargada todavía).

`sim_studio_vistas.test.js` monta el módulo una sola vez dentro de una prueba larga (`import` en la línea ~120) y `iniciar()` es asíncrono: las pruebas nuevas son aserciones dentro de ese flujo, antes y después de resolver `resolverLista` y de cargar la criatura, no tests con reimportación (el módulo tiene estado singleton). El DOM simulado usa `tagName`, `buscar(predicado)`, `hijos` y `textContent` plano (no concatena hijos): buscar el nodo concreto y leer su `textContent`.

- [ ] **Step 1: Aserciones que fallan** (en el flujo existente):
  - Antes de elegir criatura (tras resolver la lista): `$('anim_jugar').disabled`, `$('anim_golpe').disabled` y `$('anim_limpiar').disabled` son `true`; `$('anim_animacion').hijos[0].textContent === '(ninguna)'`; `$('anim_avisos')`, `$('anim_desfases')` y `$('anim_aplicados')` tienen un `<li>` de estado; `$('anim_supuestos')`, `$('anim_propiedades')` y `$('anim_marcas')` tienen un `<p>` con `class` `nota`, p. ej. `Elige una criatura para ver los supuestos`.
  - Tras cargar la criatura: los tres botones se activan (salvo `seleccionPendiente`, ver Step 3).
  - Supuestos: `$('anim_supuestos_detalles').tagName === 'details'`, sin atributo `open`; una fila contiene un `label` con `Duración del golpe (ticks)` y un `small` con `textContent === 'golpe_ticks'`.
  - Leyenda: el nodo `.etiqueta` contiene `cámara` y `animación`, no `camara`/`animacion`; el `title` de una marca de cámara dice `cámara`.
  - Selector: cada `option` de `anim_criatura` tiene `title` con el id completo y el `select` también (se actualiza al elegir).
  - N8: error de exportación (409): `$('anim_exportado').hijos[0].textContent` sigue siendo `Ya hay otra ejecución en curso` (el texto del error queda como primer hijo; `Cerrar` va después en el mismo contenedor) y existe `#anim_exportado_cerrar`; al pulsarlo `hijos` es `[]`. Nueva: error de exportación y luego cambio de escenario deja `anim_exportado` vacío. «Generando vídeo…» y el resultado llaman a `scrollIntoView` (el nodo simulado cuenta las llamadas; si no existe el método en `Nodo`, añadirlo al fake).
  - Actualizar las aserciones que N5 cambia (líneas ~213-221): la búsqueda de `blend` y `fps` por `label.textContent.startsWith(...)` pasa a buscar por la `small` de clave o por la etiqueta humana, y la lectura de `mezcla.hijos` (`['lineal']`) se ajusta a la nueva estructura.
- [ ] **Step 2:** PRUEBA `sim_studio_vistas`. Expected: FAIL en lo nuevo.
- [ ] **Step 3: Implementar N4**: `actualizarSinCriatura()` en `animaciones.js` desactiva `ui.jugar`, `ui.golpe`, `ui.limpiar` si `control.criatura()` es `undefined` o `seleccionPendiente`, y se llama donde ya se llama `actualizarExportar`, tras `elegirCriatura` y en `pausar()`/`reproducir()` (que reactivan `ui.jugar`). `ui.animacion` nace con la opción `(ninguna)`. `llenarLista` ya pone `(sin avisos)`; las `<ul>` vacías (`ui.avisos`, `ui.desfases`, `ui.aplicados`) llevan un `<li>` de estado y los `div` (`ui.supuestos`, `ui.propiedades`, `ui.marcas`) un `<p class="nota">`. Sin cambios en `animaciones_modelo.js`.
- [ ] **Step 4: Implementar N5**: el título «Supuestos» pasa a `<details id="anim_supuestos_detalles">` (cerrado) con `<summary>Supuestos</summary>` y dentro el `div#anim_supuestos`; cada fila: `label` con la etiqueta humana (`s.etiqueta` + ` *` si cambió) y `<small class="clave">` con la clave técnica (CSS: `color: var(--atenuado); font-size: 11px; font-family: var(--mono)`); el `title` conserva descripción y fuente. Mapa de presentación `{camara: 'cámara', animacion: 'animación'}` aplicado a la leyenda (línea ~191) y al `title` de cada marca (línea ~180); `COLORES` no cambia de claves.
- [ ] **Step 5: Implementar N3 selector**: `title` con el id completo en cada `option` y en el `select` (se actualiza al cambiar). Sin CSS de `text-overflow`.
- [ ] **Step 6: Implementar N8**: `scrollIntoView?.({block: 'nearest'})` sobre `ui.exportado` al pintar «Generando vídeo…» y el resultado/error; el error añade `Cerrar` (extraer una función `botonCerrar()` compartida con el éxito) dejando el texto del error como primer hijo. CSS: `#anim_exportado:empty { display: none; }`; la fila de controles de `#anim_centro` cabe a 1400 px sin forzar `nowrap` (a 1280 px a la fila solo le quedan unos 520 px para cinco controles): acortar padding y márgenes de los botones de esa fila y/o ajustar el breakpoint de `--ancho-marcas`; por debajo de ese ancho se mantiene el salto de línea.
- [ ] **Step 7:** PRUEBA `sim_studio_vistas sim_studio_estilos` y la de supuestos. Expected: PASS, incluida la guarda isomórfica de `web/*.js`.
- [ ] **Step 8: Comprobación visual** (Brave headless, perfil temporal, puerto libre): a 1400 px Exportar queda en la misma fila; sin criatura los tres botones se ven apagados y cada sección vacía tiene su línea; Supuestos cerrado, se despliega; leyenda con tildes; error de exportación con `Cerrar` y sin hueco al cerrar. Capturas fuera del repo.
- [ ] **Step 9:** `npm test` completo sin y con `WARLAND_EXTERNAL_ROOT`. Expected: PASS ambos (omitidas aprox. 17 vs 1).
- [ ] **Step 10: Commit** por ruta de `animaciones.js`, `studio_animaciones.css`, `supuestos.js` y las pruebas tocadas; mensaje «Pestaña Animaciones: estados sin criatura, Supuestos plegables con etiquetas, tooltip de criatura y exportación visible (SIMC-N3, N4, N5, N8)».

---

## Autorrevisión

- Cobertura: N1 y 22 (T1), N2 (T2), N3 Molang y N6 (T3), N4, N5, N3 selector y N8 (T4). N7, DOC-1, OTR-2 y el crecimiento de `sim.log` quedan fuera.
- Cada línea de Review Focus tiene prueba: tildes/home real y `file://` (T1 Step 1), marcas del coordinador (T2 Step 1), estados vacíos (T4 Step 1), error de exportación con cambio de escenario y `Cerrar` (T4 Step 1).
- Consistencia de nombres: `avisoSonidoSinArchivo`, `recortar`, `etiqueta`, `actualizarSinCriatura`, `#anim_supuestos_detalles` se usan igual donde aparecen.
- Proporción: sin cuerpos de función; solo firmas, textos y aserciones.
