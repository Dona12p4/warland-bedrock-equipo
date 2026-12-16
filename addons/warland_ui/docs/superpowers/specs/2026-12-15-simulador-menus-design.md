# Simulador de menús Warland: diseño

Fecha: 2026-12-15 · Estado: diseño con enfoque elegido por el usuario, pendiente de plan de desarrollo · Es el "previsualizador fuera de Minecraft" que el plan de Warland UI dejó para una versión posterior.

Marcas usadas en todo el documento:
- **[decisión del usuario]**: lo dijo o eligió el usuario.
- **[propuesta de Claude]**: lo propuso Claude; el usuario puede corregirlo.
- "(nuevo)" tras una ruta: todavía no existe; se crea al construir.

Convención de rutas: salvo indicación, son relativas a `warland_ui/` del worktree de Warland UI. Las rutas `experiencias/…` y `venue/…` viven en el repo principal, `<raíz externa>` (no en el worktree), y son de solo lectura para este proyecto. El script de compilación de Experiencias es `experiencias/addon/tools/build.py`; Venue compila a `venue/addon/behavior_packs/scripts`. Los vídeos de prueba están en `warland_ui/` del repo principal.

## 1. Intención y por qué

Hoy lo que más tiempo cuesta al crear menús es el **diseño y las mecánicas**, no el código del servidor. Para ir viendo cómo queda, Codex genera a mano páginas HTML (`experiencias/AL_VOLVER.html`, `experiencias/MI_ACUARIO.html`, `experiencias/PRIMER_LANCE.html`). Esas páginas **no son el menú real** y **no se actualizan solas**: son un dibujo paralelo que se desincroniza del JSON UI y del código del addon. Probar de verdad exige desplegar al servidor de pruebas, reiniciar y entrar al juego.

El origen es una propuesta de Codex ("un sistema de previsualización fuera de Minecraft"), aplazada en el plan de Warland UI (`docs/superpowers/plans/2026-12-15-warland-ui.md`, sección de fuera de alcance, línea ~561).

**[decisión del usuario]** La vista previa debe servir para:
1. **Probar cómo funciona**: pulsar botones, navegar, volver, cerrar, ver qué pasa con el estado.
2. **Ver cómo se vería en el juego**: con el JSON UI real y las texturas reales del addon.
3. **Menús futuros, no solo los actuales**: no es una herramienta para el cuaderno y Venue; es para cualquier menú de los addons de Dark, sobre todo las UIs nuevas que aún no existen. El cuaderno y el Bestiario/Agenda de Venue son solo los **primeros casos de validación** (los ejemplos reales más difíciles), no el objetivo.

**[propuesta de Claude]** Para que se cumpla sin trabajo manual, el simulador ejecuta el código real del addon y dibuja el JSON UI real. Así la vista previa es el menú de verdad y se actualiza al recompilar. Para menús nuevos, el generador de piezas de Warland UI (`tools/ui`) y el simulador forman un ciclo corto: se diseña con el generador y se ve fiel sin entrar al juego.

## 2. Usuarios

- **Dark (el usuario) y Codex** **[decisión del usuario]**: quienes construyen menús de los addons de Dark (Experiencias, Venue, Sports y los nuevos).
- **Otros creadores** **[decisión del usuario]**: los addons del equipo (Cajero, base…) no se tocan, pero el sistema debe ser fácil de adoptar por otros: un escenario nuevo se escribe y mantiene con poco esfuerzo.

## 3. Objetivos, no-objetivos y antiobjetivos

