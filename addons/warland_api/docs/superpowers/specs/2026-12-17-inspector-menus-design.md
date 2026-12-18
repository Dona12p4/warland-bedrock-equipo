# Proyecto 4: inspector de menús en el simulador: diseño

Fecha: 2026-12-17 · Estado: diseño v2 (revisado tras egm-design y Neon; decisiones R1-R9 del coordinador), pendiente de plan · Familia del simulador de menús (`docs/superpowers/specs/2026-12-15-simulador-menus-design.md`). Inventario: SIMC-13 (P1), mitad «inspector». Rutas relativas a `warland_api/`.

Marcas: **Decisión** = la tomó quien coordina; el usuario puede corregirla. Cada una lleva su porqué y la alternativa descartada.

## 1. Intención y alcance

Hoy, si un control no aparece, sale recortado o no responde al clic, solo hay listas globales (`noSoportados`, `propiedadesIgnoradas`, `avisos`) y el `buscarBoton` de headless (`headless.mjs:127-141`, causas `ok`/`fuera_del_recorte`/`sin_boton`). El inspector responde a «¿qué hay en este punto y por qué se pulsa o no?», en la página y en headless, con una sola lógica. Es genérico: todo sale de la estructura del JSON UI y de la escena.

**Alcance (usuario, 2026-12-17, opción A):** solo inspector. Perfilado (ticks, dibujo, carga de recursos, repeticiones comparables) → punto 5.

**Fuera de v1** (R7): texto recortado (se muestra el texto resuelto y el nº de líneas; el desbordamiento real es sobre todo vertical o por recorte de ancestro, `layout.js:136-142` descarta `m.w/m.h`); bandera de CLI; humo en navegador; perfilado; hover en vivo; atajo de teclado; causa `deshabilitado` (`enabled` no está en `PROPIEDADES_SOPORTADAS`, `motor.js:12-19`); condiciones `variables` por caja (se funden en `props`, `catalogo.js:139-165`: el panel dice «condiciones ya resueltas»); edición de UI; afirmar fidelidad con el cliente.

## 2. Función compartida

**Decisión: `render/inspector.js` (isomorfo) exporta `inspeccionar(escena, x, y, pantalla?) → Inspeccion` (`pantalla = {w, h}` porque la escena no la guarda; sin ella nunca hay `fuera_de_pantalla`; headless la toma de `escenaActual()` y la página de `espacioUi`); es la única fuente de la regla de zona pulsable, de la causa y de los recortes. `buscarBoton` pasa a ser un envoltorio fino y sus salidas no cambian.** Porqué: en el proyecto 2 la regla se duplicó y divergió. Descartado: que la página use `elementsFromPoint` y headless la geometría (dos reglas).

```
Inspeccion = {
  punto: {x, y},
  causa: 'ok' | 'fuera_del_recorte' | 'sin_boton' | 'fuera_de_pantalla',
  objetivo: {indice, nombre, id} | null,
  avisos: ['posición animada: aproximado'?],
  pila: [ {id, nombre, tipo, estado,            // de arriba abajo
           caja: {x,y,w,h}, capa, recorte,      // px UI resueltos; recorte: sin clave = sin recorte, null = vacío
           offset, size,                        // props crudas ("100%", "@anim", undefined)
           texto?, lineas?,                     // texto resuelto y nº de líneas
           bindings, problemas, ignoradas,
           ref, archivo, cadena} ]              // procedencia (sección 3)
}
estado ∈ gana | tapado | recortado | fuera_de_vista (+ y_necesario) | no_recibe_clic | boton_sin_indice
```

Salida determinista: orden de claves fijo, sin `undefined`, números a 2 decimales, sin rutas absolutas.

## 3. Procedencia: fuera de banda, siempre

