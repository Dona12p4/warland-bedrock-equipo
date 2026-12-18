# Proyecto 5d: perfilado de menús y progreso/cancelación de la exportación de vídeo: diseño

Fecha: 2026-12-18 · Estado: diseño v3 (v2 revisado tras egm-design y una segunda revisión, P1-P6 y Q1-Q8; v3 añade el tramo `escenario` y redefine la acción del panel tras la revisión del plan, V7-V8), pendiente de plan · Familia del simulador de menús. Inventario: SIMC-13 (parte «perfilado») y SIMC-N7. Rutas relativas a `warland_api/`. Se apoya en 5a (`docs/superpowers/specs/2026-12-17-recorridos-design.md`), 5b (`2026-12-17-regresiones-design.md`) y el inspector (`2026-12-17-inspector-menus-design.md:11,139`). Cierra el punto 5.

Marcas: **Decisión** = vinculante para el plan. **Medido** = leído en código; **supuesto** = sin fuente.

## 1. Objetivo y fuera de alcance

La sugerencia P1 pide «perfilar por separado ticks, cálculo/dibujo UI y carga de recursos, con mediciones y marcas temporales, sin atribuir una pausa a un subsistema sin evidencia».

**Objetivo v1:** (a) `--perfil` en `recorrido` y `regresion`: JSON de perfil aparte de la traza, con N repeticiones y min/mediana/máx por tramo; (b) panel «Perfil» en el estudio con el cálculo, la lista y el DOM de la última acción; (c) SIMC-N7: progreso real y cancelación de la exportación de vídeo. Genérico para cualquier addon.

**Fuera de v1:** flame graphs, perfiladores por muestreo, memoria más allá de lo que hay, perfilado dentro de Bedrock, atribución por caja con `Inspeccion` (atribuye layout, no tiempo; medir cada caja exigiría un tramo por nodo), modo headless directo, `--calentar`, p95, fila `recursos` en la página, cambiar el 409.

## 2. Estado actual (verificado)

