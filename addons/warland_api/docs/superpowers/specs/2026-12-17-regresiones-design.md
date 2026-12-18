# Proyecto 5b: regresiones de menús en el simulador (pantalla grabada y móvil horizontal): diseño


> **Cambios tras la implementación:** sin `--hermetico` (un caso es hermético si y solo si tiene `registro.json`); límite por caso de 256 KiB medidos en bytes exactos (suma de tamaños de archivo), no «< 30 KiB»; un `bueno/` con JSON corrupto es «no comparable: bueno incompleto»; una lista de paso presente solo en un lado es diferencia, y «bueno incompleto» solo si la propia traza aprobada dice que la lista debía existir; la CLI funciona desde cualquier cwd.

Fecha: 2026-12-17 · Estado: diseño v2 (revisado tras egm-design y Neon; decisiones D1-D16 del coordinador), pendiente de plan · Familia del simulador de menús. Inventario: SIMC-14 (P2), parte «regresiones». Rutas relativas a `warland_api/`. Se apoya en 5a (`docs/superpowers/specs/2026-12-17-recorridos-design.md`): `tools/simulador/recorrido/formato.js`, `reproducir.mjs`, `cli.mjs`.

Marcas: **Decisión** = vinculante para el plan. **Medido** = lo observó el simulador o se leyó en código; **supuesto** = valor sin fuente en el juego.

## 1. Objetivo y fuera de alcance

La sugerencia P2 (texto en `docs/SUGERENCIAS_PREVISUALIZADOR_CODEX.md:27-31` del repo principal; no está en este worktree) pide fixtures sintéticos de comercio, misiones, bestiario, cosméticos y sonidos, regresiones en PC y móvil horizontal y trazas reproducibles, sin presentar la evidencia como validación de Bedrock. 5a dejó la traza determinista; falta compararla con una «buena» y repetirla en otra pantalla.

**Objetivo v1:** `npm run regresion -- <carpeta>` reproduce los casos de una carpeta en una o más pantallas y los compara con su resultado aprobado; informa qué cambió. Genérico: un caso es una grabación 5a más sus buenos.

**Fuera de v1:** sonido (5c: aquí solo se comprueba que un botón lleva sonido en la lista de dibujo, sin avisos de sonido); perfilado (5d); comparar con Bedrock real; CI más allá de `npm test`; aprobar desde la interfaz. **Futuro:** capturas PNG; exigirían un rasterizador de la lista (~600-900 líneas) o captura con el Chromium de los humos de test (~150 líneas, no determinista entre máquinas).

## 2. Verificación en código

- **No hay PNG de menús en headless.** Los menús se pintan en el navegador con DOM/CSS (`web/dibujo.js`); `dibujo/rasterizador.js` es el de criaturas 3D. Headless devuelve solo un resumen (`headless.mjs:70-94`).
- **Lista de dibujo: sí.** `instruccionesDibujo(escena, o)` (`web/dibujo_modelo.js:272`) es pura: importa `render/fuente.js`, `render/animaciones.js` y `render/layout.js` (`:2-5`), sin DOM ni `node:*`. Headless ya tiene la `escena` (`escenaActual`, `headless.mjs:54-69`). Falta `api.lista()` (~12 líneas) que la llame **igual que la página** (`web/app.js:103-106`): `escala: espacioUi(...).escalaGui`, `urlTextura` y `tamanoTextura` del entorno de render (`render/entorno.js:20-25`; no identidad, porque `imagenDeRama` decide texturas ausentes con ellos, `dibujo_modelo.js:27-47`), `sonidos: escena.sonidos` (`:202-203`), `estados: {}` (sin animación) y `metricas`.
- **La entrada cambia con el entorno** (hallazgo de la revisión): con cliente vanilla, `cargarRecursosUi` carga `ui_common`, texturas `/vanilla/…` y anchos de `Mojangles.ttf` (`render/recursos.mjs:137-197`; `headless.mjs:61` `metricasConAnchos` cambia `escalaX` de 1 a 0,9) y la `huella` incluye `vanilla.version` (`:194-195`); además `contexto()` (`recursos.mjs:45-53`) lee el registro real, `WARLAND_EXTERNAL_ROOT` y `WARLAND_SIM_RP_OVERRIDES`. Un bueno aprobado en una máquina fallaría en otra. 5a ya lo esquiva con `skip` (`tests/sim_recorrido_headless_api.test.js:129-132`). Resuelto en §3.

## 3. Entorno hermético (D7)