Hechos comprobados: `crearCatalogo` guarda `{ns, nombre, base, def}` sin archivo (`catalogo.js:25-31`); `renderizar` de `motor.js` reconstruye cada nodo con `{nombre, tipo, props, hijos, meta}` y **pierde `ref` y `problemas`** en todas sus salidas (`nodoOculto` :135, errores :148 y :163, `hoja` :169-179, retorno normal :224); las fábricas llaman otra vez a `catalogo.resolver` (:196, :207). Las cajas se crean en `layout.js:42` (`nuevaCaja`) y guardan el nodo de render como `caja.nodo`.

**Decisión: dos `WeakMap` fuera de la forma de los objetos, rellenados siempre, sin bandera ni segunda escena.** (1) `catalogo.js` exporta `origenDeNodo(nodoResuelto) → {archivo, cadena}`, relleno en `resolverEslabones`. (2) `motor.js` envuelve `renderizar` (la función interna se renombra; las llamadas recursivas y de fábrica pasan por el envoltorio) y registra `procedencia.set(nodoDeRender, {archivo, cadena, ref, problemas, ignoradas})`; exporta `procedenciaDe(caja)` = `procedencia.get(caja.nodo)`. `ignoradas` se calcula **por nodo** en el mismo bucle de `motor.js:180-183` (hoy se deduplica por nombre en `estado.propiedadesIgnoradas`, sin id de caja) y viaja al envoltorio en un `WeakMap` keyed por `meta`. Porqué: un `WeakMap` no se serializa ni se enumera, así que escenas, trazas y dorados son **byte-idénticos por construcción**, no por prueba de una bandera; el inspector consulta la escena viva (`ui.escena`) y no hay segunda escena que se desfase con cambios de formulario, scroll o textura tardía (`app.js:52, 87-95`). Descartado: bandera `procedencia` con segunda escena (el entorno crea un único catálogo, `entorno.js:13`, y el nodo ya pierde el dato en motor).

- **Cadena `@ref`**: los eslabones con `ref` que `cadena()` ya recorre (`catalogo.js:52-72`), **de la definición a la base más lejana** (el orden interno de `cadena()` es el inverso; el cuerpo en línea sin `ref` no entra; `x@ns.x` aparece dos veces); `ref` de cada uno es `ns.nombre`, también el vanilla (`common.button`). Un ciclo o referencia rota deja `problemas` y cadena parcial vacía.
- **Controles en línea** (`{ns, def: cuerpo}` sin `ref`, `catalogo.js:202,206`) no tienen entrada en `defs`: `resolverEslabones` recuerda además el `archivo` del eslabón que aporta `controls` (junto a `nsControles`/`origenControles`, :114-120) y lo pasa a `resolverEntrada`; su `archivo` es el de la definición dueña.
- Nodos ocultos (`nodoOculto`) no tienen procedencia: no salen en la pila.

## 4. Transporte del archivo de origen

**Decisión: `cargarRecursosUi` devuelve `origenes: string[]` paralelo a `documentos` (misma longitud y orden), con `<addonId>:<ruta relativa>` (p. ej. `exp:ui/archivo.json`), fuera de `huella`; `crearEntornoRender` y `crearCatalogo` aceptan `origenes` opcional.** Porqué: `/api/ui` envía `JSON.stringify(recursos)` (`servidor.mjs:171-179`) y `app.js:252-258` reconstruye el entorno desde ese JSON; un `Map` por identidad se serializaría a `{}`. Headless usa la misma función (`headless.mjs:65-68`). Descartado: `Map<documento, ruta>` (se pierde en el JSON).

- Los documentos vanilla (`cargarUiVanilla`, `cliente_vanilla.mjs:115-133`) devuelven JSON sin nombre: la función pasa a devolver también `nombres` (entrada del paquete, sin rutas del equipo); origen `vanilla:<entrada>`. El inspector nunca emite contenido vanilla, solo el nombre del control y del archivo.
- El `server_form.json` combinado en memoria (`recursos.mjs:171-173`) → `generado`.
- Nunca rutas absolutas ni de `tmp`; prueba en `tests/sim_servidor.test.js` (ya vigila `huella` y rutas) con la clave nueva.

