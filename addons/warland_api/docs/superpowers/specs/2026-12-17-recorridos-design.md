# Proyecto 5a: recorridos grabados y reproducibles en el simulador de menús: diseño

Fecha: 2026-12-17 · Estado: diseño v2 (revisado tras egm-design y Neon; decisiones R1-R13 del coordinador), pendiente de plan · Familia del simulador de menús (`docs/superpowers/specs/2026-12-15-simulador-menus-design.md`). Inventario: SIMC-14 (P2), parte «recorridos». Rutas relativas a `warland_api/`.

Marcas: **Decisión** = tomada por el usuario y quien coordina; vinculante para el plan. Cada una lleva su porqué.

## 1. Objetivo y fuera de alcance

La sugerencia P2 (`docs/SUGERENCIAS_PREVISUALIZADOR_CODEX.md:27-35`; archivo ausente de este worktree, citado vía el inventario del punto 5) pide «registrar acciones, tiempos, foco, viewport y eventos para reproducir recorridos» y trazas comparables que diferencien medición de supuestos, sin presentar la evidencia como validación de Bedrock.

Hoy un recorrido solo existe como código: `ejecutarHeadless(nombre, {pasos})` pasa una función con `api` (`headless.mjs:14,117-172`), usada por tests como `tests/helpers/dorado_scroll.mjs`. **Objetivo v1:** grabar en la página una secuencia de acciones, guardarla como JSON versionado y reproducirla en headless con `npm run recorrido`, con traza determinista etiquetada medido/supuesto. Genérico para cualquier addon con menús.

**Fuera de v1:** comparar con una traza buena y capturas (5b); PC frente a móvil (5b); sonido (5c); perfilado (5d); reproducir dentro de la página; editar grabaciones en la interfaz; escribir en servidor; tipo de paso `scriptevent`; aviso «posición animada» en la traza (5b); `--salida`, `--tiempos`.

## 2. Enfoques

- **A. Eventos DOM crudos.** Descartado: depende del zoom, del `pointerId` y del tiempo real, y obliga a reimplementar `entrada_pagina.js` en headless.
- **B. Acciones semánticas donde la página ya traduce la entrada, reproducidas con la `api` headless. (Elegido.)** Headless ya expone esas acciones sobre las mismas funciones isomorfas de `render/entrada.js`.
- **C. Grabar en servidor.** Descartado en v1: escritura y rutas en servidor; la descarga basta.

## 3. Estado inicial y reloj (R1, R2)

**Verificación (R1).** «Reiniciar» es `location.reload()` (`app.js:349`). Tras recargar, `main()` ejecuta `ejecutarEscenario` (`app.js:375`), y headless ejecuta la misma función (`headless.mjs:48`); ambas empiezan con `sim.reiniciar()` (`arranque.js:89`), que pone `sim.tick = 0` (`nucleo.js:123`), `origen = 0` y vacía log y avisos. La tabla de scroll nace vacía en ambos (`app.js:41`; `headless.mjs:39`). Los ticks de la página solo corren desde `iniciarTicks()` (`app.js:221-236`), después de abrir el escenario. Conclusión: **el estado tras una recarga de la página y el de `ejecutarHeadless` son el mismo (tick 0, sin desplazamiento)**, salvo que headless puede avanzar hasta 60 ticks en `api.formulario()` (`headless.mjs:119-126`, `MAX_TICKS_FORMULARIO`, `:9`); por eso el reproductor no llama a `formulario()` aparte. Lo que sí difiere es el ritmo: la página avanza un tick por temporizador de 50 ms, headless los avanza sin espera.

**Decisión: pulsar «Grabar» reinicia el escenario y graba desde el tick inicial (1: `arranque.js:135`, igual que headless).** Como el reinicio es una recarga, la página guarda `sessionStorage['wl_grabar'] = <nombre del escenario>` antes de recargar y, al arrancar con esa clave, se arma sola (la borra y marca la grabación activa con `tick0 = 0`). Así no hay estado previo (desplazamientos, formulario ya cerrado) que el archivo no pueda reproducir.

**Decisión: cada paso guarda `tick` absoluto** (`sim.tick` de la página al ejecutarse, desde 0). La reproducción, antes de cada paso, hace `avanzar(max(0, tick - api.tick()))`. La página no avanza ticks al responder (`app.js:105,131,136,353`), pero headless avanza 2 en `activar`, `pulsar` y `cerrar` (`headless.mjs:106,131,135`): si el tick actual ya supera al grabado, no se avanza y la traza anota `retraso` (la diferencia). Tope total: el último `tick` ≤ 72 000 (1 hora simulada). `ms` (opcional) es reloj real, informativo, fuera de la traza.