### Objetivos
- **[decisión del usuario]** Abrir un menú real fuera de Minecraft, pulsarlo y navegarlo.
- **[decisión del usuario]** Verlo dibujado con aspecto cercano al del juego.
- **[decisión del usuario]** Valer para cualquier menú de los addons de Dark, incluidas las UIs futuras.
- **[propuesta de Claude]** Entrada genérica: cualquier addon cuyos menús usen el SDK de Warland UI o `ActionFormData`/`MessageFormData`/`ModalFormData` a secas se puede previsualizar escribiendo un escenario. **Cero código por addon dentro del simulador.**
- **[propuesta de Claude]** Los menús nuevos son ciudadanos de primera: **cada bloque del generador de piezas se dibuja completo en el simulador** y tiene su prueba de render (sección 8), de modo que diseñar con el generador da una vista fiel sin entrar al juego.
- **[propuesta de Claude]** Flujo de arranque de un menú nuevo: `npm run simular -- --nuevo <addon>/<interfaz>` (nuevo) crea escenario y diseño mínimo desde plantilla (sección 7).
- **[propuesta de Claude]** Funciona con menús ya existentes sin que Codex cambie su forma de escribirlos; se actualiza solo al recompilar o cambiar el RP.
- **[propuesta de Claude]** Usa el `server_form.json` combinado que genera Warland UI, de modo que la ruta elegida es la del juego.

### No-objetivos **[propuesta de Claude]**
- Exactitud al píxel con el juego.
- Simular el mundo 3D, entidades, partículas o física.
- Sustituir la prueba en el juego: sigue siendo la validación final.
- Tocar addons del equipo.
- Publicar en internet.

### Antiobjetivos (se considera fallo si ocurre) **[propuesta de Claude]**
- El simulador dice "funciona" y en el juego no. Mitigación: avisos visibles de lo no simulado y lista de diferencias conocidas (secciones 9 y 12).
- Obliga a Codex a reescribir o adaptar sus menús para que el simulador los entienda.
- Aparece código específico de un addon dentro del simulador (se rompe la genericidad).
- Copia recursos de Mojang al repositorio.

## 4. Restricciones

- **[decisión del usuario, reglas de trabajo vigentes]** No se modifica Experiencias (es de Codex) ni ningún addon del equipo. Los escenarios importan el addon en solo lectura por ruta.
- **[decisión del usuario]** Nada se instala en el servidor de Minecraft ni cambia el contenido de ningún pack desplegado. Solo local.
- **[propuesta de Claude]** Servidor HTTP en `127.0.0.1`, sin salida a internet.
- **[decisión de Claude]** Sin recursos de Mojang en el repo ni en la salida del simulador (texturas, fuentes, JSON UI vanilla). Los recursos vanilla se leen en tiempo de ejecución desde el cliente local (sección 8, "Cliente vanilla"), que en la máquina de Dark y Codex está instalado.
- **[propuesta de Claude]** ES modules sin bundler: el ecosistema usa `tsc` (target ES2022, NodeNext, `"type": "module"`, imports relativos con `.js`; ver `package.json`). El simulador carga esos `.js` tal cual en el navegador.
- **[propuesta de Claude]** Mismas versiones de API que Warland UI: `@minecraft/server` 2.12.0 y `@minecraft/server-ui` 2.0.0 (`package.json`). Los módulos simulados imitan esas firmas y se pueden contrastar con `node_modules/@minecraft/*`.
- **[propuesta de Claude]** Las pruebas del simulador no dependen de un navegador (sección 11).

## 5. Enfoques

| | Idea | Ventajas | Costes |
|---|---|---|---|
| **A (elegido)** | Simulador web que ejecuta el código REAL del addon con Minecraft simulado y dibuja el JSON UI real con texturas reales | Funciona con menús existentes y futuros; Codex no cambia de método; se actualiza solo | Proyecto grande; parecido alto pero no exacto al píxel |
| B (descartado) | Formato declarativo propio de menús del que salen JSON UI y vista previa | Fidelidad entre ambos por construcción | Deja fuera el cuaderno y la Agenda ya escritos; obliga a Codex a cambiar de método |
| C (descartado) | Grabar menús desde el servidor de pruebas | Fidelidad real | Necesita servidor; interactividad mala; sirve para revisar, no para diseñar |

**[decisión del usuario]** Elige A. Razón: es la única que ataca el problema dicho (diseño y mecánicas) sin cambiar cómo trabaja Codex y con vista previa que no se desincroniza.

## 6. Arquitectura **[propuesta de Claude]**