- **Sin perfilado de menús.** `headless.mjs:14-27` importa `cargarRecursosUi`, `renderizarFormulario`, `instruccionesDibujo` y no mide nada. Solo existe `animacion/medir_rendimiento.mjs:29` (criaturas, fuera de `package.json`) y `tests/sim_juego_rendimiento.test.js` (rasterizador de criaturas; **no ejecuta ticks de `mc/nucleo.js`**, así que no sirve de guardia para ellos).
- **Carga de recursos**, síncrona: `cargarRecursosUi` (`render/recursos.mjs:139-200`). Partes: `contexto` (`:141`), vanilla `cargarUiVanilla` (`:150`), documentos/texturas de RP (`:165-169`), `buildServerForm` (`:175`), `texturasLiterales` (`:186`), `indiceTexturasVanilla` (`:188`), huella sha256 (`:196-197`), `leerAnchosFuenteVanilla` (`:198`). Se llama desde `escenaActual` (`headless.mjs:59-78`, línea 65), y se recarga si cambia `abierto` (`:62`).
- **Cálculo:** `renderizarFormulario` (`render/motor.js:342`), llamado en `headless.mjs:74` dentro de `escenaActual`, que a su vez se invoca desde `:80,111,123,126,141,158,211`: **muchas veces por recorrido**. Lista: `instruccionesDibujo` (`web/dibujo_modelo.js:272`, pura), llamada en `headless.mjs:142` y `web/app.js:105`.
- **Página:** no usa `cargarRecursosUi`: hace `fetch('/api/ui')` + `crearEntornoRender` (`web/app.js:267,273`) al arrancar; `renderizarFormulario` solo al cambiar de formulario (`:66`, desde `pintarJson` `:88-103`); `instruccionesDibujo` (`:105`) y `pintar` (`:110`, impl. `web/dibujo.js:85`) en **cada cuadro** (`requestAnimationFrame`, `:200-208`). Los ticks de la página van aparte (`:234-248`). `performance.now()` en `:72,104`. El inspector se cablea en `:304`.
- **Ticks:** `sim._unTick` (`mc/nucleo.js:63-82`) corre los temporizadores y, con ellos, el script del addon; `avanzar`/`avanzarAsync` lo invocan por propiedad (`:83-92`). Las continuaciones de promesas (`r.then`, `ceder()` `:9,90`) corren **fuera** de `_unTick`. `reiniciar()` (`:111`). `mc/marcas.js:36-37` da un reloj simulado: no sirve para medir.
- **Exportación:** `exportarVideo` (`animacion/servicio.mjs:259-304`): 409 si `ocupado` (`:266`), `ocupado = true` (`:267`), `ejecutarAnimacion` sin señal (`:282`; su parte pesada `simular`, `ejecutar.mjs:167`, es **síncrona**), `generador` (`:294`, `signal: cierre.signal` `:295`), mapeo de `ErrorFfmpeg` a 503/500 (`:298`), `finally { ocupado = false }` (`:304`). En `generarVideo`: mezcla de audio con un `ffprobe` por sonido (`animacion/video.mjs:172-204`, `medirSilencioInicial` `:198`, sin `signal`), `signal` mirado en `:206,214`, `alAbortar` (`:170,212`), bucle de fotogramas (`:213-219`, `total` desde `:94-102`), `cerrar()` (`:220-221`), `finally` con `rmSync(trabajo)` (`:222-227`). `abortar()` mata ffmpeg y borra el MP4 (`animacion/ffmpeg.mjs:163,195-201`). El abort lanza `ErrorFfmpeg('vídeo: cancelado')` o `'codificación cancelada'` (`ffmpeg.mjs:197`) y hoy acaba en 500. El bucle cede al bucle de eventos bajo contrapresión (medido por la revisión: GET progreso y POST cancelar se atienden durante `codificacion`).
- **Rutas HTTP:** solo `POST /api/animacion/script|video` pasan hoy: `servidor.mjs:155-156` (resto de POST: 405), `lanzador.mjs:148-149` (reenvío al hijo, con Origin y Content-Type exigidos `:152-153`, límite de cuerpo `:150`) y `servicio.manejar` (`servicio.mjs:326,331`, rutas exactas). `leerPeticion` (`servicio.mjs:173-176`) exige Origin propio y JSON.
- **Cliente:** `exportarVideo` en `web/animaciones_modelo.js:~400-407` hace un `POST` largo; `MENSAJES_VIDEO` (`:394`) solo traduce 409 y 503; devuelve `{descartado: true}` si cambió el escenario (`:404`). La UI marca `exportando` en `web/animaciones.js:349-368`.

## 3. Enfoques

- **A. Parchear módulos con hooks globales:** invasivo.
- **B. Perfilador inyectado (elegido).** `perfil/perfilador.js` (puro, sin `node:*`) con `crearPerfilador(reloj = () => performance.now())` y un `SIN_PERFIL` cuyo `medir(id, fn)` es `fn()`. `medir` abre y cierra con `try/finally` (un render que lance no deja tramos abiertos) y mantiene una pila: un tramo anidado se cuenta dentro de su padre. **Regla:** el perfilador nunca entra en `renderizarFormulario`, `instruccionesDibujo` ni en nada que alimente hashes (`sim_hash_arbol`) o trazas; se envuelve en el llamador.
- **C. Medir desde fuera** (envolver en `reproducir.mjs`): no ve los subtramos ni los ticks.

## 4. Tramos, cuentas y JSON (decisión)

Identificadores fijos: `recursos` (con hijos `recursos.vanilla`, `recursos.documentos` = `buildServerForm` y serialización, `recursos.texturas`, y `recursos.resto` = padre − Σ hijos: `contexto`, `texturasLiterales`, sha256, fuentes), `ui.calculo`, `ui.lista`, `ui.dom` (solo página), `escenario` (v3: primer nivel, solo headless = `ejecutarEscenario`: carga del BP y del escenario con los ticks de su `abrir`; evita que casi todo caiga en `sin_atribuir`) y `tick.script` (rótulo de la clave JSON `ticks`). `recursos.documentos` incluye también `documentosDeRp` (v3).