## 4. Formato de archivo v1

**Decisión: JSON UTF-8.** Al serializar, claves en este orden (el validador no exige orden):

```
{ "version": 1, "escenario": "menu_muestra",
  "pantalla": {"preset": "pc-1080p", "escalaGui": 3},
  "pasos": [ {"tipo": "clic", "tick": 12, "x": 120.5, "y": 80, "objetivo": {"indice": 3}, "ms": 812}, ... ] }
```

`escenario`: `/^[A-Za-z0-9_-]+$/` (la regla de `escenario.mjs:98`), ≤ 128. `pantalla`: `preset` ∈ `PRESETS` (`pantalla.js`), `escalaGui` entero 1-4 (como valida `escenario.mjs:57-64`). `ms`: opcional, finito ≥ 0. `pasos: []` es válido. Todas las coordenadas en px UI, independientes del zoom del lienzo.

| tipo | campos propios | reproduce con |
|---|---|---|
| `clic` | `x`, `y`, `objetivo: {indice} \| null` | `api.clic(x, y)` (`:170`) |
| `rueda` | `x`, `y`, `muescas` (sin redondear, ≠ 0), `scroll` (id) | `api.rueda(muescas, {x, y})` (`:139`) |
| `arrastrar` | `desde: [x,y]`, `hasta: [x,y]`, `via: [x,y]`, `scroll` (id o null) | `api.arrastrar(desde, hasta, {via})` (`:149`) |
| `tecla` | `nombre` (`KeyboardEvent.key`, 1-32 caracteres), `scroll` (id) | `api.tecla(nombre, {scroll})` (`:156`) |
| `pulsar` | `indice` (entero ≥ 0) | `api.pulsar(indice)` (`:127`) |
| `cerrar` | (ninguno) | `api.cerrar()` (`:133`) |

Todos llevan `tick` (entero 0-72 000, no decreciente). `objetivo` es el botón que resolvió el DOM (`dibujo.js:103`); `scroll` es el scroll bajo el puntero al grabar (el que usa la página, `entrada_pagina.js:49,68`). La reproducción usa coordenadas; `objetivo` solo sirve para detectar divergencias (5b podrá reproducir por objetivo).

**Validación** (`recorrido/formato.js`, isomorfo): `parsearRecorrido(texto)` comprueba ≤ 1 MiB en bytes UTF-8 antes de `JSON.parse`; `validarRecorrido(objeto) → {ok, error?, recorrido?}` con mensajes en español, índice de paso y campo. Errores: versión distinta de 1 («versión de recorrido no soportada: N»); tipo desconocido; claves sobrantes o ausentes; coordenadas y `muescas` con `Number.isFinite`; pares de longitud exacta 2; `tick`/`indice` enteros en rango; ≤ 5 000 pasos.

## 5. Parte de página: grabar

**Decisión: botón `#grabar` (`aria-pressed`) en `#barra` junto a `#inspeccionar` (`index.html:120-127`), región `#anuncio_recorrido` (`aria-live="polite"`) y enlace de descarga; módulo `web/recorrido_pagina.js` sin `innerHTML`/`cssText`/`node:*` (guardia como `tests/sim_scroll_pagina.test.js:154`).** `app.js` guarda el nombre del escenario (hoy solo se pinta en `#titulo`, `app.js:371`).

`enlazarEntrada` (`entrada_pagina.js:21`) gana `alAccion(accion)` opcional; sin él nada cambia. Puntos de emisión:
- **Clic** (`alClic`, `:63`): hoy solo suprime el clic tras arrastre. Graba `clic` si `activo()`, hay `escena()` y `!e.defaultPrevented`; coordenadas con `aUi` (`:26`); `objetivo` = `data-indice` del `closest('[data-indice]')` o null.
- **Rueda** (`alRueda`, `:32`): solo si `muescas ≠ 0` y hay un scroll bajo el puntero, aunque esté en el tope (la reproducción debe repetir lo mismo). Sin redondear.
- **Arrastre**: solo al soltar de verdad (`pointerup`) y si fue arrastre (pasó `UMBRAL_ARRASTRE`, `entrada.js:3`); `via` = primer punto que lo pasó, para que un ida y vuelta a < 6 px de `desde` no se reproduzca como clic (`entrada.js:50-56`, `headless.mjs:150-153`). `pointercancel` o arrastre huérfano (`:52,62`): no se graba paso y se avisa.
- **Tecla** (`alTeclado`, `:66`): solo si `tecla(...)` no devolvió `null`; guarda el scroll elegido por posición del puntero.
- **Cerrar y pulsar**: `pulsar` desde los botones del modo texto (`app.js:131`) y `cerrar` desde el botón (`:136`) y desde `studio:cerrar-formulario` (Esc, `:350-355`). Los clics del lienzo no se graban además como `pulsar`.