Todo vive dentro de Warland UI como herramienta: `tools/simulador/` (nuevo). Comando `npm run simular -- <escenario>` (nuevo, a añadir a `package.json`): levanta el servidor local y abre el navegador.

Piezas:

1. **Servidor local + import map** (`tools/simulador/servidor.mjs`, nuevo). Node, solo localhost. Sirve la página, los `.js` compilados del addon, el RP y las texturas. Genera un import map que sustituye `@minecraft/server` y `@minecraft/server-ui` por los módulos simulados. Sin bundler.
2. **Minecraft simulado** (`tools/simulador/mc/server.js`, nuevo), ver tabla de la sección 9.
3. **server-ui simulado** (`tools/simulador/mc/server-ui.js`, nuevo): `ActionFormData` (y `MessageFormData`/`ModalFormData`) cuyo `show()` devuelve una promesa que se resuelve cuando el usuario pulsa en la página. X/Esc devuelve `canceled` con razón `UserClosed`. `uiManager.closeAllForms` cierra lo abierto.
4. **Coordinador real**: se carga también el BP de Warland UI real (`addon/behavior_packs/scripts/…`, coordinador y SDK) para que `busy`, `revoke` y `lease` se comporten igual. `sdk/bedrock.ts` es el único archivo del SDK que importa Minecraft (`ScriptEventSource`, `system`, `world`, `ActionFormData`); `protocol`, `runtime` y `tokens` son puros. `system.sendScriptEvent` simulado entrega a los suscriptores de `scriptEventReceive`.
5. **Escenarios** (`tools/simulador/escenarios/*.mjs`, nuevo): sección 7.
6. **Motor JSON UI** (`tools/simulador/render/`, nuevo): sección 8.
7. **Panel lateral** (`tools/simulador/web/panel.js`, nuevo): datos del jugador y del mundo editables, registro de chat/actionbar/sonidos, llamadas no simuladas, eventos del coordinador, botones "reiniciar" y "disparar evento".
8. **Recarga en caliente**: vigila los `.js` compilados y el RP; recarga conservando el estado cuando es posible (F4).
9. **Arranque de menú nuevo** (`tools/simulador/nuevo.mjs`, nuevo): sección 7.

Flujo: el escenario importa el módulo del addon y lo abre; el addon llama a `ActionFormData.show()`; el simulador toma título, cuerpo y botones; el motor JSON UI elige la ruta evaluando el `server_form.json` combinado igual que el juego (reutilizando `tools/router/condition.mjs`, que ya evalúa expresiones de binding sobre `#title_text`) y dibuja; el clic resuelve la promesa y el addon continúa.

**Genericidad:** el simulador no sabe de Experiencias, Venue ni Sports. Solo conoce (a) las APIs de `@minecraft/*` que simula, (b) el contrato del título con marca de Warland UI y (c) el JSON UI. Todo lo específico de un addon vive en su escenario.

## 7. Escenarios y menú nuevo

### Escenarios **[propuesta de Claude]**
Un escenario dice qué módulo importar, cómo abrir el menú y qué datos tiene el jugador y el mundo al empezar. Los de addons ajenos a Warland UI viven en `tools/simulador/escenarios/` (por ejemplo `exp_journal.mjs`, nuevo) e importan el addon por ruta de solo lectura, así que no se toca el código de Experiencias. Codex puede añadir los suyos con la plantilla (`tools/simulador/escenarios/_plantilla.mjs`, nuevo) y la guía (`tools/simulador/README.md`, nuevo).

Campos (el nombre exacto lo fija quien construya, sección 16):
- `nombre`, `descripcion`.
- `addon`: ruta a los `.js` compilados y a la raíz del RP.
- `rutas`: RP que entran en el `server_form.json` combinado (por defecto el de Warland UI más el del addon, como hace `npm run router`).
- `jugador`: `id`, `name`, `dimension`, propiedades dinámicas, inventario simple.
- `mundo`: propiedades dinámicas, hora (tick), fase lunar.
- `arranque`: función que registra lo que el addon registraría en `startup` (p. ej. comandos personalizados).
- `abrir`: función que abre el menú.
- `pantalla`: preset y escala GUI iniciales.