- **Agregación:** `ui.*` y `recursos` se agregan por id como `{n, total_ms, max_ms}` (como los ticks), **no** un tramo por llamada: `escenaActual` se llama decenas de veces y la página pinta en cada cuadro.
- **Ticks:** al activar el perfil se sustituye `sim._unTick` por una envoltura que cronometra y se **restaura** al apagar y en `reiniciar()`. Apagado no existe envoltura: coste cero, sin guarda de porcentaje. `tick.script` es solo la **parte síncrona** del tick (callbacks del addon incluidos); las continuaciones de promesas quedan en `sin_atribuir` y el informe lo rotula.
- **Total y sin atribuir:** `total_ms` = de la entrada a la salida de `ejecutarHeadless` (sin arranque del proceso ni los `import()` previos). `sin_atribuir_ms = total_ms − Σ(escenario, recursos, ui.*) de primer nivel − ticks.total_ms`. Ticks y `ui.*` no se solapan en headless (`:59-78` y `avanzar` son secuenciales); un resultado negativo mayor que 1 ms es error del perfilador (test). No se reparte `sin_atribuir` ni se llama «pausa de X».
- **Reloj:** `performance.now()` en Node y navegador; aviso de que su resolución puede ser gruesa en el navegador.

JSON (`<archivo>.perfil.json`, siempre fuera de la traza y de `bueno/`):

```
{"version":1,
 "entorno":{"node":"…","plataforma":"linux","hermetico":true,"vanilla":false,"pantalla":{"preset":"…"}},
 "repeticiones":5, "avisos":[],
 "ejecuciones":[{"total_ms":…,"sin_atribuir_ms":…,
   "tramos":{"recursos":{"n":…,"total_ms":…,"max_ms":…},"recursos.vanilla":{…},"ui.calculo":{…},"ui.lista":{…}},
   "ticks":{"n":…,"total_ms":…,"max_ms":…}}],
 "resumen":{"total":{"min_ms":…,"mediana_ms":…,"max_ms":…},"recursos":{…},"ui.calculo":{…},"sin_atribuir":{…},"ticks":{…}}}
```
`resumen` = min/mediana/máx **entre repeticiones** del `total_ms` de cada id (sin p95: con N=5 sería el máximo). `entorno.hermetico/vanilla` reutiliza lo que ya calcula `regresion/hijo.mjs:~37-40`; `node`/`plataforma` son nuevos y no entran en ninguna traza.

## 5. CLI (decisión)

- **`recorrido`** (`recorrido/cli.mjs:12-19`, hoy todo en un proceso): `--perfil <archivo>` (valor **obligatorio**, para no chocar con el posicional) y `--repeticiones N` (entero 1..50, por defecto 5; `1.5`, `abc`, vacío y fuera de rango: salida 1; sin `--perfil`, error). La repetición 1 corre en el propio proceso (su traza sale por stdout, **idéntica por construcción**); las 2..N relanzan `cli.mjs` con `--import node_registro.mjs` y una marca interna que imprime `{traza, perfil}`. El padre compara cada traza con la 1; si difiere, añade un aviso a `avisos` del perfil (detector de no determinismo). El código de salida no cambia.
- **`regresion`** (`regresion/cli.mjs:47-57`): `--perfil <dir>` obligatorio → `<dir>/<caso>.<pantalla>.perfil.json`. El hijo (`regresion/hijo.mjs:~48`) recibe `--perfil` y añade la clave `perfil` a su JSON `{traza, listas}` solo entonces; `compararCaso` y `aprobar` no la leen. Las repeticiones 2..N relanzan el hijo (`:74-75`, con su `timeout` de 120 s cada uno); se compara/aprueba con la repetición 1 y las demás se contrastan igual que en `recorrido`. `--aprobar --perfil` → salida 1. `--perfil` no cambia el código de salida. Se avisa del coste N × casos × pantallas.
- Sin `--perfil`, comportamiento y salida bit a bit iguales a hoy.