## 5. Zona pulsable, causa y estado por caja

Comprobado: la página pone `pointer-events: none` a todo lo que no es botón (`dibujo.js:65`) y entrega el clic por `closest('[data-indice]')` (`dibujo.js:88,103`); el orden es el del DOM, `instruccionesDibujo` por `capa` y luego orden de documento (`dibujo_modelo.js:290`); solo los `button` con índice entran en `escena.botones` (`motor.js:214-215`) y un `button` sin índice ni genera nodo DOM (`dibujo_modelo.js:261`). `buscarBoton` coincide: recorte de ancestros, mayor `capa`, a igualdad el último.

**Decisión: la causa global se calcula exactamente como hoy; `tapado`, `fuera_de_vista` y similares son el estado de cada caja en la pila, no la causa.** `causa`: `ok` (hay objetivo); `fuera_del_recorte` (hay botón cuya caja contiene el punto pero ningún recorte de ancestro lo deja pulsable); `sin_boton`; y `fuera_de_pantalla`, nueva, solo en `Inspeccion` (el envoltorio `buscarBoton` la devuelve como `sin_boton`, como hoy). Porqué: con dos botones válidos solapados el de arriba **sí** recibe el clic (`activar` pulsa), así que `tapado` como causa global contradiría el objetivo no nulo; y un botón A válido más otro B recortado en el mismo punto da hoy `ok` (`headless.mjs:137-138`). Descartado: lista lineal de causas con `tapado` y `fuera_de_vista` evaluadas antes de `ok` (rompe `tests/sim_scroll_headless.test.js` (b), (e), (h)).

Estado por caja: `gana` (el objetivo); `tapado` (otro botón válido con mayor `capa`/orden, «tapado por <nombre>»); `recortado` (zona vacía por recorte); `fuera_de_vista` (recortada por un `scroll` de `escena.scrolls`; lleva `y_necesario`, con la fórmula de `fueraDeVista`, `headless.mjs:109-121`, que pasa a `inspector.js` y headless reutiliza sin cambiar su salida); `no_recibe_clic` (imagen, panel…: así lo decide la página); `boton_sin_indice`. Nota: `escena.scrolls` solo existe con algún `yMax > 0` (`motor.js:309-310`).

## 6. Recortes

**Decisión: la intersección de recortes de ancestros sale de `headless.mjs:128-134` a `inspector.js` y headless la usa.** Contrato: `undefined` = sin recorte, `null` = intersección vacía (el de headless hoy; en la `Inspeccion` serializada, `recorte` sin clave = sin recorte). Unidades: px UI (la página convierte con `escalaGui × k`, `entrada_pagina.js:34-37`; `dibujo_modelo.js` calcula aparte en px de pantalla y no se toca). Porqué: una sola intersección evita la tercera copia. Descartado: guardar el rectángulo en `layout.js` (`caja.recorta` es booleano, `layout.js:44`; cambiaría la forma de la caja y los dorados).

## 7. Animaciones

**Decisión: v1 inspecciona el layout estático (el mismo que headless); sin parámetro `estados`.** Si alguna caja tiene `datos.anims` o `datos.animProps`, `avisos` incluye «posición animada: aproximado» y el panel lo muestra. La documentación dice: el clic real de la página lo decide el DOM (`entrada_pagina.js:2`, con posición, tamaño y `clipRatio` animados, `dibujo_modelo.js:163-196`); el inspector **predice**. Porqué: reproducir `propios`/`clipRatio` duplica lógica de página. Descartado: aceptar `estados` y reaplicar el movimiento animado.

## 8. Página