Ejemplo (el único cuerpo de código del documento):

```js
// tools/simulador/escenarios/exp_journal.mjs (nuevo)
export default {
  nombre: 'exp_journal',
  descripcion: 'Cuaderno de Experiencias, página inicial, jugador con 3 peces',
  addon: {
    scripts: '../../../../../warland_3/experiencias/addon/BP/scripts',
    rp: '../../../../../warland_3/experiencias/addon/RP',
  },
  jugador: {
    id: 'sim-1', name: 'Dark', dimension: 'overworld',
    propiedades: { 'exp:peces': 3 },
    inventario: [{ tipo: 'minecraft:fishing_rod', cantidad: 1 }],
  },
  mundo: { tick: 6000, faseLunar: 0, propiedades: {} },
  pantalla: { preset: 'pc-1080p', escalaGui: 3 },
  async abrir({ importar, jugador }) {
    const { openJournal } = await importar('bedrock/JournalUI.js');
    await openJournal(jugador);
  },
};
```

Notas:
- `importar` resuelve relativo a `addon.scripts` y pasa por el import map.
- El cuaderno entra por `experiencias/addon/src/bedrock/JournalUI.ts::openJournal`, que usa `JournalSession.ts` (`JournalPage {id, render(screen)}`; `JournalScreen` con `title`, `body`, `button(label, action, icon)`, `push`, `replace`, `back`, `close`). El compilado vive en `experiencias/addon/BP/scripts/bedrock/`.
- Venue compila a `venue/addon/behavior_packs/scripts/`.

### Flujo "menú nuevo" **[propuesta de Claude]**
`npm run simular -- --nuevo <addon>/<interfaz>` (nuevo) crea, desde plantilla:
- un escenario mínimo en `tools/simulador/escenarios/<addon>_<interfaz>.mjs`;
- un diseño mínimo: un `.ui.json` de entrada para el generador (formato de `tools/ui/`, ver `tests/fixtures/ui/*.ui.json`) con una página básica, y el código de apertura de ejemplo usando el SDK;
- y lo abre ya en el navegador.

Así un menú nuevo se itera en el simulador desde el primer minuto: se edita el `.ui.json`, se regenera con `npm run ui` y la página se actualiza (recarga en caliente, F4; hasta entonces, recargar a mano). Cuántos archivos crea y dónde van los pone quien construya (sección 16); la regla firme es que no escribe fuera de `warland_ui/` ni dentro de un addon del equipo, salvo que Dark indique un addon propio como destino.

## 8. Motor JSON UI **[propuesta de Claude]**

### Alcance
El motor soporta **el subconjunto que usa el generador de piezas (`tools/ui`) más lo que usan los menús reales de Warland**, y **crece según lo necesiten los menús nuevos**. Es un motor propio, no una réplica completa del de Mojang.

### Lo que usa el generador (verificado en el repo)
- Bloques básicos, `BASIC_BLOCK_TYPES` en `tools/ui/schema.mjs` (9): `page`, `group`, `header`, `buttonList`, `cardGrid`, `tabs`, `imageSlot`, `textBody`, `backBar`.
- Bloques del catálogo, claves de `catalogValidators()` en `tools/ui/catalog_schema.mjs` (11): `homeBook`, `detailCard`, `referenceText`, `illustratedCells`, `recipeDiagram`, `shopGrid`, `confirmPurchase`, `slotGrid`, `welcomeNotice`, `progressBar`, `achievementBadge`.
- Propiedades comunes (`COMMON_KEYS`): `size`, `offset`, `anchor`, `layer`, `anim`, `visibleWhenTitleHas`, `visibleWhenTitleLacks`. Anclajes (`ANCHORS`): los 9. Tipos de animación declarables (`ANIM_TYPES`): `alpha`, `offset`, `size`, `uv`, `color`, `flip_book`, `aseprite_flip_book`, `wait`, `clip`.

