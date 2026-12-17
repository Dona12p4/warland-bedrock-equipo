# Proyecto 2: desplazamiento y entrada en la previsualización de menús: diseño

Fecha: 2026-12-17 · Estado: diseño v1 revisado (tras revisión de diseño y comprobación de addons reales), pendiente de plan de desarrollo · Familia del simulador de menús (`docs/superpowers/specs/2026-12-15-simulador-menus-design.md`). Inventario: SIMC-11 (prioridad alta, P0).

Marcas: **Decisión** = la tomó quien coordina mientras el usuario dormía; el usuario puede corregirla. Cada una indica el porqué y, si aplica, la alternativa descartada. Rutas relativas a `warland_api/`.

## 1. Intención y por qué

El simulador dibuja los formularios con el JSON UI del juego, pero un `scroll_view` se pinta **estático**: el contenido se recorta y no hay forma de ver ni pulsar lo que queda fuera (`tools/simulador/DIFERENCIAS.md`; `render/layout.js`: `recorta` en `nuevaCaja`). `input_panel`, `scroll_track` y `scrollbar_box` se tratan como `panel` sin semántica de entrada. Una lista larga parece correcta con sus primeras filas y nadie comprueba que la última se pueda alcanzar y pulsar.

Es una necesidad **genérica**: cualquier addon que use la biblioteca con una lista o texto largo la tiene. El motor no conoce nombres de addon, de pantalla ni de fila; todo sale de la estructura del JSON UI.

## 2. Qué se desplaza de verdad (lo comprobado)

Comprobado contra el código y los fixtures, no supuesto:
- En el layout actual, `esCont` (`layout.js:204`) solo reconoce `scroll_content` como **hijo directo** del `scroll_view`. En la biblioteca real el contenido es nieto: `scroll_view > *_port (clips_children) > *_content` (`tests/fixtures/rps/warland_ui/ui/warland_ui_diagnostic.json`, ~l. 1237-1243 y 1332-1333). Ahí el scroll `cuerpo` solo contiene texto; los botones del formulario están **fuera** del scroll.
- El único caso real con botones dentro de un scroll es el índice del Hogar de un addon de experiencias: `common.scrolling_panel` con `$scrolling_content` (stack de botones más factoría de filas). Su copia de prueba es `tests/fixtures/rps/experiencias/ui/warland_experiencias_hogar.json` (l. 36-69, panel de 86x137). `common.scrolling_panel` viene del cliente vanilla, no de los archivos del repo, y el simulador hoy no lo menciona: se resuelve desde el cliente vanilla en memoria.
- La lista de maderas del caso «nueve muebles» (Cesta, Abeto) **no desplaza**: sus filas van fijas en la ficha. Por eso ese caso se descarta como aceptación.

**Decisión: v1 cubre dos patrones.** (a) `common.scrolling_panel` vanilla con `$scrolling_content`; (b) el patrón de la biblioteca `scroll_view > *_port (clips_children) > *_content`. El contenido se **busca entre los descendientes** del scroll (sin entrar en otro `scroll_view` anidado); la vista es la **caja del `*_port`** (o del propio panel en (a)). Sin cliente vanilla, (a) no se puede resolver: se deja el dibujo estático actual con un aviso (`scrolling_panel sin cliente vanilla: sin desplazamiento`). Por qué: son los dos únicos patrones reales encontrados. Alternativa descartada: reconocer solo `scroll_content` hijo directo (no coincide con ningún caso real).

## 3. Objetivos, no objetivos y antiobjetivos

Objetivos de v1: desplazamiento vertical por rueda, arrastre de puntero/táctil y teclado simple; hit-test solo dentro de la zona visible; persistencia declarada; estado expuesto en headless; campo nuevo que señala botones fuera de vista.

No objetivos de v1 (recortados a propósito): scroll horizontal; inercia o física de gestos (el gesto mueve 1:1; la inercia del juego no está medida); scroll anidado encadenado (la rueda va al más interno bajo el puntero y en su tope no hace nada); modelo de foco y orden de Tab; alcanzar por teclado como comprobación; pulgar proporcional de la barra (la barra queda **estática** como hoy, para que `y = 0` siga idéntico bit a bit); campo `entrada` del escenario y constantes configurables; comercio y misiones sintéticos (quedan para una fase posterior); causa `tapado` en el hit-test.

Antiobjetivos: ninguna lógica por addon, título o nombre de nodo; no cambiar lo que recibe el addon; no tocar `dibujo/` ni `animacion/` ni sus hashes.

## 4. Modelo del estado de scroll