Módulo `web/inspector_pagina.js` (isomorfo en reglas: sin `innerHTML`/`cssText`/`node:*`, lo comprueba el guardia existente; importa `../render/inspector.js`). Recibe `{lienzo, marco, escena, escalaGui, factor, panel, activo}` como `enlazarEntrada`. **Decisión: solo clic en v1.**

- Botón conmutador «Inspeccionar» en `#barra` (`aria-pressed`). Con el modo activo, un listener en **captura** sobre `#lienzo` frena `click`, `pointerover` y `pointerout` (los hover y el clic no llegan a `pintar()`, `dibujo.js:85-108`). `pointerdown/up` **no** se frenan: están en `lienzo` en fase burbuja junto a los de `entrada_pagina.js` y frenar uno frena al otro, así que el arrastre dejaría de desplazar; el estado «pressed» puede verse y, con `pointerout` frenado, el botón queda en `hover`: al salir del modo el módulo despacha un `pointerout` sin `relatedTarget` sobre cada `[data-indice]`. La rueda sigue desplazando (decisión R6, documentada). Un clic que termina un arrastre ya trae `defaultPrevented` (`alClic`, `entrada_pagina.js:63`): el inspector lo ignora.
- El clic fija la inspección (panel) hasta otro clic o salir del modo. La caja se localiza **por geometría** con `inspeccionar(ui.escena, x, y)`, no por el DOM (la mayoría de cajas no existen en él).
- `Esc` con el modo activo: listener en `window` en captura con `preventDefault()` que sale del modo; como `accionEscape` ignora eventos con `defaultPrevented` (`studio_modelo.js:82`), no se cierra el formulario. Sin modo activo, `Esc` cierra el formulario como hoy (`studio.js:194-208`).
- Resaltado: dos `div` hermanos de `#lienzo` dentro de `#marco` (`position: relative`, `studio.css:279`), no dentro del lienzo (cada repintado estructural vacía el contenedor, `dibujo.js:114`); `pointer-events: none`; se recolocan con `escalaGui × k` al repintar o cambiar preset/escala. Colores de las variables de `studio.css`.
- Accesibilidad mínima: conmutador enfocable con `aria-pressed`; el resumen va a una región `aria-live="polite"` **solo al fijar con clic**; el panel es texto plano (`textContent`).
- Rendimiento: sin modo activo no se registra nada y no se calcula nada; con él, una inspección por clic sobre la escena viva.

```
Inspeccionar [x]   Esc sale          punto 132,64
────────────────────────────────────────────────
boton_comprar                  ns.boton_base
  archivo  tienda:ui/tienda.json   (`<addonId>:ruta`)
  cadena   ns.boton_comprar < ns.boton_base < common.button
  caja 120,58 64x20 · capa 3 · recorte 0,0 128x96
  offset [0,"50%"] · size [64,20]
  bindings #visible, #text   ignoradas: gamma
  problemas (ninguno)        texto "Comprar" · 1 línea
────────────────────────────────────────────────
Pulsable: sí → botón 2 (boton_comprar)  (ok)
  o  No: fuera del recorte / sin botón / fuera de pantalla
Pila (arriba → abajo)
  1 boton_cerrar   capa 4   gana
  2 boton_comprar  capa 3   tapado por boton_cerrar
  3 fila_8         capa 2   fuera de vista (y 40)
  4 fondo          capa 0   no recibe clic
posición animada: aproximado   (solo si hay animaciones)
```

El detalle de arriba es el del objetivo (`objetivo ?? pila[0]`); el botón se nombra por su control, no por su texto (la `Inspeccion` no lo guarda); sin pila no hay encabezado «Pila».

**Texto único:** `render/inspeccion_texto.js` (`formatearInspeccion`, sin `node:*`) lo usan headless y el panel de la página; la página no arma líneas aparte (`web/` no puede importar `.mjs`).

## 9. Headless