**Requisito de prueba [propuesta de Claude]:** cada uno de los 20 tipos de bloque tiene su prueba de render (entrada mínima y entrada completa del catálogo: se genera el JSON UI, el motor lo dibuja, y la prueba verifica que no queda ningún nodo "no soportado" y que la estructura de nodos y los textos esperados están presentes). Un bloque nuevo del generador no se da por terminado sin su prueba de render. **[decisión de Claude]** Los nueve tipos de `ANIM_TYPES` (`alpha`, `offset`, `size`, `uv`, `color`, `flip_book`, `aseprite_flip_book`, `wait`, `clip`) son obligatorios en el motor, cada uno con su prueba en F2, los emita ya algún bloque o no.

### Lo que usan los menús reales (cifras)
| Archivo | Líneas | Nodos principales |
|---|---|---|
| `experiencias/addon/RP/ui/server_form.json` (cuaderno) | 5383 | image 118, panel 35, label 24, button 21, collection_panel 4 (`form_buttons`), stack_panel 3, factory 1 |
| `venue/addon/resource_packs/ui/server_form.json` | 665 | image 22, panel 3, label 1, stack_panel 1, factory 2 |

Bindings del cuaderno: `#title_text`, `#form_button_text`, `#form_button_texture` (con `_file_system`), `#form_button_contents`, `#text`, `#form_text`. Animaciones del cuaderno: alpha 11, size 4. Venue: offset, alpha y size, y muchas condiciones sobre `#title_text`. Ambos usan además `keep_ratio`, `bilinear`, `font_scale_factor`, `sound_name` en `button_mappings` y `clips_children`. El cuaderno no usa `uv`, `flip_book`, `nineslice`, `scroll_view` ni `grid`.

### Subconjunto base soportado
- Tipos: `panel`, `image`, `label`, `button`, `stack_panel`, `collection_panel`/factory `form_buttons`.
- Layout: anclajes, `offset`, `size` en `%`, `px`, `"fill"` y `"default"`, `layer`, `keep_ratio`, `clips_children`, `bilinear`, `font_scale_factor`.
- Bindings y expresiones: variables `#`, `visible`/`ignored` con expresiones, resta de strings e igualdad; se reutiliza y extiende `tools/router/condition.mjs`.
- Animaciones: los nueve tipos de `ANIM_TYPES` (arriba), con prueba cada uno.
- Interacción: `button_mappings`, estados hover/pressed, `sound_name` (solo registro en el panel).
- Carga: `server_form.json` combinado de Warland UI (`tools/router/generate.mjs`), `_ui_defs.json` del RP del addon y texturas reales del RP.

### Lo no soportado
Se dibuja una **caja punteada con aviso visible** y se anota en el panel ("elemento X de tipo Y no soportado"); nunca se oculta. Cuando un menú nuevo necesita algo no soportado, el aviso es la señal para ampliar el motor (y añadir su prueba).

### Cliente vanilla, texturas y letra
- **Cliente vanilla [decisión de Claude]:** está instalado en la máquina donde trabajan Dark y Codex, vía Bedrock on Linux (flatpak), hoy versión 1.26.65.1: `~/.var/app/io.github.wyze3306.BedrockOnLinux/data/bedrock-on-linux/games/release/<versión>/data/resource_packs/vanilla/__brarchive/ui.brarchive` (más `vanilla_base`).
- El simulador incluye un **lector de `brarchive`** y lee en ejecución la UI vanilla (`common`, `common_buttons`, la factoría `long_form`/`form_buttons` de `server_form`, `scrollbar`, etc.) y las texturas vanilla, de forma local. Localiza solo la carpeta de versión más reciente, con override por configuración o variable de entorno. **Nunca copia archivos de Mojang al repo ni a la salida.**
- **El cliente es OBLIGATORIO para el modo fiel de F2 y F3**: los criterios de fidelidad lo suponen. Sin cliente el simulador sigue funcionando con sustitutos simples y muestra el aviso "modo sin cliente: fidelidad reducida"; en ese modo los criterios de fidelidad no aplican.
- Riesgo: el servidor de pruebas es 1.26.70 y el cliente 1.26.65.1 (desfase de versión); lo visto puede diferir del juego en el servidor.
- **Texturas [decisión de Claude]:** los RP de Experiencias y Venue tienen 0 archivos TGA (comprobado). Se soporta PNG; se añade un decodificador TGA solo si las texturas vanilla referenciadas lo necesitan (decisión menor de quien construya).
- Letra: fuente pixelada con licencia abierta incluida en el repo (no la de Mojang).
- Pantallas: presets (PC 1920×1080 con escala GUI típica, móvil) y escala seleccionable.