**Decisión: tabla `desplazamiento` aparte, indexada por el `id` de la caja del scroll, con el valor en píxeles del espacio UI; el layout lo recibe como entrada.** Por qué: `calcularLayout` es isomorfo y puro; un estado externo conserva eso y sobrevive a los re-render de la página (la tabla vive en `ui`, no en la escena). Alternativa descartada: guardar el offset en `caja.datos`, que se pierde en cada re-render.

- Valor: `{y, yMax, vista, contenido}`; `y` se recorta a `[0, yMax]` en cada cálculo y `yMax = max(0, contenido − vista)`. La altura `contenido` es la que calcula hoy el layout para el nodo de contenido (puede incluir filas ocultas de altura fija: supuesto declarado, ligado a SIMC-17).
- Aplicación: tras anclar, el layout desplaza el subárbol del contenido en `−y` con el `mover` existente. Con `y = 0` no hay desplazamiento y el resultado es idéntico al actual.
- La escena expone `escena.scrolls: [{id, nombre, y, yMax, vista, contenido}]`.
- El `id` de caja lleva el índice de hijo (`layout.js:203`): si cambia la estructura entre formularios, el id cambia y la posición se reinicia. **Es esperado** y queda documentado.

## 5. Entrada

Un módulo isomorfo nuevo (`render/entrada.js`) traduce eventos abstractos a cambios del estado; la página y headless no tienen reglas propias de desplazamiento. Constantes en un solo sitio, sin configuración por escenario.

- **Rueda**: una muesca = un número fijo de píxeles UI (constante única, supuesto declarado en la traza; sin medir contra el juego). Va al scroll más interno bajo el punto; en su tope no hace nada.
- **Puntero (ratón o dedo)**: mismos eventos de puntero para táctil. Hasta moverse un umbral fijo (6 px UI) es clic; pasado, es arrastre y el clic no se entrega. El contenido sigue 1:1 al puntero.
- **Teclado**: `Inicio`, `Fin`, `AvPág`, `RePág` y flechas arriba/abajo actúan sobre el scroll bajo el puntero o, si solo hay uno, sobre él. No hay foco ni orden de Tab en v1. En la página, las teclas solo se atienden con el puntero sobre `#lienzo`, para no chocar con `Escape` ni con las flechas de las pestañas del Studio.

## 6. Persistencia y reinicio

**Decisión: la tabla se indexa por el `id` de la caja del scroll y se vacía al cambiar el título del formulario sin marca.** No se usa `escena.ruta` (queda `undefined` sin enrutador o con varias rutas, `motor.js:335-342`) ni el número de botones. Por qué: es lo único estable y siempre disponible. Alternativa descartada: clave compuesta con ruta y número de botones (frágil y contradictoria con recortar al menguar).

- **Una sola regla** (decisión del controlador): la tabla está indexada por el `id` de la caja del scroll y **se vacía cuando cambia el título del formulario sin marca**, tanto en headless como en la página. Mismo título: la posición se **conserva**, también tras `cerrar()` y reabrir (caso «seleccionar una fila y volver»). `responder()` y la brecha de unos ticks sin formulario no vacían nada.
- Si el contenido mengua, se **recorta** a `yMax` y el layout reescribe en la tabla el valor recortado.
- Un cambio de estructura que altera el `id` de caja reinicia esa posición: esperado y documentado.
- No comprobado contra el juego: es una política del simulador, se documenta como tal en `DIFERENCIAS.md`.

## 7. Hit-test en headless; clic en la página

**Decisión: el hit-test por zona visible solo se implementa en headless; la página sigue decidiendo el clic con el DOM.** Por qué: la página ya recorta (`clip-path`, `dibujo_modelo.js`) y entrega el clic por `closest('[data-indice]')` (`dibujo.js`, fijado por `tests/sim_studio_estilos.test.js`); duplicar la decisión rompería esa interfaz. Una prueba compara los índices resultantes entre ambos caminos en el escenario de humo (omitida visiblemente sin navegador). Alternativa descartada: hit-test único en el módulo común también para la página (cambia el contrato de `pintar()`).

Regla en headless: el punto debe caer en la intersección de la caja del botón con los recortes de todos sus ancestros que recortan; gana el botón de mayor `capa`. Causas registradas: `ok`, `fuera_del_recorte`, `sin_boton`. La página aplica sobre `#lienzo` la doble escala (escala GUI y `transform: scale`) al convertir coordenadas; el módulo común trabaja solo en píxeles UI.

## 8. Pasos de escenario (compatible hacia atrás)

Todo opcional; un `pasos` sin estas llamadas se comporta como hoy. Se añaden a `api` en `headless.mjs`: `api.rueda(dy, {x, y})`, **un solo** `api.arrastrar(de, a)`, `api.tecla(nombre)`, `api.clic(x, y)` y `api.desplazamiento()` (devuelve `escena.scrolls`). `pulsar(indice)` queda igual. Cada acción de entrada reutiliza la escena ya construida (no recarga recursos en cada paso) y devuelve su traza de clic `{x, y, destino|null, causa}`; `clic` avanza 2 ticks como `pulsar`. Sin campo `entrada` en el escenario.