**Decisión:** `ejecutarHeadless` y `cargarRecursosUi` aceptan un modo **hermético**: `cliente: {disponible: false, motivo: 'regresión hermética'}`, sin `WARLAND_SIM_RP_OVERRIDES`/`WARLAND_EXTERNAL_ROOT`/`WARLAND_BEDROCK_VERSION_DIR` y con registro propio del caso. Coste verificado:
- `cargarRecursosUi` ya recibe `cliente` por parámetro (`recursos.mjs:137`, por defecto `localizarCliente()`): `ejecutarHeadless` solo debe pasarlo (hoy no lo hace, `headless.mjs:60`): ~2 líneas.
- `contexto()` ya acepta `router.registro`, `router.externalRoot`, `router.overrides` y `router.cwd` (`recursos.mjs:45-53`); la única fuga es `overridesDelEntorno()` (`:50`): una guarda `router.hermetico` que la omita: ~2 líneas. El hijo, además, arranca con el entorno limpio de esas tres variables.
- El caso lleva `registro.json` (mismo formato que `registro/consumidores.json`) y su RP mínimo en `<caso>/rp/`, **sin heredar `common.*` ni nada vanilla**: sin cliente un `ActionForm` sin RP propio no dibuja botones.

Total ≈ 6 líneas en simulador y la CLI (hermético ⇔ `registro.json`). El bueno guarda `entorno: {vanilla: bool, version?}`; si al comparar el entorno (o `recorrido.pantalla` ejecutada) no coincide, el caso es **no comparable**: salida 3, nunca 0 ni 2. Los cinco fixtures se aprueban y comprueban siempre herméticos. **Riesgo documentado:** sin cliente no hay ramas `$touch` del JSON UI vanilla; la regresión móvil de los fixtures prueba el motor y las variables, no el vanilla.

## 4. Enfoques

- **A. Solo traza 5a:** ciego a posición, color y textura.
- **B. Traza + capturas por navegador:** no determinista entre máquinas; no sirve como guardia.
- **C. Traza + lista de dibujo por paso, en modo hermético (elegido).** Determinista y sin navegador.

## 5. Carpeta de casos (D14)

```
<carpeta>/<caso>/
  recorrido.json                       # grabación 5a, sin cambios
  registro.json, rp/                   # caso hermético (opcional si se usa --escenarios/entorno propio)
  escenarios/                          # opcional: dir de escenarios del caso (relativo, como --escenarios)
  bueno/<pantalla>/traza.json          # traza 5a de esa pantalla + entorno
  bueno/<pantalla>/inicial.lista.json  # lista de dibujo antes del primer paso (cubre pasos: [])
  bueno/<pantalla>/paso-0003.lista.json   # base 0 = `i` del paso, solo si hay formulario
```

Pantallas: `grabada` (la del recorrido, `recorrido.pantalla`) y `movil` (§6). Sin `caso.json`: `--pantallas grabada,movil` (por defecto las dos). Los buenos se versionan en git. Sin rutas absolutas. Las listas se pasan por `limpiarTraza` (`reproducir.mjs:25-36`: números a 2 decimales, sin `undefined`); **decisión:** las cadenas CSS que formatea `dibujo_modelo.js:7-8` (`toFixed(4)`) se comparan tal cual, porque la entrada ya es determinista y no hace falta parsear CSS. Sin hash aparte: se comparan los JSON.

## 6. Pantalla «móvil horizontal» (D2, D13)

**Decisión:** preset `movil-horizontal` en `PRESETS` y variables por preset en `render/pantalla.js` (hoy: `PRESETS` con dos presets PC y una `VARIABLES_PLATAFORMA` única, `:2-19`; `variablesPlataforma(preset)` ya recibe el preset, `:36-39`, y `recursos.mjs:180,195` ya lo aplica y lo mete en la `huella`). Coste ~12 líneas; los presets PC no cambian de valor. Todos los valores de la tabla son **supuestos**; solo el nombre de las variables viene del catálogo.

| Valor | `movil-horizontal` | Estado |
|---|---|---|
| ancho × alto | 2400 × 1080 px | supuesto (teléfono 20:9 habitual) |
| `escalaGui` | 3 → 800 × 360 unidades UI | supuesto |
| `$touch`, `$pocket_screen` | true | supuesto (nombres del catálogo, valores no medidos) |
| `$desktop_screen`, consolas, `$is_pregame`, `$is_holographic` | false | supuesto |

**Coherencia con la página:** al añadir el preset aparece en `#preset` (`web/app.js:281`), pero su listener (`:286`) no rehace el entorno: dibujaría 800×360 con variables de escritorio. **Decisión:** el listener reconstruye `ui.entorno` con `{...ui.payload.variablesGlobales, ...variablesPlataforma(preset)}` (isomorfa; ~4 líneas, como se crea en `:264`). Test (§12).