## 6. Panel «Perfil» en el estudio (decisión)

Botón junto al del inspector (cableado en `web/app.js:304`); alterna un panel con una tabla: tramo, n, ms total, máx, % del total de la acción y la fila «sin atribuir». Una **acción** (v3) es un cambio de formulario: su `ui.calculo` más el **primer** cuadro tras él (`ui.lista` + `ui.dom`); el total de la acción es el tiempo de pared desde el inicio de `ui.calculo` hasta el fin de ese `ui.dom` y «sin atribuir» es el resto; los cuadros siguientes no cuentan. Al encender el panel se fuerza un render (`ui.idEscena = undefined`) que abre una acción. Las filas llevan `data-id="<id>"`. Mide `ui.calculo` (`app.js:66`), `ui.lista` (`:105`) y `ui.dom` (`:110`; rotulado «mutación del DOM»: no incluye layout ni pintado del navegador). Sin fila `recursos` (se cargan al arrancar, antes de que exista el panel; YAGNI). Refresco del DOM del panel ≤ 4/s. Modelo puro `web/perfil_modelo.js` (agregación y tabla) y `web/perfil_pagina.js`. Apagado: perfilador `SIN_PERFIL`.

## 7. Exportación: progreso y cancelación (SIMC-N7)

**Transporte: sondeo.** El servidor responde JSON único; SSE exigiría cambiar `responder` y el cierre.

- `GET /api/animacion/video/progreso` → `{activo, fase: 'simulacion'|'audio'|'codificacion'|null, hechos, total, escenario, calidad, desde_ms}` (`desde_ms` desde el inicio de la exportación). `activo` es solo de **vídeo** (un script en curso no cuenta). `simulacion` es **indeterminada** (`hechos`/`total` nulos): `simular` es síncrono y no atiende peticiones hasta acabar. `audio`: `hechos/total` = eventos de sonido tratados/totales (`:172-204`). `codificacion`: `i`/`total` del bucle (`:213`). `generarVideo` recibe `alProgreso({fase, hechos, total})` (3 llamadas).
- `POST /api/animacion/video/cancelar` (cuerpo `{}`) → `200 {cancelado: true}` = **cancelación pedida**; la verdad final es la respuesta del POST de exportación. Sin exportación de vídeo activa (también si `ocupado` es de un script) → `404`.
- **Tres listas (P0):** añadir las dos rutas en `servidor.mjs:155-156` (`esScriptPost` y `Allow`), en `lanzador.mjs:148-149` (el POST se reenvía con los mismos controles Origin/Content-Type y límite 2048; el GET pasa por el proxy genérico: el plan lo confirma) y en `servicio.manejar` (`:326-336`). El POST de cancelar pasa por `leerPeticion` (Origin propio + JSON).
- **Controlador:** `controlExport = new AbortController()` y `progreso` justo después de `ocupado = true` (`:267`), anulados en el mismo `finally` (`:304`); así un cancelar temprano no da 404. La señal que recibe `generarVideo` es `AbortSignal.any([cierre.signal, controlExport.signal])` (Node local v26, `package.json` sin `engines`). Un segundo POST con 409 no toca ese estado.
- **Resultado:** en el `catch` de `:298`, si `controlExport.signal.aborted` → `410 {error: 'exportación cancelada'}` antes del mapeo a 500/503; el aborto por cierre sigue como hoy. Se comprueba `aborted` tras `ejecutarAnimacion` (`:282`) y, en la fase de audio, antes de cada `ffprobe` (`video.mjs:198`), para que no queden las 200 sondas. Cancelar durante `simulacion` se aplica al terminar esa fase (la UI lo avisa). Cancelar tras `cerrar()` (`:220-221`) llega tarde: el POST de exportación devuelve 200 con archivo y es la respuesta final.
- v3: en el `catch` la primera comprobación es `aborted` (para cualquier error, p. ej. EPIPE tras matar ffmpeg); `cancelar` con método ≠ POST → 405 `Allow: POST`; la fase `audio` se emite con `hechos: 0` al abrirse; cancelar durante `cerrar()` es válido y la verdad es la respuesta del POST de exportación (410 o 200).
- Ya existe: `abortar()` mata ffmpeg y borra el MP4, y el `finally` borra el directorio temporal.
- **Página:** durante el POST largo sondea el progreso con un temporizador **inyectable** (testeable) que se para al volver el POST, en error de red y en `{descartado: true}`; barra con fase y botón «Cancelar» (en `simulacion`, «al terminar la simulación»). `MENSAJES_VIDEO` gana `410`. Cambiar el servidor del lanzador (reinicio del hijo) corta la exportación: se documenta.