Grabar se permite también en modo texto. **Paran la grabación con aviso y ofrecen descargar lo grabado:** disparar scriptevent (`app.js:356`), aplicar propiedades de jugador/mundo (`:267-273`), Reiniciar y cambiar de vista (`studio:visibilidad`, `:296-308`). **Grabar e inspector son excluyentes:** `enlazarInspector` gana un callback de cambio (`inspector_pagina.js:8`) para que `app.js` apague uno al encender el otro (el inspector frena `click` en captura). Al llegar a 5 000 pasos o 1 MiB: parada automática, aviso y descarga de lo válido.

**Descarga:** al parar, `Blob` + `URL.createObjectURL` + `<a download="recorrido-<escenario>.json">` creado con `createElement`; pasa antes por `validarRecorrido`. Re-grabar revoca el `objectURL` anterior.

## 6. Cambios mínimos en headless (R7, R8)

`headless.mjs` **sí cambia** (la v1 de esta spec decía que no; no era viable): `api.tick()` (lectura de `sim.tick`); `api.formularioActual()` no bloqueante (`{id, titulo}` o null; `formulario()` espera y lanza, `:119-126`); `pulsar` y `cerrar` devuelven resultado en vez de `undefined` (`:127-136`), y `cerrar` sin formulario da `{cerrado: false}` (no lanza: `server-ui.js:123-127`); `arrastrar(desde, hasta, {via})` pasa por `via` antes de `hasta`; `desplazamiento()` no lanza sin formulario (`:138`, vía `escenaActual`, `:54-69`): el reproductor lo trata como null.

**Pantalla (R7), coste verificado:** `cargarRecursosUi` toma el preset de `escenario.pantalla` (`recursos.mjs:44`), lo valida contra `PRESETS` (:45), aplica `variablesPlataforma(preset)` (:46), lo incluye en la `huella` (:61) y devuelve `pantalla {preset, escalaGui}` (:63); `headless.mjs:62` ya hace `espacioUi(r.pantalla.preset, r.pantalla.escalaGui)`. Basta una opción `pantalla {preset, escalaGui}` en `ejecutarHeadless` y en `cargarRecursosUi` que pise `escenario.pantalla` en esas dos líneas: ~8-10 líneas, sin tocar `espacioUi`. **Decisión: la reproducción fuerza la pantalla grabada**; no hay aviso `pantalla_distinta`. Sin esto, cambiar el preset en la barra daría coordenadas desplazadas y todos los clics fallarían.

## 7. CLI: reproducir

**Decisión: `npm run recorrido -- <archivo.json> [--escenario otro] [--escenarios dir]`** (script `recorrido` en `package.json`, junto a `animar`), que ejecuta `node --import tools/simulador/node_registro.mjs tools/simulador/recorrido/cli.mjs ...` directamente (mismo patrón que la CLI de `headless.mjs:196-218`; sin hijo propio). Traza a `stdout`. `--escenarios dir` como en `headless.mjs:202`; `overridesDelEntorno` igual que `:209-210`. `--escenario otro` repite el recorrido en otro addon (caso de la sugerencia).

`pasos(api)`: por cada paso, `avanzar(max(0, tick - api.tick()))`, luego la llamada de la tabla de la sección 4. Sin semántica nueva. **Salida:** 0 si todo bien; 2 si `errores` del addon o algún paso con `resultado.error`; 1 si el archivo es inválido, inexistente o el escenario desconocido (sin traza).

## 8. Traza de salida (R9)

**Decisión: JSON determinista con `versionTraza: 1` propia.** Cabecera: `aviso` («Evidencia del simulador, no validación de Bedrock»), `recorrido {version, escenario, escenarioEjecutado, pantalla}` y `huella` del router (la de `cargarRecursosUi`, `recursos.mjs:61`).