## 7. Reproducción por objetivo (D8-D11, D4, D5)

En `grabada` se reproduce por coordenadas, como 5a. En `movil` las coordenadas no valen y se usa `objetivo`/`scroll` (`formato.js:14-20`). **Decisión:** `reproducirRecorrido(recorrido, api, sim, {modo: 'coordenadas'|'objetivo', capturarLista})` (D16): hoy su `switch` es cerrado (`reproducir.mjs:42-51`) y la lista por paso va dentro del bucle (`:54-98`). La traza lleva `recorrido.pantalla` = la **ejecutada** (hoy copia la grabada, `:92`).

**`resolverScroll(idGrabado, scrolls)` (D8).** Hallazgo verificado: `common.scrolling_panel` tiene dos hijos condicionales (`scroll_touch`/`scroll_mouse`, `ignored` según `$touch`), y el motor descarta los `ignored` (`render/motor.js:150-151`) antes de que `layout.js:203` forme el id `<caja>/<i>:<nombre>`: el id cambia entre PC y móvil. Orden: id exacto → igual tras normalizar `scroll_mouse`/`scroll_touch` y los índices numéricos de la ruta → el único scroll con `yMax > 0` → `no_reproducible`. Sirve a `rueda`, `arrastrar` y `tecla` (en `grabada` se mantiene la búsqueda exacta de 5a, `headless.mjs:169-175`). Si en móvil el contenido cabe y no hay scroll (`motor.js:331`), es `no_reproducible`.

| Paso | Regla |
|---|---|
| `clic` con `objetivo.indice` | centro de la intersección de la caja del botón (visible, `escena.botones` sin duplicados por índice) con `recorteDeAncestros` (`render/inspector.js:15`) y la pantalla; se verifica `buscarBoton(escena, cx, cy).destino === indice` (`:122`); si no: resultado `tapado` o `recortado`, **diferencia** frente a un bueno que pulsaba. Botón ausente o sin área: `no_reproducible` |
| `clic` con `objetivo: null` | `no_reproducible` (sin coordenadas válidas no se adivina) |
| `pulsar`, `cerrar` | independientes de la pantalla |
| `rueda` | scroll resuelto; punto = centro de su vista (`centro`, `headless.mjs:115`); mismas `muescas` |
| `tecla` | `api.tecla(nombre, {scroll: <id resuelto>})` |
| `arrastrar` | requiere `scroll` y `dy = hasta[1] - desde[1] ≠ 0`; `desde` = centro de la vista, `hasta` = `desde + (dx, dy)` grabados, `via` = `[desde[0], desde[1] + sign(dy)·(UMBRAL_ARRASTRE+1)]` (`render/entrada.js:3`, 6 px), para que un arrastre corto no se convierta en clic (`headless.mjs:166`). `dy = 0` o sin `scroll`: `no_reproducible` |

**Un paso `no_reproducible`** va a la traza como `resultado: {no_reproducible: '<motivo>'}`; no es diferencia por sí mismo, pero sí lo es si el bueno de esa pantalla lo tenía reproducible (D4); `objetivo_distinto` (`reproducir.mjs:69-71`) lo excluye. **Ticks:** `avanzar(max(0, tick - api.tick()))` corre **siempre antes** de resolver el paso; un paso no reproducible no consume los 2 ticks que sí consume `activar`/`pulsar`/`cerrar` (`headless.mjs:106,131,135`), así que los pasos siguientes ven antes el estado previo: cascada que el informe señala. El clic por centro no es el punto grabado y los botones animados siguen siendo el límite heredado de 5a (`sin_boton`).

## 8. CLI y salidas

`npm run regresion -- <carpeta> [--aprobar] [--pantallas grabada,movil] [--caso nombre] [--escenarios dir]` (script `regresion`, mismo patrón que `recorrido`, `package.json:23`). Un hijo por caso y pantalla (el singleton `sim` no se reejecuta, `headless.mjs:1-2`); el hijo emite **un único JSON** `{traza, listas}` (D16); el padre compara. Informe solo por `stdout`; no escribe nada fuera de `bueno/`.

- Sin `--aprobar`: nunca escribe. Falta el bueno de un caso/pantalla: diferencia «sin resultado aprobado».
- `--aprobar` (explícito): regraba `bueno/<pantalla>/` de lo elegido y lista los archivos cambiados; nunca implícito ni en `npm test`.
- Salidas (D15): **0** igual; **2** diferencias; **3** no comparable (entorno distinto); **1** entrada inválida (carpeta inexistente, recorrido inválido, pantalla o escenario desconocido; sin informe). Si hay 2 y 3, gana 2.

## 9. Comparación (D3, D15)