## 9. `botonesSinDibujar` y el campo nuevo

**Decisión: `botonesSinDibujar` conserva su significado actual sin tocar** (hoy «dibujado» = dentro de la pantalla, aunque recortado; `headless.mjs`). Por qué: `tests/sim_e2e.test.js` (regresión del cuaderno) exige `[]` y otros escenarios con botones recortados ganarían elementos. Alternativa descartada: hacerlo unión de tres causas.

Campo nuevo `fueraDeVista: [{indice, y_necesario}]`: botones cuya caja natural queda fuera del visor de un scroll y para los que existe `y ∈ [0, yMax]` que los deja dentro, **calculado por geometría**. Solo aparece cuando algún scroll visible tiene `yMax > 0` (no basta con que exista un `scroll_view`: casi todo formulario de la biblioteca lo tiene). `scrolls` aparece bajo la misma condición. Una fila de altura 0, `visible: false` o imposible de alcanzar **no** se clasifica en v1; no se declara accesible nada que no se haya calculado. Nota: el motor corta las ramas ocultas antes de crear botones (`motor.js:144,166`), por lo que clasificar «oculto por otra causa» exigiría cambiarlo y queda fuera.

## 10. Compatibilidad

Con `y = 0` en todos los scroll y sin eventos de entrada, layout, instrucciones de dibujo y traza son idénticos al estado actual. Los campos nuevos solo aparecen con algún `yMax > 0`; la barra no cambia. Los hashes fijados (`tests/sim_juego_basica_fijada.test.js`, perfil `basica`) pertenecen al rasterizador de animaciones, que este trabajo no toca. Prueba de guardia: renderizar cada escenario de `tools/simulador/escenarios/` antes y después con `y = 0` y comparar la traza completa.

## 11. Caso de aceptación

1. **Índice del Hogar** (fixture `tests/fixtures/rps/experiencias/ui/warland_experiencias_hogar.json`): se llega a la última fila con la rueda y con el arrastre; un clic fuera del recorte (`fuera_del_recorte`) no activa ninguna fila; `fueraDeVista` lista la fila antes de desplazar; seleccionar una fila y reabrir conserva la posición (política de la sección 6).
2. **Fixture sintético del patrón de la biblioteca** (`scroll_view > *_port > *_content`) con texto largo y con una lista de botones sintética: mismo código del motor, ningún nombre de fixture en `tools/simulador/render/` ni en `web/`.
3. Prueba de humo en navegador (Chromium sin interfaz, receta del README): rueda y arrastre alcanzan la última fila y los índices coinciden con los de headless; `skip` visible sin navegador.
Los fixtures sintéticos viven en `tests/fixtures/` y no se registran en `tools/simulador/escenarios/` (contaminarían `listarEscenarios()`, la Biblioteca del Studio y `tests/sim_catalogo_escenarios.test.js`). Para el navegador, `servidor.mjs` resuelve `/sim/` solo bajo `tools/simulador/`: la prueba de humo necesita que el servidor sirva escenarios desde `raices.escenarios` (trabajo del plan).

## 12. Riesgos

- `common.scrolling_panel` no está en el repo: su estructura exacta (qué nodo es contenido, qué caja es el visor) se debe leer del cliente vanilla en la primera tarea del plan; si no coincide con lo supuesto aquí, se ajusta antes de construir.
- La altura natural de las listas se dedujo del JSON UI vanilla y no está comprobada en el juego (SIMC-17); `yMax` hereda esa incertidumbre (se declara en la traza).
- La política de persistencia y la muesca de la rueda no están verificadas contra Minecraft.
- Colisión con el trabajo en paralelo sobre la página (SIMC-23): los cambios en `web/` se limitan a enganchar eventos al módulo común.
- Coste: un re-layout por evento de entrada; sin caché hasta que una medición lo pida.

## 13. Enfoques considerados

- **A. Estado externo + módulo de entrada isomorfo + layout que recibe el offset (elegido)**: una implementación para ambos caminos, trazas reproducibles; toca el layout en un solo punto.
- **B. Scroll nativo del navegador** (`overflow: auto`): barato en la página pero inexistente en headless y no define el hit-test del motor. Descartado.
- **C. Cuadros estáticos pregenerados por posición**: no sigue gestos ni conserva estado y explota con listas largas. Descartado.

## 14. Fuera de este diseño

Comercio y misiones sintéticos, foco y Tab, scroll anidado encadenado, barra proporcional, giro de modelos, inspector de clic y perfilado (SIMC-12 a SIMC-14).