## 9. Qué se simula y qué no **[propuesta de Claude]**

| Área | Estado | Detalle |
|---|---|---|
| Dynamic properties (mundo y jugador) | Simulado | En memoria, editables desde el panel |
| `system` (`runTimeout`, `runInterval`, `run`, `clearRun`, `currentTick`) | Simulado | Reloj de ticks a 20/s |
| Buses de eventos (`world.afterEvents`, `beforeEvents`, `system.afterEvents`) | Simulado | `subscribe`/`unsubscribe`; botones del panel para disparar algunos |
| `scriptEventReceive`, `system.sendScriptEvent`, `ScriptEventSource` | Simulado | Entrega a suscriptores; lo usa el coordinador |
| Player | Simulado básico | `id`, `name`, `dimension`, `sendMessage`, `setActionBar`, inventario simple |
| ItemStack, enums | Simulado básico | Solo lo que usan los escenarios |
| `ActionFormData` | Simulado | `show()` espera al clic; X/Esc da `UserClosed` |
| `MessageFormData`, `ModalFormData` | Simulado en F3 | Venue `EventMenus` los usan. **[decisión de Claude]** Se dibujan al estilo vanilla con la UI vanilla del cliente (mismo motor); HTML plano solo como respaldo en modo sin cliente |
| `uiManager.closeAllForms` | Simulado | |
| Custom commands (`registry.registerCommand` en startup) | Mínimo | Se registran; invocables desde el panel |
| Coordinador de Warland UI | Real | Se carga el BP real |
| Mundo 3D, entidades, partículas, física, bloques | No simulado | Fuera de alcance |
| Sonidos | No simulado | Solo el nombre en el panel |
| Red, multijugador, otros jugadores | No simulado | Un solo jugador |
| Render exacto (kerning, filtrado, escala GUI exacta) | Aproximado | Ver riesgos |

### Política de "no simulado"
Cualquier API no simulada devuelve un **Proxy** que registra "no simulado: X" en un panel visible en lugar de romper el menú. Si el código usa el **resultado** de esa API (lo lee, lo recorre, lo compara), el Proxy **falla con mensaje claro** nombrando la API y el sitio de la llamada, porque seguir con un valor inventado produciría un falso "funciona" (antiobjetivo). El panel muestra el recuento por API; las diferencias persistentes se anotan en `tools/simulador/DIFERENCIAS.md` (nuevo).

El cuaderno (~60 archivos alcanzables; `core/*`, 25 archivos, es puro) usa muchas APIs, pero la mayoría son ajenas al menú (eventos de mundo, partículas, entidades) y caen en esta política.

## 10. Fases y criterio de hecho **[propuesta de Claude]**

### F1: motor lógico, modo texto y primer menú generado
Servidor local, import map, Minecraft simulado mínimo, server-ui simulado, coordinador real. Sin JSON UI aún: cada formulario se muestra como título, cuerpo y botones en HTML plano.