**Traza, exacta** (forma de 5a, `reproducir.mjs:66-98`): `resultado`, `objetivo_distinto`, `formulario`, `desplazamientos`, `resumen`, `nuevos.log`, `nuevos.noSimulado`, `formularios`, `errores`, `noSimulado`. **Informativos:** `huella` (se imprime si difiere), `retraso`, `versionTraza` compatible. **Lista de dibujo:** exacta tras el redondeo de §5 (sin tolerancia: textos, colores, texturas, orden, recorte, posición y tamaño, y el `sonido` del botón). Distinto número de pasos o distinta presencia de lista en un paso: diferencia. Un error del addon presente igual en el bueno cuenta como igual (0); uno nuevo es diferencia.

## 10. Informe

Determinista, español, sin rutas absolutas (relativo a la carpeta; errores por `sinRutas`, `sin_rutas.mjs:21`) ni relojes. Cabecera fija: «Evidencia del simulador, no validación de Bedrock», entorno (hermético sí/no, versión), y la tabla **medido / supuesto** (la pantalla `movil` entera es supuesto). Por caso, pantalla y paso, una línea por cambio con los campos de la traza (formulario, botón pulsado, desplazamientos, textos, `nuevos.log`, `noSimulado`, texturas ausentes —que salen en la lista como aviso de textura no disponible—, cajas movidas, `objetivo_distinto`). Resumen final: casos, pantallas, pasos comparados, iguales, distintos, no reproducibles, no comparables.

## 11. Fixtures sintéticos

Cinco carpetas en `tests/fixtures/sim/regresion/<caso>/` (tienda, misiones, bestiario, cosmeticos, sonidos), escritas desde cero, sin contenido de Mojang, herméticas (§3), de 3-6 pasos y menos de 256 KiB (bytes exactos) cada una. Tienda: lista, confirmar, cerrar. Misiones: pulsar, rueda, tecla. Bestiario: scroll con arrastre y textura ausente. Cosméticos: selección y confirmación. Sonidos: botones con sonido (solo se ve en la lista). Sirven de test y de ejemplo (sección corta en el `README` del simulador). Cuando se escriban se comprobará que dibujan sin cliente (el RP mínimo debe definir su propio formulario).

## 12. Tests

1. **Comparador** (`tests/sim_regresion_comparar.test.js`): cada tipo de diferencia; informativos ignorados; paso no reproducible según D4; distinto número de pasos; error del addon igual en el bueno; informe byte-idéntico y sin rutas.
2. **Objetivo y scroll** (`tests/sim_regresion_objetivo.test.js`): mismo `indice` en ambas pantallas; `tapado`/`recortado`; `objetivo: null`, `dy = 0`, scroll ausente → no reproducible; `resolverScroll` sobre ids reales `scroll_mouse`/`scroll_touch`; la cascada de ticks.
3. **Pantalla** (`tests/sim_layout.test.js` ampliado, `:18-26`): `movil-horizontal` válido con variables táctiles; presets PC y su `huella` sin cambios. Test de página (patrón de `tests/sim_inspector_pagina.test.js`): cambiar el preset reconstruye el entorno con las variables del preset.
4. **Hermético** (`tests/sim_regresion_hermetico.test.js`): misma traza y lista con y sin `WARLAND_BEDROCK_VERSION_DIR`, `WARLAND_SIM_RP_OVERRIDES` y `WARLAND_EXTERNAL_ROOT`; entorno distinto en el bueno → salida 3.
5. **Casos** (`tests/sim_regresion_casos.test.js`): los cinco en ambas pantallas contra su bueno (0); cambio de texto o posición → 2; carpeta inexistente → 1; sin bueno → 2; `--aprobar` solo en directorio temporal y segunda pasada → 0.
6. Sin regresión: `sim_scroll_guardia`, `sim_recorrido_*`, `npm test`.

## 13. Riesgos y límites

- **Sin píxeles en v1:** un fallo solo visual (fuente, 9-slice) no se ve; la lista cubre lo que el DOM recibe, no cómo lo pinta el navegador.
- **Pantalla móvil supuesta** (2400×1080, escala 3, variables táctiles): los buenos de `movil` no son representativos de un teléfono real; se cambian en un solo lugar.
- **Hermético sin vanilla:** no ejercita ramas `$touch` del JSON UI del juego (§3).
- **Dorados frágiles:** cambiar el router o una textura propia cambia `huella` y listas; el informe dice qué cambió y `--aprobar` es explícito y revisable en git.
- **Reproducción por objetivo no es fiel al humano** (§7) y puede dar cascada de ticks.
- **Un hijo por caso y pantalla:** unos 10 arranques en los fixtures; segundos.