Por paso: `i`, `tipo`, `entrada` (el paso sin `ms`), `tick`, `retraso?`, `resultado` (lo que devuelve `api`: `x`, `y`, `destino`, `causa`…), `objetivo_distinto?` (si el `destino` de la reproducción no coincide con `objetivo.indice` grabado), `formulario` (`formularioActual()`), `desplazamientos` (`api.desplazamiento()` o null), `resumen` (textos y botones visibles de la escena: barato y determinista) y `nuevos {log, noSimulado}`. `nuevos.log` = entradas de `sim.log` de tipo aviso o error añadidas en el paso; `nuevos.noSimulado` = diferencias de `cuenta` por `api`, porque `sim.avisos` son contadores que mutan (`no_simulado.js:19-25`). Final: `formularios`, `errores`, `noSimulado` (`headless.mjs:184-192`).

**Etiquetas** (`etiquetas` en la cabecera): `resultado`, `formulario`, `desplazamientos`, `resumen`, `nuevos.log`: **medido** (lo observó el simulador); `noSimulado`: **supuesto** (APIs que el simulador no implementa: un `Proxy` que lanza si se usa su valor, `no_simulado.js:28-65`); qué significa «pulsa» en Bedrock es supuesto. **Sin rutas:** los campos de diagnóstico (`errores`, `resultado.error`, `nuevos.log[].texto`, `noSimulado[].api`, `stderr`) pasan por `sinRutas(…, {generico: true})` (`sin_rutas.mjs:21`; como `animacion/cli.mjs:22`) y los textos visibles por `sinRutas(…, {generico: false})`, porque el modo genérico altera textos como `Página 1 /2`. Un error de paso (`resultado.error`) es distinto de un error del addon (`errores`). **Determinismo:** claves en orden fijo, números a 2 decimales, sin `undefined`, sin `ms` ni relojes: dos ejecuciones dan traza byte-idéntica.

## 9. Errores

Archivo inexistente, grande, JSON roto o formato inválido → mensaje de la sección 4, código 1. Escenario desconocido → error de `cargarEscenario`, código 1. Paso inaplicable (`pulsar` sin formulario, `headless.mjs:128-129`; `tecla` con varios scrolls sin `scroll`, `:162`) → `resultado: {error}` en ese paso y se continúa, código 2.

## 10. Tests

1. **Formato** (`tests/sim_recorrido_formato.test.js`): versión/tipo desconocidos, `NaN`/`Infinity`, `tick` decreciente o > 72 000, claves sobrantes, par de longitud ≠ 2, 5 001 pasos, > 1 MiB, `pasos: []`, ida y vuelta.
2. **Headless** (`tests/sim_recorrido_headless.test.js`): recorrido sintético versionado en `tests/fixtures/sim/recorrido/` contra un escenario de `tests/fixtures/sim/scroll/escenarios` (`--escenarios`); dos ejecuciones byte-idénticas; sin rutas absolutas; `--escenario` distinto; paso inaplicable → código 2; `retraso` tras `activar`; pantalla forzada distinta del escenario; ida y vuelta de arrastre no clica.
3. **Página con DOM simulado** (`tests/sim_recorrido_pagina.test.js`, patrón de `sim_inspector_pagina.test.js`): clic con `objetivo`, rueda (fuera de scroll y `muescas = 0` no graban), arrastre con `via`, `pointercancel` sin paso, tecla con `scroll`, `tick` absoluto, parada por límite, exclusión con el inspector, sin modo activo no registra, sin `innerHTML`/`cssText`.
4. **Navegador, un humo** (`tests/sim_recorrido_navegador.test.js`): grabar → descargar → reproducir con la CLI; mismo `indice`.
5. Sin regresión: `sim_scroll_guardia` y dorados verdes (`alAccion` y las opciones de headless son opcionales).

## 11. Riesgos y límites documentados (R13)

- Las animaciones de la página van por reloj real (`app.js:66,98`) y headless no las muestrea: un clic sobre un botón animado puede dar `sin_boton`; `objetivo_distinto` lo delata. No se arregla en v1.
- Texturas vanilla tardías: la página las pide tras el primer dibujo (`app.js:45-56`), headless precarga los iconos (`headless.mjs:59-60`).
- La latencia real de la página no se reproduce; solo los ticks.
- Tres puntos de emisión en `entrada_pagina.js` pueden duplicar (clic tras arrastre): cubierto por el test 3.
- La grabación solo contiene acciones, nombre de escenario y pantalla; el regex de `escenario` impide rutas.