**[decisión de Claude]** F1 puede ampliar la superficie de API simulada hasta que el cuaderno abra y navegue: ese es su objetivo. Regla: las APIs necesarias para dibujar o navegar el menú se simulan; las llamadas cuyo resultado el menú no necesita se anotan como "no simulado" sin fallar. F1 termina solo cuando el cuaderno abre y navega 3 páginas sin excepciones no controladas y sin modificar el código de Experiencias.
**Hecho cuando:**
- `npm run simular -- demo_warland_ui` abre la demo de Warland UI (`addon/resource_packs/ui/warland_ui_demo.json` y su código) y se navega de ida y vuelta por clic hasta cerrar.
- Existe un **menú de muestra hecho con el generador** (un `.ui.json` con al menos `page`, `buttonList` y `backBar`) con su escenario, que se abre y navega igual.
- `npm run simular -- exp_journal` abre la **lógica** del cuaderno en modo texto y se navega entre al menos 3 páginas sin excepción no controlada (el dibujo fiel del cuaderno es F3).
- Con un menú abierto, un segundo `show()` desde otro addon provoca `busy`/reintento como el coordinador real (prueba `node --test`).
- Toda API no simulada alcanzada en esas rutas aparece en el panel; ninguna provoca fallo silencioso.

### F2: motor JSON UI para el generador y `--nuevo`
Dibuja con `server_form.json` y texturas reales todos los bloques del generador.
**Hecho cuando:**
- Los 20 tipos de bloque (9 básicos + 11 de catálogo) tienen prueba de render que pasa, con 0 nodos "no soportado".
- Los nueve tipos de animación de `ANIM_TYPES` tienen cada uno su prueba en el motor.
- La comparación de fidelidad de esta fase supone el cliente vanilla instalado (sección 8).
- La ruta elegida para cada título de los menús de muestra coincide con la que calcula `tools/router/` en el `server_form.json` combinado (prueba automática).
- `npm run simular -- --nuevo <addon>/<interfaz>` crea escenario y diseño mínimo y abre el navegador con un menú dibujado, sin editar nada a mano; verificado en una prueba que ejecuta el comando en un directorio temporal.
- Un menú nuevo hecho con el generador se ve en el simulador y se compara con una captura del juego tomada por Dark; las diferencias quedan en `DIFERENCIAS.md`.

### F3: casos reales difíciles
Cuaderno dibujado y Venue como validación del motor.
**Hecho cuando:**
- El cuaderno de Experiencias se dibuja con su `server_form.json` (5383 líneas) con 0 nodos no soportados para lo listado en la sección 8; al menos 5 páginas se comparan con fotogramas de los vídeos del juego (`warland_ui/*.mp4` del repo principal, `experiencias/evidencias/`), sin desplazar botón o texto más del 5 % del ancho de pantalla (umbral inicial, ajustable).
- El Bestiario de Venue (`venue/addon/src/bedrock/BestiaryMenu.ts`, cierre de ~13 archivos de `core` más config) se abre, navega y dibuja con el JSON UI de Venue (665 líneas) con 0 nodos no soportados, incluidas las animaciones `offset`.
- `MessageFormData` y `ModalFormData` simulados y dibujados al estilo vanilla con el cliente, cada uno con una prueba.
- Agenda (`PlayerJournal.ts`, ~200 archivos): o abre con el criterio de F1, o queda un informe en `DIFERENCIAS.md` con el cierre de dependencias medido (nº de archivos) y el motivo de no aislarla. Ambas salidas cuentan como hecho.

### F4: comodidad
**Hecho cuando:**
- Al recompilar un `.js` o editar un JSON del RP, la página se actualiza en menos de 2 s sin perder el estado del jugador simulado (si el cambio no altera sus propiedades).
- Existe un preset móvil y el menú de muestra cabe sin recorte en una captura de comprobación.
- Un comando importa propiedades dinámicas de un jugador real desde el mundo de pruebas en **solo lectura** (copia local, nunca escribiendo en el servidor) y un escenario las usa.

## 11. Validación **[propuesta de Claude]**
- **Automática**: `node --test` (como `npm test`, `tests/*.test.js`): expresiones de binding (incluida equivalencia con `condition.mjs`), layout (anclajes, `%`/`px`/`fill`), formularios (`ActionFormData`, cierre, `UserBusy`), Proxy de no simulado, import map, **un render por cada bloque del generador** y el flujo `--nuevo`. Corren sin navegador.
- **Visual manual**: cuaderno contra fotogramas de los vídeos existentes y menús nuevos contra capturas del juego que tome Dark. Dark decide si el parecido basta.
- **Final**: la prueba en el juego sigue siendo la validación definitiva.