## 8. Pruebas

Deterministas; los tiempos solo por sanidad (≥ 0, Σ ≈ total con tolerancia).
- `tests/sim_perfilador.test.js` (reloj inyectado): anidamiento en el padre, `medir` cierra ante una excepción, `SIN_PERFIL` no llama al reloj, `sin_atribuir + Σ + ticks ≈ total`, `_unTick` restaurado tras apagar y tras `reiniciar()`.
- `tests/sim_perfil_headless.test.js`: escenario sintético (sin contenido de Mojang) con perfil: presentes `recursos`, `ui.calculo`, `ui.lista`, `ticks`; forma del JSON validada; **traza con perfil = traza sin perfil** (`JSON.stringify` completo, `huella` incluida).
- `tests/sim_perfil_cli.test.js`: `recorrido --perfil` y `regresion --perfil` escriben el JSON y no tocan `bueno/`; `--repeticiones` inválida, sin `--perfil` o `--aprobar --perfil` → salida 1; una repetición con traza distinta produce el aviso.
- `tests/sim_perfil_modelo.test.js`: agregación y tabla del panel.
- `tests/sim_video_progreso.test.js`: `generador` falso que **espera** una promesa que libera el test (los actuales resuelven al instante): progreso con fase y contadores crecientes, `POST cancelar` → 410, 409 intacto con la exportación en curso, 404 sin exportación y con un script en curso, cancelar temprano (tras `ocupado`) no da 404, las tres rutas aceptadas por servidor y lanzador, Origin ajeno rechazado. Ausencia de MP4 y de `warland-video-*` solo con el `generarVideo` real, en `sim_video_ffmpeg.test.js` (se salta sin ffmpeg).
- Página: el sondeo con temporizador falso se detiene en los tres casos de §7.
- `npm test` verde; los 118 archivos `tests/sim_*.test.js` existentes sin cambios.

## 9. Coste y riesgos

**Coste honesto (líneas):** perfilador 90; puntos de medición en recursos/headless/nucleo/app 50; CLI de `recorrido` con relanzado y comparación 110; `regresion` + `hijo.mjs` 70; panel y modelo 150; rutas en las tres listas 30; progreso/cancelación en servicio y video 90; cliente de la página 80; tests 350. **≈ 1000 líneas** (la v1 decía 600 y omitía rutas, relanzado y canal del hijo).

- **Mediciones ruidosas:** N=5 en frío varía por máquina; es evidencia local, sin umbral de aprobación.
- **Atribución indebida:** `tick.script` es solo la parte síncrona; lo no medido va a `sin_atribuir`.
- **Carga síncrona y GC:** el tiempo de pared incluye pausas del navegador o del GC; el panel lo avisa.
- **Coste de la regresión con `--perfil`:** N × casos × pantallas procesos; se avisa y es opcional.
- **Cancelación:** latencia = un fotograma en `codificacion`; hasta el fin de la fase en `simulacion`; una pestaña ajena puede cancelar la exportación activa (servidor local de un usuario).
- **Evidencia:** los tiempos del simulador no son los de Bedrock.

## 10. Abiertas

- Confirmar en el plan que el GET de progreso atraviesa el proxy genérico del lanzador.