**Decisión: paso `api.inspeccionar(x, y)` que devuelve el objeto `Inspeccion`; no escribe en la traza, no mueve el puntero y no toca la tabla de scroll; un formateador puro (`formatearInspeccion`, en `render/inspeccion_texto.js`, como `formatExplain`, `tools/router/explain.mjs:48-73`) da el texto.** Porqué: agentes y Codex necesitan JSON estable; el texto es presentación. `escenaActual()` (`headless.mjs:61-74`) ya recalcula la escena con la tabla, y `aplicarDesplazamientos` escribe en la tabla solo si la clave existe (`layout.js:310`), sin efecto nuevo. Descartado: entrada automática en la traza y bandera de CLI (cambian el formato de la traza y `cli.mjs` no reenvía más banderas).

## 10. Aislamiento de salidas existentes

Procedencia fuera de banda (sección 3): ninguna escena, traza, `resumenDibujo` ni instrucción de dibujo cambia. `/api/ui` gana la clave `origenes` (fuera de `huella`). Sin modo activo la página ejecuta el mismo código que hoy.

## 11. Pruebas

- `tests/sim_inspector.test.js`: escenas sintéticas (como `tests/helpers/escena_scroll.mjs`), una por causa y por estado de pila; recortes anidados; dos botones solapados; botón A válido + B recortado; botón sin índice; determinismo.
- Procedencia: cadena de tres niveles, ciclo, control en línea, `generado`, ruta relativa; `ignoradas` por caja con nombres repetidos; sin `origenes` el catálogo funciona igual.
- Bytes: ampliar `tests/sim_scroll_guardia.test.js` (dorados) con la aserción de que escenas y trazas no cambian (sin tocar los dorados).
- Headless (`tests/sim_inspector_headless.test.js`, proceso hijo como `sim_scroll_headless.test.js`): `inspeccionar` coincide con `activar` en una rejilla; no mueve el puntero ni la tabla; las pruebas existentes de `sim_scroll_headless` siguen intactas.
- Página (`tests/sim_inspector_pagina.test.js`, lienzo simulado como `sim_scroll_pagina.test.js`): modo apagado sin listeners; encendido, el clic no llama `alPulsar` ni cambia hover; rueda y arrastre siguen; clic tras arrastre se ignora; `Esc` sale del modo y no cierra.
- Guardia de `web/`: `tests/sim_studio_vistas.test.js` ya escanea todos los `web/*.js` (sin `innerHTML`/`cssText`/`node:*`/`.mjs`); solo hay que ver que pasa.
- `sim_servidor.test.js`: `origenes` paralelo a `documentos`, sin rutas absolutas, `huella` igual.

## 12. Documentación

`tools/simulador/README.md`: sección «Inspector». `tools/simulador/DIFERENCIAS.md`: explica el modelo del simulador, no al juego; predice el clic de la página; «tapado» solo por otro botón; posición animada aproximada; condiciones ya resueltas. `docs/PENDIENTES.md` lo actualiza quien coordina; no forma parte del plan.

## 13. Enfoques considerados

1. **(elegido) Función pura compartida + procedencia fuera de banda (`WeakMap`) + `origenes` paralelo en `/api/ui`.** Una regla; salidas existentes intactas por construcción.
2. **Bandera `procedencia` con segunda escena y `origen` en los nodos.** Descartado: el catálogo es único, el nodo pierde el dato en motor y la segunda escena se desfasa.
3. **Inspector en el DOM de la página y hit-test geométrico aparte en headless.** Más rápido de escribir; repite la divergencia del proyecto 2.

## 14. Riesgos

- Envolver `renderizar` toca el corazón del motor: la primera tarea del plan lo cubre con el guardia de bytes antes de usar el dato.
- La fórmula `y_necesario` descarta casos (altura mayor que la vista, ancho parcial): en esos la pila los marca como `recortado` (`render/inspector.js`), no como `fuera_de_vista`.
- El perfilado (punto 5) podrá reutilizar `Inspeccion` para atribuir tiempos a cajas.