## 12. Riesgos **[propuesta de Claude]**

| Riesgo | Efecto | Mitigación |
|---|---|---|
| Fidelidad: el motor propio difiere del de Mojang en layout, escalas, fuentes | "Aprueba" algo que se ve distinto | `DIFERENCIAS.md`; comparación con capturas en F2/F3; aviso "aproximado" visible |
| APIs no simuladas | Comportamientos sin probar | Proxy con aviso y fallo claro si se usa el resultado; recuento en el panel |
| Agenda de Venue arrastra casi todo el addon (~200 archivos) | No se logra aislar | F3 empieza por Bestiario; Agenda opcional con informe |
| Licencias: fuente, texturas vanilla, `ui.brarchive` | Redistribuir material de Mojang o incompatible | Nada de Mojang en el repo; fuente con licencia abierta verificada; vanilla solo en local en ejecución |
| Deriva con el juego: Mojang cambia motor o JSON UI | El simulador queda atrás | Versionar con las versiones de API (2.12.0 / 2.0.0); revisar `DIFERENCIAS.md` en cada actualización |
| El generador crece y el motor no | Bloques nuevos sin dibujo fiel | Requisito: sin prueba de render no se da por terminado el bloque |
| Coste: proyecto grande | No se termina | Fases con criterio; F1 y F2 ya dan valor sin cuaderno ni Venue |
| Rutas a otros repos cambian | Escenarios rotos | Rutas en un único sitio del escenario; error claro si no existen |

## 13. Fuera del alcance
- Editar menús desde el simulador (no es un editor visual).
- Cambiar el flujo de despliegue o el servidor de pruebas.
- Migrar Experiencias o Venue a Warland UI (va por el plan de Warland UI, hitos 3 y 4).

## 14. Verificaciones pendientes **[propuesta de Claude]**
- Licencia de la fuente pixelada elegida.
- Nombre exacto de los `.js` compilados de `JournalUI` y `BestiaryMenu`.
- Que `import()` dinámico y los imports relativos `.js` de los addons resuelven sin cambios bajo un import map (la hipótesis "sin bundler" depende de ello).

## 15. Estado de las decisiones
- **Decisiones del usuario:** enfoque A; el simulador sirve para probar cómo funciona y cómo se vería en el juego; vale para cualquier menú de los addons de Dark, con foco en UIs futuras (cuaderno y Venue solo son casos de validación); Dark y Codex como usuarios; addons del equipo intactos; sin PR, todo en la rama.
- **Decisiones de Claude** (resoluciones de la revisión, a corregir si Dark no está de acuerdo): cliente vanilla leído en ejecución y obligatorio para el modo fiel; PNG y TGA solo si hace falta; F1 amplía la API simulada hasta abrir el cuaderno; los nueve tipos de animación obligatorios con pruebas; `MessageFormData`/`ModalFormData` al estilo vanilla.
- **Todo lo demás** (arquitectura, formato de escenario, política de no simulado, fases, criterios, comando `--nuevo`) es **propuesta de Claude**.

## 16. Lo que decide quien construya
- Nombre del comando (`simular`, `--nuevo` son propuestas) y carpeta (`tools/simulador/`).
- Formato exacto del escenario (campos, nombres, `.mjs` o JSON).
- Qué archivos crea `--nuevo` y cómo se enlaza con `npm run ui`.
- Mecanismo de recarga en caliente (SSE, WebSocket, sondeo) y qué se conserva.
- Estructura interna del motor JSON UI (árbol de nodos, layout) y de las pruebas de render.
- Fuente concreta, tamaños de pantalla y escalas GUI de los presets.
- Estrategia de captura para comparar (herramienta, umbral definitivo del 5 %).
- Cuántas APIs de la sección 9 se simulan en F1 frente a F3 según lo que pidan los escenarios.
- Dónde se dibuja la frontera del Proxy ("uso del resultado").
- Si el panel guarda y carga estados de jugador.
